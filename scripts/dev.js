const { spawn } = require('node:child_process');

const server = spawn(process.execPath, ['server/index.js'], { stdio: 'inherit' });
const client = spawn('npx', ['vite'], { stdio: 'inherit', shell: true });

function cleanup() {
  server.kill();
  client.kill();
  process.exit(0);
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
