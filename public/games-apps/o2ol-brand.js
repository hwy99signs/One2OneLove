/* ============================================================================
   One2OneLove game apps — shared brand + tracking snippet.
   Loaded by every packaged game's install page and game page.

   === OWNER-APPROVAL TEXT — FIRST-LAUNCH DISCLAIMER (edit HERE only) ===
   This is the single place the disclaimer wording lives. It is shown once,
   on first launch, and the player must tap "I Accept" before first play.
   The acceptance is remembered on the device (localStorage) afterwards.
   ============================================================================ */
var O2OL_DISCLAIMER_TITLE = 'Before you play';
var O2OL_DISCLAIMER_TEXT = 'This game is provided free of charge for entertainment only, exactly as it is, "as-is". One2OneLove accepts no responsibility or liability in connection with this game or its use. By tapping "I Accept", you also confirm that you are 18 or older to follow links into One2OneLove.com.';
var O2OL_DISCLAIMER_BUTTON = 'I Accept';
var O2OL_SPLASH_LINE = 'Brought to you with the compliments of One2OneLove';
var O2OL_CREDIT_TEXT = 'Compliments of One2OneLove.com';
/* Age-barrier rule (owner, 2026-12-15): in-game links land on the games
   download page ONLY — never a deep link into One2OneLove platform areas.
   Anyone going further meets the site's own 18+ gates there. */
var O2OL_CREDIT_URL = 'https://one2onelove.com/games-apps/';
/* Owner-approved line (2026-12-15): sits beside the credit on the game's
   home/menu screen only, and points back to the games download page. */
var O2OL_MORE_TEXT = 'More free games at One2OneLove.com';
var O2OL_MORE_URL = 'https://one2onelove.com/games-apps/';
/* === END OWNER-APPROVAL TEXT === */

