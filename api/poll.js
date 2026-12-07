const { redis, cleanName, tokKey, TTL, fail } = require('./_lib');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const q = req.query || {};
  const name = cleanName(q.name);
  const token = String(q.token || '');
  const after = Number(q.after) || 0;
  if (!name || !token) return res.status(400).json({ error: 'Data tidak valid' });
  try {
    const now = Date.now();
    const [cur, , , , online, raw] = await redis([
      ['GET', tokKey(name)],
      ['EXPIRE', tokKey(name), TTL],
      ['ZADD', 'online', now, name],
      ['ZREMRANGEBYSCORE', 'online', 0, now - TTL * 1000],
      ['ZRANGE', 'online', 0, -1],
      ['LRANGE', 'msgs', 0, 99],
    ]);
    if (cur !== token) return res.status(401).json({ error: 'Sesi habis' });
    // Tumpang tindih 5 id agar pesan yang masuk hampir bersamaan tidak terlewat; klien membuang duplikat.
    const messages = raw
      .map((s) => { try { return JSON.parse(s); } catch { return null; } })
      .filter((m) => m && m.id > after - 5)
      .reverse();
    return res.status(200).json({ online, messages });
  } catch (e) { return fail(res, e); }
};
