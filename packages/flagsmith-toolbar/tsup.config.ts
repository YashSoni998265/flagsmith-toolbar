import { defineConfig } from 'tsup';

export default defineConfig([
  // npm: ESM and CommonJS with types. Left readable; your bundler minifies it.
  {
    entry: ['src/index.ts'],
    format: ['esm', 'cjs'],
    dts: true,
    sourcemap: true,
    clean: true,
    target: 'es2020',
    noExternal: [/^preact/],
  },
  // Script tag: one minified file that puts window.FlagsmithToolbar on the page.
  {
    entry: ['src/index.ts'],
    format: ['iife'],
    globalName: 'FlagsmithToolbar',
    minify: true,
    sourcemap: true,
    target: 'es2020',
    noExternal: [/^preact/],
  },
]);
