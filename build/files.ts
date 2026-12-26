import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { ANIMALS, CREDITS, SITE, type Animal } from '../content/load.ts';
import { fillPage } from './pages.ts';

/** The pages of this site, by the names of their files. */
export const PAGES = ['index.html', 'thanks.html'];

/** Every page of every site, so that search engines find them all from here. Says no dates: a wrong one is worse than none. */
export const sitemap = (address: string, animals: Animal[]): string => {
  const all = [...PAGES.map((page) => address + page.replace('index.html', '')), ...animals.flatMap((a) => a.pages.map((page) => a.address + page))];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${all.map((url) => `  <url><loc>${url}</loc></url>`).join('\n')}\n</urlset>\n`;
};
export const robots = (address: string): string => `User-agent: *\nAllow: /\n\nSitemap: ${address}sitemap.xml\n`;

/** What others made and this site carries with it. The lettering says who made it inside its own files, not in the licence beside them. */
const CARRIED = [
  { what: 'Source Serif 4, the lettering of the headings', from: '@fontsource/source-serif-4', by: '© 2014 - 2021 Adobe Systems Incorporated (http://www.adobe.com/), with Reserved Font Name ‘Source’.' },
  { what: 'Source Sans 3, the lettering of the text', from: '@fontsource/source-sans-3', by: '© 2023 Adobe (http://www.adobe.com/), with Reserved Font Name ‘Source’.' },
];
export const licences = (): string => `${CARRIED.map(({ what, from, by }) => {
  const own = readFileSync(fileURLToPath(new URL(`../node_modules/${from}/LICENSE`, import.meta.url)), 'utf8').trim();
  // The first line of a font package's licence names nobody who made the font.
  return `${what}\n\n${by}\n${own.slice(own.indexOf('\n') + 1).trimStart()}`;
}).join(`\n\n\n${'='.repeat(60)}\n\n`)}\n`;

export const pagesPlugin = (): Plugin[] => [{
  name: 'front-page',
  transformIndexHtml: { order: 'pre', handler: (html, { filename }) => fillPage(html, filename.split(/[\\/]/).pop()!, { site: SITE, animals: ANIMALS, credits: CREDITS }) },
  generateBundle() {
    for (const [fileName, source] of [['sitemap.xml', sitemap(SITE.address, ANIMALS)], ['robots.txt', robots(SITE.address)], ['licences.txt', licences()]] as const) this.emitFile({ type: 'asset', fileName, source });
  },
}, {
  // Asks for the letters together with the page, so that its words do not jump when they arrive.
  name: 'letters-first',
  transformIndexHtml: { order: 'post', handler: (_, { bundle = {} }) => Object.keys(bundle).filter((file) => file.endsWith('.woff2')).sort().map((file) => ({ tag: 'link', injectTo: 'head' as const, attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `./${file}`, crossorigin: true } })) },
}];
