// The original Express routes (server/routes/releases.js + the local parts of
// integrations.js), ported to plain async functions that run in the browser.
// Behaviour, validation and response shapes are the same as before, so the React
// pages did not need to change.
import {
  createRelease,
  deleteRelease,
  getRelease,
  getSettings,
  listReleases,
  ready,
  removeFile,
  saveSettings,
  snapshot,
  storageInfo,
  updateRelease,
} from './db.js';
import { exportReleaseZip } from './export.js';
import {
  AUDIO_EXT,
  IMAGE_EXT,
  MAX_AUDIO_BYTES,
  MAX_IMAGE_BYTES,
  checkFile,
  guessScanType,
  probeAudio,
  storeIntoRelease,
  writeIntoRelease,
} from './files.js';
import {
  FORMATS,
  SCAN_TYPES,
  allTracks,
  audioSeconds,
  computeStatus,
  coverScan,
  mediaUrl,
  normalizeRelease,
  parseDuration,
  present,
  summarize,
  uid,
} from './model.js';

export const APP_VERSION = '1.0.0-demo';

const fail = (status, message) => Object.assign(new Error(message), { status });
const notFound = () => fail(404, 'Release not found');

async function mustGet(id) {
  await ready();
  const r = getRelease(id);
  if (!r) throw notFound();
  return r;
}

// Fields a client may change through update (files/scans have their own calls).
const EDITABLE = [
  'artist', 'title', 'year', 'country', 'city', 'label', 'catalogNumber', 'barcode', 'format',
  'mediaCondition', 'sleeveCondition', 'notOnline', 'genre', 'tags', 'mbid', 'matrix', 'credits', 'story', 'ripLog',
];

function findTrack(r, trackId) {
  for (const s of r.sections) {
    const t = s.tracks.find((x) => x.id === trackId);
    if (t) return { section: s, track: t };
  }
  return null;
}

function ensureCover(r) {
  if (r.coverId && r.scans.some((s) => s.id === r.coverId)) return;
  r.coverId = (r.scans.find((s) => s.type === 'front') || r.scans[0])?.id || null;
}

const defaultSectionName = (format) => (/vinyl|cassette|reel/i.test(format) ? 'Side A' : 'CD');
const fileBase = (name) => String(name || '').replace(/\.[^.]+$/, '');

// ---------------------------------------------------------------- list / read
export async function releases() {
  await ready();
  return listReleases().map(summarize);
}

export async function release(id) {
  return present(await mustGet(id));
}

// ---------------------------------------------------------------- create / update / delete
export async function create(body = {}) {
  await ready();
  const data = normalizeRelease(body);
  if (!data.artist && !data.title) throw fail(400, 'Artist or title is required');
  if (!data.sections.length) data.sections = [{ id: uid(), name: defaultSectionName(data.format), audio: null, tracks: [] }];
  return present(await createRelease(data));
}

export async function update(id, body = {}) {
  await mustGet(id);
  const incoming = normalizeRelease(body);
  const r = await updateRelease(id, async (rel) => {
    for (const k of EDITABLE) if (body[k] !== undefined) rel[k] = incoming[k];
    if (Array.isArray(body.sections)) {
      const trackAudio = new Map();
      const sectionAudio = new Map();
      for (const s of rel.sections) {
        if (s.audio) sectionAudio.set(s.id, s.audio);
        for (const t of s.tracks) if (t.audio) trackAudio.set(t.id, t.audio);
      }
      rel.sections = incoming.sections.map((s) => ({
        ...s,
        audio: sectionAudio.get(s.id) || null,
        tracks: s.tracks.map((t) => ({ ...t, audio: trackAudio.get(t.id) || null })),
      }));
      // audio of removed tracks/sections is removed from storage as well
      const used = new Set();
      for (const s of rel.sections) {
        if (s.audio) used.add(s.audio.file);
        for (const t of s.tracks) if (t.audio) used.add(t.audio.file);
      }
      for (const a of [...trackAudio.values(), ...sectionAudio.values()]) if (!used.has(a.file)) await removeFile(rel.id, a.file);
    }
  });
  return present(r);
}

