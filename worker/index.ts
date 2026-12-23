// @ts-nocheck
import { Client } from 'pg';
import { dispatchDueScheduledLoveNotes } from './scheduled-love-notes';

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};

function phoneProviderConfigured(env) {
  return Boolean(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_VERIFY_SERVICE_SID);
}

const PROFILE_FIELDS = new Set([
  'name', 'relationship_status', 'anniversary_date', 'partner_email', 'avatar_url',
  'bio', 'location', 'interests', 'love_language', 'date_frequency',
  'communication_style', 'conflict_resolution', 'partner_name',
]);

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders },
  });
}

function error(message, status = 400, code = 'bad_request') {
  return json({ ok: false, error: { code, message } }, status);
}

async function withDb(env, fn) {
  const client = new Client({ connectionString: env.HYPERDRIVE.connectionString });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

function copyAuthResponseHeaders(upstreamHeaders) {
  const headers = new Headers(upstreamHeaders);
  headers.delete('content-length');
  headers.delete('content-encoding');
  headers.delete('transfer-encoding');

  // Better Auth normally emits host-only cookies. If an upstream Domain attribute
  // ever appears, remove it so the proxied cookie remains scoped to One2OneLove.
  const getSetCookie = upstreamHeaders.getSetCookie?.bind(upstreamHeaders);
  if (getSetCookie) {
    const cookies = getSetCookie();
    if (cookies.length) {
      headers.delete('set-cookie');
      for (const cookie of cookies) {
        headers.append('set-cookie', cookie.replace(/;\s*Domain=[^;]+/ig, ''));
      }
    }
  }
  return headers;
}

// Session-read micro-cache (2026-10-12 phantom-logout repair): the
// auth provider rate-limits /get-session, and a burst of identity
// reads (page boot + tab returns + keep-alives) could trip the limit
// and leave members facing a signed-out wall while their session was
// perfectly valid. A browser's repeated reads of its OWN session are
// served from a 20-second in-isolate cache keyed by a hash of its
// cookie — the same trick the provider's own cookie cache plays,
// one layer closer. Only completed reads WITH a live session are
// cached (never an empty answer, never a sign-in/out POST), and the
// member's cookie remains the only credential involved.
const sessionReadCache = new Map();
const SESSION_READ_TTL_MS = 20000;

async function sessionReadCacheKey(cookieHeader) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(cookieHeader));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Password standard (owner order, 2026-12-23): every password SET through
// this proxy must be 8–15 characters. Neon Auth's own hosted limits are
// 8–128 (its project config carries no explicit min/max, so the Better
// Auth defaults govern), which means the 15-character cap can only be
// enforced here, in the Muse-owned proxy layer. The guard covers the
// three password-setting routes — sign-up (password), reset (newPassword)
// and change (newPassword) — and refuses out-of-range values before the
// request ever reaches Neon Auth.
const PASSWORD_SET_FIELDS = {
  '/sign-up/email': 'password',
  '/reset-password': 'newPassword',
  '/change-password': 'newPassword',
};

