import { readAuth, resolveEngineUrl, resolveSiteUrl } from '../config/store.js';
import { decodeTokenPayload, isExpired } from '../engine-client/token.js';
import { bold, cyan, dim, green, red, yellow, symbol } from '../utils/ansi.js';

function engineOrigin(): string {
  return resolveEngineUrl().replace(/\/v1$/, '');
}

/** Report pairing status + engine reachability. */
export async function runHealth(): Promise<void> {
  console.log(bold('\nVizzor CLI health\n'));
  console.log(`  Engine   ${cyan(resolveEngineUrl())}`);
  console.log(`  Site     ${cyan(resolveSiteUrl())}`);

  // Pairing
  const auth = readAuth();
  if (!auth) {
    console.log(`  Pairing  ${symbol(false)} not paired ${dim('(run `vizzor setup`)')}`);
  } else {
    const payload = decodeTokenPayload(auth.token);
    const nowSeconds = Math.floor(Date.now() / 1000);
    const expired = payload ? isExpired(payload, nowSeconds) : true;
    const w = auth.walletAddress;
    const short = w.length > 10 ? `${w.slice(0, 4)}…${w.slice(-4)}` : w;
    if (expired) {
      console.log(
        `  Pairing  ${symbol(false)} ${short} · ${auth.tier} ${yellow('(token expired — re-pair)')}`,
      );
    } else {
      const expDate = new Date(auth.exp * 1000).toISOString().slice(0, 10);
      console.log(`  Pairing  ${symbol(true)} ${short} · ${auth.tier} · expires ${expDate}`);
    }
  }

  // Reachability (public health endpoint at the engine origin)
  const url = `${engineOrigin()}/health`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      console.log(`  Engine   ${symbol(true)} reachable ${dim(`(${res.status})`)}`);
      console.log(green('\n✓ Ready.\n'));
    } else {
      console.log(`  Engine   ${symbol(false)} responded ${res.status}`);
      console.log(yellow('\nEngine reachable but unhealthy.\n'));
      process.exitCode = 1;
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.log(`  Engine   ${symbol(false)} unreachable ${dim(`(${msg})`)}`);
    console.log(red('\nCould not reach the engine.\n'));
    process.exitCode = 1;
  }
}
