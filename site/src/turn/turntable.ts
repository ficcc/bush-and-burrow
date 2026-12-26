import { KINDS } from './animals.ts';
import { makeStage, type Actor } from './stage.ts';

/** How fast the animals turn by themselves: once round in so many seconds. Not all the same, or they would all turn their backs at once. */
const ROUNDS = [27, 34, 23];
/** What an arrow key gives, and the most that a hand can give. */
const PUSH = 2.6;
const FASTEST = 7;
/** A finger wobbles up to this far from where it landed in a tap. */
const TAP_PX = 8;
/** What the device is asked to draw: layers of fur, and dots for each point of the screen. Pictures that take longer than SLOW_MS, about 25 a second, are made easier to draw. Where they take longer than HOPELESS_MS that would not be enough, and the still pictures come back at once. */
const STEPS = [{ layers: 8, sharp: 2 }, { layers: 4, sharp: 1.5 }, { layers: 4, sharp: 1 }] as const;
const SLOW_MS = 40;
const HOPELESS_MS = 120;

interface Turner { door: HTMLElement; picture: HTMLElement; actor: Actor; speed: number; clock: number; awake: number; touched: boolean; held: boolean; slowly: number }

/** Puts the 3D animals over their pictures. `stop` brings the pictures back. */
export function mountTurntable(table: HTMLElement): { stop(): void } {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) return { stop() {} };
  table.append(canvas);
  const stage = makeStage(canvas, context);
  const turners: Turner[] = [];
  const off = new AbortController();
  const { signal } = off;

  let running = true;
  let inSight = true;
  let resized = true;
  let step = 0;
  let asked = 0;
  let last = 0;
  /** It rested, so the time since the last picture says nothing. */
  let rested = true;
  /** How long the last pictures took, once all animals are there. */
  let took: number[] = [];
  let complete = false;

  function fit(): void {
    resized = false;
    const { left, top, width, height } = canvas.getBoundingClientRect();
    stage.size(width, height, Math.min(devicePixelRatio || 1, STEPS[step]!.sharp));
    for (const { picture, actor } of turners) { const b = picture.getBoundingClientRect(); actor.box = { left: b.left - left, top: b.top - top, width: b.width, height: b.height }; }
  }
  function draw(now: number): void {
    asked = 0;
    const gap = rested ? 16 : Math.max(0, now - last);
    last = now;
    rested = false;
    const dt = Math.min(gap, 250) / 1000;
    // A canvas is wiped when its size changes, so that is only done right before drawing on it.
    if (resized) fit();
    let moving = running;
    for (const one of turners) {
      const towards = (from: number, to: number, speed: number) => { const next = from + (to - from) * (1 - Math.exp(-dt * speed)); return Math.abs(next - to) < 0.002 ? to : next; };
      one.awake = towards(one.awake, one.touched || one.held ? 1 : 0, 4);
      if (!one.held) { one.speed = towards(one.speed, running ? one.slowly : 0, 1.6); one.actor.turn += one.speed * dt; }
      const lives = running ? dt : dt * one.awake;
      one.clock += lives;
      one.actor.animal.pose(one.clock, lives, one.awake);
      moving ||= one.held || one.speed !== 0 || one.awake > 0;
    }
    stage.draw();
    if (complete && !keepsUp(gap)) { stop(); return; }
    if (moving) ask(); else rested = true;
  }
  /** Looks at 45 pictures, or at two seconds, whichever is over first. One long wait among them does not count. */
  function keepsUp(gap: number): boolean {
    took.push(gap);
    if (took.length < 45 && (took.length < 8 || took.reduce((sum, one) => sum + one, 0) < 2000)) return true;
    const usual = took.sort((a, b) => a - b)[took.length >> 1]!;
    took = [];
    if (usual <= SLOW_MS) return true;
    if (usual > HOPELESS_MS || step === STEPS.length - 1) return false;
    step++;
    for (const { actor } of turners) actor.animal.setLayers?.(STEPS[step]!.layers);
    resized = true;
    return true;
  }
  function ask(): void { if (!asked && inSight && !signal.aborted) asked = requestAnimationFrame(draw); }
  function stop(): void {
    if (signal.aborted) return;
    off.abort();
    cancelAnimationFrame(asked);
    sight.disconnect();
    size.disconnect();
    for (const { door } of turners) door.classList.remove('turns', 'held');
    help.remove();
    canvas.remove();
    stage.end();
  }

  // Nothing is drawn while nobody can see it.
  const sight = new IntersectionObserver((all) => { inSight = all[all.length - 1]!.isIntersecting; if (!inSight) rested = true; ask(); });
  sight.observe(table);
  const size = new ResizeObserver(() => { resized = true; ask(); });
  size.observe(table);
  canvas.addEventListener('webglcontextlost', stop, { signal });

  /* What starts by itself can also be stopped. */
  const help = document.createElement('p');
  help.className = 'help small';
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Stop turning';
  help.append('Drag an animal to turn it.', button);
  button.addEventListener('click', () => { running = !running; button.textContent = running ? 'Stop turning' : 'Start turning'; ask(); });

  /** Drag an animal, or press the arrow keys on its name. A finger that moves up or down still scrolls the page, and a tap still opens the door. */
  function handle(one: Turner): void {
    const { door, actor } = one;
    const link = door.querySelector('a')!;
    let from: { x: number; y: number } | null = null;
    let [x, at, dragged] = [0, 0, false];
    const on = <K extends keyof HTMLElementEventMap>(to: HTMLElement | Window, name: K, then: (e: HTMLElementEventMap[K]) => void, capture = false) => { to.addEventListener(name, then as EventListener, { signal, capture }); };
    on(door, 'pointerdown', (e) => {
      dragged = false;
      if (!e.isPrimary || e.button !== 0) return;
      from = { x: e.clientX, y: e.clientY };
      [x, at] = [e.clientX, e.timeStamp];
    });
    on(window, 'pointermove', (e) => {
      if (!from || !e.isPrimary) return;
      if (!dragged && Math.hypot(e.clientX - from.x, e.clientY - from.y) <= TAP_PX) return;
      if (!dragged) { dragged = one.held = true; one.speed = 0; door.classList.add('held'); }
      // From one side of its place to the other is half a turn.
      const by = (Math.PI * (e.clientX - x)) / actor.box.width;
      actor.turn += by;
      const goes = by / Math.max(0.008, (e.timeStamp - at) / 1000);
      one.speed = Math.max(-FASTEST, Math.min(FASTEST, one.speed * 0.6 + goes * 0.4));
      [x, at] = [e.clientX, e.timeStamp];
      ask();
    });
    const release = (e: PointerEvent) => {
      if (!from) return;
      from = null;
      // It goes on turning as it was thrown, unless the hand had come to rest.
      if (e.timeStamp - at > 90) one.speed = 0;
      one.held = false;
      door.classList.remove('held');
      ask();
    };
    on(window, 'pointerup', release);
    on(window, 'pointercancel', release);
    // Letting go after a drag is not a tap. A click by keyboard has no detail.
    on(door, 'click', (e) => { if (e.detail > 0 && dragged) { e.preventDefault(); e.stopPropagation(); } dragged = false; }, true);
    on(door, 'dragstart', (e) => { e.preventDefault(); });
    const touch = (touched: boolean) => () => { one.touched = touched; ask(); };
    on(door, 'pointerenter', (e) => { if (e.pointerType === 'mouse') touch(true)(); });
    on(door, 'pointerleave', touch(false));
    on(link, 'focus', () => { if (link.matches(':focus-visible')) touch(true)(); });
    on(link, 'blur', touch(false));
    on(link, 'keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      one.speed = e.key === 'ArrowLeft' ? -PUSH : PUSH;
      ask();
    });
  }

  void (async () => {
    // One at a time, with a rest in between, so that the page never waits long for them.
    for (const door of table.querySelectorAll<HTMLElement>('.doors li')) {
      const id = door.querySelector('a')!.hash.slice(1);
      if (!Object.hasOwn(KINDS, id)) continue;
      await new Promise((rested) => { setTimeout(rested, 60); });
      if (signal.aborted) return;
      const actor = await stage.add(id);
      if (signal.aborted) return;
      const one: Turner = { door, picture: door.querySelector('img')!, actor, speed: 0, clock: 0, awake: 0, touched: false, held: false, slowly: (2 * Math.PI) / ROUNDS[turners.length % ROUNDS.length]! };
      turners.push(one);
      actor.animal.setLayers?.(STEPS[step]!.layers);
      handle(one);
      fit();
      stage.draw();
      door.classList.add('turns');
      if (turners.length === 1) table.append(help);
      rested = true;
      ask();
    }
    complete = true;
  })();
  return { stop };
}
