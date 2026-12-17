import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv, Plugin} from 'vite';

function seoInjectionPlugin(siteUrl: string): Plugin {
  const cleanUrl = siteUrl.replace(/\/+$/, '');
  const replaceTokens = (content: string) => content.replace(/__SITE_URL__/g, cleanUrl);

  return {
    name: 'seo-site-url-transform',
    transformIndexHtml(html) {
      return replaceTokens(html);
    },
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const targetFiles = ['robots.txt', 'sitemap.xml', 'llms.txt', 'llms-full.txt', 'how-to-play.html', 'privacy.html'];
      for (const file of targetFiles) {
        const filePath = path.join(distDir, file);
        if (fs.existsSync(filePath)) {
          const raw = fs.readFileSync(filePath, 'utf-8');
          const updated = replaceTokens(raw);
          if (updated !== raw) {
            fs.writeFileSync(filePath, updated, 'utf-8');
          }
        }
      }
    }
  };
}

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  const vercelProdHost = (env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || '').trim();
  const siteUrl = env.VITE_SITE_URL || (vercelProdHost ? `https://${vercelProdHost}` : 'https://bingo-royale-bay.vercel.app');

  return {
    plugins: [react(), tailwindcss(), seoInjectionPlugin(siteUrl)],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
    },
    build: {
      target: 'es2022',
      cssCodeSplit: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('react') || id.includes('react-dom') || id.includes('react-hot-toast')) {
                return 'vendor-react';
              }
              if (id.includes('socket.io-client')) {
                return 'vendor-socket';
              }
              if (id.includes('motion')) {
                return 'vendor-motion';
              }
              if (id.includes('lucide-react')) {
                return 'vendor-icons';
              }
              if (id.includes('@capacitor')) {
                return 'vendor-capacitor';
              }
              if (id.includes('qrcode')) {
                return 'vendor-qrcode';
              }
            }
          }
        }
      }
    },
  };
});
