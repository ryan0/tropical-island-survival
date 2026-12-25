import type { DirectionalLight, Object3D, Scene, WebGLRenderer, WebGLRenderTarget } from 'three';
import type { RecordedUnder } from '../core/frame-recording';
import type { Sea } from '../sea/sea';
import type { Water } from '../sea/water';
import type { Clouds } from '../sky/clouds';
import { lightsConfig } from '../sky/lights-config';
import type { InstanceCells } from '../world/instance-cells';
import type { Terrain } from '../world/terrain';
import { defineOnTheSea, drawWaveMeshBare, waterStageSwitches } from './sea-made-plainer';

const asItIs = (): void => undefined;

/**
 * A condition for the frames to be recorded under: the things `find` gives take no shadow. They
 * are still drawn and still cast; their shaders are as they were, and skip the reading
 * (core/shadow-reading.ts, the fourth change).
 */
function takingNoShadow(name: string, find: () => readonly Object3D[]): RecordedUnder {
  let taking: Object3D[] = [];
  return {
    name,
    set(on) {
      if (on) taking = find().filter((thing) => thing.receiveShadow);
      for (const thing of taking) thing.receiveShadow = !on;
    },
  };
}

// (the shadows' picture at half its dots each way, for the measuring)
const FEWER_DOTS = 1024;

/**
 * Where the cost of shadows lies: conditions for the frames to be recorded under in turn, from
 * one spot (core/frame-recording.ts). On Ryan's phone shadows cost a chest-deep view of the
 * island 4 to 5 ms a frame, of which the number of readings is 1 to 1.7 (6 December 2026:
 * docs/ROADMAP_HISTORY.md, "The next performance pass"); these say where the rest goes. With nothing
 * taking a shadow no dot reads, but every shader is as it was: what is then still dearer than
 * `no shadows` is the work that is not the reading (every corner's place in the lamp's picture,
 * and one picture more for each shader). The first and the last are the island as it is: if they
 * differ, something else changed meanwhile.
 */
export function shadowCostsInTurn(
  renderer: WebGLRenderer,
  land: {
    scene: Scene;
    terrain: Pick<Terrain, 'tiles'>;
    instanceCells: Pick<InstanceCells, 'meshesOf'>;
    skyLamp: DirectionalLight;
  },
): RecordedUnder[] {
  const everything = (): Object3D[] => {
    const found: Object3D[] = [];
    land.scene.traverse((object) => found.push(object));
    return found;
  };
  return [
    { name: 'as it is', set: asItIs },
    takingNoShadow('nothing takes a shadow', everything),
    takingNoShadow('the ground takes none', () => land.terrain.tiles.children),
    takingNoShadow('the plants take none', () => land.instanceCells.meshesOf('plants')),
    {
      // (the same box of the world in a quarter of the dots: its shadows are blunter, and their
      // edges lifted half as far as they should be, which the measuring does not mind)
      name: `picture of ${FEWER_DOTS} dots`,
      set(on) {
        const { shadow } = land.skyLamp;
        shadow.mapSize.setScalar(on ? FEWER_DOTS : lightsConfig.shadows.mapSize);
        // (three.js makes the picture again, at the size asked, when it next draws the shadows;
        // its types say a lamp always has one)
        const made = shadow as unknown as { map: WebGLRenderTarget | null };
        made.map?.dispose();
        made.map = null;
        renderer.shadowMap.needsUpdate = true;
      },
    },
    {
      name: 'no shadows',
      set(on) {
        land.skyLamp.castShadow = !on;
      },
    },
    { name: 'as it is, again', set: asItIs },
  ];
}

/**
 * What each step of the sea's colouring costs: the frames as they are, and with the colouring
 * ended after each stage in turn (`waterStageSwitches`), from one spot. To be recorded with
 * `more dots`: the screen shows no more than its own 60 frames a second, and hides what is
 * quicker. (Not after the white horses: in most winds there are none.)
 */
export function waterStagesInTurn(water: Water): RecordedUnder[] {
  return [
    { name: 'as it is', set: asItIs },
    {
      name: 'bare wave mesh',
      set: (on) => {
        drawWaveMeshBare(water, on);
      },
    },
    ...waterStageSwitches(water)
      .filter(({ label }) => label !== 'the white horses')
      .map((stage) => ({
        name: `after ${stage.label}`,
        set(on: boolean) {
          stage.set(on);
        },
      })),
    { name: 'as it is, again', set: asItIs },
  ];
}

/**
 * What each part of what the sea draws costs: the frames as they are, and with one part left out
 * in turn, from one spot, with `more dots`.
 */
export function waterPartsInTurn(
  { water, breaker, foamPicture }: Pick<Sea, 'water' | 'breaker' | 'foamPicture'>,
  clouds: Pick<Clouds, 'standStill'>,
): RecordedUnder[] {
  const without = (name: string, define: string): RecordedUnder => ({
    name,
    set: (on) => {
      defineOnTheSea(water, define, on);
    },
  });
  return [
    { name: 'as it is', set: asItIs },
    without('no floor seen', 'WATER_WITHOUT_FLOOR'),
    without('no foam on the sea', 'WATER_WITHOUT_FOAM'),
    {
      name: 'foam stands still',
      set: (on) => foamPicture?.standStill(on),
    },
    {
      name: "no breaker's mesh",
      set: (on) => {
        breaker.show(!on);
      },
    },
    {
      name: 'no cloud over surf',
      set: (on) => {
        breaker.showCloud(!on);
      },
    },
    { name: 'clouds stand still', set: clouds.standStill },
    { name: 'as it is, again', set: asItIs },
  ];
}
