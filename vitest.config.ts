import { defineConfig } from 'vitest/config';
import { resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  test: {
    globals: false,
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/app/domain/**'],
      reporter: ['text', 'lcov'],
    },
  },
  resolve: {
    alias: {
      '@app': resolve(__dirname, 'src/app'),
    },
  },
});
