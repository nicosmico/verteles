import { describe, expect, it } from 'vitest';
import type { Channel } from '../../domain/playlist/channel';
import { resolveFavorites as resolve, toggleFavorite, type Favorite } from '../../domain/favorites/favorites';
import { ALL_CHANNELS, type ZapScope } from '../../domain/playback/zapScope';
import { channelOptions, createSelectorModel, GROUP_ROWS } from './selectorModel';

const channel = (number: number, name: string, group: string | null): Channel => ({
  key: `${name.toLowerCase()} [cl]`,
  number,
  name,
  logo: null,
  group,
  country: 'CL',
  sources: [`https://example.com/${number}.m3u8`],
});

const lista = [
  channel(1, '24 Horas', 'news'),
  channel(2, 'Radio ADN', 'music'),
  channel(3, 'TVN', 'general'),
  channel(4, 'CNN Chile', 'news'),
  channel(5, 'Sin grupo', null),
  channel(6, 'Mega', 'general'),
];

/** The Favoritos of a Lista with these Channel keys, in order, resolved from their copy. */
const marked = (keys: string[], listId = 'chile'): Favorite[] =>
  keys.reduce((all, key) => toggleFavorite(all, listId, lista.find((c) => c.key === key)!), [] as Favorite[]);
const resolveFavorites = (keys: string[]) => resolve(marked(keys), () => 'Chile');

const open = (currentKey: string | null = 'tvn [cl]', favoriteKeys: string[] = [], scope: ZapScope = ALL_CHANNELS) =>
  createSelectorModel({ channels: lista, favorites: resolveFavorites(favoriteKeys), scope, currentKey, listId: 'chile', visibleRows: 3 });
const names = (model: ReturnType<typeof open>) => model.view().channels.map((c) => c.name);

