// SVG "scans" of the demo releases, generated in the browser (no image files in the project).
// Every function returns an SVG document as a string; src/local/media-urls.js turns it into a
// data:image/svg+xml URL on first use and caches it.
/* eslint-disable max-len */
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const mss = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
const SANS = "'Helvetica Neue', Arial, sans-serif";
const NARROW = "'Arial Narrow', 'Roboto Condensed', 'Helvetica Neue', Arial, sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";
const MONO = "'Courier New', Consolas, monospace";
const MARKER = "'Segoe Print', 'Bradley Hand', 'Marker Felt', 'Comic Sans MS', cursive";

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Circle path for <textPath>; clockwise starts at the left and runs over the top. */
const circlePath = (cx, cy, r, clockwise = true) =>
  clockwise
    ? `M ${cx - r},${cy} a ${r},${r} 0 1,1 ${2 * r},0 a ${r},${r} 0 1,1 ${-2 * r},0`
    : `M ${cx - r},${cy} a ${r},${r} 0 1,0 ${2 * r},0 a ${r},${r} 0 1,0 ${-2 * r},0`;

const grainFilter = (id, alpha = 0.22, freq = 0.85, seed = 3) => `
  <filter id="${id}" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="3" seed="${seed}" stitchTiles="stitch"/>
    <feColorMatrix type="matrix" values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 ${alpha} 0"/>
  </filter>`;

// ======================================================================
// ROM-0001 · Novemberfeld – Zwischen den Gleisen (CD, 1992)
// ======================================================================
export const NOVEMBERFELD_TRACKS = [
  { title: 'Zwischen den Gleisen', duration: 222 },
  { title: 'Novemberlicht', duration: 255 },
  { title: 'Bahnhof Fulda, 6 Uhr', duration: 198 },
  { title: 'Paper Planes Over Petersberg', duration: 241, note: 'Guest trumpet: Martin Ebert (recorded in one take, according to the liner notes).' },
  { title: 'Kein Zurück', duration: 176 },
  { title: 'Static Summer', duration: 233 },
  { title: 'Rhön im Regen', duration: 287, note: 'Slight disc rot near this track – check C2 errors on rip (rip twice, compare checksums).' },
  { title: 'Weekend in Grau', duration: 203 },
  { title: 'Signal Lost', duration: 219 },
  { title: 'Letzter Zug', duration: 334, note: "Hidden 4 s of studio talk at the end („Läuft das Band noch?“) – keep it in the rip." },
];

