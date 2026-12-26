/** Photographs the 3D animals of the sister sites, for the front page. Run by hand when an animal changes, after `npm run sisters`:
 * npx tsx scripts/pictures.ts          all of them
 * npx tsx scripts/pictures.ts pond     only those whose name starts like this
 * npx tsx scripts/pictures.ts doors    the animals of the first screen, as they are before they start to turn (first run scripts/models.ts)
 * npx tsx scripts/pictures.ts games    the small pictures of the games, from the cards of the sister sites
 * It only reads the sister sites. The pictures go to site/src/pictures/. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

/** Turn and tilt of the camera, its distance, how far to its right the animal is, and how far below its middle. */
type Look = [turn: number, tilt: number, distance: number, right: number, below: number];
/** What is in the scenes of the sister sites besides the lights, in the order in which they add it. */
const THINGS = {
  wombat: ['sky', 'floor', 'hole', 'lip', 'grass', 'stones', 'trees', 'veil', 'animal'],
  platypus: ['sky', 'floor', 'stones', 'stones', 'stones', 'stones', 'plants', 'veil', 'animal'],
  whale: ['animal'],
} as const;
/** `show` names what is in the picture. Without a sky you can see through the rest. `soft` blurs what is close by, as an eye does. */
interface Shot { of: keyof typeof THINGS; size: [number, number]; look: Look; show: string; soft?: number; quality: number }
const SHOTS: Record<string, Shot> = {
  'wombat-far-wide': { of: 'wombat', size: [1920, 1632], look: [0.72, 0.1, 43, 5, 1.3], show: 'sky floor stones trees veil', quality: 0.66 },
  'wombat-wide': { of: 'wombat', size: [1920, 1632], look: [0.72, 0.1, 43, 5, 1.3], show: 'floor hole lip grass stones animal', quality: 0.7 },
  'wombat-far-tall': { of: 'wombat', size: [780, 1140], look: [0.62, 0.1, 33, -0.1, 1.4], show: 'sky floor stones trees veil', quality: 0.62 },
  'wombat-tall': { of: 'wombat', size: [780, 1140], look: [0.62, 0.1, 33, -0.1, 1.4], show: 'floor hole lip grass stones animal', quality: 0.66 },
  'platypus-far-wide': { of: 'platypus', size: [1920, 1632], look: [0.35, 0.1, 19, 1.5, 0.6], show: 'sky floor stones plants veil', quality: 0.6 },
  'platypus-far-tall': { of: 'platypus', size: [780, 1140], look: [0.35, 0.1, 19, 0, 0.6], show: 'sky floor stones plants veil', quality: 0.55 },
  platypus: { of: 'platypus', size: [1240, 640], look: [0.42, 0.08, 11, -0.75, -0.3], show: 'animal', quality: 0.75 },
  'platypus-near': { of: 'platypus', size: [1440, 320], look: [0.1, 0.06, 7, 0, -0.9], show: 'stones plants', soft: 1.5, quality: 0.55 },
  whale: { of: 'whale', size: [1240, 640], look: [0.4, 0.04, 12.6, -0.2, -0.6], show: 'animal', quality: 0.75 },
};
/** Which card of the sister site shows a game. */
const GAMES: Record<string, string> = {
  dig: 'wombat second.webp', visit: 'wombat nine.webp', watch: 'wombat pouch.webp', hair: 'wombat more.webp',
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
  await Promise.all(mine.map(async ([name, { size: [width, height], look: [turn, tilt, distance, right, below], show, soft = 0, quality }]) => {
    const cut = !show.includes('sky');
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', (e) => console.log(name, e.message));
    // tsx marks functions with a helper that a page does not have.
    await page.addInitScript('globalThis.__name = (f) => f');
    await page.route('**/empty', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><style>html, body { margin: 0; background: none; } canvas { display: block; width: 100vw; height: 100vh; }</style><canvas></canvas>' }));
    await page.goto(`http://localhost:${port}/empty`);
    await page.evaluate(async ({ view, show, things, cut }) => {
      type Thing = { visible: boolean; isLight?: boolean; color?: { clone(): { set(colour: string): unknown } } };
      const canvas = document.querySelector('canvas')!;
      const { mountScene } = await import(/* @vite-ignore */ `${location.origin}/src/front/scene.ts`);
      const picture = mountScene(canvas, canvas.getContext('webgl2', { antialias: true, alpha: false }), { calm: true, onLost() {} });
      const { scene, animal } = globalThis as unknown as { scene: { children: Thing[]; background: unknown }; animal: Thing };
      const named = scene.children.filter((thing) => !thing.isLight);
      for (const [i, thing] of named.entries()) thing.visible = show.split(' ').includes(thing === animal ? 'animal' : things.length > 1 ? things[i] ?? '' : '');
      // What you can see through is photographed on black and then on white. The difference says how solid it is.
      const on = (colour: string) => { if (cut) scene.background = scene.children.find((thing) => thing.isLight)!.color!.clone().set(colour); picture.pose(view, 0); };
      Object.assign(globalThis, { on });
      on('#000');
    }, { view: [turn, tilt, distance, -right * Math.cos(turn), below, right * Math.sin(turn)], show, things: [...THINGS[of]], cut });
    await page.waitForTimeout(1500);
    const shots = [(await page.screenshot()).toString('base64')];
    if (cut) {
      await page.evaluate(() => { (globalThis as unknown as { on(c: string): void }).on('#fff'); });
      await page.waitForTimeout(600);
      shots.push((await page.screenshot()).toString('base64'));
    }
    const webp = await page.evaluate(async ({ shots, quality, cut, trim, soft, fades }) => {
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
        // Nothing empty round an animal by itself.
        if (trim) [left, top, right, bottom] = [right, bottom, 0, 0];
        if (trim) for (let i = 3; i < data.length; i += 4) if (data[i]! > 8) { const x = ((i - 3) / 4) % img.width; const y = Math.floor((i - 3) / 4 / img.width); left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1); }
        [canvas.width, canvas.height] = [right - left, bottom - top];
        if (soft) g.filter = `blur(${soft}px)`;
        g.drawImage(whole, -left, -top);
      }
      // What is close by moves up past the end of its scene, so it has no lower edge.
      if (fades) { g.filter = 'none'; const fade = g.createLinearGradient(0, canvas.height * 0.66, 0, canvas.height); fade.addColorStop(0, '#000'); fade.addColorStop(1, 'rgb(0 0 0 / 0)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = fade; g.fillRect(0, 0, canvas.width, canvas.height); }
      return { data: canvas.toDataURL('image/webp', quality).split(',')[1]!, size: `${canvas.width} by ${canvas.height}`, edges: cut ? [left, top, img.width - right, img.height - bottom] : [] };
    }, { shots, quality, cut, trim: show === 'animal', soft, fades: name.endsWith('-near') });
    writeFileSync(`${TO}/${name}.webp`, Buffer.from(webp.data, 'base64'));
    console.log(name, webp.size, `${Math.round(webp.data.length * 0.75 / 1024)} KB`, webp.edges.join(' '));
    await page.close();
  }));
  await server.close();
}));
/** The sea round the whale: light from above, hills on its floor, and krill close by. The whale's own site has no place to photograph. */
for (const [name, width, height, quality] of [['whale-far-wide', 1920, 1632, 0.7], ['whale-far-tall', 780, 1140, 0.66], ['whale-near', 1440, 320, 0.55], ['wombat-near', 1440, 320, 0.5]] as const) {
  if (!name.startsWith(only)) continue;
  const page = await browser.newPage();
  await page.addInitScript('globalThis.__name = (f) => f');
  await page.goto('about:blank');
  const data = await page.evaluate(({ width, height, quality, near }) => {
    let seed = 11;
    const any = (from: number, to: number) => { seed = (seed * 16807) % 2147483647; return from + (seed / 2147483647) * (to - from); };
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [width, height];
    const g = canvas.getContext('2d')!;
    const done = () => {
      if (near) { const fade = g.createLinearGradient(0, height * 0.66, 0, height); fade.addColorStop(0, '#000'); fade.addColorStop(1, 'rgb(0 0 0 / 0)'); g.filter = 'none'; g.globalCompositeOperation = 'destination-in'; g.fillStyle = fade; g.fillRect(0, 0, width, height); }
      return canvas.toDataURL('image/webp', quality).split(',')[1]!;
    };
    if (near === 'grass') {
      // Tufts of dry grass, more at the sides than in the middle.
      for (let k = 0; k < 46; k++) {
        const side = any(0, 1) ** 1.5 * 0.5;
        const [x, tall] = [width * (k % 2 ? side : 1 - side), height * any(0.35, 0.95)];
        g.filter = `blur(${(tall / 170).toFixed(1)}px)`;
        for (let b = 0; b < 15; b++) {
          const [lean, high, thick] = [any(-0.5, 0.42), tall * any(0.55, 1), any(2.4, 5)];
          const [dx, dy] = [lean * high, height - high];
          g.fillStyle = ['#c9a45c', '#b08a4a', '#d6b673', '#8a6a35', '#6e4a2c'][Math.floor(any(0, 4.99))]!;
          g.beginPath(); g.moveTo(x + b * 2 - thick, height + 6); g.quadraticCurveTo(x + dx * 0.25, height - high * 0.6, x + dx, dy); g.quadraticCurveTo(x + dx * 0.25 + thick, height - high * 0.6, x + b * 2 + thick, height + 6); g.fill();
        }
      }
      return done();
    }
    if (near) {
      // Krill: bent, pink and see-through, with a dark eye. The closest are the least sharp.
      const all = Array.from({ length: 74 }, () => ({ x: any(0, width), y: height * (0.18 + 0.8 * any(0, 1) ** 0.6), size: any(6, 19) })).sort((a, b) => a.size - b.size);
      for (const { x, y, size } of all) {
        g.save();
        g.translate(x, y);
        g.rotate(any(-0.5, 0.4));
        g.filter = `blur(${(0.4 + size / 14).toFixed(1)}px)`;
        g.globalAlpha = any(0.55, 0.9);
        g.lineCap = 'round';
        g.strokeStyle = '#f0a48c';
        g.lineWidth = size * 0.3;
        g.beginPath(); g.moveTo(-size, size * 0.3); g.quadraticCurveTo(-size * 0.1, -size * 0.45, size, 0); g.stroke();
        g.lineWidth = size * 0.07;
        for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(k * size * 0.22, 0); g.lineTo(k * size * 0.22 - size * 0.16, size * 0.5); g.stroke(); }
        g.fillStyle = '#1a1414'; g.beginPath(); g.arc(size * 0.86, -size * 0.04, size * 0.1, 0, 7); g.fill();
        g.restore();
      }
      return done();
    }
    const water = g.createLinearGradient(0, 0, 0, height);
    for (const [at, colour] of [[0, '#5fb3b8'], [0.16, '#2f8d9a'], [0.42, '#186476'], [0.72, '#0d4455'], [1, '#072a36']] as const) water.addColorStop(at, colour);
    g.fillStyle = water;
    g.fillRect(0, 0, width, height);
    // Light falls in from the top right, as in the pond.
    g.globalCompositeOperation = 'screen';
    for (const [x, wide, strong] of [[0.36, 0.05, 0.1], [0.5, 0.1, 0.17], [0.66, 0.05, 0.12], [0.8, 0.12, 0.15], [0.97, 0.06, 0.1]] as const) {
      const ray = g.createLinearGradient(0, 0, 0, height * 0.86);
      ray.addColorStop(0, `rgb(200 245 240 / ${strong * 1.7})`); ray.addColorStop(1, 'rgb(200 245 240 / 0)');
      g.fillStyle = ray;
      g.filter = `blur(${width / 70}px)`;
      g.beginPath(); g.moveTo(width * x, -40); g.lineTo(width * (x + wide), -40); g.lineTo(width * (x + wide * 2.2 - 0.12), height * 0.86); g.lineTo(width * (x - 0.16), height * 0.86); g.fill();
    }
    g.filter = 'none';
    g.globalCompositeOperation = 'source-over';
    // Three rows of hills. The farther away, the more they fade into the water.
    for (const [at, high, colour, k] of [[0.66, 0.07, '#155868', 1.1], [0.75, 0.07, '#0f4757', 1.9], [0.86, 0.06, '#093442', 2.7]] as const) {
      const row = g.createLinearGradient(0, height * (at - high), 0, height * (at + 0.16));
      row.addColorStop(0, colour); row.addColorStop(1, '#062531');
      g.fillStyle = row;
      g.beginPath(); g.moveTo(0, height);
      for (let x = 0; x <= width; x += 6) { const u = (x / Math.max(width, 1100)) * 6.283 * k; g.lineTo(x, height * (at - high * (0.5 * Math.sin(u + k) + 0.3 * Math.sin(u * 2.3 + k * 2) + 0.12 * Math.sin(u * 5.1 + k)))); }
      g.lineTo(width, height); g.fill();
    }
    // A little grain, so that the smooth water shows no bands.
    const all = g.getImageData(0, 0, width, height);
    for (let i = 0; i < all.data.length; i += 4) { const by = any(-2.2, 2.2); for (let c = 0; c < 3; c++) all.data[i + c]! += by; }
    g.putImageData(all, 0, 0);
    return canvas.toDataURL('image/webp', quality).split(',')[1]!;
  }, { width, height, quality, near: name === 'whale-near' ? 'krill' : name === 'wombat-near' ? 'grass' : null });
  writeFileSync(`${TO}/${name}.webp`, Buffer.from(data, 'base64'));
  console.log(name, `${width} by ${height}`, `${Math.round(data.length * 0.75 / 1024)} KB`);
  await page.close();
}
if ('games'.startsWith(only)) {
  mkdirSync(`${TO}/games`, { recursive: true });
  const page = await browser.newPage();
  await page.addInitScript('globalThis.__name = (f) => f');
  await page.goto('about:blank');
  const cards = Object.entries(GAMES).map(([name, from]) => {
    const [of, file] = from.split(' ') as [string, string];
    const kind = file.endsWith('svg') ? 'svg+xml' : file.endsWith('jpg') ? 'jpeg' : 'webp';
    return [name, `data:image/${kind};base64,${readFileSync(`.sisters/${of}/site/src/front/cards/${file}`).toString('base64')}`] as const;
  });
  const whale = `data:image/webp;base64,${readFileSync(`${TO}/whale.webp`).toString('base64')}`;
  const made = await page.evaluate(({ cards, whale }) => Promise.all(cards.map(async ([name, from]) => {
    const load = async (src: string) => { const img = new Image(); img.src = src; await img.decode(); return img; };
    const img = await load(from);
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [480, 300];
    const by = Math.max(480 / img.width, 300 / img.height);
    const g = canvas.getContext('2d')!;
    if (name === 'race') {
      // The map of the race is nearly black. Here its path lies on brighter water, and the whale swims at the end of it.
      const water = g.createLinearGradient(0, 0, 0, 300);
      water.addColorStop(0, '#2f8d9a'); water.addColorStop(1, '#0f4d5f');
      g.fillStyle = water; g.fillRect(0, 0, 480, 300);
      g.globalCompositeOperation = 'lighten';
      g.drawImage(img, 0, 90, 560, 350, 0, 0, 480, 300);
      g.globalCompositeOperation = 'source-over';
      const animal = await load(whale);
      g.translate(376, 214); g.rotate(0.42); g.drawImage(animal, -104, -104 * animal.height / animal.width * 0.72, 208, 208 * animal.height / animal.width);
    } else g.drawImage(img, (480 - img.width * by) / 2, (300 - img.height * by) / 2, img.width * by, img.height * by);
    return [name, canvas.toDataURL('image/webp', 0.68).split(',')[1]!] as const;
  })), { cards, whale });
  for (const [name, data] of made) writeFileSync(`${TO}/games/${name}.webp`, Buffer.from(data, 'base64'));
  console.log(made.length, 'games', `${Math.round(made.reduce((sum, [, data]) => sum + data.length * 0.75, 0) / 1024)} KB together`);
}
if ('doors'.startsWith(only)) {
  // Drawn by the first screen's own code, so that nothing jumps when an animal starts to turn.
  mkdirSync(`${TO}/doors`, { recursive: true });
  const server = await createServer({
    configFile: false, root: resolve('site'), cacheDir: resolve('.sisters/cache-doors'), appType: 'custom', logLevel: 'error',
    server: { port: 4195, strictPort: true, fs: { allow: [resolve('.')] } }, optimizeDeps: { include: ['three', 'three/addons/utils/BufferGeometryUtils.js'], entries: [] },
  });
  await server.listen();
  const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
  page.on('pageerror', (e) => console.log('doors', e.message));
  await page.addInitScript('globalThis.__name = (f) => f');
  await page.route('**/empty', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto('http://localhost:4195/empty');
  const made = await page.evaluate(async () => {
    const { KINDS } = await import(/* @vite-ignore */ `${location.origin}/src/turn/animals.ts`);
    const { makeStage } = await import(/* @vite-ignore */ `${location.origin}/src/turn/stage.ts`);
    const all: [string, string][] = [];
    for (const id of Object.keys(KINDS)) {
      const canvas = document.createElement('canvas');
      const stage = makeStage(canvas, canvas.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true }));
      const actor = await stage.add(id);
      stage.size(800, 500, 1);
      actor.box = { left: 0, top: 0, width: 800, height: 500 };
      stage.draw();
      all.push([id, canvas.toDataURL('image/webp', 0.72).split(',')[1]!]);
      stage.end();
    }
    return all;
  });
  for (const [name, data] of made) { writeFileSync(`${TO}/doors/${name}.webp`, Buffer.from(data, 'base64')); console.log(`doors/${name}`, `${Math.round(data.length * 0.75 / 1024)} KB`); }
  await server.close();
}
await browser.close();
