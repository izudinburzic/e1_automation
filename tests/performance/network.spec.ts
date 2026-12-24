import { test, expect } from '../../src/fixtures';
import { env } from '../../src/utils/env';
import { formatAnomalies, type NetworkAnomaly } from '../../src/utils/network-analysis';

/** Returns true for anomalies on API requests. */
function isApiAnomaly(anomaly: NetworkAnomaly): boolean {
  return anomaly.request.split(' ')[1]?.startsWith('/api/') ?? false;
}

test.use({ blockRealtime: false, cacheStaticAssets: false });

test.describe('Network performance', () => {
  test.beforeEach(async ({ dashboardPage, testCasesPage }) => {
    test.slow(
      true,
      'DEF-12: in Firefox, page data can stall for 10-26 s; the spec waits up to perf.dataWaitMs to measure the stall instead of timing out',
    );
    const wait = { timeout: env.perf.dataWaitMs };

    await test.step('load the dashboard', () => dashboardPage.gotoAndWaitForData(wait));

    await test.step('load the test case list', () => testCasesPage.gotoAndWaitForData(wait));
  });

  test(
    'should load dashboard and list data without API anomalies',
    { tag: ['@regression', '@performance'] },
    async ({ networkMonitor }) => {
      const anomalies = (await networkMonitor.anomalies()).filter(isApiAnomaly);

      expect(anomalies, `API anomalies:\n${formatAnomalies(anomalies)}`).toEqual([]);
    },
  );

  test('should keep every static asset within the size budget', { tag: ['@regression', '@performance'] }, async ({ networkMonitor }) => {
    const oversized = (await networkMonitor.anomalies()).filter((anomaly) => anomaly.type === 'large');

    expect(oversized, `Oversized responses:\n${formatAnomalies(oversized)}`).toEqual([]);
  });
});
