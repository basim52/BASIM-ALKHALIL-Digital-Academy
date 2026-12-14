import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
      dedupe: ['react', 'react-dom'],
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
      ],
    },
    build: {
      chunkSizeWarningLimit: 1200,
      rollupOptions: {
        output: {
          manualChunks(id) {
            // L8 (review 2026-12-14): the biggest lesson-data files get their own lazy chunks so no chunk is over 1.2 MB.
            // They stay lazy: only the screens that already imported them load them (pure data modules, no side effects).
            const data = id.match(/\/src\/data\/(?:saraCurriculum\/((?:writing|conversation|reading)Lessons)|tutorTracks\/((?:fillBlank)?(?:Jana|Haya|Lama|Reem|jana|haya|lama|reem)))\.ts$/);
            if (data) return 'data-' + (data[1] || data[2]).toLowerCase();
            if (id.includes('node_modules')) {
              // tldraw editor core (the whiteboard chunk was 1.22 MB)
              if (id.includes('/@tldraw/editor/')) {
                return 'vendor-tldraw-editor';
              }
              // React and DOM
              if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) {
                return 'vendor-react';
              }
              // Firebase ecosystem
              if (id.includes('/firebase/') || id.includes('/@firebase/')) {
                return 'vendor-firebase';
              }
              // Charts (Recharts & D3)
              if (id.includes('/recharts/') || id.includes('/d3-') || id.includes('/victory-')) {
                return 'vendor-charts';
              }
              // Markdown renderer and dependencies
              if (
                id.includes('/react-markdown/') ||
                id.includes('/remark') ||
                id.includes('/rehype') ||
                id.includes('/micromark') ||
                id.includes('/mdast') ||
                id.includes('/unist') ||
                id.includes('/unified') ||
                id.includes('/vfile')
              ) {
                return 'vendor-markdown';
              }
              // Motion libraries
              if (id.includes('/motion/') || id.includes('/framer-motion/')) {
                return 'vendor-motion';
              }
            }
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
