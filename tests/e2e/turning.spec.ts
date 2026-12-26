import { expect, test, type Page } from '@playwright/test';
import { ANIMALS } from '../../content/load.ts';
import { CARD, problemsOn, shutOut, stray, turning, withGraphics } from './helpers.ts';

/** What an animal looks like now. */
const look = async (page: Page, i: number) => (await page.screenshot({ clip: await page.locator('.doors img').nth(i).evaluate((img) => { const { x, y, width, height } = img.getBoundingClientRect(); return { x: Math.max(0, x), y, width: Math.min(width, innerWidth - x), height }; }) })).toString('base64');
/** Which share of a picture has clearly changed. A browser that paints the sky again may choose a shade beside the one it had. */
const changed = (page: Page, before: string, after: string) => page.evaluate(async (both) => {
  const [a, b] = await Promise.all(both.map(async (png) => {
    const img = new Image();
    img.src = `data:image/png;base64,${png}`;
    await img.decode();
    const g = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }).getContext('2d')!;
    g.drawImage(img, 0, 0);
    return g.getImageData(0, 0, img.width, img.height).data;
  }));
  let dots = 0;
  for (let i = 0; i < a!.length; i += 4) if ([0, 1, 2].some((c) => Math.abs(a![i + c]! - b![i + c]!) > 12)) dots++;
  return dots / (a!.length / 4);
}, [before, after]);
/** An animal that has clearly turned changes more of its picture than this. Moving its legs alone changes about 0.03. */
const TURNED = 0.07;
/** How often something was drawn. */
const drawn = (page: Page) => page.evaluate(() => (globalThis as unknown as { drawn: number }).drawn);
test.beforeEach(({ page }) => page.addInitScript(() => {
  const draw = WebGL2RenderingContext.prototype.drawElements;
  Object.assign(globalThis, { drawn: 0 });
  WebGL2RenderingContext.prototype.drawElements = function (...all) { (globalThis as unknown as { drawn: number }).drawn++; draw.apply(this, all); };
}));
/** Waits until all of them have come to rest: then the screen is refreshed again and again, and nothing is drawn. Not timed, because a busy computer pauses now and then. */
const rest = (page: Page) => expect.poll(() => page.evaluate(() => new Promise<number>((done) => {
  const now = () => (globalThis as unknown as { drawn: number }).drawn;
  const before = now();
  let left = 12;
  const next = () => { if (left-- > 0) requestAnimationFrame(next); else done(now() - before); };
  next();
})), { timeout: 15_000 }).toBe(0);
const middle = async (page: Page, i: number) => { const { x, y, width, height } = (await page.locator('.doors li').nth(i).boundingBox())!; return { x: x + width / 2, y: y + height * 0.4, width }; };
/** A finger that goes from one place to another. */
async function swipe(page: Page, from: { x: number; y: number }, dx: number, dy: number): Promise<void> {
  const hand = await page.context().newCDPSession(page);
  const touch = (type: string, k: number) => hand.send('Input.dispatchTouchEvent', { type: type as 'touchMove', touchPoints: type === 'touchEnd' ? [] : [{ x: from.x + dx * k, y: from.y + dy * k }] });
  await touch('touchStart', 0);
  for (let k = 1; k <= 8; k++) { await touch('touchMove', k / 8); await page.waitForTimeout(16); }
  await touch('touchEnd', 1);
}

test('the animals of the first screen turn by themselves, until you stop them', async ({ page }) => {
  test.skip(!CARD, 'needs a graphics card');
  const problems = problemsOn(page);
  await turning(page);
  const first = await Promise.all(ANIMALS.map((_, i) => look(page, i)));
  await page.waitForTimeout(3500);
  for (const [i, before] of first.entries()) expect(await changed(page, before, await look(page, i)), ANIMALS[i]!.id).toBeGreaterThan(TURNED);
  await page.getByRole('button', { name: 'Stop turning' }).click();
  await page.mouse.move(2, 2);
  await rest(page);
  const still = await Promise.all(ANIMALS.map((_, i) => look(page, i)));
  await page.waitForTimeout(500);
  for (const [i, before] of still.entries()) expect(await changed(page, before, await look(page, i)), ANIMALS[i]!.id).toBe(0);
  await page.getByRole('button', { name: 'Start turning' }).click();
  await expect.poll(async () => changed(page, still[1]!, await look(page, 1))).toBeGreaterThan(TURNED);
  expect(await shutOut(page)).toEqual([]);
  expect(problems).toEqual([]);
});

test('an animal can be turned by hand, and a tap still goes to its story', async ({ page, isMobile }) => {
  test.skip(!CARD, 'needs a graphics card');
  await turning(page);
  await page.getByRole('button', { name: 'Stop turning' }).click();
  await page.mouse.move(2, 2);
  await rest(page);
  const other = await look(page, 2);
  const at = await middle(page, 0);
  // A hand that is only there wakes it, but does not turn it.
  await page.mouse.move(at.x, at.y);
  await page.waitForTimeout(700);
  await page.mouse.move(2, 2);
  await rest(page);
  const woken = await look(page, 0);
  if (isMobile) await swipe(page, at, at.width * 0.45, 0);
  else {
    await page.mouse.move(at.x - 60, at.y);
    await page.mouse.down();
    await page.mouse.move(at.x + 60, at.y, { steps: 8 });
    await expect(page.locator('.doors li').first()).toHaveCSS('cursor', 'grabbing');
    await page.mouse.up();
    await page.mouse.move(2, 2);
  }
  await rest(page);
  expect(await changed(page, woken, await look(page, 0))).toBeGreaterThan(TURNED);
  // Only that one, and the page has not gone anywhere.
  expect(await changed(page, other, await look(page, 2))).toBe(0);
  expect(await page.evaluate(() => [location.hash, scrollY])).toEqual(['', 0]);
  await (isMobile ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y));
  await expect(page).toHaveURL(new RegExp(`#${ANIMALS[0]!.id}$`));
  await expect(page.getByRole('heading', { level: 2, name: ANIMALS[0]!.title })).toBeInViewport();
});

