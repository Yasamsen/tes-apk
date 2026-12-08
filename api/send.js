const { db, parseBody, sessionUser, addMessage, fail } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const body = String(parseBody(req).text || '').trim().slice(0, 1000);
  if (!body) return res.status(400).json({ error: 'Data tidak valid' });
  try {
    const d = await db();
    const user = await sessionUser(d, req);
    if (!user) return res.status(401).json({ error: 'Sesi habis' });
    const id = await addMessage(d, { from: user.name, text: body, time: Date.now() });
    return res.status(200).json({ ok: true, id });
  } catch (e) { return fail(res, e); }
};
