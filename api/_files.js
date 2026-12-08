// Helper file tanpa dependensi (bisa diuji tanpa MongoDB).
const MAX_BYTES = 3 * 1024 * 1024; // batas ukuran asli file; JSON base64 + overhead tetap di bawah batas 4,5 MB Vercel

const AUDIO = new Set([
  'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav',
  'audio/x-wav', 'audio/aac', 'audio/x-m4a', 'audio/m4a',
]);

const VIDEO = new Set([
  'video/mp4', 'video/webm', 'video/quicktime', 'video/3gpp', 'video/ogg', 'video/x-m4v',
]);

const baseMime = (m) => String(m || '').split(';')[0].trim().toLowerCase();

// Tipe gambar ditentukan dari isi file (bukan dari klaim klien).
function sniffImage(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  const h = buf.subarray(0, 6).toString('latin1');
  if (h === 'GIF87a' || h === 'GIF89a') return 'image/gif';
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}

// image/audio/video boleh tampil inline; selain itu disimpan sebagai octet-stream dan hanya bisa diunduh
// (mencegah HTML/SVG/JS yang diunggah dijalankan browser).
function classify(mime, buf) {
  const img = sniffImage(buf);
  if (img) return { kind: 'image', mime: img };
  const b = baseMime(mime);
  if (AUDIO.has(b)) return { kind: 'audio', mime: b };
  if (VIDEO.has(b)) return { kind: 'video', mime: b };
  return { kind: 'file', mime: 'application/octet-stream' };
}

function safeName(n) {
  const s = String(n || '').replace(/[\\/\u0000-\u001f\u007f"]/g, '_').trim().slice(-100);
  return s || 'file';
}

// Header Range (dibutuhkan Safari/iOS untuk memutar audio). null = tanpa Range, 'bad' = tidak valid.
function parseRange(h, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(h || '').trim());
  if (!m || (m[1] === '' && m[2] === '')) return null;
  let s, e;
  if (m[1] === '') {
    const n = Number(m[2]);
    if (!n) return 'bad';
    s = Math.max(0, size - n); e = size - 1;
  } else {
    s = Number(m[1]); e = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (s > e || s >= size) return 'bad';
  return { start: s, end: e };
}

function contentDisposition(name, inline) {
  const ascii = name.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '_');
  return `${inline ? 'inline' : 'attachment'}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

module.exports = { MAX_BYTES, baseMime, sniffImage, classify, safeName, parseRange, contentDisposition };
