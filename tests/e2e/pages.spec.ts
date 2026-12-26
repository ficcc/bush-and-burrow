import { expect, test, type Page } from '@playwright/test';
import { ANIMALS } from '../../content/load.ts';
import { CARD, faint, openAll, PAGES, PARTS, places, problemsOn, shutOut, stray, turning, whole } from './helpers.ts';

/** Answers for the sister sites, so that no test asks the real ones. */
const sisters = (page: Page) => page.route('https://ficcc.github.io/**', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>A sister site</title>' }));

const SCREENS = [[320, 568], [375, 667], [430, 932], [520, 900], [521, 900], [600, 960], [768, 1024], [812, 375], [1024, 768], [1280, 800], [1920, 1080], [2560, 1300]] as const;
for (const [width, height] of SCREENS) {
  test(`at ${width} by ${height} every word has its own place`, async ({ page, isMobile }) => {
    test.skip(isMobile !== width < 900, 'the other project looks at this size');
    await page.setViewportSize({ width, height });
    for (const file of PAGES) { await openAll(page, file); expect(await stray(page), file).toEqual([]); }
  });
}

for (const [width, height] of [[375, 812], [768, 1024], [812, 375], [1024, 768], [1280, 800], [1920, 1080]] as const) {
  test(`at ${width} by ${height} every scene is built the same way`, async ({ page, isMobile }) => {
    test.skip(isMobile !== width < 900, 'the other project looks at this size');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height });
    await openAll(page, 'index.html');
    const built = await page.locator('.scene').evaluateAll((scenes) => scenes.map((scene) => {
      /** Where a part is, and how far above the bottom of the scene, or of its picture. */
      const at = (part: string, from: Element = scene.querySelector('.view')!) => { const b = scene.querySelector(part)!.getBoundingClientRect(); return { left: Math.round(b.left), width: Math.round(b.width), above: Math.round(from.getBoundingClientRect().bottom - b.bottom) }; };
      return { parts: [...scene.children, ...scene.querySelectorAll('.words > *, .play > *, .ways a')].map((e) => `${e.tagName} ${e.className}`), words: at('h2').left, play: at('.play', scene), far: at('.far'), near: at('.near'), games: scene.querySelectorAll('.games li').length };
    }));
    expect(built).toHaveLength(ANIMALS.length);
    for (const one of built.slice(1)) expect(one).toEqual(built[0]);
    // An animal that is a picture by itself is in the same place in every scene.
    const free = await page.locator('.animal').evaluateAll((all) => all.map((e) => { const b = e.getBoundingClientRect(); return [b.left, b.width].map(Math.round); }));
    for (const one of free) expect(one).toEqual(free[0]);
    // Everything on the right starts at one line, on both pages.
    const lines = () => page.locator('.fact > div, .thanks li > div').evaluateAll((all) => [...new Set(all.map((e) => Math.round(e.getBoundingClientRect().left)))]);
    const own = await lines();
    expect(own).toHaveLength(1);
    await openAll(page, 'thanks.html');
    expect(await lines()).toEqual(own);
  });
}

