// GET /api/caa/:mbid — the Cover Art Archive image list of a MusicBrainz release.
const UA = 'RunOutMusicDemo/1.0.0 (presentation demo; Cloudflare Pages)';
const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export async function onRequestGet({ params }) {
  const mbid = String(params.mbid);
  if (!/^[0-9a-f-]{36}$/i.test(mbid)) return json({ error: 'Invalid MusicBrainz release id' }, 400);
  const res = await fetch(`https://coverartarchive.org/release/${mbid}`, {
    headers: { 'User-Agent': UA, Accept: 'application/json' },
    signal: AbortSignal.timeout(20000),
  });
  if (res.status === 404) return json({ error: 'No artwork in the Cover Art Archive for this release' }, 404);
  if (!res.ok) return json({ error: `Cover Art Archive answered ${res.status}` }, 502);
  const data = await res.json();
  return json({ images: data.images || [] });
}
