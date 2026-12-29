// @ts-nocheck
// Email list signup — "Join the FREE email list" (owner order 2026-12-27).
//
// The 52 Dates in 52 Weeks campaign flyers and reels tell visitors to
// "Subscribe to our FREE email list" and send them to /DateIdeas. This
// module is the signup behind that promise: a guest (no account, no
// sign-in) leaves a first name + email, gets a double opt-in confirmation
// email, and lands on the list only after clicking the confirm link.
//
// Storage: public.email_list_subscribers on Neon (see
// neon-migrations/2026-12-27-o2ol-email-list-subscribers.sql). Records are
// NEVER deleted — unsubscribing only flips status to 'unsubscribed'
// (owner's standing consent rule: opt-outs are marked, never removed).
//
// Sending follows the site's existing Resend pattern (see
// worker/report-problem.ts): env.RESEND_API_KEY gates the send. On top of
// that, prelaunch never sends — while O2OL_PRELAUNCH_NO_OUTBOUND is 'true'
// the confirmation email is recorded as stubbed and the confirm /
// unsubscribe links still work end to end against this same deployment,
// so the whole flow can be verified without a single live email leaving
// prelaunch.
import { Client } from 'pg';
import { campaignOutboundAllowed } from './campaign-release-guards.js';

// Sender identity for every email this list sends (confirmations and the
// weekly date-idea email). Exported so worker/email-list-weekly.ts sends
// from exactly the same address.
export const LIST_FROM = 'One2OneLove Date Ideas <dates@one2onelove.com>';
const SOURCE = 'date-ideas';
const MAX_PER_HOUR = 10;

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

function isValidEmail(email) {
  return (
    typeof email === 'string' &&
    email.length >= 5 &&
    email.length <= 320 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)
  );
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

async function ensureTable(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS public.email_list_subscribers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email text NOT NULL,
    first_name text NOT NULL,
    source text NOT NULL DEFAULT 'date-ideas',
    status text NOT NULL DEFAULT 'pending'
      CHECK (status IN ('pending', 'confirmed', 'unsubscribed')),
    confirm_token uuid NOT NULL DEFAULT gen_random_uuid(),
    unsubscribe_token uuid NOT NULL DEFAULT gen_random_uuid(),
    confirmation_email_state text,
    ip_hash text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    confirmed_at timestamptz,
    unsubscribed_at timestamptz
  )`);
  await db.query(
    `CREATE UNIQUE INDEX IF NOT EXISTS email_list_subscribers_email_lower_key
       ON public.email_list_subscribers (lower(email))`,
  );
  await db.query(
    `CREATE INDEX IF NOT EXISTS email_list_subscribers_confirm_token_idx
       ON public.email_list_subscribers (confirm_token)`,
  );
  await db.query(
    `CREATE INDEX IF NOT EXISTS email_list_subscribers_unsubscribe_token_idx
       ON public.email_list_subscribers (unsubscribe_token)`,
  );
}

async function hashIp(request) {
  const ip = request.headers.get('cf-connecting-ip') || '';
  if (!ip) return null;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

async function sendConfirmationEmail(env, { email, firstName, confirmUrl, unsubscribeUrl }) {
  if (env.O2OL_PRELAUNCH_NO_OUTBOUND === 'true') {
    return { sent: false, state: 'stubbed_prelaunch_no_outbound' };
  }
  if (!campaignOutboundAllowed(env)) return { sent: false, state: 'stubbed_release_locked' };
  const key = env.RESEND_API_KEY;
  if (!key) return { sent: false, state: 'stubbed_no_key' };

  const name = firstName || 'friend';
  const text = [
    `Hi ${name},`,
    '',
    'Thanks for joining the FREE One2OneLove email list for the 52 Dates in 52 Weeks Challenge.',
    'Please confirm your subscription by opening this link:',
    confirmUrl,
    '',
    'Once you confirm, you will get one date idea by email every week of the challenge.',
    '',
    'Did not sign up? You can ignore this email, or unsubscribe here:',
    unsubscribeUrl,
    '',
    '— One2OneLove',
    'Love. Grow. Evolve. Together.',
  ].join('\n');
  const html = `<!doctype html>
<html><body style="margin:0;padding:24px;background:#fdf2f8;font-family:Arial,Helvetica,sans-serif;color:#1f2430;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px;border:1px solid #f5d0e6;">
    <p style="font-size:20px;font-weight:bold;margin:0 0 12px;">Hi ${escapeHtml(name)},</p>
    <p style="font-size:16px;line-height:1.5;margin:0 0 16px;">Thanks for joining the <strong>FREE</strong> One2OneLove email list for the <strong>52 Dates in 52 Weeks Challenge</strong>. Please confirm your subscription:</p>
    <p style="margin:24px 0;"><a href="${confirmUrl}" style="background:linear-gradient(90deg,#ec4899,#9333ea);color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:9999px;font-size:16px;font-weight:bold;display:inline-block;">Confirm my subscription</a></p>
    <p style="font-size:16px;line-height:1.5;margin:0 0 16px;">Once you confirm, you will get one date idea by email every week of the challenge.</p>
    <p style="font-size:13px;line-height:1.5;color:#6b7280;margin:24px 0 0;">Did not sign up? You can ignore this email, or <a href="${unsubscribeUrl}" style="color:#9333ea;">unsubscribe</a>.</p>
    <p style="font-size:13px;color:#6b7280;margin:8px 0 0;">— One2OneLove · Love. Grow. Evolve. Together.</p>
  </div>
