const { db, fail } = require('./_lib');
const { parseRange, contentDisposition } = require('./_files');

module.exports = async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.status(405).end();
  const q = req.query || {};
  const id = String(q.id || '');
  if (!/^[a-f0-9]{32}$/.test(id)) return res.status(400).end();
  try {
    const f = await (await db()).collection('files').findOne({ _id: id });
    if (!f) return res.status(404).json({ error: 'File tidak ditemukan atau sudah kedaluwarsa' });

    const buf = Buffer.from(f.data.buffer);
    const inline = (f.kind === 'image' || f.kind === 'audio' || f.kind === 'video') && !q.dl;
    res.setHeader('Content-Type', f.mime);
    res.setHeader('Content-Disposition', contentDisposition(f.name, inline));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); // isi file tidak pernah berubah per id
    res.setHeader('Accept-Ranges', 'bytes');

    const range = parseRange(req.headers.range, buf.length);
    if (range === 'bad') {
      res.setHeader('Content-Range', `bytes */${buf.length}`);
      return res.status(416).end();
    }
    if (range) {
      const part = buf.subarray(range.start, range.end + 1);
      res.setHeader('Content-Range', `bytes ${range.start}-${range.end}/${buf.length}`);
      res.setHeader('Content-Length', part.length);
      return res.status(206).send(part);
    }
    res.setHeader('Content-Length', buf.length);
    return res.status(200).send(buf);
  } catch (e) { return fail(res, e); }
};