async function passwordRangeViolation(request, suffix) {
  if (request.method !== 'POST') return null;
  const field = PASSWORD_SET_FIELDS[suffix];
  if (!field) return null;
  let value = null;
  try {
    const text = await request.clone().text();
    value = JSON.parse(text)?.[field];
  } catch { return null; }
  if (typeof value !== 'string') return null;
  if (value.length >= 8 && value.length <= 15) return null;
  return new Response(JSON.stringify({
    code: 'PASSWORD_OUT_OF_RANGE',
    message: 'Password must be 8 to 15 characters. Please use a password in that range.',
  }), {
    status: 400,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

async function proxyAuth(request, env, url) {
  const suffix = url.pathname.slice('/api/auth'.length) || '/';
  const violation = await passwordRangeViolation(request, suffix);
  if (violation) return violation;
  const upstream = new URL(env.NEON_AUTH_BASE_URL.replace(/\/$/, '') + suffix);
  upstream.search = url.search;

  const headers = new Headers(request.headers);
  headers.delete('host');
  headers.delete('content-length');

  const cacheableSessionRead = request.method === 'GET' && suffix === '/get-session';
  const cookieHeader = request.headers.get('cookie') || '';
  let cacheKey = null;
  if (cacheableSessionRead && cookieHeader) {
    cacheKey = await sessionReadCacheKey(cookieHeader);
    const hit = sessionReadCache.get(cacheKey);
    if (hit && Date.now() - hit.at < SESSION_READ_TTL_MS) {
      const cachedHeaders = new Headers(hit.headers);
      cachedHeaders.set('x-o2ol-session-cache', 'hit');
      return new Response(hit.body, { status: 200, headers: cachedHeaders });
    }
  }

  const upstreamResponse = await fetch(upstream.toString(), {
    method: request.method,
    headers,
    body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body,
    redirect: 'manual',
  });

  const responseHeaders = copyAuthResponseHeaders(upstreamResponse.headers);

  if (cacheKey && upstreamResponse.status === 200) {
    const bodyText = await upstreamResponse.text();
    let hasLiveSession = false;
    try {
      const parsed = JSON.parse(bodyText);
      const u = parsed?.user ?? parsed?.data?.user ?? null;
      const sess = parsed?.session ?? parsed?.data?.session ?? null;
      hasLiveSession = Boolean(u && sess);
    } catch { /* non-JSON — never cached */ }
    if (hasLiveSession) {
      if (sessionReadCache.size > 500) {
        const oldest = sessionReadCache.keys().next().value;
        if (oldest) sessionReadCache.delete(oldest);
      }
      sessionReadCache.set(cacheKey, {
        at: Date.now(),
        body: bodyText,
        headers: Array.from(responseHeaders.entries()),
      });
    }
    return new Response(bodyText, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: responseHeaders,
    });
  }

  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: responseHeaders,
  });
}

async function getSession(request, env) {
  const cookie = request.headers.get('cookie');
  if (!cookie) return null;

  const headers = new Headers();
  headers.set('cookie', cookie);
  headers.set('accept', 'application/json');

  const res = await fetch(env.NEON_AUTH_BASE_URL.replace(/\/$/, '') + '/get-session', {
    method: 'GET',
    headers,
  });
  if (!res.ok) return null;

  const payload = await res.json().catch(() => null);
  const user = payload?.user ?? payload?.data?.user ?? null;
  const session = payload?.session ?? payload?.data?.session ?? null;
  if (!user?.id || user?.emailVerified !== true || !session) return null;
  return { user, session };
}

async function requireUser(request, env) {
  const auth = await getSession(request, env);
  if (!auth) return { response: error('Authentication required.', 401, 'unauthorized') };

  // A profile missing after a successful Auth signup is recoverable only for
  // the first 48 hours. This prevents stale records from being reinstated by
  // an old session while preserving recovery for a recent interrupted signup.
  const profileState = await withDb(env, async (db) => {
    const result = await db.query(
      `SELECT EXISTS (SELECT 1 FROM public.users p WHERE p.id=a.id) AS profile_ready,
              a."createdAt" >= now()-interval '48 hours' AS recovery_eligible
         FROM neon_auth."user" a
        WHERE a.id=$1::uuid
        LIMIT 1`,
      [auth.user.id],
    );
    return result.rows[0] || null;
  });

  if (!profileState?.profile_ready && profileState?.recovery_eligible !== true) {
    return { response: error('This account is outside the 48-hour automatic recovery window. Please contact support for help.', 403, 'reinstatement_window_expired') };
  }

  if (!profileState?.profile_ready) {
    await withDb(env, async (db) => {
      await db.query(
      `INSERT INTO public.users
        (id, email, name, user_type, is_active, subscription_plan, subscription_price, subscription_status)
       VALUES ($1::uuid, $2, $3, 'regular', true, 'Free', 0, 'inactive')
       ON CONFLICT (id) DO NOTHING`,
      [auth.user.id, auth.user.email, auth.user.name || auth.user.email?.split('@')[0] || 'Member'],
      );
    });
  }

  return { auth };
}

async function readJson(request) {
  const contentType = request.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) throw new Error('Expected application/json body.');
  return await request.json();
}

