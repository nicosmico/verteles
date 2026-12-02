import { proposeName } from '../../domain/playlist/name';
import type { RemoteKey } from '../../domain/remote/remoteKey';

export type FormFocus = 'catalog' | 'url' | 'name' | 'add' | 'cancel';

export interface FormError {
  title: string;
  detail: string;
  /** The field to outline in red. */
  field: 'url' | 'name';
}

export interface FormView {
  focus: FormFocus;
  url: string;
  name: string;
  /** The Lista is downloading: Agregar says DESCARGANDO… and does not submit again. */
  busy: boolean;
  error: FormError | null;
}

export type FormAction = 'none' | 'submit' | 'cancel' | 'catalog';

/**
 * Agregar lista without the DOM: the URL and the name (proposed from the URL
 * until the viewer edits it), where focus is, and what a key does. Focus is
 * explicit (ADR-0008): Listas sugeridas por país sits above the URL; Down walks URL → Nombre → Agregar, Right and Left
 * switch between Agregar and Cancelar.
 *
 * `enterAdvances`: on a keyboard OK (Enter) in a field goes on to the next
 * one; on a TV it is left to the field, because it opens the TV's keyboard.
 */
export function createAddFormModel(options: { enterAdvances: boolean }) {
  let focus: FormFocus = 'url';
  let url = '';
  let name = '';
  let nameEdited = false;
  let busy = false;
  let error: FormError | null = null;

  return {
    view: (): FormView => ({ focus, url, name, busy, error }),

    setUrl(value: string) {
      url = value;
      if (!nameEdited) name = proposeName(value);
      error = null;
    },

    setName(value: string) {
      name = value;
      // From the first edit the name is the viewer's, even emptied; saving falls back to the proposal.
      nameEdited = true;
      error = null;
    },

    /** Pointer and DOM focus: focus is now on this control. */
    focusOn(next: FormFocus) {
      focus = next;
    },

    start() {
      busy = true;
      error = null;
    },

    /** The download or the Lista failed: say why, and leave focus on Agregar to try again. */
    fail(next: FormError) {
      busy = false;
      error = next;
      focus = 'add';
    },

    press(key: RemoteKey): FormAction {
      if (key === 'Back') return 'cancel';
      if (key === 'Ok') return pressOk();
      if (key === 'Down') focus = focus === 'catalog' ? 'url' : focus === 'url' ? 'name' : focus === 'name' ? 'add' : focus;
      else if (key === 'Up') focus = focus === 'add' || focus === 'cancel' ? 'name' : focus === 'name' ? 'url' : focus === 'url' ? 'catalog' : focus;
      else if (key === 'Right' && focus === 'add') focus = 'cancel';
      else if (key === 'Left' && focus === 'cancel') focus = 'add';
      return 'none';
    },
  };

  function pressOk(): FormAction {
    if (focus === 'catalog') return 'catalog';
    if (focus === 'cancel') return 'cancel';
    if (focus === 'add') return busy ? 'none' : 'submit';
    if (!options.enterAdvances) return 'none';
    if (focus === 'url') {
      focus = 'name';
      return 'none';
    }
    return busy ? 'none' : 'submit';
  }
}
