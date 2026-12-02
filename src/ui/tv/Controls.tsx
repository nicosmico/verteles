import { Show } from 'solid-js';
import type { VideoPresentation } from '../../platform/types';
import styles from './Controls.module.css';
import { Arrow, ChannelsIcon, FloatingWindowIcon, FullscreenIcon, SoundIcon } from './icons';

interface Props {
  /** Shown: the mouse moved, or a tap asked for them. */
  visible: boolean;
  onPrevious(): void;
  onNext(): void;
  /** Opens the Selector de canales. */
  onChannels(): void;
  /** What the player can do with the video; null while it is not ready or when it can do none (a TV). */
  presentation: VideoPresentation | null;
  /** The video is in full screen. */
  fullscreenActive: boolean;
  /** The video is in the floating window. */
  floating: boolean;
  /** Silent, whether the browser blocked the sound or the viewer muted it. */
  muted: boolean;
  onToggleSound(): void;
}

/**
 * Controls over the video for the pointer and touch input modes (ADR-0012):
 * Canales, ▲▼, sound, Ventana flotante and full screen. The remote has no buttons. Held upright, a phone
 * has its ▲▼ and its list of Channels under the video (PortraitListBar), so
 * here only sound, Ventana flotante and full screen stay. Each is drawn only where the browser can do it.
 */
export function Controls(props: Props) {
  const fullscreenLabel = () => (props.fullscreenActive ? 'Salir de pantalla completa' : 'Pantalla completa');
  const soundLabel = () => (props.muted ? 'Activar sonido' : 'Silenciar');
  return (
    <div class={styles.bar} classList={{ [styles.hidden as string]: !props.visible }} data-testid="controls">
      <button type="button" tabIndex={-1} class={styles.channelsButton} aria-label="Canales" title="Canales" onClick={props.onChannels}>
        <ChannelsIcon />
      </button>
      <div class={styles.zap}>
        <button type="button" tabIndex={-1} aria-label="Canal anterior" title="Canal anterior" onClick={props.onPrevious}>
          <Arrow />
        </button>
        <button type="button" tabIndex={-1} aria-label="Canal siguiente" title="Canal siguiente" onClick={props.onNext}>
          <Arrow down />
        </button>
      </div>
      <button type="button" tabIndex={-1} aria-label={soundLabel()} title={soundLabel()} data-sound-toggle onClick={props.onToggleSound}>
        <SoundIcon muted={props.muted} />
      </button>
      <Show when={props.presentation?.features.pictureInPicture}>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Ventana flotante"
          title="Ventana flotante"
          aria-pressed={props.floating}
          onClick={() => props.presentation?.togglePictureInPicture()}
        >
          <FloatingWindowIcon />
        </button>
      </Show>
      <Show when={props.presentation?.features.videoFullscreen}>
        <button
          type="button"
          tabIndex={-1}
          aria-label={fullscreenLabel()}
          title={fullscreenLabel()}
          onClick={() => props.presentation?.toggleFullscreen()}
        >
          <FullscreenIcon exit={props.fullscreenActive} />
        </button>
      </Show>
    </div>
  );
}

/**
 * A phone held upright, under the Banner: LISTA: <nombre> ▾ (opens the Listas) on the left and the compact ▲
 * Anterior ▼ Siguiente on the right. Always there; the buttons are not big because the list of Channels is the way to choose.
 */
export function PortraitListBar(props: { listName: string; onLists(): void; onPrevious(): void; onNext(): void }) {
  return (
    <div class={styles.portraitZap}>
      <button type="button" tabIndex={-1} class={styles.listButton} aria-haspopup="dialog" onClick={props.onLists}>
        <span class={styles.listLabel}>
          Lista: <b>{props.listName}</b>
        </span>
        <Chevron />
      </button>
      <button type="button" tabIndex={-1} class={styles.step} aria-label="Canal anterior" title="Canal anterior" onClick={props.onPrevious}>
        <Arrow />
      </button>
      <button type="button" tabIndex={-1} class={`${styles.step} ${styles.primary}`} aria-label="Canal siguiente" title="Canal siguiente" onClick={props.onNext}>
        <Arrow down />
      </button>
    </div>
  );
}

function Chevron() {
  return (
    <svg width="20" height="12" viewBox="0 0 20 12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M2 2l8 8 8-8" />
    </svg>
  );
}
