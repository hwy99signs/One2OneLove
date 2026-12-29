// @ts-nocheck
// Weekly date-idea email — the sending half of the 52 Dates in 52 Weeks
// email list (owner approved the mailing system 2026-12-28: sign up ->
// confirm -> automatically receive the next date idea by email every
// week of the challenge). The signup half lives in worker/email-list.ts.
//
// Audience: ONLY subscribers with status 'confirmed' in
// public.email_list_subscribers. Pending and unsubscribed addresses are
// never selected. Unsubscribing flips status (record kept, never
// deleted) through the same /api/email-list/unsubscribe link the signup
// build issues — every weekly email carries that subscriber's own link.
//
// Copy: worker/weekly-date-email-content.ts, generated verbatim from the
// approved drafts (o2ol-52-dates-2027-weekly-emails-v1.md). The draft's
// closing unsubscribe sentence has no URL placeholder, so the live
// unsubscribe URL is appended on its own line after the verbatim body —
// the draft wording itself is never altered. Where a draft's date
// differs from the seasonal map's assignment for that week, the run
// record carries title_mismatch=true (metadata; copy still sent as
// written, per owner instruction to flag, not silently change).
//
// Sending follows the site's Resend pattern (worker/email-list.ts /
// worker/report-problem.ts): POST https://api.resend.com/emails with
// env.RESEND_API_KEY, from LIST_FROM. While
// O2OL_PRELAUNCH_NO_OUTBOUND is 'true' (always, in prelaunch) nothing is
// sent: each recipient is recorded with state
// 'stubbed_prelaunch_no_outbound' and the run records exactly what
// WOULD have gone out (week, subject, recipient count).
//
// Idempotency: public.email_list_weekly_runs has UNIQUE(week) and
// public.email_list_weekly_sends has UNIQUE(week, subscriber_id). A
// completed run is returned as-is on re-run; a send row is claimed with
// INSERT ... ON CONFLICT DO NOTHING before any send attempt, so the
// same subscriber can never be emailed the same week twice.
//
// Triggers:
// - Cron: cloudflare/wrangler.unified-prelaunch.jsonc fires daily; the
//   scheduled handler calls maybeRunWeeklyDateEmailForToday(), which
//   acts only when today (America/Chicago) is a campaign Monday with no
//   completed run yet. (Cloudflare fires cron triggers on deployed
//   versions; the prelaunch preview-alias version is exercised through
//   the manual trigger below, which calls the identical run function.)
// - Manual: POST /api/email-list/weekly-run (token-gated by
//   env.EMAIL_LIST_WEEKLY_TOKEN; endpoint is inert when the token var is
//   unset). Body/query may name ?week=N; default is the current
//   campaign week. GET /api/email-list/weekly-runs (same token) lists
//   run records as JSON, or as a simple page with ?view=page.
import { Client } from 'pg';
import { LIST_FROM } from './email-list';
import { WEEKLY_DATE_EMAILS } from './weekly-date-email-content';
import { getBonusIdea, markBonusIdeaEmailed } from './date-idea-bonus';
import { campaignOutboundAllowed, canAdvanceEmailedBonus } from './campaign-release-guards.js';

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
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
export async function ensureWeeklySchema(db) {
  if (schemaEnsured) return;
  await ensureDdl(db, `CREATE TABLE IF NOT EXISTS public.email_list_weekly_runs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    week integer NOT NULL UNIQUE,
    send_monday date NOT NULL,
    subject text NOT NULL,
    date_title text NOT NULL,
    map_date_title text,
    title_mismatch boolean NOT NULL DEFAULT false,
    trigger_source text NOT NULL DEFAULT 'cron',
    mode text NOT NULL DEFAULT 'sent',
    recipients_total integer NOT NULL DEFAULT 0,
    sent_count integer NOT NULL DEFAULT 0,
    stubbed_count integer NOT NULL DEFAULT 0,
    failed_count integer NOT NULL DEFAULT 0,
    started_at timestamptz NOT NULL DEFAULT now(),
    completed_at timestamptz,
    bonus_idea_id uuid
  )`);
  await ensureDdl(db, `ALTER TABLE public.email_list_weekly_runs ADD COLUMN IF NOT EXISTS bonus_idea_id uuid`);
  await ensureDdl(db, `CREATE TABLE IF NOT EXISTS public.email_list_weekly_sends (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id uuid,
    week integer NOT NULL,
    subscriber_id uuid NOT NULL,
    email text NOT NULL,
    state text NOT NULL,
    resend_id text,
    unsubscribe_url text,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (week, subscriber_id)
  )`);
  schemaEnsured = true;
}

