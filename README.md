# ChatKu

Grup obrolan web sederhana. Buka website, isi nama, langsung chat bersama semua pengguna.

- `public/index.html` : tampilan chat
- `api/join.js`, `api/send.js`, `api/poll.js` : fungsi serverless Vercel
- Penyimpanan: MongoDB (driver resmi `mongodb`)

## Deploy ke Vercel

1. Import repo ini di Vercel (framework: Other).
2. Di **Settings > Environment Variables**, tambahkan:
   - `MONGODB_URI` : connection string MongoDB (mis. `mongodb+srv://user:pass@cluster.mongodb.net/`)
   - `MONGODB_DB` (opsional) : nama database, default `chatku`
3. Jika memakai MongoDB Atlas, di **Network Access** izinkan akses dari Vercel (`0.0.0.0/0`), karena IP Vercel berubah-ubah.
4. Redeploy. Selesai.

Koleksi `users`, `msgs`, dan `counters` dibuat otomatis. Hanya 200 pesan terakhir yang disimpan.
Nama yang sedang online tidak bisa dipakai orang lain.
