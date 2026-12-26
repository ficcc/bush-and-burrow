import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { PAGES, sitemap } from '../../build/files.ts';
import { fillPage } from '../../build/pages.ts';
import { ANIMALS, CREDITS, SITE } from '../../content/load.ts';
import { KINDS } from '../../site/src/turn/animals.ts';
import { IDS, sister } from './sisters.ts';

const filled = Object.fromEntries(PAGES.map((page) => [page, fillPage(readFileSync(`site/${page}`, 'utf8'), page, { site: SITE, animals: ANIMALS, credits: CREDITS })]));
const front = filled['index.html']!;
const meta = (html: string, name: string) => new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`).exec(html)?.[1];
const linksOf = (html: string) => [...html.matchAll(/<a[^>]* href="([^"]+)"/g)].map((m) => m[1]!);

describe.each(PAGES)('%s', (page) => {
  const html = filled[page]!;
  test('says what it is, in a length that search engines show', () => {
    const title = /<title>(.*)<\/title>/.exec(html)![1]!;
    expect(title).toContain(SITE.name);
    expect(title.length).toBeLessThanOrEqual(65);
    expect(meta(html, 'description')!.length).toBeGreaterThan(70);
    expect(meta(html, 'description')!.length).toBeLessThanOrEqual(155);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('<html lang="en-AU">');
  });
  test('gives one address for itself, and a picture for sharing that exists', () => {
    const own = SITE.address + (page === 'index.html' ? '' : page);
    expect(html).toContain(`<link rel="canonical" href="${own}">`);
    expect(meta(html, 'og:url')).toBe(own);
    expect(meta(html, 'og:image')).toBe(`${SITE.address}share.jpg`);
    const jpg = readFileSync('site/public/share.jpg');
    const size = jpg.indexOf(Buffer.from([0xff, 0xc0]));
    expect([jpg.readUInt16BE(size + 7), jpg.readUInt16BE(size + 5)]).toEqual([1200, 630]);
    expect(existsSync('site/public/icon.png')).toBe(true);
  });
  test('is whole: nothing is left to fill, and its only script is the one that turns the animals', () => {
    expect(html).not.toMatch(/data-(doors|scenes|repositories|credits)|<!-- head|undefined|null|\{(three|Three|animals)\}/);
    const turns = '<script type="module" src="./src/turn/start.ts"></script>';
    expect(html.includes(turns)).toBe(page === 'index.html');
    expect(html.replace(/<script type="application\/ld\+json">.*?<\/script>/s, '').replace(turns, '')).not.toMatch(/<script|\son\w+=/);
  });
  test('its links within this site lead somewhere', () => {
    for (const link of linksOf(html).filter((l) => !l.startsWith('http'))) {
      const [file, id] = link.split('#');
      expect(filled[file || page], link).toBeDefined();
      if (id) expect(filled[file || page], link).toContain(`id="${id}"`);
    }
  });
});

test.each(ANIMALS)('$title: its links lead to pages and places that its site has', (animal) => {
  const { files, read } = sister(animal.id);
  const links = linksOf(front).filter((l) => l.startsWith(animal.address)).map((l) => l.slice(animal.address.length));
  expect(new Set(links)).toEqual(new Set(['', animal.story, animal.sources, ...animal.games.map((g) => g.to)]));
  for (const link of links) {
    const [file, id] = link.split('#');
    expect(files, link).toContain(`site/${file || 'index.html'}`);
    // Some parts of a page are put in while its site is built, or named by its scripts.
    if (id) expect(read(`site/${file}`), link).toMatch(new RegExp(`(id|data-part|data-game|data-id)="${id}"`));
  }
  expect(front).toContain(`href="${animal.repository}"`);
  for (const picture of animal.games) expect(existsSync(`site/src/pictures/games/${picture.picture}`), picture.picture).toBe(true);
});

test('the map for search engines has every page of every site, and nothing else', () => {
  const listed = [...sitemap(SITE.address, ANIMALS).matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]!);
  const pages = (files: string[]) => files.map((f) => /^site\/([\w-]+\.html)$/.exec(f)?.[1]).filter((f) => f !== undefined).map((f) => f.replace('index.html', ''));
  // The page of one whale is empty until a whale is named in its address.
  const wanted = [...pages(readdirSync('site').map((f) => `site/${f}`)).map((p) => SITE.address + p), ...ANIMALS.flatMap((a) => pages(sister(a.id).files).filter((p) => p !== 'whale.html').map((p) => a.address + p))];
  expect([...listed].sort()).toEqual([...wanted].sort());
});

test('what search engines are told is what the page says', () => {
  const told = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(front)![1]!) as { name: string; url: string; description: string; hasPart: { name: string; url: string }[] };
  expect(told.name).toBe(SITE.name);
  expect(told.url).toBe(SITE.address);
  expect(told.description).toBe(meta(front, 'description'));
  expect(front).toContain(`<h1>${SITE.name}</h1>`);
  expect(told.hasPart.map((p) => [p.name, p.url])).toEqual(ANIMALS.map((a) => [a.title, a.address]));
  for (const { name } of told.hasPart) expect(front).toContain(`<h2>${name}</h2>`);
  expect(front).toContain('ages 7 to 12');
});

test('every site has the same open licence as this one', () => {
  const own = readFileSync('LICENSE', 'utf8');
  expect(own).toMatch(/^MIT License/);
  for (const id of IDS) expect(sister(id).read('LICENSE').replaceAll('\r', ''), id).toBe(own.replaceAll('\r', ''));
  for (const id of IDS) expect((JSON.parse(sister(id).read('package.json')) as { license?: string }).license ?? 'MIT', id).toBe('MIT');
});

test.each(ANIMALS)('the scene of the $id has all of its pictures', ({ id, stands, games }) => {
  const needs = [`doors/${id}`, `${id}-far-wide`, `${id}-far-tall`, `${id}-near`, ...(stands ? [`${id}-wide`, `${id}-tall`] : [id])];
  expect(needs.filter((name) => !existsSync(`site/src/pictures/${name}.webp`))).toEqual([]);
  expect(games.length).toBeGreaterThan(0);
});

test('a new animal gets a door, a scene, a repository, thanks and pages for search engines from its entry alone', () => {
  const extra = { ...ANIMALS[1]!, id: 'quokka', called: 'a quokka', title: 'The quokka', address: 'https://ficcc.github.io/quokka/', repository: 'https://github.com/ficcc/quokka', games: [] };
  const given = { site: SITE, animals: [...ANIMALS, extra], credits: [...CREDITS, { ...CREDITS[0]!, for: 'quokka', by: 'Somebody Else' }] };
  const html = fillPage(readFileSync('site/index.html', 'utf8'), 'index.html', given);
  expect(html.match(/class="scene /g)).toHaveLength(ANIMALS.length + 1);
  expect(html).toContain('<a href="#quokka">');
  expect(html).toContain('id="quokka"');
  // The words count the animals too.
  expect(html).toContain('<p>Four real animals');
  expect(meta(html, 'description')).toContain('Meet a wombat, a platypus, a humpback whale and a quokka in 3D');
  expect(html.match(/class="games"/g)).toHaveLength(ANIMALS.length);
  expect(html).toContain('github.com/ficcc/quokka');
  expect(fillPage(readFileSync('site/thanks.html', 'utf8'), 'thanks.html', given)).toContain('Somebody Else');
  expect(sitemap(SITE.address, given.animals)).toContain('https://ficcc.github.io/quokka/story.html');
});

test('the 3D animals of the first screen are animals that we have, and each has its model', () => {
  expect(Object.keys(KINDS).length).toBeGreaterThan(0);
  for (const id of Object.keys(KINDS)) {
    expect(ANIMALS.map((a) => a.id), id).toContain(id);
    expect(existsSync(`models/${id}/site/src/front/model.ts`), id).toBe(true);
  }
  // Nothing is carried along that nobody sees.
  expect(readdirSync('models').sort()).toEqual(Object.keys(KINDS).sort());
});
