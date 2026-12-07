const { redis, parseBody, cleanName, tokKey, fail } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const { name, token, text } = parseBody(req);
  const clean = cleanName(name);
  const body = String(text || '').trim().slice(0, 1000);
  if (!clean || !token || !body) return res.status(400).json({ error: 'Data tidak valid' });
  try {
    const [cur, id] = await redis([['GET', tokKey(clean)], ['INCR', 'msgid']]);
    if (cur !== token) return res.status(401).json({ error: 'Sesi habis' });
    const msg = { id, from: clean, text: body, time: Date.now() };
    await redis([['LPUSH', 'msgs', JSON.stringify(msg)], ['LTRIM', 'msgs', 0, 199]]);
    return res.status(200).json({ ok: true, id });
  } catch (e) { return fail(res, e); }
};
