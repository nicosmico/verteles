import { describe, expect, it } from 'vitest';
import type { SavedPlaylist } from '../../domain/playlist/library';
import { createListsModel } from './listsModel';

const playlist = (name: string): SavedPlaylist => ({ id: `https://x.com/${name}.m3u`, name, url: `https://x.com/${name}.m3u` });
const three = [playlist('chile'), playlist('deportes'), playlist('mia')];

describe('Mis Listas', () => {
  it('opens with focus on the active Lista', () => {
    const model = createListsModel({ playlists: three, activeId: three[1]!.id, canAdd: true });
    expect(model.view().focused).toBe(1);
  });

  it('has two more rows than Listas: Explorar listas first, then Agregar por URL', () => {
    const model = createListsModel({ playlists: three, activeId: three[0]!.id, canAdd: true });
    expect(model.view().rows).toBe(5);
    for (let i = 0; i < 3; i++) model.press('Down');
    expect(model.view().focused).toBe(3);
    expect(model.press('Ok')).toBe('explore');
    model.press('Down');
    expect(model.view().focused).toBe(4);
    expect(model.press('Ok')).toBe('url');
  });

  it('a tap or click on each entry opens it', () => {
    const model = createListsModel({ playlists: three, activeId: three[0]!.id, canAdd: true });
    expect(model.pick(3)).toBe('explore');
    expect(model.pick(4)).toBe('url');
    expect(model.pick(5)).toBe('none');
  });

  it('has neither entry once the maximum is reached', () => {
    const model = createListsModel({ playlists: three, activeId: three[0]!.id, canAdd: false });
    expect(model.view().rows).toBe(3);
    for (let i = 0; i < 5; i++) model.press('Down');
    expect(model.press('Ok')).toEqual({ activate: three[2]!.id });
  });

  it('OK on a Lista asks to activate it, also the one already active', () => {
    const model = createListsModel({ playlists: three, activeId: three[0]!.id, canAdd: true });
    expect(model.press('Ok')).toEqual({ activate: three[0]!.id });
    model.press('Down');
    expect(model.press('Ok')).toEqual({ activate: three[1]!.id });
  });

  it('◀ goes back one step and Back closes everything', () => {
    const model = createListsModel({ playlists: three, activeId: three[0]!.id, canAdd: true });
    expect(model.press('Left')).toBe('back');
    expect(model.press('Back')).toBe('close');
    expect(model.press('Right')).toBe('none');
  });
});

