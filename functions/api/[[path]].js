// Any other /api/… path: the archive itself runs in the browser, so there is nothing here.
export function onRequest() {
  return Response.json({ error: 'Unknown API route' }, { status: 404 });
}