export function novemberfeldFront() {
  const VPX = 600;
  const VPY = 930;
  const H = 1200;
  const railX = (xBottom, y) => VPX + (xBottom - VPX) * ((y - VPY) / (H - VPY));
  let sleepers = '';
  for (let k = 0; k < 26; k++) {
    const z = 1.22 ** k;
    const y = VPY + (H - VPY + 40) / z;
    if (y > H + 30 || y - VPY < 2) continue;
    const th = Math.max(1, 22 / z);
    const x1 = railX(250, y) - 10 / z;
    const x2 = railX(950, y) + 10 / z;
    sleepers += `<rect x="${x1.toFixed(1)}" y="${(y - th / 2).toFixed(1)}" width="${(x2 - x1).toFixed(1)}" height="${th.toFixed(1)}" fill="#2a211d"/>`;
  }
  let poles = '';
  const tops = [];
  for (let k = 0; k < 9; k++) {
    const t = 1 / 1.45 ** k;
    const baseX = VPX + (1110 - VPX) * t;
    const baseY = VPY + (H - VPY) * t;
    const h = 760 * t;
    const w = Math.max(1.2, 16 * t);
    tops.push([baseX - 0.32 * h, baseY - h * 0.92]);
    poles += `<rect x="${(baseX - w / 2).toFixed(1)}" y="${(baseY - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="#0e0b12"/>`;
    poles += `<rect x="${(baseX - 0.36 * h).toFixed(1)}" y="${(baseY - h * 0.93).toFixed(1)}" width="${(0.36 * h).toFixed(1)}" height="${Math.max(1, w * 0.55).toFixed(1)}" fill="#0e0b12"/>`;
  }
  const wire = `<polyline points="${tops.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')} ${VPX},${VPY - 6}" fill="none" stroke="#0e0b12" stroke-width="2.2"/>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 1200 1200">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#110f24"/>
      <stop offset="0.38" stop-color="#352750"/>
      <stop offset="0.62" stop-color="#9a4a3c"/>
      <stop offset="0.75" stop-color="#ee9c55"/>
      <stop offset="0.775" stop-color="#f7c47f"/>
    </linearGradient>
    <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#231b18"/>
      <stop offset="1" stop-color="#0b0908"/>
    </linearGradient>
    <linearGradient id="rail" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f7c47f"/>
      <stop offset="1" stop-color="#8e8a86"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ffd9a0" stop-opacity="0.85"/>
      <stop offset="0.35" stop-color="#f6a85c" stop-opacity="0.35"/>
      <stop offset="1" stop-color="#f6a85c" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="aboveHorizon"><rect x="0" y="0" width="1200" height="${VPY}"/></clipPath>
    ${grainFilter('grain', 0.26, 0.9, 11)}
  </defs>
  <rect width="1200" height="1200" fill="url(#sky)"/>
  <g clip-path="url(#aboveHorizon)">
    <circle cx="600" cy="905" r="330" fill="url(#glow)"/>
    <circle cx="600" cy="912" r="86" fill="#ffd9a0" opacity="0.92"/>
    <path d="M0,${VPY} L0,880 C120,860 210,872 300,850 C380,832 470,868 560,858 C640,850 720,820 820,842 C930,866 1040,838 1200,858 L1200,${VPY} Z" fill="#1c1420" opacity="0.92"/>
  </g>
  <rect x="0" y="${VPY}" width="1200" height="${H - VPY}" fill="url(#ground)"/>
  ${sleepers}
  <polygon points="${VPX - 1},${VPY} ${VPX + 1},${VPY} 262,${H} 238,${H}" fill="url(#rail)"/>
  <polygon points="${VPX - 1},${VPY} ${VPX + 1},${VPY} 962,${H} 938,${H}" fill="url(#rail)"/>
  ${poles}
  ${wire}
  <rect width="1200" height="1200" filter="url(#grain)"/>
  <rect x="60" y="58" width="1080" height="2" fill="#f3e7d3" opacity="0.55"/>
  <text x="60" y="44" font-family="${MONO}" font-size="22" fill="#f3e7d3" opacity="0.75" letter-spacing="4">DPT-007</text>
  <text x="1140" y="44" font-family="${MONO}" font-size="22" fill="#f3e7d3" opacity="0.75" letter-spacing="4" text-anchor="end">FULDA 1992</text>
  <text x="600" y="196" font-family="${NARROW}" font-weight="700" font-size="132" fill="#f3e7d3" text-anchor="middle" textLength="1060" lengthAdjust="spacingAndGlyphs">NOVEMBERFELD</text>
  <rect x="60" y="226" width="1080" height="2" fill="#f3e7d3" opacity="0.55"/>
  <text x="600" y="1128" font-family="${SERIF}" font-style="italic" font-size="70" fill="#f7c47f" text-anchor="middle" textLength="700" lengthAdjust="spacingAndGlyphs">Zwischen den Gleisen</text>
</svg>
`;
}

