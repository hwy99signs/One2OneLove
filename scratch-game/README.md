# One2OneLove Scratch Game — source of record

Recovered 2026-12-12 from the live Cloudflare services (the game previously
existed only as API uploads; there was no repo copy).

## Services (Cloudflare account Hwy99signs)

- Prelaunch: `one2onelove-scratch-game-launch-preview`
  (https://one2onelove-scratch-game-launch-preview.hwy99signs.workers.dev)
  Bindings: AI, ASSETS, QUESTIONS (KV).
- Production: `one2onelove-scratch-game` — custom domain play.one2onelove.com.
  Bindings: AI, ASSETS, APPDATA (KV), HYPERDRIVE, ADMIN_KEY_HASH and PG*
  plain-text vars (values live in the Worker settings, never in this repo).

## Files

- `worker-index.js` — the Worker script (identical in prelaunch and
  production; serves the page via the ASSETS binding and the question API).
- `assets/` — the Workers Assets set. Note the nested `assets/assets/icons/`
  is correct: the asset root itself contains an `assets/icons` folder.
  - `assets/index.html` — INCLUDES the 2026-12-12 fixes (question scroll
    pinning + reveal pointer gating + card-flight z-index), ready to upload.
  - The currently LIVE index.html predates those fixes; the same fixes were
    also prepared as a Worker-side injection (`fixed-index.js` in the
    working notes) because asset upload is blocked (below).

## Deploy blocker — CLEARED 2026-12-27

The account-level session endpoint (`POST /accounts/{id}/workers/assets/upload`)
returns HTTP 401 for the Muse connector credential, but the per-script
endpoint works with the same credential:
`POST /accounts/{id}/workers/scripts/{name}/assets-upload-session` -> JWT,
then bucket uploads to `/workers/assets/upload?base64=true` with that JWT,
then `POST .../workers/scripts/{name}/versions` (multipart, metadata carries
the current settings bindings verbatim + `assets: {jwt}`), then a deployment.
Working deploy script: `~/workspace/scratch-game-fix/deploy_scratch.py
<script_name> <assets_dir> <script_file>`.

Deployed 2026-12-27 (Report a problem tab): preview version cb9d05c7
(deployment 6d165f59), production version aad6d1e5 (deployment f96f64db),
both verified live as a guest.

IMPORTANT serving fact: the game page is served DIRECTLY from Workers
Assets (the asset bytes are what guests get; the Worker's HTMLRewriter
does not run on `/`). Any page-level change — including the
`<script src="/report-problem.js"></script>` tag, which is baked into
`assets/index.html` just before `</body>` — must be made in the asset
file itself. The Worker script serves `/report-problem.js` (the tab
code) and `/sw.js`; both verified live.
