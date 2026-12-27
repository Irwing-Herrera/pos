import { defineConfig } from 'vitest/config';

/** Reglas puras (shared/ y electron/): se prueban con Vitest en Node. */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
  },
});
