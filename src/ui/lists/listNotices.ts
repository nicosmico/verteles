import type { RefreshResult } from '../playlist/refreshPlaylist';

export interface Notice {
  tone: 'ok' | 'error';
  text: string;
}

/** How an Actualizar ended; for a Lista that changed, how many Channels it has now. */
export type RefreshReport = { status: 'same' } | { status: 'updated'; channels: number } | Extract<RefreshResult, { status: 'failed' }>;

const KEPT = 'Se mantiene la copia anterior.';

/** What Mis Listas says when Actualizar ends: a failure always says the Lista was left as it was; a cancelled one says nothing. */
export function refreshNotice(result: RefreshReport): Notice | null {
  switch (result.status) {
    case 'same':
      return { tone: 'ok', text: 'Ya está al día' };
    case 'updated':
      return { tone: 'ok', text: `Lista actualizada · ${result.channels} ${result.channels === 1 ? 'canal' : 'canales'}` };
    case 'failed':
      switch (result.reason) {
        case 'cancelled':
          return null;
        case 'not-m3u':
          return { tone: 'error', text: `No se pudo actualizar: el archivo ya no es una lista M3U. ${KEPT}` };
        case 'too-large':
          return { tone: 'error', text: `No se pudo actualizar: la lista es demasiado grande. ${KEPT}` };
        default:
          return { tone: 'error', text: `No se pudo actualizar la lista. Revisa tu conexión. ${KEPT}` };
      }
  }
}

/** The confirmation of Eliminar: the Favoritos sentence is left out when there are none. */
export function deleteQuestion(name: string, favorites: number): { title: string; detail: string | null } {
  const detail =
    favorites === 0 ? null : `Se quitar${favorites === 1 ? 'á 1 Favorito' : `án ${favorites} Favoritos`} de esta lista.`;
  return { title: `¿Eliminar ${name}?`, detail };
}

/** How Eliminar ended. `favorites` went with the Lista; `nowActive` is the Lista activa afterwards. */
export type RemoveOutcome =
  | { ok: true; wasActive: boolean; favorites: number; nowActive: string }
  | { ok: false; reason: 'last' | 'unknown' | 'open-failed' | 'superseded' };

/** What Mis Listas says once a Lista is gone. */
export function removedNotice(name: string, outcome: Extract<RemoveOutcome, { ok: true }>): Notice {
  return { tone: 'ok', text: outcome.wasActive ? `${name} eliminada · Ahora ves ${outcome.nowActive}` : `${name} eliminada` };
}
