# ChatKu

Grup obrolan web sederhana. Buka website, isi nama, langsung chat bersama semua pengguna.

- `public/index.html` : tampilan chat
- `api/join.js`, `api/send.js`, `api/poll.js` : fungsi serverless Vercel
- `api/upload.js`, `api/file.js` : kirim dan ambil lampiran (foto, pesan suara, file)
- Penyimpanan: MongoDB (driver resmi `mongodb`)

## Deploy ke Vercel

1. Import repo ini di Vercel (framework: Other).
2. Di **Settings > Environment Variables**, tambahkan:
   - `MONGODB_URI` : connection string MongoDB (mis. `mongodb+srv://user:pass@cluster.mongodb.net/`)
   - `MONGODB_DB` (opsional) : nama database, default `chatku`
3. Jika memakai MongoDB Atlas, di **Network Access** izinkan akses dari Vercel (`0.0.0.0/0`), karena IP Vercel berubah-ubah.
4. Redeploy. Selesai.

Koleksi `users`, `msgs`, `files`, dan `counters` dibuat otomatis. Hanya 200 pesan terakhir yang disimpan.

## Sesi login

- Setelah memilih nama, server memberi cookie `chatku_sid` (HttpOnly, SameSite=Lax, Secure di HTTPS) yang berlaku 30 hari. Refresh atau buka ulang situs langsung masuk otomatis.
- Nama pengirim selalu diambil server dari sesi, bukan dari klien.
- Nama dicadangkan untuk pemiliknya selama 30 hari sejak terakhir aktif. Tombol **Keluar** menghapus akun dan melepas nama.
- Perangkat/browser lain tidak bisa memakai nama yang sama selama nama itu masih dicadangkan.

## Lampiran

- Foto (dikecilkan otomatis ke maks 1600 px, bisa dipratinjau sebelum kirim dan dibuka layar penuh), pesan suara (maks 2 menit), dan file apa saja, maks 3 MB per file.
- Lampiran disimpan di koleksi `files` dan dihapus otomatis setelah 7 hari atau saat pesannya terhapus.
- Tautan file memakai ID acak 128 bit tanpa login; siapa pun yang punya tautannya bisa membukanya.
- File selain gambar/audio hanya bisa diunduh, tidak ditampilkan di browser.
