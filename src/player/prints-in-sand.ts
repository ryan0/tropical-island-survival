import {
  BufferAttribute,
  BufferGeometry,
  Mesh,
  type MeshLambertMaterial,
  type IUniform,
  type Scene,
  type Texture,
} from 'three';
import { beachRises } from 'virtual:wave-timing';
import type { Random } from '../core/random';
import { glslFloat, glslVec2 } from '../shaders/defines';
import { seaConfig } from '../sea/sea-config';
import { createGroundLightMaterial } from '../world/ground-light-material';
import type { CutFromGround, Level } from '../world/touch-shades/cut-from-ground';
import { worldConfig } from '../world/world-config';
import { createFootprintPicture } from './footprint-picture';
import { footprintsConfig as config } from './footprints-config';
import printShader from './footprints.glsl';

export interface PrintsInSandDependencies {
  scene: Scene;
  /** A stream of the prints' own: how the sand crumbles, and how each foot falls. */
  random: Random;
  /** Cuts a print's card out of the ground's own triangles, so that it lies in them. */
  cutFromGround: CutFromGround;
  /** The noise the ground's patterns are made of (world/ground-noise.ts). */
  groundNoise: Texture;
  /** The defines by which a shader reads the swash's picture (sea/swash-picture.ts). */
  swashDefines: Readonly<Record<string, string>>;
  uniforms: Record<string, IUniform>;
}

/** One print: the middle of it on the ground, the way its toes point, and its size as a share of the usual. */
export interface Print {
  x: number;
  height: number;
  z: number;
  headingX: number;
  headingZ: number;
  size: number;
  /** Which picture of dry sand it has; 1 for a right foot and -1 for a left; how many were left before it. */
  picture: number;
  side: number;
  number: number;
}

export interface PrintsInSand {
  /** Prints left so far, with the share of the next stride that is done: the oldest fade by it. */
  stepsTaken: { value: number };
  /** Lays a print; the newest takes the place of the oldest. */
  lay(print: Print): void;
  /** The swash is over the print in this place, from a time on: the shader has it go. */
  wash(place: number, time: number): void;
}

const { covers, picture } = config;
/** A card over a ridge of the ground is several triangles: there is room for so many. */
const TRIANGLES = 7;
const CORNERS = TRIANGLES * 3;
const NOT_YET = 1e6;

const VARYINGS = `
varying vec2 vOnCard;
varying vec2 vHeading;
varying vec4 vPrint;
varying vec3 vPrintPlace;
varying vec3 vPrintMiddle;
`;
const VERTEX_DECLARATIONS = `attribute vec4 aOnCard;
attribute vec4 aPrint;
attribute vec3 aMiddle;
${VARYINGS}`;
const VERTEX_SHADER = `  vOnCard = aOnCard.xy;
  vHeading = aOnCard.zw;
  vPrint = aPrint;
  vPrintPlace = position;
  vPrintMiddle = aMiddle;`;

function createPrintsMaterial(
  { random, groundNoise, swashDefines, uniforms }: PrintsInSandDependencies,
  stepsTaken: IUniform<number>,
): MeshLambertMaterial {
  return createGroundLightMaterial({
    uniforms: {
      uPrints: { value: createFootprintPicture(random) },
      uGroundNoise: { value: groundNoise },
      uShoreNow: uniforms.uShoreNow,
      uSunDirection: uniforms.uSunDirection,
      uMoonDirection: uniforms.uMoonDirection,
      uTime: uniforms.uTime,
      uStepsTaken: stepsTaken,
    },
    defines: {
      ...swashDefines,
      GROUND_NOISE_PERIOD: glslFloat(worldConfig.groundNoise.period),
      BEACH_RISES: glslFloat(beachRises()),
      SHORE_ROUND_FROM: glslFloat(seaConfig.shoreRoundPicture.radiusKeptFrom),
      PRINTS_ABREAST: glslFloat(picture.dry + 1),
      PICTURE_IN_WET_SAND: glslFloat(picture.dry),
      PRINTS_KEPT: glslFloat(config.count),
      PRINTS_FADE_OVER: glslFloat(config.fadesOver),
      WASHED_AWAY_IN: glslFloat(config.washedAwayIn),
      CARD_COVERS: glslVec2(covers.across, covers.along),
      STEEPEST: glslFloat(config.steepest),
      DEEPEST: glslFloat(config.deepest),
    },
    vertexDeclarations: VERTEX_DECLARATIONS,
    vertexShader: VERTEX_SHADER,
    fragmentShader: printShader,
  });
}

