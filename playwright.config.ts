import { defineConfig, devices } from '@playwright/test';
import { env } from './src/utils/env';
import { AUTH_FILE } from './src/utils/paths';

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: env.isCI,
  retries: env.isCI ? 2 : 0,
  workers: env.isCI ? 4 : undefined,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: [
    ['./src/reporters/redaction.reporter.ts'],
    [env.isCI ? 'github' : 'list'],
    ['html', { outputFolder: 'reports/html', open: 'never' }],
    ['junit', { outputFile: 'reports/junit/results.xml' }],
    ['allure-playwright', { resultsDir: 'reports/allure-results', detail: !env.publicReport }],
  ],
  use: {
    baseURL: env.baseURL,
    testIdAttribute: 'data-testid',
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
    trace: env.publicReport ? 'off' : env.evidence ? 'on' : 'on-first-retry',
    screenshot: env.publicReport ? 'off' : env.evidence ? 'on' : 'only-on-failure',
    video: env.publicReport ? 'off' : 'retain-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /.*\.setup\.ts/ },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], storageState: AUTH_FILE },
      dependencies: ['setup'],
    },
  ],
});
