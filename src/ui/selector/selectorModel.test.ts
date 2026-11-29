import { describe, expect, it } from 'vitest';
import type { Channel } from '../../domain/playlist/channel';
import { createSelectorModel } from './selectorModel';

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

const open = (currentKey: string | null = 'tvn [cl]') => createSelectorModel({ channels: lista, currentKey, visibleRows: 3 });
const names = (model: ReturnType<typeof open>) => model.view().channels.map((c) => c.name);

describe('Selector de canales', () => {
  it('lists Todos and then the Grupos in the order the Lista first mentions them, in Spanish', () => {
    expect(open().view().groups.map((g) => g.label)).toEqual(['Todos', 'Noticias', 'Música', 'General']);
  });

  it('opens on the Channels column, inside Todos, focused on the current Channel', () => {
    const view = open().view();

    expect(view.column).toBe('channels');
    expect(view.group).toBe(0);
    expect(view.channels[view.focused]?.name).toBe('TVN');
  });

  it('opens on the first Channel when there is no current Channel', () => {
    expect(open(null).view().focused).toBe(0);
  });

  it('Down and OK tune the next Channel', () => {
    const model = open();

    model.press('Down');

    expect(model.press('Ok')).toEqual({ tune: lista[3] });
  });

  it('Back closes without tuning', () => {
    expect(open().press('Back')).toBe('close');
  });

  it('Left goes to the Grupos; moving through them filters the Channels', () => {
    const model = open();
    model.press('Left');
    model.press('Down');

    const view = model.view();
    expect(view.column).toBe('groups');
    expect(view.groups[view.group]?.label).toBe('Noticias');
    expect(names(model)).toEqual(['24 Horas', 'CNN Chile']);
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
    expect(model.view()).toMatchObject({ column: 'groups', group: 1 });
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
    const model = createSelectorModel({ channels: lista, currentKey: 'mega [cl]', visibleRows: 3 });

    expect(model.view().first).toBe(3);
  });
});
