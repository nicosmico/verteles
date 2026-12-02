import { CloseIcon, LeftArrow } from '../tv/icons';
import styles from './Lists.module.css';

/** ‹ in the header of a full-panel view: one step back (pointer and touch; the remote has ◀). */
export function BackButton(props: { onBack(): void }) {
  return (
    <button type="button" tabIndex={-1} class={styles.headerButton} aria-label="Volver" title="Volver" onClick={() => props.onBack()}>
      <LeftArrow />
    </button>
  );
}

/** ✕ in the header of a full-panel view: closes everything and leaves the video (Back on the remote). */
export function CloseButton(props: { onClose(): void }) {
  return (
    <button type="button" tabIndex={-1} class={styles.headerButton} aria-label="Cerrar" title="Cerrar" onClick={() => props.onClose()}>
      <CloseIcon />
    </button>
  );
}
