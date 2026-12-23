// The Listas de origen of Verteles Chile (data/chile/origenes.json): reads them, downloads them and falls back on the
// last good copy of each one when a download fails. Network and files stay in the callers: the fetch and the copies
// come in as arguments, so the tests run with a fake fetch. See docs/specs/fase-5-chile-completo.md.

/** How long one download may take, and how big it may be: Free-TV's world-wide Lista is ≈ 580 KB, the rest are smaller. */
export const DOWNLOAD_TIMEOUT_MS = 30_000;
export const MAX_BYTES = 5 * 1024 * 1024;

const FILTERS = ['all', 'country-tag', 'chile-group'];

/** Reads `origenes.json` into the origins the merge takes (without their text yet). */
export function parseOrigins(text) {
  const raw = JSON.parse(text);
  const list = raw?.origenes;
  if (!Array.isArray(list)) throw new Error('origenes.json: "origenes" debe ser una lista');
  const ids = new Set();
  return list.map((item, at) => {
    const where = `origenes.json: el origen ${at + 1}`;
    if (typeof item?.id !== 'string' || !item.id) throw new Error(`${where} no tiene "id"`);
    if (ids.has(item.id)) throw new Error(`origenes.json: el id "${item.id}" está repetido`);
    ids.add(item.id);
    if (typeof item.url !== 'string' || !/^https:\/\//.test(item.url)) throw new Error(`origenes.json: "${item.id}" necesita una "url" https`);
    if (typeof item.prioridad !== 'number') throw new Error(`origenes.json: "${item.id}" necesita una "prioridad" numérica`);
    if (typeof item.activa !== 'boolean') throw new Error(`origenes.json: "${item.id}" necesita "activa": true o false`);
    if (!FILTERS.includes(item.filtro)) throw new Error(`origenes.json: el "filtro" de "${item.id}" debe ser uno de ${FILTERS.join(', ')}`);
    if (typeof item.licencia !== 'string' || !item.licencia) throw new Error(`origenes.json: "${item.id}" necesita su "licencia"`);
    return { id: item.id, url: item.url, priority: item.prioridad, active: item.activa, filter: item.filtro, license: item.licencia };
  });
}

/**
 * The text of a Lista downloaded with a time limit and a size limit. Throws (with a short reason for the report) when
 * it does not answer in time, answers with an error, is bigger than `maxBytes`, or is not an M3U (a 200 with an HTML
 * error page must not replace a good copy; `requireM3u: false` is for the JSON report of the previous run).
 */
export async function downloadText(url, { fetch = globalThis.fetch, timeoutMs = DOWNLOAD_TIMEOUT_MS, maxBytes = MAX_BYTES, requireM3u = true } = {}) {
  const signal = AbortSignal.timeout(timeoutMs);
  const tooBig = () => new Error(`más de ${maxBytes} bytes`);
  try {
    const response = await fetch(url, { signal, redirect: 'follow' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    if (Number(response.headers.get('content-length')) > maxBytes) throw tooBig();
    const chunks = [];
    let bytes = 0;
    if (response.body) {
      const reader = response.body.getReader();
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          bytes += value.length;
          if (bytes > maxBytes) throw tooBig();
          chunks.push(value);
        }
      } finally {
        // Closes the connection if we stopped early, so none is left hanging.
        await reader.cancel().catch(() => {});
      }
    }
    const text = new TextDecoder().decode(Buffer.concat(chunks));
    if (requireM3u && !text.replace(/^﻿/, '').trimStart().startsWith('#EXTM3U')) throw new Error('no es un M3U');
    return text;
  } catch (error) {
    if (signal.aborted) throw new Error(`sin respuesta en ${timeoutMs / 1000} s`);
    throw error instanceof Error ? error : new Error(String(error));
  }
}

/**
 * Downloads every active origin. Each good download is the origin's new "última copia buena" (it comes back in
 * `copies`, for the caller to store); when it fails, `lastGood(id)` supplies the previous one and the origin is marked
 * `stale` with the reason. An inactive origin is skipped. An origin that failed and has no copy brings nothing: it is
 * reported with its error and without `stale`.
 *
 * `previousDownloadedAt` says when each last good copy was downloaded (from the previous report).
 */
export async function loadOrigins(origins, { fetch, lastGood, previousDownloadedAt = {}, now = new Date().toISOString(), timeoutMs, maxBytes }) {
  const copies = [];
  const loaded = await Promise.all(
    origins.map(async ({ url, ...origin }) => {
      if (!origin.active) return { ...origin, text: '', stale: false, downloadedAt: null, error: null };
      try {
        const text = await downloadText(url, { fetch, timeoutMs, maxBytes });
        copies.push({ id: origin.id, text });
        return { ...origin, text, stale: false, downloadedAt: now, error: null };
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        const copy = await lastGood(origin.id);
        if (copy === null) return { ...origin, text: '', stale: false, downloadedAt: null, error: `${reason}; sin copia buena anterior` };
        copies.push({ id: origin.id, text: copy });
        return { ...origin, text: copy, stale: true, downloadedAt: previousDownloadedAt[origin.id] ?? null, error: reason };
      }
    }),
  );
  return { origins: loaded, copies };
}
