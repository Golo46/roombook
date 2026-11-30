import { execFileSync } from 'node:child_process';

// Workers Builds installs dependencies before calling its configured deploy command.
if (process.env.WORKERS_CI === '1') {
  execFileSync('npm', ['run', 'build'], { stdio: 'inherit' });
  execFileSync('uv', ['run', 'pywrangler', 'sync'], { stdio: 'inherit' });
}
