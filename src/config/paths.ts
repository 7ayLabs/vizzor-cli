import { homedir } from 'node:os';
import { join } from 'node:path';

/**
 * Vizzor config lives under ~/.vizzor (override with VIZZOR_HOME). We keep two
 * files:
 *   - auth.json     the paired session token record (shape shared with the
 *                   hosted engine's CLI auth reader)
 *   - cli.json      thin-client preferences (engine URL, output, chain, tz)
 */
export function configDir(): string {
  const override = process.env['VIZZOR_HOME'];
  return override && override.trim() ? override : join(homedir(), '.vizzor');
}

export function authFilePath(): string {
  return join(configDir(), 'auth.json');
}

export function cliConfigPath(): string {
  return join(configDir(), 'cli.json');
}
