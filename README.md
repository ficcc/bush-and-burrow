# Australian Animal Stories

**Visit the site: https://ficcc.github.io/**

The front page of our free websites for children aged 7 to 12. Each one has an Australian animal in 3D and the true story of one real animal, with games on the way.

| Animal | Site | Code |
|---|---|---|
| Northern hairy-nosed wombat | [The wombat who moved in](https://ficcc.github.io/wombat-australia/) | [ficcc/wombat-australia](https://github.com/ficcc/wombat-australia) |
| Platypus | [The platypus who went home](https://ficcc.github.io/platypus-australia/) | [ficcc/platypus-australia](https://github.com/ficcc/platypus-australia) |
| Humpback whale | [One whale’s journey](https://ficcc.github.io/humpbacks-australia/) | [ficcc/humpbacks-australia](https://github.com/ficcc/humpbacks-australia) |

## What is here

- **The front page** (`index.html`): one picture from the red earth to a pond to the sea, with an animal in each. Below it are the three stories and their games.
- **Thank you** (`thanks.html`): everyone whose studies, sightings, recordings, news stories, letters and code the sites use, with a link and the licence.
- **For search engines**: `sitemap.xml` lists every page of all the sites, and `robots.txt` says where it is.

The pages have no JavaScript. They ask no other site for anything, set no cookies and store nothing.

## Running it

You need Node 22 or later.

```
npm ci
npm run dev        # opens the site for editing
npm run build      # writes the finished site to dist/
```

Checks:

```
npm run sisters    # fetches the published versions of the other sites, which the tests read
npm run typecheck
npm test
npm run check:private
npm run e2e        # browser tests
```

## Adding an animal

1. Add it to `content/animals.json`. That gives it a strip in the big picture, its story, its repository, and its pages in the sitemap.
2. Add its picture to the list in `scripts/pictures.ts`, and run that. Its landscape, if it is not one of the three, gets its colours in `site/src/front.css`.
3. Run `npm run sisters` and `npm test`. `tests/unit/credits.test.ts` names every source of the new site that is not thanked yet. Add each one to `content/credits.json`, or to `content/left-out.json` with the reason.
4. Run `npx tsx scripts/share.ts` after a build, for the picture that chats show beside a link.

The words “three” and the animals in the descriptions are written by hand in `site/index.html` and `site/thanks.html`.

## Where things are

| Folder | What is in it |
|---|---|
| `content/` | The name and address of the site, the animals, and everyone we thank |
| `site/` | The two pages, their styles and pictures |
| `build/` | Fills the pages when the site is built, and writes the sitemap and the licences |
| `scripts/` | Makes the pictures, fetches the other sites, and looks for anything private |
| `tests/` | Unit tests and browser tests |

## Licences

The code is under the [MIT licence](LICENSE). It covers this project’s code only. See [SOURCES.md](SOURCES.md) for what others made.
