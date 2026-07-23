import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { configDir, authFilePath, cliConfigPath } from './paths.js';

/**
 * The paired session record. Written by `vizzor setup`, read on every request
 * and sent as the `X-Vizzor-Auth` header. The token itself is an opaque,
 * server-signed string — the CLI only decodes the (unverified) payload to show
 * the wallet/tier/expiry; the engine verifies it on every call.
 */
export interface AuthRecord {
  mode: 'hosted';
  token: string;
  walletAddress: string;
  tier: string;
  /** Epoch seconds. */
  exp: number;
}

/** Thin-client preferences. None of this is secret. */
export interface CliConfig {
  /** Engine base URL, e.g. https://api.vizzor.ai/v1. */
  engineUrl?: string;
  /** Default chain for commands that take a --chain flag. */
  defaultChain?: string;
  /** IANA timezone for rendering timestamps. */
  timezone?: string;
}

const DEFAULT_ENGINE_URL = 'https://api.vizzor.ai/v1';

function ensureDir(): void {
  mkdirSync(configDir(), { recursive: true });
}

function readJson<T>(path: string): T | undefined {
  if (!existsSync(path)) return undefined;
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as T;
  } catch {
    return undefined;
  }
}

function writeJson(path: string, value: unknown): void {
  ensureDir();
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 });
}

export function readAuth(): AuthRecord | undefined {
  const rec = readJson<AuthRecord>(authFilePath());
  if (!rec || rec.mode !== 'hosted' || !rec.token) return undefined;
  return rec;
}

export function writeAuth(rec: AuthRecord): void {
  writeJson(authFilePath(), rec);
}

export function clearAuth(): void {
  if (existsSync(authFilePath())) writeJson(authFilePath(), {});
}

export function readCliConfig(): CliConfig {
  return readJson<CliConfig>(cliConfigPath()) ?? {};
}

export function writeCliConfig(cfg: CliConfig): void {
  writeJson(cliConfigPath(), cfg);
}

/**
 * Resolve the engine base URL. Precedence: env override → saved config →
 * default hosted endpoint. Enterprise users point this at their own engine.
 */
export function resolveEngineUrl(): string {
  const env = process.env['VIZZOR_HOSTED_ENGINE_URL'];
  if (env && env.trim()) return env.trim().replace(/\/$/, '');
  const saved = readCliConfig().engineUrl;
  if (saved && saved.trim()) return saved.trim().replace(/\/$/, '');
  return DEFAULT_ENGINE_URL;
}

/** Site base URL used for the browser pairing page. */
export function resolveSiteUrl(): string {
  const env = process.env['VIZZOR_SITE_URL'];
  if (env && env.trim()) return env.trim().replace(/\/$/, '');
  return 'https://vizzor.ai';
}
