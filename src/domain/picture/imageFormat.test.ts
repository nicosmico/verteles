import { describe, expect, it } from 'vitest';
import { formatKey, formatLabel, formatOf, nextFormat, readFormats, withFormat } from './imageFormat';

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

  it('names each format as the viewer reads it', () => {
    expect(['original', 'stretch', 'zoom'].map((f) => formatLabel(f as 'original'))).toEqual(['Original', 'Estirar', 'Zoom']);
  });
});
