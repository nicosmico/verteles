export interface Viewport {
  width: number;
  height: number;
}

/**
 * Whether the Stage refits to a new window size. On a TV, the on-screen keyboard shrinks the window's
 * height while a text field has focus; refitting would shrink the whole app into the middle while the
 * video layer stays full-size, so the Stage keeps its last scale until the field loses focus or the
 * window is full size again. Elsewhere it always refits.
 */
export function shouldRefit(options: { previous: Viewport; next: Viewport; inputFocused: boolean; keyboardOverlay: boolean }): boolean {
  const { previous, next, inputFocused, keyboardOverlay } = options;
  if (!keyboardOverlay || !inputFocused) return true;
  return !(next.width === previous.width && next.height < previous.height);
}
