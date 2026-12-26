import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { ANIMALS } from '../../content/load.ts';

export const PAGES = ['index.html', 'thanks.html'];

/** Opens a page, asks for every picture without scrolling to it, and waits until all of it is there. */
export async function openAll(page: Page, file: string): Promise<void> {
  await page.goto(`/${file}`);
  await whole(page);
}
export async function whole(page: Page): Promise<void> {
  await page.evaluate(async () => {
    for (const img of document.images) img.loading = 'eager';
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => img.decode()));
  });
}

/** GitHub's machines have no graphics card. There the 3D is made and drawn, but so slowly that the pictures soon come back. What needs moving animals is tested before a change is sent there. */
export const CARD = !process.env.GITHUB_ACTIONS;
/** Says that the device has this graphics card. */
export const withGraphics = (page: Page, name = 'A graphics card') => page.addInitScript((name) => {
  const ask = WebGL2RenderingContext.prototype.getParameter;
  WebGL2RenderingContext.prototype.getParameter = function (what: number) { return what === 0x9246 || what === 0x1f01 ? name : ask.call(this, what) as unknown; };
}, name);
/** Opens the front page and waits until every animal of the first screen is there in 3D. */
export async function turning(page: Page): Promise<void> {
  await withGraphics(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/index.html');
  await expect(page.locator('.doors .turns')).toHaveCount(ANIMALS.length, { timeout: CARD ? 15_000 : 40_000 });
}

/** Everything that goes wrong on the page from now on. */
export function problemsOn(page: Page): string[] {
  const problems: string[] = [];
  // A computer without a graphics card complains that taking a picture of the page is slow.
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !m.text().includes('GPU stall due to ReadPixels')) problems.push(m.text()); });
  page.on('pageerror', (e) => problems.push(e.message));
  return problems;
}

/** The accessibility problems on the page. */
export const shutOut = async (page: Page): Promise<string[]> => (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);

/** Where everything is on the page. */
export const places = (page: Page, selector: string) => page.evaluate((selector) => [...document.querySelectorAll(selector)]
  .map((e) => { const b = e.getBoundingClientRect(); return `${e.id || e.className || e.tagName}: ${[b.x, b.y + scrollY, b.width, b.height].map(Math.round).join(' ')}`; }), selector);
export const PARTS = '#menu a, #opening, #opening > *, .doors li, .doors img, .scene, .view, .view img, .words, .words > *, h1, h2, h3, .play, .games li, .games img, .fact, .fact > *, .thanks li, .thanks li > *';

/** Which words are on top of each other, outside the screen, or make the page scroll sideways. */
export const stray = (page: Page) => page.evaluate(() => {
  const found: string[] = [];
  const name = (e: Element) => `${e.tagName} ${e.textContent.trim().slice(0, 24)}`;
  const parts = [...document.querySelectorAll('#menu a, h1, h2, h3, p, .go, .doors a, .games a, .read li')].map((e) => { const range = document.createRange(); range.selectNodeContents(e); return { e, b: range.getBoundingClientRect() }; });
  for (const [i, { e: a, b: A }] of parts.entries()) {
    if (A.left < 0 || A.right > innerWidth + 1) found.push(`${name(a)} sticks out`);
    for (const { e: b, b: B } of parts.slice(i + 1)) if (!a.contains(b) && Math.min(A.right, B.right) - Math.max(A.left, B.left) > 2 && Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top) > 2) found.push(`${name(a)} overlaps ${name(b)}`);
  }
  if (new Set([...document.querySelectorAll('#menu a')].map((a) => Math.round(a.getBoundingClientRect().top))).size !== 1) found.push('the menu wraps');
  if (document.documentElement.scrollWidth > innerWidth) found.push('the page scrolls sideways');
  return found;
});

/** The words on the screen that are too hard to read against what is really drawn behind them. */
export async function faint(page: Page, blank: Page): Promise<{ looked: number; found: string[] }> {
  const words = await page.evaluate(() => {
    // Every piece of text by itself, because a button within a paragraph has its own colour and its own ground.
    const texts: Text[] = [];
    const all = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (all.nextNode()) if (all.currentNode.textContent!.trim() && !all.currentNode.parentElement!.closest('script, style, svg')) texts.push(all.currentNode as Text);
    return texts.flatMap((text) => {
      const el = text.parentElement!;
      const range = document.createRange();
      range.selectNodeContents(text);
      const style = getComputedStyle(el);
      // Line by line: a long text has room beside its last line.
      return [...range.getClientRects()].filter((b) => b.width >= 4 && b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight)
        .map(({ left, top, right, bottom }) => ({ name: el.textContent.trim().slice(0, 30), left, top, right, bottom, colour: style.color.match(/[\d.]+/g)!.map(Number),
          // A little more than the rule asks, because every computer draws letters and pictures a little differently.
          need: parseFloat(style.fontSize) >= 24 ? 3.3 : 4.8 }));
    });
  });
  const hide = await page.addStyleTag({ content: '* { color: transparent !important; text-decoration: none !important; transition: none !important; }' });
  const shot = (await page.screenshot()).toString('base64');
  await hide.evaluate((el) => { (el as Element).remove(); });
  const found = await blank.evaluate(async ({ words, shot, wide }) => {
    const img = new Image();
    img.src = `data:image/png;base64,${shot}`;
    await img.decode();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [img.width, img.height];
    const g = canvas.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0);
    const k = img.width / wide;
    const light = (rgb: ArrayLike<number>) => { let sum = 0; for (let i = 0; i < 3; i++) { const v = rgb[i]! / 255; sum += [0.2126, 0.7152, 0.0722][i]! * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); } return sum; };
    return words.flatMap((w) => {
      const own = light(w.colour);
      const { data } = g.getImageData(w.left * k, w.top * k, Math.max(1, (w.right - w.left) * k), Math.max(1, (w.bottom - w.top) * k));
      const all: number[] = [];
      for (let i = 0; i < data.length; i += 16) { const back = light(data.subarray(i, i + 3)); all.push((Math.max(own, back) + 0.05) / (Math.min(own, back) + 0.05)); }
      // A few stray dots do not hide a word.
      const low = all.sort((a, b) => a - b)[Math.floor(all.length * 0.02)]!;
      return low < w.need ? [`${w.name}: ${low.toFixed(2)}`] : [];
    });
  }, { words, shot, wide: page.viewportSize()!.width });
  return { looked: words.length, found };
}
