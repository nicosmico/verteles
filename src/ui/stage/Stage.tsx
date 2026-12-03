import { createSignal, onCleanup, type ParentProps } from 'solid-js';
import styles from './Stage.module.css';
import { shouldRefit, type Viewport } from './refit';

/** Landscape (TV, computer, phone on its side): the 1920×1080 canvas the TV uses. */
const LANDSCAPE_WIDTH = 1920;
const LANDSCAPE_HEIGHT = 1080;
/** Portrait (phone held upright): a narrower canvas, so text stays readable once scaled. */
const PORTRAIT_WIDTH = 720;

interface Layout {
  orientation: 'landscape' | 'portrait';
  width: number;
  height: number;
  transform: string;
}

/**
 * A fixed-size canvas scaled to fit the window. On TVs the window is 1920×1080,
 * so the scale is 1 and nothing moves. Screens style themselves per orientation
 * through `[data-orientation]`. Window size is read only on resize, never while
 * handling keys. Its viewport is what goes full screen with the video (`data-fullscreen-root`), so the
 * canvas keeps its scale and the Controls, Banner and Selector come along.
 */
export function Stage(props: ParentProps) {
  const [layout, setLayout] = createSignal(fit());
  let fitted: Viewport = { width: window.innerWidth, height: window.innerHeight };

  const refit = () => {
    fitted = { width: window.innerWidth, height: window.innerHeight };
    setLayout(fit());
  };
  const onResize = () => {
    const next = { width: window.innerWidth, height: window.innerHeight };
    // Tizen build only: the TV's keyboard covers the bottom half instead of shrinking the app.
    const inputFocused = !__POINTER_UI__ && isTextField(document.activeElement);
    if (shouldRefit({ previous: fitted, next, inputFocused, keyboardOverlay: !__POINTER_UI__ })) refit();
  };
  // The field lost focus (the keyboard is closing): fit to whatever size the window has now.
  const onFocusOut = () => {
    if (!__POINTER_UI__) setTimeout(() => (fitted.height !== window.innerHeight || fitted.width !== window.innerWidth) && !isTextField(document.activeElement) && refit(), 0);
  };
  window.addEventListener('resize', onResize);
  window.addEventListener('focusout', onFocusOut);
  onCleanup(() => {
    window.removeEventListener('resize', onResize);
    window.removeEventListener('focusout', onFocusOut);
  });

  return (
    <div data-viewport data-fullscreen-root class={styles.viewport}>
      <div
        data-stage
        data-orientation={layout().orientation}
        class={styles.stage}
        style={{ width: `${layout().width}px`, height: `${layout().height}px`, transform: layout().transform }}
      >
        {props.children}
      </div>
    </div>
  );
}

function isTextField(element: Element | null): boolean {
  return !!element && (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA');
}

function fit(): Layout {
  const { innerWidth: w, innerHeight: h } = window;
  if (h > w) {
    const scale = w / PORTRAIT_WIDTH;
    return { orientation: 'portrait', width: PORTRAIT_WIDTH, height: Math.round(h / scale), transform: `scale(${scale})` };
  }
  const scale = Math.min(w / LANDSCAPE_WIDTH, h / LANDSCAPE_HEIGHT);
  const x = (w - LANDSCAPE_WIDTH * scale) / 2;
  const y = (h - LANDSCAPE_HEIGHT * scale) / 2;
  return {
    orientation: 'landscape',
    width: LANDSCAPE_WIDTH,
    height: LANDSCAPE_HEIGHT,
    transform: `translate(${x}px, ${y}px) scale(${scale})`,
  };
}
