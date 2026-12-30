// Runs one command in all three apps: node scripts/run.mjs <setup|dev|build|start>
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const apps = [
  { name: 'landing', dir: 'landing', tool: 'npm' },
  { name: 'edge-store', dir: 'edge-store', tool: 'pnpm' },
  { name: 'edge-3.0', dir: 'edge-rewards-3.0', tool: 'pnpm' },
];
const tasks = {
  setup: { together: false, args: (tool) => (tool === 'npm' ? ['ci', '--force'] : ['install', '--frozen-lockfile']) },
  build: { together: false, args: () => ['run', 'build'] },
  dev: { together: true, args: () => ['run', 'dev'] },
  start: { together: true, args: () => ['run', 'start'] },
};

const task = tasks[process.argv[2]];
if (!task) {
  console.error('Use one of: ' + Object.keys(tasks).join(', '));
  process.exit(1);
}

const win = process.platform === 'win32';
const children = [];
let stopping = false;

function stopAll(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode !== null) continue;
    try {
      if (win) spawn('taskkill', ['/pid', String(child.pid), '/T', '/F']);
      else process.kill(-child.pid, 'SIGTERM');
    } catch {}
  }
  process.exitCode = code;
}

function run(app) {
  const child = spawn(app.tool, task.args(app.tool), {
    cwd: join(root, app.dir),
    shell: win,
    detached: !win,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.push(child);
  for (const stream of [child.stdout, child.stderr]) {
    let rest = '';
    stream.on('data', (chunk) => {
      const lines = (rest + chunk).split('\n');
      rest = lines.pop();
      for (const line of lines) console.log(`[${app.name}] ${line}`);
    });
  }
  return new Promise((resolve) => {
    child.on('error', (error) => {
      console.error(`[${app.name}] ${error.message}`);
      resolve(1);
    });
    child.on('exit', (code) => resolve(code ?? 0));
  });
}

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));

if (task.together) {
  console.log('\nOpen http://localhost:3200 once all three apps are ready. Ctrl+C stops them all.\n');
  await Promise.race(apps.map(run)).then((code) => stopAll(code));
} else {
  for (const app of apps) {
    const code = await run(app);
    if (stopping) break;
    if (code) {
      process.exitCode = code;
      break;
    }
  }
}
