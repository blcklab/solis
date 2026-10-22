import { cp, mkdir, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
const root = new URL('../', import.meta.url);
await rm(new URL('dist', root), { recursive: true, force: true });
const result = spawnSync(process.platform === 'win32' ? 'tsc.cmd' : 'tsc', ['-p', 'tsconfig.json'], { cwd: root, stdio: 'inherit' });
if (result.status !== 0) process.exit(result.status ?? 1);
await mkdir(new URL('dist/icons', root), { recursive: true });
await cp(new URL('src/icons/auto.svg', root), new URL('dist/icons/auto.svg', root));
