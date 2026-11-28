import { Show } from 'solid-js';
import type { createFullscreen } from '../input/fullscreen';
import styles from './Controls.module.css';
import { Arrow, FullscreenIcon } from './icons';

interface Props {
  /** Shown: the mouse moved, or a tap asked for them. */
  visible: boolean;
  onPrevious(): void;
  onNext(): void;
  fullscreen: ReturnType<typeof createFullscreen>;
}

/**
 * Controls over the video for the pointer and touch input modes (ADR-0012):
 * ▲▼ and full screen. The remote has no buttons. Held upright, a phone has
 * its Anterior/Siguiente buttons under the video, so here only full screen stays.
 */
export function Controls(props: Props) {
  return (
    <div class={styles.bar} classList={{ [styles.hidden as string]: !props.visible }} data-testid="controls">
      <div class={styles.zap}>
        <button type="button" tabIndex={-1} aria-label="Canal anterior" title="Canal anterior" onClick={props.onPrevious}>
          <Arrow down />
        </button>
        <button type="button" tabIndex={-1} aria-label="Canal siguiente" title="Canal siguiente" onClick={props.onNext}>
          <Arrow />
        </button>
      </div>
      <Show when={props.fullscreen.supported}>
        <button
          type="button"
          tabIndex={-1}
          aria-label={props.fullscreen.active() ? 'Salir de pantalla completa' : 'Pantalla completa'}
          title={props.fullscreen.active() ? 'Salir de pantalla completa' : 'Pantalla completa'}
          onClick={props.fullscreen.toggle}
        >
          <FullscreenIcon exit={props.fullscreen.active()} />
        </button>
      </Show>
    </div>
  );
}

/** A phone held upright: the big buttons under the Banner, always there. */
export function PortraitZap(props: { onPrevious(): void; onNext(): void }) {
  return (
    <div class={styles.portraitZap}>
      <button type="button" tabIndex={-1} aria-label="Canal anterior" onClick={props.onPrevious}>
        <Arrow down />
        Anterior
      </button>
      <button type="button" tabIndex={-1} aria-label="Canal siguiente" class={styles.primary} onClick={props.onNext}>
        <Arrow />
        Siguiente
      </button>
    </div>
  );
}
