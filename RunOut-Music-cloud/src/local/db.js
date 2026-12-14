// Browser replacement for the original server/db.js.
//
// The original kept everything in memory and flushed archive_storage/database.json to disk;
// uploads went to archive_storage/releases/. On Cloudflare Pages there is no disk, so:
//   - metadata (same shape: { version, nextSeq, releases }) → localStorage (small, ~100 KB);
//   - audio and images a visitor uploads → IndexedDB (large Blobs, kept out of the ~5 MB
//     localStorage quota). If IndexedDB is unavailable (some private modes) the files are
//     kept in memory for this session only;
//   - the 10 demo releases are generated in the browser (src/demo) — no files at all.
// Every visitor has an independent copy in their own browser.
import { buildDemoState, demoArtSvg } from '../demo/releases.js';
import { fileKey, isBuiltInFile, registerBlob, revokeAll, revokeKey } from './media-urls.js';
import { formatId, normalizeRelease } from './model.js';

const STATE_KEY = 'runout.demo.archive.v2';
const DB_NAME = 'runout-demo-files';
const LEGACY_DB = 'runout-music-demo'; // first demo version kept everything in IndexedDB

let state = { version: 1, nextSeq: 1, releases: [] };
let readyPromise = null;
let idb = null; // IDBDatabase, or null → memory fallback
const memoryFiles = new Map(); // fallback store: key → Blob
let storageNote = '';

const fail = (message, status = 507) => Object.assign(new Error(message), { status });
const isQuota = (e) => e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22);

// ---------------------------------------------------------------- IndexedDB (files)
function openIdb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB is not available'));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('files')) req.result.createObjectStore('files');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB could not be opened'));
    req.onblocked = () => reject(new Error('The demo is open in another tab that blocks the browser storage'));
  });
}

function filesTx(mode, fn) {
  return new Promise((resolve, reject) => {
    let t;
    try {
      t = idb.transaction('files', mode);
    } catch (e) {
      reject(e);
      return;
    }
    let result;
    Promise.resolve(fn(t.objectStore('files')))
      .then((r) => {
        result = r;
      })
      .catch(reject);
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Storage transaction aborted'));
  });
}

const reqP = (req) =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

// ---------------------------------------------------------------- metadata (localStorage)
function loadState() {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    return saved && Array.isArray(saved.releases) ? saved : null;
  } catch (e) {
    console.warn('[storage] saved archive could not be read, starting from the demo data', e);
    return null;
  }
}

function freshState() {
  const seed = buildDemoState();
  return { version: 1, nextSeq: seed.nextSeq, releases: seed.releases.map((r) => normalizeRelease(r, { trusted: true })) };
}

/** Writes the metadata. Throws a readable error if the browser storage is full. */
export async function flush() {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch (e) {
    if (isQuota(e)) throw fail('The browser storage for this site is full – delete some releases or use "Reset demo".');
    throw fail(`Changes could not be saved in this browser (${e.message})`, 500);
  }
}

// ---------------------------------------------------------------- lifecycle
async function init() {
  const saved = loadState();
  if (saved) {
    state = { version: 1, nextSeq: Number(saved.nextSeq) || 1, releases: saved.releases.map((r) => normalizeRelease(r, { trusted: true })) };
    const maxSeq = Math.max(0, ...state.releases.map((r) => r.seq));
    if (state.nextSeq <= maxSeq) state.nextSeq = maxSeq + 1;
  } else {
    state = freshState(); // first visit: the 10 demo releases
    try {
      await flush();
    } catch (e) {
      storageNote = e.message; // read-only mode (e.g. storage disabled): the demo still works
    }
  }
  try {
    idb = await openIdb();
    await filesTx('readonly', async (s) => {
      const [keys, blobs] = await Promise.all([reqP(s.getAllKeys()), reqP(s.getAll())]);
      keys.forEach((k, i) => registerBlob(k, blobs[i]));
    });
  } catch (e) {
    idb = null;
    storageNote = 'Uploaded files are kept in memory for this visit only (IndexedDB is not available in this browser).';
    console.warn('[storage]', e.message);
  }
  try {
    indexedDB.deleteDatabase(LEGACY_DB);
  } catch {
    // nothing to clean up
  }
}

export function ready() {
  if (!readyPromise) {
    readyPromise = init().catch((e) => {
      readyPromise = null;
      throw e;
    });
  }
  return readyPromise;
}

export const storageInfo = () => ({ persistent: !!idb, note: storageNote });

