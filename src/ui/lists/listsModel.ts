import type { SavedPlaylist } from '../../domain/playlist/library';
import type { RemoteKey } from '../../domain/remote/remoteKey';
import { createFocusMap } from '../focus/focusMap';

export type ListsAction = 'none' | 'back' | 'close' | 'add' | { activate: string };

export interface ListsView {
  /** Rows: the saved Listas, then + Agregar lista when there is room. */
  rows: number;
  focused: number;
}

/** Mis Listas without the DOM: one column over the focus map (ADR-0008). Opens on the Lista activa. */
export function createListsModel(options: { playlists: readonly SavedPlaylist[]; activeId: string; canAdd: boolean }) {
  const { playlists, canAdd } = options;
  const rows = playlists.length + (canAdd ? 1 : 0);
  const focus = createFocusMap<'rows'>({ start: 'rows', zones: { rows: { count: rows } } });
  focus.remember('rows', Math.max(playlists.findIndex((p) => p.id === options.activeId), 0));

  return {
    view: (): ListsView => ({ rows, focused: focus.indexIn('rows') }),

    /** Pointer: focus follows the hovered row. */
    focusRow: (index: number) => focus.focus('rows', index),

    press(key: RemoteKey): ListsAction {
      if (key === 'Back') return 'close';
      if (key === 'Left') return 'back';
      if (key === 'Up' || key === 'Down') {
        focus.press(key);
        return 'none';
      }
      if (key !== 'Ok') return 'none';
      const at = focus.indexIn('rows');
      const chosen = playlists[at];
      return chosen ? { activate: chosen.id } : 'add';
    },

    /** The action of a row picked with the pointer. */
    pick(index: number): ListsAction {
      const chosen = playlists[index];
      if (chosen) return { activate: chosen.id };
      return canAdd && index === playlists.length ? 'add' : 'none';
    },
  };
}
