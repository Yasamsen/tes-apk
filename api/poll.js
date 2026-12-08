const { db, TTL, cookieToken, fail } = require('./_lib');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const token = cookieToken(req);
  if (!token) return res.status(401).json({ error: 'Sesi habis' });
  const after = Number((req.query || {}).after) || 0;
  try {
    const d = await db();
    const now = Date.now();
    const cutoff = now - TTL * 1000;

    // Tiga query dijalankan paralel (satu bolak-balik, bukan tiga). Update sekaligus memvalidasi sesi;
    // jika tidak cocok, hasil query lain dibuang.
    const [r, users, recent] = await Promise.all([
      d.collection('users').updateOne({ token }, { $set: { lastSeen: now, seenAt: new Date(now) } }),
      d.collection('users').find({ lastSeen: { $gt: cutoff } }, { projection: { name: 1 } }).sort({ name: 1 }).toArray(),
      d.collection('msgs').find({ _id: { $gt: after - 5 } }).sort({ _id: -1 }).limit(100).toArray(),
    ]);
    if (!r.matchedCount) return res.status(401).json({ error: 'Sesi habis' });

    // Tumpang tindih 5 id agar pesan yang masuk hampir bersamaan tidak terlewat; klien membuang duplikat.
    const messages = recent.reverse().map((m) => ({ id: m._id, from: m.from, text: m.text, time: m.time, file: m.file }));
    return res.status(200).json({ online: users.map((u) => u.name), messages });
  } catch (e) { return fail(res, e); }
};
