const crypto = require('crypto');
const { Binary } = require('mongodb');
const { db, parseBody, cleanName, activeUser, addMessage, fail } = require('./_lib');
const { MAX_BYTES, classify, safeName } = require('./_files');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const { name, token, filename, mime, data, text, duration } = parseBody(req);
  const clean = cleanName(name);
  if (!clean || !token || typeof data !== 'string' || !data) return res.status(400).json({ error: 'Data tidak valid' });
  const buf = Buffer.from(data, 'base64');
  if (!buf.length) return res.status(400).json({ error: 'File kosong' });
  if (buf.length > MAX_BYTES) return res.status(413).json({ error: 'File terlalu besar (maks 3 MB)' });
  try {
    const d = await db();
    if (!(await activeUser(d, clean, token))) return res.status(401).json({ error: 'Sesi habis' });

    const { kind, mime: safeMime } = classify(mime, buf);
    const fname = safeName(filename);
    const fid = crypto.randomBytes(16).toString('hex'); // 128 bit: tautan tidak bisa ditebak
    await d.collection('files').insertOne({
      _id: fid, data: new Binary(buf), mime: safeMime, name: fname, size: buf.length, kind, createdAt: new Date(),
    });

    const file = { id: fid, name: fname, mime: safeMime, size: buf.length, kind };
    const dur = Number(duration);
    if (kind === 'audio' && dur > 0 && dur < 3600) file.duration = Math.round(dur);
    const id = await addMessage(d, {
      from: clean, text: String(text || '').trim().slice(0, 1000), time: Date.now(), file,
    });
    return res.status(200).json({ ok: true, id });
  } catch (e) { return fail(res, e); }
};
