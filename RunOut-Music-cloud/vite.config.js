import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Static SPA: everything runs in the browser. In `npm run dev` the /api/* lookups
// (MusicBrainz, Cover Art Archive, AI) need the Pages Functions; run
// `npx wrangler pages dev -- npx vite` for those, or test them on the deployed site.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
  build: {
    outDir: 'dist',
    // ES2020 keeps the synthesiser (src/lib/synth.js) free of injected helpers, so its source
    // can be embedded as-is in the standalone ZIP player.
    target: 'es2020',
    chunkSizeWarningLimit: 1500,
  },
});
