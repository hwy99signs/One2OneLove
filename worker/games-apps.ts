// @ts-nocheck
// One2OneLove game-app download tracking (owner request, 2026-12-15).
// Anonymous counters only: game x event x source. No personal data, no
// device fingerprinting, no IPs stored. Statistics are numbers only;
// endpoint failures are recorded separately in games_app_faults and
// surface through the admin faults readout, never inside the statistics.
import { Client } from 'pg';

export const GAME_APP_SLUGS = ['i-thought-so', 'pests', 'pool-ping-pong', 'scrabluko', 'scratch'];
const GAME_EVENTS = new Set(['view', 'install_prompt_accepted', 'installed', 'first_open']);
const GAME_SOURCES = new Set(['facebook', 'instagram', 'threads', 'pinterest', 'tiktok', 'site']);

async function withDb(env, fn) {
  const db = new Client({ connectionString: env.HYPERDRIVE.connectionString });
  await db.connect();
  try { return await fn(db); } finally { await db.end(); }
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  });
}

export async function ensureGameAppTables(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS games_app_download_counters (
    game text NOT NULL,
    event text NOT NULL,
    src text NOT NULL,
    count bigint NOT NULL DEFAULT 0,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (game, event, src)
  )`);
  await db.query(`CREATE TABLE IF NOT EXISTS games_app_faults (
    id bigserial PRIMARY KEY,
    kind text NOT NULL,
    detail text,
    created_at timestamptz NOT NULL DEFAULT now()
  )`);
}

async function recordFault(env, kind, detail) {
  try {
    await withDb(env, async (db) => {
      await ensureGameAppTables(db);
      await db.query('INSERT INTO games_app_faults (kind, detail) VALUES ($1, $2)', [kind, String(detail || '').slice(0, 300)]);
    });
  } catch { /* fault recording is best-effort; never mask the original error */ }
}

// POST /api/games-apps/event  {game, event, src} — public anonymous beacon.
export async function handleGameAppEvent(request, env) {
  if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);
  let body = null;
  try { body = await request.json(); } catch { body = null; }
  const game = String(body?.game || '').trim();
  const event = String(body?.event || '').trim();
  const srcRaw = String(body?.src || 'site').trim().toLowerCase();
  const src = GAME_SOURCES.has(srcRaw) ? srcRaw : 'site';
  if (!GAME_APP_SLUGS.includes(game) || !GAME_EVENTS.has(event)) {
    return json({ ok: false, error: 'invalid_event' }, 400);
  }
  try {
    await withDb(env, async (db) => {
      await ensureGameAppTables(db);
      await db.query(
        `INSERT INTO games_app_download_counters (game, event, src, count, updated_at)
         VALUES ($1, $2, $3, 1, now())
         ON CONFLICT (game, event, src)
         DO UPDATE SET count = games_app_download_counters.count + 1, updated_at = now()`,
        [game, event, src]
      );
    });
    return json({ ok: true });
  } catch (err) {
    await recordFault(env, 'event_endpoint_error', err?.message || err);
    return json({ ok: false, error: 'counter_unavailable' }, 500);
  }
}

async function readCounters(env) {
  return withDb(env, async (db) => {
    await ensureGameAppTables(db);
    const { rows } = await db.query('SELECT game, event, src, count FROM games_app_download_counters ORDER BY game, event, src');
    return rows;
  });
}

export function summarizeCounters(rows) {
  const games = {};
  for (const slug of GAME_APP_SLUGS) games[slug] = { views: 0, installs: 0, installPromptsAccepted: 0, firstOpens: 0, bySource: {} };
  const totals = { views: 0, installs: 0, installPromptsAccepted: 0, firstOpens: 0 };
  for (const row of rows || []) {
    const g = games[row.game]; if (!g) continue;
    const n = Number(row.count || 0);
    if (!g.bySource[row.src]) g.bySource[row.src] = { views: 0, installs: 0, firstOpens: 0 };
    if (row.event === 'view') { g.views += n; totals.views += n; g.bySource[row.src].views += n; }
    if (row.event === 'installed') { g.installs += n; totals.installs += n; g.bySource[row.src].installs += n; }
    if (row.event === 'install_prompt_accepted') { g.installPromptsAccepted += n; totals.installPromptsAccepted += n; }
    if (row.event === 'first_open') { g.firstOpens += n; totals.firstOpens += n; g.bySource[row.src].firstOpens += n; }
  }
  return { games, totals };
}

// GET (admin-gated in the router) — per-game / per-event / per-source totals.
export async function handleGameAppStats(request, env) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return json({ ok: false, error: 'method_not_allowed' }, 405);
  try {
    const rows = await readCounters(env);
    return json({ ok: true, ...summarizeCounters(rows) });
  } catch (err) {
    await recordFault(env, 'stats_endpoint_error', err?.message || err);
    return json({ ok: false, error: 'stats_unavailable' }, 500);
  }
}

// GET (admin-gated in the router) — download-path faults, kept OUT of the statistics.
export async function handleGameAppFaults(request, env) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return json({ ok: false, error: 'method_not_allowed' }, 405);
  try {
    const faults = await withDb(env, async (db) => {
      await ensureGameAppTables(db);
      const { rows } = await db.query('SELECT id, kind, detail, created_at FROM games_app_faults ORDER BY id DESC LIMIT 50');
      return rows;
    });
    return json({ ok: true, faults });
  } catch (err) {
    return json({ ok: false, error: 'faults_unavailable' }, 500);
  }
}

// Used by the EPSCIE telemetry sender: headline totals only (numbers, no rows).
export async function readGameAppTotals(env) {
  const rows = await readCounters(env);
  const { games, totals } = summarizeCounters(rows);
  const perGameInstalls = {};
  for (const slug of GAME_APP_SLUGS) perGameInstalls[slug] = games[slug].installs;
  return { totalInstalls: totals.installs, totalFirstOpens: totals.firstOpens, totalViews: totals.views, perGameInstalls };
}
