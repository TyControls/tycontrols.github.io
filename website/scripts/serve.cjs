// Local preview: accept the conventional --host / --port dev-server arguments.
const { spawn } = require('node:child_process');
const args = process.argv.slice(2);
const value = (flag, fallback) => args.includes(flag) ? args[args.indexOf(flag) + 1] : fallback;
const child = spawn('python3', ['-m', 'http.server', value('--port', '3000'), '--bind', value('--host', '127.0.0.1'), '--directory', 'build'], { stdio: 'inherit' });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
child.on('exit', code => process.exit(code ?? 1));
