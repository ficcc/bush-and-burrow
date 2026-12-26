import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { licences } from '../../build/files.ts';

test('the site carries the licence of everything in it that others made', () => {
  const text = licences();
  const own = ['styles', 'front'].map((name) => readFileSync(`site/src/${name}.css`, 'utf8')).join('\n');
  const others = new Set([...own.matchAll(/@import "((?:@[a-z-]+\/)?[a-z][a-z\d-]*)/g)].map((m) => m[1]!));
  expect([...others].sort()).toEqual(['@fontsource/source-sans-3', '@fontsource/source-serif-4']);
  for (const name of others) expect(text).toContain(readFileSync(`node_modules/${name}/LICENSE`, 'utf8').split('\n').slice(1).join('\n').trim());
  // The 3D of the first screen. Its own code asks for nothing else.
  const turns = readdirSync('site/src/turn').map((name) => readFileSync(`site/src/turn/${name}`, 'utf8')).join('\n') + readdirSync('models', { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.ts')).map((name) => readFileSync(`models/${name}`, 'utf8')).join('\n');
  expect(new Set([...turns.matchAll(/from '([^.'][^']*)'/g)].map((m) => m[1]!.split('/')[0]))).toEqual(new Set(['three']));
  expect(text).toContain(readFileSync('node_modules/three/LICENSE', 'utf8').trim());
  // Who made them, as they say it themselves.
  expect(text).toMatch(/Source Serif 4.*\n+.*Adobe.*Reserved Font Name ‘Source’/);
  expect(text).toMatch(/Source Sans 3.*\n+.*Adobe.*Reserved Font Name ‘Source’/);
});
