import { writeAuth, resolveSiteUrl, resolveEngineUrl } from '../config/store.js';
import { decodeTokenPayload, isExpired } from '../engine-client/token.js';
import { question } from '../utils/prompt.js';
import { bold, cyan, dim, green, red, yellow } from '../utils/ansi.js';

function shortWallet(w: string): string {
  return w.length > 10 ? `${w.slice(0, 4)}…${w.slice(-4)}` : w;
}

/**
 * Pair the CLI to a Vizzor account. The user signs in with their wallet on the
 * web pairing page (SIWS) and copies the issued token back here. We decode the
 * token to display the account and persist it for subsequent requests; the
 * engine verifies the token on every call.
 */
export async function runPairing(): Promise<void> {
  const pairUrl = `${resolveSiteUrl()}/cli-pair`;

  console.log(bold('\nPair the Vizzor CLI\n'));
  console.log(`  1. Open ${cyan(pairUrl)} in your browser.`);
  console.log('  2. Connect your wallet and sign in (SIWS).');
  console.log('  3. Copy the pairing token it shows you.\n');
  console.log(dim(`  Engine: ${resolveEngineUrl()}\n`));

  const token = await question('Paste your pairing token: ');
  if (!token) {
    console.error(red('\nNo token entered. Pairing cancelled.'));
    process.exitCode = 1;
    return;
  }

  const payload = decodeTokenPayload(token);
  if (!payload) {
    console.error(
      red('\nThat doesn’t look like a valid pairing token.') +
        dim('\nCopy the full token from the pairing page and try again.'),
    );
    process.exitCode = 1;
    return;
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (isExpired(payload, nowSeconds)) {
    console.error(
      yellow('\nThat token has already expired.') +
        dim('\nGenerate a fresh one on the pairing page and paste it here.'),
    );
    process.exitCode = 1;
    return;
  }

  writeAuth({
    mode: 'hosted',
    token,
    walletAddress: payload.wallet,
    tier: payload.tier,
    exp: payload.exp,
  });

  const expDate = new Date(payload.exp * 1000).toISOString().slice(0, 10);
  console.log(
    green('\n✓ Paired.') +
      ` ${shortWallet(payload.wallet)} · ${payload.tier} · expires ${expDate}\n`,
  );
  console.log(dim('Run `vizzor` to start chatting, or `vizzor health` to check the connection.\n'));
}
