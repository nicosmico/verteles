import type { Channel } from '../../domain/playlist/channel';
import type { RemoteKey } from '../../domain/remote/remoteKey';
import { createFocusMap } from '../focus/focusMap';
import { scrollToShow } from '../list/window';

export type SettingsAction = 'none' | 'back' | 'close' | 'refresh' | { unhide: Channel };

/** The entries of Ajustes, top to bottom. */
export const SETTINGS_ENTRIES = ['hidden', 'refresh', 'about'] as const;

export interface SettingsView {
  /** The menu, the Canales ocultos to give back, or Acerca de. */
  screen: 'menu' | 'hidden' | 'about';
  /** Focused row of the menu or of the hidden Channels. */
  focused: number;
  /** The hidden Channels of the Lista activa, in the Lista's order. */
  hidden: Channel[];
  /** First visible row of the hidden Channels. */
  first: number;
}

/**
 * Ajustes without the DOM: a menu (Canales ocultos, Actualizar listas ahora, Acerca de) and the views behind it,
 * each a vertical list over the focus map (ADR-0008). ◀ is one step back (a view, then the menu, then the
 * Selector); Back closes everything.
 */
export function createSettingsModel(options: { hidden: Channel[]; visibleRows: number }) {
  let hidden = options.hidden;
  let screen: SettingsView['screen'] = 'menu';
  let first = 0;
  const focus = createFocusMap<'menu' | 'hidden'>({
    start: 'menu',
    zones: { menu: { count: SETTINGS_ENTRIES.length }, hidden: { count: hidden.length } },
  });

  const keepInView = () => {
    first = scrollToShow({ focused: focus.indexIn('hidden'), first, visibleRows: options.visibleRows });
  };
  const unhide = (index: number): SettingsAction => {
    const channel = hidden[index];
    return channel ? { unhide: channel } : 'none';
  };

  const model = {
    view: (): SettingsView => ({ screen, focused: focus.indexIn(screen === 'hidden' ? 'hidden' : 'menu'), hidden, first }),

    /** A Channel was given back: focus stays on the same row, or on the last one. */
    setHidden(next: Channel[]) {
      hidden = next;
      focus.setCount('hidden', next.length);
      first = Math.min(first, Math.max(next.length - options.visibleRows, 0));
      keepInView();
    },

    /** Pointer: the wheel scrolls the hidden Channels, leaving focus where it is. */
    scrollBy(rows: number) {
      first = Math.min(Math.max(first + rows, 0), Math.max(hidden.length - options.visibleRows, 0));
    },

    /** Pointer: focus follows the hovered row. */
    focusRow(index: number) {
      if (screen !== 'about') focus.focus(screen === 'hidden' ? 'hidden' : 'menu', index);
    },

    /** Pointer: the entry of the menu picked. */
    pickEntry(index: number, refreshing = false): SettingsAction {
      focus.focus('menu', index);
      return model.press('Ok', refreshing);
    },

    /** Pointer: the Channel to give back at this row. */
    pickHidden: unhide,

    /** `refreshing`: Actualizar listas ahora is running, so OK on it does nothing. */
    press(key: RemoteKey, refreshing = false): SettingsAction {
      if (key === 'Back') return 'close';
      if (key === 'Left') {
        if (screen === 'menu') return 'back';
        screen = 'menu';
        focus.focus('menu', focus.indexIn('menu'));
        return 'none';
      }
      if (screen === 'about') return 'none';
      if (key === 'Up' || key === 'Down') {
        focus.press(key);
        if (screen === 'hidden') keepInView();
        return 'none';
      }
      if (key !== 'Ok') return 'none';
      if (screen === 'hidden') return unhide(focus.indexIn('hidden'));
      const entry = SETTINGS_ENTRIES[focus.indexIn('menu')];
      if (entry === 'refresh') return refreshing ? 'none' : 'refresh';
      screen = entry === 'about' ? 'about' : 'hidden';
      if (screen === 'hidden') {
        focus.focus('hidden', 0);
        first = 0;
      }
      return 'none';
    },
  };
  return model;
}
