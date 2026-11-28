F1 Drive (version s31ea) — Full Source Code

Files:
- index.html, style.css, game.js, tracks.js, view3d.js, car3d.js, track3d.js, classic.js, classic3d.js, champ.js, career.js, tyres.js, radio.js, sound.js, podium.js, etc.
- _worker.js + sync.js: Cloudflare Pages/Workers backend for cloud sign-in/sync (uses a Cloudflare KV namespace named DATA). Local saves work on any static host without the worker.
- anthems/, fonts/, icons/, liv/, snd/: all media, liveries, fonts, and audio assets.

To host on your own permanent URL (free):
1. Upload this folder to a GitHub repository.
2. Connect that repo to Cloudflare Pages (or Netlify / Vercel / GitHub Pages).
3. On Cloudflare Pages, attach a KV namespace bound as "DATA" if you want cloud sign-in/sync to work.
