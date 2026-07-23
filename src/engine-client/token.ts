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
  const firstDot = token.indexOf('.');
  if (firstDot <= 0) return undefined;
  const b64 = token.slice(0, firstDot);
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
