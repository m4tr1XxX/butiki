/* PLUGINS */
import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: 'test/e2e',
    timeout: 30_000,
    fullyParallel: true,
    workers: 4,
    reporter: 'list',
});
