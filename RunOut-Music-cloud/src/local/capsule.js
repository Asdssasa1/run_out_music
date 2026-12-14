// Standalone index.html of the ZIP "time capsule" — ported from the original server/export.js.
// Demo recordings have no audio file: the page embeds the same small Web Audio synthesiser as
// the app (synthRuntime) and plays them live, offline, from the recipe in metadata.json.
import { synthRuntime } from '../lib/synth.js';
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function renderCapsuleHtml(meta) {
  const json = JSON.stringify(meta)
    .replace(/</g, '\\u003c') // also neutralises any "</script"
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  const title = [meta.id, [meta.artist, meta.title].filter(Boolean).join(' – ')].filter(Boolean).join(' · ');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="RunOut Music">
<title>${esc(title)} · RunOut Music Time Capsule</title>
<style>${CAPSULE_CSS}</style>
</head>
<body>
<div id="app"></div>
<noscript><p style="padding:24px">This time capsule needs JavaScript to show its player and booklet. All files are also available in the <b>audio</b> and <b>scans</b> folders next to this page.</p></noscript>
<script>const DATA = ${json};</script>
<script>const SYNTH = (${synthRuntime.toString()})();</script>
<script>(${capsuleApp.toString()})();</script>
</body>
</html>
`;
}

const CAPSULE_CSS = `
:root{--bg:#09090B;--surface:#121215;--card:#18181B;--line:#27272A;--line2:#3F3F46;--ink:#FAFAFA;--muted:#A1A1AA;--dim:#71717A;--accent:#F59E0B;--red:#EF4444;--yellow:#EAB308;--green:#22C55E;--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace;--ph:84px}
*{box-sizing:border-box}
html,body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;-webkit-font-smoothing:antialiased}
body{padding-bottom:calc(var(--ph) + 24px)}
body.lb-open{overflow:hidden}
.mono{font-family:var(--mono)}
.dim{color:var(--dim)}
.muted{color:var(--muted)}
button{font:inherit;color:inherit;cursor:pointer;background:none;border:0;padding:0}
button:disabled{cursor:default;opacity:.35}
button:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:6px}
.top{position:sticky;top:0;z-index:20;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 28px;background:rgba(9,9,11,.86);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-bottom:1px solid var(--line)}
.brand{display:flex;align-items:center;gap:10px;font-weight:700;letter-spacing:.01em}
.brand .sub{color:var(--dim);font-weight:500}
.top .code{font-family:var(--mono);font-size:13px;color:var(--muted)}
.spin{animation:spin 1.8s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
main{max-width:1120px;margin:0 auto;padding:32px 28px;display:grid;gap:24px}
.hero{display:grid;grid-template-columns:minmax(220px,340px) 1fr;gap:36px;align-items:end}
.cover{display:block;aspect-ratio:1/1;width:100%;border-radius:14px;overflow:hidden;border:1px solid var(--line);background:var(--card);box-shadow:0 40px 80px -40px rgba(0,0,0,.9)}
.cover img{width:100%;height:100%;object-fit:cover;display:block}
.cover svg{width:100%;height:100%;display:block}
.badges{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}
.badge{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border:1px solid var(--line2);border-radius:999px;font-size:12px;color:var(--muted);background:var(--surface)}
.badge.code{font-family:var(--mono);color:var(--accent);border-color:rgba(245,158,11,.45);background:rgba(245,158,11,.08);font-weight:600;letter-spacing:.04em}
.badge.offline{color:#FBBF24;border-color:rgba(251,191,36,.35)}
.pill{display:inline-flex;align-items:center;gap:7px;padding:4px 11px;border-radius:999px;font-size:12px;font-weight:600}
.pill i{width:8px;height:8px;border-radius:50%;background:currentColor;box-shadow:0 0 10px currentColor}
.pill.red{color:var(--red);background:rgba(239,68,68,.1);border:1px solid rgba(239,68,68,.3)}
.pill.yellow{color:var(--yellow);background:rgba(234,179,8,.1);border:1px solid rgba(234,179,8,.3)}
.pill.green{color:var(--green);background:rgba(34,197,94,.1);border:1px solid rgba(34,197,94,.3)}
.artist{font-size:18px;color:var(--muted);font-weight:500}
h1{margin:2px 0 10px;font-size:clamp(28px,4.4vw,48px);line-height:1.08;letter-spacing:-.02em}
.meta{color:var(--muted);font-size:14px}
.meta .sep{margin:0 8px;color:var(--line2)}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:14px}
.chip{font-size:12px;padding:3px 9px;border-radius:6px;background:var(--card);border:1px solid var(--line);color:var(--muted)}
.chip b{color:var(--ink);font-weight:600}
.actions{display:flex;flex-wrap:wrap;align-items:center;gap:14px;margin-top:22px}
.btn{display:inline-flex;align-items:center;gap:8px;padding:10px 18px;border-radius:10px;background:var(--accent);color:#111;font-weight:700}
.btn svg{width:16px;height:16px}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:22px 24px}
.card-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:12px}
h2{margin:0;font-size:13px;text-transform:uppercase;letter-spacing:.14em;color:var(--muted);font-weight:600}
.sec{margin-top:14px}
.sec:first-child{margin-top:0}
.sec-head{display:flex;align-items:center;flex-wrap:wrap;gap:10px;padding:8px 0;border-bottom:1px solid var(--line)}
.sec-head h3{margin:0;font-size:15px}
.sec-head .tag{font-size:11px;padding:2px 8px;border-radius:999px;border:1px solid rgba(245,158,11,.4);color:var(--accent)}
.sec-head .dim{margin-left:auto;font-family:var(--mono);font-size:12px}
.trk{display:grid;grid-template-columns:34px 44px 1fr auto;align-items:center;gap:8px;padding:9px 6px;border-bottom:1px solid rgba(39,39,42,.6);border-radius:8px}
.trk.playable{cursor:pointer}
.trk.playable:hover{background:var(--surface)}
.trk.now{background:rgba(245,158,11,.08)}
.trk.now .ttitle{color:var(--accent)}
.tplay{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;color:var(--muted)}
.trk.playable .tplay{border:1px solid var(--line2)}
.trk.playable:hover .tplay,.trk.now .tplay{color:#111;background:var(--accent);border-color:var(--accent)}
.tplay svg{width:12px;height:12px}
.pos{font-family:var(--mono);font-size:12px;color:var(--dim)}
.ttitle{font-weight:500}
.tnote{font-size:12.5px;color:var(--dim);margin-top:2px;white-space:pre-line}
.tdur{font-family:var(--mono);font-size:13px;color:var(--muted)}
.nodig{font-size:11px;color:var(--dim)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}
.thumb{display:block;text-align:left;border:1px solid var(--line);border-radius:10px;overflow:hidden;background:var(--surface);transition:border-color .15s,transform .15s}
.thumb:hover{border-color:var(--accent);transform:translateY(-2px)}
.thumb img{display:block;width:100%;aspect-ratio:1/1;object-fit:cover;background:#0d0d10}
.thumb .cap{display:block;padding:7px 9px;font-size:12px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.thumb .cap b{color:var(--ink);font-weight:600}
details.det{padding:0}
details.det>summary{list-style:none;cursor:pointer;padding:16px 24px;display:flex;align-items:center;justify-content:space-between;font-weight:600}
details.det>summary::-webkit-details-marker{display:none}
details.det>summary::after{content:"+";color:var(--dim);font-family:var(--mono);font-size:18px}
details.det[open]>summary::after{content:"\\2212"}
details.det>summary small{color:var(--dim);font-weight:400;margin-left:10px;font-size:12px}
dl{margin:0;padding:0 24px 18px}
.row{display:grid;grid-template-columns:200px 1fr;gap:16px;padding:8px 0;border-top:1px solid var(--line)}
dt{color:var(--dim);font-size:13px}
dd{margin:0;white-space:pre-line}
dd.code{font-family:var(--mono);font-size:13px;color:#FDE68A;white-space:pre-wrap;word-break:break-word}
.story{padding:0 24px 20px;white-space:pre-line;color:#E4E4E7;line-height:1.65}
footer{color:var(--dim);font-size:12px;text-align:center;padding:12px 0 0}
.player{position:fixed;left:0;right:0;bottom:0;z-index:40;background:rgba(18,18,21,.97);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-top:1px solid var(--line);display:grid;grid-template-columns:minmax(0,300px) auto minmax(0,1fr);gap:22px;align-items:center;padding:12px 24px}
.pinfo{display:flex;align-items:center;gap:12px;min-width:0}
.pthumb{width:48px;height:48px;border-radius:8px;flex:none;overflow:hidden;background:var(--card);border:1px solid var(--line)}
.pthumb img,.pthumb svg{width:100%;height:100%;object-fit:cover;display:block}
.ptext{min-width:0}
.ptitle{font-weight:600;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.psub{font-size:12px;color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pctl{display:flex;align-items:center;gap:10px}
.pctl button{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;color:var(--muted)}
.pctl button:hover:not(:disabled){color:var(--ink);background:var(--card)}
.pctl button svg{width:16px;height:16px}
.pctl .main{width:42px;height:42px;background:var(--accent);color:#111}
.pctl .main:hover:not(:disabled){background:#FBBF24;color:#111}
.seekwrap{display:flex;align-items:center;gap:12px;min-width:0}
.time{font-family:var(--mono);font-size:12px;color:var(--muted);min-width:44px;text-align:center}
.seek{position:relative;flex:1;height:26px;cursor:pointer;touch-action:none}
.seek .rail,.seek .buf,.seek .fill{position:absolute;left:0;top:11px;height:4px;border-radius:4px}
.seek .rail{right:0;background:var(--line)}
.seek .buf{background:var(--line2);width:0}
.seek .fill{background:var(--accent);width:0}
.seek .knob{position:absolute;top:7px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:var(--ink);box-shadow:0 0 0 3px rgba(245,158,11,.35);left:0;opacity:0;transition:opacity .15s}
.seek:hover .knob,.seek.drag .knob{opacity:1}
.seek .mark{position:absolute;top:6px;width:3px;height:14px;margin-left:-1.5px;border-radius:2px;background:#E4E4E7;opacity:.55;z-index:2}
.seek .mark:hover{opacity:1;background:var(--accent)}
.lb{position:fixed;left:0;right:0;top:0;bottom:var(--ph);z-index:35;background:rgba(5,5,7,.97);display:flex;flex-direction:column}
.lb[hidden]{display:none}
.lb-stage{flex:1;position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;cursor:zoom-in;touch-action:none;user-select:none}
.lb-stage.zoomed{cursor:grab}
.lb-stage.drag{cursor:grabbing}
.lb-stage img{max-width:96%;max-height:96%;transform-origin:center center;will-change:transform;-webkit-user-drag:none;box-shadow:0 30px 80px rgba(0,0,0,.6)}
.lb-bar{display:flex;align-items:center;gap:6px;padding:10px 16px;border-top:1px solid var(--line);background:var(--surface)}
.lb-bar .cap{flex:1;min-width:0;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lb-bar .cap b{font-weight:600}
.lb-bar button{width:36px;height:36px;border-radius:8px;display:grid;place-items:center;color:var(--muted)}
.lb-bar button:hover{color:var(--ink);background:var(--card)}
.lb-bar button svg{width:17px;height:17px}
.lb-bar .zoom{font-family:var(--mono);font-size:12px;color:var(--dim);min-width:48px;text-align:center}
.lb-bar .count{font-family:var(--mono);font-size:12px;color:var(--dim);margin-right:6px}
@media (max-width:820px){
  .top{padding:10px 16px}
  main{padding:20px 16px}
  .hero{grid-template-columns:1fr;gap:22px}
  .cover{max-width:360px}
  .row{grid-template-columns:1fr;gap:2px}
  .player{grid-template-columns:1fr auto;gap:10px 14px;padding:10px 14px}
  .seekwrap{grid-column:1/-1;order:3}
  .card{padding:18px 16px}
  details.det>summary{padding:14px 16px}
  dl,.story{padding-left:16px;padding-right:16px}
}
`;

/**
 * Browser-side app of the capsule. This function is never executed in Node:
 * it is stringified into index.html and reads the global `DATA` object.
 */
function capsuleApp() {
  const D = DATA;
  const app = document.getElementById('app');
  const $ = (sel) => document.querySelector(sel);
  const esc = (s) =>
    String(s === null || s === undefined ? '' : s).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const enc = (p) => String(p).split('/').map(encodeURIComponent).join('/');
  const fmt = (sec) => {
    if (sec === null || sec === undefined || !isFinite(sec)) return '--:--';
    const t = Math.max(0, Math.floor(sec));
    const h = Math.floor(t / 3600);
    const m = Math.floor((t % 3600) / 60);
    const s = t % 60;
    return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  };

  const STATUS = {
    red: 'Physical only',
    yellow: 'In progress',
    green: 'Fully archived',
  };
  const SCAN_LABEL = {
    front: 'Front cover',
    back: 'Back cover',
    booklet: 'Booklet',
    disc: 'Disc / label',
    inlay: 'Inlay / J-card',
    insert: 'Insert',
    clipping: 'Clipping',
    other: 'Scan',
  };
  const svg = (d, extra) =>
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"' +
    (extra || '') + '>' + d + '</svg>';
  const ICON = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4.2" height="16" rx="1.2"/><rect x="13.8" y="4" width="4.2" height="16" rx="1.2"/></svg>',
    prev: svg('<path d="M19 20 9 12l10-8v16z" fill="currentColor"/><path d="M5 19V5"/>'),
    next: svg('<path d="m5 4 10 8-10 8V4z" fill="currentColor"/><path d="M19 5v14"/>'),
    close: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
    plus: svg('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3M11 8v6M8 11h6"/>'),
    minus: svg('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3M8 11h6"/>'),
    reset: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),
    left: svg('<path d="m15 18-6-6 6-6"/>'),
    right: svg('<path d="m9 18 6-6-6-6"/>'),
  };
  const vinyl = (size, id) =>
    '<svg ' + (id ? 'id="' + id + '" ' : '') + 'viewBox="0 0 64 64" width="' + size + '" height="' + size + '" aria-hidden="true">' +
    '<circle cx="32" cy="32" r="31" fill="#0B0B0D" stroke="#3F3F46"/>' +
    [27, 24, 21, 18, 15].map((r) => '<circle cx="32" cy="32" r="' + r + '" fill="none" stroke="#232327" stroke-width="0.9"/>').join('') +
    '<path d="M12 18A24 24 0 0 1 30 8" stroke="rgba(255,255,255,.18)" stroke-width="2.2" fill="none" stroke-linecap="round"/>' +
    '<circle cx="32" cy="32" r="10" fill="#F59E0B"/><circle cx="32" cy="32" r="6.5" fill="none" stroke="rgba(0,0,0,.25)"/>' +
    '<circle cx="32" cy="32" r="1.8" fill="#09090B"/></svg>';
  const placeholder =
    '<svg viewBox="0 0 400 400" aria-label="No cover scan"><rect width="400" height="400" fill="#121215"/>' +
    '<circle cx="200" cy="200" r="150" fill="#0B0B0D" stroke="#27272A"/>' +
    [135, 120, 105, 90, 75].map((r) => '<circle cx="200" cy="200" r="' + r + '" fill="none" stroke="#1C1C20" stroke-width="2"/>').join('') +
    '<circle cx="200" cy="200" r="48" fill="#F59E0B" opacity=".9"/><circle cx="200" cy="200" r="6" fill="#09090B"/>' +
    '<text x="200" y="378" text-anchor="middle" fill="#52525B" font-family="monospace" font-size="15">' + esc(D.id || '') + '</text></svg>';

  const scans = (D.scans || []).filter((s) => s.file);
  const cover = scans.find((s) => s.id === D.coverId) || scans[0] || null;
  const coverIndex = cover ? scans.indexOf(cover) : -1;
  const sections = D.sections || [];

  // ---------- playback queue ----------
  const queue = [];
  const qByTrack = {};
  sections.forEach((sec) => {
    const sa = sec.audio && sec.audio.file ? sec.audio : null;
    const starts = [];
    let cursor = 0;
    sec.tracks.forEach((t) => {
      const s = t.start !== null && t.start !== undefined ? t.start : cursor;
      starts.push(s);
      cursor = s + (t.duration || 0);
    });
    sec._starts = starts;
    sec.tracks.forEach((t, i) => {
      const base = { title: t.title || 'Untitled', pos: t.position || '', trackId: t.id, sectionId: sec.id };
      if (t.audio && t.audio.file) {
        qByTrack[t.id] = queue.length;
        queue.push(Object.assign(base, { src: t.audio.file, synth: t.audio.synth || null, fileDuration: t.audio.duration || t.duration || 0, start: 0, chapter: false }));
      } else if (sa) {
        qByTrack[t.id] = queue.length;
        queue.push(Object.assign(base, { src: sa.file, synth: sa.synth || null, fileDuration: sa.duration || 0, start: starts[i], chapter: true }));
      }
    });
    if (sa && !sec.tracks.length) {
      queue.push({ title: (sec.name || 'Side') + ' (full side)', pos: '', trackId: null, sectionId: sec.id, src: sa.file, synth: sa.synth || null, fileDuration: sa.duration || 0, start: 0, chapter: true });
    }
  });

  // ---------- markup ----------
  const metaLine = [D.year, [D.city, D.country].filter(Boolean).join(', '), D.label, D.catalogNumber, D.format]
    .filter(Boolean)
    .map(esc)
    .join('<span class="sep">·</span>');
  const chips = [];
  if (D.mediaCondition) chips.push('<span class="chip">Media <b>' + esc(D.mediaCondition) + '</b></span>');
  if (D.sleeveCondition) chips.push('<span class="chip">Sleeve <b>' + esc(D.sleeveCondition) + '</b></span>');
  if (D.genre) chips.push('<span class="chip">' + esc(D.genre) + '</span>');
  (D.tags || []).forEach((t) => chips.push('<span class="chip">#' + esc(t) + '</span>'));
  if (D.barcode) chips.push('<span class="chip">Barcode <b class="mono">' + esc(D.barcode) + '</b></span>');

  const trackCount = sections.reduce((a, s) => a + s.tracks.length, 0);
  let idx = 0;
  const tracklistHtml = sections
    .map((sec) => {
      const sa = sec.audio && sec.audio.file ? sec.audio : null;
      const total = sec.tracks.reduce((a, t) => a + (t.duration || 0), 0);
      const rows = sec.tracks
        .map((t) => {
          idx += 1;
          const qi = qByTrack[t.id];
          const playable = qi !== undefined;
          return (
            '<div class="trk' + (playable ? ' playable' : '') + '"' + (playable ? ' data-q="' + qi + '"' : '') + '>' +
            '<button class="tplay" ' + (playable ? 'aria-label="Play ' + esc(t.title) + '"' : 'disabled aria-hidden="true" tabindex="-1"') + '>' +
            (playable ? ICON.play : '') + '</button>' +
            '<span class="pos">' + esc(t.position || String(idx).padStart(2, '0')) + '</span>' +
            '<div class="tmain"><div class="ttitle">' + esc(t.title || 'Untitled') + '</div>' +
            (t.note ? '<div class="tnote">' + esc(t.note) + '</div>' : '') + '</div>' +
            '<span class="tdur">' + (t.duration !== null && t.duration !== undefined ? fmt(t.duration) : '') +
            (playable ? '' : ' <span class="nodig" title="Not digitised">○</span>') + '</span></div>'
          );
        })
        .join('');
      return (
        '<div class="sec"><div class="sec-head"><h3>' + esc(sec.name) + '</h3>' +
        (sa ? '<span class="tag">Single-file transfer · ' + fmt(sa.duration) + '</span>' : '') +
        '<span class="dim">' + (total ? fmt(total) : '') + '</span></div>' + rows + '</div>'
      );
    })
    .join('');

  const field = (k, v, cls) =>
    v && String(v).trim()
      ? '<div class="row"><dt>' + esc(k) + '</dt><dd' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(v) + '</dd></div>'
      : '';
  const block = (title, inner, hint) =>
    inner ? '<details class="card det"><summary><span>' + esc(title) + (hint ? '<small>' + esc(hint) + '</small>' : '') + '</span></summary>' + inner + '</details>' : '';
  const list = (a) => (a || []).filter(Boolean).join('\n');

  const m = D.matrix || {};
  const c = D.credits || {};
  const st = D.story || {};
  const rl = D.ripLog || {};
  const matrixInner =
    field('Matrix / Runout', m.runout, 'code') + field('Mastering SID', m.masteringSid, 'code') +
    field('Mould SID', m.mouldSid, 'code') + field('Pressing plant', m.plant) +
    field('Catalog number', D.catalogNumber, 'code') + field('Barcode', D.barcode, 'code');
  const creditsInner =
    field('Line-up', (c.members || []).map((x) => x.name + (x.role ? ' — ' + x.role : '')).join('\n')) +
    field('Producer', list(c.producers)) + field('Engineer', list(c.engineers)) +
    field('Studio', list(c.studios)) + field('Cover design', list(c.designers));
  const storyFields = field('Found at', st.where) + field('When', st.when) + field('Price paid', st.price);
  const storyInner = storyFields || st.text ? (storyFields ? '<dl>' + storyFields + '</dl>' : '') + (st.text ? '<div class="story">' + esc(st.text) + '</div>' : '') : '';
  const ripInner =
    field('Source deck / turntable / drive', rl.source) + field('Stylus / head', rl.stylus) + field('ADC / sound card', rl.adc) +
    field('Software', rl.software) + field('Format', rl.format) + field('Digitised on', rl.date) +
    field('Operator', rl.operator) + field('Restoration notes', rl.notes);

  const detailsHtml =
    block('Media, matrix & runout', matrixInner ? '<dl>' + matrixInner + '</dl>' : '', D.format) +
    block('Credits', creditsInner ? '<dl>' + creditsInner + '</dl>' : '') +
    block('Provenance — the story of this copy', storyInner) +
    block('Rip log — technical passport', ripInner ? '<dl>' + ripInner + '</dl>' : '', rl.format);

  const galleryHtml = scans.length
    ? '<section class="card"><div class="card-head"><h2>Digital booklet</h2><span class="dim">' + scans.length + ' scan' + (scans.length > 1 ? 's' : '') + '</span></div><div class="grid">' +
      scans
        .map(
          (s, i) =>
            '<button class="thumb" data-scan="' + i + '"><img loading="lazy" src="' + esc(enc(s.file)) + '" alt="' + esc(SCAN_LABEL[s.type] || s.type) + '">' +
            '<span class="cap"><b>' + esc(SCAN_LABEL[s.type] || s.type) + '</b>' + (s.caption ? ' · ' + esc(s.caption) : '') + '</span></button>',
        )
        .join('') +
      '</div></section>'
    : '';

  const coverHtml = cover ? '<img src="' + esc(enc(cover.file)) + '" alt="Cover">' : placeholder;
  const exported = D.exportedAt ? new Date(D.exportedAt).toLocaleString() : '';

  app.innerHTML =
    '<header class="top"><div class="brand">' + vinyl(30, 'brandVinyl') + '<span>RunOut Music</span><span class="sub">· Time Capsule</span></div>' +
    '<span class="code">' + esc(D.id || '') + '</span></header>' +
    '<main>' +
    '<section class="hero"><button class="cover" id="coverBtn" aria-label="Open cover">' + coverHtml + '</button><div>' +
    '<div class="badges"><span class="badge code">' + esc(D.id || '') + '</span>' +
    '<span class="pill ' + esc(D.status) + '"><i></i>' + esc(STATUS[D.status] || D.status || '') + '</span>' +
    (D.notOnline ? '<span class="badge offline">Not available online</span>' : '') + '</div>' +
    '<div class="artist">' + esc(D.artist || 'Unknown artist') + '</div>' +
    '<h1>' + esc(D.title || 'Untitled') + '</h1>' +
    '<div class="meta">' + metaLine + '</div>' +
    (chips.length ? '<div class="chips">' + chips.join('') + '</div>' : '') +
    '<div class="actions">' + (queue.length ? '<button class="btn" id="playAll">' + ICON.play + 'Play</button>' : '') +
    '<span class="dim">' + trackCount + ' track' + (trackCount === 1 ? '' : 's') +
    (D.tracklistDurationText ? ' · ' + esc(D.tracklistDurationText) : '') +
    (D.audioDurationText && D.audioDurationText !== '00:00' ? ' · ' + esc(D.audioDurationText) + ' digitised' : ' · not digitised yet') +
    '</span></div></div></section>' +
    (trackCount || sections.length ? '<section class="card"><div class="card-head"><h2>Tracklist</h2></div>' + tracklistHtml + '</section>' : '') +
    galleryHtml +
    detailsHtml +
    '<footer>Time capsule exported ' + esc(exported) + ' with RunOut Music · open this file in any browser, no installation needed.</footer>' +
    '</main>' +
    '<div class="player" id="player">' +
    '<div class="pinfo"><div class="pthumb">' + (cover ? '<img src="' + esc(enc(cover.file)) + '" alt="">' : vinyl(48)) + '</div>' +
    '<div class="ptext"><div class="ptitle" id="pTitle">' + (queue.length ? 'Ready to play' : 'No digitised audio in this capsule') + '</div>' +
    '<div class="psub" id="pSub">' + esc([D.artist, D.title].filter(Boolean).join(' — ')) + '</div></div></div>' +
    '<div class="pctl"><button id="pPrev" aria-label="Previous">' + ICON.prev + '</button>' +
    '<button class="main" id="pPlay" aria-label="Play">' + ICON.play + '</button>' +
    '<button id="pNext" aria-label="Next">' + ICON.next + '</button></div>' +
    '<div class="seekwrap"><span class="time" id="tCur">00:00</span>' +
    '<div class="seek" id="seek"><div class="rail"></div><div class="buf" id="seekBuf"></div><div class="fill" id="seekFill"></div><div id="seekMarks"></div><div class="knob" id="seekKnob"></div></div>' +
    '<span class="time" id="tDur">--:--</span></div></div>' +
    '<div class="lb" id="lb" hidden><div class="lb-stage" id="lbStage"><img id="lbImg" alt="" draggable="false"></div>' +
    '<div class="lb-bar"><div class="cap" id="lbCap"></div><span class="count" id="lbCount"></span>' +
    '<button id="lbOut" aria-label="Zoom out">' + ICON.minus + '</button><span class="zoom" id="lbZoom">100%</span>' +
    '<button id="lbIn" aria-label="Zoom in">' + ICON.plus + '</button><button id="lbReset" aria-label="Reset zoom">' + ICON.reset + '</button>' +
    '<button id="lbPrev" aria-label="Previous scan">' + ICON.left + '</button><button id="lbNext" aria-label="Next scan">' + ICON.right + '</button>' +
    '<button id="lbClose" aria-label="Close">' + ICON.close + '</button></div></div>';

  const setPh = () => document.documentElement.style.setProperty('--ph', $('#player').offsetHeight + 'px');
  setPh();
  window.addEventListener('resize', setPh);

  // ---------- player ----------
  // <audio> for real files + the live synthesiser for demo recordings, behind one interface
  let actx = null;
  const getContext = () => {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      actx = new AC();
    }
    return { ctx: actx, output: actx.destination };
  };
  const element = new Audio();
  element.preload = 'metadata';
  const audio = new SYNTH.MediaDeck(element, new SYNTH.SynthMedia(getContext));
  const programFor = (it) => {
    const sec = sections.find((s) => s.id === it.sectionId);
    const d = it.fileDuration || 0;
    let chapters = [{ start: 0, end: d }];
    if (it.chapter && sec) chapters = sec._starts.map((st, i) => ({ start: st, end: i < sec._starts.length - 1 ? sec._starts[i + 1] : d }));
    return { style: it.synth.style, seed: it.synth.seed, medium: it.synth.medium, duration: d, chapters };
  };
  let cur = -1;
  let loadedSrc = null;
  let pendingSeek = null;
  let dragging = false;
  const el = {
    play: $('#pPlay'), prev: $('#pPrev'), next: $('#pNext'), title: $('#pTitle'), sub: $('#pSub'),
    cur: $('#tCur'), dur: $('#tDur'), seek: $('#seek'), fill: $('#seekFill'), buf: $('#seekBuf'),
    knob: $('#seekKnob'), marks: $('#seekMarks'), vinyl: $('#brandVinyl'),
  };
  if (!queue.length) [el.play, el.prev, el.next].forEach((b) => (b.disabled = true));
  const sectionById = (id) => sections.find((s) => s.id === id);

  function renderNow() {
    const it = queue[cur];
    document.querySelectorAll('.trk.now').forEach((r) => r.classList.remove('now'));
    document.querySelectorAll('.trk .tplay').forEach((b) => {
      if (b.closest('.trk.playable')) b.innerHTML = ICON.play;
    });
    if (!it) return;
    const row = document.querySelector('.trk[data-q="' + cur + '"]');
    if (row) {
      row.classList.add('now');
      row.querySelector('.tplay').innerHTML = audio.paused ? ICON.play : ICON.pause;
    }
    const sec = sectionById(it.sectionId);
    el.title.textContent = (it.pos ? it.pos + ' · ' : '') + it.title;
    el.sub.textContent = [D.artist, D.title, sec && sec.name].filter(Boolean).join(' — ');
    el.prev.disabled = cur <= 0 && !it.start;
    el.next.disabled = cur >= queue.length - 1;
    if ('mediaSession' in navigator && window.MediaMetadata) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: it.title,
          artist: D.artist || '',
          album: D.title || '',
          artwork: cover ? [{ src: enc(cover.file) }] : [],
        });
      } catch (e) {
        /* artwork from file:// may be rejected – metadata is optional */
      }
    }
  }

  function setPlayingUI() {
    const playing = !audio.paused;
    el.play.innerHTML = playing ? ICON.pause : ICON.play;
    el.play.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    if (el.vinyl) el.vinyl.classList.toggle('spin', playing);
    renderNow();
  }

  function playIndex(i) {
    const it = queue[i];
    if (!it) return;
    cur = i;
    if (loadedSrc !== it.src) {
      loadedSrc = it.src;
      pendingSeek = it.start || 0;
      el.marks.innerHTML = '';
      if (it.synth) audio.setSource(it.src, programFor(it));
      else audio.setSource(enc(it.src));
      audio.load();
    } else {
      audio.currentTime = it.start || 0;
    }
    audio.play().catch(() => setPlayingUI());
    renderNow();
  }

  function togglePlay() {
    if (!queue.length) return;
    if (cur < 0) return playIndex(0);
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
  }

  function next() {
    if (cur + 1 < queue.length) playIndex(cur + 1);
  }

  function prev() {
    const it = queue[cur];
    if (!it) return;
    if (audio.currentTime - (it.start || 0) > 3 || cur === 0) audio.currentTime = it.start || 0;
    else playIndex(cur - 1);
  }

  function followChapter() {
    const it = queue[cur];
    if (!it || !it.chapter) return;
    const t = audio.currentTime + 0.25;
    let best = -1;
    queue.forEach((q, i) => {
      if (q.chapter && q.src === loadedSrc && q.start <= t && (best < 0 || q.start >= queue[best].start)) best = i;
    });
    if (best >= 0 && best !== cur) {
      cur = best;
      renderNow();
    }
  }

  function drawMarks() {
    el.marks.innerHTML = '';
    const dur = audio.duration;
    if (!dur || !isFinite(dur)) return;
    const sec = sections.find((s) => s.audio && s.audio.file === loadedSrc);
    if (!sec) return;
    sec._starts.forEach((s, i) => {
      if (!(s > 0 && s < dur)) return;
      const t = sec.tracks[i];
      const b = document.createElement('button');
      b.className = 'mark';
      b.style.left = (s / dur) * 100 + '%';
      b.title = (t.position ? t.position + ' · ' : '') + (t.title || '') + ' — ' + fmt(s);
      b.setAttribute('aria-label', b.title);
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        audio.currentTime = s;
        if (audio.paused) audio.play().catch(() => {});
      });
      el.marks.appendChild(b);
    });
  }

  function updateSeek(fraction) {
    const dur = audio.duration;
    const p = fraction !== undefined ? fraction : dur ? audio.currentTime / dur : 0;
    el.fill.style.width = p * 100 + '%';
    el.knob.style.left = p * 100 + '%';
    el.cur.textContent = fmt(fraction !== undefined && dur ? fraction * dur : audio.currentTime);
    if (audio.buffered.length && dur) el.buf.style.width = (audio.buffered.end(audio.buffered.length - 1) / dur) * 100 + '%';
  }

  audio.addEventListener('loadedmetadata', () => {
    el.dur.textContent = fmt(audio.duration);
    if (pendingSeek) audio.currentTime = pendingSeek;
    pendingSeek = null;
    drawMarks();
    updateSeek();
  });
  audio.addEventListener('timeupdate', () => {
    if (!dragging) updateSeek();
    followChapter();
  });
  audio.addEventListener('progress', () => updateSeek());
  audio.addEventListener('play', setPlayingUI);
  audio.addEventListener('pause', setPlayingUI);
  audio.addEventListener('ended', () => {
    const it = queue[cur];
    let j = cur + 1;
    while (j < queue.length && it && queue[j].src === it.src) j++;
    if (j < queue.length) playIndex(j);
    else setPlayingUI();
  });
  audio.addEventListener('error', () => {
    el.title.textContent = 'Cannot play this file in this browser';
  });

  const seekAt = (clientX) => {
    const r = el.seek.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    if (audio.duration) audio.currentTime = p * audio.duration;
    updateSeek(p);
  };
  el.seek.addEventListener('pointerdown', (e) => {
    if (!audio.duration) return;
    dragging = true;
    el.seek.classList.add('drag');
    el.seek.setPointerCapture(e.pointerId);
    seekAt(e.clientX);
  });
  el.seek.addEventListener('pointermove', (e) => {
    if (dragging) seekAt(e.clientX);
  });
  const endDrag = () => {
    dragging = false;
    el.seek.classList.remove('drag');
  };
  el.seek.addEventListener('pointerup', endDrag);
  el.seek.addEventListener('pointercancel', endDrag);

  el.play.addEventListener('click', togglePlay);
  el.next.addEventListener('click', next);
  el.prev.addEventListener('click', prev);
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.setActionHandler('play', togglePlay);
      navigator.mediaSession.setActionHandler('pause', togglePlay);
      navigator.mediaSession.setActionHandler('nexttrack', next);
      navigator.mediaSession.setActionHandler('previoustrack', prev);
    } catch (e) {
      /* not supported */
    }
  }

  // ---------- lightbox ----------
  const lb = { root: $('#lb'), stage: $('#lbStage'), img: $('#lbImg'), i: 0, s: 1, x: 0, y: 0, drag: null };
  function lbApply() {
    lb.img.style.transform = 'translate(' + lb.x + 'px,' + lb.y + 'px) scale(' + lb.s + ')';
    $('#lbZoom').textContent = Math.round(lb.s * 100) + '%';
    lb.stage.classList.toggle('zoomed', lb.s > 1);
  }
  function lbReset() {
    lb.s = 1;
    lb.x = 0;
    lb.y = 0;
    lbApply();
  }
  function lbOpen(i) {
    if (!scans.length) return;
    lb.i = (i + scans.length) % scans.length;
    const s = scans[lb.i];
    lb.img.src = enc(s.file);
    lb.img.alt = SCAN_LABEL[s.type] || s.type;
    $('#lbCap').innerHTML = '<b>' + esc(SCAN_LABEL[s.type] || s.type) + '</b>' + (s.caption ? ' · ' + esc(s.caption) : '') + ' <span class="dim">— ' + esc(D.artist || '') + '</span>';
    $('#lbCount').textContent = lb.i + 1 + ' / ' + scans.length;
    lbReset();
    lb.root.hidden = false;
    document.body.classList.add('lb-open');
  }
  function lbClose() {
    lb.root.hidden = true;
    document.body.classList.remove('lb-open');
  }
  function lbZoomAt(factor, cx, cy) {
    const r = lb.stage.getBoundingClientRect();
    const mx = (cx === undefined ? r.left + r.width / 2 : cx) - (r.left + r.width / 2);
    const my = (cy === undefined ? r.top + r.height / 2 : cy) - (r.top + r.height / 2);
    const ns = Math.min(8, Math.max(1, lb.s * factor));
    const k = ns / lb.s;
    lb.x = mx - k * (mx - lb.x);
    lb.y = my - k * (my - lb.y);
    lb.s = ns;
    if (ns === 1) {
      lb.x = 0;
      lb.y = 0;
    }
    lbApply();
  }
  lb.stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    lbZoomAt(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX, e.clientY);
  }, { passive: false });
  lb.stage.addEventListener('pointerdown', (e) => {
    if (lb.s <= 1) return;
    lb.drag = { x: e.clientX - lb.x, y: e.clientY - lb.y };
    lb.stage.classList.add('drag');
    lb.stage.setPointerCapture(e.pointerId);
  });
  lb.stage.addEventListener('pointermove', (e) => {
    if (!lb.drag) return;
    lb.x = e.clientX - lb.drag.x;
    lb.y = e.clientY - lb.drag.y;
    lbApply();
  });
  const lbEnd = () => {
    lb.drag = null;
    lb.stage.classList.remove('drag');
  };
  lb.stage.addEventListener('pointerup', lbEnd);
  lb.stage.addEventListener('pointercancel', lbEnd);
  lb.stage.addEventListener('dblclick', (e) => (lb.s > 1 ? lbReset() : lbZoomAt(2.5, e.clientX, e.clientY)));
  $('#lbIn').addEventListener('click', () => lbZoomAt(1.4));
  $('#lbOut').addEventListener('click', () => lbZoomAt(1 / 1.4));
  $('#lbReset').addEventListener('click', lbReset);
  $('#lbPrev').addEventListener('click', () => lbOpen(lb.i - 1));
  $('#lbNext').addEventListener('click', () => lbOpen(lb.i + 1));
  $('#lbClose').addEventListener('click', lbClose);

  // ---------- page interactions ----------
  app.addEventListener('click', (e) => {
    const row = e.target.closest('.trk[data-q]');
    if (row) {
      const qi = Number(row.dataset.q);
      if (qi === cur) togglePlay();
      else playIndex(qi);
      return;
    }
    const thumb = e.target.closest('.thumb');
    if (thumb) return lbOpen(Number(thumb.dataset.scan));
    if (e.target.closest('#coverBtn') && coverIndex >= 0) return lbOpen(coverIndex);
    if (e.target.closest('#playAll')) return cur < 0 ? playIndex(0) : togglePlay();
  });

  document.addEventListener('keydown', (e) => {
    if (!lb.root.hidden) {
      if (e.key === 'Escape') lbClose();
      else if (e.key === 'ArrowRight') lbOpen(lb.i + 1);
      else if (e.key === 'ArrowLeft') lbOpen(lb.i - 1);
      else if (e.key === '+' || e.key === '=') lbZoomAt(1.25);
      else if (e.key === '-') lbZoomAt(0.8);
      else if (e.key === '0') lbReset();
      else if (e.key === ' ') {
        e.preventDefault();
        togglePlay();
      }
      return;
    }
    const tag = e.target && e.target.tagName;
    if (e.key === ' ' && tag !== 'BUTTON' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SUMMARY') {
      e.preventDefault();
      togglePlay();
    }
  });
}
