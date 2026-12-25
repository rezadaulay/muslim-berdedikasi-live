# Muslim Berdedikasi Live

Platform testimoni langsung untuk acara Muslim Berdedikasi 9. Pengunjung mengirim testimoni melalui formulir, kurator memoderasi kiriman, dan testimoni yang disetujui ditampilkan bergiliran pada videotron.

## Fitur

- Formulir pengunjung dengan dukungan akses melalui kode QR.
- Panel kurator untuk menyetujui atau menolak testimoni.
- Layar videotron 16:9 dengan rotasi testimoni dan visual cadangan saat koneksi terganggu.
- Kontrol penerimaan formulir dan penayangan yang terpisah.
- Penyimpanan PostgreSQL dengan Supabase untuk deployment dan PGlite untuk pengembangan lokal.

## Teknologi

Next.js 16, React 19, TypeScript, PostgreSQL, Supabase Auth, dan Netlify.

## Menjalankan secara lokal

Prasyaratnya Node.js 24 dan pnpm 11.

```bash
pnpm install
node scripts/local-setup.mjs
pnpm dev
```

Skrip setup membuat konfigurasi lokal di `.env.development.local`. Gunakan nilai `LOCAL_ADMIN_PASSWORD` di berkas tersebut untuk masuk sebagai kurator lokal.

| Halaman | Fungsi |
| --- | --- |
| `/` | Layar videotron |
| `/isi` | Formulir pengunjung |
| `/atur` | Login dan moderasi kurator |

## Konfigurasi cloud

Salin nama variabel dari `.env.example` ke pengaturan environment hosting. Isi `DATABASE_URL`, `DATABASE_CA_CERT_BASE64`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `CURATOR_USER_ID`, dan `APP_ORIGIN` sesuai proyek. Gunakan sertifikat CA resmi Supabase untuk verifikasi TLS. Jangan mengaktifkan `LOCAL_MODE` di hosting.

Terapkan migrasi di `supabase/migrations` pada proyek Supabase yang dituju. Buat akun kurator melalui Supabase Auth dan gunakan ID pengguna tersebut pada konfigurasi. Untuk hak akses database minimum, siapkan peran runtime dan terapkan `supabase/runtime-grants.sql` sesuai konfigurasi database.

Konfigurasi build Netlify tersedia di `netlify.toml`. Simpan kredensial di environment hosting dan hindari memasukkannya ke Git.

## Pengujian

```bash
pnpm typecheck
pnpm test
pnpm build
```

Dengan server lokal berjalan, gunakan `pnpm test:browser` dan `pnpm test:http`. Tes browser memerlukan Chrome lokal atau `CHROME_PATH`. Pengujian cloud memerlukan proyek uji khusus dan konfigurasi privat karena dapat mengubah status tayangan sementara.

## Operasional acara

Sebelum acara, uji kode QR, pengiriman, moderasi, dan kontrol tayangan pada perangkat di lokasi. Ukur waktu pembaruan layar menggunakan jaringan venue.
