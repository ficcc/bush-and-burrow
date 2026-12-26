import { KINDS, type Animal, type Credit } from '../content/load.ts';

export interface Given { site: { name: string; address: string; repository: string }; animals: Animal[]; credits: Credit[] }

const LETTERS: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const plain = (text: string): string => text.replace(/[&<>"]/g, (c) => LETTERS[c]!);
const link = (url: string, words: string, more = ''): string => `<a${more} href="${plain(url)}">${plain(words)}</a>`;
const capital = (words: string): string => words[0]!.toUpperCase() + words.slice(1);
const PICTURES = './src/pictures';

/** A picture for wide screens and one for upright ones. */
const both = (name: string, className: string, alt: string, more: string): string => `<picture><source media="(max-width: 599px), (max-width: 1100px) and (orientation: portrait)" srcset="${PICTURES}/${name}-tall.webp"><img class="${className}" src="${PICTURES}/${name}-wide.webp" alt="${plain(alt)}"${more}></picture>`;

/** The way to a scene, on the first screen. */
const door = ({ id, home, meet }: Animal): string => `<li class="${home}"><img src="${PICTURES}/doors/${id}.webp" alt="" width="800" height="500"><a href="#${id}">${plain(capital(meet.replace(/^Meet (the )?/, '')))}</a></li>`;

/** The scene of an animal. Every scene has the same parts in the same places: far away, the animal, close by, and in front of them the words and the games. */
function scene({ id, home, title, about, meet, picture, stands, address, story, sources, games }: Animal, i: number): string {
  // The top of the first scene shows on the first screen, so it is asked for at once.
  const later = i > 0 ? ' loading="lazy"' : '';
  const animal = stands ? both(id, 'ground', picture, later) : `<img class="animal" src="${PICTURES}/${id}.webp" alt="${plain(picture)}"${later}>`;
  return `<article class="scene ${home}" id="${id}"><div class="view">${both(`${id}-far`, 'far', '', later)}${animal}<img class="near" src="${PICTURES}/${id}-near.webp" alt="" loading="lazy"></div>`
    + `<div class="words"><h2>${plain(title)}</h2><p>${plain(about)}</p><p class="ways">${link(address, meet, ' class="go"')} ${link(address + story, 'Read the story')} ${link(address + sources, 'Where every fact comes from')}</p></div>`
    + (games.length > 0 ? `<div class="play"><h3>Games on the way</h3><ul class="games">${games.map((g) => `<li><img src="${PICTURES}/games/${g.picture}" alt="" width="480" height="300" loading="lazy">${link(address + g.to, g.name)}</li>`).join('')}</ul></div>` : '')
    + '</article>';
}

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const everyone = (animals: Animal[]): string => animals.map((a) => a.called).join(', ').replace(/, ([^,]*)$/, ' and $1');
/** Puts how many animals there are, and which, where a page says {three}, {Three} or {animals}. */
const countIn = (html: string, animals: Animal[]): string => {
  const number = NUMBERS[animals.length] ?? String(animals.length);
  return html.replaceAll('{three}', number).replaceAll('{Three}', capital(number)).replaceAll('{animals}', plain(everyone(animals)));
};

const repository = (url: string, what: string): string => `<li>${link(url, url.replace('https://', ''))} <span class="small">${plain(what)}</span></li>`;

/** Someone we thank: who, what they made, and what we used it for. */
function creditItem({ by, year, title, url, use, licence, licenceUrl }: Credit): string {
  const terms = licence && `Licence: ${licenceUrl ? link(licenceUrl, licence) : plain(licence)}`;
  return `<li><p class="by">${plain(by)}</p><div>${url && title ? `<p>${link(url, title)}${year ? ` (${year})` : ''}</p>` : ''}<p class="small">${plain(use)}${terms ? ` ${terms}` : ''}</p></div></li>`;
}

function creditsOf(credits: Credit[]): string {
  const kinds = (Object.keys(KINDS) as (keyof typeof KINDS)[]).filter((kind) => credits.some((c) => c.kind === kind));
  return kinds.map((kind) => `<h3>${KINDS[kind]}</h3><ul class="thanks">${credits.filter((c) => c.kind === kind).map(creditItem).join('')}</ul>`).join('');
}

/** What search engines and chats read about a page. Everything in it is also said on the page itself. */
function head(html: string, page: string, { site, animals }: Given): string {
  const title = /<title>(.*?)<\/title>/.exec(html)![1]!;
  const description = /<meta name="description" content="(.*?)">/.exec(html)![1]!;
  const address = site.address + (page === 'index.html' ? '' : page);
  const about = {
    '@context': 'https://schema.org', '@type': 'WebSite', name: site.name, url: site.address, inLanguage: 'en-AU', description: description.replaceAll('&amp;', '&'),
    isAccessibleForFree: true, typicalAgeRange: '7-12',
    hasPart: animals.map((a) => ({ '@type': 'WebSite', name: a.title, url: a.address, about: a.kind, inLanguage: 'en-AU', isAccessibleForFree: true, typicalAgeRange: '7-12' })),
  };
  return [
    `<link rel="canonical" href="${address}">`,
    '<link rel="icon" href="./icon.png" type="image/png" sizes="192x192">',
    '<link rel="apple-touch-icon" href="./icon.png">',
    '<meta property="og:type" content="website">',
    `<meta property="og:site_name" content="${plain(site.name)}">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:url" content="${address}">`,
    `<meta property="og:image" content="${site.address}share.jpg">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    `<meta property="og:image:alt" content="${plain(site.name)}: ${plain(everyone(animals))}, side by side">`,
    '<meta name="twitter:card" content="summary_large_image">',
    ...(page === 'index.html' ? [`<script type="application/ld+json">${JSON.stringify(about).replaceAll('<', '\\u003c')}</script>`] : []),
  ].join('\n');
}

/** Fills a page while the site is built, so that it needs no JavaScript. */
export function fillPage(html: string, page: string, given: Given): string {
  const { site, animals, credits } = given;
  const counted = countIn(html, animals);
  return counted
    .replace('<!-- head -->', () => head(counted, page, given))
    .replace('<ul data-doors></ul>', () => `<ul class="doors">${animals.map(door).join('')}</ul>`)
    .replace('<div data-scenes></div>', () => animals.map(scene).join('\n'))
    .replace('<ul data-repositories></ul>', () => `<ul class="read">${animals.map((a) => repository(a.repository, a.title)).join('')}${repository(site.repository, 'This front page')}</ul>`)
    .replace('<div data-credits></div>', () => [...animals.map((a) => ({ id: a.id, name: a.title, of: credits.filter((c) => c.for === a.id) })), { id: 'every-site', name: 'All the sites', of: credits.filter((c) => c.for === 'all') }]
      .map(({ id, name, of }) => `<section id="${id}"><h2>${plain(name)}</h2>${creditsOf(of)}</section>`).join('\n'));
}
