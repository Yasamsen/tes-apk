// Helper Redis (Upstash REST) tanpa dependensi.
// Variabel env dibuat otomatis saat Upstash Redis dihubungkan lewat Vercel Storage / Marketplace.
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

async function redis(commands) {
  if (!URL_ || !TOKEN) throw new Error('NO_REDIS');
  const r = await fetch(URL_ + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!r.ok) throw new Error('REDIS_HTTP_' + r.status);
  const out = await r.json();
  return out.map((x) => { if (x.error) throw new Error(x.error); return x.result; });
}

function parseBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  try { return JSON.parse(req.body || '{}'); } catch { return {}; }
}

function cleanName(n) { return String(n || '').trim().replace(/\s+/g, ' ').slice(0, 20); }
const tokKey = (name) => 'tok:' + name.toLowerCase();
const TTL = 40; // detik: pengguna dianggap offline jika tidak polling selama ini

function fail(res, e) {
  if (e.message === 'NO_REDIS') return res.status(503).json({ error: 'NO_REDIS' });
  console.error(e);
  return res.status(500).json({ error: 'Server error' });
}

module.exports = { redis, parseBody, cleanName, tokKey, TTL, fail };
