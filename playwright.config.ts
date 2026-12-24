import { defineConfig, devices } from '@playwright/test';
import { env } from './src/utils/env';
import { AUTH_FILE } from './src/utils/paths';

const API_SPECS = /tests[\\/]api[\\/].*\.spec\.ts/;

/**
 * Parallel workers per run, locally and on CI. The shared sandbox serves 2.2 MB of uncompressed JS
 * over HTTP/1.1 (DEF-12, DEF-14); with more workers, Firefox pages stall past the test timeout.
 */
const WORKERS = 4;

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  globalSetup: './src/global-setup.ts',
  globalTeardown: './src/global-teardown.ts',
  fullyParallel: true,
  forbidOnly: env.isCI,
  retries: env.isCI ? 2 : 0,
  workers: WORKERS,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: [
    ['./src/reporters/redaction.reporter.ts'],
    [env.isCI ? 'github' : 'list'],
    ['html', { outputFolder: 'reports/html', open: 'never' }],
    ['junit', { outputFile: 'reports/junit/results.xml' }],
    [
      'allure-playwright',
      {
        resultsDir: 'reports/allure-results',
        detail: !env.publicReport,
        environmentInfo: { environment: env.name, baseURL: env.baseURL, runId: env.runId },
      },
    ],
  ],
  use: {
    baseURL: env.baseURL,
    testIdAttribute: 'data-testid',
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
    trace: env.publicReport ? 'off' : env.evidence ? 'on' : 'on-first-retry',
    screenshot: env.publicReport ? 'off' : env.evidence ? 'on' : 'only-on-failure',
    video: env.evidence ? 'on' : 'retain-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /.*\.setup\.ts/ },
    { name: 'api', testMatch: API_SPECS },
    {
      name: 'chromium',
      testIgnore: API_SPECS,
      use: { ...devices['Desktop Chrome'], storageState: AUTH_FILE },
      dependencies: ['setup'],
    },
    {
      name: 'firefox',
      testIgnore: API_SPECS,
      use: { ...devices['Desktop Firefox'], storageState: AUTH_FILE },
      dependencies: ['setup'],
    },
  ],
});
