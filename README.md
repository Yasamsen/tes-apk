# ChatKu

Grup obrolan web sederhana. Buka website, isi nama, langsung chat bersama semua pengguna.

- `public/index.html` : tampilan chat
- `api/join.js`, `api/send.js`, `api/poll.js` : fungsi serverless Vercel
- Penyimpanan pesan: Upstash Redis (tanpa dependensi npm)

## Deploy ke Vercel

1. Import repo ini di Vercel (framework: Other).
2. Buka tab **Storage** pada project, pilih **Upstash Redis**, lalu hubungkan ke project ini.
   Variabel `KV_REST_API_URL` dan `KV_REST_API_TOKEN` (atau `UPSTASH_REDIS_REST_URL` dan `UPSTASH_REDIS_REST_TOKEN`) ditambahkan otomatis.
3. Redeploy. Selesai.

Hanya 200 pesan terakhir yang disimpan. Nama yang sedang online tidak bisa dipakai orang lain.
