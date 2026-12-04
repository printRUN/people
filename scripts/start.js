/* Start Electron with a clean environment.
 *
 * Some Windows toolchains (and this project's test environment) export
 * ELECTRON_RUN_AS_NODE=1 globally. In that mode electron.exe behaves like
 * plain node and exits immediately, so the launcher strips it first.
 */
'use strict';

const { spawn } = require('node:child_process');
const path = require('node:path');
const electron = require('electron');

const root = path.join(__dirname, '..');
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const child = spawn(electron, ['.', ...process.argv.slice(2)], {
  cwd: root,
  env,
  stdio: 'inherit',
  windowsHide: false,
});

child.on('error', (error) => {
  console.error('[anian] failed to start Electron:', error);
  process.exit(1);
});

child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});
