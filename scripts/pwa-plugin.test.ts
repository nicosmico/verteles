import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { listBuildFiles, writeWorker } from './pwa-plugin';

let dir: string;

function put(path: string, content: string) {
  const full = join(dir, path);
  mkdirSync(join(full, '..'), { recursive: true });
  writeFileSync(full, content);
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'verteles-pwa-'));
  put('index.html', '<html>v1</html>');
  put('assets/index-abc.js', 'console.log(1)');
  put('icon-192.png', 'png');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('listBuildFiles', () => {
  it('lists every file of the build as a relative path, sorted, without the worker itself or dotfiles', () => {
    put('sw.js', 'old worker');
    put('.nojekyll', '');
    expect(listBuildFiles(dir)).toEqual(['assets/index-abc.js', 'icon-192.png', 'index.html']);
  });
});

describe('writeWorker', () => {
  const template = 'self.addEventListener("fetch", () => BUILD);\n';

  /** The build data the worker reads, evaluated from what was written. */
  function writtenBuild() {
    const source = readFileSync(join(dir, 'sw.js'), 'utf8');
    const line = source.split('\n')[0]!;
    return { source, build: JSON.parse(line.slice('const BUILD = '.length, -1)) as { version: string; files: string[] } };
  }

  it('writes sw.js with the files of the build and keeps the template as it is', () => {
    writeWorker(dir, template);
    const { source, build } = writtenBuild();
    expect(build.files).toEqual(['assets/index-abc.js', 'icon-192.png', 'index.html']);
    expect(source.endsWith(template)).toBe(true);
  });

  it('gives the same version to the same build, however many times it runs', () => {
    writeWorker(dir, template);
    const first = writtenBuild().build.version;
    writeWorker(dir, template);
    expect(writtenBuild().build.version).toBe(first);
  });

  it('changes the version when a file changes, so browsers see a new worker', () => {
    writeWorker(dir, template);
    const before = writtenBuild().build.version;
    put('index.html', '<html>v2</html>');
    writeWorker(dir, template);
    expect(writtenBuild().build.version).not.toBe(before);
  });

  it('changes the version when the worker code changes', () => {
    writeWorker(dir, template);
    const before = writtenBuild().build.version;
    writeWorker(dir, `${template}// fix\n`);
    expect(writtenBuild().build.version).not.toBe(before);
  });
});
