import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
const zip = '.netlify/functions/___netlify-server-handler.zip';
if (!existsSync(zip)) throw Error('Jalankan Netlify Build terlebih dahulu.');
const list = spawnSync('unzip', ['-Z1', zip], { encoding: 'utf8', maxBuffer: 30e6 });
const data = spawnSync('unzip', ['-p', zip], { maxBuffer: 150e6 });
if (list.status !== 0 || data.status !== 0) throw Error('Paket tidak dapat diperiksa.');
const privateFiles = list.stdout.split('\n').filter(p => /(^|\/)(\.env|\.local-db\/|sample-netlify\/|\.temp\/)/.test(p));
const variables = ['SUPABASE_DB_PASSWORD','MB9_RUNTIME_PASSWORD','CURATOR_PASSWORD','CURATOR_EMAIL',
  'SUPABASE_ACCESS_TOKEN','DATABASE_URL','LOCAL_ADMIN_PASSWORD','LOCAL_SESSION_SECRET'];
for (const file of ['.env.provision.local','.env.development.local','.env.cloud.local'])
  if (existsSync(file)) process.loadEnvFile(file);
const matches = variables.filter(k => process.env[k] && data.stdout.includes(Buffer.from(process.env[k])));
console.log({ privateFiles: privateFiles.length, secretMatches: matches.length });
if (privateFiles.length || matches.length) process.exitCode = 1;
