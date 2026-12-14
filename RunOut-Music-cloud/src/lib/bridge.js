// "Smart JSON bridge": a strict prompt for any free AI web chat (ChatGPT, Claude…)
// and a tolerant parser that maps the JSON answer onto a release draft.
import { CONDITIONS, FORMATS, parseDur, uid } from './format.js';

export const BRIDGE_PROMPT = `You are a meticulous record-collector archivist. I attached one or more photos of a physical music release (front cover, back cover, booklet, inlay/J-card, CD surface, vinyl label or dead wax).

Read EVERYTHING printed on the photos and answer with ONE JSON object only — no markdown fences, no comments, no explanation before or after.

Rules:
- Use exactly the keys from the schema below. Unknown values: "" (empty string) or [] — never invent data.
- Keep the original spelling, language and capitalisation (umlauts, accents).
- "format" must be one of: "CD", "CDr", "Vinyl 12\\"", "Vinyl 7\\"", "Cassette", "Reel-to-Reel".
- Tracklist structure: a CD back cover is usually one continuous numbered list → ONE section named "CD" (or "CD 1", "CD 2" for multi-disc). Vinyl and cassettes are split into sides → sections "Side A", "Side B" with positions like "A1", "A2", "B1".
- Bonus tracks get their own section "Bonus tracks".
- "duration" is "MM:SS" exactly as printed (e.g. "03:42"); "" if not printed.
- "matrix.runout": the matrix / runout code exactly as engraved or printed on the inner ring of the CD or in the vinyl dead wax (one line per side). "masteringSid" / "mouldSid": IFPI codes (e.g. "IFPI L417", "IFPI 0R21").
- Credits: put band members with their instrument/role into "members"; producers, engineers, studios and cover designers into their arrays.
- "notes": anything else useful (dedications, thanks, pressing info, limited edition number).

Schema:
{
  "artist": "",
  "title": "",
  "year": "",
  "country": "",
  "city": "",
  "label": "",
  "catalogNumber": "",
  "barcode": "",
  "format": "",
  "genre": "",
  "matrix": { "runout": "", "masteringSid": "", "mouldSid": "", "plant": "" },
  "credits": {
    "members": [ { "name": "", "role": "" } ],
    "producers": [],
    "engineers": [],
    "studios": [],
    "designers": []
  },
  "sections": [
    { "name": "Side A", "tracks": [ { "position": "A1", "title": "", "duration": "03:42", "note": "" } ] }
  ],
  "notes": ""
}`;

/** Finds the first balanced JSON object in arbitrary chat output (fences, prose, smart quotes…). */
export function extractJson(text) {
  let s = String(text || '').trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();
  const start = s.indexOf('{');
  if (start < 0) throw new Error('no “{” found');
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        const candidate = s.slice(start, i + 1);
        try {
          return JSON.parse(candidate);
        } catch {
          // common chat artefacts: smart quotes, trailing commas
          const repaired = candidate.replace(/[“”„]/g, '"').replace(/,\s*([}\]])/g, '$1');
          return JSON.parse(repaired);
        }
      }
    }
  }
  throw new Error('JSON object is not closed');
}

const S = (v) => (v === null || v === undefined ? '' : String(v).trim());
const list = (v) => (Array.isArray(v) ? v.map(S).filter(Boolean) : S(v) ? S(v).split(/[,;]\s*/).filter(Boolean) : []);

export function normFormat(v) {
  const s = S(v).toLowerCase();
  if (!s) return '';
  if (/cd-?r\b|cdr/.test(s)) return 'CDr';
  if (/7"|7''|7 ?inch|single/.test(s)) return 'Vinyl 7"';
  if (/vinyl|lp|12"|12''|10"/.test(s)) return 'Vinyl 12"';
  if (/cass|tape|mc\b|kassette/.test(s)) return 'Cassette';
  if (/reel|tonband|spule/.test(s)) return 'Reel-to-Reel';
  if (/cd|compact/.test(s)) return 'CD';
  return FORMATS.find((f) => f.toLowerCase() === s) || '';
}

/**
 * Converts AI / MusicBrainz JSON into a partial release ("patch").
 * Only non-empty values are returned, so applying it never wipes user data.
 */
export function jsonToPatch(j) {
  if (!j || typeof j !== 'object') return { patch: {}, count: 0, tracks: 0 };
  const patch = {};
  const set = (k, v) => {
    if (S(v)) patch[k] = S(v);
  };
  ['artist', 'title', 'country', 'city', 'label', 'catalogNumber', 'barcode', 'genre', 'mbid'].forEach((k) => set(k, j[k]));
  const year = S(j.year).match(/\d{4}/)?.[0];
  if (year) patch.year = year;
  const fmt = normFormat(j.format);
  if (fmt) patch.format = fmt;
  for (const k of ['mediaCondition', 'sleeveCondition']) if (CONDITIONS.includes(S(j[k]).toUpperCase())) patch[k] = S(j[k]).toUpperCase();

  const m = j.matrix || {};
  const matrix = {};
  for (const k of ['runout', 'masteringSid', 'mouldSid', 'plant']) if (S(m[k])) matrix[k] = S(m[k]);
  if (S(j.runout) && !matrix.runout) matrix.runout = S(j.runout);
  if (Object.keys(matrix).length) patch.matrix = matrix;

  const c = j.credits || {};
  const credits = {};
  const members = (Array.isArray(c.members) ? c.members : [])
    .map((x) => (typeof x === 'string' ? { name: x, role: '' } : { name: S(x?.name), role: S(x?.role || x?.instrument) }))
    .filter((x) => x.name);
  if (members.length) credits.members = members;
  for (const k of ['producers', 'engineers', 'studios', 'designers']) {
    const l = list(c[k]);
    if (l.length) credits[k] = l;
  }
  if (Object.keys(credits).length) patch.credits = credits;

  let tracks = 0;
  const sections = (Array.isArray(j.sections) ? j.sections : Array.isArray(j.tracks) ? [{ name: '', tracks: j.tracks }] : [])
    .map((s, si) => ({
      id: uid(),
      name: S(s?.name) || (si === 0 ? (/vinyl|cassette|reel/i.test(fmt) ? 'Side A' : 'CD') : `Section ${si + 1}`),
      audio: null,
      tracks: (Array.isArray(s?.tracks) ? s.tracks : [])
        .map((t, ti) => ({
          id: uid(),
          position: S(t?.position) || String(ti + 1),
          title: S(t?.title),
          duration: parseDur(t?.duration),
          note: S(t?.note),
          start: null,
          audio: null,
        }))
        .filter((t) => t.title || t.duration),
    }))
    .filter((s) => s.tracks.length);
  sections.forEach((s) => (tracks += s.tracks.length));
  if (sections.length) patch.sections = sections;
  if (S(j.notes)) patch.notes = S(j.notes);

  const count = Object.keys(patch).filter((k) => k !== 'sections' && k !== 'notes').length;
  return { patch, count, tracks };
}

/** Deep-merges a patch into a draft (arrays from the patch replace; empty values never overwrite). */
export function applyPatch(draft, patch, { replaceTracks = true } = {}) {
  const next = structuredClone(draft);
  for (const [k, v] of Object.entries(patch)) {
    if (k === 'sections') {
      if (replaceTracks || !next.sections?.some((s) => s.tracks.length)) next.sections = v;
    } else if (k === 'notes') {
      next.story = { ...next.story, text: [next.story?.text, v].filter(Boolean).join('\n\n') };
    } else if (k === 'matrix' || k === 'credits') {
      next[k] = { ...next[k], ...v };
    } else next[k] = v;
  }
  return next;
}
