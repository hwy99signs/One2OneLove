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

  /* ---------- "Report a problem" tab (owner order 2026-12-16) ----------
     Small tab on every game's main page. Opens a short form (game name
     prefilled) and POSTs to the One2OneLove report endpoint, which emails
     the report to the O2OL tech support inbox Muse monitors. Placement
     (owner standard, fixed 2026-12-16): the tab renders IN FLOW as its
     own right-aligned row — at the top of the menu/start container in
     game mode, at the top of the page on install pages — so it can never
     touch or cover any control at any scroll position. A fixed
     bottom-right pill failed the live phone-width visual pass on
     Scrabluko (it covered the setup dropdowns and the START button). */
  var REPORT_LABELS = { 'scrabluko': 'SCRABLUKO', 'pests': "PEST'S", 'i-thought-so': 'I Thought So!', 'pool-ping-pong': 'Pool Ping Pong' };
  var REPORT_URL = 'https://one2onelove.com/api/report-problem';
  function reportVisitorId() {
    try {
      var id = localStorage.getItem('o2ol_wstd_visitor_id');
      if (!id) {
        id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'visitor-' + Date.now() + '-' + Math.random().toString(36).slice(2, 14);
        localStorage.setItem('o2ol_wstd_visitor_id', id);
      }
      return id;
    } catch (e) { return 'visitor-' + Date.now() + '-000000000000'; }
  }
  function showReportPanel() {
    if (document.getElementById('o2olReportOverlay')) return;
    var label = REPORT_LABELS[GAME] || GAME;
    var overlay = document.createElement('div');
    overlay.id = 'o2olReportOverlay';
    overlay.setAttribute('style', 'position:fixed;inset:0;background:rgba(17,24,39,.88);z-index:99997;display:flex;align-items:center;justify-content:center;padding:18px;font-family:system-ui,-apple-system,sans-serif');
    overlay.innerHTML = '<div style="background:#ffffff;border-radius:18px;max-width:420px;width:100%;padding:24px 22px;color:#111827;max-height:92vh;overflow:auto">' +
      '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px">' +
      '<div><h2 style="margin:0;font-size:20px;color:#17345f">Report a problem</h2>' +
      '<p style="margin:4px 0 0;font-size:14px;color:#6b7280;font-weight:600">Game: ' + label + '</p></div>' +
      '<button id="o2olReportClose" aria-label="Close" style="background:#f3f4f6;border:0;border-radius:999px;width:36px;height:36px;font-size:18px;cursor:pointer;color:#4b5563;flex:none">×</button></div>' +
      '<div id="o2olReportForm">' +
      '<label style="display:block;margin-top:16px;font-size:14px;font-weight:700;color:#17345f">What went wrong?</label>' +
      '<textarea id="o2olReportMessage" rows="4" maxlength="2000" placeholder="Tell us what happened…" style="margin-top:6px;width:100%;box-sizing:border-box;border:1px solid #d1d5db;border-radius:12px;padding:10px 12px;font-size:16px;font-family:inherit"></textarea>' +
      '<label style="display:block;margin-top:12px;font-size:14px;font-weight:700;color:#17345f">Your email (optional, if you want a reply)</label>' +
      '<input id="o2olReportEmail" type="email" maxlength="320" placeholder="you@example.com" style="margin-top:6px;width:100%;box-sizing:border-box;border:1px solid #d1d5db;border-radius:12px;padding:10px 12px;font-size:16px;font-family:inherit">' +
      '<p id="o2olReportError" style="display:none;margin:12px 0 0;background:#fef2f2;color:#b91c1c;border-radius:10px;padding:8px 10px;font-size:14px;font-weight:600"></p>' +
      '<button id="o2olReportSend" style="margin-top:16px;background:#102f60;color:#fff;border:0;border-radius:12px;padding:13px 20px;font-size:16px;font-weight:800;cursor:pointer;width:100%">Send report</button>' +
      '</div>' +
      '<div id="o2olReportDone" style="display:none;text-align:center;padding:22px 0 8px">' +
      '<p style="margin:0;font-size:16px;font-weight:700;color:#17345f">Thank you — your report was sent to our tech support team.</p>' +
      '<button id="o2olReportDoneBtn" style="margin-top:18px;background:#102f60;color:#fff;border:0;border-radius:12px;padding:13px 20px;font-size:16px;font-weight:800;cursor:pointer;width:100%">Close</button>' +
      '</div></div>';
    document.body.appendChild(overlay);
    function close() { overlay.remove(); }
    overlay.querySelector('#o2olReportClose').addEventListener('click', close);
    overlay.querySelector('#o2olReportDoneBtn').addEventListener('click', close);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    overlay.querySelector('#o2olReportSend').addEventListener('click', function () {
      var msg = overlay.querySelector('#o2olReportMessage').value.trim();
      var email = overlay.querySelector('#o2olReportEmail').value.trim();
      var err = overlay.querySelector('#o2olReportError');
      var btn = overlay.querySelector('#o2olReportSend');
      function fail(text) { err.textContent = text; err.style.display = 'block'; btn.disabled = false; btn.textContent = 'Send report'; }
      if (msg.length < 10) { fail('Please describe the problem (at least 10 characters).'); return; }
      btn.disabled = true; btn.textContent = 'Sending…'; err.style.display = 'none';
      fetch(REPORT_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ game: GAME, message: msg, email: email || undefined, visitorId: reportVisitorId(), pageUrl: location.href })
      }).then(function (r) {
        return r.json().catch(function () { return null; }).then(function (payload) {
          if (!r.ok || !payload || !payload.ok) throw new Error((payload && payload.error && payload.error.message) || 'Your report could not be sent. Please try again.');
          overlay.querySelector('#o2olReportForm').style.display = 'none';
          overlay.querySelector('#o2olReportDone').style.display = 'block';
        });
      }).catch(function (e) { fail(e.message || 'Your report could not be sent. Please try again.'); });
    });
  }
  function addReportTab() {
    if (!REPORT_LABELS[GAME]) return;
    var tab = document.createElement('button');
    tab.type = 'button';
    tab.textContent = 'Report a problem';
    tab.addEventListener('click', showReportPanel);
    var pill = 'z-index:9000;font-family:system-ui,-apple-system,sans-serif;font-size:12px;font-weight:700;color:#fff;background:rgba(17,24,39,.8);padding:6px 11px;border-radius:999px;border:0;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.25)';
    if (MODE === 'game') {
      var container = null;
      if (ANCHOR) {
        if (ANCHOR.indexOf('btn:') === 0) {
          var b = document.querySelector(ANCHOR.slice(4));
          if (b) { container = b; while (container.parentElement && container.parentElement !== document.body) container = container.parentElement; }
        } else {
          container = document.querySelector(ANCHOR);
        }
      }
      if (container) {
        // In-flow row at the top of the menu/start container: the tab takes
        // its own space, clear of every menu control.
        tab.setAttribute('style', pill);
        var row = document.createElement('div');
        row.setAttribute('style', 'display:flex;justify-content:flex-end;padding:8px 10px 0;');
        row.appendChild(tab);
        container.insertBefore(row, container.firstChild);
      } else {
        // No menu container: transient fixed tab with safe edge offsets;
        // it removes itself the moment play starts (first tap elsewhere).
        tab.setAttribute('style', 'position:fixed;top:calc(12px + env(safe-area-inset-top,0px));right:16px;' + pill);
        document.body.appendChild(tab);
        document.addEventListener('pointerdown', function (e) { if (e.target !== tab) tab.remove(); }, { once: true });
      }
    } else {
      // Install page: in-flow row at the very top of the page.
      tab.setAttribute('style', pill);
      var lrow = document.createElement('div');
      lrow.setAttribute('style', 'display:flex;justify-content:flex-end;padding:10px 12px 0;');
      lrow.appendChild(tab);
      document.body.insertBefore(lrow, document.body.firstChild);
    }
  }

  function boot() {
    addCredit();
    addReportTab();
    if (!disclaimerAccepted()) showDisclaimer(function () { showSplash(); });
    else showSplash();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
