import styles from './VtlLogo.module.css';

/** The VTL letters as paths (IBM Plex Mono Bold), so the logo never depends on a font. Same drawing as docs/design/logo.svg. */
const LETTERS =
  'M26 68 19.71 44.27H25.38L28.17 56.34L29.57 63.17H29.84L31.27 56.34L34.09 44.27H39.49L33.2 68ZM52.55 48.45V68H47.45V48.45H40.62V44.27H59.38V48.45ZM63.33 68V44.27H68.46V63.82H78.66V68Z';

/**
 * The logo (guia-visual.md, Marca): a small Panel with the amber "live" dot, the VTL letters and an amber bar.
 * Drawn here at its full design, from 96 px up; smaller sizes have simpler variants (public/favicon.svg).
 */
export function VtlLogo(props: { size: number }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 100 100" aria-hidden="true" class={styles.logo}>
      <rect width="100" height="100" rx="22" class={styles.panel} />
      <rect x="5" y="5" width="90" height="90" rx="18" class={styles.line} />
      <g transform="translate(0.5 -12.6)">
        <circle cx="75" cy="34.3" r="4" class={styles.amber} />
        <path d={LETTERS} transform="translate(0.29 0)" class={styles.letters} />
        <rect x="20" y="76" width="59" height="5" rx="2.5" class={styles.amber} />
      </g>
    </svg>
  );
}
