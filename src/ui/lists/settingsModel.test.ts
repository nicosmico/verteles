import { describe, expect, it } from 'vitest';
import type { Channel } from '../../domain/playlist/channel';
import { createSettingsModel } from './settingsModel';

const channel = (number: number): Channel => ({
  key: `canal ${number} [cl]`,
  number,
  name: `Canal ${number}`,
  logo: null,
  group: null,
  country: 'CL',
  sources: ['https://example.com/a.m3u8'],
});
const many = (count: number) => Array.from({ length: count }, (_, i) => channel(i + 1));

describe('Ajustes', () => {
  it('opens on Canales ocultos, with Actualizar listas ahora and Acerca de below', () => {
    const model = createSettingsModel({ hidden: [], visibleRows: 5 });
    expect(model.view()).toMatchObject({ screen: 'menu', focused: 0 });
    model.press('Down');
    expect(model.view().focused).toBe(1);
    model.press('Down');
    model.press('Down');
    expect(model.view().focused).toBe(2);
    model.press('Up');
    expect(model.view().focused).toBe(1);
  });

  it('Left leaves for the Selector and Back closes everything', () => {
    const model = createSettingsModel({ hidden: [], visibleRows: 5 });
    expect(model.press('Left')).toBe('back');
    expect(model.press('Back')).toBe('close');
  });

  it('OK on Actualizar listas ahora asks to refresh all, unless a refresh is running', () => {
    const model = createSettingsModel({ hidden: [], visibleRows: 5 });
    model.press('Down');
    expect(model.press('Ok', true)).toBe('none');
    expect(model.press('Ok')).toBe('refresh');
  });

  it('Acerca de opens its own view; Left goes back to the menu on the same row', () => {
    const model = createSettingsModel({ hidden: [], visibleRows: 5 });
    model.press('Down');
    model.press('Down');
    expect(model.press('Ok')).toBe('none');
    expect(model.view().screen).toBe('about');
    expect(model.press('Ok')).toBe('none');
    expect(model.press('Left')).toBe('none');
    expect(model.view()).toMatchObject({ screen: 'menu', focused: 2 });
  });

  describe('Canales ocultos', () => {
    it('lists the hidden Channels; Left goes back to the menu, Back closes everything', () => {
      const model = createSettingsModel({ hidden: many(3), visibleRows: 5 });
      expect(model.press('Ok')).toBe('none');
      expect(model.view()).toMatchObject({ screen: 'hidden', focused: 0 });
      expect(model.view().hidden).toHaveLength(3);
      expect(model.press('Left')).toBe('none');
      expect(model.view()).toMatchObject({ screen: 'menu', focused: 0 });
      model.press('Ok');
      expect(model.press('Back')).toBe('close');
    });

    it('OK gives the focused Channel back; the list shrinks and focus stays on the next one', () => {
      const model = createSettingsModel({ hidden: many(3), visibleRows: 5 });
      model.press('Ok');
      model.press('Down');
      expect(model.press('Ok')).toEqual({ unhide: many(3)[1] });
      model.setHidden([many(3)[0]!, many(3)[2]!]);
      expect(model.view().hidden.map((c) => c.number)).toEqual([1, 3]);
      expect(model.view().focused).toBe(1);
    });

    it('giving back the last row moves focus up; with none left the view is empty', () => {
      const model = createSettingsModel({ hidden: many(2), visibleRows: 5 });
      model.press('Ok');
      model.press('Down');
      model.press('Ok');
      model.setHidden([many(2)[0]!]);
      expect(model.view().focused).toBe(0);
      model.press('Ok');
      model.setHidden([]);
      expect(model.view()).toMatchObject({ screen: 'hidden', focused: 0, hidden: [] });
      expect(model.press('Ok')).toBe('none');
    });

    it('scrolls a long list to keep the focused row in view', () => {
      const model = createSettingsModel({ hidden: many(40), visibleRows: 5 });
      model.press('Ok');
      for (let i = 0; i < 12; i++) model.press('Down');
      expect(model.view()).toMatchObject({ focused: 12, first: 8 });
      for (let i = 0; i < 100; i++) model.press('Down');
      expect(model.view().focused).toBe(39);
    });

    it('a pointer pick gives back the Channel at that row', () => {
      const model = createSettingsModel({ hidden: many(3), visibleRows: 5 });
      model.press('Ok');
      expect(model.pickHidden(2)).toEqual({ unhide: many(3)[2] });
    });
  });

  it('the wheel scrolls the hidden Channels without going past either end', () => {
    const model = createSettingsModel({ hidden: many(40), visibleRows: 5 });
    model.press('Ok'); // Canales ocultos
    model.scrollBy(100);
    expect(model.view().first).toBe(35);
    model.scrollBy(-100);
    expect(model.view().first).toBe(0);
  });
});
