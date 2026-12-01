import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/gamelist_test';

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    globals: true,
    environment: 'node',
    fileParallelism: false,
    env: { DATABASE_URL: TEST_DATABASE_URL, SESSION_SECRET: 'x'.repeat(32), CRON_SECRET: 'cron-test' },
    globalSetup: ['./tests/global-setup.ts'],
    include: ['tests/**/*.test.ts', 'extension/tests/**/*.test.ts'],
  },
});
