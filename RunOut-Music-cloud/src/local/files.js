// Browser replacement for the original server/files.js.
// No multer, no temp folder: the browser already holds the File, which is stored as a
// Blob in IndexedDB. Audio is probed with music-metadata's browser build (parseBlob);
// if that fails, the browser's own decoder reports at least the duration.
import { parseBlob } from 'music-metadata';
import { readAudioDuration } from '../lib/media.js';
import { writeFile } from './db.js';
import { slug, uid } from './model.js';

export const AUDIO_EXT = ['.mp3', '.flac', '.wav', '.ogg', '.oga', '.opus', '.m4a', '.aac'];
export const IMAGE_EXT = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.bmp', '.svg'];

// Per-file limits for browser storage (the original allowed 8 GB on disk).
export const MAX_AUDIO_BYTES = 400 * 1024 ** 2;
export const MAX_IMAGE_BYTES = 50 * 1024 ** 2;

export const extOf = (name) => {
  const m = String(name || '').toLowerCase().match(/\.[a-z0-9]{1,8}$/);
  return m ? m[0] : '';
};

export function checkFile(file, allowed, maxBytes) {
  if (!file) throw Object.assign(new Error('No file'), { status: 400 });
  if (!allowed.includes(extOf(file.name))) throw Object.assign(new Error(`Unsupported file type: ${file.name}`), { status: 415 });
  if (file.size > maxBytes) {
    throw Object.assign(new Error(`${file.name} is too large for the browser demo (max ${Math.round(maxBytes / 1024 ** 2)} MB)`), { status: 413 });
  }
}

/** Stores an uploaded File in the release's browser storage; returns the stored relative path. */
export async function storeIntoRelease(file, releaseId, subdir, baseName) {
  const rel = `${subdir}/${slug(baseName, 50)}_${uid(4)}${extOf(file.name)}`;
  await writeFile(releaseId, rel, file);
  return rel;
}

/** Stores a downloaded Blob (e.g. Cover Art Archive artwork). */
export async function writeIntoRelease(blob, releaseId, subdir, baseName, ext) {
  const rel = `${subdir}/${slug(baseName, 50)}_${uid(4)}${ext}`;
  await writeFile(releaseId, rel, blob);
  return rel;
}

/** Reads real duration + technical format of an audio file. */
export async function probeAudio(file) {
  const info = {
    file: '',
    originalName: file.name,
    size: file.size,
    duration: null,
    codec: '',
    container: '',
    sampleRate: null,
    bitsPerSample: null,
    channels: null,
    bitrate: null,
    lossless: false,
    uploadedAt: new Date().toISOString(),
    tags: {},
  };
  try {
    const mm = await parseBlob(file, { duration: true, skipCovers: true });
    const f = mm.format;
    Object.assign(info, {
      duration: f.duration ? Math.round(f.duration * 1000) / 1000 : null,
      codec: f.codec || '',
      container: f.container || '',
      sampleRate: f.sampleRate || null,
      bitsPerSample: f.bitsPerSample || null,
      channels: f.numberOfChannels || null,
      bitrate: f.bitrate ? Math.round(f.bitrate) : null,
      lossless: !!f.lossless,
    });
    info.tags = { title: mm.common.title || '', artist: mm.common.artist || '', track: mm.common.track?.no || null };
  } catch (e) {
    console.warn(`[audio] could not read metadata of ${file.name}: ${e.message}`);
  }
  if (!info.duration) {
    const d = await readAudioDuration(file);
    if (d) info.duration = Math.round(d * 1000) / 1000;
  }
  return info;
}

export function guessScanType(name) {
  const n = String(name).toLowerCase();
  if (/front|cover|vorder|frente|recto/.test(n)) return 'front';
  if (/back|rück|rueck|rear|verso/.test(n)) return 'back';
  if (/book|page|seite|liner/.test(n)) return 'booklet';
  if (/disc|disk|cd|label|vinyl|lp|matrix|runout|shell|tape/.test(n)) return 'disc';
  if (/inlay|j-?card|tray|insert/.test(n)) return 'inlay';
  if (/clip|zeitung|news|press|article/.test(n)) return 'clipping';
  return 'other';
}
