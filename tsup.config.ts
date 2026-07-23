import { defineConfig } from 'tsup';

// Single-entry ESM bundle. The CLI is a thin client — it has no native
// deps and no engine code, so the bundle stays small and fully portable.
export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  target: 'node20',
  clean: true,
  splitting: false,
  sourcemap: false,
  dts: false,
  banner: {
    js: '#!/usr/bin/env node',
  },
  shims: false,
});
