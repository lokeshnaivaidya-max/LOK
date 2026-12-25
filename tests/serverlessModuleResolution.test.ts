import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const API_ENTRYPOINTS = [
  'api/send-email.ts',
  'api/client-data.ts',
  'api/otp-request.ts',
  'api/otp-verify.ts',
  'api/recovery-complete.ts',
  'api/delete-account.ts',
  'api/vault-config.ts',
  'api/indexnow.ts',
  'api/public-analytics.ts',
] as const;

function listTsFilesRecursive(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listTsFilesRecursive(full));
    } else if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) {
      results.push(full);
    }
  }
  return results;
}

test('all serverless API files and transitive local modules use explicit .js ESM relative imports', () => {
  const rootDir = process.cwd();
  const apiDir = path.join(rootDir, 'api');
  const apiTsFiles = listTsFilesRecursive(apiDir);

  const visited = new Set<string>();
  const queue = [...apiTsFiles];
  const importRegex = /(?:import|export)\s+(?:type\s+)?(?:[^'"`]*?\s+from\s+)?['"](\.\.?\/[^'"]+)['"]/g;

  while (queue.length > 0) {
    const filePath = queue.shift()!;
    if (visited.has(filePath)) continue;
    visited.add(filePath);

    const source = fs.readFileSync(filePath, 'utf8');
    let match: RegExpExecArray | null;
    importRegex.lastIndex = 0;

    while ((match = importRegex.exec(source)) !== null) {
      const specifier = match[1];
      assert.ok(
        specifier.endsWith('.js') || specifier.endsWith('.json'),
        `Extensionless relative import "${specifier}" in ${path.relative(rootDir, filePath)} breaks Node.js ESM`
      );

      if (specifier.endsWith('.js')) {
        const targetTs = path.resolve(path.dirname(filePath), specifier.slice(0, -3) + '.ts');
        assert.ok(
          fs.existsSync(targetTs),
          `Relative import "${specifier}" in ${path.relative(rootDir, filePath)} does not resolve to ${path.relative(rootDir, targetTs)}`
        );
        queue.push(targetTs);
      }
    }
  }

  // Ensure every api/*.ts entrypoint is covered
  for (const ep of API_ENTRYPOINTS) {
    assert.ok(visited.has(path.join(rootDir, ep)), `Expected ${ep} to be audited`);
  }
});

test('api/tsconfig.json enforces NodeNext ESM resolution for serverless functions', () => {
  const apiTsconfigPath = path.join(process.cwd(), 'api/tsconfig.json');
  assert.equal(fs.existsSync(apiTsconfigPath), true, 'Missing api/tsconfig.json');
  const cfg = JSON.parse(fs.readFileSync(apiTsconfigPath, 'utf8')) as {
    compilerOptions?: { module?: string; moduleResolution?: string };
  };
  assert.equal(cfg.compilerOptions?.module, 'NodeNext');
  assert.equal(cfg.compilerOptions?.moduleResolution, 'NodeNext');
});

test('Vercel serverless build packages all dependencies and executes compiled ESM handlers in pure Node.js without tsx', async () => {
  const rootDir = process.cwd();
  const vercelNode = require(path.join(rootDir, 'node_modules/@vercel/node/dist/index.js')) as {
    build: (opts: Record<string, unknown>) => Promise<{
      output: {
        files: Record<
          string,
          { toStream: () => NodeJS.ReadableStream; constructor: { fromStream: (opts: { stream: NodeJS.ReadableStream }) => Promise<{ data: Buffer | string }> } }
        >;
      };
    }>;
  };
  const { glob, FileBlob } = require(path.join(rootDir, 'node_modules/@vercel/build-utils')) as {
    glob: (pattern: string, opts: Record<string, unknown>) => Promise<Record<string, unknown>>;
    FileBlob: { fromStream: (opts: { stream: NodeJS.ReadableStream }) => Promise<{ data: Buffer | string }> };
  };

  const files = await glob('**', {
    cwd: rootDir,
    ignore: ['node_modules/**', 'dist/**', '.git/**', '.vercel/**', '.aistudio/**'],
  });

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lok-vercel-esm-verify-'));
  try {
    // Symlink node_modules once for fast isolated Node.js runtime verification of compiled JS
    fs.symlinkSync(path.join(rootDir, 'node_modules'), path.join(tmpDir, 'node_modules'), 'dir');

    const compiledEntrypoints: string[] = [];

    for (const entrypoint of API_ENTRYPOINTS) {
      const result = await vercelNode.build({
        files,
        entrypoint,
        workPath: rootDir,
        repoRootPath: rootDir,
        config: { includeFiles: 'public/brand/logo.png' },
        meta: { skipDownload: true },
      });

      const outFiles = result.output.files;
      const compiledJsKey = entrypoint.replace(/\.ts$/, '.js');
      assert.ok(outFiles[compiledJsKey], `Missing compiled entrypoint ${compiledJsKey}`);
      assert.ok(outFiles['package.json'], `Missing package.json in ${entrypoint} package`);
      assert.ok(outFiles['api/_lib/securityServer.js'], `Missing api/_lib/securityServer.js in ${entrypoint} package`);
      assert.ok(outFiles['src/lib/email/templates.js'], `Missing src/lib/email/templates.js in ${entrypoint} package`);
      assert.ok(outFiles['public/brand/logo.png'], `Missing public/brand/logo.png in ${entrypoint} package`);

      if (entrypoint === 'api/indexnow.ts' || entrypoint === 'api/public-analytics.ts') {
        assert.ok(outFiles['src/lib/seo/seoMetadata.js'], 'Missing src/lib/seo/seoMetadata.js in API package');
      }

      for (const [relPath, fileObj] of Object.entries(outFiles)) {
        if (relPath.startsWith('node_modules/')) continue;
        const destPath = path.join(tmpDir, relPath);
        fs.mkdirSync(path.dirname(destPath), { recursive: true });
        const { data } = await FileBlob.fromStream({ stream: fileObj.toStream() });
        fs.writeFileSync(destPath, data);
      }

      compiledEntrypoints.push(compiledJsKey);
    }

    // Verify pure Node.js ESM loading and handler execution with ZERO tsx or Vite loaders
    const verificationScript = `
      import assert from 'node:assert/strict';
      import fs from 'node:fs';
      import { pathToFileURL } from 'node:url';
      import path from 'node:path';

      const entrypoints = ${JSON.stringify(compiledEntrypoints)};
      for (const ep of entrypoints) {
        const mod = await import(pathToFileURL(path.resolve(ep)).href);
        assert.equal(typeof mod.default, 'function', 'Expected default handler export in ' + ep);
      }

      const secMod = await import(pathToFileURL(path.resolve('api/_lib/securityServer.js')).href);
      const logoPath = secMod.resolveOfficialLogoPath();
      assert.equal(fs.existsSync(logoPath), true, 'Logo asset must exist in serverless package');

      const sendEmailMod = await import(pathToFileURL(path.resolve('api/send-email.js')).href);
      const state = { statusCode: 0, headers: {}, body: null };
      const res = {
        setHeader(k, v) { state.headers[String(k).toLowerCase()] = v; return res; },
        status(c) { state.statusCode = c; return res; },
        json(b) { state.body = b; return res; },
      };
      const req = {
        method: 'POST',
        headers: { origin: 'https://lok-snowy.vercel.app', 'content-type': 'application/json' },
        body: { template: 'welcome' },
        socket: { remoteAddress: '127.0.0.1' },
      };
      await sendEmailMod.default(req, res);
      assert.equal(state.statusCode, 401);
      assert.equal(typeof state.body?.error, 'string');
    `;

    execFileSync(process.execPath, ['--input-type=module', '-e', verificationScript], {
      cwd: tmpDir,
      stdio: 'pipe',
      env: {
        PATH: process.env.PATH ?? '',
        NODE_ENV: 'production',
      },
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
