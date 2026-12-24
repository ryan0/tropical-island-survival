import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
} from 'three';
import { FULL_TURN, lengthOfSides, smoothstep } from '../../core/maths';
import { within, type Random } from '../../core/random';
import {
  addOctaves,
  addSmoothNoise,
  blurred,
  DOTS,
  DOTS_PER_METRE,
  dotsWithin,
  forDotsNear,
  MASK,
  mostlySmall,
  octaveField,
  placeNear,
  randomPlace,
  SIZE,
  wanderingLine,
  type Place,
} from '../sea-bed/floor-painting';
import { sandTileConfig } from './sand-tile-config';

// The relief of loose dry sand, seen from straight above. The beach was a plane with grey ovals
// on it, worked out dot by dot; as a picture of slopes it can have what a beach has - scuffs whose
// walls have slid on one side, clods, a crab's walk, grains - lit from wherever the sun is, for
// one reading, and mipmaps lay it flat with distance.
//
// It is as large as the sea bed's picture and covers as much ground, on purpose: the ground's
// shader reads one or the other at the same place, by whether a dot is under water
// (terrain-colour.glsl), so the beach's relief costs it no reading more.

const config = sandTileConfig;

/** The offset of a dot from a thing's middle, turned to the thing's own axes. */
function turned(dx: number, dy: number, cosine: number, sine: number): [number, number] {
  return [dx * cosine + dy * sine, dy * cosine - dx * sine];
}

function pressDents(random: Random, height: Float32Array, ragged: Float32Array): void {
  const { count, radius, depth, longest } = config.dents;
  for (let i = 0; i < count; i++) {
    const reach = mostlySmall(random, radius, 1.3);
    const deep = reach * within(random, depth);
    const dots = reach * DOTS_PER_METRE;
    const oval = within(random, [1, longest]);
    const angle = random() * FULL_TURN;
    const [cosine, sine] = [Math.cos(angle), Math.sin(angle)];
    forDotsNear(randomPlace(random), dots * 1.3, (dot, dx, dy) => {
      const [along, across] = turned(dx, dy, cosine, sine);
      const out = (lengthOfSides(along, across * oval) / dots) * (1 + 0.3 * ragged[dot]);
      if (out < 1) height[dot] -= deep * (1 - out * out) ** 2;
    });
  }
}

function raiseLump(
  height: Float32Array,
  middle: Place,
  radius: number,
  ragged: Float32Array,
): void {
  forDotsNear(middle, radius * 1.4, (dot, dx, dy) => {
    const out = (lengthOfSides(dx, dy) / radius) * (1 + 0.35 * ragged[dot]);
    if (out < 1) height[dot] += ((radius * 0.7) / DOTS_PER_METRE) * Math.sqrt(1 - out * out);
  });
}

function leaveScuffs(
  random: Random,
  height: Float32Array,
  ragged: Float32Array,
  fineRagged: Float32Array,
): void {
  const { scuffs } = config;
  for (let i = 0; i < scuffs.count; i++) {
    const middle = randomPlace(random);
    const halfWidth = dotsWithin(random, scuffs.halfWidth);
    const longer = within(random, scuffs.longer);
    const old = random();
    const deep = within(random, scuffs.depth) * (1 - 0.4 * old);
    const wall = scuffs.wall[0] + (scuffs.wall[1] - scuffs.wall[0]) * old;
    const angle = random() * FULL_TURN;
    const [cosine, sine] = [Math.cos(angle), Math.sin(angle)];
    // (the side it was pushed towards, where the sand is heaped)
    const pushedTo = random() * FULL_TURN;
    const [pushX, pushY] = [Math.cos(pushedTo), Math.sin(pushedTo)];
    const farthest = halfWidth * longer * (1 + scuffs.rimReach) * 1.3;
    forDotsNear(middle, farthest, (dot, dx, dy) => {
      const [along, across] = turned(dx, dy, cosine, sine);
      const crumbled = scuffs.ragged * (0.7 * ragged[dot] + 0.3 * fineRagged[dot]);
      const out = lengthOfSides(along / longer, across) / halfWidth + crumbled;
      if (out > 1 + scuffs.rimReach) return;

      const towardsPush = (dx * pushX + dy * pushY) / (lengthOfSides(dx, dy) + 1);
      const heaped = smoothstep(-0.5, 0.9, towardsPush);
      if (out < 1) {
        // (its floor is deeper on the side it was pushed towards)
        const down = smoothstep(0, wall, 1 - out);
        height[dot] -= deep * down * (0.75 + 0.35 * towardsPush);
      }
      const upRim = smoothstep(1 - 0.5 * wall, 1.12, out);
      const downRim = 1 - smoothstep(1.12, 1 + scuffs.rimReach, out);
      height[dot] += deep * scuffs.pushedUp * heaped * upRim * downRim;
    });
    const clods = Math.round(within(random, scuffs.clods) * (1 - old));
    for (let clod = 0; clod < clods; clod++) {
      const direction = pushedTo + 1.6 * (random() - 0.5) * 2;
      const away = halfWidth * within(random, [0.9, 1.9]) * (1 + 0.4 * (longer - 1));
      const place = {
        x: middle.x + away * Math.cos(direction),
        y: middle.y + away * Math.sin(direction),
      };
      raiseLump(height, place, dotsWithin(random, scuffs.clodRadius), fineRagged);
    }
  }
}

