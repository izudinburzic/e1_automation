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

/** Object keys whose values are secrets in API bodies and headers. */
const SECRET_KEY = /^(authorization|password|token|refreshToken|hash)$/i;

/** A JSON Web Token anywhere in a string. */
const JWT_PATTERN = /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g;

/**
 * Returns a deep copy of a JSON-like value with secrets removed: values of secret keys (tokens,
 * passwords, the Authorization header) become `[redacted]`, JWTs inside strings are replaced, and
 * the sensitive values (account email, password, REDACT_VALUES) are redacted from every string.
 */
export function redactSecrets(value: unknown, sensitive: readonly string[]): unknown {
  if (typeof value === 'string') return redact(value.replace(JWT_PATTERN, REDACTED), sensitive);
  if (Array.isArray(value)) return value.map((item) => redactSecrets(item, sensitive));
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        SECRET_KEY.test(key) && item !== undefined && item !== null ? REDACTED : redactSecrets(item, sensitive),
      ]),
    );
  }
  return value;
}
