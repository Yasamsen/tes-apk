// Helper MongoDB. Set variabel env MONGODB_URI (connection string) di Vercel.
const { MongoClient } = require('mongodb');

const URI = process.env.MONGODB_URI;
const DB_NAME = process.env.MONGODB_DB || 'chatku';
const TTL = 40; // detik: pengguna dianggap offline jika tidak polling selama ini

// Client dibuat sekali di luar handler agar dipakai ulang oleh invokasi "warm" (serverless).
// Disimpan di globalThis supaya tetap ada saat modul dimuat ulang.
let cached = globalThis.__chatkuMongo;
if (!cached) cached = globalThis.__chatkuMongo = { promise: null };

async function db() {
  if (!URI) throw new Error('NO_DB');
  if (!cached.promise) {
    const client = new MongoClient(URI, {
      maxPoolSize: 5,              // serverless: tiap instance punya pool sendiri; chat hanya butuh sedikit koneksi paralel
      minPoolSize: 0,              // jangan tahan koneksi menganggur
      maxIdleTimeMS: 30000,        // lepas koneksi menganggur dalam 30 detik
      connectTimeoutMS: 10000,     // batas waktu membuka koneksi
      serverSelectionTimeoutMS: 8000, // gagal cepat jika cluster tidak terjangkau (mis. IP belum diizinkan)
      socketTimeoutMS: 20000,      // operasi chat itu singkat; socket tidak boleh menggantung
    });
    cached.promise = client.connect().then(async (c) => {
      const d = c.db(DB_NAME);
      // Idempoten. seenAt (Date) dipakai TTL untuk membersihkan pengguna lama; logika online memakai lastSeen.
      await d.collection('users').createIndex({ seenAt: 1 }, { expireAfterSeconds: 3600 });
      return d;
    }).catch((e) => { cached.promise = null; throw e; });
  }
  return cached.promise;
}

function parseBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  try { return JSON.parse(req.body || '{}'); } catch { return {}; }
}

function cleanName(n) { return String(n || '').trim().replace(/\s+/g, ' ').slice(0, 20); }
const userKey = (name) => name.toLowerCase();

function fail(res, e) {
  if (e.message === 'NO_DB') return res.status(503).json({ error: 'NO_DB' });
  console.error(e);
  return res.status(500).json({ error: 'Server error' });
}

module.exports = { db, parseBody, cleanName, userKey, TTL, fail };
