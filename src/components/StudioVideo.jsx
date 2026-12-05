import { useLayoutEffect, useRef } from 'react';

// A Studio video must never continue after its owner unmounts, and
// starting an episode pauses every other Studio player in this document.
export default function StudioVideo({ onPlay, ...props }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const media = ref.current;
    if (!media) return;
    const stop = () => media.pause();
    window.addEventListener('pagehide', stop);
    return () => {
      window.removeEventListener('pagehide', stop);
      stop();
    };
  }, []);
  const play = (event) => {
    const active = event.currentTarget;
    document.querySelectorAll('video[data-o2ol-studio-player]').forEach((other) => {
      if (other !== active && !other.paused) other.pause();
    });
    onPlay?.(event);
  };
  return <video {...props} ref={ref} data-o2ol-studio-player="true" onPlay={play} />;
}