</body></html>`;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'authorization': `Bearer ${key}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      from: LIST_FROM,
      to: [email],
      subject: 'Confirm your spot on the FREE One2OneLove date-idea email list',
      text,
      html,
    }),
  });
  if (!res.ok) return { sent: false, state: `failed_resend_http_${res.status}` };
  return { sent: true, state: 'sent' };
}

function messagePage(title, heading, bodyHtml, status = 200) {
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} | One2OneLove</title></head>
<body style="margin:0;padding:24px;background:linear-gradient(135deg,#fdf2f8,#faf5ff,#eff6ff);font-family:Arial,Helvetica,sans-serif;color:#1f2430;min-height:100vh;">
  <div style="max-width:560px;margin:48px auto;background:#ffffff;border-radius:16px;padding:36px 32px;box-shadow:0 12px 32px rgba(147,51,234,0.15);text-align:center;">
    <div style="font-size:40px;line-height:1;margin-bottom:16px;">💜</div>
    <h1 style="font-size:28px;margin:0 0 12px;">${escapeHtml(heading)}</h1>
    <div style="font-size:17px;line-height:1.55;color:#374151;">${bodyHtml}</div>
    <p style="margin:28px 0 0;"><a href="/DateIdeas" style="background:linear-gradient(90deg,#ec4899,#9333ea);color:#ffffff;text-decoration:none;padding:13px 26px;border-radius:9999px;font-size:16px;font-weight:bold;display:inline-block;">See this week's date ideas</a></p>
    <p style="font-size:13px;color:#6b7280;margin:20px 0 0;">One2OneLove · Love. Grow. Evolve. Together.</p>
  </div>
