import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

import { checkClientAssets } from './scripts/check-client-assets';

export default defineConfig(() => {
  const rootDir = import.meta.dirname;
  return {
    // Do not expose arbitrary VITE_* variables. Only explicitly allowlisted public values below.
    envPrefix: [],
    define: {
      // Expose a boolean only; the server-side GA secret never enters the client build.
      __LOK_PUBLIC_ANALYTICS_ENABLED__: JSON.stringify(process.env.VERCEL_ENV === 'production' && Boolean(process.env.LOK_GA4_API_SECRET?.trim())),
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
