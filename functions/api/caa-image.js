// GET /api/caa-image?url=… — downloads one Cover Art Archive image for the browser.
// Only Cover Art Archive / Internet Archive hosts are allowed (this is not an open proxy).
const UA = 'RunOutMusicDemo/1.0.0 (presentation demo; Cloudflare Pages)';
const ALLOWED = /(^|\.)coverartarchive\.org$|(^|\.)archive\.org$/i;

export async function onRequestGet({ request }) {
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
