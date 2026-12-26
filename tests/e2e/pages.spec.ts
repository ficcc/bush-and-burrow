import { expect, test, type Page } from '@playwright/test';
import { ANIMALS } from '../../content/load.ts';
import { faint, openAll, PAGES, PARTS, places, problemsOn, shutOut, stray } from './helpers.ts';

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

for (const animals of [5, 9]) {
  test(`there is room for ${animals} animals`, async ({ page, isMobile }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const [width, height] of isMobile ? [[320, 568], [375, 812], [600, 960]] as const : [[1024, 768], [1280, 800], [2560, 1300]] as const) {
      await page.setViewportSize({ width, height });
      await openAll(page, 'index.html');
      const before = await places(page, '.strip');
      // The page with the platypus and the whale again and again.
      await page.evaluate((animals) => {
        for (const kind of ['.strip', '.story']) {
          const [, ...others] = document.querySelectorAll(kind);
          for (let i = 3; i < animals; i++) others[0]!.parentElement!.append(others[i % 2]!.cloneNode(true));
        }
      }, animals);
      expect(await page.locator('.strip').count()).toBe(animals);
      expect(await stray(page), `${width}`).toEqual([]);
      const heights = await page.locator('.strip').evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().height)));
      // The first one still has its name and its animal, and none is too low for its words and its picture.
      expect(heights[0], `${width}`).toBeGreaterThanOrEqual(Math.min(380, Number(before[0]!.split(' ').pop())));
      expect(Math.min(...heights), `${width}`).toBeGreaterThanOrEqual(185);
    }
  });
}

test('the first screen has the name of the site, and every animal can be met from it', async ({ page, isMobile }) => {
  await openAll(page, 'index.html');
  await expect(page.getByRole('heading', { level: 1, name: 'Australian Animal Stories' })).toBeInViewport({ ratio: 1 });
  for (const { meet, address, picture } of ANIMALS) {
    const go = page.getByRole('link', { name: meet, exact: true });
    await expect(go).toHaveAttribute('href', address);
    await expect(page.getByRole('img', { name: picture })).toBeVisible();
    // A computer shows all of them at once. A phone shows the first, and scrolls to the others.
    if (!isMobile || meet === ANIMALS[0]!.meet) await expect(go).toBeInViewport({ ratio: 1 });
  }
});

test('a tap on an animal opens its site', async ({ page, isMobile }) => {
  await sisters(page);
  for (const { address, picture } of ANIMALS) {
    await openAll(page, 'index.html');
    const animal = page.getByRole('img', { name: picture });
    await animal.scrollIntoViewIfNeeded();
    const { x, y, width, height } = (await animal.boundingBox())!;
    // Where the animal is in its picture: the wombat stands on the right of a wide one.
    const at = [x + width * (picture.includes('wombat') && !isMobile ? 0.7 : 0.5), y + height * 0.5] as const;
    await (isMobile ? page.touchscreen.tap(...at) : page.mouse.click(...at));
    await expect(page).toHaveURL(address);
  }
});

test('every page can be used with a keyboard, and shows where you are', async ({ page, isMobile }) => {
  test.skip(isMobile, 'needs a keyboard');
  await sisters(page);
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
  await page.locator('#menu').getByRole('link', { name: 'Stories' }).click();
  await expect(page.locator('#stories h2')).toBeInViewport();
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
  test(`at ${width} by ${height} every word can be read against what is behind it`, async ({ page, context, isMobile }) => {
    test.skip(isMobile !== width < 900, 'the other project looks at this size');
    const blank = await context.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height });
    await openAll(page, 'index.html');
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

test('the animals swim in once, and do not move for people who asked for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/index.html');
  const moving = () => page.evaluate(() => document.getAnimations().map((a) => a.effect!.getComputedTiming().iterations));
  expect(await moving()).toEqual([1, 1]);
  await openAll(page, 'index.html');
  const after = await places(page, '.animal');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/index.html');
  expect(await moving()).toEqual([]);
  expect(await places(page, '.animal')).toEqual(after);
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
      // Chrome before version 108, and before version 104. Firefox before version 121. Browsers before 2024.
      .replace(/(\d)([sld])vh/g, '$1unknown').replace(/([;{])(translate|rotate|scale):/g, '$1unknown:').replaceAll(':has(', ':unknown(').replace(/text-wrap:balance/g, 'text-wrap:unknown');
    await route.fulfill({ response: got, body: css });
  });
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
  for (const [file, says] of [['robots.txt', 'Sitemap: '], ['sitemap.xml', '<urlset'], ['licences.txt', 'SIL Open Font License']] as const) expect(await (await request.get(`/${file}`)).text()).toContain(says);
  for (const file of ['share.jpg', 'icon.png']) expect((await request.get(`/${file}`)).headers()['content-type']).toMatch(/^image\//);
});
