import {
  BufferAttribute,
  BufferGeometry,
  Mesh,
  type IUniform,
  type Scene,
  type Texture,
} from 'three';
import { beachRises } from 'virtual:wave-timing';
import { clamp, lengthOfSides, mix } from '../core/maths';
import { within, type Random } from '../core/random';
import { glslFloat, glslVec2 } from '../shaders/defines';
import { seaConfig } from '../sea/sea-config';
import type { WaveModel } from '../sea/wave-model';
import { createGroundLightMaterial } from '../world/ground-light-material';
import type { GroundHeight } from '../world/landmarks';
import type { CutFromGround, Level } from '../world/touch-shades/cut-from-ground';
import { worldConfig } from '../world/world-config';
import { createFootprintPicture } from './footprint-picture';
import { footprintsConfig as config } from './footprints-config';
import printShader from './footprints.glsl';
import type { Player } from './player';

export interface FootprintsDependencies {
  scene: Scene;
  /** A stream of their own: how each foot falls, and how the sand crumbles. */
  random: Random;
  groundHeight: GroundHeight;
  /** Cuts a print's card out of the ground's own triangles, so that it lies in them. */
  cutFromGround: CutFromGround;
  waves: WaveModel;
  /** The noise the ground's patterns are made of (world/ground-noise.ts). */
  groundNoise: Texture;
  /** The defines by which a shader reads the swash's picture (sea/swash-picture.ts). */
  swashDefines: Readonly<Record<string, string>>;
  uniforms: Record<string, IUniform> & { uTime: { value: number }; uWind: { value: number } };
  player: Pick<Player, 'position' | 'groundHeight' | 'isIntroRunning' | 'isFlying'>;
}

export interface Footprints {
  update(): void;
}

const { covers, picture } = config;
const [lowestSand, highestSand] = config.sandyGround;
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

/** The prints of the player's bare feet in the sand, a stride apart, left and right; the swash takes them. */
export function createFootprints(dependencies: FootprintsDependencies): Footprints {
  const { scene, random, groundHeight, cutFromGround, waves, player, uniforms } = dependencies;
  const { position } = player;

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
  const material = createGroundLightMaterial({
    uniforms: {
      uPrints: { value: createFootprintPicture(random) },
      uGroundNoise: { value: dependencies.groundNoise },
      uShoreNow: uniforms.uShoreNow,
      uSunDirection: uniforms.uSunDirection,
      uMoonDirection: uniforms.uMoonDirection,
      uTime: uniforms.uTime,
      uStepsTaken: stepsTaken,
    },
    defines: {
      ...dependencies.swashDefines,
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
  const mesh = new Mesh(cards, material);
  mesh.name = 'footprints';
  mesh.receiveShadow = true;
  // They lie wherever the player has walked.
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 1;
  scene.add(mesh);

  // For each print: where it lies, how high, and whether the water has been over it.
  const placesXZ = new Float32Array(config.count * 2);
  const heights = new Float32Array(config.count);
  const isGone = new Uint8Array(config.count).fill(1);
  const lastStride = { x: position.x, z: position.z };
  let printsLeft = 0;
  let side = 1;
  let newestPicture = 0;
  let lookedAt = 0;

  function sendOn(attribute: BufferAttribute, firstCorner: number): void {
    // (Two prints touched in one frame, of which only the later would be sent: then all are.)
    const isWaiting = attribute.updateRange.count !== -1;
    attribute.updateRange.offset = isWaiting ? 0 : firstCorner * attribute.itemSize;
    attribute.updateRange.count = isWaiting ? attribute.array.length : CORNERS * attribute.itemSize;
    attribute.needsUpdate = true;
  }

  function leavePrint(stepX: number, stepZ: number, stepLength: number): void {
    side = -side;
    const turn = side * (config.toesOut + within(random, [-config.toesStray, config.toesStray]));
    const goesX = stepX / stepLength;
    const goesZ = stepZ / stepLength;
    // (the way the toes point, and the way to the foot's right: the walker's own, turned out)
    const headingX = goesX * Math.cos(turn) - goesZ * Math.sin(turn);
    const headingZ = goesZ * Math.cos(turn) + goesX * Math.sin(turn);
    const aside = side * config.footFromMiddle + within(random, [-config.strays, config.strays]);
    const x = position.x - goesZ * aside;
    const z = position.z + goesX * aside;
    const height = groundHeight(x, z);
    // (never the same picture twice running)
    newestPicture = (newestPicture + 1 + Math.floor(random() * (picture.dry - 1))) % picture.dry;

    const size = within(random, [0.95, 1.05]);
    const long: Level = [headingX * covers.along * size, headingZ * covers.along * size];
    const wide: Level = [-headingZ * covers.across * size, headingX * covers.across * size];
    const corner: Level = [x - (long[0] + wide[0]) / 2, z - (long[1] + wide[1]) / 2];
    const print = printsLeft % config.count;
    const firstCorner = print * CORNERS;
    let next = firstCorner;
    for (const piece of cutFromGround(corner, long, wide)) {
      for (let i = 2; i < piece.length && next < firstCorner + CORNERS; i++) {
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
    for (; next < firstCorner + CORNERS; next++) places.setXYZ(next, x, height, z);
    for (let i = firstCorner; i < firstCorner + CORNERS; i++) {
      prints.setXYZW(i, newestPicture, side, printsLeft, NOT_YET);
      middles.setXYZ(i, x, height, z);
    }
    for (const attribute of [places, onCard, prints, middles]) sendOn(attribute, firstCorner);
    placesXZ[print * 2] = x;
    placesXZ[print * 2 + 1] = z;
    heights[print] = height;
    isGone[print] = 0;
    printsLeft++;
    cards.setDrawRange(0, Math.min(printsLeft, config.count) * CORNERS);
    mesh.visible = true;
  }

  function isWaterOver(print: number): boolean {
    const height = heights[print];
    if (height < mix(...config.waterLapsTo, clamp(uniforms.uWind.value, 0, 1))) return true;
    waves.heightAt(placesXZ[print * 2], placesXZ[print * 2 + 1], uniforms.uTime.value);
    return waves.spot.runUp > height;
  }

  return {
    update() {
      const stepX = position.x - lastStride.x;
      const stepZ = position.z - lastStride.z;
      const stepLength = lengthOfSides(stepX, stepZ);
      if (stepLength > config.stride) {
        lastStride.x = position.x;
        lastStride.z = position.z;
        const ground = groundHeight(position.x, position.z);
        const isSand = ground > lowestSand && ground < highestSand;
        // Not where the player stands on something built over the ground.
        const isStandingOnIt = player.groundHeight === ground;
        if (!player.isIntroRunning && !player.isFlying && isSand && isStandingOnIt) {
          leavePrint(stepX, stepZ, stepLength);
        }
      }
      stepsTaken.value = printsLeft - 1 + Math.min(1, stepLength / config.stride);

      for (let look = 0; look < config.lookedAtEachFrame; look++) {
        lookedAt = (lookedAt + 1) % config.count;
        const print = lookedAt;
        if (isGone[print] === 1 || !isWaterOver(print)) continue;

        isGone[print] = 1;
        const firstCorner = print * CORNERS;
        for (let i = firstCorner; i < firstCorner + CORNERS; i++) {
          prints.setW(i, uniforms.uTime.value);
        }
        sendOn(prints, firstCorner);
      }
    },
  };
}
