const { spawn } = require('child_process');
const path = require('path');

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const services = [
  { name: 'backend', cwd: path.join(__dirname, 'backend'), color: '\x1b[36m' },
  { name: 'frontend', cwd: path.join(__dirname, 'frontend'), color: '\x1b[35m' },
];

const reset = '\x1b[0m';
const children = [];

function prefixStream(stream, prefix, target) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      target.write(`${prefix} ${line}\n`);
    }
  });
  stream.on('end', () => {
    if (buffer) target.write(`${prefix} ${buffer}\n`);
  });
}

for (const svc of services) {
  const child = spawn(npmCmd, ['run', 'dev'], {
    cwd: svc.cwd,
    shell: isWin,
    env: process.env,
  });
  const tag = `${svc.color}[${svc.name}]${reset}`;
  prefixStream(child.stdout, tag, process.stdout);
  prefixStream(child.stderr, tag, process.stderr);

  child.on('exit', (code) => {
    console.log(`${tag} exited with code ${code ?? 0}`);
  });
  children.push(child);
}

function shutdown() {
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGINT');
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

