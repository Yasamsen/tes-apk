const crypto = require('crypto');
const { db, parseBody, cleanName, userKey, SESSION_DAYS, TOKEN_RE, cookieToken, setSession, fail } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const body = parseBody(req);
  const clean = cleanName(body.name);
  if (!clean) return res.status(400).json({ error: 'Nama wajib diisi' });
  try {
    const users = (await db()).collection('users');
    const key = userKey(clean);
    const now = Date.now();

    // Token pemilik: dari cookie; atau token lama dari localStorage (migrasi sesi versi sebelumnya).
    const legacy = TOKEN_RE.test(String(body.token || '')) ? String(body.token) : '';
    const owner = cookieToken(req) || legacy;
    const mine = owner ? await users.findOne({ token: owner }) : null;

    // Sudah pemilik nama ini: segarkan sesi dan perpanjang masa berlakunya.
    if (mine && mine._id === key) {
      await users.updateOne({ _id: key, token: owner }, { $set: { name: clean, lastSeen: now, seenAt: new Date(now) } });
      setSession(req, res, owner);
      return res.status(200).json({ name: clean });
    }

    // Klaim nama baru secara atomik: berhasil jika nama belum ada atau pemakai lamanya sudah tidak aktif
    // lebih dari SESSION_DAYS. Jika masih dicadangkan orang lain, upsert bentrok _id (E11000) => 409.
    const fresh = crypto.randomBytes(24).toString('hex');
    try {
      await users.updateOne(
        { _id: key, seenAt: { $lt: new Date(now - SESSION_DAYS * 86400 * 1000) } },
        { $set: { name: clean, token: fresh, lastSeen: now, seenAt: new Date(now) } },
        { upsert: true }
      );
    } catch (e) {
      if (e && e.code === 11000) return res.status(409).json({ error: 'Nama sudah dipakai orang lain, pilih nama lain' });
      throw e;
    }
    if (mine) await users.deleteOne({ _id: mine._id, token: owner }); // ganti nama: lepas nama lama
    setSession(req, res, fresh);
    return res.status(200).json({ name: clean });
  } catch (e) { return fail(res, e); }
};
