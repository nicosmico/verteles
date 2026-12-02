import { describe, expect, it } from 'vitest';
import { cleanChannelName, countryPlaylistUrl, isIptvOrgUrl, qualityOf, translateCategory } from './iptvOrg';

describe('iptv-org Listas', () => {
  it('has one Lista per country, with the code in lowercase', () => {
    expect(countryPlaylistUrl('CL')).toBe('https://iptv-org.github.io/iptv/countries/cl.m3u');
    expect(countryPlaylistUrl('uk')).toBe('https://iptv-org.github.io/iptv/countries/uk.m3u');
  });

  it('recognizes its own Listas by host, and nothing else', () => {
    expect(isIptvOrgUrl('https://iptv-org.github.io/iptv/countries/cl.m3u')).toBe(true);
    expect(isIptvOrgUrl('https://raw.githubusercontent.com/Alplox/json-teles/refs/heads/main/channels.m3u')).toBe(false);
    expect(isIptvOrgUrl('https://example.com/iptv-org.github.io/x.m3u')).toBe(false);
    expect(isIptvOrgUrl('not a url')).toBe(false);
  });

  it('drops the quality and the flags from a Channel name', () => {
    expect(cleanChannelName('13C (1080p)')).toBe('13C');
    expect(cleanChannelName('Canal 9 (576p) [Geo-blocked]')).toBe('Canal 9');
    expect(cleanChannelName('Radio X [Not 24/7;Geo-blocked]')).toBe('Radio X');
    expect(cleanChannelName('TVN [Not 24/7] (480p)')).toBe('TVN');
    expect(cleanChannelName('Canal (2) HD')).toBe('Canal (2) HD');
    expect(cleanChannelName('Solo nombre')).toBe('Solo nombre');
  });

  it('reads the quality and whether a Source is geo-blocked from the title', () => {
    expect(qualityOf('13C (1080p)')).toEqual({ height: 1080, geoBlocked: false });
    expect(qualityOf('Canal 9 (360p) [Geo-blocked]')).toEqual({ height: 360, geoBlocked: true });
    expect(qualityOf('Radio [Not 24/7;Geo-blocked]')).toEqual({ height: 0, geoBlocked: true });
    expect(qualityOf('Sin dato')).toEqual({ height: 0, geoBlocked: false });
  });

  it('translates the categories to Spanish, keeping the unknown ones', () => {
    expect(translateCategory('News')).toBe('Noticias');
    expect(translateCategory('sports')).toBe('Deportes');
    expect(translateCategory('Undefined')).toBe('Otros');
    expect(translateCategory('Animation;Kids')).toBe('Animación');
    expect(translateCategory('Zoo')).toBe('Zoo');
  });
});
