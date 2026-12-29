// @ts-nocheck
import baseWorker from './index';
import { withDatabaseHealth } from './health-response.js';
import { sendProductionSiteHealth,handlePrivateAdminHealth } from './epscie-health';
import { sendO2OLTelemetry } from './epscie-telemetry';
import { handleAdminRequest, handleAdminReportRequest } from './admin';
import { handleTokenAdminRequest } from './token-admin';
import { handleAnalyticsRequest } from './analytics';
import { handleGameAppEvent, handleGameAppStats, handleGameAppFaults } from './games-apps';
import { handleAdminMfaRequest, enforceAdminMfa } from './admin-mfa';
import { handleFeatureUsageRequest, handlePresencePing } from './feature-usage';
import { handleLoveNoteEntitlementRequest } from './love-note-entitlements';
import { handleLoveNoteLibraryRequest } from './love-note-library';
import { handleDateIdeaLibraryRequest } from './date-idea-library';
import { handleBillingPlanChangeRequest } from './billing-plan-change';
import { handleLaunchAuthRequest } from './launch-auth';
import { handleInviteRequest } from './invites';
import { handleProfessionalSignup } from './professional-signup';
import { handleSpecialProfileRequest } from './onboarding';
import { handleMemberOnboarding } from './member-onboarding';
import { handleProfileMediaRequest } from './profile-media';
import { handleGoalsRequest } from './goals';
import { handleCalendarRequest } from './calendar';
import { handleDateIdeasRequest } from './date-ideas';
import { handleMemoriesRequest } from './memories';
import { handleJournalsRequest } from './journals';
import { handleBuddiesRequest } from './buddies';
import { handleMilestonesRequest } from './milestones';
import { handlePresenceRequest } from './presence';
import { handleStoriesRequest } from './stories';
import { handleCommunitiesRequest } from './communities';
import { handleChatRequest } from './chat';
import { handleCommunityChatRequest } from './community-chat';
import { handleVotingRequest } from './voting';
import { handleBillingRequest } from './billing';
import { handleEngagementRequest } from './engagement';
import { handleReviewsRequest } from './reviews';
import { handleConsentsRequest } from './consents';
import { saveConsentGate } from './save-consent-gate';
import { handleContestsRequest } from './contests';
import { handleAiRequest } from './ai';
import { enforceApiEntitlement } from './api-entitlements';
import { enforceLaunchIdentity } from './identity-gate';
import { handleLaunchReadinessRequest } from './launch-readiness';
import { handleSuggestionsRequest } from './suggestions';
import { handleSupportChatRequest } from './support-chat';
import { handlePhoneVerificationRequest } from './phone-verification';
import { handleGameAccessRequest, handleGameFileRequest } from './game-access';
import { handleGameAdminRequest } from './game-admin';
import { handleFoundingPerksRequest } from './founding-perks';
import { handleWhatShouldTheyDoRequest } from './what-should-they-do';
import { handleWorldWhatSayYouRequest } from './world-what-say-you';
import { handleReportProblemRequest } from './report-problem';
import { handleEmailListRequest } from './email-list';
import { handleEmailListWeeklyRequest, maybeRunWeeklyDateEmailForToday } from './email-list-weekly';
import { handleDateIdeaBonusRequest } from './date-idea-bonus';
import { handleSuggestQuestionRequest } from './suggest-question';
import { epscieTelemetryConfigured, buildO2OLTelemetry } from './epscie-telemetry';
import { handleLikeMindedRequest } from './like-minded';
import { handleStudioMediaRequest } from './studio-media';
import { handleRelationshipArticleRequest } from './article-library';
import { handleO2OLTokenRequest } from './o2ol-tokens';
import { handleTwilioMessagingWebhook } from './twilio-webhooks';
import { handleTikTokRequest } from './tiktok';


