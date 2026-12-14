// Client API of the presentation demo.
//
// Same interface as the original thin client for the local Express API, but:
//   - the archive itself runs in the browser (src/local, IndexedDB);
//   - only network lookups go to the server: Cloudflare Pages Functions in /functions
//     proxy MusicBrainz, the Cover Art Archive and the AI providers.
import * as local from '../local/backend.js';
import { resetDemo } from '../local/db.js';

async function request(method, url, body) {
  const opts = { method, headers: {} };
  if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

/** Runs a local call; reports progress 0 → 1 for the upload dialogs. */
async function withProgress(onProgress, fn) {
  onProgress?.(0);
  const out = await fn();
  onProgress?.(1);
  return out;
}

function saveBlob({ blob, fileName }) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// MusicBrainz allows ~1 request/second for anonymous clients: throttle in the browser,
// because Pages Functions are stateless.
let lastMbCall = 0;
async function mbThrottle() {
  const wait = lastMbCall + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastMbCall = Date.now();
}

const blobToBase64 = (blob) =>
  new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result).split(',')[1] || '');
    fr.onerror = () => reject(fr.error);
    fr.readAsDataURL(blob);
  });

const enc = encodeURIComponent;

export const api = {
  releases: () => local.releases(),
  release: (id) => local.release(id),
  create: (data) => local.create(data),
  update: (id, data) => local.update(id, data),
  remove: (id) => local.remove(id),
  patchTrack: (id, trackId, data) => local.patchTrack(id, trackId, data),

  uploadTrackAudio: (id, trackId, file, onProgress) => withProgress(onProgress, () => local.uploadTrackAudio(id, trackId, file)),
  removeTrackAudio: (id, trackId) => local.removeTrackAudio(id, trackId),
  uploadSectionAudio: (id, sectionId, file, onProgress) => withProgress(onProgress, () => local.uploadSectionAudio(id, sectionId, file)),
  removeSectionAudio: (id, sectionId) => local.removeSectionAudio(id, sectionId),

  uploadScans: (id, files, opts = {}, onProgress) => withProgress(onProgress, () => local.uploadScans(id, files, opts)),
  patchScan: (id, scanId, data) => local.patchScan(id, scanId, data),
  deleteScan: (id, scanId) => local.deleteScan(id, scanId),
  orderScans: (id, ids) => local.orderScans(id, ids),
  setCover: (id, scanId) => local.setCover(id, scanId),
  importCaa: (id, mbid) => local.importCaa(id, mbid),
  /** Builds the ZIP time capsule in the browser and downloads it. */
  exportZip: async (id) => saveBlob(await local.exportZip(id)),

  stats: () => local.stats(),
  system: () => local.system(),
  settings: () => local.settings(),
  saveSettings: (data) => local.saveSettingsPatch(data),
  downloadBackup: async () => saveBlob(await local.backup()),
  /** Restores the 10 demo releases in this browser. */
  resetDemo: () => resetDemo(),

  mbSearch: async (mode, q, artist) => {
    await mbThrottle();
    return request('GET', `/api/mb/search?mode=${enc(mode)}&q=${enc(q)}&artist=${enc(artist || '')}`);
  },
  mbRelease: async (mbid) => {
    await mbThrottle();
    return request('GET', `/api/mb/release/${enc(mbid)}`);
  },

  async aiRecognize(blobs, prompt) {
    const { provider, apiKey, model } = local.aiConfig();
    if (!apiKey) throw new Error('No API key configured (Settings → AI recognition)');
    const images = await Promise.all(blobs.map(async (b) => ({ mime: b.type || 'image/jpeg', b64: await blobToBase64(b) })));
    return request('POST', '/api/ai/recognize', { provider, apiKey, model, prompt, images });
  },
};