function scatterClods(random: Random, height: Float32Array, fineRagged: Float32Array): void {
  const { clusters, each, spread, radius } = config.clods;
  for (let cluster = 0; cluster < clusters; cluster++) {
    const middle = randomPlace(random);
    const reach = dotsWithin(random, spread);
    const count = Math.round(within(random, each));
    for (let i = 0; i < count; i++) {
      const size = mostlySmall(random, radius, 1.4) * DOTS_PER_METRE;
      raiseLump(height, placeNear(random, middle, reach), size, fineRagged);
    }
  }
}

function walkCrabs(random: Random, height: Float32Array): void {
  const { count, length, turning, step, halfGauge, prick, depth } = config.crabTracks;
  const gauge = halfGauge * DOTS_PER_METRE;
  const reach = prick * DOTS_PER_METRE;
  for (let i = 0; i < count; i++) {
    const line = wanderingLine(
      random,
      randomPlace(random),
      random() * FULL_TURN,
      dotsWithin(random, length),
      step * DOTS_PER_METRE,
      turning,
    );
    for (let place = 1; place < line.length; place++) {
      const { x, y } = line[place];
      const heading = Math.atan2(y - line[place - 1].y, x - line[place - 1].x);
      for (const side of [-1, 1]) {
        const out = side * gauge * within(random, [0.75, 1.25]);
        const foot = { x: x - out * Math.sin(heading), y: y + out * Math.cos(heading) };
        const deep = depth * within(random, [0.4, 1]);
        forDotsNear(foot, reach * 1.6, (dot, dx, dy) => {
          const share = lengthOfSides(dx, dy) / reach;
          if (share < 1.6) height[dot] -= deep * (share < 1 ? 1 - share * share : -0.12);
        });
      }
    }
  }
}

/** Lays the bits of coral and shell on the sand, and gives each dot of one its rank, 0 to 1. */
function strewBits(random: Random, height: Float32Array, fineRagged: Float32Array): Float32Array {
  const { bits } = config;
  const rank = new Float32Array(DOTS);
  const drifts = Array.from({ length: bits.drifts }, () => randomPlace(random));
  const driftReach = bits.driftReach * DOTS_PER_METRE;
  for (let i = 0; i < bits.count; i++) {
    const radius = mostlySmall(random, bits.radius, bits.smallBias) * DOTS_PER_METRE;
    const longer = within(random, random() < bits.sticks ? bits.stickLonger : bits.longer);
    const stands = (radius / DOTS_PER_METRE) * within(random, bits.height);
    const angle = random() * FULL_TURN;
    const [cosine, sine] = [Math.cos(angle), Math.sin(angle)];
    // (never quite nothing: nothing is bare sand)
    const own = 0.06 + 0.94 * random();
    const drift = drifts[Math.floor(random() * drifts.length)];
    const place =
      random() < bits.shareLoose ? randomPlace(random) : placeNear(random, drift, driftReach);
    forDotsNear(place, radius * longer * 1.4, (dot, dx, dy) => {
      const [along, across] = turned(dx, dy, cosine, sine);
      const out = lengthOfSides(along / longer, across) / radius + bits.ragged * fineRagged[dot];
      if (out >= 1) return;

      height[dot] += stands * Math.sqrt(1 - Math.max(0, out) ** 2);
      rank[dot] = own;
    });
  }
  return rank;
}

/**
 * Loose dry sand as slopes: red and green how it rises across the picture and down it (a half is
 * level, nought and one `steepest`), blue how much of the sky a spot sees for what stands round it
 * (a half on level sand, less in a hollow), and alpha the rank of the bit of coral or shell that
 * lies there, nought where there is only sand. It repeats in both directions.
 */
export function createSandTile(random: Random): DataTexture {
  const height = new Float32Array(DOTS);
  const ragged = octaveField(random, {
    broadest: 0.12,
    finest: 0.03,
    amplitude: 0.6,
    falloff: 0.6,
  });
  const fineRagged = octaveField(random, {
    broadest: 0.02,
    finest: 0.008,
    amplitude: 0.7,
    falloff: 0.6,
  });
  addOctaves(random, height, config.swells);
  pressDents(random, height, ragged);
  leaveScuffs(random, height, ragged, fineRagged);
  scatterClods(random, height, fineRagged);
  walkCrabs(random, height);
  for (const { dots, height: high } of config.grains) addSmoothNoise(random, height, dots, high);
  const rank = strewBits(random, height, fineRagged);

  const round = blurred(height, Math.round(config.sky.within * DOTS_PER_METRE));
  const pixels = new Uint8Array(DOTS * 4);
  // Clamped, so that each value is rounded and kept within 0 to 255 as it is written.
  const clamped = new Uint8ClampedArray(pixels.buffer);
  const perStep = (127.5 * DOTS_PER_METRE) / (2 * config.steepest);
  for (let row = 0; row < SIZE; row++) {
    const above = ((row - 1) & MASK) * SIZE;
    const below = ((row + 1) & MASK) * SIZE;
    for (let column = 0; column < SIZE; column++) {
      const dot = row * SIZE + column;
      const before = height[row * SIZE + ((column - 1) & MASK)];
      const after = height[row * SIZE + ((column + 1) & MASK)];
      clamped[dot * 4] = 127.5 + perStep * (after - before);
      clamped[dot * 4 + 1] = 127.5 + perStep * (height[below + column] - height[above + column]);
      clamped[dot * 4 + 2] = 127.5 + (63.75 / config.sky.halfAt) * (height[dot] - round[dot]);
      clamped[dot * 4 + 3] = 255 * rank[dot];
    }
  }

  const texture = new DataTexture(pixels, SIZE, SIZE, RGBAFormat);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
