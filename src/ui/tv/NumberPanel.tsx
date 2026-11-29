import { Show } from 'solid-js';
import styles from './NumberPanel.module.css';

/** What the viewer typed with the remote's number keys (`CANAL 12_`), or why it went nowhere. */
export function NumberPanel(props: { typing: string | null; missing: number | null }) {
  return (
    <div aria-live="polite" class={styles.panel} classList={{ [styles.hidden as string]: props.typing === null && props.missing === null }} data-testid="number-panel">
      <Show when={props.typing !== null} fallback={props.missing !== null ? `No existe el canal ${props.missing}` : null}>
        Canal {props.typing}
        <span class={styles.cursor}>_</span>
      </Show>
    </div>
  );
}