for (const [width, height] of [[375, 812], [1280, 800]] as const) {
  test(`at ${width} by ${height} what is far away lags behind, and what is close by hurries past, at the same speed in every scene`, async ({ page, isMobile }) => {
    test.skip(isMobile !== width < 900, 'the other project looks at this size');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width, height });
    await openAll(page, 'index.html');
    const moved: Record<string, number[]>[] = [];
    for (const { id } of ANIMALS) {
      /** Where the pictures are in their scene, when its top is this far down the screen. */
      const at = (down: number) => page.evaluate(async ({ id, down }) => {
        const scene = document.getElementById(id)!;
        scrollTo({ top: scene.getBoundingClientRect().top + scrollY - down, behavior: 'instant' });
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const { left, top } = scene.getBoundingClientRect();
        return Object.fromEntries(['far', 'ground', 'animal', 'near'].flatMap((c) => { const e = scene.querySelector(`.${c}`); if (!e) return []; const b = e.getBoundingClientRect(); return [[c, [b.left - left, b.top - top]]]; })) as Record<string, [number, number]>;
      }, { id, down });
      const [from, to] = [await at(height * 0.5), await at(-height * 0.2)];
      moved.push(Object.fromEntries(Object.keys(from).map((c) => [c, [0, 1].map((k) => to[c]![k]! - from[c]![k]!)])));
    }
    // How far the page scrolled between the two.
    const way = height * 0.7;
    const same = (part: string, k: number) => { const all = moved.flatMap((m) => (m[part] ? [m[part][k]!] : [])); expect(Math.max(...all) - Math.min(...all), part).toBeLessThan(2); return all; };
    for (const by of same('far', 1)) expect(by / way).toBeGreaterThan(0.07);
    for (const by of same('near', 1)) expect(by / way).toBeLessThan(-0.1);
    for (const by of same('animal', 0)) expect(by / way).toBeGreaterThan(0.03);
    // What stands on the ground never slides over it.
    for (const by of moved.flatMap((m) => m.ground ?? [])) expect(Math.abs(by)).toBeLessThan(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('the pictures fill their scenes wherever they have moved to', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  for (const [width, height] of isMobile ? [[320, 568], [375, 812], [768, 1024], [812, 375]] as const : [[1024, 768], [1280, 800], [2560, 1300]] as const) {
    await page.setViewportSize({ width, height });
    await openAll(page, 'index.html');
    const gaps = await page.evaluate(async () => {
      const found: string[] = [];
      for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 3) {
        scrollTo({ top: y, behavior: 'instant' });
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        for (const view of document.querySelectorAll('.view')) {
          const V = view.getBoundingClientRect();
          if (V.bottom < 0 || V.top > innerHeight) continue;
          // Below its top half the far picture may leave room: the ground, or the shade, is there.
          const F = view.querySelector('.far')!.getBoundingClientRect();
          if (F.top > V.top + 1 || F.left > V.left + 1 || F.right < V.right - 1 || F.bottom < V.bottom - 1) found.push(`${view.parentElement!.id} at ${Math.round(y)}`);
        }
      }
      return found;
    });
    expect(gaps, `${width}`).toEqual([]);
  }
});

for (const animals of [5, 9]) {
  test(`there is room for ${animals} animals`, async ({ page, isMobile }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const [width, height] of isMobile ? [[320, 568], [375, 812], [600, 960]] as const : [[1024, 768], [1280, 800], [2560, 1300]] as const) {
      await page.setViewportSize({ width, height });
      await openAll(page, 'index.html');
      // The page with the platypus and the whale again and again.
      await page.evaluate((animals) => {
        for (const kind of ['.doors li', '.scene']) {
          const [, ...others] = document.querySelectorAll(kind);
          for (let i = 3; i < animals; i++) others[0]!.parentElement!.append(others[i % 2]!.cloneNode(true));
        }
      }, animals);
      expect(await page.locator('.scene').count()).toBe(animals);
      expect(await page.locator('.doors li').count()).toBe(animals);
      expect(await stray(page), `${width}`).toEqual([]);
      const wide = await page.locator('.doors li').evaluateAll((all) => [...new Set(all.map((e) => Math.round(e.getBoundingClientRect().width)))]);
      expect(Math.max(...wide) - Math.min(...wide), `${width}`).toBeLessThanOrEqual(1);
    }
  });
}

