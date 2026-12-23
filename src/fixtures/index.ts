import { expect, mergeTests } from '@playwright/test';
import { apiTest } from './api.fixture';
import { networkTest } from './network.fixture';
import { pagesTest } from './pages.fixture';

/** Test function with all project fixtures: data, API, page objects, and network observers. */
export const test = mergeTests(apiTest, pagesTest, networkTest);

export { expect };
export type { RestoredSession } from './pages.fixture';
export type { TestCaseCleanup } from './api.fixture';