</body></html>`;
  return new Response(html, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

async function handleSubscribe(request, env, url) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204 });
  if (request.method !== 'POST') return fail('Method not allowed.', 405, 'method_not_allowed');

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return fail('Invalid request body.');

  // Honeypot: bots fill the hidden "website" field. Pretend success, store nothing.
  if (clean(body.website, 200)) {
    return json({ ok: true, state: 'pending_confirmation' }, 201);
  }

  const firstName = clean(body.firstName, 80);
  if (!firstName) return fail('Please tell us your first name.', 400, 'first_name_required');

  const email = clean(body.email, 320).toLowerCase();
  if (!isValidEmail(email)) return fail('Please enter a valid email address.', 400, 'invalid_email');

  const ipHash = await hashIp(request);

  const stored = await withDb(env, async db => {
    await ensureTable(db);

    if (ipHash) {
      const recent = await db.query(
        `SELECT count(*)::int AS n FROM public.email_list_subscribers
          WHERE ip_hash=$1 AND created_at > now() - interval '1 hour'`,
        [ipHash],
      );
      if (Number(recent.rows[0]?.n || 0) >= MAX_PER_HOUR) return { rateLimited: true };
    }

    const existing = await db.query(
      `SELECT * FROM public.email_list_subscribers WHERE lower(email)=$1 LIMIT 1`,
      [email],
    );
    const row = existing.rows[0];
    if (row) {
      if (row.status === 'confirmed') return { state: 'already_subscribed', row };
      // Pending or previously unsubscribed: (re)start double opt-in with a
      // fresh confirm token. The record itself is kept, never deleted.
      const updated = await db.query(
        `UPDATE public.email_list_subscribers
            SET first_name=$2, status='pending', confirm_token=gen_random_uuid(),
                confirmed_at=NULL, updated_at=now()
          WHERE id=$1 RETURNING *`,
        [row.id, firstName],
      );
      return { state: row.status === 'unsubscribed' ? 'resubscribed' : 'confirmation_resent', row: updated.rows[0] };
    }

    const inserted = await db.query(
      `INSERT INTO public.email_list_subscribers(email, first_name, source, ip_hash)
       VALUES($1,$2,$3,$4) RETURNING *`,
      [email, firstName, SOURCE, ipHash],
    );
    return { state: 'pending_confirmation', row: inserted.rows[0] };
  });

  if (stored.rateLimited) {
    return fail('Several signups just came from this connection — please give it a little time and try again.', 429, 'rate_limited');
  }
  if (stored.state === 'already_subscribed') {
    return json({ ok: true, state: 'already_subscribed' });
  }

  const origin = url.origin;
  const emailResult = await sendConfirmationEmail(env, {
    email,
    firstName,
    confirmUrl: `${origin}/api/email-list/confirm?token=${stored.row.confirm_token}`,
    unsubscribeUrl: `${origin}/api/email-list/unsubscribe?token=${stored.row.unsubscribe_token}`,
  });

  await withDb(env, db =>
    db.query(
      `UPDATE public.email_list_subscribers SET confirmation_email_state=$2, updated_at=now() WHERE id=$1`,
      [stored.row.id, emailResult.state],
    ),
  ).catch(err => console.error('Email-list bookkeeping failed', err));

  return json(
    { ok: true, state: stored.state, emailDelivery: emailResult.sent ? 'sent' : 'stubbed' },
    201,
  );
}

async function handleConfirm(env, url) {
  const token = clean(url.searchParams.get('token'), 64);
  if (!/^[0-9a-fA-F-]{36}$/.test(token)) {
    return messagePage('Link not valid', 'That confirmation link is not valid', '<p>Please go back to the Date Ideas page and sign up again so we can send you a fresh link.</p>', 404);
  }
  const row = await withDb(env, async db => {
    await ensureTable(db);
    const found = await db.query(
      `SELECT * FROM public.email_list_subscribers WHERE confirm_token=$1::uuid LIMIT 1`,
      [token],
    );
    const record = found.rows[0];
    if (!record) return null;
    if (record.status === 'pending') {
      const updated = await db.query(
        `UPDATE public.email_list_subscribers
            SET status='confirmed', confirmed_at=now(), updated_at=now()
          WHERE id=$1 RETURNING *`,
        [record.id],
      );
      return { ...updated.rows[0], justConfirmed: true };
    }
    return record;
  });
  if (!row) {
    return messagePage('Link not valid', 'That confirmation link is not valid', '<p>Please go back to the Date Ideas page and sign up again so we can send you a fresh link.</p>', 404);
  }
  if (row.status === 'unsubscribed') {
    return messagePage('Link no longer active', 'This link is no longer active', '<p>This email address was unsubscribed from the list. You are welcome to join again any time from the Date Ideas page.</p>');
  }
  if (row.justConfirmed) {
    return messagePage('You are on the list', 'You’re on the list! 💜', `<p>Thanks, ${escapeHtml(row.first_name)} — your subscription for <strong>${escapeHtml(row.email)}</strong> is confirmed. Your first weekly date idea for the 52 Dates in 52 Weeks Challenge is on its way soon.</p>`);
  }
  return messagePage('Already confirmed', 'You’re already confirmed', `<p><strong>${escapeHtml(row.email)}</strong> is already confirmed on the list. You’re all set for the weekly date idea.</p>`);
}

async function handleUnsubscribe(env, url) {
  const token = clean(url.searchParams.get('token'), 64);
  if (!/^[0-9a-fA-F-]{36}$/.test(token)) {
    return messagePage('Link not valid', 'That unsubscribe link is not valid', '<p>If you keep getting emails you do not want, please contact us from the site and we will take care of it.</p>', 404);
  }
  const row = await withDb(env, async db => {
    await ensureTable(db);
    const found = await db.query(
      `SELECT * FROM public.email_list_subscribers WHERE unsubscribe_token=$1::uuid LIMIT 1`,
      [token],
    );
    const record = found.rows[0];
    if (!record) return null;
    if (record.status !== 'unsubscribed') {
      const updated = await db.query(
        `UPDATE public.email_list_subscribers
            SET status='unsubscribed', unsubscribed_at=now(), updated_at=now()
          WHERE id=$1 RETURNING *`,
        [record.id],
      );
      return updated.rows[0];
    }
    return record;
  });
  if (!row) {
    return messagePage('Link not valid', 'That unsubscribe link is not valid', '<p>If you keep getting emails you do not want, please contact us from the site and we will take care of it.</p>', 404);
  }
  // The record is kept (marked unsubscribed), never deleted.
  return messagePage('Unsubscribed', 'You’ve been unsubscribed', `<p><strong>${escapeHtml(row.email)}</strong> will no longer receive the weekly date-idea email. We’re sorry to see you go — you can rejoin any time from the Date Ideas page.</p>`);
}

export async function handleEmailListRequest(request, env, url) {
  try {
    if (url.pathname === '/api/email-list/subscribe') {
      return await handleSubscribe(request, env, url);
    }
    if (url.pathname === '/api/email-list/confirm' && request.method === 'GET') {
      return await handleConfirm(env, url);
    }
    if (url.pathname === '/api/email-list/unsubscribe' && request.method === 'GET') {
      return await handleUnsubscribe(env, url);
    }
    return null;
  } catch (err) {
    console.error('One2OneLove email-list API error', err);
    if (url.pathname.endsWith('/subscribe')) {
      return fail('Your signup could not be completed. Please try again in a moment.', 500, 'email_list_error');
    }
    return messagePage('Something went wrong', 'Something went wrong', '<p>Please try the link again in a moment.</p>', 500);
  }
}