describe('Selector de canales', () => {
  it('lists Favoritos, Todos and then the Grupos in the order the Lista first mentions them, in Spanish', () => {
    expect(open().view().groups.map((g) => g.label)).toEqual(['Favoritos', 'Todos', 'Noticias', 'Música', 'General']);
  });

  it('opens on the Channels column, inside Todos, focused on the current Channel', () => {
    const view = open().view();

    expect(view.column).toBe('channels');
    expect(view.groups[view.group]?.label).toBe('Todos');
    expect(view.channels[view.focused]?.name).toBe('TVN');
  });

  it('opens on the first Channel when there is no current Channel', () => {
    expect(open(null).view().focused).toBe(0);
  });

  it('Down and OK tune the next Channel', () => {
    const model = open();

    model.press('Down');

    expect(model.press('Ok')).toEqual({ tune: lista[3], scope: ALL_CHANNELS });
  });

  it('walks a Lista with gaps in its Números de canal (tvg-chno) row by row, not number by number', () => {
    const sparse = [channel(1, 'Uno', 'news'), channel(9, 'Nueve', 'news'), channel(40, 'Cuarenta', 'general')];
    const model = createSelectorModel({ channels: sparse, favorites: [], scope: ALL_CHANNELS, currentKey: 'uno [cl]', listId: 'chile', visibleRows: 3 });

    model.press('Down');
    model.press('Down');

    expect(model.view().channels.map((c) => c.number)).toEqual([1, 9, 40]);
    expect(model.view().channels[model.view().focused]?.number).toBe(40);
    expect(model.press('Ok')).toEqual({ tune: sparse[2], scope: ALL_CHANNELS });
  });

  it('tuning from a Grupo returns that Grupo as the scope, keeping the Lista number', () => {
    const model = open('tvn [cl]');
    model.press('Left');
    model.press('Down'); // Noticias
    model.press('Right');
    model.press('Down');

    expect(model.press('Ok')).toEqual({ tune: lista[3], scope: { list: 'chile', group: 'news' } });
  });

  it('opens in the Grupo of the scope, focused on the current Channel', () => {
    const view = open('cnn chile [cl]', [], { list: 'chile', group: 'news' }).view();

    expect(view.groups[view.group]?.label).toBe('Noticias');
    expect(view.channels[view.focused]?.name).toBe('CNN Chile');
  });

  it('opens in Todos when the Grupo of the scope is no longer in the Lista', () => {
    const view = open('tvn [cl]', [], { list: 'chile', group: 'sports' }).view();

    expect(view.groups[view.group]?.label).toBe('Todos');
  });

  it('Back closes without tuning', () => {
    expect(open().press('Back')).toBe('close');
  });

  it('Left goes to the Grupos; moving through them filters the Channels', () => {
    const model = open();
    model.press('Left');
    expect(model.view().groups[model.view().group]?.label).toBe('Todos');
    model.press('Down');

    const view = model.view();
    expect(view.column).toBe('groups');
    expect(view.groups[view.group]?.label).toBe('Noticias');
    expect(names(model)).toEqual(['24 Horas', 'CNN Chile']);
  });

  describe('the Listas entry, at the bottom of the Grupos', () => {
    const toListas = (model: ReturnType<typeof open>) => {
      model.press('Left');
      for (let i = 0; i < 4; i++) model.press('Down'); // Todos → Noticias → Música → General → Listas
    };

    it('is reached after the last Grupo and leaves the Channels column as it was', () => {
      const model = open();
      toListas(model);
      expect(model.view()).toMatchObject({ column: 'groups', listsFocused: true });
      expect(model.view().groups[model.view().group]?.label).toBe('General');
      expect(names(model)).toEqual(['TVN', 'Mega']);
    });

    it('OK on it opens Mis Listas; Right does nothing there', () => {
      const model = open();
      toListas(model);
      expect(model.press('Right')).toBe('none');
      expect(model.view().column).toBe('groups');
      expect(model.press('Ok')).toBe('lists');
    });

    it('Up leaves it for the last Grupo, listing that Grupo again', () => {
      const model = open();
      toListas(model);
      model.press('Up');
      expect(model.view().listsFocused).toBe(false);
      expect(model.view().groups[model.view().group]?.label).toBe('General');
    });

    it('selecting it with a pointer opens Mis Listas', () => {
      expect(open().selectGroup(5)).toBe('lists');
      expect(open().selectGroup(2)).toBe('none');
    });
  });

  describe('the Ajustes entry, after Listas', () => {
    const toAjustes = (model: ReturnType<typeof open>) => {
      model.press('Left');
      for (let i = 0; i < 5; i++) model.press('Down'); // ... → Listas → Ajustes
    };

    it('is the last entry; OK opens Ajustes, Right does nothing, Down stays', () => {
      const model = open();
      toAjustes(model);
      expect(model.view()).toMatchObject({ column: 'groups', listsFocused: false, settingsFocused: true });
      expect(model.press('Right')).toBe('none');
      expect(model.press('Down')).toBe('none');
      expect(model.view().settingsFocused).toBe(true);
      expect(model.press('Ok')).toBe('settings');
    });

    it('Up goes back to Listas, and selecting it with a pointer opens Ajustes', () => {
      const model = open();
      toAjustes(model);
      model.press('Up');
      expect(model.view()).toMatchObject({ listsFocused: true, settingsFocused: false });
      expect(open().selectGroup(6)).toBe('settings');
    });
  });

  describe('a Lista with more Grupos than fit', () => {
    const many = Array.from({ length: 14 }, (_, i) => channel(i + 1, `Canal ${i + 1}`, `g${i + 1}`));
    const openMany = (scope: ZapScope = ALL_CHANNELS) =>
      createSelectorModel({ channels: many, favorites: [], scope, currentKey: null, visibleRows: 3 });

    it('scrolls the Grupos (Todos and below) to keep the focused one in view', () => {
      const model = openMany();
      expect(model.view().groupsFirst).toBe(0);
      model.press('Left');
      for (let i = 0; i < 12; i++) model.press('Down'); // Todos → g11
      expect(model.view().groupsFirst).toBe(12 - GROUP_ROWS + 1);
      for (let i = 0; i < 3; i++) model.press('Down'); // past g14 → Listas
      expect(model.view().listsFocused).toBe(true);
      expect(model.view().groupsFirst).toBe(15 - GROUP_ROWS);
      model.press('Down'); // Ajustes: the window stays where it is
      expect(model.view().settingsFocused).toBe(true);
      expect(model.view().groupsFirst).toBe(15 - GROUP_ROWS);
      model.press('Up');
      for (let i = 0; i < 20; i++) model.press('Up');
      expect(model.view().groupsFirst).toBe(0);
    });

    it('opens with the Grupo of the scope in view', () => {
      expect(openMany({ list: 'chile', group: 'g14' }).view().groupsFirst).toBe(15 - GROUP_ROWS);
    });

    it('selecting a Grupo with the pointer keeps it in view', () => {
      const model = openMany();
      model.selectGroup(15);
      expect(model.view().groupsFirst).toBe(15 - GROUP_ROWS);
    });
  });

  it('within a Grupo, focus goes to the current Channel if it belongs, else to the first', () => {
    const model = open();
    model.press('Left');
    model.press('Down'); // Noticias: TVN is not there.
    expect(model.view().focused).toBe(0);

    model.press('Down');
    model.press('Down'); // General: TVN is.
    expect(names(model)[model.view().focused]).toBe('TVN');
  });

  it('Right or OK on a Grupo goes to its Channels; Left comes back to the same Grupo', () => {
    const model = open();
    model.press('Left');
    model.press('Down');
    model.press('Ok');

    expect(model.view().column).toBe('channels');
    model.press('Down');
    model.press('Left');
    expect(model.view()).toMatchObject({ column: 'groups', group: 2 });
    model.press('Right');
    expect(names(model)[model.view().focused]).toBe('CNN Chile');
  });

  it('keeps the focused Channel in view, scrolling as little as possible', () => {
    const model = open(null);
    expect(model.view().first).toBe(0);

    model.press('Down');
    model.press('Down');
    model.press('Down'); // Fourth row with three visible.

    expect(model.view().first).toBe(1);
  });

  it('opens scrolled so the current Channel is visible', () => {
    const model = createSelectorModel({ channels: lista, favorites: [], scope: ALL_CHANNELS, currentKey: 'mega [cl]', visibleRows: 3 });

    expect(model.view().first).toBe(3);
  });

  it('the Favoritos Grupo lists the Favoritos in marking order, numbered from 1', () => {
    const model = open('tvn [cl]', ['mega [cl]', 'radio adn [cl]']);
    model.press('Left');
    model.press('Up');

    expect(model.view().channels.map((c) => [c.number, c.name])).toEqual([
      [1, 'Mega'],
      [2, 'Radio ADN'],
    ]);
  });

  it('opens in Favoritos when it is the scope; OK there tunes within Favoritos', () => {
    const model = open('radio adn [cl]', ['mega [cl]', 'radio adn [cl]'], { list: 'favorites' });

    expect(model.view().groups[model.view().group]?.label).toBe('Favoritos');
    expect(model.view().focused).toBe(1);
    expect(model.press('Ok')).toEqual({ tune: expect.objectContaining({ key: 'radio adn [cl]', number: 2 }), scope: { list: 'favorites' } });
  });

  it('an empty Favoritos lists nothing, and OK there does nothing', () => {
    const model = open('tvn [cl]', [], { list: 'favorites' });

    expect(model.view().channels).toEqual([]);
    expect(model.press('Ok')).toBe('none');
  });

  it('tells which Channel has focus, to mark it as Favorito', () => {
    const model = open();
    expect(model.focusedChannel()?.name).toBe('TVN');
    model.press('Left');
    expect(model.focusedChannel()).toBeNull();
  });

  it('refreshes the Favoritos while open, keeping focus in range', () => {
    const model = open('mega [cl]', ['tvn [cl]', 'mega [cl]'], { list: 'favorites' });
    expect(model.view().focused).toBe(1);

    model.setFavorites(resolveFavorites(['tvn [cl]']));

    expect(model.view().channels.map((c) => c.name)).toEqual(['TVN']);
    expect(model.view().focused).toBe(0);
  });

  describe('pointer and touch', () => {
    it('selecting a Grupo lists its Channels and puts focus on that Grupo', () => {
      const model = open();

      model.selectGroup(2);

      const view = model.view();
      expect(view).toMatchObject({ column: 'groups', group: 2, first: 0 });
      expect(names(model)).toEqual(['24 Horas', 'CNN Chile']);
    });

    it('ignores a Grupo that does not exist', () => {
      const model = open();

      model.selectGroup(9);

      expect(model.view().group).toBe(1);
    });

    it('tuning a row returns the Channel and the scope it is tuned from', () => {
      const model = open('tvn [cl]', ['mega [cl]', 'radio adn [cl]']);
      expect(model.tuneRow(3)).toEqual({ tune: lista[3], scope: ALL_CHANNELS });

      model.selectGroup(0);
      expect(model.tuneRow(1)).toEqual({ tune: expect.objectContaining({ key: 'radio adn [cl]', number: 2 }), scope: { list: 'favorites' } });
      expect(model.tuneRow(5)).toBe('none');
    });

    it('moves focus to a hovered row without scrolling', () => {
      const model = open(null);

      model.focusRow(2);

      expect(model.view()).toMatchObject({ column: 'channels', focused: 2, first: 0 });
    });

    it('scrolls to a row, never past either end of the list', () => {
      const model = open(null); // 6 Channels, 3 visible rows.

      model.scrollTo(2);
      expect(model.view().first).toBe(2);
      model.scrollTo(99);
      expect(model.view().first).toBe(3);
      model.scrollTo(-4);
      expect(model.view().first).toBe(0);
    });

    it('a list shorter than the window never scrolls', () => {
      const model = open(null);
      model.selectGroup(2); // Noticias: 2 Channels.

      model.scrollTo(1);

      expect(model.view().first).toBe(0);
    });

    it('a window that changes size keeps the scroll in range', () => {
      const model = open(null);
      model.scrollTo(3);

      model.setVisibleRows(5);

      expect(model.view().first).toBe(1);
    });

    it('reveals a Channel scrolled out of the window, and leaves one already in view', () => {
      const model = open(null);

      model.reveal('mega [cl]'); // Sixth row, three visible.
      expect(model.view().first).toBe(3);
      model.reveal('tvn [cl]'); // Third row: above the window now.
      expect(model.view().first).toBe(2);
      model.reveal('mega [cl]');
      model.reveal('cnn chile [cl]'); // Fourth row, still in view.
      expect(model.view().first).toBe(3);
      model.reveal('nobody [cl]');
      expect(model.view().first).toBe(3);
    });

    it('keeps the scroll when a Favorito is unmarked in Favoritos', () => {
      const keys = ['24 horas [cl]', 'radio adn [cl]', 'tvn [cl]', 'cnn chile [cl]', 'mega [cl]'];
      const model = open('24 horas [cl]', keys, { list: 'favorites' });
      model.scrollTo(2);

      model.setFavorites(resolveFavorites(keys.slice(0, 4)));

      expect(model.view().first).toBe(1);
    });
  });
  describe('Opciones del canal', () => {
    it('opens with Right on a Channel, with Favoritos first and Ocultar canal after', () => {
      const model = open('tvn [cl]');

      expect(model.press('Right')).toBe('none');

      const menu = model.view().menu;
      expect(menu?.channel.name).toBe('TVN');
      expect(menu?.items).toEqual(['favorite', 'hide']);
      expect(menu?.focused).toBe(0);
    });

    it('Left closes the menu and not the Selector; Back closes everything', () => {
      const model = open('tvn [cl]');
      model.press('Right');

      model.press('Left');
      expect(model.view().menu).toBeNull();
      expect(model.view().column).toBe('channels');

      model.press('Right');
      expect(model.press('Back')).toBe('close');
    });

    it('pointer hover and picking a Grupo close the menu', () => {
      const hovered = open('tvn [cl]');
      hovered.press('Right');
      hovered.focusRow(0);
      expect(hovered.view().menu).toBeNull();

      const picked = open('tvn [cl]');
      picked.press('Right');
      picked.selectGroup(1);
      expect(picked.view().menu).toBeNull();
    });

    it('moves between the options and OK chooses the one with focus', () => {
      const model = open('tvn [cl]');
      model.press('Right');

      expect(model.press('Ok')).toEqual({ option: 'favorite', channel: expect.objectContaining({ name: 'TVN' }) });
      expect(model.view().menu).toBeNull();

      model.press('Right');
      model.press('Down');
      model.press('Down'); // The last one stays.
      expect(model.press('Ok')).toEqual({ option: 'hide', channel: expect.objectContaining({ name: 'TVN' }) });
    });

    it('while open it keeps the focus on the row: Up and Down move inside the menu only', () => {
      const model = open('tvn [cl]');
      model.press('Right');

      model.press('Down');

      expect(model.view().menu?.focused).toBe(1);
      expect(model.view().channels[model.view().focused]?.name).toBe('TVN');
    });

    it('in Favoritos offers only Quitar de Favoritos: a Favorito may belong to another Lista', () => {
      const model = open('tvn [cl]', ['tvn [cl]'], { list: 'favorites' });

      model.press('Right');

      expect(model.view().menu?.items).toEqual(['favorite']);
    });

    it('does nothing on an empty Favoritos, and in the Grupos column Right still goes to the Channels', () => {
      const empty = open('tvn [cl]', [], { list: 'favorites' });
      empty.press('Right');
      expect(empty.view().menu).toBeNull();

      const groups = open('tvn [cl]');
      groups.press('Left');
      groups.press('Right');
      expect(groups.view().column).toBe('channels');
      expect(groups.view().menu).toBeNull();
    });
  });

  describe('Canales ocultos', () => {
    const without = (...keys: string[]) => lista.filter((c) => !keys.includes(c.key));

    it('keeps Listas and Ajustes reachable after a Channel is hidden', () => {
      const model = open('tvn [cl]');
      model.setChannels(without('tvn [cl]'));
      model.press('Left');
      for (let i = 0; i < 10; i++) model.press('Down');
      expect(model.view().settingsFocused).toBe(true);
    });

    it('drops a hidden Channel from the list but keeps the focus on the same row, now the next Channel', () => {
      const model = open('tvn [cl]');

      model.setChannels(without('tvn [cl]'));

      expect(names(model)).toEqual(['24 Horas', 'Radio ADN', 'CNN Chile', 'Sin grupo', 'Mega']);
      expect(model.view().channels[model.view().focused]?.name).toBe('CNN Chile');
    });

    it('keeps the Número de canal of the others (gaps)', () => {
      const model = open('tvn [cl]');

      model.setChannels(without('tvn [cl]'));

      expect(model.view().channels.map((c) => c.number)).toEqual([1, 2, 4, 5, 6]);
    });

    it('moves focus back when the last Channel is hidden', () => {
      const model = open('mega [cl]');

      model.setChannels(without('mega [cl]'));

      expect(model.view().channels[model.view().focused]?.name).toBe('Sin grupo');
    });

    it('keeps the Grupo listed, and falls back to Todos when the Grupo has no Channel left', () => {
      const model = open('radio adn [cl]');
      model.press('Left');
      model.press('Down');
      model.press('Down'); // Música.
      expect(model.view().groups[model.view().group]?.label).toBe('Música');

      model.setChannels(without('radio adn [cl]'));

      expect(model.view().groups.map((g) => g.label)).toEqual(['Favoritos', 'Todos', 'Noticias', 'General']);
      expect(model.view().groups[model.view().group]?.label).toBe('Todos');
    });

    it('does not move focus out of the Channels column', () => {
      const model = open('tvn [cl]');

      model.setChannels(without('radio adn [cl]'));

      expect(model.view().column).toBe('channels');
    });
  });
  describe('Favoritos de varias Listas', () => {
    const mixed = resolve([...marked(['mega [cl]'], 'mia'), ...marked(['mega [cl]', 'tvn [cl]'], 'chile')], (id) => (id === 'mia' ? 'Mi lista' : 'Chile'));
    const openMixed = (currentList: string) =>
      createSelectorModel({ channels: lista, favorites: mixed, scope: { list: 'favorites' }, currentKey: 'mega [cl]', currentList, listId: 'chile', visibleRows: 3 });

    it('opens on the Favorito of the Lista being watched when the same Channel is in two', () => {
      expect(openMixed('mia').view().focused).toBe(0);
      expect(openMixed('chile').view().focused).toBe(1);
    });

    it('tunes a Favorito of another Lista with its own Lista name', () => {
      const action = openMixed('mia').press('Ok');

      expect(action).toEqual({ tune: expect.objectContaining({ key: 'mega [cl]', listId: 'mia', listName: 'Mi lista' }), scope: { list: 'favorites' } });
    });

    it('reveals the Favorito of the right Lista', () => {
      const model = openMixed('chile');
      model.scrollTo(0);
      model.setVisibleRows(1);

      model.reveal('mega [cl]', 'chile');

      expect(model.view().first).toBe(1);
    });
  });
});

