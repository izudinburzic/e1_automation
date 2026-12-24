/** Summary statistics of a series of durations, in ms. */
export interface DurationStats {
  samples: number;
  min: number;
  avg: number;
  p95: number;
  max: number;
}

/** Returns the nearest-rank percentile (0–100) of the values. Throws for an empty list. */
export function percentile(values: readonly number[], percent: number): number {
  if (values.length === 0) throw new Error('Cannot compute a percentile of no values.');
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.min(sorted.length, Math.max(1, Math.ceil((percent / 100) * sorted.length)));
  return sorted[rank - 1] as number;
}

/** Summarizes durations into min, average, 95th percentile and max, rounded to whole ms. */
export function summarize(durations: readonly number[]): DurationStats {
  const total = durations.reduce((sum, value) => sum + value, 0);
  return {
    samples: durations.length,
    min: Math.round(Math.min(...durations)),
    avg: Math.round(total / durations.length),
    p95: Math.round(percentile(durations, 95)),
    max: Math.round(Math.max(...durations)),
  };
}

/** Runs the action and returns its result with the elapsed time in ms. */
export async function measure<T>(action: () => Promise<T>): Promise<{ result: T; ms: number }> {
  const start = performance.now();
  const result = await action();
  return { result, ms: performance.now() - start };
}

/** Formats named stats as a Markdown table for report attachments. */
export function formatStats(rows: Record<string, DurationStats>): string {
  const lines = ['| Operation | n | min | avg | p95 | max |', '|---|---|---|---|---|---|'];
  for (const [name, stats] of Object.entries(rows)) {
    lines.push(`| ${name} | ${stats.samples} | ${stats.min} ms | ${stats.avg} ms | ${stats.p95} ms | ${stats.max} ms |`);
  }
  return lines.join('\n');
}
