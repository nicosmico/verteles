import { describe, expect, it } from 'vitest';
import type { CatalogEntry } from '../../domain/playlist/countryCatalog';
import { catalogProblem, createCatalogModel } from './catalogModel';

const entry = (code: string, added = false): CatalogEntry => ({ code, name: code, url: `https://x/${code}.m3u`, added, suggested: false, saveName: code });
const entries = Array.from({ length: 40 }, (_, i) => entry(`C${i}`, i === 1));

describe('Listas sugeridas por país without the DOM', () => {
  it('walks down and up, scrolling as little as possible', () => {
    const model = createCatalogModel({ entries, visibleRows: 5 });
    for (let i = 0; i < 6; i++) model.press('Down');

    expect(model.view()).toMatchObject({ focused: 6, first: 2 });
    for (let i = 0; i < 6; i++) model.press('Up');
    expect(model.view()).toMatchObject({ focused: 0, first: 0 });
    model.press('Up');
    expect(model.view().focused).toBe(0);
  });

  it('OK chooses the country, but not one already added', () => {
    const model = createCatalogModel({ entries, visibleRows: 5 });

    expect(model.press('Ok')).toEqual({ pick: entries[0] });
    model.press('Down');
    expect(model.press('Ok')).toBe('none');
  });

  it('◀ is one step back and Back closes everything', () => {
    const model = createCatalogModel({ entries, visibleRows: 5 });

    expect(model.press('Left')).toBe('back');
    expect(model.press('Back')).toBe('close');
  });

  it('with the pointer, a tap picks and hovering moves focus', () => {
    const model = createCatalogModel({ entries, visibleRows: 5 });
    model.focusRow(3);

    expect(model.view().focused).toBe(3);
    expect(model.pick(2)).toEqual({ pick: entries[2] });
    expect(model.pick(1)).toBe('none');
  });

  it('the wheel scrolls the rows without going past either end', () => {
    const model = createCatalogModel({ entries, visibleRows: 5 });
    model.scrollBy(100);
    expect(model.view().first).toBe(35);
    model.scrollBy(-100);
    expect(model.view().first).toBe(0);
  });
});

describe('what the catalog says when a country cannot be added', () => {
  it('a country with no Lista, or an empty one, has no channels in the catalog', () => {
    expect(catalogProblem('not-found')).toBe('Este país no tiene canales en el catálogo');
    expect(catalogProblem('not-m3u')).toBe('Este país no tiene canales en el catálogo');
  });

  it('other failures say what to do, never a word about CORS or networks', () => {
    expect(catalogProblem('download')).toBe('No se pudo descargar la lista. Revisa tu conexión e inténtalo de nuevo.');
    expect(catalogProblem('full')).toBe('Ya tienes 10 listas. Ese es el máximo.');
    expect(catalogProblem('duplicate')).toBe('Esa lista ya está agregada.');
  });
});
