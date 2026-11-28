import { describe, expect, it } from 'vitest';
import type { Channel } from '../../domain/playlist/channel';
import { readLastChannel } from './lastChannel';

const radioAdn: Channel = {
  key: 'radio adn [cl]',
  number: 2,
  name: 'Radio ADN',
  logo: 'https://example.com/adn.svg',
  group: 'music',
  country: 'CL',
  sources: ['https://example.com/adn.m3u8'],
};

describe('the last Channel watched, as saved in Storage', () => {
  it('is saved whole, so it can be tuned before the Lista loads', () => {
    expect(readLastChannel(radioAdn)).toEqual({ key: 'radio adn [cl]', channel: radioAdn });
  });

  it('saved by an older version (only its Identidad de canal) keeps the key, without a Channel to tune early', () => {
    expect(readLastChannel('radio adn [cl]')).toEqual({ key: 'radio adn [cl]', channel: null });
  });

  it('is nothing when absent', () => {
    expect(readLastChannel(undefined)).toBeNull();
    expect(readLastChannel('')).toBeNull();
  });

  it('falls back to the key when the saved Channel is damaged', () => {
    expect(readLastChannel({ key: 'tvn [cl]', sources: 'not a list' })).toEqual({ key: 'tvn [cl]', channel: null });
    expect(readLastChannel({ key: 'tvn [cl]', number: 7, name: 'TVN', sources: [] })).toEqual({ key: 'tvn [cl]', channel: null });
    expect(readLastChannel({ name: 'no key' })).toBeNull();
    expect(readLastChannel(42)).toBeNull();
  });
});
