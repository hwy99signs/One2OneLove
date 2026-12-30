// @ts-nocheck
import { Client } from 'pg';
import { reserveTokenCharge, consumeTokenReservation, releaseTokenReservation, maybeAutoReplenish } from './o2ol-tokens';
import { recordOpenAICostEvent } from './o2ol-cost-ledger';
import { retrieveCoachingKnowledge, formatCoachingGrounding, O2OL_COACHING_KB_VERSION } from './coaching-knowledge';
import { contentLengthPrompt, fitContentLength } from './content-length-rules.js';
import { requireCurrentCoachingConsent, requireGuestCoachingConsent } from './consents';
import { requestProviderText, COACH_OUTPUT_TOKEN_BUDGETS } from './ai-provider-response.js';

const HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}
function fail(message, status = 400, code = 'bad_request', extra = {}) {
  return json({ ok: false, error: { code, message, ...extra } }, status);
}
function cleanText(value, max = 10000, required = false) {
  if (value == null) {
    if (required) throw new Error('Required value is missing.');
    return null;
  }
  const text = String(value).trim();
  if (required && !text) throw new Error('Required value is empty.');
  if (text.length > max) throw new Error(`Value exceeds ${max} characters.`);
  return text || null;
}
async function readJson(request) {
  if (!(request.headers.get('content-type') || '').includes('application/json')) {
    throw new Error('Expected application/json body.');
  }
  return request.json();
}
async function session(request, env) {
  const cookie = request.headers.get('cookie');
  if (!cookie) return null;
  const response = await fetch(env.NEON_AUTH_BASE_URL.replace(/\/$/, '') + '/get-session', {
    headers: { cookie, accept: 'application/json' },
  });
  if (!response.ok) return null;
  const payload = await response.json().catch(() => null);
  const user = payload?.user ?? payload?.data?.user ?? null;
  const active = payload?.session ?? payload?.data?.session ?? null;
  return user?.id && user?.emailVerified === true && active ? { user, session: active } : null;
}
async function withDb(env, fn) {
  const db = new Client({ connectionString: env.HYPERDRIVE.connectionString });
  await db.connect();
  try { return await fn(db); } finally { await db.end(); }
}
async function entitlement(db,userId,feature){
  const wallet=(await db.query(
    'SELECT balance FROM public.o2ol_token_wallets WHERE user_id=$1::uuid',
    [userId],
  )).rows[0];
  const featureCode=feature==='content_creator'?'ai_content_generation':'amora_response';
  const price=(await db.query(
    `SELECT token_cost FROM public.o2ol_token_feature_prices
      WHERE feature_code=$1 AND active=true LIMIT 1`,
    [featureCode],
  )).rows[0];
  return {
    allowed:true,
    accessModel:'free_tokens',
    token_mode:true,
    featureCode,
    token_cost:Number(price?.token_cost||0),
    token_balance:Number(wallet?.balance||0),
    limit:null,
  };
}
async function openAiText(env,options) {
  return requestProviderText(env,options,'AI service is not configured yet.');
}
async function requireConversation(db, conversationId, owner) {
  if (!UUID.test(String(conversationId || ''))) throw Object.assign(new Error('Invalid conversation ID.'), { status: 400, code: 'bad_request' });
  const oc = ownerClause(owner, 2);
  const result = await db.query(
    `SELECT * FROM public.ai_coach_conversations WHERE id=$1::uuid AND ${oc.clause} AND product='o2ol' AND mode='amora'`,
    [conversationId, oc.value],
  );
  if (!result.rows[0]) throw Object.assign(new Error('Coaching conversation not found.'), { status: 404, code: 'not_found' });
  return result.rows[0];
}
async function listConversations(db, owner) {
  const oc = ownerClause(owner, 1);
  const result = await db.query(
    `SELECT c.id,c.title,c.created_at,c.updated_at,
            (SELECT content FROM public.ai_coach_messages m WHERE m.conversation_id=c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message
       FROM public.ai_coach_conversations c
      WHERE c.${oc.clause} AND c.product='o2ol' AND c.mode='amora'
      ORDER BY c.updated_at DESC,c.created_at DESC`,
    [oc.value],
  );
  return result.rows.map(row => ({
    id: row.id,
    title: row.title,
    metadata: { name: row.title },
    created_at: row.created_at,
    created_date: row.created_at,
    updated_at: row.updated_at,
    last_message: row.last_message,
  }));
}
async function listMessages(db, conversationId, owner) {
  await requireConversation(db, conversationId, owner);
  const oc = ownerClause(owner, 2);
  const result = await db.query(
    `SELECT id,role,content,model,created_at
       FROM public.ai_coach_messages
      WHERE conversation_id=$1::uuid AND ${oc.clause}
      ORDER BY created_at ASC,id ASC`,
    [conversationId, oc.value],
  );
  return result.rows.map(row => ({
    id: row.id,
    role: row.role,
    content: row.content,
    text: row.content,
    created_at: row.created_at,
    model: row.model,
    is_user: row.role === 'user',
  }));
}
const COACH_RESPONSE_LEVELS={
  short:{words:'50-100',maxOutputTokens:COACH_OUTPUT_TOKEN_BUDGETS.short},
  medium:{words:'150-250',maxOutputTokens:COACH_OUTPUT_TOKEN_BUDGETS.medium},
  long:{words:'300-400',maxOutputTokens:COACH_OUTPUT_TOKEN_BUDGETS.long},
};
async function sendCoachMessage(db, env, auth, conversationId, input) {
  const owner = coachOwner(auth);
  const conversation = await requireConversation(db, conversationId, owner);
  const text = cleanText(input?.message, 6000, true);
  const requestId = String(input?.requestId || crypto.randomUUID()).slice(0,120);
  const responseLength=['short','medium','long'].includes(String(input?.responseLength||'').toLowerCase())?String(input.responseLength).toLowerCase():'medium';
  const responseLevel=COACH_RESPONSE_LEVELS[responseLength];
  const billingFeatureCode=`amora_response_${responseLength}`;
  const reservation = await reserveTokenCharge(db,auth.user.id,billingFeatureCode,{
    idempotencyKey:`amora:${conversationId}:${requestId}`,
    metadata:{conversation_id:conversationId,request_id:requestId,response_length:responseLength},
  });

  const histOwner = ownerClause(owner, 2);
  const historyResult = await db.query(
    `SELECT role,content FROM public.ai_coach_messages
      WHERE conversation_id=$1::uuid AND ${histOwner.clause}
      ORDER BY created_at DESC LIMIT 12`,
    [conversationId, histOwner.value],
  );
  const history = historyResult.rows.reverse();
  const transcript = history.map(item => `${item.role === 'assistant' ? 'Amora' : 'Member'}: ${item.content}`).join('\n\n');
  const knowledge=retrieveCoachingKnowledge(text,history,4);
  const grounding=formatCoachingGrounding(knowledge);
  const prompt = `${transcript ? `${transcript}\n\n` : ''}Member: ${text}\n\nAmora:`;
  const instructions = `You are Amora, the warm One2OneLove relationship coach. Speak naturally and conversationally. The member selected a ${responseLength} response. Keep this reply within ${responseLevel.words} words. Stay focused, contextual, and useful; do not pad the answer just to reach the word range. Prefer clear conversational paragraphs over essays, reports, numbered analyses, or drawn-out explanations. Formal/deeper analysis belongs in the separate report feature. Give practical relationship guidance and reflection, not diagnosis or therapy. You may laugh naturally when something is genuinely funny, apologize when appropriate, show empathy without inventing feelings, and ask useful follow-up questions. Encourage respectful communication, consent and healthy boundaries. If there is abuse, danger, self-harm, coercion or an emergency, prioritize immediate safety and appropriate local professional help even if safety requires departing from the selected word range. Never shame, manipulate, pressure, or encourage surveillance. Keep answers useful and human rather than formulaic.\n\nO2OL COACHING KNOWLEDGE BASE (${O2OL_COACHING_KB_VERSION})\nUse the following as grounding. Do not quote it mechanically. Do not invent facts beyond the member's message/history. If safety guidance conflicts with ordinary coaching, safety guidance wins.\n${grounding}`;
  let generated=null;
  try{
    generated=await openAiText(env,{instructions,input:prompt,maxOutputTokens:responseLevel.maxOutputTokens});
  }catch(error){
    await releaseTokenReservation(db,reservation.id,'ai_provider_failed').catch(()=>{});
    throw error;
  }

  let userMessage=null,assistantMessage=null;
  try {
    await db.query('BEGIN');
    userMessage = await db.query(
      `INSERT INTO public.ai_coach_messages(conversation_id,user_id,guest_key,role,content)
       VALUES($1::uuid,$2::uuid,$3,'user',$4) RETURNING id,role,content,created_at`,
      [conversationId, auth.guest ? null : auth.user.id, auth.guest ? auth.user.id : null, text],
    );
    assistantMessage = await db.query(
      `INSERT INTO public.ai_coach_messages(conversation_id,user_id,guest_key,role,content,model)
       VALUES($1::uuid,$2::uuid,$3,'assistant',$4,$5) RETURNING id,role,content,model,created_at`,
      [conversationId, auth.guest ? null : auth.user.id, auth.guest ? auth.user.id : null, generated.text, generated.model],
    );
    // ai_usage_events.user_id is a NOT NULL FK to public.users, which a
    // guest can never satisfy — usage events stay member-only telemetry.
    if (!auth.guest) {
      await db.query(
        `INSERT INTO public.ai_usage_events(user_id,feature) VALUES($1::uuid,'relationship_coach')`,
        [auth.user.id],
      );
    }
    const nextTitle = ['Coaching Session','Chat with Amora'].includes(conversation.title) ? text.slice(0,72) : conversation.title;
    await db.query('UPDATE public.ai_coach_conversations SET title=$1,updated_at=now() WHERE id=$2::uuid',[nextTitle,conversationId]);
    await db.query('COMMIT');
  } catch (error) {
    try{await db.query('ROLLBACK');}catch(_){}
    await releaseTokenReservation(db,reservation.id,'message_persistence_failed').catch(()=>{});
    await recordOpenAICostEvent(db,env,{
      userId:auth.guest?null:auth.user.id,featureCode:billingFeatureCode,payload:generated.payload,model:generated.model,
      inputText:text,outputText:generated.text,contextText:instructions+'\n\n'+prompt,
      customerTokensCharged:0,metadata:{conversation_id:conversationId,request_id:requestId,response_length:responseLength,delivery_failed:true},
    }).catch(()=>{});
    throw error;
  }

  await consumeTokenReservation(db,reservation.id);
  await recordOpenAICostEvent(db,env,{
    userId:auth.guest?null:auth.user.id,featureCode:billingFeatureCode,payload:generated.payload,model:generated.model,
    inputText:text,outputText:generated.text,contextText:instructions+'\n\n'+prompt,
    walletTransactionId:reservation.transaction?.id||reservation.transaction_id||null,
    customerTokensCharged:Number(reservation.tokens||0),
    metadata:{conversation_id:conversationId,request_id:requestId,response_length:responseLength,history_messages:history.length,kb_version:O2OL_COACHING_KB_VERSION,kb_ids:knowledge.map(x=>x.id)},
  }).catch(error=>console.error('Amora cost telemetry failed',error));
  maybeAutoReplenish(db,env,auth.user.id).catch(error=>console.error('Amora Auto-Replenish check failed',error));

  return json({
    ok:true,
    userMessage:{...userMessage.rows[0],text:userMessage.rows[0].content,is_user:true},
    message:{...assistantMessage.rows[0],text:assistantMessage.rows[0].content,is_user:false},
    tokens:{charged:Number(reservation.tokens||0),balance:Number(reservation.balance_after??0),responseLength},
  });
}
async function createContent(db, env, auth, input) {
  const contentType = cleanText(input?.contentType, 100, true);
  const tone = cleanText(input?.tone, 100, true);
  const length = cleanText(input?.length || 'medium', 30, true);
  const details = cleanText(input?.details, 5000, false);
  const partnerName = cleanText(input?.partnerName, 200, false);
  const language = cleanText(input?.language || 'en', 20, true);
  const persona = input?.persona === 'bianca' ? 'bianca' : 'amora';
  const requestId = String(input?.requestId || crypto.randomUUID()).slice(0,120);
  const isLoveNote = input?.purpose === 'love_note' && String(contentType).toLowerCase() === 'lovenote';
  const billingFeatureCode = isLoveNote ? 'love_note_ai' : 'ai_content_generation';
  const reservation = await reserveTokenCharge(db,auth.user.id,billingFeatureCode,{
    idempotencyKey:`ai_content:${auth.user.id}:${requestId}`,
    metadata:{request_id:requestId,content_type:contentType,purpose:isLoveNote?'love_note':'general'},
  });

  const lengthGuide = { short: '50-100 words', medium: '150-250 words', long: '300-400 words' }[length] || '150-250 words';
  // Content Creator uses the owner's character template; text love notes keep their 171-character rule.
  const lengthLine = isLoveNote ? `Length: ${lengthGuide}.` : contentLengthPrompt(length);
  const prompt = [
    `Create a ${tone} ${contentType} for a romantic partner.`,
    partnerName ? `Partner name: ${partnerName}.` : '',
    lengthLine,
    `Language code: ${language}.`,
    details ? `Context: ${details}` : '',
    'Make it heartfelt, natural, respectful, and ready for the member to personalize. Return only the requested content.',
    !isLoveNote
      ? (persona === 'bianca'
        ? 'Write in Bianca\'s voice: direct, insightful, playful, compatibility-aware, and attentive to both partners\' sides.'
        : 'Write in Amora\'s voice: warm, romantic, heartfelt, and tender.')
      : '',
  ].filter(Boolean).join('\n');
  const instructions = 'You create personalized relationship messages for One2OneLove members. Follow the requested tone and language. Avoid manipulative, coercive, hateful, or sexually exploitative content. Do not claim to know facts the member did not provide.';
  let generated=null;
  try{
    generated=await openAiText(env,{instructions,input:prompt,maxOutputTokens:1000});
  }catch(error){
    await releaseTokenReservation(db,reservation.id,'ai_provider_failed').catch(()=>{});
    throw error;
  }

  try{
    await db.query(`INSERT INTO public.ai_usage_events(user_id,feature) VALUES($1::uuid,'content_creator')`,[auth.user.id]);
    await consumeTokenReservation(db,reservation.id);
    await recordOpenAICostEvent(db,env,{
      userId:auth.user.id,
      featureCode:billingFeatureCode,
      payload:generated.payload,
      model:generated.model,
      inputText:details||'',
      outputText:generated.text,
      contextText:instructions+'\n\n'+prompt,
      walletTransactionId:reservation.transaction?.id||reservation.transaction_id||null,
      customerTokensCharged:Number(reservation.tokens||0),
      metadata:{request_id:requestId,content_type:contentType,tone,length,language},
    }).catch(error=>console.error('AI content cost telemetry failed',error));
    maybeAutoReplenish(db,env,auth.user.id).catch(error=>console.error('AI content Auto-Replenish check failed',error));
    return json({
      ok:true,
      content:isLoveNote?generated.text:fitContentLength(generated.text,length),
      model:generated.model,
      tokens:{charged:Number(reservation.tokens||0),balance:Number(reservation.balance_after??0)},
    });
  }catch(error){
    await releaseTokenReservation(db,reservation.id,'content_persistence_failed').catch(()=>{});
    await recordOpenAICostEvent(db,env,{
      userId:auth.user.id,featureCode:billingFeatureCode,payload:generated.payload,model:generated.model,
      inputText:details||'',outputText:generated.text,contextText:instructions+'\n\n'+prompt,
      customerTokensCharged:0,metadata:{request_id:requestId,content_type:contentType,delivery_failed:true},
    }).catch(()=>{});
    throw error;
  }
}

