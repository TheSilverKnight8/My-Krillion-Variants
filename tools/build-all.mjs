// Rebuild every game's answer lists from its seed, then extend the schedules.
// Usage: node tools/build-all.mjs [--offline]
import { execFileSync } from 'node:child_process';
import { GAMES } from '../js/config.js';

const root = new URL('..', import.meta.url).pathname;
const extra = process.argv.includes('--offline') ? ['--offline'] : [];
const env = { ...process.env, NODE_USE_ENV_PROXY: '1' };
for (const g of GAMES) execFileSync('node', ['--no-warnings', `${root}tools/build.mjs`, g.id, ...extra], { stdio: 'inherit', env });
execFileSync('node', [`${root}tools/schedule.mjs`, 'all'], { stdio: 'inherit' });