(function () {
  var script = document.currentScript;
  var GAME = script.getAttribute('data-game') || '';
  var MODE = script.getAttribute('data-mode') || 'landing'; // 'landing' | 'game'
  var LOGO = script.getAttribute('data-logo') || '../o2ol-logo.png';
  var ANCHOR = script.getAttribute('data-anchor') || '';
  var EVENT_URL = '/api/games-apps/event';
  var SOURCES = ['facebook', 'instagram', 'threads', 'pinterest', 'tiktok', 'site'];

  /* ---------- source attribution (?src=facebook etc., carried through) ---------- */
  function getSrc() {
    var fromUrl = null;
    try { fromUrl = new URLSearchParams(location.search).get('src'); } catch (e) {}
    if (fromUrl && SOURCES.indexOf(fromUrl.toLowerCase()) >= 0) {
      try { localStorage.setItem('o2ol_ga_src', fromUrl.toLowerCase()); } catch (e) {}
      return fromUrl.toLowerCase();
    }
    try { return localStorage.getItem('o2ol_ga_src') || 'site'; } catch (e) { return 'site'; }
  }
  var SRC = getSrc();

  /* ---------- anonymous counters: counts only, no personal data ---------- */
  function beacon(event) {
    if (!GAME) return;
    var payload = JSON.stringify({ game: GAME, event: event, src: SRC });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(EVENT_URL, new Blob([payload], { type: 'application/json' }))) return;
    } catch (e) {}
    try { fetch(EVENT_URL, { method: 'POST', body: payload, headers: { 'content-type': 'application/json' }, keepalive: true }).catch(function () {}); } catch (e) {}
  }

  /* ---------- service worker (offline play after install) ---------- */
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(function () {});
  }

  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }

  /* ---------- first open of the installed app ---------- */
  if (isStandalone()) {
    var openedKey = 'o2ol_ga_opened_' + GAME;
    try {
      if (!localStorage.getItem(openedKey)) { localStorage.setItem(openedKey, '1'); beacon('first_open'); }
    } catch (e) {}
  }

  /* ---------- install-page signals ---------- */
  if (MODE === 'landing') {
    beacon('view');
    var deferredPrompt = null;
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredPrompt = e; });
    window.addEventListener('appinstalled', function () { beacon('installed'); });
    var btn = document.getElementById('installBtn');
    if (btn) btn.addEventListener('click', function () {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(function (choice) {
          if (choice && choice.outcome === 'accepted') beacon('install_prompt_accepted');
          deferredPrompt = null;
        }).catch(function () {});
        return;
      }
      var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
      var help = document.getElementById(isIOS ? 'iosHelp' : 'androidHelp');
      if (help) help.style.display = 'block';
    });
  }

  /* ---------- splash (installed-app opens): logo + compliments line ---------- */
  function showSplash(done) {
    if (!isStandalone()) { if (done) done(); return; }
    var s = document.createElement('div');
    s.setAttribute('style', 'position:fixed;inset:0;background:#ffffff;z-index:99998;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;transition:opacity .35s;padding:24px;text-align:center');
    s.innerHTML = '<img src="' + LOGO + '" alt="One2OneLove" style="width:118px;height:118px">' +
      '<div style="font-family:system-ui,-apple-system,sans-serif;font-size:17px;color:#374151;max-width:320px;line-height:1.5">' + O2OL_SPLASH_LINE + '</div>';
    document.body.appendChild(s);
    setTimeout(function () {
      s.style.opacity = '0';
      setTimeout(function () { s.remove(); if (done) done(); }, 380);
    }, 1500);
  }

  /* ---------- first-launch disclaimer acceptance ---------- */
  function disclaimerAccepted() {
    try { return localStorage.getItem('o2ol_disclaimer_v1') === 'yes'; } catch (e) { return false; }
  }
  function showDisclaimer(after) {
    var d = document.createElement('div');
    d.setAttribute('style', 'position:fixed;inset:0;background:rgba(17,24,39,.93);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px');
    d.innerHTML = '<div style="background:#ffffff;border-radius:18px;max-width:420px;width:100%;padding:26px 24px;text-align:center;font-family:system-ui,-apple-system,sans-serif;color:#111827">' +
      '<img src="' + LOGO + '" alt="One2OneLove" style="width:64px;height:64px">' +
      '<h2 style="margin:12px 0 8px;font-size:21px">' + O2OL_DISCLAIMER_TITLE + '</h2>' +
      '<p style="margin:0 0 18px;font-size:15.5px;line-height:1.6;color:#374151">' + O2OL_DISCLAIMER_TEXT + '</p>' +
      '<button id="o2olAcceptBtn" style="background:#e84393;color:#fff;border:0;border-radius:12px;padding:14px 28px;font-size:17px;font-weight:800;cursor:pointer;width:100%">' + O2OL_DISCLAIMER_BUTTON + '</button></div>';
    document.body.appendChild(d);
    d.querySelector('#o2olAcceptBtn').addEventListener('click', function () {
      try { localStorage.setItem('o2ol_disclaimer_v1', 'yes'); } catch (e) {}
      d.remove();
      if (after) after();
    });
  }

  /* ---------- menu-screen credit line (game pages only; NOT during play) ----------
     The credit is placed INSIDE the game's own start/menu container, so it
     disappears with the menu when play begins. No overlay during gameplay. */
  function addCredit() {
    if (MODE !== 'game') return;
    var container = null;
    if (ANCHOR) {
      if (ANCHOR.indexOf('btn:') === 0) {
        var b = document.querySelector(ANCHOR.slice(4));
        if (b) { container = b; while (container.parentElement && container.parentElement !== document.body) container = container.parentElement; }
      } else {
        container = document.querySelector(ANCHOR);
      }
    }
    var pill = 'z-index:60;font-family:system-ui,-apple-system,sans-serif;font-size:12px;font-weight:600;color:#fff;background:rgba(17,24,39,.72);padding:5px 10px;border-radius:999px;text-decoration:none';
    var a = document.createElement('a');
    a.href = O2OL_CREDIT_URL; a.target = '_blank'; a.rel = 'noopener';
    a.textContent = O2OL_CREDIT_TEXT;
    var more = document.createElement('a');
    more.href = O2OL_MORE_URL; more.target = '_blank'; more.rel = 'noopener';
    more.textContent = O2OL_MORE_TEXT;
    if (container) {
      if (window.getComputedStyle(container).position === 'static') container.style.position = 'relative';
      a.setAttribute('style', 'position:absolute;right:10px;bottom:8px;' + pill);
      more.setAttribute('style', 'position:absolute;left:10px;bottom:8px;' + pill);
      container.appendChild(a);
      container.appendChild(more);
    } else {
      // Fallback: corner lines that remove themselves the moment play
      // starts (first tap anywhere else on the screen).
      a.setAttribute('style', 'position:fixed;right:10px;bottom:8px;' + pill);
      more.setAttribute('style', 'position:fixed;left:10px;bottom:8px;' + pill);
      document.body.appendChild(a);
      document.body.appendChild(more);
      document.addEventListener('pointerdown', function (e) { if (e.target !== a && e.target !== more) { a.remove(); more.remove(); } }, { once: true });
    }
  }

  function boot() {
    addCredit();
    if (!disclaimerAccepted()) showDisclaimer(function () { showSplash(); });
    else showSplash();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