const GUEST_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Browser guest identity — mirrors guestIdentity in worker/voting.ts and
// worker/community-chat.ts (x-o2ol-guest-id / x-o2ol-guest-name headers).
function guestIdentity(request) {
  const id = String(request.headers.get('x-o2ol-guest-id') || '').trim();
  if (!GUEST_UUID_RE.test(id)) return null;
  const name = String(request.headers.get('x-o2ol-guest-name') || '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);
  return { id, name: name || 'Guest' };
}

function guestAuth(request) {
  const guest = guestIdentity(request);
  if (!guest) return null;
  return { user: { id: guest.id }, session: null, guest };
}

// Amora re-activation (owner order, 2026-12-19): with the member system
// retired, guests chat under their browser guest UUID. public.users.id
// is an FK to neon_auth."user", so a guest can never own a users row —
// the coach tables carry a guest_key column instead, the same pattern
// worker/community-chat.ts and worker/voting.ts adopted for guests.
// The lazy DDL below mirrors ensureDdl in worker/community-chat.ts.
let guestCoachSchemaReady = false;
async function ensureGuestCoachSchema(db) {
  if (guestCoachSchemaReady) return;
  await db.query(`ALTER TABLE public.ai_coach_conversations ADD COLUMN IF NOT EXISTS guest_key text`);
  await db.query(`ALTER TABLE public.ai_coach_messages ADD COLUMN IF NOT EXISTS guest_key text`);
  await db.query(`ALTER TABLE public.ai_coach_conversations ALTER COLUMN user_id DROP NOT NULL`);
  await db.query(`ALTER TABLE public.ai_coach_messages ALTER COLUMN user_id DROP NOT NULL`);
  await db.query(`CREATE INDEX IF NOT EXISTS idx_ai_coach_conversations_guest ON public.ai_coach_conversations(guest_key, updated_at DESC) WHERE guest_key IS NOT NULL`);
  guestCoachSchemaReady = true;
}

// Who owns a coach conversation: a member user id, or a guest key.
// auth.user.id carries the guest UUID for guest calls.
function coachOwner(auth) {
  return auth.guest ? { guestKey: auth.user.id } : { userId: auth.user.id };
}
function ownerClause(owner, paramIndex) {
  return owner.guestKey
    ? { clause: `guest_key=$${paramIndex}`, value: owner.guestKey }
    : { clause: `user_id=$${paramIndex}::uuid`, value: owner.userId };
}

export async function handleAiRequest(request, env, url) {
  if (!url.pathname.startsWith('/api/ai')) return null;
  // AI Content Creator + Love Note AI stay RETIRED (2026-11-25 all-free
  // conversion): the owner's 2026-12-19 re-activation order covers the
  // Amora coach only, so this route keeps answering 410.
  if (url.pathname === '/api/ai/content') {
    return fail('This feature has been retired. One2OneLove is now 100% free.', 410, 'feature_retired');
  }
  // Amora RE-ACTIVATED 2026-12-19 (owner order: "Put her back"). Identity
  // is a verified member session when one exists, otherwise the browser
  // guest identity — the member and Credit systems stay retired; coach
  // replies are free via O2OL_FREE_PROMO_FEATURES.
  const auth = await session(request, env) || guestAuth(request);
  if (!auth) return fail('Authentication required.', 401, 'unauthorized');

  try {
    return await withDb(env, async db => {
      if (auth.guest) await ensureGuestCoachSchema(db);
      if (url.pathname.startsWith('/api/ai/coach')) {
        if (auth.guest) await requireGuestCoachingConsent(db, auth.user.id);
        else await requireCurrentCoachingConsent(db, auth.user.id);
      }
      if (url.pathname === '/api/ai/config' && request.method === 'GET') {
        const wallet=(await db.query('SELECT balance FROM public.o2ol_token_wallets WHERE user_id=$1::uuid',[auth.user.id])).rows[0];
        const coach={allowed:true,token_mode:true,token_balance:Number(wallet?.balance||0)};
        const creator = await entitlement(db, auth.user.id, 'content_creator');
        return json({ ok: true, configured: Boolean(env.OPENAI_API_KEY), model: env.OPENAI_MODEL || 'gpt-6.1-terra', coach, creator });
      }

      if (url.pathname === '/api/ai/coach/conversations') {
        if (request.method === 'GET') return json({ ok: true, conversations: await listConversations(db, coachOwner(auth)) });
        if (request.method === 'POST') {
          const result = await db.query(
            `INSERT INTO public.ai_coach_conversations(user_id,guest_key,title,product,mode) VALUES($1::uuid,$2,'Chat with Amora','o2ol','amora')
             RETURNING id,title,created_at,updated_at`,
            [auth.guest ? null : auth.user.id, auth.guest ? auth.user.id : null],
          );
          return json({ ok: true, conversation: { ...result.rows[0], metadata: { name: result.rows[0].title }, created_date: result.rows[0].created_at } }, 201);
        }
        return fail('Method not allowed.', 405, 'method_not_allowed');
      }

      const conversationMatch = url.pathname.match(/^\/api\/ai\/coach\/conversations\/([0-9a-f-]{36})$/i);
      if (conversationMatch) {
        if (request.method !== 'DELETE') return fail('Method not allowed.', 405, 'method_not_allowed');
        const delOwner = ownerClause(coachOwner(auth), 2);
        const result = await db.query(
          `DELETE FROM public.ai_coach_conversations WHERE id=$1::uuid AND ${delOwner.clause} AND product='o2ol' AND mode='amora' RETURNING id`,
          [conversationMatch[1], delOwner.value],
        );
        return result.rowCount ? json({ ok: true }) : fail('Conversation not found.', 404, 'not_found');
      }

      const messagesMatch = url.pathname.match(/^\/api\/ai\/coach\/conversations\/([0-9a-f-]{36})\/messages$/i);
      if (messagesMatch) {
        if (request.method === 'GET') return json({ ok: true, messages: await listMessages(db, messagesMatch[1], coachOwner(auth)) });
        if (request.method === 'POST') {
          const input = await readJson(request);
          return sendCoachMessage(db, env, auth, messagesMatch[1], input);
        }
        return fail('Method not allowed.', 405, 'method_not_allowed');
      }

      if (url.pathname === '/api/ai/content' && request.method === 'POST') {
        return createContent(db, env, auth, await readJson(request));
      }

      return fail('AI route not found.', 404, 'not_found');
    });
  } catch (error) {
    console.error('One2OneLove AI API error', error);
    return fail(error?.message || 'Unable to process AI request.', error?.status || 500, error?.code || 'ai_error',{balance:error?.balance,required:error?.required,featureCode:error?.featureCode,featureLabel:error?.featureLabel,consentVersion:error?.consentVersion});
  }
}
