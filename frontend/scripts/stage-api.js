// A frontend-root Vercel project traces functions relative to frontend/.
// Keep the server package private, outside Vite's public and dist directories.
import { cpSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const source = new URL('../../backend/', import.meta.url);
const target = new URL('../server-build/', import.meta.url);
mkdirSync(target, { recursive: true });
for (const file of ['package.json', 'package-lock.json', 'src']) {
  cpSync(new URL(file, source), new URL(file, target), { recursive: true });
}
execFileSync('npm', ['ci', '--omit=dev', '--no-fund', '--no-audit'], {
  cwd: fileURLToPath(target),
  stdio: 'inherit',
});
