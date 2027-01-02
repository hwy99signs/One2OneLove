import { useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

// Keep exact media instances, including ones being removed from the DOM.
const players = new Set();
// Elements the navigation stop muted; restored if the element is
// legitimately played again afterwards (see claimPlayback).
const navMuted = new WeakSet();
let activePlayer = null;

function pausePlayer(media) {
  try { media.pause(); } catch { /* element already gone */ }
  if (activePlayer === media) activePlayer = null;
}

function stopAllPlayers() {
  for (const media of players) {
    // Mute as well as pause: pausing alone can leave a short tail of
    // already-decoded audio draining through the output pipeline after
    // the page has changed — the brief bleed heard on the next page.
    // Muting silences that tail the instant navigation starts.
    try {
      if (!media.muted) { media.muted = true; navMuted.add(media); }
    } catch { /* element already gone */ }
    pausePlayer(media);
  }
}

// Stop every Studio player the moment the URL changes — before React
// re-renders or unmounts anything — so no audio can trail into the next
// page while the old page is still being torn down.
let lastHref = typeof window !== 'undefined' ? window.location.href : '';
if (typeof window !== 'undefined' && !window.__o2olStudioNavGuard) {
  window.__o2olStudioNavGuard = true;
  for (const method of ['pushState', 'replaceState']) {
    const original = window.history[method];
    window.history[method] = function (...args) {
      const result = original.apply(this, args);
      if (window.location.href !== lastHref) {
        lastHref = window.location.href;
        stopAllPlayers();
      }
      return result;
    };
  }
  window.addEventListener('popstate', () => {
    lastHref = window.location.href;
    stopAllPlayers();
  });
  window.addEventListener('hashchange', stopAllPlayers);
  // Stop playback the instant a navigation link is pressed — before the
  // click completes or the route changes — so no audio can trail into
  // the next page or into a measurement window that straddles the click.
  // Runs on pointerdown for mouse/touch and on click for keyboard
  // activation (Enter fires click with no pointerdown). Links that do
  // not navigate this tab (new tab, download, modified click) are left
  // alone so playback is never stopped for a page the visitor stays on.
  const stopForLink = (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const target = event.target;
    const link = target && target.closest ? target.closest('a[href]') : null;
    if (!link) return;
    if (link.target && link.target !== '_self') return;
    if (link.hasAttribute('download')) return;
    let url;
    try { url = new URL(link.href, window.location.href); } catch { return; }
    if (url.origin === window.location.origin && url.pathname !== window.location.pathname) {
      stopAllPlayers();
    }
  };
  document.addEventListener('pointerdown', stopForLink, true);
  document.addEventListener('click', stopForLink, true);
}

export default function StudioVideo({ onPlay, ...props }) {
  const ref = useRef(null);
  const { pathname, search, key } = useLocation();

  useLayoutEffect(() => {
    const media = ref.current;
    if (!media) return;
    players.add(media);

    const claimPlayback = () => {
      // Ignore stale queued events from a video already paused by a newer one.
      if (media.paused || !players.has(media)) return;
      // If the navigation stop muted this element and it is now being
      // played again on purpose, hand its sound back.
      if (navMuted.has(media)) {
        try { media.muted = false; } catch { /* element already gone */ }
        navMuted.delete(media);
      }
      activePlayer = media;
      for (const other of players) {
        if (other !== activePlayer) pausePlayer(other);
      }
    };
    const stop = () => pausePlayer(media);
    media.addEventListener('play', claimPlayback);
    media.addEventListener('playing', claimPlayback);
    window.addEventListener('pagehide', stop);
    return () => {
      media.removeEventListener('play', claimPlayback);
      media.removeEventListener('playing', claimPlayback);
      window.removeEventListener('pagehide', stop);
      players.delete(media);
      // Hard stop on unmount: pause, then detach the source so a removed
      // element cannot keep decoding audio in the background.
      pausePlayer(media);
      try {
        media.removeAttribute('src');
        media.querySelectorAll('source').forEach((s) => s.remove());
        media.load();
      } catch { /* element already gone */ }
    };
  }, []);

  // Also stop on navigation that reuses the same React component, such as
  // changing the selected episode in the URL or browser back/forward.
  useLayoutEffect(() => {
    const media = ref.current;
    return () => { if (media) pausePlayer(media); };
  }, [pathname, search, key, props.src]);

  return <video {...props} ref={ref} data-o2ol-studio-player="true" onPlay={onPlay} />;
}
