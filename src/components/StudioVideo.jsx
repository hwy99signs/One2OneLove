import { useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

// Keep exact media instances, including ones being removed from the DOM.
const players = new Set();
let activePlayer = null;

function pausePlayer(media) {
  media.pause();
  if (activePlayer === media) activePlayer = null;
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
      stop();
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
