// GET /api/mb/release/:mbid — one MusicBrainz release, mapped to the RunOut release shape.
const MB = 'https://musicbrainz.org/ws/2';
const UA = 'RunOutMusicDemo/1.0.0 (presentation demo; Cloudflare Pages)';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const artistCredit = (ac) => (ac || []).map((a) => a.name + (a.joinphrase || '')).join('');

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

export async function onRequestGet({ params }) {
  const mbid = String(params.mbid);
  if (!/^[0-9a-f-]{36}$/i.test(mbid)) return json({ error: 'Invalid id' }, 400);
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
