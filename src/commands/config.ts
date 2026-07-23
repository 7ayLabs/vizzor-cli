import { readCliConfig, writeCliConfig, resolveEngineUrl } from '../config/store.js';
import type { CliConfig } from '../config/store.js';
import { cliConfigPath, authFilePath } from '../config/paths.js';
import { bold, cyan, dim, green, red } from '../utils/ansi.js';

const SETTABLE = ['engineUrl', 'defaultChain', 'timezone'] as const;
type SettableKey = (typeof SETTABLE)[number];

function isSettable(key: string): key is SettableKey {
  return (SETTABLE as readonly string[]).includes(key);
}

export function handleConfigShow(): void {
  const cfg = readCliConfig();
  console.log(bold('\nConfiguration\n'));
  console.log(`  engineUrl     ${cyan(resolveEngineUrl())}${cfg.engineUrl ? '' : dim(' (default)')}`);
  console.log(`  defaultChain  ${cfg.defaultChain ?? dim('(unset)')}`);
  console.log(`  timezone      ${cfg.timezone ?? dim('(unset)')}`);
  console.log(dim(`\n  config: ${cliConfigPath()}`));
  console.log(dim(`  auth:   ${authFilePath()}\n`));
}

export function handleConfigGet(key: string): void {
  if (!isSettable(key)) {
    console.error(red(`Unknown key "${key}".`) + dim(` Settable: ${SETTABLE.join(', ')}`));
    process.exitCode = 1;
    return;
  }
  const value = readCliConfig()[key];
  console.log(value ?? '');
}

export function handleConfigSet(key: string, value: string): void {
  if (!isSettable(key)) {
    console.error(red(`Unknown key "${key}".`) + dim(` Settable: ${SETTABLE.join(', ')}`));
    process.exitCode = 1;
    return;
  }
  const cfg: CliConfig = readCliConfig();
  cfg[key] = value;
  writeCliConfig(cfg);
  console.log(green(`✓ set ${key} = ${value}`));
}

export function handleConfigPath(): void {
  console.log(cliConfigPath());
}
