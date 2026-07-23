import { VERSION } from '../version.js';
import { bold, cyan, dim, green, yellow } from '../utils/ansi.js';

interface NpmDistTags {
  latest?: string;
}

/**
 * Check npm for a newer release and print the upgrade command. The CLI does
 * not self-mutate the global install — it just tells the user the one line to
 * run, which keeps the update path transparent and permission-friendly.
 */
export async function runUpdate(): Promise<void> {
  console.log(bold('\nVizzor CLI') + dim(` v${VERSION}\n`));

  let latest: string | undefined;
  try {
    const res = await fetch('https://registry.npmjs.org/-/package/@vizzor/cli/dist-tags', {
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      latest = (await res.json() as NpmDistTags).latest;
    }
  } catch {
    /* offline or registry hiccup — fall through to the generic hint */
  }

  if (latest && latest !== VERSION) {
    console.log(yellow(`A newer version is available: v${latest}`));
  } else if (latest) {
    console.log(green('You’re on the latest version.'));
  }

  console.log('\nUpgrade with:\n  ' + cyan('npm install -g @vizzor/cli@latest') + '\n');
}
