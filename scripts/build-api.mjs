import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { build } from 'esbuild';

await build({
  entryPoints: ['server.ts'],
  outfile: 'build/vonta-server.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  packages: 'external',
  target: 'node22',
});

// All function instances for this deployment must verify the same sample cookie.
await writeFile('build/demo-session.bin', randomBytes(32), { mode: 0o600 });
