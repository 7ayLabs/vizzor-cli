// Tiny ANSI helpers — no dependency. Respects NO_COLOR and non-TTY output.

const enabled = process.stdout.isTTY === true && !process.env['NO_COLOR'];

function wrap(open: number, close: number) {
  return (s: string): string => (enabled ? `\x1b[${open}m${s}\x1b[${close}m` : s);
}

export const dim = wrap(2, 22);
export const bold = wrap(1, 22);
export const red = wrap(31, 39);
export const green = wrap(32, 39);
export const yellow = wrap(33, 39);
export const cyan = wrap(36, 39);
export const gray = wrap(90, 39);

export function symbol(ok: boolean): string {
  return ok ? green('✓') : red('✗');
}
