// Helper MongoDB + sesi berbasis cookie. Set variabel env MONGODB_URI (connection string) di Vercel.
const { MongoClient } = require('mongodb');

const URI = process.env.MONGODB_URI;
const DB_NAME = process.env.MONGODB_DB || 'chatku';
const TTL = 40; // detik: pengguna dianggap offline jika tidak polling selama ini
const KEEP = 200; // jumlah pesan terakhir yang disimpan
const FILE_DAYS = 7; // file lampiran dihapus otomatis setelah sekian hari
const SESSION_DAYS = 30; // masa berlaku cookie sesi; nama pengguna dicadangkan selama ini sejak terakhir aktif
const COOKIE = 'chatku_sid';

// Client dibuat sekali di luar handler agar dipakai ulang oleh invokasi "warm" (serverless).
// Disimpan di globalThis supaya tetap ada saat modul dimuat ulang.
let cached = globalThis.__chatkuMongo;
if (!cached) cached = globalThis.__chatkuMongo = { promise: null };

// Buat index TTL; jika sudah ada dengan durasi lain (konflik opsi), hapus lalu buat ulang.
async function ensureTtl(d, coll, field, seconds) {
  const c = d.collection(coll);
  try {
    await c.createIndex({ [field]: 1 }, { expireAfterSeconds: seconds });
  } catch (e) {
    if (e && (e.code === 85 || e.code === 86)) {
      await c.dropIndex(`${field}_1`);
      await c.createIndex({ [field]: 1 }, { expireAfterSeconds: seconds });
    } else throw e;
  }
}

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
      // Idempoten. seenAt (Date) dipakai TTL untuk menghapus akun yang tidak aktif selama SESSION_DAYS.
      // Gagal membuat index tidak boleh menjatuhkan aplikasi; cukup dicatat.
      await Promise.all([
        ensureTtl(d, 'users', 'seenAt', SESSION_DAYS * 86400),
        ensureTtl(d, 'files', 'createdAt', FILE_DAYS * 86400),
        d.collection('users').createIndex({ token: 1 }),
      ]).catch((e) => console.error('index setup gagal:', e));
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

/* ---------- Sesi (cookie HttpOnly berisi token acak) ---------- */
const TOKEN_RE = /^[a-f0-9]{24,64}$/;

function getCookie(req, name) {
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) {
      try { return decodeURIComponent(part.slice(i + 1).trim()); } catch { return ''; }
    }
  }
  return '';
}

const cookieToken = (req) => { const t = getCookie(req, COOKIE); return TOKEN_RE.test(t) ? t : ''; };

function cookieAttrs(req) {
  const https = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
  return `Path=/; HttpOnly; SameSite=Lax${https ? '; Secure' : ''}`;
}
function setSession(req, res, token) {
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; Max-Age=${SESSION_DAYS * 86400}; ${cookieAttrs(req)}`);
}
function clearSession(req, res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Max-Age=0; ${cookieAttrs(req)}`);
}

// Pengguna dari cookie sesi (atau null). Nama pengirim selalu diambil dari sini, bukan dari klien.
async function sessionUser(d, req) {
  const t = cookieToken(req);
  if (!t) return null;
  return d.collection('users').findOne({ token: t });
}

// Simpan pesan baru lalu buang pesan lama beserta file lampirannya
async function addMessage(d, doc) {
  const c = await d.collection('counters').findOneAndUpdate(
    { _id: 'msgid' }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' }
  );
  const id = (c && c.value ? c.value : c).seq;
  const msgs = d.collection('msgs');
  await msgs.insertOne({ _id: id, ...doc });
  // Pembersihan cukup tiap 10 pesan (hemat bolak-balik ke database; paling banyak KEEP+9 pesan tersimpan)
  if (id % 10 === 0) {
    const old = await msgs.find({ _id: { $lte: id - KEEP }, file: { $exists: true } }, { projection: { 'file.id': 1 } }).toArray();
    if (old.length) await d.collection('files').deleteMany({ _id: { $in: old.map((m) => m.file.id) } });
    await msgs.deleteMany({ _id: { $lte: id - KEEP } });
  }
  return id;
}

function fail(res, e) {
  if (e.message === 'NO_DB') return res.status(503).json({ error: 'NO_DB' });
  console.error(e);
  return res.status(500).json({ error: 'Server error' });
}

module.exports = {
  db, parseBody, cleanName, userKey, TTL, SESSION_DAYS, TOKEN_RE,
  cookieToken, setSession, clearSession, sessionUser, addMessage, fail,
};
