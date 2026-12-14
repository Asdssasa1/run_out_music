// "Time capsule" export, built in the browser (the original streamed it with archiver
// from the Node server). Same ZIP layout:
//   audio/          – all digitised audio, renamed to human-readable names
//   scans/          – the digital booklet
//   metadata.json   – the full release record (paths rewritten to the zip)
//   index.html      – a standalone player + booklet viewer (works from file://)
import { strToU8, zip } from 'fflate';
import { renderCapsuleHtml } from './capsule.js';
import { readFile } from './db.js';
import { computeStatus, formatDuration, safeName } from './model.js';
import { extOf } from './files.js';

const pad2 = (n) => String(n).padStart(2, '0');

function uniqueName(used, name, ext) {
  let candidate = `${name}${ext}`;
  let i = 2;
  while (used.has(candidate.toLowerCase())) candidate = `${name} (${i++})${ext}`;
  used.add(candidate.toLowerCase());
  return candidate;
}

/** "ROM-0001_Novemberfeld_Zwischen_den_Gleisen" */
export function zipBaseName(r) {
  return [r.id, r.artist, r.title]
    .filter((p) => p && String(p).trim())
    .map((p) => safeName(p, 60).replace(/\s+/g, '_'))
    .join('_');
}

/** Works out which files go where, loads them, and builds the exported metadata object. */
async function buildPlan(r) {
  const files = [];
  const usedAudio = new Set();
  const usedScans = new Set();

  const audioEntry = async (audio, baseName) => {
    if (!audio || !audio.file) return null;
    const out = { ...audio, durationText: formatDuration(audio.duration) };
    // demo recording: no file to pack – index.html synthesises it from the recipe
    if (audio.synth) return { ...out, note: 'Demo recording without audio file: played live by the synthesiser in index.html' };
    const blob = await readFile(r.id, audio.file);
    if (!blob) return { ...out, file: null, missing: true };
    const name = uniqueName(usedAudio, safeName(baseName, 150), extOf(audio.file) || extOf(audio.originalName) || '.bin');
    files.push({ blob, zipPath: `audio/${name}` });
    return { ...out, file: `audio/${name}` };
  };

  let index = 0;
  const sections = [];
  for (const s of r.sections || []) {
    const sectionAudio = await audioEntry(s.audio, `${s.name || 'Side'} (full side)`);
    const tracks = [];
    for (const t of s.tracks || []) {
      index += 1;
      const label = t.position || pad2(index);
      tracks.push({
        ...t,
        durationText: formatDuration(t.duration),
        startText: t.start !== null && t.start !== undefined ? formatDuration(t.start) : '',
        audio: await audioEntry(t.audio, `${label} - ${t.title || 'Untitled'}`),
      });
    }
    sections.push({ ...s, audio: sectionAudio, tracks });
  }

  const scans = [];
  for (const [i, s] of (r.scans || []).entries()) {
    const blob = await readFile(r.id, s.file);
    if (!blob) {
      scans.push({ ...s, file: null, missing: true });
      continue;
    }
    const base = `${pad2(i + 1)} - ${s.type || 'other'}${s.caption ? ` - ${s.caption}` : ''}`;
    const name = uniqueName(usedScans, safeName(base, 150), extOf(s.file) || extOf(s.originalName) || '.bin');
    files.push({ blob, zipPath: `scans/${name}` });
    scans.push({ ...s, file: `scans/${name}` });
  }

  const { status, checklist } = computeStatus(r);
  const tracklistSeconds = sections.reduce((a, s) => a + s.tracks.reduce((b, t) => b + (t.duration || 0), 0), 0);
  const audioSeconds = sections.reduce(
    (a, s) => a + (s.audio?.duration || 0) + s.tracks.reduce((b, t) => b + (t.audio?.duration || 0), 0),
    0,
  );

  const meta = {
    generator: 'RunOut Music',
    exportedAt: new Date().toISOString(),
    ...r,
    status,
    checklist,
    tracklistDurationText: formatDuration(tracklistSeconds),
    audioDurationText: formatDuration(audioSeconds),
    sections,
    scans,
  };
  return { files, meta };
}

/** Builds the time-capsule ZIP of `release` (raw DB object); returns { blob, fileName }. */
export async function exportReleaseZip(release) {
  const base = zipBaseName(release);
  const { files, meta } = await buildPlan(release);
  const tree = {};
  // audio + images are already compressed – store them as-is (level 0)
  for (const f of files) tree[`${base}/${f.zipPath}`] = [new Uint8Array(await f.blob.arrayBuffer()), { level: 0 }];
  tree[`${base}/metadata.json`] = [strToU8(JSON.stringify(meta, null, 2)), { level: 6 }];
  tree[`${base}/index.html`] = [strToU8(renderCapsuleHtml(meta)), { level: 6 }];
  const bytes = await new Promise((resolve, reject) => zip(tree, (err, out) => (err ? reject(err) : resolve(out))));
  return { blob: new Blob([bytes], { type: 'application/zip' }), fileName: `${base}.zip` };
}
