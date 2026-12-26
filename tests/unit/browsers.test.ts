import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

/* Phones and tablets that stopped being updated in 2022 still get handed down to children. tests/e2e/pages.spec.ts looks at the pages as they see them. */
const styles = readdirSync('site/src').filter((f) => f.endsWith('.css')).map((f) => ({ name: f, text: readFileSync(`site/src/${f}`, 'utf8') }));
/** The one part that only newer browsers read. The others skip all of it, and show the still picture. */
const PARALLAX = /@supports \(animation-timeline: view\(\)\) \{[\s\S]*?\n\}/g;
const using = (newer: RegExp) => styles.flatMap(({ name, text }) => (text.replace(PARALLAX, '').match(newer) ?? []).map((found) => `${name}: ${found}`));

test('the styles need nothing that browsers from 2022 do not know', () => {
  expect(styles).toHaveLength(2);
  expect(using(/:has\(|@media[^{]*[<>]|[;{ ](translate|rotate|scale): [^;}]*|color-mix\(|@layer|@container|overflow: clip|\n\s+&/g)).toEqual([]);
  // The height of a phone's screen with its address bar is asked for in one place, which has an answer for the others too.
  expect(using(/[\d.][sld]v[hw]\b/g)).toEqual(['styles.css: 1svh', 'styles.css: 1svh']);
});

test('things move only for people who have not asked for less motion, and never for ever', () => {
  for (const { name, text } of styles) {
    expect(text.replace(PARALLAX, ''), name).not.toMatch(/animation|transition|@keyframes/);
    for (const [part] of text.matchAll(PARALLAX)) expect(part).toMatch(/^@supports [^{]*\{\n {2}@media \(prefers-reduced-motion: no-preference\) \{\n/);
    expect(text, name).not.toContain('infinite');
  }
});
