const { db, parseBody, cleanName, userKey, TTL, fail } = require('./_lib');

const KEEP = 200; // jumlah pesan terakhir yang disimpan

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const { name, token, text } = parseBody(req);
  const clean = cleanName(name);
  const body = String(text || '').trim().slice(0, 1000);
  if (!clean || !token || !body) return res.status(400).json({ error: 'Data tidak valid' });
  try {
    const d = await db();
    const now = Date.now();
    const user = await d.collection('users').findOne(
      { _id: userKey(clean), token: String(token), lastSeen: { $gt: now - TTL * 1000 } },
      { projection: { _id: 1 } }
    );
    if (!user) return res.status(401).json({ error: 'Sesi habis' });

    // ID berurutan lewat counter atomik
    const c = await d.collection('counters').findOneAndUpdate(
      { _id: 'msgid' },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: 'after' }
    );
    const id = (c && c.value ? c.value : c).seq;

    const msgs = d.collection('msgs');
    await msgs.insertOne({ _id: id, from: clean, text: body, time: now });
    await msgs.deleteMany({ _id: { $lte: id - KEEP } }); // sisakan KEEP pesan terakhir
    return res.status(200).json({ ok: true, id });
  } catch (e) { return fail(res, e); }
};