export function weeklyContentFor(week) {
  return WEEKLY_DATE_EMAILS.find(w => w.week === week) || null;
}

// Calendar date (YYYY-MM-DD) in America/Chicago for an instant — the
// campaign lives on Chicago time, and this stays correct across DST.
export function chicagoDateString(instant = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Chicago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
}

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// The campaign week a Chicago date falls in: the week whose Monday is
// <= date < the next Monday. Null outside the campaign (before Week 1's
// Monday or after Week 52's week ends).
export function campaignWeekForDate(dateStr) {
  for (const w of WEEKLY_DATE_EMAILS) {
    if (dateStr >= w.monday && dateStr < addDays(w.monday, 7)) return w.week;
  }
  return null;
}

export function campaignWeekForInstant(instant = new Date()) {
  return campaignWeekForDate(chicagoDateString(instant));
}

// The weekly draft body is used verbatim. A bonus date idea riding
// along in the same run is appended AFTER the verbatim body as its own
// clearly labeled block (subscribers see it before it reaches the page);
// the only other addition is the live unsubscribe URL line.
function weeklyEmailBodies(content, unsubscribeUrl, bonus = null) {
  const bonusText = bonus
    ? `\n\n— BONUS DATE IDEA · subscribers first! —\n${bonus.title}\n${bonus.description}${bonus.duration ? `\nPlan on: ${bonus.duration}` : ''}\n\nThis bonus idea went to email subscribers first. It will appear on the Date Ideas page under Bonus Date Ideas soon.`
    : '';
  const text = `${content.body}${bonusText}\n\nUnsubscribe: ${unsubscribeUrl}`;
  const paragraphs = content.body
    .split(/\n{2,}/)
    .map(p => `<p style="font-size:16px;line-height:1.55;margin:0 0 14px;">${escapeHtml(p).replaceAll('\n', '<br>')}</p>`)
    .join('\n    ');
  const bonusHtml = bonus
    ? `
    <div style="margin:22px 0 6px;background:#fffbeb;border:1px solid #f59e0b;border-radius:12px;padding:18px;">
      <p style="font-size:12px;font-weight:bold;letter-spacing:1px;color:#b45309;margin:0 0 8px;">BONUS DATE IDEA · SUBSCRIBERS FIRST!</p>
      <p style="font-size:18px;font-weight:bold;margin:0 0 8px;">${escapeHtml(bonus.title)}</p>
      <p style="font-size:16px;line-height:1.55;margin:0 0 8px;">${escapeHtml(bonus.description)}</p>
      ${bonus.duration ? `<p style="font-size:14px;color:#6b7280;margin:0;">Plan on: ${escapeHtml(bonus.duration)}</p>` : ''}
      <p style="font-size:13px;color:#6b7280;margin:10px 0 0;">This bonus idea went to email subscribers first. It will appear on the Date Ideas page under Bonus Date Ideas soon.</p>
    </div>`
    : '';
  const html = `<!doctype html>
<html><body style="margin:0;padding:24px;background:#fdf2f8;font-family:Arial,Helvetica,sans-serif;color:#1f2430;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px;border:1px solid #f5d0e6;">
    ${paragraphs}${bonusHtml}
    <p style="font-size:13px;line-height:1.5;color:#6b7280;margin:24px 0 0;"><a href="${unsubscribeUrl}" style="color:#9333ea;">Unsubscribe</a> — one click, and we will not email you again.</p>
    <p style="font-size:13px;color:#6b7280;margin:8px 0 0;">— One2OneLove · Love. Grow. Evolve. Together.</p>
  </div>
</body></html>`;
  return { text, html };
}

