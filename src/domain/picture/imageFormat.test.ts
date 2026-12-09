import { describe, expect, it } from 'vitest';
import { formatKey, formatLabel, formatOf, formatScale, nextFormat, readFormats, withFormat } from './imageFormat';

describe('Formato de imagen', () => {
  it('cycles Original, Estirar, Zoom and back to Original', () => {
    expect(nextFormat('original')).toBe('stretch');
    expect(nextFormat('stretch')).toBe('zoom');
    expect(nextFormat('zoom')).toBe('original');
  });

  it('is saved per Lista under format:<id>', () => {
    expect(formatKey('chile')).toBe('format:chile');
  });

  it('reads only valid entries and tolerates anything malformed', () => {
    expect(readFormats({ a: 'stretch', b: 'zoom', c: 'original', d: 'wide', e: 3 })).toEqual({ a: 'stretch', b: 'zoom' });
    expect(readFormats(undefined)).toEqual({});
    expect(readFormats(['stretch'])).toEqual({});
    expect(readFormats(null)).toEqual({});
  });

  it('looks a Channel up by its Identidad de canal, Original when nothing was chosen', () => {
    const saved = { a: 'zoom' as const };
    expect(formatOf(saved, 'a')).toBe('zoom');
    expect(formatOf(saved, 'b')).toBe('original');
    expect(formatOf(undefined, 'b')).toBe('original');
  });

  it('keeps nothing for Original, so the saved map only holds what the viewer changed', () => {
    const saved = withFormat({}, 'a', 'stretch');
    expect(saved).toEqual({ a: 'stretch' });
    expect(withFormat(saved, 'a', 'original')).toEqual({});
  });

  describe('the scale that turns the fitted picture into each format', () => {
    // A 4:3 picture fitted inside a 16:9 box: 960×720 inside 1280×720, black bars at the sides.
    const picture = { width: 640, height: 480 };
    const box = { width: 1280, height: 720 };

    it('leaves Original as fitted', () => {
      expect(formatScale('original', picture, box)).toEqual({ x: 1, y: 1 });
    });

    it('stretches each side to the box for Estirar', () => {
      expect(formatScale('stretch', picture, box)).toEqual({ x: 1280 / 960, y: 1 });
    });

    it('grows evenly until the bars are gone for Zoom, cropping the rest', () => {
      expect(formatScale('zoom', picture, box)).toEqual({ x: 1280 / 960, y: 1280 / 960 });
      expect(formatScale('zoom', { width: 1280, height: 540 }, box)).toEqual({ x: 720 / 540, y: 720 / 540 });
    });

    it('changes nothing while the picture or the box has no size yet', () => {
      expect(formatScale('zoom', { width: 0, height: 0 }, box)).toEqual({ x: 1, y: 1 });
      expect(formatScale('stretch', picture, { width: 0, height: 0 })).toEqual({ x: 1, y: 1 });
    });
  });

  it('names each format as the viewer reads it', () => {
    expect(['original', 'stretch', 'zoom'].map((f) => formatLabel(f as 'original'))).toEqual(['Original', 'Estirar', 'Zoom']);
  });
});
