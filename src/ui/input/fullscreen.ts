import { createSignal, onCleanup } from 'solid-js';

/**
 * Full screen through the Fullscreen API, on the whole page so the controls
 * stay with the video. `supported` is false where the API is missing (iPhone
 * only allows it on a `<video>`), and the button is then not drawn.
 */
export function createFullscreen() {
  const supported = typeof document.documentElement.requestFullscreen === 'function' && document.fullscreenEnabled !== false;
  const [active, setActive] = createSignal(!!document.fullscreenElement);

  const onChange = () => setActive(!!document.fullscreenElement);
  document.addEventListener('fullscreenchange', onChange);
  onCleanup(() => document.removeEventListener('fullscreenchange', onChange));

  return {
    supported,
    active,
    toggle() {
      const done = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
      // The browser may refuse (no user gesture, a policy): nothing to do about it.
      done.catch(() => {});
    },
  };
}
