import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
const [command = 'dev', ...args] = process.argv.slice(2);
const env = { ...process.env };
if (process.platform === 'darwin' && process.arch === 'arm64') {
  env.NEXT_TEST_WASM_DIR = dirname(require.resolve('@next/swc-wasm-nodejs/wasm.js'));
  args.unshift('--webpack');
}
const child = spawn(process.execPath, [require.resolve('next/dist/bin/next'), command, ...args], { env, stdio: 'inherit' });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
