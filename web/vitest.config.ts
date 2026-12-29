import { defineConfig } from 'vitest/config';

export default defineConfig({
  envDir: false, // tests must never see .env, which holds a private address
  test: { include: ['tests/**/*.test.ts'], testTimeout: 60_000 }, // the real core forms real shapes
});