/** "Reset demo": discards this browser's changes and restores the 10 demo releases. */
export async function resetDemo() {
  await ready();
  if (idb) {
    try {
      await filesTx('readwrite', (s) => reqP(s.clear()));
    } catch (e) {
      console.warn('[storage] could not clear uploaded files', e);
    }
  }
  memoryFiles.clear();
  revokeAll();
  state = freshState();
  await flush();
}

// ---------------------------------------------------------------- releases
export const listReleases = () => state.releases;
export const getRelease = (id) => state.releases.find((r) => r.id.toLowerCase() === String(id).toLowerCase()) || null;
export const snapshot = () => JSON.parse(JSON.stringify(state));

export async function createRelease(data) {
  const seq = state.nextSeq++;
  const now = new Date().toISOString();
  const r = { ...data, id: formatId(seq), seq, createdAt: now, updatedAt: now };
  state.releases.push(r);
  try {
    await flush();
  } catch (e) {
    state.releases = state.releases.filter((x) => x !== r);
    state.nextSeq--;
    throw e;
  }
  return r;
}

/** Mutates a release through `fn(release)` (may be async) and persists it. */
export async function updateRelease(id, fn) {
  const r = getRelease(id);
  if (!r) return null;
  const before = JSON.stringify(r);
  const res = await fn(r);
  r.updatedAt = new Date().toISOString();
  try {
    await flush();
  } catch (e) {
    Object.assign(r, JSON.parse(before)); // keep memory and storage in sync
    throw e;
  }
  return res === undefined ? r : res;
}

export async function deleteRelease(id) {
  const r = getRelease(id);
  if (!r) return false;
  state.releases = state.releases.filter((x) => x !== r);
  await flush();
  const prefix = `${r.id}/`;
  for (const k of [...memoryFiles.keys()]) {
    if (k.startsWith(prefix)) {
      memoryFiles.delete(k);
      revokeKey(k);
    }
  }
  if (idb) {
    try {
      await filesTx('readwrite', async (s) => {
        const keys = await reqP(s.getAllKeys());
        for (const k of keys) {
          if (String(k).startsWith(prefix)) {
            s.delete(k);
            revokeKey(k);
          }
        }
      });
    } catch (e) {
      console.warn('[storage] files of the deleted release could not be removed', e);
    }
  }
  return true;
}

// ---------------------------------------------------------------- files (uploads)
export async function writeFile(releaseId, relFile, blob) {
  const key = fileKey(releaseId, relFile);
  if (idb) {
    try {
      await filesTx('readwrite', (s) => reqP(s.put(blob, key)));
      registerBlob(key, blob);
      return relFile;
    } catch (e) {
      if (isQuota(e) || isQuota(e?.target?.error)) throw fail(`Not enough browser storage for ${blob.name || 'this file'} – try a smaller file or "Reset demo".`);
      console.warn('[storage] IndexedDB write failed, keeping the file in memory for this visit', e);
    }
  }
  memoryFiles.set(key, blob);
  registerBlob(key, blob);
  return relFile;
}

export async function removeFile(releaseId, relFile) {
  if (!relFile || isBuiltInFile(relFile)) return; // generated demo scans / synth recordings
  const key = fileKey(releaseId, relFile);
  memoryFiles.delete(key);
  if (idb) {
    try {
      await filesTx('readwrite', (s) => reqP(s.delete(key)));
    } catch (e) {
      console.warn('[storage] file could not be removed', e);
    }
  }
  revokeKey(key);
}

/** The bytes of a stored file, or null (synth recordings have none). */
export async function readFile(releaseId, relFile) {
  if (!relFile) return null;
  if (relFile.startsWith('demo:')) {
    const svg = demoArtSvg(relFile);
    return svg ? new Blob([svg], { type: 'image/svg+xml' }) : null;
  }
  if (isBuiltInFile(relFile)) return null;
  const key = fileKey(releaseId, relFile);
  if (memoryFiles.has(key)) return memoryFiles.get(key);
  if (!idb) return null;
  try {
    return (await filesTx('readonly', (s) => reqP(s.get(key)))) || null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- settings (AI key etc.)
// The original stored them in archive_storage/settings.json; here they stay in this browser.
const SETTINGS_KEY = 'runout.demo.ai';
const defaultSettings = () => ({ ai: { provider: 'openai', apiKey: '', model: '' } });

export function getSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    const d = defaultSettings();
    return { ...d, ...s, ai: { ...d.ai, ...(s.ai || {}) } };
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(s) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch (e) {
    throw fail(`Settings could not be saved in this browser (${e.message})`, 500);
  }
}
