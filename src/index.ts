import { Command } from 'commander';
import { VERSION } from './version.js';
import { runChat } from './chat/repl.js';
import { runPairing } from './pairing/pair.js';
import { runHealth } from './commands/health.js';
import { runUpdate } from './commands/update.js';
import {
  handleConfigShow,
  handleConfigGet,
  handleConfigSet,
  handleConfigPath,
} from './commands/config.js';

const nodeMajor = parseInt(process.versions.node, 10);
if (nodeMajor < 20) {
  console.error(`Vizzor CLI requires Node.js v20 or later (found v${process.versions.node}).`);
  process.exit(1);
}

const program = new Command();

program
  .name('vizzor')
  .description('Vizzor CLI — hosted crypto intelligence in your terminal.')
  .version(VERSION, '-v, --version');

program
  .command('setup')
  .description('Pair the CLI to your Vizzor account')
  .action(async () => {
    await runPairing();
  });

program
  .command('health')
  .description('Check pairing and engine connectivity')
  .action(async () => {
    await runHealth();
  });

program
  .command('update')
  .description('Check for a newer CLI version')
  .action(async () => {
    await runUpdate();
  });

const config = program.command('config').description('CLI preferences');
config
  .command('show')
  .description('Show current configuration')
  .action(() => {
    handleConfigShow();
  });
config
  .command('get <key>')
  .description('Read a setting')
  .action((key: string) => {
    handleConfigGet(key);
  });
config
  .command('set <key> <value>')
  .description('Set a setting (engineUrl, defaultChain, timezone)')
  .action((key: string, value: string) => {
    handleConfigSet(key, value);
  });
config
  .command('path')
  .description('Print the config file path')
  .action(() => {
    handleConfigPath();
  });

// Default: no subcommand → launch the interactive chat.
program.action(async () => {
  await runChat();
});

program.parseAsync(process.argv).catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
