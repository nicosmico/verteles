import type { PlayerEvent } from '../../domain/playback/tuner';
import type { Player } from '../types';
import type { SamsungGlobals } from './samsung';
import { watchForHome } from './homeResume';
import { read } from './systemInfo';

/**
 * Samsung AVPlay: hardware playback on a video plane behind the web page, so
 * the page must stay transparent where the video shows. The `<object>` marks
 * where AVPlay draws; coordinates use the app's 1920×1080 resolution.
 */
export function createTizenPlayer(container: HTMLElement): Player {
  const surface = document.createElement('object');
  surface.setAttribute('type', 'application/avplayer');
  surface.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  container.appendChild(surface);

  const avplay = () => (window as SamsungGlobals).webapis?.avplay;
  // Each load gets an id; callbacks from an older load are dropped.
  let currentLoad = 0;

  const reset = () => {
    read(() => avplay()?.stop());
    read(() => avplay()?.close());
  };

  // True from load() until the app's own stop(): what Home releases and the return brings back.
  let tuned = false;
  const returnListeners = new Set<() => void>();

  const stop = () => {
    tuned = false;
    currentLoad++;
    reset();
  };

  // Home leaves the video plane black: release AVPlay while hidden, and ask for a re-tune on return.
  const stopWatchingHome = watchForHome({
    document,
    isTuned: () => tuned,
    release() {
      currentLoad++; // Whatever the released load still reports is stale.
      reset();
    },
    retune: () => returnListeners.forEach((listener) => listener()),
  });

  return {
    load(url, onEvent) {
      tuned = true;
      const load = ++currentLoad;
      const emit = (event: PlayerEvent) => load === currentLoad && onEvent(event);
      const av = avplay();
      if (!av) return emit('error');
      reset();
      try {
        av.open(url);
        av.setDisplayRect(0, 0, 1920, 1080);
        av.setDisplayMethod('PLAYER_DISPLAY_MODE_LETTER_BOX');
        let shownFrame = false;
        av.setListener({
          // The first playback-time tick is the closest AVPlay gets to "first frame shown".
          oncurrentplaytime: () => {
            if (shownFrame) return;
            shownFrame = true;
            emit('playing');
          },
          // AVPlay's buffering callbacks: Cargando… while it waits for data, back to live when it has it.
          onbufferingstart: () => shownFrame && emit('stalled'),
          onbufferingcomplete: () => shownFrame && emit('playing'),
          onerror: () => emit('error'),
          onstreamcompleted: () => emit('error'),
        });
        av.prepareAsync(
          () => load === currentLoad && read(() => av.play()),
          () => emit('error'),
        );
      } catch {
        emit('error');
      }
    },
    stop,
    // AVPlay is never muted by a browser policy, and a TV has its own mute key.
    onReturn(listener) {
      returnListeners.add(listener);
      return () => returnListeners.delete(listener);
    },
    onSoundBlockedChange: () => () => {},
    setMuted() {},
    destroy() {
      stopWatchingHome();
      stop();
      surface.remove();
    },
  };
}
