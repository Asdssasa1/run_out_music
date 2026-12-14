// Regex parser that turns OCR text from a back cover / inlay / label into a tracklist.
// It distinguishes a CD back (continuous numbered list) from a vinyl / cassette
// layout (Side A / Side B headings or A1, B2 … positions).
import { uid } from './format.js';

const DUR = String.raw`(\d{1,2}\s?[:.'’´]\s?[0-5OoQD]\d|\d{1,2}\s?[:.'’´]\s?\d[0-9OoQ])`;
const DUR_END = new RegExp(String.raw`[\s.·•…_\-–—(\[]*\(?${DUR}\)?\s*$`);

function cleanDuration(raw) {
  if (!raw) return null;
  const s = raw.replace(/\s/g, '').replace(/[OoQD]/g, '0').replace(/[.'’´]/g, ':');
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const sec = Number(m[1]) * 60 + Number(m[2]);
  return Number(m[2]) < 60 && sec > 0 ? sec : null;
}

// "Side A", "SIDE B:", "Seite 1", "A-Seite", "Side One", "CD 2", "Disc 1", "Bonus tracks"
const SIDE_WORDS = { one: 'A', two: 'B', three: 'C', four: 'D', eins: 'A', zwei: 'B', '1': 'A', '2': 'B', '3': 'C', '4': 'D' };

function sectionHeading(line) {
  const l = line.trim().replace(/[:\-–—.]+$/, '').trim();
  let m = l.match(/^(?:side|seite|face|lato|kant)\s*([a-d]|one|two|three|four|eins|zwei|[1-4])$/i);
  if (m) return { name: `Side ${(SIDE_WORDS[m[1].toLowerCase()] || m[1]).toUpperCase()}`, kind: 'side' };
  m = l.match(/^([a-d])\s*[-–]?\s*(?:side|seite)$/i);
  if (m) return { name: `Side ${m[1].toUpperCase()}`, kind: 'side' };
  m = l.match(/^(?:cd|disc|disk)\s*([1-9])$/i);
  if (m) return { name: `CD ${m[1]}`, kind: 'disc' };
  if (/^bonus(\s*tracks?)?$/i.test(l) || /^bonustracks?$/i.test(l)) return { name: 'Bonus tracks', kind: 'bonus' };
  return null;
}

// Optional OCR noise before the position ("iy 1.", "© 8.", "= 7", "N 9"), then the position:
// "1.", "01", "1)", "A1", "A 1", "B-2", "a2." — a spaced lower-case "a 4" is noise, not side A.
const POS = /^\s*(?:(?:[a-z]{1,2}|[E-Z][A-Za-z]?)\s+|[^\p{L}\p{N}\s]{1,3}\s*)?(?:([A-D])\s?[-.]?\s?(\d{1,2})|([a-d])(\d{1,2})|(\d{1,2}))(?:\s*[.):\-–—]\s*|\s+)(.+)$/u;

// Dot leaders and OCR garbage between title and time: "....", "~~", "= ~~ = =", "2222222"
const LEADER = /\s*(?:([^\p{L}\p{N}\s])\1+|(?:[^\p{L}\p{N}\s]+\s+){2,}|([\p{L}\p{N}])\2{3,}).*$/u;
const TOTAL_LINE = /gesamt|spielzeit|laufzeit|total|playing\s*time|running\s*time|durée/i;

/** Duration at the end of a track line; tolerant to lost colons ("318" → 3:18) and 1–2 junk chars after it. */
function durationAtEnd(rest) {
  const m = rest.match(new RegExp(String.raw`(?:^|\s|[(\[])\(?${DUR}\)?((?:\s+\S{1,2}){0,2})\s*$`));
  if (m) {
    const d = cleanDuration(m[1]);
    if (d) return { duration: d, rest: rest.slice(0, m.index).trim() };
  }
  const n = rest.match(/(?:^|\s)(\d{3,4})((?:\s+\S{1,2}){0,2})\s*$/);
  if (n && !/^(19|20)\d\d$/.test(n[1])) {
    const digits = n[1];
    let mm;
    let ss;
    if (digits.length === 3) [mm, ss] = [digits.slice(0, 1), digits.slice(1)];
    else if (Number(digits.slice(0, 2)) <= 20) [mm, ss] = [digits.slice(0, 2), digits.slice(2)];
    else [mm, ss] = [digits.slice(0, 1), digits.slice(2)]; // leader artefact in the middle
    if (Number(ss) < 60) return { duration: Number(mm) * 60 + Number(ss), rest: rest.slice(0, n.index).trim() };
  }
  return { duration: null, rest };
}

function tidyTitle(raw) {
  let s = raw.replace(/[|]/g, 'I').replace(LEADER, '').replace(/\s{2,}/g, ' ').trim();
  const tokens = s.split(' ');
  const hasLower = /\p{Ll}/u.test(s);
  // drop trailing OCR junk tokens: symbols, "7”", lone 1–2 letter crumbs, SHOUTING crumbs in a mixed-case title
  while (tokens.length > 1) {
    const tk = tokens[tokens.length - 1];
    const junk =
      /^[^\p{L}\p{N}]+$/u.test(tk) ||
      (tk.length <= 3 && /[^\p{L}\p{N}.,!?'’)]/u.test(tk)) ||
      /^\p{Ll}{1,2}$/u.test(tk) ||
      (hasLower && /^[A-Z]{2,}$/.test(tk) && !/^[IVX]+$/.test(tk) && tokens.slice(0, -1).some((x) => /\p{Ll}/u.test(x)));
    if (!junk) break;
    tokens.pop();
  }
  s = tokens.join(' ');
  return s.replace(/^[\s"'“„]+|[\s"'”“,;:\-–—=.]+$/g, '').trim();
}

/** Returns { layout: 'cd'|'sides'|'plain', sections: [{id,name,tracks:[…]}], hints: {...} } */
export function parseTracklistText(text) {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((l) => l.replace(/\t/g, ' ').trim())
    .filter(Boolean);

  const sections = [];
  let current = null;
  let sawSides = false;
  const ensure = (name) => {
    current = sections.find((s) => s.name === name);
    if (!current) {
      current = { id: uid(), name, tracks: [] };
      sections.push(current);
    }
    return current;
  };

  for (const line of lines) {
    const heading = sectionHeading(line);
    if (heading) {
      if (heading.kind === 'side') sawSides = true;
      ensure(heading.name);
      continue;
    }
    if (TOTAL_LINE.test(line)) continue;

    const pm = line.match(POS);
    if (pm) {
      const side = (pm[1] || pm[3])?.toUpperCase();
      const num = Number(pm[2] || pm[4] || pm[5]);
      const { duration, rest } = durationAtEnd(pm[6]);
      const title = tidyTitle(rest);
      if (!title || title.length < 2 || num < 1 || num > 60 || /^\d+$/.test(title)) continue;
      if (side) {
        sawSides = true;
        ensure(`Side ${side}`);
      } else if (!current) ensure('Tracks');
      current.tracks.push({ id: uid(), position: side ? `${side}${num}` : String(num), title, duration, note: '', start: null, numbered: true });
      continue;
    }

    // un-numbered line that ends with a time ("Title ..... 3:42") — kept only for un-numbered lists
    const m = line.match(DUR_END);
    const duration = m ? cleanDuration(m[1]) : null;
    if (duration) {
      const title = tidyTitle(line.slice(0, m.index));
      if (title.length >= 2 && /\p{L}/u.test(title)) {
        if (!current) ensure('Tracks');
        current.tracks.push({ id: uid(), position: '', title, duration, note: '', start: null, numbered: false });
      }
    }
  }

  const numbered = sections.reduce((a, s) => a + s.tracks.filter((x) => x.numbered).length, 0);
  const layout = sawSides ? 'sides' : numbered >= 2 ? 'cd' : 'plain';
  for (const s of sections) {
    if (numbered >= 2) s.tracks = s.tracks.filter((x) => x.numbered);
    if (layout === 'cd') {
      // headlines read as tracks before "1." (e.g. the album title) are dropped
      const first = s.tracks.findIndex((x) => x.position === '1');
      if (first > 0) s.tracks = s.tracks.slice(first);
      // keep the first occurrence of each position
      const seen = new Set();
      s.tracks = s.tracks.filter((x) => (seen.has(x.position) ? false : seen.add(x.position)));
    }
    if (s.name === 'Tracks') s.name = layout === 'sides' ? 'Side A' : 'CD';
    s.tracks.forEach((x, i) => {
      if (!x.position) x.position = layout === 'sides' ? `${s.name.slice(-1)}${i + 1}` : String(i + 1);
      delete x.numbered;
    });
  }
  return { layout, sections: sections.filter((s) => s.tracks.length), hints: findHints(text) };
}

/** Extra metadata worth offering: year, label code, catalogue numbers, matrix-ish strings. */
export function findHints(text) {
  const t = String(text || '');
  const hints = [];
  const years = [...new Set([...t.matchAll(/(?:[℗©]|\(p\)|\(c\))?\s*((?:19[4-9]|20[0-3])\d)\b/gi)].map((m) => m[1]))];
  for (const y of years.slice(0, 3)) hints.push({ field: 'year', value: y });
  const lc = t.match(/\bLC\s?-?\s?(\d{4,5})\b/);
  if (lc) hints.push({ field: 'tags', value: `LC ${lc[1]}` });
  const barcode = t.match(/\b(\d{12,13})\b/);
  if (barcode) hints.push({ field: 'barcode', value: barcode[1] });
  const cats = [...t.matchAll(/\b([A-Z]{2,6}\s?[-–]?\s?\d{2,6}(?:[-/][A-Z0-9]{1,4})?)\b/g)]
    .map((m) => m[1].replace('–', '-'))
    .filter((c) => !/^LC\s?\d/.test(c) && !/^(CD|LP|MC|EP|SIDE)\s?\d$/i.test(c));
  for (const c of [...new Set(cats)].slice(0, 3)) hints.push({ field: 'catalogNumber', value: c });
  const sid = t.match(/IFPI\s?[L]?\s?[0-9A-Z]{3,4}/gi);
  if (sid) for (const s of [...new Set(sid)].slice(0, 2)) hints.push({ field: /IFPI\s?L/i.test(s) ? 'masteringSid' : 'mouldSid', value: s.toUpperCase().replace(/\s+/g, ' ') });
  if (/made in (west )?germany|hergestellt in deutschland/i.test(t)) hints.push({ field: 'country', value: 'Germany' });
  return hints;
}
