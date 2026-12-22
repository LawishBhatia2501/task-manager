// Stage only the server sources and locked packages within Vercel's function root.
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const target = fileURLToPath(new URL('../server-build/', import.meta.url));
const local = fileURLToPath(new URL('../../backend/', import.meta.url));
const files = ['package.json', 'package-lock.json', 'src'];
mkdirSync(target, { recursive: true });
if (existsSync(join(local, 'package.json'))) {
  for (const file of files) cpSync(join(local, file), join(target, file), { recursive: true });
} else {
  // Frontend-only checkouts may exclude siblings. Fetch the exact public Git
  // commit Vercel is deploying, never a moving branch or a private credential.
  const sha = process.env.VERCEL_GIT_COMMIT_SHA;
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error('Include backend/ in the Vercel project sources');
  const dir = mkdtempSync(join(tmpdir(), 'taskflow-src-'));
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
  try {
    git('init', '--quiet');
    git('fetch', '--quiet', '--depth=1', 'https://github.com/LawishBhatia2501/task-manager.git', sha);
    if (git('rev-parse', 'FETCH_HEAD').trim() !== sha) throw new Error('Unexpected backend revision');
    git('checkout', 'FETCH_HEAD', '--', ...files.map(file => 'backend/' + file));
    for (const file of files) cpSync(join(dir, 'backend', file), join(target, file), { recursive: true });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
execFileSync('npm', ['ci', '--omit=dev', '--no-fund', '--no-audit'], { cwd: target, stdio: 'inherit' });
