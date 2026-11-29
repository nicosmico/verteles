import type { JSX } from 'solid-js';
import styles from './KeyCap.module.css';

/** A remote key in an on-screen legend (OK, Back, ▲▼): its name or icon inside a thin rounded border, like a key cap. */
export function KeyCap(props: { children: JSX.Element }) {
  return <kbd class={styles.keyCap}>{props.children}</kbd>;
}
