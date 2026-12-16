// @ts-nocheck
// "Suggest a question" — in-game question suggestions (owner order 2026-12-16).
//
// World What Say You carries a small "Suggest a question" tab INSIDE the
// game itself. Suggestions are EMAILED to the O2OL tech support address
// Muse monitors (technicalsupport@erantpropertyservices.com) clearly
// labeled as World What Say You question suggestions, so they are reviewed
// first — a suggestion NEVER goes live in the game automatically. A copy is
// stored in public.question_suggestions (rate limiting + audit) and filed
// into public.suggestions so it also appears in the admin Support &
// Reports queue as a backup view. Same delivery pattern as
// worker/report-problem.ts.
import { Client } from 'pg';

const SUGGEST_TO = 'technicalsupport@erantpropertyservices.com';
const SUGGEST_FROM = 'One2OneLove Game Suggestions <reports@one2onelove.com>';

const GAMES = {
  'world-what-say-you': 'World What Say You',
};

const ALLOWED_ORIGINS = new Set([
  'https://one2onelove.com',
  'https://www.one2onelove.com',
  'https://games.one2onelove.com',
  'https://play.one2onelove.com',
]);

const MAX_PER_HOUR = 5;

function corsHeaders(request) {
  const origin = request.headers.get('origin') || '';
  if (!ALLOWED_ORIGINS.has(origin)) return {};
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'content-type',
    'vary': 'Origin',
  };
}

function json(request, data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...corsHeaders(request),
    },
  });
}

function fail(request, message, status = 400, code = 'bad_request') {
  return json(request, { ok: false, error: { code, message } }, status);
}

function clean(value, max) {
  const out = String(value || '').trim();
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

async function ensureTable(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS public.question_suggestions (
    id bigserial PRIMARY KEY,
    game text NOT NULL,
    question text NOT NULL,
    email text,
    visitor_id text,
    emailed boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
  )`);
}

async function sendSuggestionEmail(env, { gameLabel, question, email, pageUrl }) {
  const key = env.RESEND_API_KEY;
  if (!key) return { sent: false, reason: 'email_not_configured' };
  const lines = [
    `${gameLabel} question suggestion — submitted for review. NOT live in the game.`,
    '',
    `Suggested question: ${question}`,
    email ? `From (player-supplied): ${email}` : 'From: (no email supplied)',
    pageUrl ? `Page: ${pageUrl}` : null,
  ].filter(line => line !== null);
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'authorization': `Bearer ${key}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      from: SUGGEST_FROM,
      to: [SUGGEST_TO],
      ...(email ? { reply_to: email } : {}),
      subject: `[Suggest a question] ${gameLabel}`,
      text: lines.join('\n'),
    }),
  });
  if (!res.ok) return { sent: false, reason: `resend_http_${res.status}` };
  return { sent: true };
}

export async function handleSuggestQuestionRequest(request, env, url) {
  if (url.pathname !== '/api/suggest-question') return null;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(request) });
  }
  if (request.method !== 'POST') return fail(request, 'Method not allowed.', 405, 'method_not_allowed');

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') return fail(request, 'Invalid request body.');

    const game = clean(body.game, 60).toLowerCase();
    const gameLabel = GAMES[game];
    if (!gameLabel) return fail(request, 'Unknown game.');

    const question = clean(body.question, 500);
    if (question.length < 10) return fail(request, 'Please write your question (at least 10 characters).');

    const email = clean(body.email, 320).toLowerCase() || null;
    if (email && !/^\S+@\S+\.\S+$/.test(email)) return fail(request, 'Enter a valid email address.');

    const visitorId = clean(body.visitorId, 100);
    if (!/^[A-Za-z0-9-]{16,100}$/.test(visitorId)) {
      return fail(request, 'A valid visitor identifier is required.', 400, 'invalid_visitor');
    }
    const pageUrl = clean(body.pageUrl, 500) || null;

    const stored = await withDb(env, async db => {
      await ensureTable(db);
      const recent = await db.query(
        `SELECT count(*)::int AS n FROM public.question_suggestions
          WHERE visitor_id=$1 AND created_at > now() - interval '1 hour'`,
        [visitorId],
      );
      if (Number(recent.rows[0]?.n || 0) >= MAX_PER_HOUR) {
        return { rateLimited: true };
      }
      const inserted = await db.query(
        `INSERT INTO public.question_suggestions(game, question, email, visitor_id)
         VALUES($1,$2,$3,$4) RETURNING id`,
        [game, question, email, visitorId],
      );
      return { id: Number(inserted.rows[0].id) };
    });
    if (stored.rateLimited) {
      return fail(request, 'You have sent several suggestions in the last hour — please give it a little time and try again.', 429, 'rate_limited');
    }

    const emailResult = await sendSuggestionEmail(env, { gameLabel, question, email, pageUrl });

    await withDb(env, async db => {
      if (emailResult.sent) {
        await db.query(`UPDATE public.question_suggestions SET emailed=true WHERE id=$1`, [stored.id]);
      }
      // Backup view: the admin Support & Reports queue reads public.suggestions.
      const queueReady = await db.query(`SELECT to_regclass('public.suggestions') IS NOT NULL AS ready`);
      if (queueReady.rows[0]?.ready) {
        await db.query(
          `INSERT INTO public.suggestions(name, email, suggestion_type, suggestion)
           VALUES($1,$2,'game_question',$3)`,
          [null, email, `[Suggest a question — ${gameLabel}] ${question}`],
        );
      }
    }).catch(err => console.error('Suggest-a-question bookkeeping failed', err));

    if (!emailResult.sent) {
      console.error('Suggest-a-question email not sent', emailResult.reason, 'suggestion id', stored.id);
      return fail(request, 'Your suggestion could not be emailed to our team. Please try again in a moment.', 502, emailResult.reason);
    }

    return json(request, { ok: true, emailed: true, id: stored.id }, 201);
  } catch (err) {
    console.error('One2OneLove suggest-a-question API error', err);
    return fail(request, err?.message || 'Unable to send your suggestion.', 400, 'suggest_error');
  }
}