test('the first screen has the name of the site and a door to every animal', async ({ page }) => {
  await openAll(page, 'index.html');
  await expect(page.getByRole('heading', { level: 1, name: 'Australian Animal Stories' })).toBeInViewport({ ratio: 1 });
  for (const { id, title, meet, address, picture } of ANIMALS) {
    const door = page.locator('.doors').getByRole('link', { name: meet.replace(/^Meet (the )?/, '') });
    await expect(door).toBeInViewport({ ratio: 1 });
    await door.click();
    await expect(page.getByRole('heading', { level: 2, name: title })).toBeInViewport({ ratio: 1 });
    await expect(page).toHaveURL(new RegExp(`#${id}$`));
    await expect(page.getByRole('img', { name: picture })).toBeInViewport();
    await expect(page.getByRole('link', { name: meet, exact: true })).toHaveAttribute('href', address);
    await page.evaluate(() => { scrollTo({ top: 0, behavior: 'instant' }); });
  }
});

test('a tap on an animal opens its site', async ({ page, isMobile }) => {
  await sisters(page);
  for (const { id, address } of ANIMALS) {
    await openAll(page, `index.html#${id}`);
    const { x, y, width } = (await page.locator(`#${id}`).boundingBox())!;
    const at = isMobile ? [x + width * 0.5, y + width * 0.42] as const : [x + width * 0.74, y + 330] as const;
    await (isMobile ? page.touchscreen.tap(...at) : page.mouse.click(...at));
    await expect(page).toHaveURL(address);
  }
});

test('every page can be used with a keyboard, and shows where you are', async ({ page, isMobile }) => {
  test.skip(isMobile, 'needs a keyboard');
  await sisters(page);
  // tests/e2e/turning.spec.ts looks at what comes with the 3D.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const file of PAGES) {
    await openAll(page, file);
    const links = await page.locator('a').count();
    for (let i = 0; i < links; i++) {
      await page.keyboard.press('Tab');
      const on = await page.evaluate(() => {
        const e = document.activeElement!;
        const ring = [getComputedStyle(e), getComputedStyle(e, '::before')].some((s) => s.outlineStyle === 'solid' && parseFloat(s.outlineWidth) >= 3);
        return { at: [...document.querySelectorAll('a')].indexOf(e as HTMLAnchorElement), ring };
      });
      expect(on, `${file}, link ${i}`).toEqual({ at: i, ring: true });
      await expect(page.locator('a').nth(i)).toBeInViewport();
    }
  }
  await page.goto('/index.html');
  await page.getByRole('link', { name: 'Hunt in the dark' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('https://ficcc.github.io/platypus-australia/story.html#hunt');
});

test('no page asks another site for anything, stores anything or goes wrong', async ({ page, context, baseURL }) => {
  const outside: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith(`${baseURL}/`) && !r.url().startsWith('data:')) outside.push(r.url()); });
  const problems = problemsOn(page);
  await openAll(page, 'index.html');
  await page.locator('#menu').getByRole('link', { name: 'Open source' }).click();
  await expect(page.locator('#open-source')).toBeInViewport();
  await page.getByRole('link', { name: 'See everyone we thank' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Thank you' })).toBeVisible();
  await openAll(page, 'thanks.html');
  await page.locator('#menu').getByRole('link', { name: 'The animals' }).click();
  await expect(page.locator('.scene h2').first()).toBeInViewport();
  await page.waitForLoadState('networkidle');
  expect(outside).toEqual([]);
  expect(problems).toEqual([]);
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
});

test('nothing shuts out people who use a screen reader', async ({ page }) => {
  for (const file of PAGES) {
    await openAll(page, file);
    expect(await shutOut(page), file).toEqual([]);
  }
});

for (const [width, height] of [[320, 740], [375, 812], [430, 932], [520, 900], [600, 960], [768, 1024], [1024, 768], [1280, 800], [1920, 1080], [2560, 1300]] as const) {
  for (const motion of ['reduce', 'no-preference'] as const) test(`at ${width} by ${height} every word can be read against what is behind it${motion === 'reduce' ? '' : ', while that moves'}`, async ({ page, context, isMobile }) => {
    test.skip(isMobile !== width < 900, 'the other project looks at this size');
    const blank = await context.newPage();
    await page.emulateMedia({ reducedMotion: motion });
    await page.setViewportSize({ width, height });
    if (motion === 'no-preference' && CARD) { await turning(page); await whole(page); } else await openAll(page, 'index.html');
    const long = await page.evaluate(() => document.documentElement.scrollHeight);
    let looked = 0;
    for (let y = 0; y < long; y += height - 120) {
      await page.evaluate((y) => { scrollTo({ top: y, behavior: 'instant' }); }, y);
      const here = await faint(page, blank);
      looked += here.looked;
      expect(here.found, `${y} down`).toEqual([]);
    }
    expect(looked).toBeGreaterThan(40);
  });
}

