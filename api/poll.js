const { db, cleanName, userKey, TTL, fail } = require('./_lib');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const q = req.query || {};
  const name = cleanName(q.name);
  const token = String(q.token || '');
  const after = Number(q.after) || 0;
  if (!name || !token) return res.status(400).json({ error: 'Data tidak valid' });
  try {
    const d = await db();
    const now = Date.now();
    const cutoff = now - TTL * 1000;

    // Perbarui "terakhir terlihat" sekaligus memvalidasi token
    const r = await d.collection('users').updateOne(
      { _id: userKey(name), token, lastSeen: { $gt: cutoff } },
      { $set: { lastSeen: now, seenAt: new Date(now) } }
    );
    if (!r.matchedCount) return res.status(401).json({ error: 'Sesi habis' });

    const [users, recent] = await Promise.all([
      d.collection('users').find({ lastSeen: { $gt: cutoff } }, { projection: { name: 1 } }).sort({ name: 1 }).toArray(),
      d.collection('msgs').find({ _id: { $gt: after - 5 } }).sort({ _id: -1 }).limit(100).toArray(),
    ]);

    // Tumpang tindih 5 id agar pesan yang masuk hampir bersamaan tidak terlewat; klien membuang duplikat.
    const messages = recent.reverse().map((m) => ({ id: m._id, from: m.from, text: m.text, time: m.time, file: m.file }));
    return res.status(200).json({ online: users.map((u) => u.name), messages });
  } catch (e) { return fail(res, e); }
};