function cleanText(value, max = 5000, required = false) {
  if (value == null) {
    if (required) throw new Error('Required text value is missing.');
    return null;
  }
  const text = String(value).trim();
  if (required && !text) throw new Error('Required text value is empty.');
  if (text.length > max) throw new Error(`Text value exceeds ${max} characters.`);
  return text || null;
}

async function profileRoute(request, env, auth) {
  if (request.method === 'GET') {
    return withDb(env, async (db) => {
      const result = await db.query(
        `SELECT u.id,u.email,u.name,u.user_type,u.relationship_status,u.anniversary_date,u.partner_email,
                u.avatar_url,u.bio,u.is_verified,u.is_active,u.location,u.interests,u.love_language,
                u.date_frequency,u.communication_style,u.conflict_resolution,u.partner_name,
                u.profile_completion_percentage,u.profile_completed_fields,u.profile_total_fields,
                u.subscription_plan,u.subscription_price,u.subscription_status,u.subscription_end_date,u.stripe_subscription_id,
                u.subscription_current_period_start,u.subscription_current_period_end,u.trial_end_date,
                u.cancel_at_period_end,u.created_at,u.updated_at,
                COALESCE((to_jsonb(u)->>'phone_number_verified')::boolean,false) AS phone_number_verified,
                NULLIF(to_jsonb(u)->>'phone_number','') AS phone_number,
                ($2::boolean AND
                  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='users' AND column_name='phone_number') AND
                  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='users' AND column_name='phone_number_verified')
                ) AS phone_verification_required
         FROM public.users u WHERE u.id=$1::uuid`,
        [auth.user.id, phoneProviderConfigured(env)],
      );
      return json({ ok: true, profile: result.rows[0] || null });
    });
  }

  if (request.method === 'PATCH') {
    const body = await readJson(request);
    const entries = Object.entries(body || {}).filter(([key]) => PROFILE_FIELDS.has(key));
    if (!entries.length) return error('No supported profile fields were provided.');

    const sets = [];
    const values = [];
    for (const [key, rawValue] of entries) {
      let value = rawValue;
      if (key === 'interests') {
        if (!Array.isArray(value)) return error('interests must be an array.');
        value = JSON.stringify(value.slice(0, 50));
        values.push(value);
        sets.push(`${key}=$${values.length}::jsonb`);
      } else if (key === 'name') {
        // Account-name guards mirror the Love Note signature rules
        // (worker/love-note-entitlements.ts firstNameFromAccountName):
        // the account's first name signs Love Notes and an account
        // with no first name cannot send, so a profile save must
        // never blank the name out or set it to an email address.
        const name = String(rawValue ?? '').replace(/\s+/g, ' ').trim();
        if (!name) return error("Account name can't be blank. A first name is required on your account.");
        if (name.includes('@')) return error("Account name can't be an email address.");
        values.push(name);
        sets.push(`name=$${values.length}`);
      } else {
        if (typeof value === 'string' && value.length > 5000) return error(`${key} is too long.`);
        values.push(value === '' ? null : value);
        sets.push(`${key}=$${values.length}`);
      }
    }
    values.push(auth.user.id);

    return withDb(env, async (db) => {
      const result = await db.query(
        `UPDATE public.users SET ${sets.join(', ')}, updated_at=now()
         WHERE id=$${values.length}::uuid RETURNING *`,
        values,
      );
      return json({ ok: true, profile: result.rows[0] });
    });
  }

  return error('Method not allowed.', 405, 'method_not_allowed');
}