export async function remove(id) {
  await ready();
  if (!(await deleteRelease(id))) throw notFound();
  return { ok: true };
}

export async function patchTrack(id, trackId, b = {}) {
  await mustGet(id);
  let found = false;
  const r = await updateRelease(id, (rel) => {
    const hit = findTrack(rel, trackId);
    if (!hit) return;
    found = true;
    const t = hit.track;
    if (b.note !== undefined) t.note = String(b.note).slice(0, 5000);
    if (b.title !== undefined) t.title = String(b.title).slice(0, 300);
    if (b.position !== undefined) t.position = String(b.position).slice(0, 12);
    if (b.duration !== undefined) t.duration = parseDuration(b.duration);
    if (b.start !== undefined) t.start = parseDuration(b.start);
  });
  if (!found) throw fail(404, 'Track not found');
  return present(r);
}

// ---------------------------------------------------------------- audio
export async function uploadTrackAudio(id, trackId, file) {
  const rel = await mustGet(id);
  const hit = findTrack(rel, trackId);
  if (!hit || !file) throw fail(404, 'Release, track or file missing');
  checkFile(file, AUDIO_EXT, MAX_AUDIO_BYTES);
  const { tags, ...audio } = await probeAudio(file);
  const base = `${hit.track.position || 'track'}_${hit.track.title || fileBase(file.name)}`;
  audio.file = await storeIntoRelease(file, rel.id, 'audio', base);
  const r = await updateRelease(rel.id, async (x) => {
    const h = findTrack(x, trackId);
    if (h.track.audio) await removeFile(x.id, h.track.audio.file);
    h.track.audio = audio;
    if (!h.track.duration && audio.duration) h.track.duration = Math.round(audio.duration);
    if (!h.track.title && tags.title) h.track.title = tags.title;
  });
  return present(r);
}

export async function removeTrackAudio(id, trackId) {
  await mustGet(id);
  const r = await updateRelease(id, async (x) => {
    const h = findTrack(x, trackId);
    if (h?.track.audio) {
      await removeFile(x.id, h.track.audio.file);
      h.track.audio = null;
    }
  });
  return present(r);
}

// Single-file mode: one long recording per section (whole tape / vinyl side)
export async function uploadSectionAudio(id, sectionId, file) {
  const rel = await mustGet(id);
  const section = rel.sections.find((s) => s.id === sectionId);
  if (!section || !file) throw fail(404, 'Release, section or file missing');
  checkFile(file, AUDIO_EXT, MAX_AUDIO_BYTES);
  const { tags: _tags, ...audio } = await probeAudio(file);
  audio.file = await storeIntoRelease(file, rel.id, 'audio', `side_${section.name}`);
  const r = await updateRelease(rel.id, async (x) => {
    const s = x.sections.find((y) => y.id === sectionId);
    if (s.audio) await removeFile(x.id, s.audio.file);
    s.audio = audio;
  });
  return present(r);
}

export async function removeSectionAudio(id, sectionId) {
  await mustGet(id);
  const r = await updateRelease(id, async (x) => {
    const s = x.sections.find((y) => y.id === sectionId);
    if (s?.audio) {
      await removeFile(x.id, s.audio.file);
      s.audio = null;
    }
  });
  return present(r);
}

// ---------------------------------------------------------------- scans (digital booklet)
export async function uploadScans(id, files, { types = [], captions = [], makeCover = false } = {}) {
  const rel = await mustGet(id);
  const list = Array.from(files || []);
  for (const f of list) checkFile(f, IMAGE_EXT, MAX_IMAGE_BYTES);
  const added = [];
  for (const [i, f] of list.entries()) {
    const type = SCAN_TYPES.includes(types[i]) ? types[i] : guessScanType(f.name);
    const n = String(rel.scans.length + i + 1).padStart(2, '0');
    added.push({
      id: uid(),
      file: await storeIntoRelease(f, rel.id, 'scans', `${n}_${type}`),
      originalName: f.name,
      type,
      caption: String(captions[i] || '').slice(0, 300),
      size: f.size,
      addedAt: new Date().toISOString(),
    });
  }
  const r = await updateRelease(rel.id, (x) => {
    x.scans.push(...added);
    if (makeCover && added[0]) x.coverId = added[0].id;
    ensureCover(x);
  });
  return present(r);
}

