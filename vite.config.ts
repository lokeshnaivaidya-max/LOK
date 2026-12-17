import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

function checkClientAssets(directory: string): void {
  const secrets = ['NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_PUBLISHABLE_KEY',
    'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY', 'GMAIL_SMTP_APP_PASSWORD',
    'LOK_EMAIL_INTERNAL_SECRET', 'LOK_OTP_HMAC_SECRET', 'LOK_INDEXNOW_TRIGGER_SECRET'].map(name => process.env[name]?.trim())
    .filter((value): value is string => !!value && value.length >= 8);
  for (const file of fs.readdirSync(directory, { recursive: true, withFileTypes: true })) {
    if (!file.isFile() || !/\.(?:html?|[cm]?js|map|css|json|tsx?|jsx|txt|svg|webmanifest)$/i.test(file.name)) continue;
    const body = fs.readFileSync(path.join(file.parentPath, file.name), 'utf8');
    if (secrets.some(value => body.includes(value)) || /sb_(?:publishable|secret)_[\w-]{12,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(body)) {
      throw new Error('Server credential found in browser assets. Deployment stopped.');
    }
  }
}

export default defineConfig(() => {
  const rootDir = import.meta.dirname;
  return {
    // Do not expose arbitrary VITE_* variables. Only explicitly allowlisted public values below.
    envPrefix: [],
    define: {
      // Original production names remain supported. These are public browser values only.
      'import.meta.env.NEXT_PUBLIC_SUPABASE_URL': JSON.stringify(process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''),
      'import.meta.env.NEXT_PUBLIC_SITE_URL': JSON.stringify(process.env.NEXT_PUBLIC_SITE_URL ?? ''),
      // VITE_* aliases remain supported for deployments that already use them.
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(process.env.VITE_SUPABASE_URL ?? ''),
      'import.meta.env.VITE_SITE_URL': JSON.stringify(process.env.VITE_SITE_URL ?? ''),
      'import.meta.env.VITE_GOOGLE_SITE_VERIFICATION': JSON.stringify(process.env.VITE_GOOGLE_SITE_VERIFICATION ?? ''),
      'import.meta.env.VITE_BING_SITE_VERIFICATION': JSON.stringify(process.env.VITE_BING_SITE_VERIFICATION ?? ''),
    },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
          if (fs.existsSync(distDir)) checkClientAssets(distDir);
        },
      },
    ],
    build: {
      rolldownOptions: {
        output: {
          manualChunks(id) {
            if (
              id.includes('node_modules/react/') ||
              id.includes('node_modules/react-dom/') ||
              id.includes('node_modules/scheduler/')
            ) {
              return 'vendor-react';
            }
            if (id.includes('node_modules/@supabase/')) {
              return 'vendor-supabase';
            }
            if (id.includes('node_modules/motion/') || id.includes('node_modules/gsap/')) {
              return 'vendor-motion';
            }
            if (id.includes('/src/lib/brands/')) {
              return 'vendor-brands';
            }
            return undefined;
          },
        },
      },
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(rootDir, '.'),
      },
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'motion/react', 'lucide-react', 'gsap'],
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
