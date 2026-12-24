/** Decoded JSON Web Token parts. */
export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
}

/** Claims the sandbox puts in its access token. */
export interface SandboxClaims {
  id: number;
  email: string;
  type: number;
  iat: number;
  exp: number;
}

/** Encodes a JSON value as unpadded base64url. */
function encodePart(value: unknown): string {
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
}

/** Decodes one base64url JWT part to an object. Throws when it is not a JSON object. */
function decodePart(part: string, name: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error(`JWT ${name} is not a JSON object.`);
  }
  return parsed as Record<string, unknown>;
}

/** Decodes a JWT without verifying it. Throws when it does not have three parts. */
export function decodeJwt(token: string): DecodedJwt {
  const [header, payload, signature, ...rest] = token.split('.');
  if (header === undefined || payload === undefined || signature === undefined || rest.length > 0) {
    throw new Error('Token is not a three-part JWT.');
  }
  return { header: decodePart(header, 'header'), payload: decodePart(payload, 'payload'), signature };
}

/** Returns the sandbox claims of an access token, checking their types. */
export function sandboxClaims(token: string): SandboxClaims {
  const { payload } = decodeJwt(token);
  const { id, email, type, iat, exp } = payload;
  if (
    typeof id !== 'number' ||
    typeof email !== 'string' ||
    typeof type !== 'number' ||
    typeof iat !== 'number' ||
    typeof exp !== 'number'
  ) {
    throw new Error(`Access token is missing sandbox claims; it has: ${Object.keys(payload).join(', ')}.`);
  }
  return { id, email, type, iat, exp };
}

/**
 * Builds a token from the given parts without a valid signature, for security tests (tampered,
 * expired or unsigned tokens). `signature` defaults to the literal text `invalid-signature`.
 */
export function forgeJwt(payload: Record<string, unknown>, options: { header?: Record<string, unknown>; signature?: string } = {}): string {
  const header = options.header ?? { alg: 'HS256', typ: 'JWT' };
  return `${encodePart(header)}.${encodePart(payload)}.${options.signature ?? 'invalid-signature'}`;
}

/** Returns a copy of a real token with its payload changed and its original signature kept. */
export function tamperJwt(token: string, changes: Record<string, unknown>): string {
  const { header, payload, signature } = decodeJwt(token);
  return forgeJwt({ ...payload, ...changes }, { header, signature });
}

/** Seconds until the token's `exp`; negative when it has expired. */
export function secondsUntilExpiry(token: string): number {
  return sandboxClaims(token).exp - Math.floor(Date.now() / 1000);
}
