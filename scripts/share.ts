/** Makes the picture that chats show beside a link to this site, and the icon as a PNG, which is what search engines ask for.
 * Run by hand when the first screen changes, after `npm run build`: npx tsx scripts/share.ts */
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const server = await preview({ configFile: 'site/vite.config.ts', preview: { port: 4199, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch();
const [page, icon] = await Promise.all([
  // The picture is 1200 by 630, taken a little smaller so that the words are large.
  browser.newPage({ viewport: { width: 1000, height: 525 }, deviceScaleFactor: 1.2, reducedMotion: 'reduce' }),
  browser.newPage({ viewport: { width: 192, height: 192 } }),
]);
await page.goto('http://localhost:4199/');
// Only what a small picture can show: the name and the three animals.
await page.addStyleTag({ content: '#menu, .words > *, #intro p { visibility: hidden; } #slice { height: 525px; min-height: 0; grid-template-rows: 235px 145px 145px; grid-auto-rows: 145px; } .strip:first-child { padding-top: 40px; } #intro { max-width: none; } #intro h1 { width: 500px; font-size: 64px; }' });
await page.waitForLoadState('networkidle');
await page.evaluate(() => document.fonts.ready);
const share = await page.screenshot({ type: 'jpeg', quality: 80 });
await icon.setContent(`<style>* { margin: 0; } svg { display: block; width: 192px; height: 192px; }</style>${readFileSync('site/public/icon.svg', 'utf8')}`);
const png = await icon.screenshot({ omitBackground: true });
writeFileSync('site/public/share.jpg', share);
writeFileSync('site/public/icon.png', png);
console.log(`share.jpg ${Math.round(share.length / 1024)} KB, icon.png ${Math.round(png.length / 1024)} KB`);
await browser.close();
await server.close();
