import { onMount } from 'solid-js';
import { VtlLogo } from '../brand/VtlLogo';
import styles from './StartupScreens.module.css';

/** The logo with the name (VERTELES, Big Shoulders) and the tagline in mono, as the guía visual draws the lockup. */
function Wordmark(props: { compact?: boolean }) {
  return (
    <div class={styles.wordmark} classList={{ [styles.compact as string]: props.compact }}>
      <VtlLogo size={props.compact ? 96 : 168} />
      <div class={styles.wordmarkText}>
        <span class={styles.name}>Verteles</span>
        <span class={styles.tagline}>TV en vivo</span>
      </div>
    </div>
  );
}

/** First launch: no saved Lista yet, waiting for the download. */
export function LoadingScreen() {
  return (
    <section class={styles.screen} aria-busy="true">
      <Wordmark />
      <div class={styles.dots} aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <p class={styles.message}>Cargando la Lista de Chile…</p>
    </section>
  );
}

export type LoadFailure = 'offline' | 'too-large' | 'invalid';

const FAILURE_MESSAGES: Record<LoadFailure, string> = {
  offline: 'No hay conexión a internet y todavía no hay una lista guardada. Revisa la red y vuelve a intentarlo.',
  'too-large': 'La lista es demasiado grande (máx. 10 MB).',
  invalid: 'El archivo no es una lista M3U.',
};

/** The Lista could not be loaded and none is saved: nothing to tune until a retry succeeds. */
export function LoadErrorScreen(props: { reason?: LoadFailure; onRetry(): void }) {
  let retry!: HTMLButtonElement;
  // The only action on screen: focused so OK on the remote (Enter) triggers it.
  onMount(() => retry.focus());

  return (
    <section class={styles.screen}>
      <Wordmark compact />
      <div class={styles.card}>
        <h1 class={styles.title}>No pudimos cargar los canales</h1>
        <p class={styles.message}>{FAILURE_MESSAGES[props.reason ?? 'offline']}</p>
        <button ref={retry} type="button" class={styles.retry} onClick={() => props.onRetry()}>
          Reintentar
        </button>
      </div>
    </section>
  );
}
