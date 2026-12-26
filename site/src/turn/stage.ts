import { ACESFilmicToneMapping, DirectionalLight, Group, HemisphereLight, type Material, Mesh, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { KINDS, type Animal3D } from './animals.ts';

/** Where an animal is on the canvas, in points of the page. */
export interface Box { left: number; top: number; width: number; height: number }
/** The shape of a picture of an animal: width over height. The whole animal fits in it, whichever way it is turned. */
export const SHAPE = 1.6;
/** As in the sites of the animals. */
const FOV = 30;

/** In their own sites the animals stand in a picture that fills the canvas, and their fur leaves out some of the points of each dot. Here the page shows through the canvas, and it would show through the fur as well.
 * So each layer of fur is laid over the one below it, from the skin outwards. The models make them in that order. */
function layFur(group: Group): void {
  let order = 0;
  group.traverse((thing) => {
    const material = thing instanceof Mesh && (thing.material as Material);
    if (!material || !(material.alphaToCoverage || material.transparent)) return;
    material.alphaToCoverage = false;
    material.transparent = true;
    material.depthWrite = false;
    thing.renderOrder = ++order;
  });
}

export interface Actor { animal: Animal3D; /** How far it is turned from how its picture shows it. */ turn: number; box: Box }
export interface Stage {
  /** Makes an animal and gets it ready, without drawing it. */
  add(id: string): Promise<Actor>;
  size(width: number, height: number, sharp: number): void;
  draw(): void;
  end(): void;
}

export function makeStage(canvas: HTMLCanvasElement, context: WebGL2RenderingContext): Stage {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.setClearColor(0, 0);
  renderer.autoClear = false;
  let tall = 1;
  const actors: { actor: Actor; scene: Scene; camera: PerspectiveCamera; exposure: number; hub: Group; turn: number }[] = [];
  return {
    async add(id) {
      const { make, exposure, sky, lights, reach, middle: [x, y], turn, tilt } = KINDS[id]!;
      const scene = new Scene();
      scene.add(new HemisphereLight(...sky));
      for (const [colour, strength, ...at] of lights) { const light = new DirectionalLight(colour, strength); light.position.set(...at); scene.add(light); }
      const animal = make();
      layFur(animal.group);
      // It turns round its middle. The light stays where it is.
      const hub = new Group();
      // In a holder, because an animal may move itself up and down while it swims.
      const holder = new Group();
      holder.position.set(-x, -y, 0);
      holder.add(animal.group);
      hub.add(holder);
      scene.add(hub);
      const camera = new PerspectiveCamera(FOV, SHAPE, 0.1, 200);
      const far = reach / (Math.tan((FOV * Math.PI) / 360) * SHAPE) + reach * 0.4;
      camera.position.set(0, Math.sin(tilt) * far, Math.cos(tilt) * far);
      camera.lookAt(0, 0, 0);
      animal.pose(0, 0, 0);
      // Not every device can do this without making the page wait.
      if (renderer.extensions.has('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, camera); else renderer.compile(scene, camera);
      const actor: Actor = { animal, turn: 0, box: { left: 0, top: 0, width: 1, height: 1 } };
      actors.push({ actor, scene, camera, exposure, hub, turn });
      return actor;
    },
    size(width, height, sharp) { tall = height; renderer.setPixelRatio(sharp); renderer.setSize(width, height, false); },
    draw() {
      renderer.setScissorTest(false);
      renderer.clear();
      renderer.setScissorTest(true);
      for (const { actor: { box, turn }, scene, camera, exposure, hub, turn: first } of actors) {
        const shape = box.width / box.height;
        if (camera.aspect !== shape) {
          camera.aspect = shape;
          // The whole of the picture's shape stays in sight in a box of another shape.
          camera.zoom = Math.min(1, shape / SHAPE);
          camera.updateProjectionMatrix();
        }
        hub.rotation.y = turn - first;
        const at = [box.left, tall - box.top - box.height, box.width, box.height] as const;
        renderer.setViewport(...at);
        renderer.setScissor(...at);
        // The places of two animals may overlap a little.
        renderer.clearDepth();
        renderer.toneMappingExposure = exposure;
        renderer.render(scene, camera);
      }
    },
    end() { renderer.dispose(); },
  };
}
