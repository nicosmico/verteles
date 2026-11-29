import { Show } from 'solid-js';
import type { createFullscreen } from '../input/fullscreen';
import styles from './Controls.module.css';
import { Arrow, ChannelsIcon, FullscreenIcon, SoundIcon } from './icons';

interface Props {
  /** Shown: the mouse moved, or a tap asked for them. */
  visible: boolean;
  onPrevious(): void;
  onNext(): void;
  /** Opens the Selector de canales. */
  onChannels(): void;
  fullscreen: ReturnType<typeof createFullscreen>;
  /** Silent, whether the browser blocked the sound or the viewer muted it. */
  muted: boolean;
  onToggleSound(): void;
}

/**
 * Controls over the video for the pointer and touch input modes (ADR-0012):
 * Canales, ▲▼, sound and full screen. The remote has no buttons. Held upright, a phone
 * has its Anterior/Siguiente buttons and its list of Channels under the video, so
 * here only sound and full screen stay.
 */
export function Controls(props: Props) {
  const fullscreenLabel = () => (props.fullscreen.active() ? 'Salir de pantalla completa' : 'Pantalla completa');
  const soundLabel = () => (props.muted ? 'Activar sonido' : 'Silenciar');
  return (
    <div class={styles.bar} classList={{ [styles.hidden as string]: !props.visible }} data-testid="controls">
      <button type="button" tabIndex={-1} class={styles.channelsButton} aria-label="Canales" title="Canales" onClick={props.onChannels}>
        <ChannelsIcon />
      </button>
      <div class={styles.zap}>
        <button type="button" tabIndex={-1} aria-label="Canal anterior" title="Canal anterior" onClick={props.onPrevious}>
          <Arrow down />
        </button>
        <button type="button" tabIndex={-1} aria-label="Canal siguiente" title="Canal siguiente" onClick={props.onNext}>
          <Arrow />
        </button>
      </div>
      <button type="button" tabIndex={-1} aria-label={soundLabel()} title={soundLabel()} data-sound-toggle onClick={props.onToggleSound}>
        <SoundIcon muted={props.muted} />
      </button>
      <Show when={props.fullscreen.supported}>
        <button
          type="button"
          tabIndex={-1}
          aria-label={fullscreenLabel()}
          title={fullscreenLabel()}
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
