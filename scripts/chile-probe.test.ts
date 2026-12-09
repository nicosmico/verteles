import { describe, expect, it } from 'vitest';
import { outcomeOfProbe, probeSources, type Prober, type ProberResult } from './chile-probe.mjs';

const answer = (over: Partial<ProberResult> = {}): ProberResult => ({
  url: 'https://a.example/x.m3u8', status: 200, manifest: true, allowOrigin: null, contentType: 'application/vnd.apple.mpegurl', ...over,
});

describe('outcomeOfProbe', () => {
  it('is ok for a 200 whose body is a manifest', () => {
    expect(outcomeOfProbe(answer())).toEqual({ estado: 'ok', cors: false });
  });

  it('records cors only when the page origin may read it: * or the web origin', () => {
    expect(outcomeOfProbe(answer({ allowOrigin: '*' }))).toEqual({ estado: 'ok', cors: true });
    expect(outcomeOfProbe(answer({ allowOrigin: 'https://nicosmico.github.io' }))).toEqual({ estado: 'ok', cors: true });
    expect(outcomeOfProbe(answer({ allowOrigin: 'https://other.example' }))).toEqual({ estado: 'ok', cors: false });
  });

  it('does not count cors for a master playlist whose variant the page could not read', () => {
    const master = { allowOrigin: '*', variantUrl: 'https://a.example/low.m3u8', variantStatus: 200, variantManifest: true };

    expect(outcomeOfProbe(answer({ ...master, corsVariant: true }))).toEqual({ estado: 'ok', cors: true });
    expect(outcomeOfProbe(answer({ ...master, corsVariant: false }))).toEqual({ estado: 'ok', cors: false });
  });

  it('treats 403 and 451 as a country block, not as a failure', () => {
    expect(outcomeOfProbe(answer({ status: 403, manifest: false }))).toEqual({ estado: 'geo', cors: false });
    expect(outcomeOfProbe(answer({ status: 451, manifest: false }))).toEqual({ estado: 'geo', cors: false });
  });

  it('treats a redirect to another site that ends in an HTML page as a block page', () => {
    const page = answer({ manifest: false, contentType: 'text/html; charset=utf-8', finalUrl: 'https://bloqueo.example/no-disponible' });

    expect(outcomeOfProbe(page)).toEqual({ estado: 'geo', cors: false });
    // The same HTML on the same host is just a broken Source.
    expect(outcomeOfProbe({ ...page, finalUrl: 'https://a.example/error' }).estado).toBe('falla');
  });

  it('fails on a timeout, DNS error, 404, 410, 5xx, and on a 200 that is not a manifest', () => {
    for (const result of [
      { status: null, error: 'timeout' },
      { status: null, error: 'ENOTFOUND' },
      { status: 404 },
      { status: 410 },
      { status: 502 },
      { status: 200, manifest: false, contentType: 'text/html' },
    ]) {
      expect(outcomeOfProbe(answer(result)), JSON.stringify(result)).toEqual({ estado: 'falla', cors: false });
    }
  });

  it('asks a master playlist for its first variant: a dead variant is a failure, a blocked one a country block', () => {
    const master = { variantUrl: 'https://a.example/low.m3u8' };

    expect(outcomeOfProbe(answer({ ...master, variantStatus: 200, variantManifest: true })).estado).toBe('ok');
    expect(outcomeOfProbe(answer({ ...master, variantStatus: 404, variantManifest: false })).estado).toBe('falla');
    expect(outcomeOfProbe(answer({ ...master, variantStatus: null, variantManifest: null })).estado).toBe('falla');
    expect(outcomeOfProbe(answer({ ...master, variantStatus: 200, variantManifest: false })).estado).toBe('falla');
    expect(outcomeOfProbe(answer({ ...master, variantStatus: 403, variantManifest: false })).estado).toBe('geo');
  });
});

const urls = (n: number) => Array.from({ length: n }, (_, i) => `https://a.example/${i}.m3u8`);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('probeSources', () => {
  it('probes every distinct URL once and gives each its outcome', async () => {
    const asked: string[] = [];
    const prober: Prober = async (url) => {
      asked.push(url);
      return answer({ status: url.endsWith('/1.m3u8') ? 404 : 200, allowOrigin: '*' });
    };

    const { outcomes, unprobed } = await probeSources([...urls(3), ...urls(3)], { prober });

    expect(asked.sort()).toEqual(urls(3));
    expect([...outcomes.entries()]).toEqual([
      [urls(3)[0], { estado: 'ok', cors: true }],
      [urls(3)[1], { estado: 'falla', cors: false }],
      [urls(3)[2], { estado: 'ok', cors: true }],
    ]);
    expect(unprobed).toBe(0);
  });

  it('never has more than `concurrency` requests in flight (20 by default)', async () => {
    let inFlight = 0;
    let peak = 0;
    const prober: Prober = async () => {
      peak = Math.max(peak, ++inFlight);
      await sleep(2);
      inFlight--;
      return answer();
    };

    await probeSources(urls(60), { prober });
    expect(peak).toBe(20);

    peak = 0;
    await probeSources(urls(60), { prober, concurrency: 5 });
    expect(peak).toBe(5);
  });

  it('gives every request its time limit', async () => {
    const limits: number[] = [];
    await probeSources(urls(2), { prober: async (_url, { timeoutMs }) => (limits.push(timeoutMs), answer()) });

    expect(limits).toEqual([8000, 8000]);
  });

  it('a prober that throws is a failure of that Source, not of the run', async () => {
    const prober: Prober = async (url) => {
      if (url.endsWith('/0.m3u8')) throw new Error('boom');
      return answer();
    };

    const { outcomes } = await probeSources(urls(2), { prober });

    expect(outcomes.get(urls(2)[0] as string)?.estado).toBe('falla');
    expect(outcomes.get(urls(2)[1] as string)?.estado).toBe('ok');
  });

  it('stops at the total time: aborts what is in flight, starts nothing else and counts the rest as not probed', async () => {
    let started = 0;
    const aborted: string[] = [];
    // The first 2 requests answer at once; the next ones hang until the signal aborts them.
    const prober: Prober = (url, { signal }) => {
      started++;
      if (started <= 2) return Promise.resolve(answer());
      return new Promise((resolve) =>
        signal.addEventListener('abort', () => {
          aborted.push(url);
          resolve({ status: null, error: 'aborted' });
        }),
      );
    };

    const begun = Date.now();
    const { outcomes, unprobed } = await probeSources(urls(10), { prober, concurrency: 3, totalMs: 40 });

    expect(Date.now() - begun).toBeLessThan(1000);
    expect(outcomes.size).toBe(2);
    expect(unprobed).toBe(8);
    // Every request that hung was aborted, and the ones that never started stay that way (3 in flight at most).
    expect(aborted).toHaveLength(3);
    expect(started).toBe(5);
  });

  it('ends on time even when a prober ignores the signal', async () => {
    const prober: Prober = () => new Promise(() => {});

    const begun = Date.now();
    const { outcomes, unprobed } = await probeSources(urls(4), { prober, totalMs: 30 });

    expect(Date.now() - begun).toBeLessThan(1000);
    expect(outcomes.size).toBe(0);
    expect(unprobed).toBe(4);
  });
});