async function sendWeeklyEmail(env, { email, content, unsubscribeUrl, bonus = null }) {
  if (env.O2OL_PRELAUNCH_NO_OUTBOUND === 'true') {
    return { sent: false, state: 'stubbed_prelaunch_no_outbound' };
  }
  if (!campaignOutboundAllowed(env)) return { sent: false, state: 'stubbed_release_locked' };
  const key = env.RESEND_API_KEY;
  if (!key) return { sent: false, state: 'stubbed_no_key' };

  const { text, html } = weeklyEmailBodies(content, unsubscribeUrl, bonus);
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'authorization': `Bearer ${key}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      from: LIST_FROM,
      to: [email],
      subject: content.subject,
      text,
      html,
      headers: {
        'List-Unsubscribe': `<${unsubscribeUrl}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
    }),
  });
  if (!res.ok) return { sent: false, state: `failed_resend_http_${res.status}` };
  const payload = await res.json().catch(() => null);
  if (typeof payload?.id !== 'string' || !payload.id.trim()) return { sent: false, state: 'failed_provider_receipt_missing' };
  return { sent: true, state: 'sent', resendId: payload.id };
}

// Runs one campaign week's send. Safe to call repeatedly: a completed
// run for the week is returned unchanged and nobody is emailed twice.
// bonusIdeaId (optional): a draft Bonus Date Idea (worker/date-idea-
// bonus.ts) rides along in this run's email and is flipped to
// 'emailed' when the run completes — subscribers first, page later.
export async function runWeeklyDateEmail(env, { week, triggerSource = 'cron', origin, bonusIdeaId = null }) {
  const content = weeklyContentFor(week);
  if (!content) return { ok: false, skipped: 'unknown_week', week };
  const dryRun = env.O2OL_DEPLOYMENT_ENV === 'prelaunch' && env.O2OL_PRELAUNCH_NO_OUTBOUND === 'true';
  if (!dryRun && (!campaignOutboundAllowed(env) || content.titleMismatch !== false)) return { ok: false, skipped: 'campaign_release_or_content_not_approved', week };

  return withDb(env, async db => {
    await ensureWeeklySchema(db);

    let bonus = null;
    if (bonusIdeaId) {
      bonus = await getBonusIdea(db, bonusIdeaId);
      if (!bonus) return { ok: false, skipped: 'bonus_not_found', bonusIdeaId };
      if (bonus.status !== 'draft') return { ok: false, skipped: 'bonus_not_draft', bonusIdeaId, bonusStatus: bonus.status };
    }

    const existing = await db.query(
      `SELECT * FROM public.email_list_weekly_runs WHERE week=$1`,
      [week],
    );
    if (existing.rows[0]?.completed_at) {
      return { ok: true, alreadyRan: true, run: existing.rows[0] };
    }

    const noOutbound = env.O2OL_PRELAUNCH_NO_OUTBOUND === 'true';
    const mode = noOutbound
      ? 'stubbed_prelaunch_no_outbound'
      : env.RESEND_API_KEY
        ? 'sent'
        : 'stubbed_no_key';

    let run = existing.rows[0];
    if (!run) {
      const inserted = await db.query(
        `INSERT INTO public.email_list_weekly_runs
           (week, send_monday, subject, date_title, map_date_title, title_mismatch, trigger_source, mode, bonus_idea_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (week) DO NOTHING
         RETURNING *`,
        [week, content.monday, content.subject, content.dateTitle, content.mapDateTitle, content.titleMismatch, triggerSource, mode, bonusIdeaId],
      );
      run = inserted.rows[0];
      if (!run) {
        const again = await db.query(`SELECT * FROM public.email_list_weekly_runs WHERE week=$1`, [week]);
        run = again.rows[0];
        if (run?.completed_at) return { ok: true, alreadyRan: true, run };
      }
    }

    // Confirmed subscribers ONLY — pending and unsubscribed never send.
    const subscribers = await db.query(
      `SELECT id, email, unsubscribe_token FROM public.email_list_subscribers
        WHERE status='confirmed' ORDER BY created_at ASC`,
    );

    let sent = 0;
    let stubbed = 0;
    let failed = 0;
    for (const sub of subscribers.rows) {
      const unsubscribeUrl = `${origin}/api/email-list/unsubscribe?token=${sub.unsubscribe_token}`;
      // Claim the (week, subscriber) slot first: if the row already
      // exists this subscriber was already handled for this week.
      const claim = await db.query(
        `INSERT INTO public.email_list_weekly_sends (run_id, week, subscriber_id, email, state, unsubscribe_url)
         VALUES ($1,$2,$3,$4,'claimed',$5)
         ON CONFLICT (week, subscriber_id) DO NOTHING
         RETURNING id`,
        [run.id, week, sub.id, sub.email, unsubscribeUrl],
      );
      if (!claim.rows[0]) continue;

      const result = await sendWeeklyEmail(env, { email: sub.email, content, unsubscribeUrl, bonus });
      await db.query(
        `UPDATE public.email_list_weekly_sends SET state=$2, resend_id=$3 WHERE id=$1`,
        [claim.rows[0].id, result.state, result.resendId || null],
      );
      if (result.state === 'sent') sent += 1;
      else if (result.state.startsWith('stubbed')) stubbed += 1;
      else failed += 1;
    }

    const totals = await db.query(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE state='sent')::int AS sent,
              count(*) FILTER (WHERE state='sent' AND resend_id IS NOT NULL)::int AS verified_sent,
              count(*) FILTER (WHERE state LIKE 'stubbed%')::int AS stubbed,
              count(*) FILTER (WHERE state LIKE 'failed%')::int AS failed
         FROM public.email_list_weekly_sends WHERE week=$1`,
      [week],
    );
    const t = totals.rows[0];
    const finished = await db.query(
      `UPDATE public.email_list_weekly_runs
          SET recipients_total=$2, sent_count=$3, stubbed_count=$4, failed_count=$5, completed_at=now()
        WHERE id=$1 RETURNING *`,
      [run.id, t.total, t.sent, t.stubbed, t.failed],
    );
    // A simulation, zero recipients, failed send, or missing receipt is never publication evidence.
    let bonusEmailed = null;
    if (bonus && canAdvanceEmailedBonus(env, run, t)) {
      bonusEmailed = await markBonusIdeaEmailed(db, bonus.id, week, run.id);
    }
    return { ok: true, alreadyRan: false, run: finished.rows[0], bonusEmailed };
  });
}

// Cron entry point: acts only on a campaign Monday (Chicago) whose week
// has no completed run. Safe to fire daily.
export async function maybeRunWeeklyDateEmailForToday(env, origin) {
  const today = chicagoDateString(new Date());
  const due = WEEKLY_DATE_EMAILS.find(w => w.monday === today);
  if (!due) return { ok: true, skipped: 'not_a_campaign_monday', today };
  return runWeeklyDateEmail(env, { week: due.week, triggerSource: 'cron', origin });
}

function tokenOk(request, env) {
  const expected = env.EMAIL_LIST_WEEKLY_TOKEN;
  if (!expected) return false;
  return request.headers.get('x-email-list-weekly-token') === expected;
}

async function handleManualRun(request, env, url) {
  if (!tokenOk(request, env)) return json({ ok: false, error: { code: 'not_found', message: 'Not found.' } }, 404);
  const weekParam = Number(url.searchParams.get('week') || '');
  const week = Number.isInteger(weekParam) && weekParam >= 1 && weekParam <= 52
    ? weekParam
    : campaignWeekForInstant(new Date());
  if (!week) {
    return json({ ok: false, error: { code: 'no_campaign_week', message: 'No campaign week is current; pass ?week=N (1-52).' } }, 400);
  }
  const bonusParam = url.searchParams.get('bonus');
  const bonusIdeaId = bonusParam && /^[0-9a-fA-F-]{36}$/.test(bonusParam) ? bonusParam : null;
  if (bonusParam && !bonusIdeaId) {
    return json({ ok: false, error: { code: 'invalid_bonus_id', message: 'The bonus parameter must be a bonus idea id.' } }, 400);
  }
  const result = await runWeeklyDateEmail(env, { week, triggerSource: 'manual', origin: url.origin, bonusIdeaId });
  return json(result, result.ok ? 200 : 400);
}

function runsPage(runs) {
  const rows = runs.map(r => `
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #f3e8f5;">Week ${r.week}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #f3e8f5;">${escapeHtml(r.send_monday)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #f3e8f5;">${escapeHtml(r.subject)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #f3e8f5;">${r.recipients_total}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #f3e8f5;">${r.sent_count} sent · ${r.stubbed_count} recorded (not sent) · ${r.failed_count} failed</td>
        <td style="padding:8px 10px;border-bottom:1px solid #f3e8f5;">${escapeHtml(r.mode)}</td>
      </tr>`).join('');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Weekly date email runs | One2OneLove</title></head>
<body style="margin:0;padding:16px;background:linear-gradient(135deg,#fdf2f8,#faf5ff,#eff6ff);font-family:Arial,Helvetica,sans-serif;color:#1f2430;">
  <div style="max-width:960px;margin:24px auto;background:#ffffff;border-radius:16px;padding:28px 24px;box-shadow:0 12px 32px rgba(147,51,234,0.15);">
    <h1 style="font-size:24px;margin:0 0 6px;">52 Dates — weekly email runs</h1>
    <p style="font-size:14px;color:#6b7280;margin:0 0 18px;">One2OneLove email list · prelaunch record of every weekly run</p>
    <div style="overflow-x:auto;">
    <table style="border-collapse:collapse;width:100%;font-size:14px;min-width:640px;">
      <thead><tr style="text-align:left;color:#6b7280;">
        <th style="padding:8px 10px;">Week</th><th style="padding:8px 10px;">Monday</th><th style="padding:8px 10px;">Subject</th><th style="padding:8px 10px;">Recipients</th><th style="padding:8px 10px;">Result</th><th style="padding:8px 10px;">Mode</th>
      </tr></thead>
      <tbody>${rows || '<tr><td colspan="6" style="padding:12px 10px;">No runs recorded yet.</td></tr>'}</tbody>
    </table>
    </div>
    <p style="font-size:13px;color:#6b7280;margin:20px 0 0;">One2OneLove · Love. Grow. Evolve. Together.</p>
  </div>
</body></html>`;
  return new Response(html, {
    status: 200,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  });
}

async function handleRunsList(request, env, url) {
  if (!tokenOk(request, env)) return json({ ok: false, error: { code: 'not_found', message: 'Not found.' } }, 404);
  const runs = await withDb(env, async db => {
    await ensureWeeklySchema(db);
    const res = await db.query(`SELECT * FROM public.email_list_weekly_runs ORDER BY week ASC`);
    return res.rows;
  });
  if (url.searchParams.get('view') === 'page') return runsPage(runs);
  return json({ ok: true, runs });
}

export async function handleEmailListWeeklyRequest(request, env, url) {
  try {
    if (url.pathname === '/api/email-list/weekly-run' && request.method === 'POST') {
      return await handleManualRun(request, env, url);
    }
    if (url.pathname === '/api/email-list/weekly-runs' && request.method === 'GET') {
      return await handleRunsList(request, env, url);
    }
    return null;
  } catch (err) {
    console.error('One2OneLove weekly email-list API error', err);
    return json({ ok: false, error: { code: 'weekly_email_error', message: 'The weekly email run could not be completed. Please try again in a moment.' } }, 500);
  }
}
