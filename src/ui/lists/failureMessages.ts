import type { NewDownloadFailure } from '../playlist/downloadNewPlaylist';
import type { FormError } from './addFormModel';

export type AddFailure = 'empty' | 'invalid' | 'duplicate' | 'full' | NewDownloadFailure;
/** How opening a saved Lista ended: a superseded one was replaced or cancelled and shows nothing. */
export type ActivateOutcome = 'opened' | 'failed' | 'superseded';
export type AddOutcome = { ok: true } | { ok: false; reason: AddFailure };

/** What Agregar lista says when it cannot add the Lista: never a word about CORS or networks (ADR-0004). */
export function failureMessage(reason: AddFailure): FormError {
  switch (reason) {
    case 'empty':
      return { title: 'Escribe la dirección de la lista', detail: 'Pega o escribe la URL del archivo M3U.', field: 'url' };
    case 'invalid':
      return { title: 'La dirección no es válida', detail: 'Debe empezar con http:// o https://.', field: 'url' };
    case 'duplicate':
      return { title: 'Esa lista ya está agregada', detail: 'Elígela en Mis Listas.', field: 'url' };
    case 'full':
      return { title: 'Ya tienes 10 listas', detail: 'Ese es el máximo.', field: 'url' };
    case 'not-m3u':
      return { title: 'El archivo no es una lista M3U', detail: 'La dirección responde, pero no trae canales. Revisa que sea una lista .m3u.', field: 'url' };
    case 'too-large':
      return { title: 'La lista es demasiado grande', detail: 'El máximo es 10 MB.', field: 'url' };
    case 'download':
    case 'not-found':
    case 'cancelled':
      return { title: 'No se pudo descargar la lista', detail: 'Revisa la dirección o tu conexión e inténtalo de nuevo.', field: 'url' };
  }
}
