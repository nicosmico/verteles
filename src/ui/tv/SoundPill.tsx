import { createEffect, onCleanup, Show } from 'solid-js';
import styles from './SoundPill.module.css';

interface Props {
  /** Whether playback is silent because the browser blocked sound. */
  blocked: boolean;
  onUnmute(): void;
}

/**
 * "Toca para activar el sonido": shown while the browser keeps the video muted.
 * A tap or click anywhere, or any key, is the gesture that lets the sound in.
 */
export function SoundPill(props: Props) {
  createEffect(() => {
    if (!props.blocked) return;
    const unmute = (event: Event) => {
      // The bar's own sound button decides for itself; unmuting here too would toggle twice.
      if (event.target instanceof Element && event.target.closest('[data-sound-toggle]')) return;
      props.onUnmute();
    };
    // Capture phase: a gesture counts even if something else stops its propagation.
    window.addEventListener('pointerdown', unmute, true);
    window.addEventListener('keydown', unmute, true);
    onCleanup(() => {
      window.removeEventListener('pointerdown', unmute, true);
      window.removeEventListener('keydown', unmute, true);
    });
  });

  return (
    <div aria-live="polite" class={styles.pill} classList={{ [styles.hidden as string]: !props.blocked }} data-testid="sound-pill">
      <Show when={props.blocked}>
        <SpeakerOff />
        <span>Toca para activar el sonido</span>
      </Show>
    </div>
  );
}

function SpeakerOff() {
  return (
    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class={styles.icon}>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      <path d="M16 9.5l5 5M21 9.5l-5 5" />
    </svg>
  );
}
