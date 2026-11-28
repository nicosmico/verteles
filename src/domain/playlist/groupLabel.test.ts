import { describe, expect, it } from 'vitest';
import { groupLabel } from './groupLabel';

describe('groupLabel', () => {
  it.each([
    ['news', 'Noticias'],
    ['general', 'General'],
    ['music', 'Música'],
    ['animation', 'Animación'],
    ['religious', 'Religión'],
    ['outdoor', 'Aire libre'],
    ['legislative', 'Legislativo'],
    ['entertainment', 'Entretención'],
    ['culture', 'Cultura'],
  ])('shows the Grupo %s as %s', (group, label) => {
    expect(groupLabel(group)).toBe(label);
  });

  it('capitalizes Grupos it does not know and ignores case and spaces', () => {
    expect(groupLabel('sports')).toBe('Sports');
    expect(groupLabel(' NEWS ')).toBe('Noticias');
  });

  it('has no label for a Channel without Grupo', () => {
    expect(groupLabel(null)).toBeNull();
    expect(groupLabel('  ')).toBeNull();
  });
});
