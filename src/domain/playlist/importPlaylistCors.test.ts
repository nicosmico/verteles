import { describe, expect, it } from 'vitest';
import { importPlaylist, importPlaylistInChunks } from './importPlaylist';

const m3u = (...lines: string[]) => ['#EXTM3U', ...lines].join('\n');

describe('Sources a browser can read (verteles-cors)', () => {
  const lista = m3u(
    '#EXTINF:-1 tvg-id="uno",Uno [CL]\nhttps://s/uno-a.m3u8',
    '#EXTINF:-1 tvg-id="uno" verteles-cors="1",Uno [CL]\nhttps://s/uno-b.m3u8',
    '#EXTINF:-1 tvg-id="uno" verteles-cors="1",Uno [CL]\nhttps://s/uno-c.m3u8',
    '#EXTINF:-1 tvg-id="uno",Uno [CL]\nhttp://s/uno-d.m3u8',
    '#EXTINF:-1 tvg-id="dos",Dos [CL]\nhttps://s/dos-a.m3u8',
    '#EXTINF:-1 tvg-id="dos",Dos [CL]\nhttps://s/dos-b.m3u8',
  );

  it('keep the Lista order when the Lista is imported for the TV, which has no CORS limit', () => {
    const channels = importPlaylist(lista);
    expect(channels[0]?.sources).toEqual(['https://s/uno-a.m3u8', 'https://s/uno-b.m3u8', 'https://s/uno-c.m3u8', 'http://s/uno-d.m3u8']);
  });

  it('go first on the web, each group in the Lista order, and a Channel with none keeps its order', () => {
    const channels = importPlaylist(lista, { corsFirst: true });
    expect(channels[0]?.sources).toEqual(['https://s/uno-b.m3u8', 'https://s/uno-c.m3u8', 'https://s/uno-a.m3u8', 'http://s/uno-d.m3u8']);
    expect(channels[1]?.sources).toEqual(['https://s/dos-a.m3u8', 'https://s/dos-b.m3u8']);
  });

  it('change nothing in a Lista that does not carry the attribute', () => {
    const plain = m3u('#EXTINF:-1,Uno [CL]\nhttps://s/a.m3u8', '#EXTINF:-1,Uno [CL]\nhttps://s/b.m3u8');
    expect(importPlaylist(plain, { corsFirst: true })).toEqual(importPlaylist(plain));
  });

  it('also apply when parsing in chunks', async () => {
    const [channel] = await importPlaylistInChunks(lista, { corsFirst: true, chunkSize: 2, yieldThread: async () => {} });
    expect(channel?.sources.slice(0, 2)).toEqual(['https://s/uno-b.m3u8', 'https://s/uno-c.m3u8']);
  });
});

describe('Sources a page served over https cannot load (http)', () => {
  const lista = m3u(
    '#EXTINF:-1 tvg-id="tvn" verteles-cors="1",TVN [CL]\nhttp://s/tvn-a.m3u8',
    '#EXTINF:-1 tvg-id="tvn",TVN [CL]\nhttps://s/tvn-b.m3u8',
    '#EXTINF:-1 tvg-id="tvn" verteles-cors="1",TVN [CL]\nhttps://s/tvn-c.m3u8',
    '#EXTINF:-1 tvg-id="tvn",TVN [CL]\nHTTP://s/tvn-d.m3u8',
  );

  it('go last, after every https one, and keep the CORS order within each group', () => {
    const [channel] = importPlaylist(lista, { corsFirst: true, httpLast: true });
    expect(channel?.sources).toEqual(['https://s/tvn-c.m3u8', 'https://s/tvn-b.m3u8', 'http://s/tvn-a.m3u8', 'HTTP://s/tvn-d.m3u8']);
  });

  it('stay where they are without the option (the TV, or the web served over http)', () => {
    const [channel] = importPlaylist(lista, { corsFirst: true });
    expect(channel?.sources).toEqual(['http://s/tvn-a.m3u8', 'https://s/tvn-c.m3u8', 'https://s/tvn-b.m3u8', 'HTTP://s/tvn-d.m3u8']);
  });

  it('also apply to a Lista with no verteles-cors, and when parsing in chunks', async () => {
    const plain = m3u('#EXTINF:-1,Uno [CL]\nhttp://s/a.m3u8', '#EXTINF:-1,Uno [CL]\nhttps://s/b.m3u8');
    expect(importPlaylist(plain, { httpLast: true })[0]?.sources).toEqual(['https://s/b.m3u8', 'http://s/a.m3u8']);
    const [channel] = await importPlaylistInChunks(lista, { corsFirst: true, httpLast: true, chunkSize: 1, yieldThread: async () => {} });
    expect(channel?.sources[0]).toBe('https://s/tvn-c.m3u8');
  });
});
