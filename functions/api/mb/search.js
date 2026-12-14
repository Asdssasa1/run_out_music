// GET /api/mb/search?mode=text|catno|barcode&q=…&artist=…
// Proxy for the MusicBrainz search API (browsers cannot send the User-Agent MusicBrainz asks for).
const MB = 'https://musicbrainz.org/ws/2';
const UA = 'RunOutMusicDemo/1.0.0 (presentation demo; Cloudflare Pages)';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const luceneEscape = (s) => String(s).replace(/([+\-&|!(){}[\]^"~*?:\\/])/g, '\\$1');
const artistCredit = (ac) => (ac || []).map((a) => a.name + (a.joinphrase || '')).join('');

export async function onRequestGet({ request }) {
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
