// @ts-nocheck
// Bonus Date Ideas (owner design, 2026-12-28).
//
// A bonus date idea is NOT one of the 52 weekly library dates — those
// stay exactly the 52 in src/components/dateideas/dateIdeasLibrary.
// Bonus ideas live in their own table, public.date_idea_bonus_ideas,
// and follow the owner's publishing flow:
//
//   draft  ->  emailed  ->  published
//
// A bonus idea goes out to confirmed email-list subscribers FIRST (as
// part of a weekly date-idea email run — see worker/email-list-weekly.ts,
// which flips draft -> emailed when the run completes), and only after
// that may it be published to the Date Ideas page, where it appears in
// its own "Bonus Date Ideas" section. The public endpoint below serves
// status='published' rows ONLY: a draft or emailed-but-unpublished
// bonus can never leak onto the page.
//
// Admin actions (create, list-all, publish) are token-gated with the
// same EMAIL_LIST_WEEKLY_TOKEN as the weekly run trigger; the endpoints
// are inert when that var is unset.
import { Client } from 'pg';
import { campaignPublicationAllowed } from './campaign-release-guards.js';

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

function fail(message, status = 400, code = 'bad_request') {
  return json({ ok: false, error: { code, message } }, status);
}

function clean(value, max) {
  const out = String(value ?? '').trim();
  return out.length > max ? out.slice(0, max) : out;
}

async function withDb(env, fn) {
  const db = new Client({ connectionString: env.HYPERDRIVE.connectionString });
  await db.connect();
  try {
    return await fn(db);
  } finally {
    await db.end();
  }
}

const TOLERATED_DDL_CODES = new Set(['42501', '42701', '42P07']);
async function ensureDdl(db, sql) {
  try {
    await db.query(sql);
  } catch (err) {
    if (!TOLERATED_DDL_CODES.has(err?.code)) throw err;
  }
}

let schemaEnsured = false;
export async function ensureBonusSchema(db) {
  if (schemaEnsured) return;
  await ensureDdl(db, `CREATE TABLE IF NOT EXISTS public.date_idea_bonus_ideas (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    title text NOT NULL,
    description text NOT NULL,
    duration text,
    status text NOT NULL DEFAULT 'draft'
      CHECK (status IN ('draft', 'emailed', 'published')),
    emailed_week integer,
    emailed_run_id uuid,
    emailed_at timestamptz,
    published_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`);
  await ensureDdl(db, `CREATE INDEX IF NOT EXISTS date_idea_bonus_ideas_status_idx
    ON public.date_idea_bonus_ideas (status, published_at DESC)`);
  schemaEnsured = true;
}

// Called by the weekly send when a run that carried this bonus idea
// completes: draft -> emailed, stamped with the week and run.
export async function markBonusIdeaEmailed(db, bonusId, week, runId) {
  await ensureBonusSchema(db);
  const res = await db.query(
    `UPDATE public.date_idea_bonus_ideas
        SET status='emailed', emailed_week=$2, emailed_run_id=$3,
            emailed_at=now(), updated_at=now()
      WHERE id=$1 AND status='draft'
      RETURNING *`,
    [bonusId, week, runId],
  );
  return res.rows[0] || null;
}

export async function getBonusIdea(db, bonusId) {
  await ensureBonusSchema(db);
  const res = await db.query(`SELECT * FROM public.date_idea_bonus_ideas WHERE id=$1`, [bonusId]);
  return res.rows[0] || null;
}

function publicShape(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    duration: row.duration,
    published_at: row.published_at,
  };
}

function tokenOk(request, env) {
  const expected = env.EMAIL_LIST_WEEKLY_TOKEN;
  if (!expected) return false;
  return request.headers.get('x-email-list-weekly-token') === expected;
}

async function handlePublicList(env) {
  const ideas = await withDb(env, async db => {
    await ensureBonusSchema(db);
    const res = await db.query(
      `SELECT * FROM public.date_idea_bonus_ideas
        WHERE status='published' ORDER BY published_at DESC`,
    );
    return res.rows.map(publicShape);
  });
  return json({ ok: true, ideas });
}

