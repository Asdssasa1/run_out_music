# RunOut Music — presentation demo (Cloudflare Pages)

Network demo of the RunOut Music archive app: a digital museum for rare physical releases
(vinyl, CD, tapes) that never made it online. Same UI and logic as the local app; the Express
server is replaced by an in-browser backend, plus one Pages Function file for network lookups.

The repository is small enough for **drag-and-drop upload in the GitHub web interface**:
54 files, the largest is `package-lock.json` (~105 KB). There are **no media files** at all.

## Upload to GitHub (web interface)

1. Create an empty repository on github.com.
2. "Add file → Upload files" and drag **the contents of this folder** in, including the hidden
   `.gitignore` and `.nvmrc` files (on macOS press ⌘⇧. in Finder to see them).
3. **Do not upload `node_modules/` or `dist/`** if they exist locally (they are ignored by
   `.gitignore`; Cloudflare installs and builds everything itself).

## Deploy on Cloudflare Pages

Workers & Pages → Create → Pages → Connect to Git → choose the repository:

| Setting | Value |
|---|---|
| Framework preset | `None` (or `Vite`) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | *(empty)* |
| Environment variable | `NODE_VERSION` = `22` (also set via `.nvmrc`) |

`wrangler.toml` already declares `pages_build_output_dir = "dist"` and
`compatibility_flags = ["nodejs_compat"]`. The `functions/` folder is picked up automatically.
No KV / D1 / R2 bindings, no secrets. Command-line alternative:
`npm run build && npx wrangler pages deploy dist`.

**Routing:** the app uses a hash router (`/#/release/ROM-0001`), so Cloudflare only ever serves
`index.html` and no `_redirects` file is needed (a `/* /index.html 200` rule is rejected by
Cloudflare as an infinite loop). Old path-style links like `/release/ROM-0001` still work: Pages
serves `index.html` for them and the app rewrites them to the hash form.

## How the demo works without media files

| Part | Implementation |
|---|---|
| 10 demo releases (1974–2016, vinyl & CD, private presses + major-label promos) | `src/demo/releases.js` — data built in the browser |
| Covers, back covers, labels, disc faces, poster | `src/demo/art.js` — generated SVG, shown as `data:` URLs |
| Demo music | `src/lib/synth.js` — live **Web Audio** synthesiser (kraut, disco, synth-pop, punk, folk, indie, ambient, electro; vinyl crackle on LPs). Deterministic per release/side, so the progress bar, seeking and the per-side track markers work exactly as with real files. The `AudioContext` is resumed on the first Play click (autoplay policy). |
| OCR (Tesseract.js 5.1.1) | engine + `eng`/`deu` language data loaded on first use from the official **jsDelivr CDN** and cached by the browser; without a connection the dialog shows a message and the text field still accepts a pasted tracklist |
| Catalogue data | `localStorage` (`runout.demo.archive.v2`, ~40 KB) with quota error handling |
| Audio / images a visitor uploads | **IndexedDB** (`runout-demo-files`); falls back to memory for the session if IndexedDB is unavailable |
| ZIP "time capsule" export | built in the browser with `fflate`; its `index.html` embeds the same synthesiser, so demo recordings play offline from the recipe in `metadata.json` |
| QR archive labels | always `window.location.origin` + `/#/release/<code>` — opens on any phone |
| MusicBrainz, Cover Art Archive, optional AI | `functions/api/[[path]].js` — one router, Web APIs only (no `fs`, `path`, `os`, `child_process`) |

Each visitor gets their own copy of the **10 demo releases** (`ROM-0001`…`ROM-0010`).
Changes stay in that browser only; **Reset demo / Demo zurücksetzen** (header or Settings)
restores them and clears uploaded files.

## Local development

```
npm install
npm run dev       # Vite on http://localhost:5173 (the /api lookups need the Functions, see below)
npm run build     # → dist/
npm run preview   # serves dist/ on http://localhost:4173
```

With the Pages Functions locally: `npx wrangler pages dev -- npx vite`.

## Limits of the demo

- Data is per browser; other viewers don't see your changes.
- OCR needs an internet connection on first use (CDN download, ~9 MB, then cached).
- AI recognition needs the visitor's own OpenAI/Gemini key (Settings); the key is stored only in
  that browser and forwarded per request, never saved on the server.
- All demo bands, people, labels, studios and pressing plants are fictional; demo music is
  synthesised live.