const SOCIAL_PAGE_META = {
  '/': {
    image:'/assets/o2ol-hero.png',
    en:['One2OneLove','Love. Grow. Evolve. Together. Practical tools, community and support for healthier relationships.'],
    es:['One2OneLove','Ama. Crece. Evoluciona. Juntos. Herramientas, comunidad y apoyo para relaciones más saludables.'],
    fr:['One2OneLove','Aimez. Grandissez. Évoluez. Ensemble. Outils, communauté et soutien pour des relations plus saines.'],
    it:['One2OneLove','Ama. Cresci. Evolvi. Insieme. Strumenti, comunità e supporto per relazioni più sane.'],
    de:['One2OneLove','Lieben. Wachsen. Entwickeln. Gemeinsam. Tools, Community und Unterstützung für gesündere Beziehungen.'],
  },
  '/home': null,
  '/lovenotes': {
    image:'/assets/o2ol-hero.png',
    en:['Love Notes | One2OneLove','Create and share meaningful Love Notes for appreciation, affection and encouragement.'],
    es:['Notas de Amor | One2OneLove','Crea y comparte Notas de Amor para expresar aprecio, afecto y ánimo.'],
    fr:["Notes d’Amour | One2OneLove","Créez et partagez des Notes d’Amour pour exprimer appréciation, affection et encouragement."],
    it:["Note d’Amore | One2OneLove","Crea e condividi Note d’Amore per esprimere apprezzamento, affetto e incoraggiamento."],
    de:['Liebesbotschaften | One2OneLove','Erstellen und teilen Sie Liebesbotschaften für Wertschätzung, Zuneigung und Ermutigung.'],
  },
  '/dateideas': {
    image:'/assets/o2ol-hero.png',
    en:['Date Ideas | One2OneLove','Discover meaningful date ideas and new ways to spend quality time together.'],
    es:['Ideas para Citas | One2OneLove','Descubre ideas para citas y nuevas formas de disfrutar tiempo de calidad juntos.'],
    fr:['Idées de Rendez-vous | One2OneLove','Découvrez des idées de rendez-vous et de nouvelles façons de passer du temps ensemble.'],
    it:['Idee per Appuntamenti | One2OneLove','Scopri idee per appuntamenti e nuovi modi per trascorrere tempo di qualità insieme.'],
    de:['Date-Ideen | One2OneLove','Entdecken Sie Date-Ideen und neue Möglichkeiten für gemeinsame Qualitätszeit.'],
  },
  '/lgbtqsupport': {
    image:'/assets/o2ol-hero.png',
    en:['LGBTQ+ Support | One2OneLove','Inclusive relationship support, resources and community for LGBTQ+ people and couples.'],
    es:['Apoyo LGBTQ+ | One2OneLove','Apoyo, recursos y comunidad inclusivos para personas y parejas LGBTQ+.'],
    fr:['Soutien LGBTQ+ | One2OneLove','Soutien relationnel, ressources et communauté inclusifs pour les personnes et couples LGBTQ+.'],
    it:['Supporto LGBTQ+ | One2OneLove','Supporto relazionale, risorse e comunità inclusive per persone e coppie LGBTQ+.'],
    de:['LGBTQ+ Unterstützung | One2OneLove','Inklusive Beziehungsunterstützung, Ressourcen und Community für LGBTQ+ Menschen und Paare.'],
  },
  '/couplesupport': {
    image:'/assets/o2ol-hero.png',
    en:['Relationship Support | One2OneLove','Practical relationship tools and support for stronger, healthier connections.'],
    es:['Apoyo para Relaciones | One2OneLove','Herramientas y apoyo práctico para relaciones más fuertes y saludables.'],
    fr:['Soutien Relationnel | One2OneLove','Outils et soutien pratiques pour des relations plus fortes et plus saines.'],
    it:['Supporto Relazionale | One2OneLove','Strumenti e supporto pratici per relazioni più forti e sane.'],
    de:['Beziehungsunterstützung | One2OneLove','Praktische Tools und Unterstützung für stärkere, gesündere Beziehungen.'],
  },
  '/podcastssupport': {
    image:'/assets/o2ol-hero.png',
    en:['Podcasts | One2OneLove','Explore relationship conversations, ideas and inspiration through One2OneLove podcasts.'],
    es:['Pódcasts | One2OneLove','Explora conversaciones, ideas e inspiración sobre relaciones en los pódcasts de One2OneLove.'],
    fr:['Podcasts | One2OneLove','Découvrez des conversations, idées et inspirations relationnelles avec les podcasts One2OneLove.'],
    it:['Podcast | One2OneLove','Scopri conversazioni, idee e ispirazione sulle relazioni con i podcast One2OneLove.'],
    de:['Podcasts | One2OneLove','Entdecken Sie Beziehungsgespräche, Ideen und Inspiration in den One2OneLove Podcasts.'],
  },
  '/o2olstudio': {
    image:'/assets/o2ol-hero.png',
    en:['O2OL Studio Show | One2OneLove','Watch O2OL Studio conversations about real relationship questions, featuring Bianca and the One2OneLove relationship experience.'],
    es:['O2OL Studio Show | One2OneLove','Mira conversaciones de O2OL Studio sobre preguntas reales de relaciones, con Bianca y la experiencia One2OneLove.'],
    fr:['O2OL Studio Show | One2OneLove','Regardez les conversations O2OL Studio autour de vraies questions relationnelles, avec Bianca et l’expérience One2OneLove.'],
    it:['O2OL Studio Show | One2OneLove','Guarda le conversazioni O2OL Studio su vere domande relazionali, con Bianca e l’esperienza One2OneLove.'],
    de:['O2OL Studio Show | One2OneLove','Sehen Sie O2OL-Studio-Gespräche über echte Beziehungsfragen mit Bianca und dem One2OneLove-Erlebnis.'],
  },
  '/professionals': {
    image:'/assets/o2ol-hero.png',
    en:['Therapists & Professionals | One2OneLove','The One2OneLove professional network is now on-boarding qualified relationship professionals.'],
    es:['Terapeutas y Profesionales | One2OneLove','La red profesional de One2OneLove está incorporando profesionales cualificados.'],
    fr:['Thérapeutes et Professionnels | One2OneLove','Le réseau professionnel One2OneLove recrute actuellement des professionnels qualifiés.'],
    it:['Terapeuti e Professionisti | One2OneLove','La rete professionale One2OneLove sta inserendo professionisti qualificati.'],
    de:['Therapeuten & Fachkräfte | One2OneLove','Das professionelle One2OneLove-Netzwerk nimmt derzeit qualifizierte Fachkräfte auf.'],
  },
};
SOCIAL_PAGE_META['/home'] = SOCIAL_PAGE_META['/'];

