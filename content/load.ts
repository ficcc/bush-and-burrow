import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** One of the sister sites. A new animal needs an entry here, its pictures, and its credits. */
export interface Animal {
  id: string;
  /** Where it lives. Decides the colours of its scene on the front page. */
  home: 'land' | 'pond' | 'sea';
  kind: string;
  /** As it is called in a list of all the animals: “a wombat”. */
  called: string;
  title: string;
  meet: string;
  /** What its picture shows, for people who cannot see it. */
  picture: string;
  /** Whether it stands on the ground. Then its picture is as wide as the scene and has the ground in it, so that the two move together. Otherwise it swims or flies by itself. */
  stands: boolean;
  about: string;
  /** Its site, and pages on it. The empty one is its front page. */
  address: string;
  story: string;
  sources: string;
  pages: string[];
  repository: string;
  /** The games to show. There may be none. */
  games: { name: string; to: string; picture: string }[];
}

export const KINDS = {
  shown: 'What the site shows or plays',
  study: 'Studies',
  page: 'Governments, museums and groups',
  news: 'Reporters',
  letters: 'Letters',
  code: 'Code that others wrote',
} as const;

/** Someone whose work we used. */
export interface Credit {
  /** The site it is for. `all` is for every site. */
  for: string;
  kind: keyof typeof KINDS;
  /** Who made it, as they say it themselves. An organisation when no person is named. */
  by: string;
  year?: number;
  /** Both or neither. Without them the source is thanked by name only, as its site does when the headline is not for children. */
  title?: string;
  url?: string;
  /** Other addresses of the same work, or of the people who made it, that the sites also name. */
  also?: string[];
  use: string;
  licence?: string;
  licenceUrl?: string;
  /** The names in the package.json of a site that belong to it. */
  packages?: string[];
}
/** An address in one of the sites that is no one's work we used, and why. */
export interface LeftOut { url: string; why: string }

const content = <T>(name: string): T => JSON.parse(readFileSync(fileURLToPath(new URL(`./${name}.json`, import.meta.url)), 'utf8')) as T;
export const SITE = content<{ name: string; address: string; repository: string }>('site');
export const ANIMALS = content<Animal[]>('animals');
export const CREDITS = content<Credit[]>('credits');
export const LEFT_OUT = content<LeftOut[]>('left-out');
