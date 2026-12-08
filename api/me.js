const { db, sessionUser, fail } = require('./_lib');

// Dipanggil saat halaman dibuka: kembalikan nama jika cookie sesi masih berlaku.
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).end();
  try {
    const user = await sessionUser(await db(), req);
    if (!user) return res.status(401).json({ error: 'Belum masuk' });
    return res.status(200).json({ name: user.name });
  } catch (e) { return fail(res, e); }
};
