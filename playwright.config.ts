import { defineConfig, devices } from '@playwright/test';

const testUrl = process.env['IPB_TEST_URL'];
const preview = 'http://127.0.0.1:4175';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  workers: 3,
  use: {
    actionTimeout: 8000,
    baseURL: testUrl ?? preview,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'unit', testMatch: ['**/*.unit.spec.ts', '**/*.integration.spec.ts'] },
    {
      name: 'chromium',
      testMatch: '**/*.e2e.spec.ts',
      use: { ...devices['Desktop Chrome'], reducedMotion: 'reduce' },
    },
  ],
  webServer:
    testUrl || process.argv.includes('--project=unit')
      ? undefined
      : { command: 'npm run build && npm run preview', url: preview, timeout: 120_000 },
});
