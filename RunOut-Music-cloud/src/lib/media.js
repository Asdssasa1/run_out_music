// Browser-side media helpers: real audio duration, image downscaling, audio↔track matching.

/** Real duration of a local audio file, read by the browser's decoder (MP3/FLAC/WAV/OGG). */
export function readAudioDuration(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const a = new Audio();
    a.preload = 'metadata';
    const done = (v) => {
      URL.revokeObjectURL(url);
      resolve(v);
    };
    a.onloadedmetadata = () => {
      if (Number.isFinite(a.duration)) return done(a.duration);
      // some VBR files report Infinity until seeked
      a.currentTime = 1e7;
      a.ontimeupdate = () => {
        a.ontimeupdate = null;
        done(Number.isFinite(a.duration) ? a.duration : null);
      };
    };
    a.onerror = () => done(null);
    a.src = url;
  });
}

/** Downscales a photo (keeps OCR / AI uploads fast). Returns a JPEG Blob with a name. */
export async function downscaleImage(file, maxSide = 2200, quality = 0.9) {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && /jpe?g/i.test(file.type)) return file;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', quality));
  return new File([blob], (file.name || 'photo').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
}

/** Track number / side position hidden in a file name: "03 - Title.flac", "A2_title.wav", "Track 7.mp3" */
export function positionFromName(name) {
  const base = String(name).replace(/\.[^.]+$/, '');
  let m = base.match(/(?:^|[\s_\-(\[])([A-Da-d])\s?[-_.]?\s?(\d{1,2})(?=[\s_\-.)\]]|$)/);
  if (m) return `${m[1].toUpperCase()}${Number(m[2])}`;
  m = base.match(/^(?:track|titel|tr)?\s*[-_]?\s*(\d{1,2})(?!\d)/i) || base.match(/(?:track|titel)\s*[-_]?\s*(\d{1,2})/i);
  if (m) return String(Number(m[1]));
  return null;
}

/** Hungarian algorithm (min-cost assignment) for an n×m cost matrix, n ≤ m. */
function hungarian(cost) {
  const n = cost.length;
  const m = cost[0]?.length || 0;
  const INF = 1e18;
  const u = new Array(n + 1).fill(0);
  const v = new Array(m + 1).fill(0);
  const p = new Array(m + 1).fill(0);
  const way = new Array(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array(m + 1).fill(INF);
    const used = new Array(m + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = INF;
      let j1 = 0;
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue;
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (cur < minv[j]) {
          minv[j] = cur;
          way[j] = j0;
        }
        if (minv[j] < delta) {
          delta = minv[j];
          j1 = j;
        }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) {
          u[p[j]] += delta;
          v[j] -= delta;
        } else minv[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do {
      const j1 = way[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0);
  }
  const result = new Array(n).fill(-1);
  for (let j = 1; j <= m; j++) if (p[j]) result[p[j] - 1] = j - 1;
  return result;
}

/**
 * Matches audio files to tracklist slots.
 * files:  [{ name, duration }]   tracks: [{ id, position, duration, hasAudio }]
 * Cost = |real − expected| seconds, strongly rewarded when the file name carries the track position,
 * lightly rewarded when the file order equals the track order. Returns trackId | null per file.
 */
export function matchFilesToTracks(files, tracks) {
  if (!files.length || !tracks.length) return files.map(() => null);
  const DUMMY = 1100; // leaving a file unassigned beats a >100 s mismatch
  const cost = files.map((f, fi) => {
    const pos = positionFromName(f.name);
    const row = tracks.map((t, ti) => {
      let c = 0;
      if (t.duration && f.duration) c += Math.min(Math.abs(t.duration - f.duration), 900);
      else c += 60; // no way to compare durations → order decides
      if (pos) c += pos.toLowerCase() === String(t.position).toLowerCase() ? -400 : 200;
      if (fi === ti) c -= 3;
      if (t.hasAudio) c += 30; // prefer empty slots
      return c + 1000; // keep costs positive
    });
    // padding columns so every file can also stay unassigned
    for (let k = 0; k < files.length; k++) row.push(DUMMY);
    return row;
  });
  const assign = hungarian(cost);
  return assign.map((col, fi) => (col >= 0 && col < tracks.length && cost[fi][col] < DUMMY ? tracks[col].id : null));
}
