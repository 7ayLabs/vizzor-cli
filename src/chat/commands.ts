import { getJson, postJson } from '../engine-client/client.js';
import { readCliConfig } from '../config/store.js';
import { renderError } from '../utils/render-error.js';
import { dim, gray, red } from '../utils/ansi.js';

interface ParsedArgs {
  positional: string[];
  chain?: string;
}

function parseArgs(rest: string): ParsedArgs {
  const tokens = rest.split(/\s+/).filter(Boolean);
  const positional: string[] = [];
  let chain: string | undefined;
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok === undefined) continue;
    if (tok === '--chain' || tok === '-c') {
      const next = tokens[i + 1];
      if (next !== undefined) {
        chain = next;
        i += 1;
      }
    } else if (tok.startsWith('--chain=')) {
      chain = tok.slice('--chain='.length);
    } else {
      positional.push(tok);
    }
  }
  return chain !== undefined ? { positional, chain } : { positional };
}

function resolveChain(explicit?: string): string | undefined {
  if (explicit) return explicit;
  const def = readCliConfig().defaultChain;
  return def && def.trim() ? def.trim() : undefined;
}

/** Cap + pretty-print an arbitrary engine result so it stays readable. */
function formatResult(data: unknown): string {
  if (typeof data === 'string') return data;
  let s: string;
  try {
    s = JSON.stringify(data, null, 2);
  } catch {
    s = String(data);
  }
  const CAP = 4000;
  if (s.length > CAP) s = s.slice(0, CAP) + dim(`\n… (${s.length - CAP} more chars truncated)`);
  return s;
}

async function withSpinner<T>(label: string, work: () => Promise<T>): Promise<T> {
  process.stdout.write(gray(`· ${label}…\n`));
  return work();
}

/**
 * Handle a data slash-command by calling the matching engine endpoint. Returns
 * `true` when the line was a recognised data command (handled here), `false`
 * when it should fall through to the chat engine.
 */
export async function handleSlashCommand(line: string): Promise<boolean> {
  if (!line.startsWith('/')) return false;
  const space = line.indexOf(' ');
  const name = (space === -1 ? line : line.slice(0, space)).toLowerCase();
  const rest = space === -1 ? '' : line.slice(space + 1).trim();

  switch (name) {
    case '/scan':
    case '/track':
    case '/audit': {
      const { positional, chain } = parseArgs(rest);
      const address = positional[0];
      if (!address) {
        console.error(red(`Usage: ${name} <address> [--chain <chain>]\n`));
        return true;
      }
      const path =
        name === '/scan'
          ? '/security/token'
          : name === '/track'
            ? '/security/wallet'
            : '/security/rug-check';
      const label =
        name === '/scan' ? 'scanning' : name === '/track' ? 'analyzing wallet' : 'auditing';
      const body: { address: string; chain?: string } = { address };
      const c = resolveChain(chain);
      if (c) body.chain = c;
      try {
        const result = await withSpinner(label, () => postJson<unknown>(path, body));
        console.log('\n' + formatResult(result) + '\n');
      } catch (err) {
        renderError(err);
      }
      return true;
    }

    case '/price': {
      const { positional } = parseArgs(rest);
      const symbol = positional[0];
      if (!symbol) {
        console.error(red('Usage: /price <symbol>\n'));
        return true;
      }
      try {
        const result = await withSpinner('fetching price', () =>
          getJson<unknown>(`/market/price/${encodeURIComponent(symbol)}`),
        );
        console.log('\n' + formatResult(result) + '\n');
      } catch (err) {
        renderError(err);
      }
      return true;
    }

    case '/trends': {
      try {
        const result = await withSpinner('fetching trends', () =>
          getJson<unknown>('/market/trending'),
        );
        console.log('\n' + formatResult(result) + '\n');
      } catch (err) {
        renderError(err);
      }
      return true;
    }

    default:
      return false;
  }
}

/** One-line summaries for the /help panel. */
export const DATA_COMMANDS: ReadonlyArray<[string, string]> = [
  ['/scan <address>', 'token security scan'],
  ['/track <address>', 'wallet forensics'],
  ['/audit <address>', 'rug-pull / contract audit'],
  ['/price <symbol>', 'live price'],
  ['/trends', 'trending tokens'],
];
