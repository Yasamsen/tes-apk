const { db, parseBody, cleanName, activeUser, addMessage, fail } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const { name, token, text } = parseBody(req);
  const clean = cleanName(name);
  const body = String(text || '').trim().slice(0, 1000);
  if (!clean || !token || !body) return res.status(400).json({ error: 'Data tidak valid' });
  try {
    const d = await db();
    if (!(await activeUser(d, clean, token))) return res.status(401).json({ error: 'Sesi habis' });
    const id = await addMessage(d, { from: clean, text: body, time: Date.now() });
    return res.status(200).json({ ok: true, id });
  } catch (e) { return fail(res, e); }
};
