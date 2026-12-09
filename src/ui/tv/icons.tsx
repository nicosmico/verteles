// Drawn, not typed: the fonts carry no ▲ or ▼.

/** ▲ or, with `down`, ▼. On the phone and pointer UI ▼ is Siguiente and ▲ is Anterior, the way the list moves. */
export function Arrow(props: { down?: boolean }) {
  return (
    <svg width="20" height="16" viewBox="0 0 20 16" aria-hidden="true">
      <path d={props.down ? 'M2 3h16L10 14z' : 'M2 13h16L10 2z'} fill="currentColor" />
    </svg>
  );
}

export function UpDownArrows() {
  return (
    <svg width="18" height="28" viewBox="0 0 18 28" aria-hidden="true">
      <path d="M1 12h16L9 1z M1 16h16L9 27z" fill="currentColor" />
    </svg>
  );
}

/** Four corners pointing out, or in (`exit`) when already in full screen. */
export function FullscreenIcon(props: { exit?: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
      <path d={props.exit ? 'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6' : 'M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6'} />
    </svg>
  );
}

/** A window with a small one floating in its corner: Ventana flotante. */
export function FloatingWindowIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M21 11V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6" />
      <rect x="13" y="13" width="8" height="6" rx="1" fill="currentColor" />
    </svg>
  );
}

/** A speaker with waves, or crossed out (`muted`). */
export function SoundIcon(props: { muted?: boolean }) {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      <path d={props.muted ? 'M16 9.5l5 5M21 9.5l-5 5' : 'M16 9a4.5 4.5 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11'} />
    </svg>
  );
}

/** ★ (a Favorito) or, unless `filled`, its outline. */
export function Star(props: { filled?: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill={props.filled ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" stroke-linejoin="round">
      <path d="M12 2.8l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.7l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z" />
    </svg>
  );
}

/** ✕: closes the Selector. */
export function CloseIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
      <path d="M5 5l14 14M19 5L5 19" />
    </svg>
  );
}

/** Three rows with their bullets: the Canales button. */
export function ChannelsIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
      <path d="M9 6h12M9 12h12M9 18h12M3.5 6h.01M3.5 12h.01M3.5 18h.01" />
    </svg>
  );
}

/** ◀▶: moving between columns. */
export function LeftRightArrows() {
  return (
    <svg width="28" height="18" viewBox="0 0 28 18" aria-hidden="true">
      <path d="M12 1v16L1 9z M16 1v16l11-8z" fill="currentColor" />
    </svg>
  );
}

/** ▶: opens Opciones del canal. */
export function RightArrow() {
  return (
    <svg width="14" height="18" viewBox="0 0 14 18" aria-hidden="true">
      <path d="M1 1v16l12-8z" fill="currentColor" />
    </svg>
  );
}

/** ◀: steps back (closes Opciones del canal, goes to the Grupos). */
export function LeftArrow() {
  return (
    <svg width="14" height="18" viewBox="0 0 14 18" aria-hidden="true">
      <path d="M13 1v16L1 9z" fill="currentColor" />
    </svg>
  );
}

/** A circle with a bar across: Ocultar canal. */
export function HideIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M5.6 5.6l12.8 12.8" />
    </svg>
  );
}

/** Two arrows that cross: Probar otra fuente. */
export function SwapIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 7h3c4 0 6 10 11 10h4M18 14l3 3-3 3" />
      <path d="M3 17h3c4 0 6-10 11-10h4M18 4l3 3-3 3" />
    </svg>
  );
}

/** Three dots: the options of a row (pointer and touch). */
export function MoreIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <circle cx="5" cy="12" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
    </svg>
  );
}
