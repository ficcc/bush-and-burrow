import type { Group } from 'three';
import { makeModel as makePlatypus } from '../../../models/platypus/site/src/front/model.ts';
import { makeWater } from '../../../models/platypus/site/src/front/water.ts';
import { makeModel as makeWhale } from '../../../models/whale/site/src/front/model.ts';
import { makePlain } from '../../../models/wombat/site/src/front/light.ts';
import { makeModel as makeWombat } from '../../../models/wombat/site/src/front/model.ts';

/** An animal that can move. `awake` is 0 when it rests and 1 when somebody touches it. */
export interface Animal3D { group: Group; pose(time: number, dt: number, awake: number): void; /** Fewer layers of fur are quicker to draw. */ setLayers?(layers: 8 | 4): void }

type Light = [colour: string, strength: number, x: number, y: number, z: number];
/** An animal, and how it is lit in its own site. The first screen shows it as it looks there. */
export interface Kind {
  make(): Animal3D;
  exposure: number;
  sky: [above: string, below: string, strength: number];
  lights: Light[];
  /** Half of how much room it needs while it turns, and where its middle is. */
  reach: number;
  middle: [x: number, y: number];
  /** How far it is turned at first, and how far from above it is seen. */
  turn: number;
  tilt: number;
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** The animals that have a 3D model here. One that is not in this list keeps its picture. */
export const KINDS: Record<string, Kind> = {
  wombat: {
    make() {
      const plain = makePlain(128);
      const { group, pose, setLayers } = makeWombat(0.6, plain, true, false);
      return { group, setLayers, pose: (time, dt, awake) => { pose(time, dt, { walk: awake, run: 0, dig: 0, sniff: 0, listen: 0 }); } };
    },
    exposure: 1.2, sky: ['#d9cdf5', '#8a4a30', 1.9], lights: [['#ffd3a8', 2.1, 4, 7, 7], ['#ff9a5c', 2.6, 4, 3.2, -9], ['#fff0e2', 0.7, 0, 0, 9]],
    reach: 5.4, middle: [0, -0.45], turn: 0.72, tilt: 0.1,
  },
  platypus: {
    make() {
      const { group, pose, setLayers } = makePlatypus(0.6, makeWater(128), true, false);
      return { group, setLayers, pose: (time, dt, awake) => { pose(time, dt, { shut: 0, stroke: mix(0.6, 1.6, awake), swish: mix(0.2, 0.34, awake) }); } };
    },
    exposure: 1.25, sky: ['#fbeec4', '#24483d', 2.1], lights: [['#ffe7b0', 3, 3, 9, 5], ['#ffdc92', 1.6, -6, 3, -7], ['#eaf6e4', 0.6, 0, 0, 9]],
    reach: 5.3, middle: [-0.1, -0.8], turn: 0.42, tilt: 0.1,
  },
  whale: {
    make() {
      const { group, pose } = makeWhale(0.6);
      return { group, pose: (time, _dt, awake) => { pose(time, { open: 0, arch: 0, wave: awake, swim: mix(0.5, 0.8, awake) }); } };
    },
    exposure: 1.12, sky: ['#c9f0f5', '#1d5564', 2.3], lights: [['#ffffff', 2.5, 3, 9, 5], ['#7fe0ec', 1.3, -6, 1, -6], ['#dff6fa', 0.75, 0, 0, 9]],
    reach: 5.9, middle: [-0.6, -1], turn: 0.4, tilt: 0.06,
  },
};
