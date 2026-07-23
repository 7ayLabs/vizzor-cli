import { NotPairedError, EngineError } from '../engine-client/client.js';
import { cyan, red, yellow } from './ansi.js';

/** Human-render an engine/client error to stderr with an actionable hint. */
export function renderError(err: unknown): void {
  if (err instanceof NotPairedError) {
    console.error(red('\nNot paired.') + ' Run ' + cyan('vizzor setup') + ' to pair your account.\n');
    return;
  }
  if (err instanceof EngineError) {
    if (err.status === 401 || err.status === 403) {
      console.error(
        yellow('\nYour session was rejected.') +
          ' It may have expired — run ' +
          cyan('vizzor setup') +
          ' to re-pair.\n',
      );
    } else if (err.status === 402) {
      console.error(yellow('\nThat needs a higher plan.') + ` ${err.message}\n`);
    } else {
      console.error(red(`\nEngine error (${err.status}): ${err.message}\n`));
    }
    return;
  }
  const msg = err instanceof Error ? err.message : String(err);
  console.error(red(`\n${msg}\n`));
}
