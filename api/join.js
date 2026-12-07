const crypto = require('crypto');
const { redis, parseBody, cleanName, tokKey, TTL, fail } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const { name, token } = parseBody(req);
  const clean = cleanName(name);
  if (!clean) return res.status(400).json({ error: 'Nama wajib diisi' });
  try {
    const key = tokKey(clean);
    // Sambung ulang memakai token lama
    if (token) {
      const [cur] = await redis([['GET', key]]);
      if (cur === token) {
        await redis([['EXPIRE', key, TTL], ['ZADD', 'online', Date.now(), clean]]);
        return res.status(200).json({ name: clean, token });
      }
    }
    const fresh = crypto.randomBytes(12).toString('hex');
    const [ok] = await redis([['SET', key, fresh, 'NX', 'EX', TTL]]);
    if (ok !== 'OK') return res.status(409).json({ error: 'Nama sedang dipakai, pilih nama lain' });
    await redis([['ZADD', 'online', Date.now(), clean]]);
    return res.status(200).json({ name: clean, token: fresh });
  } catch (e) { return fail(res, e); }
};