export function createPrintsInSand(dependencies: PrintsInSandDependencies): PrintsInSand {
  const { scene, cutFromGround } = dependencies;
  // Every print has a stretch of one mesh, and the newest takes the place of the oldest.
  const corners = config.count * CORNERS;
  const places = new BufferAttribute(new Float32Array(corners * 3), 3);
  /** Across the foot and along it, 0 to 1, and the way its toes point (x, z). */
  const onCard = new BufferAttribute(new Float32Array(corners * 4), 4);
  /** Which picture of dry sand; right foot or left; its number; when the swash reached it. */
  const prints = new BufferAttribute(new Float32Array(corners * 4), 4);
  const middles = new BufferAttribute(new Float32Array(corners * 3), 3);
  const cards = new BufferGeometry();
  cards.setAttribute('position', places);
  cards.setAttribute('aOnCard', onCard);
  cards.setAttribute('aPrint', prints);
  cards.setAttribute('aMiddle', middles);
  cards.setDrawRange(0, 0);

  const stepsTaken = { value: 0 };
  const mesh = new Mesh(cards, createPrintsMaterial(dependencies, stepsTaken));
  mesh.name = 'footprints';
  mesh.receiveShadow = true;
  // They lie wherever the player has walked.
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 1;
  scene.add(mesh);

  function sendOn(attribute: BufferAttribute, firstCorner: number): void {
    // (Two prints touched in one frame, of which only the later would be sent: then all are.)
    const isWaiting = attribute.updateRange.count !== -1;
    attribute.updateRange.offset = isWaiting ? 0 : firstCorner * attribute.itemSize;
    attribute.updateRange.count = isWaiting ? attribute.array.length : CORNERS * attribute.itemSize;
    attribute.needsUpdate = true;
  }

  /** Lays the print's card on the ground, cut out of its triangles. */
  function layCard({ x, height, z, headingX, headingZ, size }: Print, firstCorner: number): void {
    const long: Level = [headingX * covers.along * size, headingZ * covers.along * size];
    const wide: Level = [-headingZ * covers.across * size, headingX * covers.across * size];
    const corner: Level = [x - (long[0] + wide[0]) / 2, z - (long[1] + wide[1]) / 2];
    const end = firstCorner + CORNERS;
    let next = firstCorner;
    for (const piece of cutFromGround(corner, long, wide)) {
      for (let i = 2; i < piece.length && next < end; i++) {
        for (const [along, aside, ground] of [piece[0], piece[i - 1], piece[i]]) {
          places.setXYZ(
            next,
            corner[0] + long[0] * along + wide[0] * aside,
            ground + config.aboveGround,
            corner[1] + long[1] * along + wide[1] * aside,
          );
          onCard.setXYZW(next, aside, along, headingX, headingZ);
          next++;
        }
      }
    }
    // (what is left of its stretch is triangles of no size)
    for (; next < end; next++) places.setXYZ(next, x, height, z);
  }

  return {
    stepsTaken,
    lay(print) {
      const { x, height, z, side, number } = print;
      const firstCorner = (number % config.count) * CORNERS;
      layCard(print, firstCorner);
      for (let i = firstCorner; i < firstCorner + CORNERS; i++) {
        prints.setXYZW(i, print.picture, side, number, NOT_YET);
        middles.setXYZ(i, x, height, z);
      }
      for (const attribute of [places, onCard, prints, middles]) sendOn(attribute, firstCorner);
      cards.setDrawRange(0, Math.min(number + 1, config.count) * CORNERS);
      mesh.visible = true;
    },
    wash(place, time) {
      const firstCorner = place * CORNERS;
      for (let i = firstCorner; i < firstCorner + CORNERS; i++) prints.setW(i, time);
      sendOn(prints, firstCorner);
    },
  };
}