export async function patchScan(id, scanId, body = {}) {
  await mustGet(id);
  const r = await updateRelease(id, (x) => {
    const s = x.scans.find((y) => y.id === scanId);
    if (!s) return;
    if (SCAN_TYPES.includes(body.type)) s.type = body.type;
    if (body.caption !== undefined) s.caption = String(body.caption).slice(0, 300);
  });
  return present(r);
}

export async function deleteScan(id, scanId) {
  await mustGet(id);
  const r = await updateRelease(id, async (x) => {
    const s = x.scans.find((y) => y.id === scanId);
    if (!s) return;
    await removeFile(x.id, s.file);
    x.scans = x.scans.filter((y) => y !== s);
    if (x.coverId === s.id) x.coverId = null;
    ensureCover(x);
  });
  return present(r);
}

export async function orderScans(id, ids = []) {
  await mustGet(id);
  const r = await updateRelease(id, (x) => {
    const pos = new Map(ids.map((sid, i) => [sid, i]));
    x.scans.sort((a, b) => (pos.get(a.id) ?? 1e9) - (pos.get(b.id) ?? 1e9));
  });
  return present(r);
}

export async function setCover(id, scanId) {
  await mustGet(id);
  const r = await updateRelease(id, (x) => {
    if (x.scans.some((s) => s.id === scanId)) x.coverId = scanId;
  });
  return present(r);
}

// Import artwork from the Cover Art Archive (through the Pages Function proxy)
const CAA_TYPES = { Front: 'front', Back: 'back', Booklet: 'booklet', Medium: 'disc', Tray: 'inlay', Liner: 'insert' };

