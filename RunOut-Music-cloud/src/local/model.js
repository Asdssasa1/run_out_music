// Data model of a RunOut Music release + pure helpers (no I/O here).
import { resolveMediaUrl } from './media-urls.js';
// Ported unchanged from the original server/model.js, except uid(): Web Crypto instead of node:crypto.

export const FORMATS = ['CD', 'CDr', 'Vinyl 12"', 'Vinyl 7"', 'Cassette', 'Reel-to-Reel'];
export const CONDITIONS = ['M', 'NM', 'VG+', 'VG', 'G'];
export const SCAN_TYPES = ['front', 'back', 'booklet', 'disc', 'inlay', 'insert', 'clipping', 'other'];
export const ENTITY_TYPES = ['artist', 'person', 'studio', 'label', 'city', 'plant'];

export const uid = (len = 8) => {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
};

export const formatId = (seq) => `ROM-${String(seq).padStart(4, '0')}`;

const str = (v, max = 2000) => (v === undefined || v === null ? '' : String(v)).slice(0, max).trim();
const strList = (v) =>
  (Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[,;\n]/) : [])
    .map((s) => str(s, 200))
    .filter(Boolean);

/** "03:42" | "3:42" | "1:02:03" | 222 → seconds (number) or null */
export function parseDuration(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? Math.round(v * 1000) / 1000 : null;
  const s = String(v).trim().replace(/[’'´`.]/g, ':');
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s);
  const parts = s.split(':').map((p) => p.trim());
  if (parts.some((p) => !/^\d+$/.test(p))) return null;
  return parts.reduce((acc, p) => acc * 60 + Number(p), 0);
}

export function formatDuration(sec) {
  if (sec === null || sec === undefined || !Number.isFinite(sec)) return '';
  const total = Math.round(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m).padStart(2, '0');
  return h ? `${h}:${mm}:${String(s).padStart(2, '0')}` : `${mm}:${String(s).padStart(2, '0')}`;
}

function normAudio(a) {
  if (!a || typeof a !== 'object' || !a.file) return null;
  return {
    file: str(a.file, 500),
    originalName: str(a.originalName, 300),
    size: Number(a.size) || 0,
    duration: Number(a.duration) || null,
    codec: str(a.codec, 100),
    container: str(a.container, 100),
    sampleRate: Number(a.sampleRate) || null,
    bitsPerSample: Number(a.bitsPerSample) || null,
    channels: Number(a.channels) || null,
    bitrate: Number(a.bitrate) || null,
    lossless: !!a.lossless,
    uploadedAt: str(a.uploadedAt, 40),
    // demo recordings: a recipe for the live Web Audio synthesiser instead of a file
    synth: a.synth && typeof a.synth === 'object'
      ? { style: str(a.synth.style, 20), seed: Number(a.synth.seed) >>> 0, medium: str(a.synth.medium, 12) }
      : null,
  };
}

function normTrack(t = {}, keepAudio) {
  return {
    id: str(t.id, 40) || uid(),
    position: str(t.position, 12),
    title: str(t.title, 300),
    duration: parseDuration(t.duration),
    start: parseDuration(t.start),
    note: str(t.note, 5000),
    audio: keepAudio ? normAudio(t.audio) : null,
  };
}

function normSection(s = {}, keepAudio) {
  return {
    id: str(s.id, 40) || uid(),
    name: str(s.name, 100) || 'Tracks',
    audio: keepAudio ? normAudio(s.audio) : null,
    tracks: (Array.isArray(s.tracks) ? s.tracks : []).map((t) => normTrack(t, keepAudio)),
  };
}

function normScan(s = {}) {
  return {
    id: str(s.id, 40) || uid(),
    file: str(s.file, 500),
    originalName: str(s.originalName, 300),
    type: SCAN_TYPES.includes(s.type) ? s.type : 'other',
    caption: str(s.caption, 300),
    size: Number(s.size) || 0,
    addedAt: str(s.addedAt, 40),
  };
}

/**
 * Normalises any incoming release-ish object into the canonical shape.
 * `trusted` = data comes from our own DB (keeps file references); untrusted
 * client input never gets to set file paths.
 */
export function normalizeRelease(input = {}, { trusted = false } = {}) {
  const c = input.credits || {};
  const m = input.matrix || {};
  const st = input.story || {};
  const rl = input.ripLog || {};
  const fmt = FORMATS.find((f) => f.toLowerCase() === str(input.format).toLowerCase()) || str(input.format, 40) || 'CD';
  const cond = (v) => (CONDITIONS.includes(str(v).toUpperCase()) ? str(v).toUpperCase() : '');
  return {
    id: str(input.id, 20),
    seq: Number(input.seq) || 0,
    createdAt: str(input.createdAt, 40),
    updatedAt: str(input.updatedAt, 40),
    artist: str(input.artist, 300),
    title: str(input.title, 300),
    year: str(input.year, 20),
    country: str(input.country, 100),
    city: str(input.city, 100),
    label: str(input.label, 200),
    catalogNumber: str(input.catalogNumber, 100),
    barcode: str(input.barcode, 40),
    format: fmt,
    mediaCondition: cond(input.mediaCondition),
    sleeveCondition: cond(input.sleeveCondition),
    notOnline: input.notOnline === undefined ? true : !!input.notOnline,
    genre: str(input.genre, 100),
    tags: strList(input.tags).slice(0, 30),
    mbid: str(input.mbid, 60),
    matrix: {
      runout: str(m.runout, 2000),
      masteringSid: str(m.masteringSid, 200),
      mouldSid: str(m.mouldSid, 200),
      plant: str(m.plant, 200),
    },
    credits: {
      members: (Array.isArray(c.members) ? c.members : [])
        .map((x) => ({ name: str(x?.name, 150), role: str(x?.role, 150) }))
        .filter((x) => x.name),
      producers: strList(c.producers),
      engineers: strList(c.engineers),
      studios: strList(c.studios),
      designers: strList(c.designers),
    },
    story: {
      where: str(st.where, 300),
      when: str(st.when, 100),
      price: str(st.price, 60),
      text: str(st.text, 20000),
    },
    sections: (Array.isArray(input.sections) ? input.sections : []).map((s) => normSection(s, trusted)),
    scans: trusted ? (Array.isArray(input.scans) ? input.scans : []).map(normScan).filter((s) => s.file) : [],
    coverId: trusted ? str(input.coverId, 40) || null : null,
    ripLog: {
      source: str(rl.source, 300),
      stylus: str(rl.stylus, 300),
      adc: str(rl.adc, 300),
      software: str(rl.software, 300),
      format: str(rl.format, 200),
      date: str(rl.date, 40),
      operator: str(rl.operator, 150),
      notes: str(rl.notes, 10000),
    },
  };
}

export const allTracks = (r) => (r.sections || []).flatMap((s) => s.tracks.map((t) => ({ ...t, sectionId: s.id })));

/** Seconds of digitised audio (track files + single-file sections). */
export function audioSeconds(r) {
  let sum = 0;
  for (const s of r.sections || []) {
    if (s.audio?.duration) sum += s.audio.duration;
    for (const t of s.tracks) if (t.audio?.duration) sum += t.audio.duration;
  }
  return sum;
}

/**
 * 3-stage preservation pipeline:
 *  red    – physical only (no audio)
 *  yellow – audio exists, but scans / metadata / some tracks missing
 *  green  – fully archived
 */
export function computeStatus(r) {
  const tracks = allTracks(r);
  const sectionHasAudio = new Map((r.sections || []).map((s) => [s.id, !!s.audio]));
  const covered = tracks.filter((t) => t.audio || sectionHasAudio.get(t.sectionId)).length;
  const hasAudio = covered > 0 || (r.sections || []).some((s) => s.audio);
  const checklist = [
    { key: 'tracklist', ok: tracks.length > 0 && tracks.every((t) => t.title) },
    { key: 'audio', ok: tracks.length > 0 && covered === tracks.length, detail: `${covered}/${tracks.length}` },
    { key: 'scans', ok: (r.scans || []).length >= 2, detail: `${(r.scans || []).length}/2` },
    { key: 'cover', ok: !!r.coverId && (r.scans || []).some((s) => s.id === r.coverId) },
    { key: 'meta', ok: !!(r.artist && r.title && r.year && r.label && (r.city || r.country) && r.format) },
  ];
  const status = !hasAudio ? 'red' : checklist.every((c) => c.ok) ? 'green' : 'yellow';
  return { status, checklist };
}

/** Graph nodes of the local scene this release is connected to. */
export function entitiesOf(r) {
  const out = [];
  const add = (type, name, role) => {
    const n = str(name, 200);
    if (n) out.push({ type, name: n, role });
  };
  add('artist', r.artist, 'artist');
  for (const m of r.credits?.members || []) add('person', m.name, m.role || 'member');
  for (const n of r.credits?.producers || []) add('person', n, 'producer');
  for (const n of r.credits?.engineers || []) add('person', n, 'engineer');
  for (const n of r.credits?.designers || []) add('person', n, 'design');
  for (const n of r.credits?.studios || []) add('studio', n, 'studio');
  add('label', r.label, 'label');
  add('city', r.city, 'city');
  add('plant', r.matrix?.plant, 'plant');
  return out;
}

export const mediaUrl = (r, file) => resolveMediaUrl(r.id, file);

export function coverScan(r) {
  return (r.scans || []).find((s) => s.id === r.coverId) || null;
}

/** Full release as sent to the client (adds URLs + status). */
export function present(r) {
  const { status, checklist } = computeStatus(r);
  const withUrl = (a) => (a ? { ...a, url: mediaUrl(r, a.file) } : null);
  const cover = coverScan(r);
  return {
    ...r,
    status,
    checklist,
    audioSeconds: audioSeconds(r),
    coverUrl: cover ? mediaUrl(r, cover.file) : null,
    scans: r.scans.map((s) => ({ ...s, url: mediaUrl(r, s.file) })),
    sections: r.sections.map((s) => ({
      ...s,
      audio: withUrl(s.audio),
      tracks: s.tracks.map((t) => ({ ...t, audio: withUrl(t.audio) })),
    })),
  };
}

/** Compact row for catalogue / scene / dashboard lists. */
export function summarize(r) {
  const { status, checklist } = computeStatus(r);
  const tracks = allTracks(r);
  const cover = coverScan(r);
  const haystack = [
    r.id, r.artist, r.title, r.year, r.label, r.catalogNumber, r.barcode, r.city, r.country, r.genre,
    r.matrix.runout, r.matrix.masteringSid, r.matrix.mouldSid, r.matrix.plant, ...(r.tags || []),
    ...tracks.map((t) => t.title), ...entitiesOf(r).map((e) => e.name),
  ].join(' \u0001 ').toLowerCase();
  return {
    id: r.id,
    seq: r.seq,
    artist: r.artist,
    title: r.title,
    year: r.year,
    country: r.country,
    city: r.city,
    label: r.label,
    catalogNumber: r.catalogNumber,
    format: r.format,
    notOnline: r.notOnline,
    mediaCondition: r.mediaCondition,
    sleeveCondition: r.sleeveCondition,
    genre: r.genre,
    tags: r.tags,
    status,
    checklist,
    coverUrl: cover ? mediaUrl(r, cover.file) : null,
    trackCount: tracks.length,
    scanCount: r.scans.length,
    audioSeconds: audioSeconds(r),
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    entities: entitiesOf(r),
    haystack,
  };
}

/** Safe file-name component (Windows-proof). */
export function safeName(s, max = 80) {
  const out = String(s || '')
    .normalize('NFC')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '');
  return (out || 'untitled').slice(0, max).trim();
}

export function slug(s, max = 40) {
  return (
    String(s || '')
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/ß/g, 'ss')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, max) || 'file'
  );
}
