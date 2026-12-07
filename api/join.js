const crypto = require('crypto');
const { db, parseBody, cleanName, userKey, TTL, fail } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const { name, token } = parseBody(req);
  const clean = cleanName(name);
  if (!clean) return res.status(400).json({ error: 'Nama wajib diisi' });
  try {
    const users = (await db()).collection('users');
    const key = userKey(clean);
    const now = Date.now();
    const cutoff = now - TTL * 1000;

    // Sambung ulang memakai token lama (hanya jika sesi belum kedaluwarsa)
    if (token) {
      const r = await users.updateOne(
        { _id: key, token: String(token), lastSeen: { $gt: cutoff } },
        { $set: { lastSeen: now, seenAt: new Date(now) } }
      );
      if (r.matchedCount) return res.status(200).json({ name: clean, token });
    }

    // Klaim nama secara atomik: berhasil jika nama belum ada atau pemakai lamanya sudah offline.
    // Jika nama masih dipakai orang aktif, filter tidak cocok lalu upsert bentrok _id (E11000) => 409.
    const fresh = crypto.randomBytes(12).toString('hex');
    try {
      await users.updateOne(
        { _id: key, lastSeen: { $lte: cutoff } },
        { $set: { name: clean, token: fresh, lastSeen: now, seenAt: new Date(now) } },
        { upsert: true }
      );
    } catch (e) {
      if (e && e.code === 11000) return res.status(409).json({ error: 'Nama sedang dipakai, pilih nama lain' });
      throw e;
    }
    return res.status(200).json({ name: clean, token: fresh });
  } catch (e) { return fail(res, e); }
};
