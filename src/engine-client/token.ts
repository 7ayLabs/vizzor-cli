/**
 * Decode the (unverified) payload of a Vizzor auth token. The token is
 * `<base64url(payload)>.<base64url(hmac)>`; only the engine can verify the
 * HMAC. The CLI decodes the payload purely to display wallet/tier/expiry and
 * to detect a locally-expired token before making a round-trip.
 */
export interface TokenPayload {
  wallet: string;
  tier: string;
  iat: number;
  exp: number;
  v: number;
}

export function decodeTokenPayload(token: string): TokenPayload | undefined {
  // Mirror the engine verifier's tolerance: strip an optional
  // `vizzor_auth_v1.` prefix, then take everything before the LAST dot as the
  // payload (the trailing segment is the HMAC signature).
  const stripped = token.startsWith('vizzor_auth_v1.')
    ? token.slice('vizzor_auth_v1.'.length)
    : token;
  const lastDot = stripped.lastIndexOf('.');
  if (lastDot <= 0) return undefined;
  const b64 = stripped.slice(0, lastDot);
  try {
    const json = Buffer.from(b64, 'base64url').toString('utf8');
    const payload = JSON.parse(json) as Partial<TokenPayload>;
    if (
      typeof payload.wallet !== 'string' ||
      typeof payload.tier !== 'string' ||
      typeof payload.exp !== 'number'
    ) {
      return undefined;
    }
    return {
      wallet: payload.wallet,
      tier: payload.tier,
      iat: typeof payload.iat === 'number' ? payload.iat : 0,
      exp: payload.exp,
      v: typeof payload.v === 'number' ? payload.v : 1,
    };
  } catch {
    return undefined;
  }
}

export function isExpired(payload: Pick<TokenPayload, 'exp'>, nowSeconds: number): boolean {
  return payload.exp <= nowSeconds;
}