describe('Opciones de una Lista (Actualizar, Eliminar)', () => {
  const open = (playlists = three, at = 1) => {
    const model = createListsModel({ playlists, activeId: playlists[0]!.id, canAdd: true });
    for (let i = 0; i < at; i++) model.press('Down');
    expect(model.press('Right')).toBe('none');
    return model;
  };

  it('▶ on a Lista opens its options, focused on Actualizar', () => {
    const model = open();
    expect(model.view().options).toEqual({ listId: three[1]!.id, focused: 0, canDelete: true });
  });

  it('▶ on Explorar listas or Agregar por URL opens nothing', () => {
    const model = createListsModel({ playlists: three, activeId: three[0]!.id, canAdd: true });
    for (let i = 0; i < 3; i++) model.press('Down');
    model.press('Right');
    expect(model.view().options).toBeNull();
  });

  it('▶ opens nothing while a Lista is working (opening, updating or deleting)', () => {
    const model = createListsModel({ playlists: three, activeId: three[0]!.id, canAdd: true });
    model.press('Right', true);
    expect(model.view().options).toBeNull();
  });

  it('▼ ▲ move between the two options, and OK on Actualizar asks to refresh it', () => {
    const model = open();
    model.press('Down');
    expect(model.view().options?.focused).toBe(1);
    model.press('Up');
    expect(model.view().options?.focused).toBe(0);
    expect(model.press('Ok')).toEqual({ refresh: three[1]!.id });
    expect(model.view().options).toBeNull();
  });

  it('◀ closes the options (one step back); Back closes everything', () => {
    const model = open();
    expect(model.press('Left')).toBe('none');
    expect(model.view().options).toBeNull();
    expect(model.press('Left')).toBe('back');
    const again = open();
    expect(again.press('Back')).toBe('close');
  });

  it('the rows stay where they were while the options are open', () => {
    const model = open();
    model.press('Right');
    expect(model.view().focused).toBe(1);
  });

  it('OK on Eliminar opens the confirmation, with Cancelar focused', () => {
    const model = open();
    model.press('Down');
    expect(model.press('Ok')).toBe('none');
    expect(model.view().confirm).toEqual({ listId: three[1]!.id, focused: 'cancel' });
  });

  it('Cancelar, and Back, go back to the Listas without deleting', () => {
    const toConfirm = () => {
      const model = open();
      model.press('Down');
      model.press('Ok');
      return model;
    };
    const byOk = toConfirm();
    expect(byOk.press('Ok')).toBe('none');
    expect(byOk.view().confirm).toBeNull();
    expect(byOk.view().options).toBeNull();

    const byBack = toConfirm();
    expect(byBack.press('Back')).toBe('none');
    expect(byBack.view().confirm).toBeNull();
    expect(byBack.view().options).toBeNull();
  });

  it('◀ reaches Eliminar and ▶ goes back to Cancelar, without closing the confirmation', () => {
    const model = open();
    model.press('Down');
    model.press('Ok');
    expect(model.view().confirm?.focused).toBe('cancel');
    expect(model.press('Left')).toBe('none');
    expect(model.view().confirm?.focused).toBe('remove');
    expect(model.press('Left')).toBe('none');
    expect(model.view().confirm?.focused).toBe('remove');
    expect(model.press('Right')).toBe('none');
    expect(model.view().confirm?.focused).toBe('cancel');
    model.press('Left');
    expect(model.press('Ok')).toEqual({ remove: three[1]!.id });
  });

  it('▲ ▼ ▶ switch between Cancelar and Eliminar, and OK on Eliminar asks to delete', () => {
    const model = open();
    model.press('Down');
    model.press('Ok');
    model.press('Up');
    expect(model.view().confirm?.focused).toBe('remove');
    model.press('Right');
    expect(model.view().confirm?.focused).toBe('cancel');
    model.press('Down');
    expect(model.view().confirm?.focused).toBe('remove');
    expect(model.press('Ok')).toEqual({ remove: three[1]!.id });
  });

  it('with only one Lista saved, Eliminar is not offered and cannot be reached', () => {
    const model = open([three[0]!], 0);
    expect(model.view().options).toEqual({ listId: three[0]!.id, focused: 0, canDelete: false });
    model.press('Down');
    expect(model.view().options?.focused).toBe(0);
    expect(model.view().confirm).toBeNull();
  });

  it('can start with the focus on a given Lista (after one is deleted)', () => {
    const model = createListsModel({ playlists: three, activeId: three[0]!.id, canAdd: true, focusId: three[2]!.id });
    expect(model.view().focused).toBe(2);
  });

  it('the pointer picking a row while options are open closes them first', () => {
    const model = open();
    expect(model.pick(2)).toEqual({ activate: three[2]!.id });
  });
});

describe('Mis Listas con puntero', () => {
  const start = (playlists = three) => createListsModel({ playlists, activeId: playlists[0]!.id, canAdd: true });

  it('opens the options of the Lista it is asked for', () => {
    const model = start();
    model.openOptions(1);
    expect(model.view().options).toEqual({ listId: three[1]!.id, focused: 0, canDelete: true });
    expect(model.view().focused).toBe(1);
  });

  it('Explorar listas and Agregar por URL have no options', () => {
    const model = start();
    model.openOptions(3);
    expect(model.view().options).toBeNull();
  });

  it('closes the options', () => {
    const model = start();
    model.openOptions(0);
    model.closeOptions();
    expect(model.view().options).toBeNull();
  });

  it('Actualizar asks to refresh and closes the options', () => {
    const model = start();
    model.openOptions(1);
    expect(model.pickOption(0)).toEqual({ refresh: three[1]!.id });
    expect(model.view().options).toBeNull();
  });

  it('Eliminar opens the confirmation, focused on Cancelar, and the last Lista cannot be deleted', () => {
    const model = start();
    model.openOptions(1);
    expect(model.pickOption(1)).toBe('none');
    expect(model.view().confirm).toEqual({ listId: three[1]!.id, focused: 'cancel' });
    const only = start([three[0]!]);
    only.openOptions(0);
    only.pickOption(1);
    expect(only.view().confirm).toBeNull();
  });

  it('the confirmation can be answered with the pointer', () => {
    const model = start();
    model.openOptions(2);
    model.pickOption(1);
    expect(model.pickConfirm('remove')).toEqual({ remove: three[2]!.id });
    expect(model.view().confirm).toBeNull();
    expect(model.view().options).toBeNull();
    model.openOptions(2);
    model.pickOption(1);
    expect(model.pickConfirm('cancel')).toBe('none');
    expect(model.view().confirm).toBeNull();
  });
});