describe('Opciones del canal con puntero', () => {
  it('opens the menu of the row it is asked for, with focus on it', () => {
    const model = open();
    model.openMenuAt(1);
    const { menu, focused } = model.view();
    expect(menu?.channel.name).toBe('Radio ADN');
    expect(focused).toBe(1);
    expect(menu?.items).toEqual(['favorite', 'hide']);
  });

  it('offers only the Favorito inside Favoritos', () => {
    const model = open('tvn [cl]', ['tvn [cl]']);
    model.selectGroup(0);
    model.openMenuAt(0);
    expect(model.view().menu?.items).toEqual(['favorite']);
  });

  it('ignores a row that is not there', () => {
    const model = open();
    model.openMenuAt(99);
    expect(model.view().menu).toBeNull();
  });

  it('closes the menu, and chooses an option by its position', () => {
    const model = open();
    model.openMenuAt(2);
    model.closeMenu();
    expect(model.view().menu).toBeNull();
    model.openMenuAt(2);
    expect(model.pickOption(1)).toEqual({ option: 'hide', channel: lista[2] });
    expect(model.view().menu).toBeNull();
  });

  it('picking an option that does not exist does nothing', () => {
    const model = open();
    model.openMenuAt(0);
    expect(model.pickOption(5)).toBe('none');
  });
});

