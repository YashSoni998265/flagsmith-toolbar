import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  // `vite build --mode pages` builds the live demo, which GitHub Pages serves from /flagsmith-toolbar/.
  base: mode === 'pages' ? '/flagsmith-toolbar/' : '/',
  plugins: [react()],
  server: { port: 5173 },
  // The toolbar is a workspace package; skip pre-bundling so rebuilds show up straight away.
  optimizeDeps: { exclude: ['flagsmith-toolbar'] },
}));
