import type { CatalogEntry } from '../../domain/playlist/countryCatalog';
import type { RemoteKey } from '../../domain/remote/remoteKey';
import type { AddFailure } from './failureMessages';
import { createFocusMap } from '../focus/focusMap';
import { scrollToShow } from '../list/window';

export type CatalogAction = 'none' | 'back' | 'close' | { pick: CatalogEntry };

export interface CatalogView {
  focused: number;
  /** First visible row. */
  first: number;
}

/**
 * Explorar listas (the Listas sugeridas por país) without the DOM: one long column over the focus map (ADR-0008), scrolled as little as
 * possible. OK picks a country that is not added yet; ◀ is one step back (to Mis Listas), Back closes everything.
 */
export function createCatalogModel(options: { entries: readonly CatalogEntry[]; visibleRows: number }) {
  const { entries, visibleRows } = options;
  const focus = createFocusMap<'rows'>({ start: 'rows', zones: { rows: { count: entries.length } } });
  let first = 0;
  const keepInView = () => {
    first = scrollToShow({ focused: focus.indexIn('rows'), first, visibleRows });
  };
  const choose = (index: number): CatalogAction => {
    const chosen = entries[index];
    return chosen && !chosen.added ? { pick: chosen } : 'none';
  };

  return {
    view: (): CatalogView => ({ focused: focus.indexIn('rows'), first }),

    /** Pointer: focus follows the hovered row. */
    focusRow: (index: number) => focus.focus('rows', index),

    /** Pointer: the row tapped. */
    pick(index: number): CatalogAction {
      focus.focus('rows', index);
      return choose(index);
    },

    /** Pointer: the wheel scrolls the rows, leaving focus where it is. */
    scrollBy(rows: number) {
      first = Math.min(Math.max(first + rows, 0), Math.max(entries.length - visibleRows, 0));
    },

    press(key: RemoteKey): CatalogAction {
      if (key === 'Back') return 'close';
      if (key === 'Left') return 'back';
      if (key === 'Up' || key === 'Down') {
        focus.press(key);
        keepInView();
        return 'none';
      }
      return key === 'Ok' ? choose(focus.indexIn('rows')) : 'none';
    },
  };
}

/** What the catalog tells when a country could not be added. */
export function catalogProblem(reason: AddFailure): string {
  switch (reason) {
    case 'not-found':
    case 'not-m3u':
      return 'Este país no tiene canales en el catálogo';
    case 'full':
      return 'Ya tienes 10 listas. Ese es el máximo.';
    case 'duplicate':
      return 'Esa lista ya está agregada.';
    default:
      return 'No se pudo descargar la lista. Revisa tu conexión e inténtalo de nuevo.';
  }
}
