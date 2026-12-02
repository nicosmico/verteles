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

  it('has one more row than Listas: + Agregar lista, last', () => {
    const model = createListsModel({ playlists: three, activeId: three[0]!.id, canAdd: true });
    expect(model.view().rows).toBe(4);
    for (let i = 0; i < 5; i++) model.press('Down');
    expect(model.view().focused).toBe(3);
    expect(model.press('Ok')).toBe('add');
  });

  it('has no Agregar row once the maximum is reached', () => {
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
