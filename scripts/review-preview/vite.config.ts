import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

const here = path.resolve(__dirname);
const root = path.resolve(here, '../..');
// Preview harness for the review-fix screens (consent gate, parent gate, Sara mic activities, video player, certificates).
// Run: npx vite --config scripts/review-preview/vite.config.ts
export default defineConfig({
  root: here,
  publicDir: path.resolve(root, 'public'),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': root,
      [path.resolve(root, 'src/lib/firebase.ts')]: path.resolve(here, 'fakeFirebase.ts'),
      [path.resolve(root, 'src/lib/firebase')]: path.resolve(here, 'fakeFirebase.ts'),
    },
    dedupe: ['react', 'react-dom'],
  },
  server: { port: 4188, strictPort: true, host: '127.0.0.1', fs: { allow: [root] } },
});