// RETIRED 2026-11-25 (all-free conversion): features that cost money per
// use are permanently off — the AI support chat, phone verification and
// Love Note SMS (Twilio), Credit/token purchases, and subscription
// billing. Their routes answer 410 so no code path can reach the
// providers or charge anyone. (Amora's AI coach chat left this list on
// 2026-12-19 by owner order — she is back, free; see worker/ai.ts.)
function retiredFeatureResponse() {
  return new Response(JSON.stringify({
    ok: false,
    error: {
      code: 'feature_retired',
      message: 'This feature has been retired. One2OneLove is now 100% free — no signup, no card, no Credit.',
    },
  }), {
    status: 410,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

function escapeHtmlMeta(value='') {
  return String(value).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

async function socialPageResponse(request, env, url) {
  if (!['GET','HEAD'].includes(request.method)) return null;
  const route=String(url.pathname||'/').toLowerCase().replace(/\/$/,'')||'/';
  const meta=SOCIAL_PAGE_META[route];
  if (!meta) return null;

  const assetResponse=await env.ASSETS.fetch(request);
  if (!assetResponse.ok || request.method==='HEAD') return assetResponse;
  const contentType=assetResponse.headers.get('content-type')||'';
  if (!contentType.includes('text/html')) return assetResponse;

  const requestedLang=String(url.searchParams.get('lang')||'en').toLowerCase();
  const lang=['en','es','fr','it','de'].includes(requestedLang)?requestedLang:'en';
  const pair=meta[lang]||meta.en;
  const title=pair[0];
  const description=pair[1];
  const canonical='https://one2onelove.com'+url.pathname+(lang!=='en'?('?lang='+encodeURIComponent(lang)):'');
  const image='https://one2onelove.com'+meta.image;

  let html=await assetResponse.text();
  html=html.replace(/<html lang="[^"]*">/i,'<html lang="'+lang+'">')
    .replace(/<title>[^<]*<\/title>/i,'<title>'+escapeHtmlMeta(title)+'</title>');

  const tags=
    '<meta name="description" content="'+escapeHtmlMeta(description)+'" />'+
    '<link rel="canonical" href="'+escapeHtmlMeta(canonical)+'" />'+
    '<meta property="og:type" content="website" />'+
    '<meta property="og:site_name" content="One2OneLove" />'+
    '<meta property="og:title" content="'+escapeHtmlMeta(title)+'" />'+
    '<meta property="og:description" content="'+escapeHtmlMeta(description)+'" />'+
    '<meta property="og:url" content="'+escapeHtmlMeta(canonical)+'" />'+
    '<meta property="og:image" content="'+escapeHtmlMeta(image)+'" />'+
    '<meta property="og:image:width" content="1200" />'+
    '<meta property="og:image:height" content="630" />'+
    '<meta property="og:image:alt" content="One2OneLove" />'+
    '<meta name="twitter:card" content="summary_large_image" />'+
    '<meta name="twitter:title" content="'+escapeHtmlMeta(title)+'" />'+
    '<meta name="twitter:description" content="'+escapeHtmlMeta(description)+'" />'+
    '<meta name="twitter:image" content="'+escapeHtmlMeta(image)+'" />';
  html=html.replace('</head>',tags+'</head>');
  const headers=new Headers(assetResponse.headers);
  headers.set('content-type','text/html; charset=utf-8');
  headers.set('cache-control','public, max-age=300');
  headers.delete('content-length');
  return new Response(html,{status:assetResponse.status,statusText:assetResponse.statusText,headers});
}

// Security response headers (SiteGuard fixes, 2026-10-16).
//
// The Content-Security-Policy is built from what the site actually loads:
//   - scripts: same origin only, plus 'unsafe-inline' — the index.html boot
//     watchdog and the game files (public/games-src/*.html) run inline
//     scripts, and Cloudflare's Web Analytics beacon origin is allowed.
//   - styles/fonts: the app imports Google Fonts (Dancing Script / Kalam /
//     Comic Neue) from Layout.jsx, so fonts.googleapis.com serves the CSS
//     and fonts.gstatic.com the font files. React inline styles require
//     'unsafe-inline' for styles.
//   - images/media: same origin, data:/blob:, and https: — member photos,
//     podcast artwork and episode audio can live on external https CDNs.
//   - frames: same origin (games) plus the LOVE SCRATCH GAME, which is
//     framed from https://play.one2onelove.com, plus the Apple Podcasts
//     embedded player, framed from https://embed.podcasts.apple.com.
//   - connections: same origin plus Cloudflare Web Analytics, plus the
//     iTunes lookup/search API (https://itunes.apple.com) that the podcast
//     player uses to resolve episode metadata and embed URLs.
//   - everything else (objects, base, forms, ancestors) is locked down.
// public/_headers carries the same two headers for asset-served responses
// that never reach this Worker; the helper below only sets a header when
// it is not already present, so the two layers never duplicate.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "connect-src 'self' https://static.cloudflareinsights.com https://itunes.apple.com",
  "frame-src 'self' https://play.one2onelove.com https://embed.podcasts.apple.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://checkout.stripe.com",
  "frame-ancestors 'self'",
].join('; ');
const STRICT_TRANSPORT_SECURITY = 'max-age=31536000; includeSubDomains';

function withSecurityHeaders(response, request) {
  try {
    const url = new URL(request.url);
    const headers = new Headers(response.headers);
    let touched = false;
    if (url.protocol === 'https:' && !headers.has('strict-transport-security')) {
      headers.set('strict-transport-security', STRICT_TRANSPORT_SECURITY);
      touched = true;
    }
    const contentType = headers.get('content-type') || '';
    if (contentType.includes('text/html') && !headers.has('content-security-policy')) {
      headers.set('content-security-policy', CONTENT_SECURITY_POLICY);
      touched = true;
    }
    if (!touched) return response;
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  } catch {
    return response;
  }
}

async function handleFetchV2(request, env, ctx) {
    const url = new URL(request.url);

    // HTTPS only (SiteGuard fix, 2026-10-16): plain HTTP upgrades to HTTPS
    // with a method-preserving 308 before anything else runs. The zone's
    // "Always Use HTTPS" setting covers asset-only paths that never reach
    // this Worker; this block covers every Worker-first route, and a www
    // HTTP request canonicalizes to the HTTPS apex in the same hop.
    if (url.protocol === 'http:') {
      url.protocol = 'https:';
      if (url.hostname === 'www.one2onelove.com') url.hostname = 'one2onelove.com';
      return Response.redirect(url.toString(), 308);
    }

    // One front door (owner session defect, 2026-10-12): the site used to
    // answer fully on BOTH one2onelove.com and www.one2onelove.com with
    // no redirect, while the auth proxy keeps session cookies host-only
    // (see copyAuthResponseHeaders in index.ts). A member signed in on
    // one host therefore looked signed OUT on the other — "logged out
    // again" whenever a link, email, or history entry crossed hosts.
    // www now canonicalizes to the apex with a 308 (method-preserving).
    if (url.hostname === 'www.one2onelove.com') {
      url.hostname = 'one2onelove.com';
      return Response.redirect(url.toString(), 308);
    }
    // Terms + Disclaimer acceptance is required before any member save/send.
    {
      const blocked = await saveConsentGate(request, env, url);
      if (blocked) return blocked;
    }
    // Preview-only external delivery guard: never place live payments, SMS or posts.
    // Amora's coach is exempt since her 2026-12-19 re-activation — her
    // prelaunch replies run on the prelaunch environment's own OpenAI
    // key, which is what preview verification is for. /api/ai/content
    // (AI Content Creator) stays blocked here and retired in ai.ts.
    if (env.O2OL_PRELAUNCH_NO_OUTBOUND === 'true' && request.method !== 'GET' &&
        (/^\/api\/(phone-verification|tiktok|sms|twilio|billing)(\/|$)/.test(url.pathname) ||
         url.pathname === '/api/ai/content' ||
         url.pathname === '/api/love-notes/send-sms')) {
      return new Response(JSON.stringify({ok:false,error:{code:'prelaunch_external_disabled',message:'External delivery is disabled in prelaunch.'}}),{status:503,headers:{'content-type':'application/json','cache-control':'no-store'}});
    }
    // Read-only readiness of the staged EPSCIE sender. No traffic ever leaves prelaunch.
    if (url.pathname === '/api/prelaunch/epscie-status') {
      if (env.O2OL_DEPLOYMENT_ENV !== 'prelaunch') return new Response('Not found',{status:404});
      if (request.method !== 'GET') return new Response('Method not allowed',{status:405});
      const sample=buildO2OLTelemetry(env);
      return new Response(JSON.stringify({
        ok:true,mode:'prelaunch-readiness',configured:epscieTelemetryConfigured(env),
        sendingEnabled:false,environment:sample.health.environment,
        sampleMetrics:sample.metrics.map(m=>m.metric_key),
      }),{headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
    }
    if (url.pathname === '/api/epscie/admin-health') return handlePrivateAdminHealth(request,env);

    // Founding Member Giveaway RETIRED 2026-11-25 (owner ruling,
    // 2026-11-25 12:40 CT: "no credit prizes or offers"). The giveaway
    // ran on signups + Game Credit + free SMS sends — all disabled — so
    // its API (hero, status, claim) answers 410 like the other retired
    // systems. The handler stays in worker/founding-perks.ts, and the
    // prefix is also listed in the retired block below; re-activation
    // is restoring this route. (This early return stays because the
    // route predates the retired block in this handler.)
    if (url.pathname.startsWith('/api/founding-perks/')) {
      return retiredFeatureResponse();
    }
    if (url.pathname.startsWith('/api/what-should-they-do/')) {
      return handleWhatShouldTheyDoRequest(request,env,url);
    }
    if (url.pathname.startsWith('/api/world-what-say-you/')) {
      return handleWorldWhatSayYouRequest(request,env,url);
    }

    if (url.pathname === '/api/health') {
      return withDatabaseHealth(request, env, (req, bindings) => baseWorker.fetch(req, bindings));
    }

    // Game-app download tracking (2026-12-15): anonymous counters only.
    // The event beacon is public by design (counts, no personal data);
    // the stats readout is admin-gated exactly like the other admin APIs.
    if (url.pathname === '/api/games-apps/event') {
      return handleGameAppEvent(request, env);
    }
    if (url.pathname === '/api/games-apps/stats') {
      const gate = await enforceAdminMfa(request, env);
      if (gate) return gate;
      return handleGameAppStats(request, env);
    }

    if (url.pathname === '/api/articles/detail') {
      return handleRelationshipArticleRequest(request,env,url);
    }

    if (url.pathname.startsWith('/studio-media/') || url.pathname.startsWith('/api/studio/')) {
      const response = await handleStudioMediaRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/games-src/')) {
      const response = await handleGameFileRequest(request, env, url);
      if (response) return response;
    }

    // Serve SPA shell explicitly for legal and problem-report routes.
    if (['/privacypolicy','/termsofservice','/suggestions'].includes(url.pathname.toLowerCase())) {
      if (request.method !== 'GET' && request.method !== 'HEAD')
        return new Response('Method Not Allowed', { status: 405 });
      const root = new URL('/', url);
      const page = await env.ASSETS.fetch(new Request(root.toString(), { method: 'GET' }));
      if (!page.ok || !(page.headers.get('content-type')||'').includes('text/html'))
        return new Response('Application shell unavailable', { status: 503 });
      const headers = new Headers(page.headers);
      headers.set('cache-control', 'no-store');
      headers.delete('content-length');
      return new Response(request.method === 'HEAD' ? null : page.body, { status: 200, headers });
    }

    const socialPage = await socialPageResponse(request, env, url);
    if (socialPage) return socialPage;

    if (url.pathname === '/api/launch-readiness') {
      const response = await handleLaunchReadinessRequest(request, env, url);
      if (response) return response;
    }

    // Retired per-use-cost features (2026-11-25): refused before any
    // handler, gate, or provider call. The Stripe billing webhook is the
    // one exception — it stays live so legacy events still settle; it
    // spends nothing and sells nothing.
    //
    // Founding Member Giveaway (owner ruling, 2026-11-25 12:40 CT:
    // "no credit prizes or offers") is retired here too — its prefix
    // joins this block, and the earlier /api/founding-perks/ route in
    // this handler returns the same 410.
    //
    // Member system + Credit system (owner ruling, 2026-11-25 10:58 CT):
    // "There are NO MEMBERS or CREDIT SYSTEM in the 100% FREE. Keep them
    // disabled and I will re-activate them at a future date as needed."
    // Auth/session issuance, signup, member profiles and onboarding,
    // direct messages, Like Minded multiplayer, buddies, invites, and
    // the member personal-data APIs (journals, memories, milestones,
    // goals, calendar, custom date ideas) are therefore refused here
    // too. The handlers, schemas and data stay in place untouched —
    // re-activation is removing prefixes from this block. Guest mode is
    // the only mode: personal features run on the browser-local guest
    // store, and Chat Rooms / public Communities carry their own guest
    // paths below. Review writes are refused the same way (reading
    // reviews stays public).
    //
    // Amora coach RE-ACTIVATED (owner order, 2026-12-19: "Put her
    // back"): /api/ai is out of this block again. The coach runs free
    // for guests under the browser guest identity (see worker/ai.ts);
    // /api/ai/content (AI Content Creator / Love Note AI) stays retired
    // and answers 410 inside worker/ai.ts. The member and Credit
    // systems stay retired exactly as ruled above.
    if (
      url.pathname.startsWith('/api/support-chat') ||
      url.pathname.startsWith('/api/phone-verification') ||
      url.pathname.startsWith('/api/tokens') ||
      url.pathname === '/api/billing/change-plan' ||
      (url.pathname.startsWith('/api/billing') && url.pathname !== '/api/billing/webhook') ||
      url.pathname.startsWith('/api/auth') ||
      url.pathname.startsWith('/api/founding-perks') ||
      url.pathname.startsWith('/api/launch-signup') ||
      url.pathname.startsWith('/api/professional-signup') ||
      url.pathname.startsWith('/api/chat') ||
      url.pathname.startsWith('/api/like-minded') ||
      url.pathname.startsWith('/api/buddies') ||
      url.pathname.startsWith('/api/invites/') ||
      url.pathname.startsWith('/api/onboarding') ||
      url.pathname.startsWith('/api/profile') ||
      url.pathname.startsWith('/api/media/profile/') ||
      url.pathname.startsWith('/api/journals') ||
      url.pathname.startsWith('/api/memories') ||
      url.pathname.startsWith('/api/media/memories/') ||
      url.pathname.startsWith('/api/milestones') ||
      url.pathname.startsWith('/api/media/milestones/') ||
      url.pathname.startsWith('/api/goals') ||
      url.pathname.startsWith('/api/calendar-events') ||
      url.pathname.startsWith('/api/date-ideas') ||
      (url.pathname.startsWith('/api/reviews') && request.method !== 'GET' && request.method !== 'HEAD')
    ) {
      return retiredFeatureResponse();
    }

    if (url.pathname.startsWith('/api/phone-verification')) {
      const response = await handlePhoneVerificationRequest(request, env, url);
      if (response) return response;
    }

    // Twilio inbound messaging (STOP/START opt-outs) — signature-verified, no session.
    if (url.pathname === '/api/webhooks/twilio/messaging') {
      return handleTwilioMessagingWebhook(request, env);
    }

    // TikTok posting has its own verified-session + OAuth-state gates inside
    // the module (the OAuth callback is a cross-site top-level redirect).
    if (url.pathname.startsWith('/api/tiktok')) {
      const response = await handleTikTokRequest(request, env, url);
      if (response) return response;
    }

    // Token purchase/webhook/calibration has its own verified-member and Stripe-signature gates.
    if (url.pathname.startsWith('/api/tokens')) {
      const response = await handleO2OLTokenRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/token-admin')) {
      const gate = await enforceAdminMfa(request, env);
      if (gate) return gate;
      const response = await handleTokenAdminRequest(request, env, url);
      if (response) return response;
    }

    // The separate campaign Worker has only a read-only Hyperdrive binding.
    // Never pass session cookies, caller URLs or user-controlled headers into it.
    if (url.pathname === '/api/bonus-dates-2027') {
      const headers = {'content-type':'application/json; charset=utf-8','cache-control':'no-store'};
      if (request.method !== 'GET') return new Response(JSON.stringify({error:'Method not allowed'}),{status:405,headers});
      if (env.O2OL_DEPLOYMENT_ENV !== 'prelaunch' || env.O2OL_PRELAUNCH_NO_OUTBOUND !== 'true' || env.BONUS_CAMPAIGN_ENABLED !== 'true' || !env.BONUS_CAMPAIGN_SERVICE) {
        return new Response(JSON.stringify({error:'Campaign unavailable'}),{status:503,headers});
      }
      try {
        return await env.BONUS_CAMPAIGN_SERVICE.fetch(new Request('https://campaign.internal/api/bonus-dates-2027',{method:'GET'}));
      } catch {
        return new Response(JSON.stringify({error:'Campaign temporarily unavailable'}),{status:503,headers});
      }
    }

    // Reserve the confidential campaign namespace. It must never fall through
    // to generic admin handlers or the legacy preview authentication bypass.
    // Enable only after the EPSCIE identity/device/MFA contract and protected
    // schedule service are verified end to end.
    if (url.pathname === '/api/admin/bonus-campaign' || url.pathname.startsWith('/api/admin/bonus-campaign/')) {
      const headers = {'content-type':'application/json; charset=utf-8','cache-control':'no-store'};
      if (request.method !== 'GET') return new Response(JSON.stringify({error:'Method not allowed'}),{status:405,headers});
      return new Response(JSON.stringify({error:'Secure campaign administration not activated'}),{status:503,headers});
    }

    // Passport and photo APIs are reserved, but cannot expose personal data until
    // the confirmed-subscriber authentication and private storage contract is verified.
    if (url.pathname === '/api/bonus-campaign/solo' || url.pathname.startsWith('/api/bonus-campaign/solo/') || url.pathname === '/api/bonus-campaign/membership' || url.pathname.startsWith('/api/bonus-campaign/membership/') || url.pathname === '/api/bonus-campaign/passport' || url.pathname.startsWith('/api/bonus-campaign/passport/') || url.pathname === '/api/bonus-campaign/experiences' || url.pathname.startsWith('/api/bonus-campaign/experiences/') || url.pathname === '/api/bonus-campaign/photos' || url.pathname.startsWith('/api/bonus-campaign/photos/')) {
      return new Response(JSON.stringify({ok:false,error:'Authenticated campaign participation not activated'}),{status:503,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
    }

    // Only the isolated, allowlisted test signup service may write campaign consent.
    if (url.pathname === '/api/bonus-campaign/early-access' || url.pathname.startsWith('/api/bonus-campaign/early-access/')) {
      return new Response(JSON.stringify({ok:false,error:request.method==='POST'?'Early access not activated':'POST required'}),{status:request.method==='POST'?503:405,headers:{'content-type':'application/json; charset=utf-8','cache-control':'private, no-store','referrer-policy':'no-referrer'}});
    }
    // Reserved subscriber lifecycle routes: no GET mutation, no activation before isolated credential verification.
    if (url.pathname === '/api/bonus-campaign/confirm' || url.pathname === '/api/bonus-campaign/unsubscribe') {
      return new Response(JSON.stringify({ok:false,error:request.method==='POST'?'Subscriber actions not activated':'POST required'}),{status:request.method==='POST'?503:405,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','referrer-policy':'no-referrer'}});
    }
    if (url.pathname === '/api/bonus-campaign/subscribe') {
      const headers = {'content-type':'application/json; charset=utf-8','cache-control':'no-store'};
      if (request.method !== 'POST') return new Response(JSON.stringify({ok:false}),{status:405,headers});
      if (env.O2OL_DEPLOYMENT_ENV !== 'prelaunch' || env.O2OL_PRELAUNCH_NO_OUTBOUND !== 'true' || env.BONUS_CAMPAIGN_TEST_SIGNUP_ENABLED !== 'true' || !env.BONUS_SIGNUP_SERVICE) return new Response(JSON.stringify({ok:false,error:'Registration unavailable'}),{status:503,headers});
      if(request.headers.get('origin')!==url.origin) return new Response(JSON.stringify({ok:false}),{status:403,headers});
      try {
        return await env.BONUS_SIGNUP_SERVICE.fetch(new Request('https://signup.internal/api/bonus-campaign/subscribe',{method:'POST',headers:{'content-type':request.headers.get('content-type')||''},body:request.body}));
      } catch { return new Response(JSON.stringify({ok:false,error:'Registration unavailable'}),{status:503,headers}); }
    }
    
    if (url.pathname.startsWith('/api/date-idea-library')) return handleDateIdeaLibraryRequest(request,env,url);

    if (url.pathname.startsWith('/api/love-note-library')) {
      return handleLoveNoteLibraryRequest(request,env,url);
    }

    if(url.pathname.startsWith('/api/invites/') || url.pathname.startsWith('/api/admin/invites/')) {
      const inviteResponse=await handleInviteRequest(request,env,url);
      if(inviteResponse)return inviteResponse;
    }

    const identityGate = await enforceLaunchIdentity(request, env, url);
    if (identityGate) return identityGate;

    const entitlementGate = await enforceApiEntitlement(request, env, url);
    if (entitlementGate) return entitlementGate;

    if (url.pathname.startsWith('/api/like-minded')) {
      const response = await handleLikeMindedRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/games/')) {
      const response = await handleGameAccessRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/love-notes/')) {
      const response = await handleLoveNoteEntitlementRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname === '/api/billing/change-plan') {
      const response = await handleBillingPlanChangeRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname === '/api/admin/report') {
      const response = await handleAdminReportRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/admin/mfa')) {
      const response = await handleAdminMfaRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/admin/game-')) {
      const gate = await enforceAdminMfa(request, env);
      if (gate) return gate;
      const response = await handleGameAdminRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname === '/api/admin/analytics') {
      const gate = await enforceAdminMfa(request, env);
      if (gate) return gate;
      const response = await handleAnalyticsRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname === '/api/admin/games-apps-stats') {
      const gate = await enforceAdminMfa(request, env);
      if (gate) return gate;
      return handleGameAppStats(request, env);
    }

    if (url.pathname === '/api/admin/games-apps-faults') {
      const gate = await enforceAdminMfa(request, env);
      if (gate) return gate;
      return handleGameAppFaults(request, env);
    }

    if (url.pathname.startsWith('/api/admin')) {
      const gate = await enforceAdminMfa(request, env);
      if (gate) return gate;
      const response = await handleAdminRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname === '/api/feature-usage' || url.pathname === '/api/interaction-events') {
      const response = await handleFeatureUsageRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname === '/api/site-presence/ping') {
      const response = await handlePresencePing(request, env);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/ai')) {
      const response = await handleAiRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/launch-signup')) {
      const response = await handleLaunchAuthRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname === '/api/professional-signup') {
      const response = await handleProfessionalSignup(request, env, url);
      if (response) return response;
    }

    if (url.pathname === '/api/report-problem') {
      const response = await handleReportProblemRequest(request, env, url);
      if (response) return response;
    }

    // Guest email-list signup for the 52 Dates in 52 Weeks Challenge
    // (owner order 2026-12-27). Public by design — no account or session:
    // subscribe (double opt-in), confirm and unsubscribe links.
    if (url.pathname.startsWith('/api/email-list/')) {
      const response = await handleEmailListRequest(request, env, url);
      if (response) return response;
      // Weekly date-idea send: token-gated run trigger + run records
      // (owner approved the mailing system 2026-12-28).
      const weeklyResponse = await handleEmailListWeeklyRequest(request, env, url);
      if (weeklyResponse) return weeklyResponse;
    }

    // Bonus Date Ideas (owner design 2026-12-28): public list serves
    // published bonuses only; create/publish are token-gated.
    if (url.pathname.startsWith('/api/date-idea-bonus')) {
      const response = await handleDateIdeaBonusRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname === '/api/suggest-question') {
      const response = await handleSuggestQuestionRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/suggestions')) {
      const response = await handleSuggestionsRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/support-chat')) {
      const response = await handleSupportChatRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/reviews')) {
      const response = await handleReviewsRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/consents')) {
      const response = await handleConsentsRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/contests')) {
      const response = await handleContestsRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/engagement')) {
      const response = await handleEngagementRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/billing')) {
      const response = await handleBillingRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/community-chat')) {
      const response = await handleCommunityChatRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/voting')) {
      const response = await handleVotingRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/chat')) {
      const response = await handleChatRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/communities')) {
      const response = await handleCommunitiesRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/stories')) {
      const response = await handleStoriesRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/presence')) {
      const response = await handlePresenceRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/milestones') || url.pathname.startsWith('/api/media/milestones/')) {
      const response = await handleMilestonesRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/buddies')) {
      const response = await handleBuddiesRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/journals')) {
      const response = await handleJournalsRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/calendar-events')) {
      const response = await handleCalendarRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/date-ideas')) {
      const response = await handleDateIdeasRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/memories') || url.pathname.startsWith('/api/media/memories/')) {
      const response = await handleMemoriesRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/goals')) {
      const response = await handleGoalsRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname === '/api/profile/photo' || url.pathname.startsWith('/api/media/profile/')) {
      const response = await handleProfileMediaRequest(request, env, url);
      if (response) return response;
    }

    if (url.pathname === '/api/onboarding/member') {
      const response = await handleMemberOnboarding(request, env, url);
      if (response) return response;
    }

    if (url.pathname.startsWith('/api/onboarding/') || url.pathname.startsWith('/api/profiles/')) {
      const response = await handleSpecialProfileRequest(request, env, url);
      if (response) return response;
    }

    return baseWorker.fetch(request, env, ctx);
}

export default {
  async fetch(request, env, ctx) {
    const response = await handleFetchV2(request, env, ctx);
    return withSecurityHeaders(response, request);
  },

  async scheduled(controller, env, ctx) {
    // Weekly date-idea email (52 Dates challenge): the runner itself
    // honors O2OL_PRELAUNCH_NO_OUTBOUND — in prelaunch it records what
    // WOULD have been sent instead of sending — so it runs before the
    // prelaunch early return below. It only acts on a campaign Monday.
    ctx.waitUntil(
      maybeRunWeeklyDateEmailForToday(env, 'https://one2onelove.com')
        .catch(() => console.error('O2OL weekly date-email run failed')),
    );
    if (env.O2OL_PRELAUNCH_NO_OUTBOUND === 'true') return;
    // The separately staged aggregate telemetry pipeline is wired but remains disabled in prelaunch.
    if (String(env.O2OL_EPSCIE_ENABLED || '').toLowerCase() === 'true') {
      ctx.waitUntil(sendO2OLTelemetry(env).catch(() => console.error('O2OL aggregate telemetry delivery failed')));
    }
    if(new Date(controller.scheduledTime || Date.now()).getUTCMinutes()%5===0){
      ctx.waitUntil(sendProductionSiteHealth(env).catch(()=>console.error('O2OL production health report delivery failed')));
    }
    return baseWorker.scheduled(controller, env, ctx);
  },
};
