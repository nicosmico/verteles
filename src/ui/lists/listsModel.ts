import type { SavedPlaylist } from '../../domain/playlist/library';
import type { RemoteKey } from '../../domain/remote/remoteKey';
import { createFocusMap } from '../focus/focusMap';

export type ListsAction = 'none' | 'back' | 'close' | 'explore' | 'url' | { activate: string } | { refresh: string } | { remove: string };

/** The options of a Lista (▶ on its row): Actualizar, and Eliminar unless it is the last Lista. */
export interface OptionsView {
  listId: string;
  /** 0 Actualizar, 1 Eliminar. */
  focused: 0 | 1;
  canDelete: boolean;
}

/** The full-panel confirmation of Eliminar; opens on Cancelar. */
export interface ConfirmView {
  listId: string;
  focused: 'remove' | 'cancel';
}

export interface ListsView {
  /** Rows: the saved Listas, then Explorar listas and Agregar por URL when there is room. */
  rows: number;
  focused: number;
  options: OptionsView | null;
  confirm: ConfirmView | null;
}

/**
 * Mis Listas without the DOM: one column over the focus map (ADR-0008), with the options of a Lista and
 * the confirmation of Eliminar as two steps on top of it. Opens on the Lista activa (or on `focusId`).
 */
export function createListsModel(options: { playlists: readonly SavedPlaylist[]; activeId: string; canAdd: boolean; focusId?: string }) {
  const { playlists, canAdd } = options;
  const rows = playlists.length + (canAdd ? 2 : 0);
  const focus = createFocusMap<'rows'>({ start: 'rows', zones: { rows: { count: rows } } });
  const start = playlists.findIndex((p) => p.id === (options.focusId ?? options.activeId));
  focus.remember('rows', Math.max(start, 0));

  let menu: OptionsView | null = null;
  let confirm: ConfirmView | null = null;
  const canDelete = playlists.length > 1;
  /** The entries after the Listas: Explorar listas first, then Agregar por URL. */
  const entryAt = (index: number): ListsAction => {
    if (!canAdd) return 'none';
    if (index === playlists.length) return 'explore';
    return index === playlists.length + 1 ? 'url' : 'none';
  };

  const pressInConfirm = (key: RemoteKey, current: ConfirmView): ListsAction => {
    // Back is Cancelar: a destructive question never closes everything, it goes back to the Listas.
    if (key === 'Back') return ((confirm = null), (menu = null), 'none');
    // The buttons sit side by side, [Eliminar] [Cancelar]: ◀ ▶ move between them (Up and Down too).
    if (key === 'Up' || key === 'Down') confirm = { ...current, focused: current.focused === 'cancel' ? 'remove' : 'cancel' };
    else if (key === 'Left') confirm = { ...current, focused: 'remove' };
    else if (key === 'Right') confirm = { ...current, focused: 'cancel' };
    else if (key === 'Ok') {
      confirm = null;
      menu = null;
      // Back on the Listas, where the row says it is being deleted.
      if (current.focused === 'remove') return { remove: current.listId };
    }
    return 'none';
  };

  const pressInOptions = (key: RemoteKey, current: OptionsView): ListsAction => {
    if (key === 'Back') return 'close';
    if (key === 'Left') return ((menu = null), 'none');
    if (key === 'Up') menu = { ...current, focused: 0 };
    else if (key === 'Down') menu = { ...current, focused: canDelete ? 1 : 0 };
    else if (key === 'Ok') {
      if (current.focused === 0) {
        menu = null;
        return { refresh: current.listId };
      }
      confirm = { listId: current.listId, focused: 'cancel' };
    }
    return 'none';
  };

  return {
    view: (): ListsView => ({ rows, focused: focus.indexIn('rows'), options: menu, confirm }),

    /** Pointer: focus follows the hovered row. */
    focusRow: (index: number) => focus.focus('rows', index),

    /** `busy`: a Lista is opening, updating or being deleted, so its options stay closed. */
    press(key: RemoteKey, busy = false): ListsAction {
      if (confirm) return pressInConfirm(key, confirm);
      if (menu) return pressInOptions(key, menu);
      if (key === 'Back') return 'close';
      if (key === 'Left') return 'back';
      if (key === 'Up' || key === 'Down') {
        focus.press(key);
        return 'none';
      }
      const chosen = playlists[focus.indexIn('rows')];
      if (key === 'Right') {
        if (chosen && !busy) menu = { listId: chosen.id, focused: 0, canDelete };
        return 'none';
      }
      if (key !== 'Ok') return 'none';
      return chosen ? { activate: chosen.id } : entryAt(focus.indexIn('rows'));
    },

    /** Pointer: opens the options of the Lista at `index` (the two entries have none). */
    openOptions(index: number) {
      const chosen = playlists[index];
      if (!chosen) return;
      confirm = null;
      focus.focus('rows', index);
      menu = { listId: chosen.id, focused: 0, canDelete };
    },

    /** Pointer: closes the options, or the confirmation, leaving the Listas as they are. */
    closeOptions() {
      menu = null;
      confirm = null;
    },

    /** Pointer: the option picked, 0 Actualizar or 1 Eliminar (which asks first, and is not offered for the last Lista). */
    pickOption(index: number): ListsAction {
      const open = menu;
      if (!open) return 'none';
      if (index === 0) {
        menu = null;
        return { refresh: open.listId };
      }
      if (index === 1 && open.canDelete) confirm = { listId: open.listId, focused: 'cancel' };
      return 'none';
    },

    /** Pointer: the answer to the confirmation of Eliminar. */
    pickConfirm(answer: 'remove' | 'cancel'): ListsAction {
      const open = confirm;
      confirm = null;
      menu = null;
      return open && answer === 'remove' ? { remove: open.listId } : 'none';
    },

    /** The action of a row picked with the pointer. */
    pick(index: number): ListsAction {
      menu = null;
      confirm = null;
      const chosen = playlists[index];
      if (chosen) return { activate: chosen.id };
      return entryAt(index);
    },
  };
}