describe('channelOptions', () => {
  it('hiding is done from the Lista, never from Favoritos', () => {
    expect(channelOptions('favorites')).toEqual(['favorite']);
    expect(channelOptions('all')).toEqual(['favorite', 'hide']);
    expect(channelOptions('group')).toEqual(['favorite', 'hide']);
  });
});

describe('Probar otra fuente', () => {
  const watching = (index: number, count: number, key = 'tvn [cl]', list = 'chile') => ({ key, list, index, count });
  const openWatching = (watchedSource: ReturnType<typeof watching> | null, currentKey = 'tvn [cl]', scope: ZapScope = ALL_CHANNELS, favoriteKeys: string[] = []) =>
    createSelectorModel({ channels: lista, favorites: resolveFavorites(favoriteKeys), scope, currentKey, listId: 'chile', watchedSource, visibleRows: 3 });

  it('is offered last, for the Channel on screen with 2 or more Sources, with the number of the one it would try', () => {
    const model = openWatching(watching(0, 3));

    model.press('Right');

    expect(model.view().menu?.items).toEqual(['favorite', 'hide', 'source']);
    expect(model.view().menu?.nextSource).toEqual({ number: 2, of: 3 });
  });

  it('goes to the Source after the one playing, and from the last back to the first', () => {
    const second = openWatching(watching(1, 3));
    second.press('Right');
    expect(second.view().menu?.nextSource).toEqual({ number: 3, of: 3 });

    const last = openWatching(watching(2, 3));
    last.press('Right');
    expect(last.view().menu?.nextSource).toEqual({ number: 1, of: 3 });
  });

  it('is not offered with a single Source, or while nothing plays', () => {
    for (const watched of [watching(0, 1), null]) {
      const model = openWatching(watched);
      model.press('Right');
      expect(model.view().menu?.items).toEqual(['favorite', 'hide']);
      expect(model.view().menu?.nextSource).toBeNull();
    }
  });

  it('is not offered for a Channel that is not on screen', () => {
    const model = openWatching(watching(0, 3));
    model.press('Down'); // CNN Chile is not the one on screen.

    model.press('Right');

    expect(model.view().menu?.channel.name).toBe('CNN Chile');
    expect(model.view().menu?.items).toEqual(['favorite', 'hide']);
  });

  it('is not offered for the same Channel of another Lista: a Favorito of another Lista is another Channel', () => {
    const model = createSelectorModel({
      channels: lista,
      favorites: [],
      scope: ALL_CHANNELS,
      currentKey: 'tvn [cl]',
      listId: 'chile',
      watchedSource: watching(0, 3, 'tvn [cl]', 'other'),
      visibleRows: 3,
    });

    model.press('Right');

    expect(model.view().menu?.items).toEqual(['favorite', 'hide']);
  });

  it('in Favoritos, the Favorito on screen offers it after Quitar de Favoritos', () => {
    const model = openWatching(watching(0, 2), 'tvn [cl]', { list: 'favorites' }, ['tvn [cl]']);

    model.press('Right');

    expect(model.view().menu?.items).toEqual(['favorite', 'source']);
    expect(model.view().menu?.nextSource).toEqual({ number: 2, of: 2 });
  });

  it('OK on it chooses it, for the Channel with its menu open', () => {
    const model = openWatching(watching(0, 3));
    model.press('Right');
    model.press('Down');
    model.press('Down');

    expect(model.press('Ok')).toEqual({ option: 'source', channel: expect.objectContaining({ name: 'TVN' }) });
  });

  it('follows the Source on screen while the Selector is open', () => {
    const model = openWatching(watching(0, 3));

    model.setWatchedSource(watching(1, 3));
    model.press('Right');

    expect(model.view().menu?.nextSource).toEqual({ number: 3, of: 3 });
  });

  it('follows the Channel on screen too: a list that stays open while the viewer zaps (the phone)', () => {
    const model = openWatching(watching(0, 3)); // Opened on TVN.

    model.setWatchedSource(watching(0, 2, 'radio adn [cl]'));

    expect(model.choicesFor(model.view().channels[1]!)).toEqual({ items: ['favorite', 'hide', 'source'], nextSource: { number: 2, of: 2 } });
    expect(model.choicesFor(model.view().channels[2]!)).toEqual({ items: ['favorite', 'hide'], nextSource: null });
  });

  it('a long press on a phone row: `choicesFor` says what the sheet offers', () => {
    const model = openWatching(watching(0, 3));
    const [, radio, tvn] = model.view().channels;

    expect(model.choicesFor(tvn!)).toEqual({ items: ['favorite', 'hide', 'source'], nextSource: { number: 2, of: 3 } });
    expect(model.choicesFor(radio!)).toEqual({ items: ['favorite', 'hide'], nextSource: null });
  });

  it('pointer: pickOption chooses it like a key does', () => {
    const model = openWatching(watching(0, 2));
    model.openMenuAt(2);

    expect(model.pickOption(2)).toEqual({ option: 'source', channel: expect.objectContaining({ name: 'TVN' }) });
  });
});

describe('channelOptions with Probar otra fuente', () => {
  it('adds it last when the Channel can try another Source', () => {
    expect(channelOptions('all', true)).toEqual(['favorite', 'hide', 'source']);
    expect(channelOptions('favorites', true)).toEqual(['favorite', 'source']);
    expect(channelOptions('all', false)).toEqual(['favorite', 'hide']);
  });
});
