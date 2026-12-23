/** Text that replaces every redacted value. */
export const REDACTED = '[redacted]';

/** Escapes a string for literal use inside a regular expression. */
export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Builds one case-insensitive pattern matching any of the values, or `undefined` when there are none. */
export function sensitivePattern(values: readonly string[]): RegExp | undefined {
  const parts = [...new Set(values)].filter((value) => value.length > 0).map(escapeRegExp);
  return parts.length > 0 ? new RegExp(parts.join('|'), 'gi') : undefined;
}

/** Replaces every case-insensitive occurrence of the values in the text. */
export function redact(text: string, values: readonly string[]): string {
  const pattern = sensitivePattern(values);
  return pattern ? text.replace(pattern, REDACTED) : text;
}

/** Returns true when the text contains any of the values (case-insensitive). */
export function containsSensitive(text: string, values: readonly string[]): boolean {
  const pattern = sensitivePattern(values);
  return pattern ? new RegExp(pattern.source, 'i').test(text) : false;
}