export async function importCaa(id, mbid, limit = 8) {
  const rel = await mustGet(id);
  mbid = String(mbid || '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(mbid)) throw fail(400, 'Invalid MusicBrainz release id');
  const listRes = await fetch(`/api/caa/${encodeURIComponent(mbid)}`);
  const list = await listRes.json().catch(() => ({}));
  if (!listRes.ok) throw fail(listRes.status, list.error || `Cover Art Archive answered ${listRes.status}`);
  const images = (list.images || []).slice(0, limit);
  const added = [];
  for (const img of images) {
    const url = img.thumbnails?.['1200'] || img.image;
    const imgRes = await fetch(`/api/caa-image?url=${encodeURIComponent(url)}`);
    if (!imgRes.ok) continue;
    const blob = await imgRes.blob();
    const type = CAA_TYPES[(img.types || [])[0]] || 'other';
    const ext = (new URL(url).pathname.match(/\.[a-z0-9]{1,5}$/i)?.[0] || '.jpg').toLowerCase();
    const n = String(rel.scans.length + added.length + 1).padStart(2, '0');
    added.push({
      id: uid(),
      file: await writeIntoRelease(blob, rel.id, 'scans', `${n}_${type}_caa`, ext),
      originalName: `coverartarchive_${img.id}${ext}`,
      type,
      caption: ['Cover Art Archive', img.comment].filter(Boolean).join(' – '),
      size: blob.size,
      addedAt: new Date().toISOString(),
    });
  }
  const r = await updateRelease(rel.id, (x) => {
    x.scans.push(...added);
    ensureCover(x);
  });
  return { added: added.length, release: present(r) };
}

// ---------------------------------------------------------------- export (time capsule)
export async function exportZip(id) {
  return exportReleaseZip(await mustGet(id));
}

// ---------------------------------------------------------------- settings (AI key in this browser)
const DEFAULT_MODELS = { openai: 'gpt-4.1-mini', gemini: 'gemini-2.5-flash' };

function publicSettings() {
  const s = getSettings();
  const key = s.ai.apiKey || '';
  return {
    ai: {
      provider: s.ai.provider,
      model: s.ai.model,
      defaultModels: DEFAULT_MODELS,
      hasKey: !!key,
      keyHint: key ? `${key.slice(0, 3)}…${key.slice(-4)}` : '',
    },
  };
}

export async function settings() {
  return publicSettings();
}

export async function saveSettingsPatch(body = {}) {
  const s = getSettings();
  const ai = body.ai || {};
  if (['openai', 'gemini'].includes(ai.provider)) s.ai.provider = ai.provider;
  if (typeof ai.model === 'string') s.ai.model = ai.model.trim().slice(0, 100);
  if (typeof ai.apiKey === 'string') s.ai.apiKey = ai.apiKey.trim().slice(0, 300);
  saveSettings(s);
  return publicSettings();
}

/** Settings plus defaults, for the AI proxy call (the key never leaves this browser otherwise). */
export function aiConfig() {
  const { ai } = getSettings();
  return { provider: ai.provider, apiKey: ai.apiKey, model: ai.model || DEFAULT_MODELS[ai.provider] };
}

// ---------------------------------------------------------------- statistics
const countBy = (items, keyFn) => {
  const m = new Map();
  for (const it of items) {
    const k = keyFn(it);
    if (k) m.set(k, (m.get(k) || 0) + 1);
  }
  return [...m.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || String(a.name).localeCompare(String(b.name)));
};
const yearOf = (r) => Number(String(r.year).match(/(19|20)\d{2}/)?.[0]) || null;

export async function stats() {
  await ready();
  const all = listReleases();
  const pipeline = { red: 0, yellow: 0, green: 0 };
  let tracks = 0;
  let scans = 0;
  let total = 0;
  let unique = 0;
  for (const r of all) {
    pipeline[computeStatus(r).status]++;
    tracks += allTracks(r).length;
    scans += r.scans.length;
    const sec = audioSeconds(r);
    total += sec;
    if (r.notOnline) unique += sec;
  }
  const years = all.map(yearOf).filter(Boolean);
  const decadeMap = new Map();
  for (const y of years) decadeMap.set(Math.floor(y / 10) * 10, (decadeMap.get(Math.floor(y / 10) * 10) || 0) + 1);
  const decades = [...decadeMap.entries()].sort((a, b) => a[0] - b[0]).map(([decade, count]) => ({ decade, count }));
  const yearCounts = countBy(all, (r) => yearOf(r)).sort((a, b) => a.name - b.name);
  const formats = FORMATS.map((f) => ({ name: f, count: all.filter((r) => r.format === f).length }));
  const other = all.filter((r) => !FORMATS.includes(r.format)).length;
  if (other) formats.push({ name: 'Other', count: other });
  return {
    totals: {
      releases: all.length,
      tracks,
      scans,
      audioSeconds: total,
      uniqueAudioSeconds: unique,
      notOnline: all.filter((r) => r.notOnline).length,
      digitised: all.filter((r) => audioSeconds(r) > 0).length,
    },
    pipeline,
    decades,
    years: yearCounts,
    formats,
    cities: countBy(all, (r) => r.city).slice(0, 8),
    labels: countBy(all, (r) => r.label).slice(0, 8),
    studios: countBy(all.flatMap((r) => r.credits.studios.map((s) => ({ s }))), (x) => x.s).slice(0, 8),
    atRisk: all
      .filter((r) => computeStatus(r).status === 'red')
      .slice(0, 8)
      .map((r) => ({ id: r.id, artist: r.artist, title: r.title, format: r.format, year: r.year, coverUrl: coverScan(r) ? mediaUrl(r, coverScan(r).file) : null })),
  };
}

// ---------------------------------------------------------------- system / backup
export async function system() {
  await ready();
  return {
    version: APP_VERSION,
    port: null,
    lanUrls: [], // a public URL needs no LAN address: the QR label uses this site's own address
    storagePath: `This browser · metadata in localStorage · uploads in ${storageInfo().persistent ? 'IndexedDB' : 'memory (this visit only)'}`,
    storageNote: storageInfo().note,
    releases: listReleases().length,
  };
}

export async function backup() {
  await ready();
  const stamp = new Date().toISOString().slice(0, 10);
  return {
    blob: new Blob([JSON.stringify(snapshot(), null, 2)], { type: 'application/json' }),
    fileName: `runout-music-database-${stamp}.json`,
  };
}
