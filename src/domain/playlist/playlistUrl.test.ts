import { describe, expect, it } from 'vitest';
import { parsePlaylistUrl } from './playlistUrl';

describe('URL of a Lista', () => {
  it('accepts http and https', () => {
    expect(parsePlaylistUrl('https://a.com/x.m3u', [])).toEqual({ ok: true, url: 'https://a.com/x.m3u' });
    expect(parsePlaylistUrl('  http://a.com/x.m3u ', [])).toEqual({ ok: true, url: 'http://a.com/x.m3u' });
  });

  it('assumes https when typed without a scheme (typing on a TV is slow)', () => {
    expect(parsePlaylistUrl('a.com/x.m3u', [])).toEqual({ ok: true, url: 'https://a.com/x.m3u' });
  });

  it('refuses an empty one', () => {
    expect(parsePlaylistUrl('   ', [])).toEqual({ ok: false, reason: 'empty' });
  });

  it('refuses other schemes and text that is not an address', () => {
    expect(parsePlaylistUrl('ftp://a.com/x.m3u', [])).toEqual({ ok: false, reason: 'invalid' });
    expect(parsePlaylistUrl('file:///etc/passwd', [])).toEqual({ ok: false, reason: 'invalid' });
    expect(parsePlaylistUrl('hola mundo', [])).toEqual({ ok: false, reason: 'invalid' });
  });

  it('refuses a Lista already saved', () => {
    expect(parsePlaylistUrl('https://a.com/x.m3u', ['https://a.com/x.m3u'])).toEqual({ ok: false, reason: 'duplicate' });
  });
});
