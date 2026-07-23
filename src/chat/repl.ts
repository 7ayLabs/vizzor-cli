import { createInterface } from 'node:readline';
import { streamChat } from '../engine-client/client.js';
import type { ChatMessage } from '../engine-client/client.js';
import { readAuth, readCliConfig } from '../config/store.js';
import { bold, cyan, dim, gray, red } from '../utils/ansi.js';
import { renderError } from '../utils/render-error.js';
import { handleSlashCommand, DATA_COMMANDS } from './commands.js';

const MAX_HISTORY = 20;

function banner(): void {
  const auth = readAuth();
  console.log(bold('\nVizzor') + dim(' — hosted engine\n'));
  if (auth) {
    const w = auth.walletAddress;
    console.log(
      dim(`Paired as ${w.slice(0, 4)}…${w.slice(-4)} · ${auth.tier}`) + '\n',
    );
  }
  console.log(dim('Type a message and press enter. /help for commands, /exit to quit.\n'));
}

function help(): void {
  const dataLines = DATA_COMMANDS.map(
    ([cmd, desc]) => `  ${cyan(cmd.padEnd(18))} ${dim(desc)}`,
  );
  console.log(
    [
      '',
      bold('Data commands'),
      ...dataLines,
      '',
      bold('Session'),
      `  ${cyan('/help'.padEnd(18))} ${dim('show this help')}`,
      `  ${cyan('/clear'.padEnd(18))} ${dim('reset the conversation')}`,
      `  ${cyan('/exit'.padEnd(18))} ${dim('quit')}`,
      '',
      dim('Anything else is sent to the engine as a prompt — predictions and'),
      dim('trade plans come back inline.'),
      '',
    ].join('\n'),
  );
}

/** Interactive streaming chat against the hosted engine. */
export async function runChat(): Promise<void> {
  if (!readAuth()) {
    console.error(
      red('Not paired.') + ' Run ' + cyan('vizzor setup') + ' to pair your account first.',
    );
    process.exitCode = 1;
    return;
  }

  banner();
  const history: ChatMessage[] = [];
  const timezone = readCliConfig().timezone;

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: cyan('› '),
  });
  rl.prompt();

  for await (const rawLine of rl) {
    const line = rawLine.trim();

    if (!line) {
      rl.prompt();
      continue;
    }
    if (line === '/exit' || line === '/quit') break;
    if (line === '/help') {
      help();
      rl.prompt();
      continue;
    }
    if (line === '/clear') {
      history.length = 0;
      console.log(dim('Conversation reset.\n'));
      rl.prompt();
      continue;
    }

    // Data slash-commands (/scan, /track, /audit, /price, /trends) hit
    // dedicated engine endpoints instead of a full chat turn.
    if (line.startsWith('/') && (await handleSlashCommand(line))) {
      rl.prompt();
      continue;
    }

    history.push({ role: 'user', content: line });

    try {
      const full = await streamTurn(history, timezone);
      history.push({ role: 'assistant', content: full });
      trimHistory(history);
    } catch (err) {
      renderError(err);
    }

    rl.prompt();
  }

  rl.close();
  console.log(dim('\nBye.\n'));
}

async function streamTurn(history: ChatMessage[], timezone?: string): Promise<string> {
  let full = '';
  let sawText = false;

  const opts = timezone ? { metadata: { timezone } } : undefined;
  for await (const evt of streamChat(history, opts)) {
    switch (evt.event) {
      case 'text': {
        const delta = readDelta(evt.data);
        if (delta) {
          process.stdout.write(delta);
          full += delta;
          sawText = true;
        }
        break;
      }
      case 'tool_start': {
        const tool = readTool(evt.data);
        if (tool) process.stdout.write(gray(`\n· ${tool}…\n`));
        break;
      }
      case 'tool_result':
        break;
      case 'done': {
        const finalText = readFinal(evt.data);
        if (!sawText && finalText) {
          process.stdout.write(finalText);
          full = finalText;
        }
        break;
      }
      case 'error': {
        const msg = readError(evt.data);
        process.stdout.write(red(`\n${msg}\n`));
        break;
      }
      default:
        break;
    }
  }

  process.stdout.write('\n\n');
  return full;
}

function trimHistory(history: ChatMessage[]): void {
  if (history.length > MAX_HISTORY) history.splice(0, history.length - MAX_HISTORY);
}

// --- SSE payload readers (defensive: the engine owns the shapes) ----------

function readDelta(data: unknown): string {
  if (data && typeof data === 'object' && 'delta' in data) {
    const d = (data as { delta: unknown }).delta;
    if (typeof d === 'string') return d;
  }
  return '';
}

function readTool(data: unknown): string {
  if (data && typeof data === 'object' && 'tool' in data) {
    const t = (data as { tool: unknown }).tool;
    if (typeof t === 'string') return t;
  }
  return '';
}

function readFinal(data: unknown): string {
  if (data && typeof data === 'object' && 'fullText' in data) {
    const t = (data as { fullText: unknown }).fullText;
    if (typeof t === 'string') return t;
  }
  return '';
}

function readError(data: unknown): string {
  if (typeof data === 'string') return data;
  if (data && typeof data === 'object') {
    const o = data as { message?: unknown; error?: unknown };
    if (typeof o.message === 'string') return o.message;
    if (typeof o.error === 'string') return o.error;
  }
  return 'Unknown error';
}