async function sentLoveNotesRoute(request, env, auth) {
  if (request.method === 'GET') {
    return withDb(env, async (db) => {
      const result = await db.query(
        `SELECT id,note_title,note_content,recipient_type,recipient_identifier,social_platform,sent_date,created_at
         FROM public.sent_love_notes WHERE user_id=$1::uuid ORDER BY sent_date DESC LIMIT 200`,
        [auth.user.id],
      );
      return json({ ok: true, notes: result.rows });
    });
  }

  if (request.method === 'POST') {
    const body = await readJson(request);
    const title = cleanText(body.note_title, 250, true);
    const content = cleanText(body.note_content, 10000, true);
    const recipientType = cleanText(body.recipient_type, 50, true);
    // 'sms' removed 2026-11-25: sends are recorded in-app or as shares
    // from the sender's own apps; One2OneLove no longer sends texts.
    const allowedTypes = new Set(['partner', 'in_app', 'social_media', 'other']);
    if (!allowedTypes.has(recipientType)) return error('Invalid recipient_type.');
    const recipient = cleanText(body.recipient_identifier, 500, false);
    const platform = cleanText(body.social_platform, 100, false);

    return withDb(env, async (db) => {
      const result = await db.query(
        `INSERT INTO public.sent_love_notes
          (user_id,note_title,note_content,recipient_type,recipient_identifier,social_platform,created_by)
         VALUES ($1::uuid,$2,$3,$4,$5,$6,$1::uuid)
         RETURNING id,note_title,note_content,recipient_type,recipient_identifier,social_platform,sent_date,created_at`,
        [auth.user.id, title, content, recipientType, recipient, platform],
      );
      return json({ ok: true, note: result.rows[0] }, 201);
    });
  }

  return error('Method not allowed.', 405, 'method_not_allowed');
}

async function scheduledLoveNotesRoute(request, env, auth, url) {
  const cancelMatch = url.pathname.match(/^\/api\/love-notes\/scheduled\/([0-9a-f-]{36})\/cancel$/i);
  if (cancelMatch) {
    if (request.method !== 'PATCH' && request.method !== 'POST') {
      return error('Method not allowed.', 405, 'method_not_allowed');
    }
    return withDb(env, async (db) => {
      const result = await db.query(
        `UPDATE public.scheduled_love_notes SET status='cancelled',updated_at=now()
         WHERE id=$1::uuid AND user_id=$2::uuid AND status IN ('scheduled','failed')
         RETURNING id,status,updated_at`,
        [cancelMatch[1], auth.user.id],
      );
      if (!result.rows[0]) return error('Scheduled note not found or cannot be cancelled.', 404, 'not_found');
      return json({ ok: true, note: result.rows[0] });
    });
  }

  if (request.method === 'GET') {
    return withDb(env, async (db) => {
      const result = await db.query(
        `SELECT id,note_title,note_content,scheduled_date,scheduled_time,scheduled_timezone,
                recipient_phone,delivery_method,note_language,status,attempts,last_attempt_at,
                sent_at,failure_reason,created_at,updated_at
         FROM public.scheduled_love_notes WHERE user_id=$1::uuid
         ORDER BY scheduled_date DESC,scheduled_time DESC LIMIT 200`,
        [auth.user.id],
      );
      return json({ ok: true, notes: result.rows });
    });
  }

  if (request.method === 'POST') {
    // RETIRED 2026-11-25 (all-free conversion): scheduled Love Notes were
    // an SMS-delivery booking. SMS is off; new bookings are refused.
    // Listing and cancelling existing bookings above still work.
    return error('Scheduled Love Note delivery has been retired. One2OneLove is now 100% free.', 410, 'feature_retired');
    const body = await readJson(request);
    const title = cleanText(body.note_title, 250, true);
    const content = cleanText(body.note_content, 10000, true);
    const scheduledDate = cleanText(body.scheduled_date, 10, true);
    const scheduledTime = cleanText(body.scheduled_time, 8, true);
    const scheduledTimezone = cleanText(body.scheduled_timezone || 'UTC', 100, true);
    const recipientPhone = cleanText(body.recipient_phone, 100, true);
    const deliveryMethod = cleanText(body.delivery_method || 'sms', 20, true);
    const language = cleanText(body.note_language || 'en', 10, true);
    if (!new Set(['sms', 'email', 'whatsapp']).has(deliveryMethod)) return error('Invalid delivery_method.');

    // Validate that Postgres recognizes the supplied IANA timezone before insert.
    return withDb(env, async (db) => {
      const zone = await db.query(`SELECT 1 FROM pg_timezone_names WHERE name=$1 LIMIT 1`, [scheduledTimezone]);
      if (!zone.rowCount) return error('Invalid scheduled_timezone.');
      const result = await db.query(
        `INSERT INTO public.scheduled_love_notes
          (user_id,note_title,note_content,scheduled_date,scheduled_time,scheduled_timezone,
           recipient_phone,delivery_method,note_language,status)
         VALUES ($1::uuid,$2,$3,$4::date,$5::time,$6,$7,$8,$9,'scheduled')
         RETURNING id,note_title,note_content,scheduled_date,scheduled_time,scheduled_timezone,
                   recipient_phone,delivery_method,note_language,status,created_at,updated_at`,
        [auth.user.id, title, content, scheduledDate, scheduledTime, scheduledTimezone,
         recipientPhone, deliveryMethod, language],
      );
      return json({ ok: true, note: result.rows[0] }, 201);
    });
  }

  return error('Method not allowed.', 405, 'method_not_allowed');
}

