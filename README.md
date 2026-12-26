# Australian Animal Stories

**Visit the site: https://ficcc.github.io/bush-and-burrow/**

The front page of our free websites for children aged 7 to 12. Each one has an Australian animal in 3D and the true story of one real animal, with games on the way.

| Animal | Site | Code |
|---|---|---|
| Northern hairy-nosed wombat | [The wombat who moved in](https://ficcc.github.io/wombat-australia/) | [ficcc/wombat-australia](https://github.com/ficcc/wombat-australia) |
| Platypus | [The platypus who went home](https://ficcc.github.io/platypus-australia/) | [ficcc/platypus-australia](https://github.com/ficcc/platypus-australia) |
| Humpback whale | [One whale’s journey](https://ficcc.github.io/humpbacks-australia/) | [ficcc/humpbacks-australia](https://github.com/ficcc/humpbacks-australia) |

## What is here

- **The front page** (`index.html`): one picture from the red earth to a pond to the sea, with an animal in each. Below it are the three stories and their games.
- **Thank you** (`thanks.html`): everyone whose studies, sightings, recordings, news stories, letters and code the sites use, with a link and the licence.
- **For search engines**: `sitemap.xml` lists every page of all the sites.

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

The animal first gets a site of its own, in a repository of its own, like the three above. The wombat site is the best one to start from: it is the newest and the smallest. Then, here:

1. **Its entry.** Add it to `content/animals.json`. That alone gives it a door on the first screen, a scene with its story and its games, its repository, its section on the thank-you page and its pages in the sitemap. The words that count the animals (“Three real animals”) and list them change by themselves.
2. **Its pictures.** Every scene is built from the same layers, so a new one looks and moves like the others. Add them to the list in `scripts/pictures.ts` and run that. For an animal called `koala` they are `koala.webp` (the animal by itself), `koala-far-wide.webp` and `koala-far-tall.webp` (what is far away, for a computer and for a phone) and `koala-near.webp` (what is close by). An animal that stands on the ground has `"stands": true` in its entry, and also `koala-wide.webp` and `koala-tall.webp`: the animal with its ground. A test names every picture that is missing. An animal can live on the `land`, in the `pond` or in the `sea`. A new kind of place gets its colours in `site/src/front.css`, beside those three.
3. **Its sources.** Run `npm run sisters` and `npm test`. `tests/unit/credits.test.ts` names every source of the new site that is not thanked yet. Add each one to `content/credits.json`, or to `content/left-out.json` with the reason.
4. **The README and the sharing picture.** Add it to the table above. Run `npm run build` and `npx tsx scripts/share.ts`.

The other sites need no change. Each of them links to this page, so the new animal can be found from all of them.

The tests try the page with five and with nine animals.

## Changing something

Every push to `main` is tested on GitHub, and goes live by itself when all tests pass. When one fails, the site stays as it was. The other three sites work the same way.

When one of the other sites changes, run `npm run sisters` and `npm test` here. They fail when a page, a game or a number that this page names is no longer there, or when somebody new must be thanked.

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
