import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface ManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
}

const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as {
  name: string;
  short_name: string;
  start_url: string;
  scope: string;
  display: string;
  id?: string;
  icons: ManifestIcon[];
};

/** Width and height from a PNG's IHDR chunk. */
function pngSize(path: string) {
  const bytes = readFileSync(path);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe('web app manifest', () => {
  it('opens as its own window from the folder it is served from, so GitHub Pages sub-paths and PR previews work', () => {
    expect(manifest.start_url).toBe('./');
    expect(manifest.scope).toBe('./');
    expect(manifest.display).toBe('standalone');
    // Without an id the start_url is the identity: a preview is not mistaken for the published app.
    expect(manifest.id).toBeUndefined();
  });

  it('is named Verteles', () => {
    expect(manifest.name).toBe('Verteles');
    expect(manifest.short_name).toBe('Verteles');
  });

  it('has 192 and 512 icons for any purpose and a maskable one, all relative and as big as they claim', () => {
    const find = (size: string, purpose: string) =>
      manifest.icons.find((icon) => icon.sizes === size && (icon.purpose ?? 'any') === purpose);
    for (const icon of [find('192x192', 'any'), find('512x512', 'any'), find('512x512', 'maskable')]) {
      expect(icon).toBeDefined();
    }
    for (const icon of manifest.icons) {
      expect(icon.src.startsWith('./')).toBe(true);
      expect(icon.type).toBe('image/png');
      const file = `public/${icon.src.slice(2)}`;
      expect(existsSync(file)).toBe(true);
      const [width] = icon.sizes.split('x').map(Number);
      expect(pngSize(file)).toEqual({ width, height: width });
    }
  });
});
