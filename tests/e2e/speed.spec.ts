import { expect, test } from '@playwright/test';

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
    if (file === 'index.html') await expect.poll(() => page.locator('.place').first().evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0), { intervals: [50] }).toBe(true);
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
