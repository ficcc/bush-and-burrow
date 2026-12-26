import { expect, test } from '@playwright/test';
import { CARD } from './helpers.ts';

/* Timed one at a time, after every other test, so nothing else is using the computer. */
for (const [file, what] of [['index.html', 'the front page'], ['thanks.html', 'the thank-you page']] as const) {
  test(`${what} can be read and used within two seconds on a slow phone`, async ({ page }) => {
    let bytes = 0;
    page.on('response', async (r) => { bytes += Number(r.headers()['content-length'] ?? 0) || (await r.body().catch(() => Buffer.alloc(0))).length; });
    // A cheap phone on a slow connection.
    const phone = await page.context().newCDPSession(page);
    await phone.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (0.75 * 1024 * 1024) / 8 });
    await phone.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const start = performance.now();
    await page.goto(`/${file}`, { waitUntil: 'commit' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 10_000 });
    if (file === 'index.html') await expect.poll(() => page.locator('.doors img, .scene:first-child .far').evaluateAll((all) => (all as HTMLImageElement[]).every((img) => img.complete && img.naturalWidth > 0)), { intervals: [50] }).toBe(true);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const ready = (performance.now() - start) / 1000;
    const moved = await page.evaluate(() => new Promise<number>((done) => {
      let sum = 0;
      new PerformanceObserver((list) => { for (const e of list.getEntries() as (PerformanceEntry & { value: number })[]) sum += e.value; }).observe({ type: 'layout-shift', buffered: true });
      setTimeout(() => { done(sum); }, 500);
    }));
    console.log(`${what}: ready in ${ready.toFixed(2)} s, ${Math.round(bytes / 1024)} KB, moved by ${moved.toFixed(3)}`);
    expect(ready).toBeLessThan(process.env.GITHUB_ACTIONS ? 4 : 2);
    // What is already there does not jump when the rest arrives.
    expect(moved).toBeLessThan(0.05);
  });
}

test('the pictures move smoothly past each other on a slow phone', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const phone = await page.context().newCDPSession(page);
  await phone.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto('/index.html');
  await page.evaluate(async () => { for (const img of document.images) img.loading = 'eager'; await Promise.all([...document.images].map((img) => img.decode())); });
  // From the top to the end in six seconds.
  const speed = await page.evaluate(() => new Promise<number>((done) => {
    const long = document.documentElement.scrollHeight - innerHeight;
    let [first, frames] = [0, 0];
    const step = (now: number) => {
      first ||= now;
      frames++;
      scrollTo({ top: long * (now - first) / 6000, behavior: 'instant' });
      if (now - first < 6000) requestAnimationFrame(step); else done(frames / 6);
    };
    requestAnimationFrame(step);
  }));
  console.log(`scrolling: ${speed.toFixed(0)} pictures a second`);
  // GitHub's machines have no graphics card. There the limit only finds what has become much slower.
  expect(speed).toBeGreaterThanOrEqual(process.env.GITHUB_ACTIONS ? 15 : 40);
});

test('the animals of the first screen turn smoothly on a slow phone, and the page can be used while they arrive', async ({ page }) => {
  test.skip(!CARD, 'needs a graphics card');
  await page.addInitScript(() => {
    const seen = { longest: 0, draws: 0 };
    Object.assign(globalThis, { seen });
    new PerformanceObserver((list) => { for (const e of list.getEntries()) seen.longest = Math.max(seen.longest, e.duration); }).observe({ type: 'longtask', buffered: true });
    const clear = WebGL2RenderingContext.prototype.clear;
    // Every picture begins with wiping all of the canvas.
    WebGL2RenderingContext.prototype.clear = function (what) { if (!this.isEnabled(this.SCISSOR_TEST)) seen.draws++; clear.call(this, what); };
  });
  const phone = await page.context().newCDPSession(page);
  await phone.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/index.html');
  const start = performance.now();
  await expect(page.locator('.doors .turns')).toHaveCount(3, { timeout: 15_000 });
  const arrived = (performance.now() - start) / 1000;
  const { speed, longest } = await page.evaluate(async () => {
    const { seen } = globalThis as unknown as { seen: { longest: number; draws: number } };
    const before = seen.draws;
    await new Promise((done) => { setTimeout(done, 4000); });
    return { speed: (seen.draws - before) / 4, longest: seen.longest };
  });
  console.log(`turning: there after ${arrived.toFixed(1)} s, the longest wait ${Math.round(longest)} ms, ${speed.toFixed(0)} pictures a second`);
  expect(speed).toBeGreaterThanOrEqual(30);
  expect(longest).toBeLessThan(600);
});
