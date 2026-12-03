import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

const here = path.resolve(__dirname);
const root = path.resolve(here, '../..');

export default defineConfig({
  root: here,
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': root,
      [path.resolve(root, 'src/lib/firebase.ts')]: path.resolve(here, 'fakeFirebase.ts'),
      [path.resolve(root, 'src/lib/firebase')]: path.resolve(here, 'fakeFirebase.ts'),
    },
    dedupe: ['react', 'react-dom'],
  },
  server: {
    port: 4177,
    strictPort: true,
    host: '127.0.0.1',
  },
});
