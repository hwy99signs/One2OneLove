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

## Deploy blocker (2026-12-12)

Deploying ANY new version of an assets-backed Worker requires the
Workers Assets upload endpoint (`POST /accounts/{id}/workers/assets/upload`).
The Muse Cloudflare connector credential gets HTTP 401 on that endpoint
only (script/version/deployment calls work). The Dec 8, 2026 deploys were
made with the owner's own API token. Unblock: an account API token with
Workers Assets edit permission, supplied through the secure API-access flow.
Deploy order once unblocked: launch-preview first, verify as a guest,
then production (fixes promote under the standing fix rule).