test('but for the animals of the first screen nothing moves by itself, and nothing moves at all for people who asked for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/index.html');
  const moving = () => page.evaluate(() => document.getAnimations().map((a) => a.timeline === document.timeline));
  // Only scrolling moves the pictures, not time.
  const all = await moving();
  expect(all.length).toBeGreaterThan(ANIMALS.length * 2);
  expect(all).not.toContain(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/index.html');
  expect(await moving()).toEqual([]);
});

test('in a browser from 2022 every page looks the same', async ({ page, context }) => {
  const old = await context.newPage();
  const problems = problemsOn(old);
  // We have no such browser here, so what they do not know is taken away from this one.
  await old.route(/\.css$/, async (route) => {
    const got = await route.fetch();
    const css = (await got.text())
      // iPhones and iPads before iOS 16.4, then before iOS 16.
      .replace(/@media[^{]*[<>][^{]*\{/g, '@media not all{').replace(/(overflow(?:-[xy])?):clip/g, '$1:unknown')
      // No scrolling pictures before Chrome 115 and Safari 26.
      .replace(/@supports \(animation-timeline/g, '@supports (unknown')
      // Chrome before version 108, and before version 104. Firefox before version 121. Browsers before 2024.
      .replace(/(\d)([sld])vh/g, '$1unknown').replace(/([;{])(translate|rotate|scale):/g, '$1unknown:').replaceAll(':has(', ':unknown(').replace(/text-wrap:balance/g, 'text-wrap:unknown');
    await route.fulfill({ response: got, body: css });
  });
  // They see the pictures where they are for people who want less motion.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const file of PAGES) {
    const seen: string[][] = [];
    for (const one of [page, old]) {
      await one.bringToFront();
      // Where a heading breaks may differ, because old browsers do not even out its lines. Nothing else may.
      await one.addInitScript(() => { addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), { textContent: 'h1, h2, h3 { text-wrap: initial !important; }' }))); });
      await openAll(one, file);
      seen.push(await places(one, PARTS));
    }
    expect(seen[0]!.length).toBeGreaterThan(30);
    expect(seen[1]).toEqual(seen[0]);
    expect(await stray(old)).toEqual([]);
  }
  expect(problems).toEqual([]);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  for (const width of [320, 375, 1280]) {
    test(`at ${width} every page is whole, and no wider than the screen`, async ({ page, context }) => {
      await page.setViewportSize({ width, height: 740 });
      const asks = await context.newCDPSession(page);
      for (const file of PAGES) {
        await page.goto(`/${file}`);
        expect((await asks.send('Page.getLayoutMetrics')).cssContentSize.width, file).toBe(width);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      }
      await page.goto('/index.html');
      for (const { meet } of ANIMALS) await expect(page.getByRole('link', { name: meet, exact: true })).toBeVisible();
    });
  }
});

test('a missing page is missing, and what search engines ask for is there', async ({ request }) => {
  expect((await request.get('/nothing-here.html')).status()).toBe(404);
  for (const [file, says] of [['sitemap.xml', '<urlset'], ['licences.txt', 'SIL Open Font License']] as const) expect(await (await request.get(`/${file}`)).text()).toContain(says);
  for (const file of ['share.jpg', 'icon.png']) expect((await request.get(`/${file}`)).headers()['content-type']).toMatch(/^image\//);
});