test('a finger that moves up over an animal scrolls the page', async ({ page, isMobile }) => {
  test.skip(!isMobile || !CARD, 'needs a finger and a graphics card');
  await turning(page);
  await swipe(page, await middle(page, 1), 6, -260);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
  expect(await page.evaluate(() => location.hash)).toBe('');
});

test('the arrow keys turn an animal too, and every stop on the way can be seen', async ({ page, isMobile }) => {
  test.skip(isMobile || !CARD, 'needs a keyboard and a graphics card');
  await turning(page);
  await page.getByRole('button', { name: 'Stop turning' }).click();
  await page.mouse.move(2, 2);
  await rest(page);
  const before = await look(page, 2);
  await page.locator('.doors a').nth(1).focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(400);
  // On to the button that comes after the last animal.
  await page.keyboard.press('Tab');
  const button = page.getByRole('button', { name: 'Start turning' });
  await expect(button).toBeFocused();
  expect(await button.evaluate((e) => [getComputedStyle(e).outlineStyle, parseFloat(getComputedStyle(e).outlineWidth) >= 3])).toEqual(['solid', true]);
  await rest(page);
  expect(await changed(page, before, await look(page, 2))).toBeGreaterThan(TURNED);
});

test('nothing is drawn while the first screen is out of sight', async ({ page }) => {
  test.skip(!CARD, 'needs a graphics card');
  await turning(page);
  const start = await drawn(page);
  await expect.poll(() => drawn(page)).toBeGreaterThan(start);
  await page.evaluate(() => { scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }); });
  await page.waitForTimeout(300);
  const away = await drawn(page);
  await page.waitForTimeout(500);
  expect(await drawn(page)).toBe(away);
  await page.evaluate(() => { scrollTo({ top: 0, behavior: 'instant' }); });
  await expect.poll(() => drawn(page)).toBeGreaterThan(away);
});

/** The still pictures are there, and nothing of the 3D. */
async function pictures(page: Page): Promise<void> {
  await expect(page.locator('.turns, .turntable canvas, .turntable button')).toHaveCount(0);
  for (let i = 0; i < ANIMALS.length; i++) await expect(page.locator('.doors img').nth(i)).toHaveCSS('visibility', 'visible');
}
for (const [why, prepare] of [
  ['who asked for less motion', (page: Page) => page.emulateMedia({ reducedMotion: 'reduce' })],
  ['who save data', (page: Page) => page.addInitScript(() => { Object.defineProperty(navigator, 'connection', { value: { saveData: true } }); })],
  ['without a graphics card', (page: Page) => withGraphics(page, 'Google SwiftShader')],
  ['without 3D', (page: Page) => page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; })],
] as const) {
  test(`people ${why} see the still pictures, and the 3D is never asked for`, async ({ page }) => {
    const asked: string[] = [];
    page.on('request', (r) => { if (r.url().endsWith('.js')) asked.push(r.url()); });
    if (why !== 'without a graphics card') await withGraphics(page);
    await prepare(page);
    await page.goto('/index.html');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(300);
    await pictures(page);
    expect(asked).toHaveLength(1);
  });
}

test('the pictures come back when the device takes the 3D away, and when someone asks for less motion later', async ({ page }) => {
  const problems = problemsOn(page);
  await turning(page);
  expect(problems).toEqual([]);
  await page.evaluate(() => { document.querySelector('canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext(); });
  await pictures(page);
  await turning(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await pictures(page);
});

for (const takes of [60, 300]) {
  test(`a device that needs ${takes} thousandths of a second for each picture gets the still ones back`, async ({ page }) => {
    await page.addInitScript((takes) => { globalThis.requestAnimationFrame = (then) => setTimeout(() => { then(performance.now()); }, takes) as unknown as number; globalThis.cancelAnimationFrame = (n) => { clearTimeout(n); }; }, takes);
    await turning(page);
    await expect(page.locator('.turns')).toHaveCount(0, { timeout: 15_000 });
    await pictures(page);
  });
}

for (const [width, height] of [[320, 568], [375, 667], [568, 320], [740, 360], [1024, 600], [1280, 800]] as const) {
  test(`at ${width} by ${height} the words that come with the 3D have a place of their own`, async ({ page, isMobile }) => {
    test.skip(isMobile !== width < 900, 'the other project looks at this size');
    await page.setViewportSize({ width, height });
    await turning(page);
    expect(await stray(page)).toEqual([]);
    const [opening, help] = await page.locator('#opening, .help').evaluateAll((both) => both.map((e) => e.getBoundingClientRect().bottom));
    expect(help).toBeLessThan(opening!);
  });
}