function barcode(x, y, w, h, digits, seed) {
  const r = rng(seed);
  let bars = '';
  let cx = x + 18;
  const end = x + w - 18;
  while (cx < end) {
    const bw = 1.6 + Math.floor(r() * 4) * 1.6;
    if (cx + bw > end) break;
    bars += `<rect x="${cx.toFixed(1)}" y="${y + 14}" width="${bw.toFixed(1)}" height="${h - 52}" fill="#111"/>`;
    cx += bw + 1.6 + Math.floor(r() * 3) * 1.6;
  }
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff"/>${bars}
  <text x="${x + w / 2}" y="${y + h - 12}" font-family="${MONO}" font-size="24" fill="#111" text-anchor="middle" letter-spacing="3">${digits}</text>`;
}

export function novemberfeldBack() {
  const W = 1380;
  const total = NOVEMBERFELD_TRACKS.reduce((a, t) => a + t.duration, 0);
  const rows = NOVEMBERFELD_TRACKS.map((t, i) => {
    const y = 250 + i * 60;
    return `<text x="150" y="${y}" font-family="${SANS}" font-size="34" fill="#1d1a17"><tspan font-weight="700">${i + 1}.</tspan> ${esc(t.title)}</text>
    <line x1="${220 + t.title.length * 19}" y1="${y - 8}" x2="1000" y2="${y - 8}" stroke="#1d1a17" stroke-width="2.4" stroke-dasharray="2 9" stroke-linecap="round" opacity="0.55"/>
    <text x="1080" y="${y}" font-family="${SANS}" font-size="34" fill="#1d1a17" text-anchor="end">${mss(t.duration)}</text>`;
  }).join('\n  ');
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="1180" viewBox="0 0 ${W} 1180">
  <defs>${grainFilter('paper', 0.12, 0.75, 5)}</defs>
  <rect width="${W}" height="1180" fill="#ece4d3"/>
  <rect x="0" y="0" width="64" height="1180" fill="#d8ccb4"/>
  <rect x="${W - 64}" y="0" width="64" height="1180" fill="#d8ccb4"/>
  <text transform="translate(42,590) rotate(-90)" font-family="${NARROW}" font-weight="700" font-size="28" fill="#2a211d" text-anchor="middle" letter-spacing="6">NOVEMBERFELD · ZWISCHEN DEN GLEISEN · DPT-007</text>
  <text transform="translate(${W - 22},590) rotate(90)" font-family="${NARROW}" font-weight="700" font-size="28" fill="#2a211d" text-anchor="middle" letter-spacing="6">NOVEMBERFELD · ZWISCHEN DEN GLEISEN · DPT-007</text>
  <text x="150" y="140" font-family="${NARROW}" font-weight="700" font-size="56" fill="#2a211d" letter-spacing="4">NOVEMBERFELD</text>
  <text x="150" y="182" font-family="${SERIF}" font-style="italic" font-size="34" fill="#8b4a2f">Zwischen den Gleisen</text>
  <rect x="150" y="200" width="930" height="2" fill="#2a211d" opacity="0.6"/>
  ${rows}
  <rect x="150" y="${250 + 9 * 60 + 26}" width="930" height="2" fill="#2a211d" opacity="0.6"/>
  <text x="1080" y="${250 + 10 * 60 + 8}" font-family="${SANS}" font-size="28" fill="#1d1a17" text-anchor="end">Gesamtspielzeit ${mss(total)}</text>
  <text x="150" y="900" font-family="${SANS}" font-size="22" fill="#2a211d">Jens Hartmann – Gesang, Gitarre · Klaus Becker – Gitarre</text>
  <text x="150" y="932" font-family="${SANS}" font-size="22" fill="#2a211d">Sabine Vogt – Bass, Gesang · Tobias Ruppel – Schlagzeug</text>
  <text x="150" y="964" font-family="${SANS}" font-size="22" fill="#2a211d">Aufgenommen im Frühjahr 1992 im Tonstudio Fulda. Produziert von Uwe Kircher.</text>
  <text x="150" y="996" font-family="${SANS}" font-size="22" fill="#2a211d">Technik: Uwe Kircher, Klaus Becker. Trompete auf 4: Martin Ebert. Gestaltung: Sabine Vogt.</text>
  <rect x="150" y="1040" width="190" height="64" fill="none" stroke="#2a211d" stroke-width="3"/>
  <text x="245" y="1068" font-family="${NARROW}" font-weight="700" font-size="20" fill="#2a211d" text-anchor="middle" letter-spacing="2">DIGITAL</text>
  <text x="245" y="1094" font-family="${NARROW}" font-weight="700" font-size="20" fill="#2a211d" text-anchor="middle" letter-spacing="2">AUDIO</text>
  <text x="370" y="1082" font-family="${SANS}" font-size="20" fill="#2a211d">℗ © 1992 Domplatz Tonträger · DPT-007 · Made in Germany</text>
  <text x="370" y="1108" font-family="${SANS}" font-size="17" fill="#2a211d" opacity="0.8">Alle Rechte vorbehalten. Unerlaubte Vervielfältigung verboten.</text>
  ${barcode(1010, 1020, 280, 130, '4 019834 000079', 77)}
  <rect width="${W}" height="1180" filter="url(#paper)"/>
</svg>
`;
}

