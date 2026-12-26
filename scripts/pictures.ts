/** Photographs the 3D animals of the sister sites, for the front page. Run by hand when an animal changes, after `npm run sisters`:
 * npx tsx scripts/pictures.ts          all of them
 * npx tsx scripts/pictures.ts pond     only those whose name starts like this
 * npx tsx scripts/pictures.ts games    the small pictures of the games, from the cards of the sister sites
 * It only reads the sister sites. The pictures go to site/src/pictures/. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

/** Turn and tilt of the camera, its distance, how far to its right the animal is, and how far below its middle. */
type Look = [turn: number, tilt: number, distance: number, right: number, below: number];
interface Shot { of: 'whale' | 'platypus' | 'wombat'; size: [number, number]; look: Look; only?: 'animal' | 'place'; quality: number }
const SHOTS: Record<string, Shot> = {
  'land-wide': { of: 'wombat', size: [1920, 860], look: [0.72, 0.1, 25, 6.6, 1.7], quality: 0.72 },
  'land-tall': { of: 'wombat', size: [780, 1256], look: [0.62, 0.1, 32.5, -0.1, 0.85], quality: 0.66 },
  'pond-wide': { of: 'platypus', size: [1920, 560], look: [0.35, 0.1, 12, 1.5, -0.2], only: 'place', quality: 0.6 },
  'pond-tall': { of: 'platypus', size: [780, 560], look: [0.35, 0.12, 12, 0, -0.1], only: 'place', quality: 0.55 },
  platypus: { of: 'platypus', size: [1240, 640], look: [0.42, 0.08, 11, -0.75, -0.3], only: 'animal', quality: 0.75 },
  whale: { of: 'whale', size: [1240, 640], look: [0.4, 0.04, 12.6, -0.2, -0.6], only: 'animal', quality: 0.75 },
};
/** Which card of the sister site shows a game. */
const GAMES: Record<string, string> = {
  dig: 'wombat second.webp', visit: 'wombat nine.webp', watch: 'wombat pouch.webp', father: 'wombat more.webp',
  hunt: 'platypus zoo.svg', fill: 'platypus rain.svg', ping: 'platypus home.svg', spot: 'platypus find.svg',
  race: 'whale path.jpg', lunch: 'whale lunch.jpg', song: 'whale travel.jpg', tails: 'whale tails.jpg',
};
const TO = 'site/src/pictures';
const only = process.argv[2] ?? '';
const wanted = Object.entries(SHOTS).filter(([name]) => name.startsWith(only));

