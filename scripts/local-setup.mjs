import { existsSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
if (existsSync('.env.development.local')) { console.error('.env.development.local sudah ada. Tidak diubah.'); process.exit(1); }
writeFileSync('.env.development.local', 'LOCAL_MODE=1\nLOCAL_ADMIN_PASSWORD=' + randomBytes(15).toString('base64url') + '\nLOCAL_SESSION_SECRET=' + randomBytes(32).toString('hex') + '\n', { mode: 0o600 });
console.log('Konfigurasi lokal dibuat di .env.development.local. Kata sandi kurator tersimpan di LOCAL_ADMIN_PASSWORD.');
