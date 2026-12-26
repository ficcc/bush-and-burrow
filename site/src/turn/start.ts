/** The animals of the first screen turn slowly, and can be turned by hand. The page is whole without this: every animal has a still picture, and that stays
 * on devices without a graphics card, and for people who asked for less motion or for less data. The 3D is only asked for once the rest of the page is there. */

/** Names that browsers give to 3D worked out by the processor, without a graphics card. */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;
function hasGraphics(): boolean {
  const trial = document.createElement('canvas').getContext('webgl2');
  if (!trial) return false;
  const info = trial.getExtension('WEBGL_debug_renderer_info');
  const name = String(trial.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : trial.RENDERER));
  trial.getExtension('WEBGL_lose_context')?.loseContext();
  return !SOFTWARE.test(name);
}

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };

function start(): void {
  const table = document.querySelector<HTMLElement>('.turntable')!;
  const seen = new IntersectionObserver(async (all) => {
    if (!all.some((one) => one.isIntersecting)) return;
    seen.disconnect();
    if (calm.matches || connection?.saveData || !hasGraphics()) return;
    // Without a connection the pictures simply stay.
    const turning = await import('./turntable.ts').then(({ mountTurntable }) => mountTurntable(table), () => null);
    calm.addEventListener('change', () => { if (calm.matches) turning?.stop(); });
  });
  seen.observe(table);
}
if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
