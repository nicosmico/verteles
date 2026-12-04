import { describe, expect, it } from 'vitest';
import { allowsOrigin, classify, firstVariantUrl, parseEntries, summarize, type ProbeResult } from './probe-sources.mjs';

const M3U = `#EXTM3U
#EXTINF:-1 tvg-name="TVN" group-title="news", TVN (1) [CL]
https://a.example/tvn.m3u8
#EXTINF:-1 tvg-name="TVN" group-title="news", TVN (2) [CL]
https://b.example/tvn.m3u8
#EXTINF:-1 group-title="news", Mega [CL]
https://c.example/mega.m3u8
#EXTINF:-1 group-title="news", Globo [BR]
https://d.example/globo.m3u8
`;

describe('parseEntries', () => {
  it('lists each Source with its Channel name, without the (n) suffix', () => {
    expect(parseEntries(M3U, 'CL')).toEqual([
      { channel: 'TVN [CL]', url: 'https://a.example/tvn.m3u8' },
      { channel: 'TVN [CL]', url: 'https://b.example/tvn.m3u8' },
      { channel: 'Mega [CL]', url: 'https://c.example/mega.m3u8' },
    ]);
  });
  it('takes every country when none is given', () => {
    expect(parseEntries(M3U)).toHaveLength(4);
  });
});

describe('allowsOrigin', () => {
  it('accepts * and the page origin, nothing else', () => {
    expect(allowsOrigin('*')).toBe(true);
    expect(allowsOrigin('https://nicosmico.github.io')).toBe(true);
    expect(allowsOrigin('https://other.example')).toBe(false);
    expect(allowsOrigin(null)).toBe(false);
  });
});

const result = (over: Partial<ProbeResult>): ProbeResult => ({
  channel: 'TVN [CL]', url: 'https://a/x.m3u8', status: 200, error: null, allowOrigin: null, contentType: null, manifest: true, ...over,
});

describe('summarize', () => {
  it('counts Sources that answer with CORS, without CORS and not at all, per Channel and overall', () => {
    const summary = summarize([
      result({ allowOrigin: '*' }),
      result({}),
      result({ channel: 'Mega [CL]', status: 404 }),
      result({ channel: 'Mega [CL]', status: null, error: 'timeout' }),
    ]);
    expect(classify(result({ status: 404 }))).toBe('unreachable');
    expect(summary.global).toEqual({ total: 4, okWithCors: 1, okWithoutCors: 1, unreachable: 2 });
    expect(summary.channels).toEqual([
      { channel: 'TVN [CL]', total: 2, okWithCors: 1, okWithoutCors: 1, unreachable: 0 },
      { channel: 'Mega [CL]', total: 2, okWithCors: 0, okWithoutCors: 0, unreachable: 2 },
    ]);
  });
});

describe('firstVariantUrl', () => {
  const master = '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1000\nlow/index.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=2000\nhigh/index.m3u8\n';
  it('is the first variant of a master playlist, resolved against the manifest URL', () => {
    expect(firstVariantUrl(master, 'https://a.example/live/master.m3u8')).toBe('https://a.example/live/low/index.m3u8');
  });
  it('is null for a media playlist', () => {
    expect(firstVariantUrl('#EXTM3U\n#EXTINF:6,\nseg1.ts\n', 'https://a.example/x.m3u8')).toBeNull();
  });
  it('counts a master whose variant has no CORS as without CORS', () => {
    expect(classify(result({ allowOrigin: '*', corsVariant: false }))).toBe('okWithoutCors');
    expect(classify(result({ allowOrigin: '*', corsVariant: true }))).toBe('okWithCors');
  });
});
