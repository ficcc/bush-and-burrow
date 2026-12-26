import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { PAGES } from '../../build/files.ts';
import { fillPage } from '../../build/pages.ts';
import { ANIMALS, CREDITS, SITE } from '../../content/load.ts';
import { sister } from './sisters.ts';

const words = (html: string) => html.replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, ' ').replace(/<meta name="description" content="(.*?)">/g, ' $1 ').replace(/<[^>]+>/g, ' ').replaceAll('&amp;', '&').replace(/\s+/g, ' ');
const pages = PAGES.map((page) => words(fillPage(readFileSync(`site/${page}`, 'utf8'), page, { site: SITE, animals: ANIMALS, credits: CREDITS })));
const NUMBERS: Record<string, string> = { one: '1', seven: '7', nine: '9' };

test.each(ANIMALS)('every number about the $id is one that its site gives', ({ id, about }) => {
  const { files, read } = sister(id);
  const site = files.filter((f) => /^(site\/[\w-]+\.html|content\/.*\.json|site\/src\/.*\.ts)$/.test(f)).map((f) => words(read(f))).join(' ').toLowerCase();
  const given = about.match(/\d[\d,]*|\b(seven|nine)\b/g) ?? [];
  expect(given.length).toBeGreaterThan(0);
  for (const n of given) expect([n, n.replace(',', ''), NUMBERS[n] ?? n].some((one) => new RegExp(`(?<![\\d,])${one}(?![\\d,]\\d)`).test(site)), n).toBe(true);
});

test('no page says what we do not know', () => {
  for (const page of pages) {
    // We found no news of where he is now.
    expect(page).not.toMatch(/still lives|lives there (now|today)|is alive/i);
    // Nobody we thank has said yes to these sites.
    expect(page).not.toMatch(/partner|in association|with the help of|supported by|endorse|official(ly)? site|together with|permission from/i);
    // Only the map of whales is new every day.
    expect(page).not.toMatch(/updated (daily|every day)/i);
  }
});

/* The wombat's site is for young children. These are left out there, so they are left out here too. The title of a page that somebody else wrote stays as it is. */
test('our own words about the wombat leave out what a child would have to ask about', () => {
  const { title, about, picture, games } = ANIMALS.find((a) => a.id === 'wombat')!;
  const own = [title, about, picture, ...games.flatMap((g) => [g.name, g.to, g.picture]), ...CREDITS.filter((c) => c.for === 'wombat').map((c) => c.use)];
  expect(own.length).toBeGreaterThan(15);
  expect(own.filter((words) => /\b(fathers?|dads?|daddy|males?|females?|breed\w*|births?|born|genes?|dna|droppings?|poo|fights?|fought|die[ds]?|dead|deaths?|killed)\b/i.test(words))).toEqual([]);
});

test('the thank-you page says that nobody on it approved of the sites', () => {
  expect(pages[1]).toContain('does not mean that they took part in these sites, or that they approve of them');
});

test('only our own code is called open source, and what is not ours is named', () => {
  expect(pages[0]).toContain('The code is open source');
  expect(pages[0]).toContain('That licence is for our own code only.');
  for (const page of pages) expect(page).not.toMatch(/(everything|sites?|stories|pictures|facts) (is|are) open source/i);
});

test('the README names every animal', () => {
  const readme = readFileSync('README.md', 'utf8');
  for (const a of ANIMALS) for (const says of [a.title, a.address, a.repository]) expect(readme).toContain(says);
});

test('the words are plain and few', () => {
  for (const { title, about } of ANIMALS) {
    expect(about.length, title).toBeLessThanOrEqual(240);
    for (const sentence of about.split(/(?<=\.) /)) expect(sentence.split(' ').length, sentence).toBeLessThanOrEqual(24);
  }
  for (const page of pages) expect(page).not.toMatch(/—|\b(discover|explore|immersive|journey through|unique|amazing)\b/i);
});