async function handleAdminList(request, env) {
  if (!tokenOk(request, env)) return fail('Not found.', 404, 'not_found');
  const ideas = await withDb(env, async db => {
    await ensureBonusSchema(db);
    const res = await db.query(`SELECT * FROM public.date_idea_bonus_ideas ORDER BY created_at ASC`);
    return res.rows;
  });
  return json({ ok: true, ideas });
}

async function handleCreate(request, env) {
  if (!tokenOk(request, env)) return fail('Not found.', 404, 'not_found');
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return fail('Invalid request body.');
  const title = clean(body.title, 200);
  const description = clean(body.description, 4000);
  const duration = clean(body.duration, 80) || null;
  if (!title) return fail('A bonus date idea needs a title.', 400, 'title_required');
  if (!description) return fail('A bonus date idea needs a description.', 400, 'description_required');
  const row = await withDb(env, async db => {
    await ensureBonusSchema(db);
    const res = await db.query(
      `INSERT INTO public.date_idea_bonus_ideas (title, description, duration)
       VALUES ($1,$2,$3) RETURNING *`,
      [title, description, duration],
    );
    return res.rows[0];
  });
  return json({ ok: true, idea: row }, 201);
}

async function handlePublish(request, env) {
  if (!tokenOk(request, env)) return fail('Not found.', 404, 'not_found');
  if (!campaignPublicationAllowed(env)) return fail('Campaign publication is locked.', 503, 'publication_locked');
  const body = await request.json().catch(() => null);
  const id = clean(body?.id, 64);
  if (!/^[0-9a-fA-F-]{36}$/.test(id)) return fail('A valid bonus idea id is required.', 400, 'invalid_id');
  const outcome = await withDb(env, async db => {
    await ensureBonusSchema(db);
    const found = await db.query(`SELECT * FROM public.date_idea_bonus_ideas WHERE id=$1`, [id]);
    const row = found.rows[0];
    if (!row) return { status: 404, payload: { ok: false, error: { code: 'not_found', message: 'No bonus date idea with that id.' } } };
    if (row.status === 'published') return { status: 200, payload: { ok: true, alreadyPublished: true, idea: row } };
    if (row.status !== 'emailed') {
      // The owner's flow: subscribers first. A draft cannot jump the queue.
      return { status: 409, payload: { ok: false, error: { code: 'not_emailed_yet', message: 'This bonus idea has not been emailed to subscribers yet. It must go out in a weekly email before it can be published to the page.' } } };
    }
    const proof = await db.query(`SELECT 1 FROM public.email_list_weekly_runs r WHERE r.id=$1 AND r.mode='sent' AND r.title_mismatch=false AND r.completed_at IS NOT NULL AND r.recipients_total>0 AND r.sent_count=r.recipients_total AND r.stubbed_count=0 AND r.failed_count=0 AND (SELECT count(*) FROM public.email_list_weekly_sends s WHERE s.run_id=r.id AND s.state='sent' AND s.resend_id IS NOT NULL)=r.recipients_total`, [row.emailed_run_id]);
    if (!proof.rows.length) return {status:409,payload:{ok:false,error:{code:'delivery_not_verified',message:'Verified subscriber delivery is required before publication.'}}};
    const updated = await db.query(
      `UPDATE public.date_idea_bonus_ideas
          SET status='published', published_at=now(), updated_at=now()
        WHERE id=$1 RETURNING *`,
      [id],
    );
    return { status: 200, payload: { ok: true, idea: updated.rows[0] } };
  });
  return json(outcome.payload, outcome.status);
}

export async function handleDateIdeaBonusRequest(request, env, url) {
  try {
    if (url.pathname === '/api/date-idea-bonus' && request.method === 'GET') {
      return await handlePublicList(env);
    }
    if (url.pathname === '/api/date-idea-bonus' && request.method === 'POST') {
      return await handleCreate(request, env);
    }
    if (url.pathname === '/api/date-idea-bonus/admin' && request.method === 'GET') {
      return await handleAdminList(request, env);
    }
    if (url.pathname === '/api/date-idea-bonus/publish' && request.method === 'POST') {
      return await handlePublish(request, env);
    }
    return null;
  } catch (err) {
    console.error('One2OneLove bonus date idea API error', err);
    return fail('Something went wrong with Bonus Date Ideas. Please try again in a moment.', 500, 'bonus_error');
  }
}
