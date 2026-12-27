import { defineConfig } from '@playwright/test';

/** Flujos end-to-end sobre la app empaquetada en Electron (requiere `npm run build`). */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  workers: 1,
  reporter: 'list',
});
