#!/usr/bin/env node
// Generates a large, deterministic M3U Lista to test parsing at scale (Fase 3).
// Usage: node scripts/large-playlist.mjs [entries=10000] [outFile]   (no outFile: prints to stdout)
// Shape: every 4th entry repeats the Channel before it (an extra Fuente, with a "(n)" suffix),
// some Channels carry no País, and one in 50 has a tvg-id.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const GROUPS = ['news', 'music', 'sports', 'kids', 'movies', 'general'];
const COUNTRIES = ['CL', 'AR', 'MX', 'ES', 'US', null];

/** The text of a Lista with `entries` M3U entries. */
export function generatePlaylist(entries = 10_000) {
  const lines = ['#EXTM3U x-tvg-url="https://epg.example/guide.xml"'];
  for (let i = 0; i < entries; i++) {
    const repeat = i % 4 === 3;
    const channel = i - Math.floor((i + 1) / 4);
    const country = COUNTRIES[channel % COUNTRIES.length];
    const tag = country ? ` [${country}]` : '';
    const id = channel % 50 === 0 ? ` tvg-id="Canal${channel}.${country?.toLowerCase() ?? 'xx'}"` : '';
    const suffix = repeat ? ` (${(i % 7) + 2})` : '';
    lines.push(
      `#EXTINF:-1${id} tvg-logo="https://logos.example/${channel}.png" group-title="${GROUPS[channel % GROUPS.length]}", Canal ${channel}${suffix}${tag}`,
      `https://streams.example/${channel}/${i}/index.m3u8`,
    );
  }
  return lines.join('\n') + '\n';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [count = '10000', outFile] = process.argv.slice(2);
  const text = generatePlaylist(Number(count));
  if (outFile) writeFileSync(outFile, text);
  else process.stdout.write(text);
}