async function assetRoute(request, env, url) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return error('Method not allowed.', 405, 'method_not_allowed');
  }
  if (url.pathname !== '/api/assets/brand/logo') return error('Asset not found.', 404, 'not_found');
  const object = await env.MEDIA.get('brand/one2onelove-logo.png');
  if (!object) return error('Official logo is not available.', 404, 'not_found');
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('cache-control', 'public, max-age=86400');
  headers.set('x-content-type-options', 'nosniff');
  return new Response(request.method === 'HEAD' ? null : object.body, { headers });
}

async function healthRoute(env) {
  return withDb(env, async (db) => {
    const result = await db.query(
      `SELECT EXISTS(SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='users') AS users_ready,
              EXISTS(SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='scheduled_love_notes') AS love_notes_ready`,
    );
    const ready = result.rows[0]?.users_ready === true && result.rows[0]?.love_notes_ready === true;
    return json({
      ok: ready,
      service: 'one2onelove-api',
      database_ready: ready,
      auth_proxy: true,
      storage: 'r2',
    }, ready ? 200 : 503);
  });
}

async function dueLoveNotesCheck(env) {
  return withDb(env, async (db) => {
    const result = await db.query(`SELECT count(*)::int AS due_count FROM public.due_scheduled_love_notes`);
    return result.rows[0]?.due_count || 0;
  });
}

async function handleFetch(request, env) {
  const url = new URL(request.url);

  if (url.pathname.startsWith('/api/auth')) return proxyAuth(request, env, url);
  if (url.pathname === '/api/health') return healthRoute(env);
  if (url.pathname.startsWith('/api/assets/')) return assetRoute(request, env, url);

  if (!url.pathname.startsWith('/api/')) return error('Not found.', 404, 'not_found');

  const required = await requireUser(request, env);
  if (required.response) return required.response;
  const auth = required.auth;

  if (url.pathname === '/api/profile') return profileRoute(request, env, auth);
  if (url.pathname === '/api/love-notes/sent') return sentLoveNotesRoute(request, env, auth);
  if (url.pathname === '/api/love-notes/scheduled' || url.pathname.includes('/api/love-notes/scheduled/')) {
    return scheduledLoveNotesRoute(request, env, auth, url);
  }

  return error('API route not found.', 404, 'not_found');
}

export default {
  async fetch(request, env) {
    try {
      return await handleFetch(request, env);
    } catch (err) {
      console.error('One2OneLove API error', err);
      return error('Unexpected server error.', 500, 'internal_error');
    }
  },

  async scheduled(_controller, env, ctx) {
    ctx.waitUntil((async () => {
      try {
        const result = await dispatchDueScheduledLoveNotes(env);
        if (!result.ready) {
          // Dormant path: do NOT touch the database here. This cron fires
          // every minute, and the old due-count check burned 1 query/min
          // (1,440/day) purely to write this log line — a real contributor
          // to the Oct 7 Hyperdrive cap blowout. When SMS dispatch is
          // enabled, dispatchDueScheduledLoveNotes does the real DB work.
          console.log('Scheduled SMS remains dormant until provider and launch approval are configured.');
          return;
        }
        console.log('Scheduled Love Notes dispatch complete', result);
      } catch (err) {
        console.error('One2OneLove scheduled job error', err);
      }
    })());
  },
};
