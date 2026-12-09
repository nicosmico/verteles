// The web build's PWA pieces (docs/specs/fase-4-app-instalable.md): head tags for the manifest and iOS, and the
// service worker, written into the build folder once every other file is there. The Tizen build never uses this.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { HtmlTagDescriptor, Plugin } from 'vite';

const WORKER_FILE = 'sw.js';
const BRAND_COLOR = '#17110C';

/** Every file of the build as a sorted, slash-separated path relative to `dir`, except the worker itself and dotfiles. */
export function listBuildFiles(dir: string): string[] {
  const files: string[] = [];
  const walk = (folder: string) => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) walk(path);
      else files.push(relative(dir, path).split(sep).join('/'));
    }
  };
  walk(dir);
  // Dotfiles (.nojekyll) are for the host, not the app.
  return files.filter((file) => file !== WORKER_FILE && !file.split('/').some((part) => part.startsWith('.'))).sort();
}

/**
 * Writes `dir/sw.js`: the template preceded by `BUILD`, the files to keep and a version. The version hashes
 * the worker's own code and every file, so `sw.js` changes (and browsers see a new worker) exactly when
 * something the viewer would get changes.
 */
export function writeWorker(dir: string, template: string): void {
  const files = listBuildFiles(dir);
  const hash = createHash('sha256').update(template);
  for (const file of files) hash.update(file).update(readFileSync(join(dir, file)));
  writeFileSync(join(dir, WORKER_FILE), workerSource(template, { version: hash.digest('hex').slice(0, 12), files }));
}

/** What the worker runs: the template with the build's data in front of it. */
export function workerSource(template: string, build: { version: string; files: string[] }): string {
  return `const BUILD = ${JSON.stringify(build)};\n${template}`;
}

const HEAD_TAGS: HtmlTagDescriptor[] = [
  { tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' }, injectTo: 'head' },
  { tag: 'meta', attrs: { name: 'theme-color', content: BRAND_COLOR }, injectTo: 'head' },
  // iPhone only opens full screen from the home screen with these; the standard name is for the rest.
  { tag: 'meta', attrs: { name: 'mobile-web-app-capable', content: 'yes' }, injectTo: 'head' },
  { tag: 'meta', attrs: { name: 'apple-mobile-web-app-capable', content: 'yes' }, injectTo: 'head' },
  { tag: 'meta', attrs: { name: 'apple-mobile-web-app-title', content: 'Verteles' }, injectTo: 'head' },
  { tag: 'meta', attrs: { name: 'apple-mobile-web-app-status-bar-style', content: 'black' }, injectTo: 'head' },
];

export function pwa(workerTemplatePath: string): Plugin {
  let outDir = '';
  return {
    name: 'verteles:pwa',
    apply: 'build',
    configResolved(config) {
      outDir = join(config.root, config.build.outDir);
    },
    transformIndexHtml: () => HEAD_TAGS,
    // After the public folder is copied, so the icons and the manifest are in the list.
    closeBundle() {
      if (outDir) writeWorker(outDir, readFileSync(workerTemplatePath, 'utf8'));
    },
  };
}
