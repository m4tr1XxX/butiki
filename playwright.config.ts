import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'test/e2e',
  timeout: 30_000,
  workers: 1, // the butiki is drawn by the graphics card: one browser at a time keeps the timing honest
  reporter: 'list',
});
