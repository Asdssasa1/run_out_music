// Formatting + small shared helpers.
export const FORMATS = ['CD', 'CDr', 'Vinyl 12"', 'Vinyl 7"', 'Cassette', 'Reel-to-Reel'];
export const CONDITIONS = ['M', 'NM', 'VG+', 'VG', 'G'];
export const SCAN_TYPES = ['front', 'back', 'booklet', 'disc', 'inlay', 'insert', 'clipping', 'other'];

export const isSided = (format) => /vinyl|cassette|reel/i.test(format || '');

export function fmtDur(sec) {
  if (sec === null || sec === undefined || !Number.isFinite(Number(sec))) return '';
  const total = Math.max(0, Math.round(Number(sec)));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** "3:42", "03:42", "3.42", "3'42", "1:02:03", 222 → seconds | null */
export function parseDur(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v).trim().replace(/[’'´`.]/g, ':').replace(/[oO]/g, '0');
  if (/^\d+$/.test(s)) return Number(s);
  const parts = s.split(':');
  if (parts.length < 2 || parts.some((p) => !/^\d+$/.test(p))) return null;
  return parts.reduce((acc, p) => acc * 60 + Number(p), 0);
}

export function fmtHours(sec, t) {
  const total = Math.round(sec || 0);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return t('dash.hours', { h, m });
}

export const fmtBytes = (b) => {
  if (!b) return '';
  const u = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let n = b;
  while (n >= 1024 && i < u.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(n >= 100 || i === 0 ? 0 : 1)} ${u[i]}`;
};

export function audioTech(a) {
  if (!a) return '';
  const parts = [];
  if (a.bitsPerSample) parts.push(`${a.bitsPerSample}-bit`);
  if (a.sampleRate) parts.push(`${+(a.sampleRate / 1000).toFixed(2)} kHz`);
  const codec = (a.codec || a.container || '').replace(/^MPEG 1 Layer 3$/i, 'MP3');
  if (codec) parts.push(codec);
  if (!a.lossless && a.bitrate) parts.push(`${Math.round(a.bitrate / 1000)} kbps`);
  return parts.join(' / ');
}

export const uid = () => Math.random().toString(36).slice(2, 10);

export const allTracks = (release) => (release?.sections || []).flatMap((s) => s.tracks.map((t) => ({ ...t, sectionId: s.id, sectionName: s.name })));

/**
 * Chapter marks for a single-file section: track.start if set,
 * else continuing from the previous chapter. Unknown durations share the rest.
 */
export function chaptersFor(section) {
  const total = section?.audio?.duration || 0;
  const tracks = section?.tracks || [];
  const known = tracks.reduce((a, t) => a + (t.duration || 0), 0);
  const unknown = tracks.filter((t) => !t.duration).length;
  const fallback = unknown ? Math.max(0, (total - known) / unknown) : 0;
  const out = [];
  let cursor = 0;
  tracks.forEach((t) => {
    const start = t.start !== null && t.start !== undefined ? t.start : cursor;
    cursor = start + (t.duration || fallback);
    out.push({ trackId: t.id, title: t.title, position: t.position, start: Math.min(start, total || start) });
  });
  out.forEach((c, i) => {
    c.end = i < out.length - 1 ? Math.max(c.start, out[i + 1].start) : total || cursor;
  });
  return out;
}

export const sectionTotal = (section) => section.tracks.reduce((a, t) => a + (t.duration || 0), 0);

export function entityLink(type, name) {
  return `/scene?type=${encodeURIComponent(type)}&name=${encodeURIComponent(name)}`;
}

export const yearOf = (r) => Number(String(r?.year || '').match(/(19|20)\d{2}/)?.[0]) || null;

export function hexToRgb(hex) {
  const h = String(hex).replace('#', '').trim();
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
}

export const cx = (...c) => c.filter(Boolean).join(' ');

export function downloadText(filename, text, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
