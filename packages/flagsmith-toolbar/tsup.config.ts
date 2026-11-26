import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  // esm + cjs for bundlers, iife for a plain <script> tag (window.FlagsmithToolbar).
  format: ['esm', 'cjs', 'iife'],
  globalName: 'FlagsmithToolbar',
  dts: true,
  sourcemap: true,
  clean: true,
  target: 'es2020',
  // Preact is bundled in, so the toolbar never clashes with the host app's framework.
  noExternal: [/^preact/],
});
