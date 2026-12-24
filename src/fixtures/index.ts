import { expect } from '@playwright/test';
import { pagesTest } from './pages.fixture';

/**
 * Test function with all project fixtures. The fixtures form one chain:
 * data (faker, uniqueKey, logger) → API (clients, tokens, seeding, cleanup) → network (monitor,
 * logging) → pages (page objects, masked screenshots).
 */
export const test = pagesTest;

export { expect };
export type { TestCaseCleanup, SeedTestCases } from './api.fixture';
export type { NetworkMonitor } from './network.fixture';
