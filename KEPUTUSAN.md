# Keputusan live testimoni Muslim Berdedikasi

## Tujuan dan lingkup

- Pengunjung membagikan kesan dan pengalaman selama mengikuti Muslim Berdedikasi kali ini dalam bentuk teks.
- Kurator memilih kiriman untuk ditampilkan di videotron saat jeda pada **hari terakhir acara**. Pertanyaan mengajak pengunjung mengingat pengalaman sepanjang acara.
- Versi pertama dibuat ringan untuk dipakai dalam dua hari, dengan tiga halaman dan satu akun admin untuk kurator.

## Infrastruktur dan perangkat

- **Netlify** untuk hosting dan API. Badge dimatikan dari pengaturan resmi proyek Netlify.
- **Supabase** untuk database PostgreSQL dan login kurator.
- Satu perangkat menjalankan panel kurator. Satu laptop terpisah menjalankan laman publik dalam layar penuh dan mencerminkannya ke videotron.
- Laman videotron mengecek status tayangan setiap 2 detik. Target perubahan dari panel ke layar di lokasi maksimal 3 detik. Jika koneksi terputus, layar kembali ke visual acara yang sudah dimuat.

## Halaman dan peran

| Halaman | Pengguna | Fungsi |
|---|---|---|
| Formulir pengunjung | Pengunjung | Dibuka dari QR tanpa login. Satu jawaban wajib dengan batas 300 karakter, nama panggilan opsional, dan persetujuan tayang wajib. |
| Panel kurator | Kurator | Meninjau kiriman, merapikan typo atau memendekkan kutipan tanpa mengubah makna, lalu menyetujui versi yang siap tayang. Simpan teks asli dan versi tayang. |
| Laman publik | Operator videotron | Dibuka sekali dalam mode layar penuh di laptop dan dicerminkan ke videotron. Halaman mengikuti status tayangan dari panel kurator tanpa perlu dimuat ulang. |

## Kendali dan alur acara

- **Formulir buka/tutup.** Kurator membuka formulir saat pengunjung mulai masuk dan menutupnya setelah jeda terakhir yang bisa dipakai untuk tayang. Formulir bisa tetap menerima kiriman saat sesi berlangsung. QR dikenalkan saat pembukaan dan bisa ditampilkan kembali saat jeda yang cukup panjang.
- **Tayangan aktif/nonaktif.** Pada hari terakhir, kurator menyalakan tayangan saat jeda dan mematikannya saat sesi berikutnya siap, mengikuti aba-aba tim panggung. Operator hanya menangani *mirroring* laptop ke videotron.
- Saat tayangan aktif, laman publik menampilkan satu kutipan yang sudah disetujui setiap 12 detik. Urutan dimulai dari kiriman terbaru berdasarkan waktu kirim, lalu bergerak ke kiriman yang lebih lama sebelum mengulang. Kutipan aktif tampil di kartu paling depan dengan tepi kartu bertumpuk di belakangnya. Tampilkan nama panggilan jika diisi.
- Jika tayangan nonaktif, antrean kosong, atau jeda terlalu singkat untuk membaca satu kutipan, videotron menampilkan visual acara. Jika visual acara belum tersedia, gunakan judul **Muslim Berdedikasi**.

## Komposisi videotron

- Rasio kanvas **4:5**.
- Judul bagian, kutipan, dan nama panggilan berada di **30% terbawah kanvas**, sesuai area aman di bawah sofa pengisi acara.
- Pada kanvas 1080 × 1350 piksel, area itu dimulai dari `y = 945` dan tingginya 405 piksel.

## Naskah yang dipakai

| Bagian | Teks |
|---|---|
| Judul formulir | **Bagikan kesanmu** |
| Pertanyaan utama | **Apa kesanmu selama mengikuti Muslim Berdedikasi kali ini?** |
| Petunjuk kolom | Ceritakan satu hal yang berkesan buatmu. Maksimal 300 karakter. |
| Label nama | Nama panggilan (opsional) |
| Persetujuan | Saya setuju kesan saya dan nama panggilan, jika diisi, boleh ditampilkan di videotron pada hari terakhir Muslim Berdedikasi bila dipilih panitia. |
| Tombol kirim | **Kirim kesan** |
| Pesan setelah terkirim | Terima kasih sudah berbagi kesan. Panitia akan membaca kirimanmu. |
| Judul kutipan di videotron | **Kesan Pengunjung** |
| Ajakan di samping QR | **Apa kesanmu selama mengikuti Muslim Berdedikasi kali ini?** Pindai QR untuk berbagi. |

## Pengecekan sebelum pintu dibuka

Tanpa gladi resik atau gladi bersih, lakukan satu pengecekan singkat di perangkat acara. Pindai QR, kirim satu contoh, setujui, lalu nyalakan dan matikan tayangan. Pastikan kutipan terbaca di 30% terbawah videotron dan visual acara kembali saat tayangan dimatikan.
