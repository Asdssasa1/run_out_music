// POST /api/ai/recognize — optional one-click AI recognition with the visitor's own key.
// Body: { provider: 'openai'|'gemini', apiKey, model, prompt, images: [{ mime, b64 }] }
// The key is kept in the visitor's browser (localStorage) and only forwarded to the
// chosen provider for this request. Nothing is stored or logged here.
const DEFAULT_MODELS = { openai: 'gpt-4.1-mini', gemini: 'gemini-2.5-flash' };
const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export async function onRequestPost({ request }) {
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