export function novemberfeldDisc() {
  const C = 600;
  let grooves = '';
  for (let r = 92; r < 245; r += 6) grooves += `<circle cx="${C}" cy="${C}" r="${r}" fill="none" stroke="#ffffff" stroke-opacity="${r % 12 ? 0.18 : 0.08}" stroke-width="1"/>`;
  let tracksPrint = '';
  for (let k = 0; k < 7; k++) {
    tracksPrint += `<path d="M ${C - 470 + k * 22},${C + 420} L ${C - 12 + k * 4},${C + 250}" stroke="#f7c47f" stroke-opacity="0.35" stroke-width="3"/>`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="1200" viewBox="0 0 1200 1200">
  <defs>
    <radialGradient id="silver" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#d9dce2"/>
      <stop offset="0.25" stop-color="#f6f7f9"/>
      <stop offset="0.32" stop-color="#b6bac3"/>
      <stop offset="0.4" stop-color="#eef0f3"/>
      <stop offset="1" stop-color="#9ea2ab"/>
    </radialGradient>
    <linearGradient id="print" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#110f24"/>
      <stop offset="0.5" stop-color="#4a2d4f"/>
      <stop offset="0.82" stop-color="#c0603f"/>
      <stop offset="1" stop-color="#f0a457"/>
    </linearGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0"/>
      <stop offset="0.45" stop-color="#ffffff" stop-opacity="0.22"/>
      <stop offset="0.55" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
    <path id="topArc" d="${circlePath(C, C, 455)}"/>
    <path id="bottomArc" d="${circlePath(C, C, 530, false)}"/>
    <path id="matrixRing" d="${circlePath(C, C, 212)}"/>
    <path id="sidRing" d="${circlePath(C, C, 232)}"/>
    <path id="mouldRing" d="${circlePath(C, C, 140, false)}"/>
    <clipPath id="printArea"><path clip-rule="evenodd" d="${circlePath(C, C, 584)} ${circlePath(C, C, 250)}"/></clipPath>
  </defs>
  <rect width="1200" height="1200" fill="#141416"/>
  <circle cx="${C}" cy="${C}" r="590" fill="url(#silver)"/>
  <g clip-path="url(#printArea)">
    <rect width="1200" height="1200" fill="url(#print)"/>
    <circle cx="${C}" cy="${C + 330}" r="120" fill="#ffd9a0" opacity="0.85"/>
    ${tracksPrint}
  </g>
  ${grooves}
  <circle cx="${C}" cy="${C}" r="128" fill="none" stroke="#8d919a" stroke-width="10" opacity="0.7"/>
  <circle cx="${C}" cy="${C}" r="75" fill="#141416"/>
  <circle cx="${C}" cy="${C}" r="76" fill="none" stroke="#c9ccd3" stroke-width="3"/>
  <text font-family="${NARROW}" font-weight="700" font-size="74" fill="#f3e7d3" letter-spacing="10"><textPath xlink:href="#topArc" href="#topArc" startOffset="25%" text-anchor="middle">NOVEMBERFELD</textPath></text>
  <text font-family="${SERIF}" font-style="italic" font-size="40" fill="#f3e7d3"><textPath xlink:href="#bottomArc" href="#bottomArc" startOffset="25%" text-anchor="middle">Zwischen den Gleisen</textPath></text>
  <text x="${C - 300}" y="${C + 12}" font-family="${MONO}" font-size="30" fill="#f3e7d3" text-anchor="middle">DPT-007</text>
  <text x="${C + 300}" y="${C + 12}" font-family="${MONO}" font-size="24" fill="#f3e7d3" text-anchor="middle">℗ 1992</text>
  <text x="${C}" y="${C + 480}" font-family="${NARROW}" font-size="22" fill="#110f24" text-anchor="middle" letter-spacing="4">DIGITAL AUDIO · MADE IN GERMANY</text>
  <text font-family="${MONO}" font-size="17" fill="#565a63" letter-spacing="1.5"><textPath xlink:href="#matrixRing" href="#matrixRing" startOffset="3%">DPT-007 01 ★ 1A3 — MADE IN GERMANY BY RHÖN-DISC</textPath></text>
  <text font-family="${MONO}" font-size="14" fill="#6b6f78" letter-spacing="1"><textPath xlink:href="#sidRing" href="#sidRing" startOffset="62%">IFPI L417</textPath></text>
  <text font-family="${MONO}" font-size="13" fill="#6b6f78" letter-spacing="1"><textPath xlink:href="#mouldRing" href="#mouldRing" startOffset="20%">IFPI 0R21</textPath></text>
  <circle cx="${C}" cy="${C}" r="590" fill="url(#sheen)"/>
</svg>
`;
}


const svg = (w, h, body, defs = '') =>
  `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>${defs}</defs>
${body}
</svg>
`;

/** Largest font size (≤ max) at which `text` fits into `width` (rough glyph-width estimate). */
const fit = (text, max, width, glyph) => Math.min(max, width / (String(text).length * glyph)).toFixed(1);

/** Square front cover with a graphic motif. */
export function sleeve({ artist, title, cat = '', year = '', bg = '#1d2a3a', fg = '#f1ead8', accent = '#e0603a', motif = 'circles', seed = 1, size = 1200 }) {
  const r = rng(seed);
  const S = size;
  let art = '';
  if (motif === 'circles') {
    for (let k = 9; k > 0; k--) art += `<circle cx="${S * 0.62}" cy="${S * 0.52}" r="${k * S * 0.045}" fill="${k % 2 ? accent : bg}" opacity="${0.35 + k * 0.07}"/>`;
  } else if (motif === 'stripes') {
    for (let k = 0; k < 14; k++) art += `<rect x="${-S * 0.2 + k * S * 0.11}" y="0" width="${S * 0.05}" height="${S * 1.6}" fill="${k % 3 ? fg : accent}" opacity="${k % 3 ? 0.12 : 0.85}" transform="rotate(28 ${S / 2} ${S / 2})"/>`;
  } else if (motif === 'snow') {
    for (let k = 0; k < 140; k++) art += `<circle cx="${(r() * S).toFixed(0)}" cy="${(r() * S).toFixed(0)}" r="${(1 + r() * 5).toFixed(1)}" fill="${fg}" opacity="${(0.3 + r() * 0.6).toFixed(2)}"/>`;
    art += `<path d="M0,${S * 0.78} C${S * 0.25},${S * 0.7} ${S * 0.45},${S * 0.82} ${S * 0.7},${S * 0.74} S${S},${S * 0.7} ${S},${S * 0.72} L${S},${S} L0,${S} Z" fill="${fg}" opacity="0.9"/>`;
  } else if (motif === 'mountain') {
    art += `<circle cx="${S * 0.7}" cy="${S * 0.36}" r="${S * 0.1}" fill="${accent}"/>`;
    for (let k = 0; k < 4; k++) {
      const y = S * (0.55 + k * 0.1);
      art += `<path d="M0,${y} L${S * 0.2},${y - S * (0.12 - k * 0.02)} L${S * 0.42},${y - S * 0.03} L${S * 0.64},${y - S * (0.17 - k * 0.03)} L${S},${y - S * 0.02} L${S},${S} L0,${S} Z" fill="${fg}" opacity="${0.18 + k * 0.2}"/>`;
    }
    art += `<path d="M${S * 0.2},${S * 0.32} l${S * 0.12},${S * 0.02} l-${S * 0.12},${S * 0.02} z" fill="${fg}"/>`;
  } else if (motif === 'waves') {
    for (let k = 0; k < 22; k++) {
      const y = S * 0.3 + k * S * 0.025;
      let d = `M0,${y}`;
      for (let x = 0; x <= S; x += S / 24) d += ` L${x.toFixed(0)},${(y + Math.sin(x / (S / 7) + k * 0.4) * S * 0.03 * (1 + k / 10)).toFixed(1)}`;
      art += `<path d="${d}" fill="none" stroke="${k % 5 ? fg : accent}" stroke-width="${k % 5 ? 2 : 5}" opacity="${k % 5 ? 0.45 : 0.95}"/>`;
    }
  } else if (motif === 'sun') {
    for (let k = 0; k < 24; k++) {
      const a0 = (k / 24) * Math.PI * 2;
      const a1 = a0 + Math.PI / 24;
      const R = S * 1.2;
      art += `<path d="M${S / 2},${S * 0.62} L${(S / 2 + Math.cos(a0) * R).toFixed(0)},${(S * 0.62 + Math.sin(a0) * R).toFixed(0)} L${(S / 2 + Math.cos(a1) * R).toFixed(0)},${(S * 0.62 + Math.sin(a1) * R).toFixed(0)} Z" fill="${k % 2 ? accent : fg}" opacity="${k % 2 ? 0.55 : 0.1}"/>`;
    }
    art += `<circle cx="${S / 2}" cy="${S * 0.62}" r="${S * 0.16}" fill="${accent}"/><circle cx="${S / 2}" cy="${S * 0.62}" r="${S * 0.11}" fill="${fg}" opacity="0.85"/>`;
  } else if (motif === 'concrete') {
    for (let k = 0; k < 9; k++) {
      const x = S * 0.08 + k * S * 0.1;
      const h = S * (0.25 + r() * 0.45);
      art += `<rect x="${x.toFixed(0)}" y="${(S * 0.78 - h).toFixed(0)}" width="${(S * 0.085).toFixed(0)}" height="${h.toFixed(0)}" fill="${fg}" opacity="${(0.12 + r() * 0.25).toFixed(2)}"/>`;
    }
    art += `<rect x="0" y="${S * 0.5}" width="${S}" height="${S * 0.012}" fill="${accent}"/><rect x="0" y="${S * 0.535}" width="${S}" height="${S * 0.004}" fill="${accent}" opacity="0.6"/>`;
  } else if (motif === 'grid') {
    for (let x = 0; x < 8; x++)
      for (let y = 0; y < 8; y++)
        if (r() < 0.45) art += `<rect x="${S * 0.12 + x * S * 0.095}" y="${S * 0.18 + y * S * 0.07}" width="${S * 0.08}" height="${S * 0.055}" fill="${r() < 0.25 ? accent : fg}" opacity="${(0.25 + r() * 0.7).toFixed(2)}"/>`;
  }
  return svg(
    S,
    S,
    `  <rect width="${S}" height="${S}" fill="${bg}"/>
  ${art}
  <rect width="${S}" height="${S}" filter="url(#g)"/>
  <text x="${S / 2}" y="${S * 0.2}" font-family="${NARROW}" font-weight="700" font-size="${fit(artist, S * 0.085, S * 0.7, 0.62)}" fill="${fg}" letter-spacing="3" text-anchor="middle">${esc(artist.toUpperCase())}</text>
  <text x="${S / 2}" y="${S * 0.84}" font-family="${SERIF}" font-style="italic" font-size="${fit(title, S * 0.07, S * 0.7, 0.5)}" fill="${accent}" text-anchor="middle">${esc(title)}</text>
  <text x="${S * 0.94}" y="${S * 0.93}" font-family="${MONO}" font-size="${S * 0.022}" fill="${fg}" opacity="0.8" text-anchor="end">${esc([cat, year].filter(Boolean).join(' · '))}</text>`,
    grainFilter('g', 0.22, 0.9, seed),
  );
}

/** Printed back cover / inlay with the tracklist of every section. */
export function tracklistBack({ artist, title, sections, credits = [], footer = '', paper = '#ece4d3', ink = '#1d1a17', code = '', seed = 2 }) {
  const W = 1300;
  let y = 230;
  let rows = '';
  for (const s of sections) {
    if (sections.length > 1) {
      rows += `<text x="120" y="${y}" font-family="${NARROW}" font-weight="700" font-size="30" fill="${ink}" letter-spacing="4">${esc(s.name.toUpperCase())}</text>`;
      y += 48;
    }
    for (const t of s.tracks) {
      rows += `<text x="120" y="${y}" font-family="${SANS}" font-size="30" fill="${ink}"><tspan font-weight="700">${esc(t.position)}</tspan>  ${esc(t.title)}</text>
      <text x="1180" y="${y}" font-family="${SANS}" font-size="30" fill="${ink}" text-anchor="end">${t.duration ? mss(t.duration) : ''}</text>`;
      y += 46;
    }
    y += 22;
  }
  y = Math.max(y, 760);
  const creditRows = credits.map((c, i) => `<text x="120" y="${y + 20 + i * 32}" font-family="${SANS}" font-size="22" fill="${ink}" opacity="0.85">${esc(c)}</text>`).join('');
  const H = y + 60 + credits.length * 32 + 170;
  return svg(
    W,
    H,
    `  <rect width="${W}" height="${H}" fill="${paper}"/>
  <text x="120" y="120" font-family="${NARROW}" font-weight="700" font-size="54" fill="${ink}" letter-spacing="4">${esc(artist.toUpperCase())}</text>
  <text x="120" y="166" font-family="${SERIF}" font-style="italic" font-size="34" fill="${ink}" opacity="0.8">${esc(title)}</text>
  <rect x="120" y="186" width="1060" height="2" fill="${ink}" opacity="0.5"/>
  ${rows}
  ${creditRows}
  <text x="120" y="${H - 60}" font-family="${SANS}" font-size="20" fill="${ink}" opacity="0.8">${esc(footer)}</text>
  ${code ? barcode(930, H - 190, 250, 120, code, seed) : ''}
  <rect width="${W}" height="${H}" filter="url(#p)"/>`,
    grainFilter('p', 0.12, 0.75, seed),
  );
}

/** A record (7" or 12") with its centre label; the runout text is engraved in the dead wax. */
export function vinylRecord({ artist, title, side = 'A', cat = '', label = '', labelColor = '#c8452f', ink = '#f6efe0', runout = '', rpm = '45', tracks = [], seed = 3 }) {
  const C = 600;
  let grooves = '';
  for (let r = 250; r < 580; r += 4) grooves += `<circle cx="${C}" cy="${C}" r="${r}" fill="none" stroke="#fff" stroke-opacity="${r % 16 ? 0.035 : 0.07}" stroke-width="1"/>`;
  const trackText = tracks.map((t, i) => `<text x="${C}" y="${C + 70 + i * 30}" font-family="${SANS}" font-size="22" fill="${ink}" text-anchor="middle">${esc(t)}</text>`).join('');
  return svg(
    1200,
    1200,
    `  <rect width="1200" height="1200" fill="#151416"/>
  <circle cx="${C}" cy="${C}" r="590" fill="#0d0d0e"/>
  ${grooves}
  <circle cx="${C}" cy="${C}" r="590" fill="url(#sheen)"/>
  <text font-family="${MONO}" font-size="17" fill="#8b8b90" letter-spacing="2"><textPath xlink:href="#dead" href="#dead" startOffset="2%">${esc(runout)}</textPath></text>
  <circle cx="${C}" cy="${C}" r="205" fill="${labelColor}"/>
  <circle cx="${C}" cy="${C}" r="205" fill="url(#lg)"/>
  <text font-family="${NARROW}" font-weight="700" font-size="40" fill="${ink}" letter-spacing="6"><textPath xlink:href="#top" href="#top" startOffset="25%" text-anchor="middle">${esc(label.toUpperCase())}</textPath></text>
  <text x="${C - 120}" y="${C + 12}" font-family="${NARROW}" font-weight="700" font-size="64" fill="${ink}" text-anchor="middle">${esc(side)}</text>
  <text x="${C + 120}" y="${C - 6}" font-family="${MONO}" font-size="22" fill="${ink}" text-anchor="middle">${esc(cat)}</text>
  <text x="${C + 120}" y="${C + 22}" font-family="${MONO}" font-size="20" fill="${ink}" text-anchor="middle">${esc(rpm)} RPM</text>
  <text x="${C}" y="${C - 92}" font-family="${SANS}" font-weight="700" font-size="30" fill="${ink}" text-anchor="middle">${esc(artist)}</text>
  <text x="${C}" y="${C - 58}" font-family="${SERIF}" font-style="italic" font-size="26" fill="${ink}" text-anchor="middle">${esc(title)}</text>
  ${trackText}
  <circle cx="${C}" cy="${C}" r="${rpm === '45' ? 19 : 8}" fill="#151416"/>`,
    `<path id="dead" d="${circlePath(C, C, 228)}"/><path id="top" d="${circlePath(C, C, 160)}"/>
    <radialGradient id="lg" cx="0.4" cy="0.35" r="0.8"><stop offset="0" stop-color="#fff" stop-opacity="0.18"/><stop offset="1" stop-color="#000" stop-opacity="0.18"/></radialGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0.3" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.09"/><stop offset="0.7" stop-color="#fff" stop-opacity="0"/></linearGradient>`,
  );
}

/** Recordable CD with marker handwriting. */

export function flyer({ headline, lines = [], date = '', place = '', seed = 8 }) {
  const r = rng(seed);
  let speckle = '';
  for (let k = 0; k < 60; k++) speckle += `<circle cx="${(r() * 900).toFixed(0)}" cy="${(r() * 1250).toFixed(0)}" r="${(r() * 3).toFixed(1)}" fill="#111" opacity="0.5"/>`;
  const body = lines.map((l, i) => `<text x="450" y="${560 + i * 70}" font-family="${NARROW}" font-weight="700" font-size="52" fill="#111" text-anchor="middle">${esc(l)}</text>`).join('');
  return svg(
    900,
    1250,
    `  <rect width="900" height="1250" fill="#efede6"/>
  <g transform="rotate(-1.5 450 625)">
    <rect x="60" y="80" width="780" height="320" fill="#111"/>
    <text x="450" y="290" font-family="${MARKER}" font-weight="700" font-size="120" fill="#efede6" text-anchor="middle" textLength="560" lengthAdjust="spacingAndGlyphs">${esc(headline)}</text>
    ${body}
    <text x="450" y="${600 + lines.length * 70 + 60}" font-family="${MONO}" font-size="36" fill="#111" text-anchor="middle">${esc(date)}</text>
    <text x="450" y="${600 + lines.length * 70 + 110}" font-family="${MONO}" font-size="32" fill="#111" text-anchor="middle">${esc(place)}</text>
  </g>
  ${speckle}
  <rect width="900" height="1250" filter="url(#t)"/>`,
    grainFilter('t', 0.3, 1.3, seed),
  );
}


/** Pressed CD face: printed artwork ring, title on arcs, matrix + IFPI codes on the inner ring. */
export function cdDisc({ artist, title, cat = '', year = '', matrix = '', sid = '', mould = '', colors = ['#111827', '#374151', '#9ca3af'], ink = '#f3f4f6', dark = '#111', seed = 9 }) {
  const C = 600;
  const r = rng(seed);
  let grooves = '';
  for (let k = 92; k < 245; k += 6) grooves += `<circle cx="${C}" cy="${C}" r="${k}" fill="none" stroke="#ffffff" stroke-opacity="${k % 12 ? 0.18 : 0.08}" stroke-width="1"/>`;
  let shapes = '';
  for (let k = 0; k < 7; k++) shapes += `<circle cx="${(200 + r() * 800).toFixed(0)}" cy="${(200 + r() * 800).toFixed(0)}" r="${(40 + r() * 140).toFixed(0)}" fill="${ink}" opacity="${(0.05 + r() * 0.12).toFixed(2)}"/>`;
  return svg(
    1200,
    1200,
    `  <rect width="1200" height="1200" fill="#141416"/>
  <circle cx="${C}" cy="${C}" r="590" fill="url(#silver)"/>
  <g clip-path="url(#printArea)"><rect width="1200" height="1200" fill="url(#print)"/>${shapes}</g>
  ${grooves}
  <circle cx="${C}" cy="${C}" r="128" fill="none" stroke="#8d919a" stroke-width="10" opacity="0.7"/>
  <circle cx="${C}" cy="${C}" r="75" fill="#141416"/>
  <circle cx="${C}" cy="${C}" r="76" fill="none" stroke="#c9ccd3" stroke-width="3"/>
  <text font-family="${NARROW}" font-weight="700" font-size="${fit(artist, 74, 900, 0.62)}" fill="${ink}" letter-spacing="8"><textPath xlink:href="#topArc" href="#topArc" startOffset="25%" text-anchor="middle">${esc(String(artist).toUpperCase())}</textPath></text>
  <text font-family="${SERIF}" font-style="italic" font-size="40" fill="${ink}"><textPath xlink:href="#bottomArc" href="#bottomArc" startOffset="25%" text-anchor="middle">${esc(title)}</textPath></text>
  <text x="${C - 300}" y="${C + 12}" font-family="${MONO}" font-size="30" fill="${ink}" text-anchor="middle">${esc(cat)}</text>
  <text x="${C + 300}" y="${C + 12}" font-family="${MONO}" font-size="24" fill="${ink}" text-anchor="middle">${esc(year ? `℗ ${year}` : '')}</text>
  <text x="${C}" y="${C + 480}" font-family="${NARROW}" font-size="22" fill="${dark}" text-anchor="middle" letter-spacing="4">COMPACT DISC · DIGITAL AUDIO</text>
  <text font-family="${MONO}" font-size="17" fill="#565a63" letter-spacing="1.5"><textPath xlink:href="#matrixRing" href="#matrixRing" startOffset="3%">${esc(matrix)}</textPath></text>
  <text font-family="${MONO}" font-size="14" fill="#6b6f78" letter-spacing="1"><textPath xlink:href="#sidRing" href="#sidRing" startOffset="62%">${esc(sid)}</textPath></text>
  <text font-family="${MONO}" font-size="13" fill="#6b6f78" letter-spacing="1"><textPath xlink:href="#mouldRing" href="#mouldRing" startOffset="20%">${esc(mould)}</textPath></text>
  <circle cx="${C}" cy="${C}" r="590" fill="url(#sheen)"/>`,
    `<radialGradient id="silver" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#d9dce2"/><stop offset="0.25" stop-color="#f6f7f9"/><stop offset="0.32" stop-color="#b6bac3"/><stop offset="0.4" stop-color="#eef0f3"/><stop offset="1" stop-color="#9ea2ab"/></radialGradient>
    <linearGradient id="print" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${colors[0]}"/><stop offset="0.55" stop-color="${colors[1]}"/><stop offset="1" stop-color="${colors[2]}"/></linearGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset="0.45" stop-color="#ffffff" stop-opacity="0.22"/><stop offset="0.55" stop-color="#ffffff" stop-opacity="0"/></linearGradient>
    <path id="topArc" d="${circlePath(C, C, 455)}"/><path id="bottomArc" d="${circlePath(C, C, 530, false)}"/>
    <path id="matrixRing" d="${circlePath(C, C, 212)}"/><path id="sidRing" d="${circlePath(C, C, 232)}"/><path id="mouldRing" d="${circlePath(C, C, 140, false)}"/>
    <clipPath id="printArea"><path clip-rule="evenodd" d="${circlePath(C, C, 584)} ${circlePath(C, C, 250)}"/></clipPath>`,
  );
}