mkdirSync(TO, { recursive: true });
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])] });
await Promise.all((['wombat', 'platypus', 'whale'] as const).map(async (of, i) => {
  const mine = wanted.filter(([, shot]) => shot.of === of);
  if (mine.length === 0) return;
  const port = 4196 + i;
  const server = await createServer({
    configFile: false, root: resolve(`.sisters/${of}/site`), cacheDir: resolve(`.sisters/cache-${of}`), appType: 'custom', logLevel: 'error',
    server: { port, strictPort: true, fs: { allow: [resolve('.')] } },
    optimizeDeps: { include: ['three'], entries: [] },
    // Lets this script reach what is in the scene.
    plugins: [{ name: 'open-scene', enforce: 'pre', transform: (code, id) => (id.endsWith('/front/scene.ts') ? code.replace('const scene = new Scene();', 'const scene = globalThis.scene = new Scene();').replace('scene.add(model.group);', 'scene.add(globalThis.animal = model.group);') : undefined) }],
  });
  await server.listen();
  await Promise.all(mine.map(async ([name, { size: [width, height], look: [turn, tilt, distance, right, below], only: part, quality }]) => {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', (e) => console.log(name, e.message));
    // tsx marks functions with a helper that a page does not have.
    await page.addInitScript('globalThis.__name = (f) => f');
    await page.route('**/empty', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><style>html, body { margin: 0; background: none; } canvas { display: block; width: 100vw; height: 100vh; }</style><canvas></canvas>' }));
    await page.goto(`http://localhost:${port}/empty`);
    await page.evaluate(async ({ view, part }) => {
      type Thing = { visible: boolean; isLight?: boolean; color?: { clone(): { set(colour: string): unknown } } };
      const canvas = document.querySelector('canvas')!;
      const { mountScene } = await import(/* @vite-ignore */ `${location.origin}/src/front/scene.ts`);
      const picture = mountScene(canvas, canvas.getContext('webgl2', { antialias: true, alpha: false }), { calm: true, onLost() {} });
      const { scene, animal } = globalThis as unknown as { scene: { children: Thing[]; background: unknown }; animal: Thing };
      // The animal is photographed on black and then on white. What differs is what you can see through.
      if (part === 'animal') {
        const on = (colour: string) => { scene.background = scene.children.find((thing) => thing.isLight)!.color!.clone().set(colour); picture.pose(view, 0); };
        Object.assign(globalThis, { on });
        on('#000');
        for (const thing of scene.children) if (thing !== animal && !thing.isLight) thing.visible = false;
      }
      if (part === 'place') animal.visible = false;
      picture.pose(view, 0);
    }, { view: [turn, tilt, distance, -right * Math.cos(turn), below, right * Math.sin(turn)], part });
    await page.waitForTimeout(1500);
    const shots = [(await page.screenshot()).toString('base64')];
    if (part === 'animal') {
      await page.evaluate(() => { (globalThis as unknown as { on(c: string): void }).on('#fff'); });
      await page.waitForTimeout(600);
      shots.push((await page.screenshot()).toString('base64'));
    }
    const webp = await page.evaluate(async ({ shots, quality, cut }) => {
      const load = async (png: string) => { const img = new Image(); img.src = `data:image/png;base64,${png}`; await img.decode(); return img; };
      const img = await load(shots[0]!);
      const canvas = document.createElement('canvas');
      const g = canvas.getContext('2d', { willReadFrequently: true })!;
      let [left, top, right, bottom] = [0, 0, img.width, img.height];
      [canvas.width, canvas.height] = [right, bottom];
      g.drawImage(img, 0, 0);
      if (cut) {
        const onBlack = g.getImageData(0, 0, right, bottom);
        const { data } = onBlack;
        g.drawImage(await load(shots[1]!), 0, 0);
        const onWhite = g.getImageData(0, 0, right, bottom).data;
        for (let i = 0; i < data.length; i += 4) {
          const solid = Math.max(0, Math.min(1, 1 - (onWhite[i]! - data[i]! + onWhite[i + 1]! - data[i + 1]! + onWhite[i + 2]! - data[i + 2]!) / 765));
          for (let c = 0; c < 3; c++) data[i + c] = solid > 0 ? data[i + c]! / solid : 0;
          data[i + 3] = solid * 255;
        }
        const whole = await createImageBitmap(onBlack);
        // Nothing empty round the animal.
        [left, top, right, bottom] = [right, bottom, 0, 0];
        for (let i = 3; i < data.length; i += 4) if (data[i]! > 8) { const x = ((i - 3) / 4) % img.width; const y = Math.floor((i - 3) / 4 / img.width); left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1); }
        [canvas.width, canvas.height] = [right - left, bottom - top];
        g.drawImage(whole, -left, -top);
      }
      return { data: canvas.toDataURL('image/webp', quality).split(',')[1]!, size: `${canvas.width} by ${canvas.height}`, edges: cut ? [left, top, img.width - right, img.height - bottom] : [] };
    }, { shots, quality, cut: part === 'animal' });
    writeFileSync(`${TO}/${name}.webp`, Buffer.from(webp.data, 'base64'));
    console.log(name, webp.size, `${Math.round(webp.data.length * 0.75 / 1024)} KB`, webp.edges.join(' '));
    await page.close();
  }));
  await server.close();
}));
if ('games'.startsWith(only)) {
  mkdirSync(`${TO}/games`, { recursive: true });
  const page = await browser.newPage();
  const cards = Object.entries(GAMES).map(([name, from]) => {
    const [of, file] = from.split(' ') as [string, string];
    const kind = file.endsWith('svg') ? 'svg+xml' : file.endsWith('jpg') ? 'jpeg' : 'webp';
    return [name, `data:image/${kind};base64,${readFileSync(`.sisters/${of}/site/src/front/cards/${file}`).toString('base64')}`] as const;
  });
  const made = await page.evaluate((cards) => Promise.all(cards.map(async ([name, from]) => {
    const img = new Image();
    img.src = from;
    await img.decode();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [480, 300];
    const by = Math.max(480 / img.width, 300 / img.height);
    canvas.getContext('2d')!.drawImage(img, (480 - img.width * by) / 2, (300 - img.height * by) / 2, img.width * by, img.height * by);
    return [name, canvas.toDataURL('image/webp', 0.68).split(',')[1]!] as const;
  })), cards);
  for (const [name, data] of made) writeFileSync(`${TO}/games/${name}.webp`, Buffer.from(data, 'base64'));
  console.log(made.length, 'games', `${Math.round(made.reduce((sum, [, data]) => sum + data.length * 0.75, 0) / 1024)} KB together`);
}
await browser.close();
