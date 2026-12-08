const { db, cookieToken, clearSession, fail } = require('./_lib');

// Keluar: hapus akun (nama dilepas untuk orang lain) dan cookie sesi.
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  try {
    const t = cookieToken(req);
    if (t) await (await db()).collection('users').deleteOne({ token: t });
    clearSession(req, res);
    return res.status(200).json({ ok: true });
  } catch (e) { return fail(res, e); }
};
