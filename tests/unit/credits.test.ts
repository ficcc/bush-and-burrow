import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { CREDITS, KINDS, LEFT_OUT, type Credit } from '../../content/load.ts';
import { IDS, sister } from './sisters.ts';

/* Everyone whose work is in one of the sites must be on the thank-you page. These tests read the sites themselves, so a new source there that is missing here makes them fail. */
const bare = (address: string) => address.replace(/[.,;:)\]}'"`*]+$/, '').replace(/\/$/, '').replace(/^http:/, 'https:').replace('//www.', '//');
/** Every address of someone we thank. Who is thanked by name only has none. */
const all = (c: Credit): string[] => [...(c.url ? [c.url] : []), ...(c.also ?? [])];
const THANKED = new Set(CREDITS.flatMap(all).map(bare));
const NOT_A_SOURCE = LEFT_OUT.map((l) => bare(l.url));
const isKnown = (address: string) => THANKED.has(address) || NOT_A_SOURCE.some((start) => address === start || address.startsWith(`${start}/`));

/** Every address in a site that could be someone's work: in its pages, its facts, its code and its notes on sources. */
const addresses = (id: string) => {
  const { files, read } = sister(id);
  return files.filter((f) => /\.(html|css|svg|json|md|ts|py|yml)$/.test(f) && !/^(tests\/|package-lock)/.test(f)).flatMap((file) =>
    [...read(file).matchAll(/https?:\/\/[^\s"'<>|`\\]+|(?<![/\w.])doi\.org\/[^\s"'<>|`\\]+/g)]
      .map(([found]) => ({ file, address: bare(found.startsWith('doi') ? `https://${found}` : found) }))
      .filter(({ address }) => !/^https:\/\/(localhost|x-access-token)/.test(address)));
};

describe.each(IDS)('%s', (id) => {
  test('every source of the site is thanked', () => {
    const found = addresses(id);
    expect(found.length).toBeGreaterThan(50);
    expect([...new Set(found.filter(({ address }) => !isKnown(address)).map(({ file, address }) => `${address} in ${file}`))]).toEqual([]);
  });

  test('the names and years are those that the site gives', () => {
    const wrong: string[] = [];
    let seen = 0;
    const look = (thing: unknown): void => {
      if (typeof thing !== 'object' || thing === null) return;
      Object.values(thing).forEach(look);
      const { authors, url, year } = thing as { authors?: string; url?: string; year?: number };
      if (!authors || !url) return;
      // A study that is quoted in another one: “citing Noad and others 2019”.
      for (const [, name, year] of authors.matchAll(/citing (\S+) and others (\d{4})/g)) if (!CREDITS.some((c) => c.by.split(',')[0]!.endsWith(` ${name}`) && c.year === Number(year))) wrong.push(`${name} and others ${year} is not thanked`);
      const credit = CREDITS.find((c) => all(c).map(bare).includes(bare(url)));
      if (!credit) return;
      seen++;
      // Names start with a capital. The site may shorten a long list to the first of them, and say who else is quoted there.
      for (const name of authors.replace(/^The |, citing .*/g, '').match(/\p{Lu}\p{Ll}[\p{L}’-]*/gu) ?? []) if (!`${credit.by} ${credit.title} ${credit.use}`.includes(name)) wrong.push(`${name} is not in the thanks for ${url}`);
      if (credit.year && year && credit.year !== year) wrong.push(`${url} is from ${year}, not ${credit.year}`);
    };
    const { files, read } = sister(id);
    for (const file of files.filter((f) => /^content\/.*\.json$/.test(f))) look(JSON.parse(read(file)));
    expect(seen).toBeGreaterThan(10);
    expect([...new Set(wrong)]).toEqual([]);
  });
});

test('every library and tool of the four sites is thanked', () => {
  const thanked = CREDITS.flatMap((c) => c.packages ?? []);
  const needed = (text: string) => { const { dependencies = {}, devDependencies = {} } = JSON.parse(text) as Record<string, Record<string, string>>; return [...Object.keys(dependencies), ...Object.keys(devDependencies)]; };
  const every = new Set([...IDS.flatMap((id) => needed(sister(id).read('package.json'))), ...needed(readFileSync('package.json', 'utf8'))]);
  expect(every.size).toBeGreaterThan(8);
  expect([...every].filter((name) => !thanked.includes(name))).toEqual([]);
  // What the Python scripts use and start, apart from what comes with Python.
  const python = IDS.flatMap((id) => { const { files, read } = sister(id); return files.filter((f) => f.endsWith('.py')).flatMap((f) => [...read(f).matchAll(/^(?:import|from) (\w+)|subprocess\.run\(\['([\w-]+)'/gm)].map((m) => (m[1] ?? m[2])!)); });
  expect(python).toContain('numpy');
  expect([...new Set(python)].filter((name) => !['hashlib', 'json', 'math', 'pathlib', 're', 'subprocess', 'sys', 'tempfile'].includes(name) && !thanked.includes(name))).toEqual([]);
});

test('every thank-you says who, what and what for, once', () => {
  for (const c of CREDITS) {
    expect([...IDS, 'all'], c.title).toContain(c.for);
    expect(Object.keys(KINDS), c.title).toContain(c.kind);
    for (const words of [c.by, c.use]) expect(words, c.by).toMatch(/\S{2}/);
    // A title and an address come together, or not at all.
    expect([Boolean(c.title), /^https:\/\//.test(c.url ?? '')], c.by).toEqual(c.url ? [true, true] : [false, false]);
    // What the sites show, play or carry has a licence. From the others they take only facts.
    if (['shown', 'letters', 'code'].includes(c.kind)) expect(c.licence, c.title).toBeTruthy();
    // A licence that has an address is always given with its name.
    if (c.licenceUrl) expect(c.licence, c.title).toBeTruthy();
  }
  const once = CREDITS.map((c) => `${c.for} ${c.url ?? c.by}`);
  expect(once).toEqual([...new Set(once)]);
});

test('nothing is thanked that no site names any more', () => {
  const named = new Map(IDS.map((id) => [id, new Set(addresses(id).map((a) => a.address))]));
  // One study is named without its address: “Noad and others 2019”.
  const quoted = (c: Credit) => sister(c.for).files.some((f) => /^content\/.*\.json$/.test(f) && sister(c.for).read(f).includes(`citing ${c.by.split(',')[0]!.split(' ').pop()} and others ${c.year}`));
  const byName = (c: Credit) => !c.url && sister(c.for).read('site/sources.html').includes(c.by);
  const gone = CREDITS.filter((c) => c.for !== 'all' && !all(c).some((url) => named.get(c.for)!.has(bare(url))) && !quoted(c) && !byName(c)).map((c) => `${c.for}: ${c.url ?? c.by}`);
  expect(gone).toEqual([]);
});
