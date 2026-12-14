// Cloudflare Pages Functions — every /api/… request of the demo is handled here (one file).
//
// The archive itself runs in the browser (src/local). Only what a browser cannot do alone is
// proxied, all with Web APIs (fetch, Request, Response, URL, AbortSignal) — no Node.js modules:
//   GET  /api/mb/search?mode=text|catno|barcode&q=…&artist=…   MusicBrainz search
//   GET  /api/mb/release/:mbid                                   one MusicBrainz release
//   GET  /api/caa/:mbid                                          Cover Art Archive image list
//   GET  /api/caa-image?url=…                                    one Cover Art Archive image
//   POST /api/ai/recognize                                       optional AI with the visitor's own key
// MusicBrainz asks for a descriptive User-Agent, which browsers cannot set — hence the proxy.
const MB = 'https://musicbrainz.org/ws/2';
const UA = 'RunOutMusicDemo/1.0.0 (presentation demo; Cloudflare Pages)';
const ALLOWED = /(^|\.)coverartarchive\.org$|(^|\.)archive\.org$/i;
const MBID = /^[0-9a-f-]{36}$/i;

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const artistCredit = (ac) => (ac || []).map((a) => a.name + (a.joinphrase || '')).join('');

export async function onRequest({ request, params }) {
  const parts = [].concat(params.path || []).map(String);
  const route = parts.join('/');
  const method = request.method.toUpperCase();
  try {
    if (method === 'GET' && route === 'mb/search') return await mbSearch(request);
    if (method === 'GET' && parts[0] === 'mb' && parts[1] === 'release' && parts.length === 3) return await mbRelease(parts[2]);
    if (method === 'GET' && parts[0] === 'caa' && parts.length === 2) return await caaList(parts[1]);
    if (method === 'GET' && route === 'caa-image') return await caaImage(request);
    if (method === 'POST' && route === 'ai/recognize') return await aiRecognize(request);
    if (method === 'OPTIONS') return new Response(null, { status: 204, headers: { Allow: 'GET, POST, OPTIONS' } });
  } catch (e) {
    const timeout = e && (e.name === 'TimeoutError' || e.name === 'AbortError');
    return json({ error: timeout ? 'The online service did not answer in time' : `Online service error: ${e?.message || e}` }, timeout ? 504 : 502);
  }
  return json({ error: 'Unknown API route' }, 404);
}

