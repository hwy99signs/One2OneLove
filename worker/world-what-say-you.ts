// @ts-nocheck
// World What Say You — the world voting game (owner order 2026-12-16).
//
// One question at a time, a YES or NO vote, then the world results.
// Built on the proven What Should They Do? pattern (worker/what-should-they-do.ts):
// votes are REAL — server-side counted in Neon (public.wwsy_votes), one vote
// per visitor per question (UNIQUE(question_id, voter_key) + ON CONFLICT DO
// NOTHING), totals served back from the database so a returning visitor sees
// live results with their own vote restored. Tables + the starter question
// bank are seeded by neon-migrations/2026-12-16-world-what-say-you.sql
// (applied to the prelaunch database first, production at promotion).
import { Client } from 'pg';

const HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};
const COUNTRY_MIN_VOTES = 5;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}

function fail(message, status = 400, code = 'bad_request') {
  return json({ ok: false, error: { code, message } }, status);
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

async function session(request, env) {
  const cookie = request.headers.get('cookie');
  if (!cookie) return null;
  const res = await fetch(env.NEON_AUTH_BASE_URL.replace(/\/$/, '') + '/get-session', {
    headers: { cookie, accept: 'application/json' },
  });
  if (!res.ok) return null;
  const payload = await res.json().catch(() => null);
  const user = payload?.user ?? payload?.data?.user ?? null;
  const active = payload?.session ?? payload?.data?.session ?? null;
  return user?.id && active ? { user, session: active } : null;
}

async function readJson(request) {
  if (!(request.headers.get('content-type') || '').includes('application/json')) {
    throw new Error('Expected application/json body.');
  }
  return request.json();
}

function requestCountry(request) {
  const fromCf = String(request?.cf?.country || request.headers.get('cf-ipcountry') || '').toUpperCase();
  return /^[A-Z]{2}$/.test(fromCf) ? fromCf : 'ZZ';
}

function percentage(votes, total) {
  if (!total) return 0;
  return Math.round((Number(votes) / Number(total)) * 100);
}

function tally(rows) {
  let yes = 0;
  let no = 0;
  for (const row of rows) {
    if (row.choice === 'yes') yes = Number(row.votes || 0);
    if (row.choice === 'no') no = Number(row.votes || 0);
  }
  const totalVotes = yes + no;
  return {
    totalVotes,
    yes: { votes: yes, percentage: percentage(yes, totalVotes) },
    no: { votes: no, percentage: percentage(no, totalVotes) },
  };
}

async function buildResults(db, questionId) {
  const globalResult = await db.query(
    `SELECT choice, COUNT(*)::int AS votes
       FROM public.wwsy_votes
      WHERE question_id=$1
      GROUP BY choice`,
    [questionId],
  );
  const global = tally(globalResult.rows);

  const countryResult = await db.query(
    `SELECT country_code, choice, COUNT(*)::int AS votes
       FROM public.wwsy_votes
      WHERE question_id=$1 AND country_code <> 'ZZ'
      GROUP BY country_code, choice`,
    [questionId],
  );
  const byCountry = new Map();
  for (const row of countryResult.rows) {
    const code = String(row.country_code).trim();
    if (!byCountry.has(code)) byCountry.set(code, []);
    byCountry.get(code).push(row);
  }
  const countries = Array.from(byCountry.entries())
    .map(([countryCode, rows]) => ({ countryCode, ...tally(rows) }))
    .filter(country => country.totalVotes >= COUNTRY_MIN_VOTES)
    .sort((a, b) => b.totalVotes - a.totalVotes || a.countryCode.localeCompare(b.countryCode));

  return {
    totalVotes: global.totalVotes,
    yes: global.yes,
    no: global.no,
    countries,
    countryMinimumVotes: COUNTRY_MIN_VOTES,
  };
}

export async function handleWorldWhatSayYouRequest(request, env, url) {
  if (!url.pathname.startsWith('/api/world-what-say-you')) return null;

  try {
    if (url.pathname === '/api/world-what-say-you/questions' && request.method === 'GET') {
      const requested = url.searchParams.get('lang') || 'en';
      const lang = ['es','fr','it','de'].includes(requested) ? requested : 'en';
      const localizedQuestion = lang === 'en' ? 'q.question' : `COALESCE(NULLIF(BTRIM(q.question_${lang}), ''), q.question)`;
      const limit = Math.max(1, Math.min(Number(url.searchParams.get('limit') || 50), 200));
      return await withDb(env, async db => {
        const result = await db.query(
          `SELECT q.id, q.slug, ${localizedQuestion} AS question, q.category, q.sort_order
             FROM public.wwsy_questions q
            WHERE q.status='active'
            ORDER BY q.sort_order, q.id
            LIMIT $1`,
          [limit],
        );
        return json({
          ok: true,
          questions: result.rows.map(row => ({
            id: Number(row.id),
            slug: row.slug,
            question: row.question,
            category: row.category,
          })),
        });
      });
    }

    const resultMatch = url.pathname.match(/^\/api\/world-what-say-you\/results\/(\d+)$/);
    if (resultMatch && request.method === 'GET') {
      const questionId = Number(resultMatch[1]);
      return await withDb(env, async db => {
        const exists = await db.query(
          `SELECT 1 FROM public.wwsy_questions WHERE id=$1 AND status='active' LIMIT 1`,
          [questionId],
        );
        if (!exists.rowCount) return fail('Question not found.', 404, 'not_found');
        return json({ ok: true, results: await buildResults(db, questionId) });
      });
    }

    if (url.pathname === '/api/world-what-say-you/votes' && request.method === 'POST') {
      const input = await readJson(request);
      const questionId = Number(input?.questionId);
      const choice = String(input?.choice || '').toLowerCase();
      if (!Number.isInteger(questionId) || (choice !== 'yes' && choice !== 'no')) {
        return fail('A valid question and a yes or no choice are required.');
      }

      const auth = await session(request, env);
      const visitorId = String(input?.visitorId || '');
      if (!auth && !/^[A-Za-z0-9-]{16,100}$/.test(visitorId)) {
        return fail('A valid visitor identifier is required.', 400, 'invalid_visitor');
      }

      const voterKey = auth?.user?.id ? `user:${auth.user.id}` : `guest:${visitorId}`;
      const userId = auth?.user?.id || null;
      const countryCode = requestCountry(request);

      return await withDb(env, async db => {
        const question = await db.query(
          `SELECT id FROM public.wwsy_questions WHERE id=$1 AND status='active' LIMIT 1`,
          [questionId],
        );
        if (!question.rowCount) return fail('That question is not available.', 404, 'question_not_found');

        const inserted = await db.query(
          `INSERT INTO public.wwsy_votes(question_id, choice, user_id, voter_key, country_code)
           VALUES($1,$2,$3,$4,$5)
           ON CONFLICT(question_id, voter_key) DO NOTHING
           RETURNING choice`,
          [questionId, choice, userId, voterKey, countryCode],
        );

        let selectedChoice = choice;
        let alreadyVoted = false;
        if (!inserted.rowCount) {
          alreadyVoted = true;
          const existing = await db.query(
            `SELECT choice FROM public.wwsy_votes WHERE question_id=$1 AND voter_key=$2 LIMIT 1`,
            [questionId, voterKey],
          );
          selectedChoice = existing.rows[0]?.choice || choice;
        }

        return json({
          ok: true,
          selectedChoice,
          alreadyVoted,
          countryCode,
          results: await buildResults(db, questionId),
        }, inserted.rowCount ? 201 : 200);
      });
    }

    return fail('World What Say You route not found.', 404, 'not_found');
  } catch (err) {
    console.error('One2OneLove World What Say You API error', err);
    return fail(err?.message || 'Unable to process game request.', 400, 'wwsy_error');
  }
}
