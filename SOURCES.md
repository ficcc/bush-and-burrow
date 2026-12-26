# Sources and their terms

The MIT licence in `LICENSE` covers this project’s code only.

**The stories.** Everyone whose work is used in the wombat, platypus and whale sites is in `content/credits.json`, with a link and, where we found one, the licence. The site shows them on [its thank-you page](https://ficcc.github.io/bush-and-burrow/thanks.html). Being named there does not mean that they took part in these sites or approve of them. `tests/unit/credits.test.ts` reads the published sites and fails when a source is missing.

**The pictures.** They are our own. `scripts/pictures.ts` photographs the 3D animals of the three sites, which are illustrations made from sums and not scans of real animals. The small pictures of the games come from those sites too. No photograph is used. One of them, “Race the whale”, shows other people’s data: the path of a real whale is from the [Standardized Data from the Retrospective Analysis of Antarctic Tracking Data Project](https://doi.org/10.4225/15/5afcb927e8162) (Ropert-Coudert and others, 2020), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), and the coast is from [Natural Earth](https://www.naturalearthdata.com), in the public domain.

**The 3D.** The animals in `models/` are ours too, copied from their own sites. [three.js](https://threejs.org) draws them, under the MIT licence.

**The letters.** [Source Serif 4](https://github.com/adobe-fonts/source-serif) and [Source Sans 3](https://github.com/adobe-fonts/source-sans), under the SIL Open Font License 1.1. A build puts their licence and that of three.js beside the pages, in `licences.txt`.
