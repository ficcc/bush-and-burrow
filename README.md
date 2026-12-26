# Australian Animal Stories

**Visit the site: https://ficcc.github.io/bush-and-burrow/**

The front page of our free websites for children aged 7 to 12. Each one has an Australian animal in 3D and the true story of one real animal, with games on the way.

| Animal | Site | Code |
|---|---|---|
| Northern hairy-nosed wombat | [The wombat who moved in](https://ficcc.github.io/wombat-australia/) | [ficcc/wombat-australia](https://github.com/ficcc/wombat-australia) |
| Platypus | [The platypus who went home](https://ficcc.github.io/platypus-australia/) | [ficcc/platypus-australia](https://github.com/ficcc/platypus-australia) |
| Humpback whale | [One whale’s journey](https://ficcc.github.io/humpbacks-australia/) | [ficcc/humpbacks-australia](https://github.com/ficcc/humpbacks-australia) |

## What is here

- **The front page** (`index.html`): the animals turning slowly in the evening sky, and below them a scene for each one, from the red earth to a pond to the sea, with its story and its games.
- **Thank you** (`thanks.html`): everyone whose studies, sightings, recordings, news stories, letters and code the sites use, with a link and the licence.
- **For search engines**: `sitemap.xml` lists every page of all the sites.

The pages ask no other site for anything, set no cookies and store nothing. Their only JavaScript turns the animals of the first screen, and everything works without it: the 3D is fetched after the rest of the page is there, and people without a graphics card, or who asked for less motion or less data, keep the still pictures.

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
2. **Its pictures.** Every scene is built from the same layers, so a new one looks and moves like the others. Add them to the list in `scripts/pictures.ts` and run that. For an animal called `koala` they are `koala-far-wide.webp` and `koala-far-tall.webp` (what is far away, for a computer and for a phone), `koala-near.webp` (what is close by) and `doors/koala.webp` (the animal of the first screen, 800 by 500). An animal that swims also has `koala.webp`: the animal by itself. One that stands on the ground has `"stands": true` in its entry, and instead `koala-wide.webp` and `koala-tall.webp`: the animal with its ground. A test names every picture that is missing. An animal can live on the `land`, in the `pond` or in the `sea`. A new kind of place gets its colours in `site/src/front.css`, beside those three.
3. **Its 3D.** To let it turn on the first screen like the others, run `npm run sisters` and `npx tsx scripts/models.ts`, which copies its model into `models/`. Then add it to the list in `site/src/turn/animals.ts`, with the light of its own site, and run `npx tsx scripts/pictures.ts doors`, which draws its still picture with the same code. This can also be done later: an animal that is not in that list keeps its picture.
4. **Its sources.** Run `npm run sisters` and `npm test`. `tests/unit/credits.test.ts` names every source of the new site that is not thanked yet. Add each one to `content/credits.json`, or to `content/left-out.json` with the reason.
5. **The README and the sharing picture.** Add it to the table above. Run `npm run build` and `npx tsx scripts/share.ts`.

The other sites need no change. Each of them links to this page, so the new animal can be found from all of them.

The tests try the page with five and with nine animals.

## Changing something

Every push to `main` is tested on GitHub, and goes live by itself when all tests pass. When one fails, the site stays as it was. The other three sites work the same way.

When one of the other sites changes, run `npm run sisters` and `npm test` here. They fail when a page, a game or a number that this page names is no longer there, or when somebody new must be thanked. When a 3D animal has changed, run `npx tsx scripts/models.ts` and `npx tsx scripts/pictures.ts doors` as well.

## Where things are

| Folder | What is in it |
|---|---|
| `content/` | The name and address of the site, the animals, and everyone we thank |
| `site/` | The two pages, their styles and pictures, and in `src/turn/` the turning animals |
| `models/` | The 3D animals, copied from their own sites by `scripts/models.ts`. Change them there, not here |
| `build/` | Fills the pages when the site is built, and writes the sitemap and the licences |
| `scripts/` | Makes the pictures, copies the 3D animals, fetches the other sites, and looks for anything private |
| `tests/` | Unit tests and browser tests |

## Licences

The code is under the [MIT licence](LICENSE). It covers this project’s code only. See [SOURCES.md](SOURCES.md) for what others made.