// ---------------------------------------------------------------- MusicBrainz search
const luceneEscape = (s) => String(s).replace(/([+\-&|!(){}[\]^"~*?:\\/])/g, '\\$1');

async function mbSearch(request) {
  const url = new URL(request.url);
  const mode = String(url.searchParams.get('mode') || 'text');
  const q = String(url.searchParams.get('q') || '').trim();
  const artist = String(url.searchParams.get('artist') || '').trim();
  if (!q) return json({ error: 'Empty query' }, 400);
  let query;
  if (mode === 'barcode') query = `barcode:${q.replace(/\D/g, '')}`;
  else if (mode === 'catno') query = `catno:"${luceneEscape(q)}"`;
  else query = `release:"${luceneEscape(q)}"${artist ? ` AND artist:"${luceneEscape(artist)}"` : ''}`;
  const res = await fetch(`${MB}/release/?query=${encodeURIComponent(query)}&fmt=json&limit=15`, {
    headers: { 'User-Agent': UA, Accept: 'application/json' },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) return json({ error: `MusicBrainz answered ${res.status}` }, 502);
  const data = await res.json();
  return json(
    (data.releases || []).map((r) => ({
      mbid: r.id,
      title: r.title,
      artist: artistCredit(r['artist-credit']),
      date: r.date || '',
      country: r.country || '',
      label: r['label-info']?.[0]?.label?.name || '',
      catno: r['label-info']?.[0]?.['catalog-number'] || '',
      barcode: r.barcode || '',
      format: (r.media || []).map((m) => m.format).filter(Boolean).join(' + '),
      trackCount: r['track-count'] || 0,
      score: r.score,
    })),
  );
}

// ---------------------------------------------------------------- MusicBrainz release
function mapFormat(mbFormat = '') {
  const f = mbFormat.toLowerCase();
  if (f.includes('cd-r')) return 'CDr';
  if (f.includes('7"')) return 'Vinyl 7"';
  if (f.includes('vinyl') || f.includes('12"') || f.includes('10"')) return 'Vinyl 12"';
  if (f.includes('cassette')) return 'Cassette';
  if (f.includes('reel')) return 'Reel-to-Reel';
  if (f.includes('cd')) return 'CD';
  return '';
}

async function mbRelease(mbid) {
  if (!MBID.test(mbid)) return json({ error: 'Invalid id' }, 400);
  const res = await fetch(`${MB}/release/${mbid}?inc=artist-credits+labels+recordings+release-groups&fmt=json`, {
    headers: { 'User-Agent': UA, Accept: 'application/json' },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) return json({ error: `MusicBrainz answered ${res.status}` }, 502);
  const r = await res.json();
  const media = r.media || [];
  const format = mapFormat(media[0]?.format) || 'CD';
  const sided = /vinyl|cassette|reel/i.test(format);
  const sections = [];
  media.forEach((m, mi) => {
    const tracks = (m.tracks || []).map((t) => ({
      position: String(t.number || t.position || ''),
      title: t.title,
      duration: t.length ? Math.round(t.length / 1000) : null,
    }));
    if (sided && tracks.some((t) => /^[A-Z]/i.test(t.position))) {
      const bySide = new Map();
      for (const t of tracks) {
        const side = (t.position.match(/^[A-Z]/i)?.[0] || '?').toUpperCase();
        if (!bySide.has(side)) bySide.set(side, []);
        bySide.get(side).push(t);
      }
      for (const [side, list] of bySide) sections.push({ name: `Side ${side}`, tracks: list });
    } else {
      const name = media.length > 1 ? `${sided ? 'Disc' : 'CD'} ${mi + 1}` : sided ? 'Side A' : 'CD';
      sections.push({ name: m.title ? `${name} – ${m.title}` : name, tracks });
    }
  });
  const li = r['label-info']?.[0];
  return json({
    release: {
      mbid: r.id,
      artist: artistCredit(r['artist-credit']),
      title: r.title,
      year: (r.date || r['release-group']?.['first-release-date'] || '').slice(0, 4),
      country: r.country || '',
      label: li?.label?.name || '',
      catalogNumber: li?.['catalog-number'] || '',
      barcode: r.barcode || '',
      format,
      sections,
    },
    hasCoverArt: !!r['cover-art-archive']?.artwork,
  });
}

// ---------------------------------------------------------------- Cover Art Archive list
async function caaList(mbid) {
  if (!MBID.test(mbid)) return json({ error: 'Invalid MusicBrainz release id' }, 400);
  const res = await fetch(`https://coverartarchive.org/release/${mbid}`, {
    headers: { 'User-Agent': UA, Accept: 'application/json' },
    signal: AbortSignal.timeout(20000),
  });
  if (res.status === 404) return json({ error: 'No artwork in the Cover Art Archive for this release' }, 404);
  if (!res.ok) return json({ error: `Cover Art Archive answered ${res.status}` }, 502);
  const data = await res.json();
  return json({ images: data.images || [] });
}

// ---------------------------------------------------------------- Cover Art Archive image
// Only Cover Art Archive / Internet Archive hosts are allowed (this is not an open proxy).

async function caaImage(request) {
  const raw = new URL(request.url).searchParams.get('url') || '';
  let target;
  try {
    target = new URL(raw);
  } catch {
    return Response.json({ error: 'Invalid image URL' }, { status: 400 });
  }
  if (!['https:', 'http:'].includes(target.protocol) || !ALLOWED.test(target.hostname)) {
    return Response.json({ error: 'Only Cover Art Archive images can be fetched' }, { status: 400 });
  }
  target.protocol = 'https:';
  const res = await fetch(target.toString(), { headers: { 'User-Agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(60000) });
  const finalHost = new URL(res.url || target.toString()).hostname;
  if (!ALLOWED.test(finalHost)) return Response.json({ error: 'Unexpected redirect' }, { status: 502 });
  if (!res.ok) return Response.json({ error: `Cover Art Archive answered ${res.status}` }, { status: 502 });
  const type = res.headers.get('Content-Type') || 'image/jpeg';
  if (!type.startsWith('image/')) return Response.json({ error: 'Not an image' }, { status: 502 });
  return new Response(res.body, { headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=86400' } });
}

// ---------------------------------------------------------------- AI recognition
// Body: { provider: 'openai'|'gemini', apiKey, model, prompt, images: [{ mime, b64 }] }
// The key is kept in the visitor's browser (localStorage) and only forwarded to the chosen
// provider for this request. Nothing is stored or logged here.
const DEFAULT_MODELS = { openai: 'gpt-4.1-mini', gemini: 'gemini-2.5-flash' };

async function aiRecognize(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid request' }, 400);
  }
  const provider = body.provider === 'gemini' ? 'gemini' : 'openai';
  const apiKey = String(body.apiKey || '').trim().slice(0, 300);
  if (!apiKey) return json({ error: 'No API key configured (Settings → AI recognition)' }, 400);
  const prompt = String(body.prompt || '').slice(0, 20000);
  const images = (Array.isArray(body.images) ? body.images : [])
    .slice(0, 6)
    .filter((i) => i && typeof i.b64 === 'string')
    .map((i) => ({ mime: /^image\/[\w.+-]+$/.test(i.mime) ? i.mime : 'image/jpeg', b64: i.b64 }));
  if (!images.length) return json({ error: 'No images sent' }, 400);
  const model = String(body.model || '').trim().slice(0, 100) || DEFAULT_MODELS[provider];

  let text = '';
  if (provider === 'gemini') {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }, ...images.map((i) => ({ inline_data: { mime_type: i.mime, data: i.b64 } }))] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
      }),
      signal: AbortSignal.timeout(120000),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return json({ error: j.error?.message || `Gemini answered ${r.status}` }, 502);
    text = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
  } else {
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              ...images.map((i) => ({ type: 'image_url', image_url: { url: `data:${i.mime};base64,${i.b64}`, detail: 'high' } })),
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(120000),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return json({ error: j.error?.message || `OpenAI answered ${r.status}` }, 502);
    text = j.choices?.[0]?.message?.content || '';
  }
  return json({ text, provider, model });
}
