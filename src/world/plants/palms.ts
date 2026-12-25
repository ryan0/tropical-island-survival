import {
  CanvasTexture,
  Color,
  DoubleSide,
  Euler,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshDepthMaterial,
  MeshLambertMaterial,
  Quaternion,
  RepeatWrapping,
  Texture,
  RGBADepthPacking,
  Vector3,
  type BufferGeometry,
  type IUniform,
} from 'three';
import { FULL_TURN, lengthOfSides, mix, smoothstep, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import type { InstanceCells } from '../instance-cells';
import type { IsletZones } from '../islet-zones';
import type { GroundHeight, Landmarks, Point } from '../landmarks';
import { spotBeside } from '../placing';
import type { IsInRock } from '../rocks/rocks';
import type { StandingRoom } from '../standing-room';
import type { Crown } from '../tree-cover-map';
import type { SeaReach } from '../../sea/sea-reach';
import { barkLaidWithoutRepeating, meanBrightness } from './bark-laying';
import { wearingRootStubs } from './root-stubs';
import { inShadeOfLeaves, lightLeavesFromBothSides, skyOnItsLeaves } from './leaf-light';
import {
  DRAWN_BY_THE_PAINTED_BARK,
  FROND_CUTOFF,
  oneFrondOfThePicture,
  paintFrondPicture,
} from './palm-pictures';
import { tonedPicture, type PlantPhotographs } from './photographs';
import {
  frondBlown,
  ribInTheWind,
  trunksOfTheirOwn,
  trunksShadowMaterial,
} from './palms-in-the-wind';
import { createFrondShape, createTrunkShape } from './palm-shapes';
import {
  palmsConfig,
  TRUNK_KINDS,
  type CrownForm,
  type KindChance,
  type PalmGroups,
  type Spread,
  type TrunkConfig,
  type TrunkKind,
} from './palms-config';
import { EDGE_OF, smoothEdged } from './smooth-edges';
import { blownBy } from './wind-in-plants';

// Coconut palms: four shapes of trunk (ordinary, tall and slender, leaning out over the beach,
// young and short), each palm with its own size and lean, and a crown of feathery fronds that
// sway in the wind. Everything takes its numbers from the palms' one stream in a fixed order -
// the pictures, where the palms stand, then each palm and its fronds - so changing what one of
// them draws moves everything after it.

export interface PalmsDependencies {
  /** The palms' own stream of random numbers. */
  random: Random;
  /** The young palms' own, so that the grown ones stand as they did before there were any. */
  youngRandom: Random;
  /** And that of the palms away from home, for the same reason. */
  awayRandom: Random;
  /** And that of the fronds added to every crown since (palms-config.ts, `fromThePalmsStream`). */
  addedFrondsRandom: Random;
  /** What stands where: each palm is written down in it, and each young one asks it for room. */
  standingRoom: StandingRoom;
  groundHeight: GroundHeight;
  landmarks: Landmarks;
  /** Where a spot lies on the ring of land (the plants' belts: plants.ts). */
  isletZones: IsletZones;
  /** The middle of the sandbank in the lagoon, where three palms stand. */
  sandbank: Point;
  /** Whether a point is inside a rock or within `margin` of one. */
  isInRock: IsInRock;
  /** How far the sea's surface ever goes from its still level, at a place. */
  seaReach: SeaReach;
  /** The uniforms every shader shares; the fronds read uTime and uWind when they are first drawn. */
  uniforms: Record<string, IUniform>;
  instanceCells: InstanceCells;
  /** The most anisotropic filtering the graphics card offers. */
  maxAnisotropy: number;
  /** The bark is cut from a photograph. */
  photographs: PlantPhotographs;
}

export interface Palms {
  /** The bark, also a palm stump's: it is laid as palms-config.ts says, so many times along and round. */
  barkPicture: CanvasTexture;
  /** Every palm's crown as it lies over the ground, for the litter under it. */
  crowns: Crown[];
  /** Where each palm's fronds spring from (x, y, z). */
  hearts: Triple[];
}

interface PalmSpot {
  x: number;
  z: number;
  /** The height of the ground there. */
  ground: number;
  /** Whether the lagoon's beach is the nearer of the two: a palm leans out over the nearer water. */
  isByLagoon: boolean;
  /** Whether it is one of those that fill the shores away from home (palms-config.ts, `away`). */
  isAway: boolean;
  /**
   * Whether it is a palm of home's shore left out, its spot being in a gap between two stands.
   * (It keeps its place among the rest, and draws its random numbers: so that no other changes.)
   */
  isLeftOut: boolean;
  /** The first palm of the group it stands in, which it leans away from; null for that palm, and for one by itself. */
  leansFrom: Point | null;
}

/** One palm, placed: what its fronds need to know of it. */
interface Palm {
  kind: TrunkKind;
  trunk: TrunkConfig;
  /** Where it stands, how it is turned and how big it is. */
  matrix: Matrix4;
  size: number;
  /** Where its fronds spring from. */
  crown: Vector3;
  crownSize: number;
  form: CrownForm;
  /** Where between the least and the most its crown is worn, 0 to 1 (palms-config.ts, `CrownForm`). */
  wear: number;
}

interface Trunk {
  /** For the palms within a few metres: round enough to have no corners. */
  closeUpShape: BufferGeometry;
  shape: BufferGeometry;
  simplerShape: BufferGeometry;
  /** Where each palm of this kind stands, how it is turned and how big it is. */
  palms: Matrix4[];
  /** Each one's own cast of bark. */
  tints: Color[];
}

/** The crown's heart has little of the sky, so a frond is darker towards its foot (uv.x runs along it). */
function shadeOfTheHeart(): string {
  const { light, within } = palmsConfig.fronds.heart;
  return [
    '#include <color_vertex>',
    '#ifdef USE_INSTANCING_COLOR',
    ` vColor.xyz *= mix( vec3( ${light.map((part) => part.toFixed(3)).join(', ')} ), vec3( 1. ), smoothstep( 0., ${within.toFixed(3)}, uv.x ) );`,
    '#endif',
  ].join('\n');
}

/** A share that, added again and again, falls furthest from where it fell before. */
const GOLDEN_SHARE = 0.618;

function spread(random: Random, { from, range }: Spread): number {
  return from + random() * range;
}

function chooseKind(chance: number, kinds: readonly KindChance[]): TrunkKind {
  const choice = kinds.find(({ below }) => chance < below);
  if (choice === undefined) throw new Error('the kinds of palm do not cover every chance');
  return choice.kind;
}

/** One planting of palms round the ring: how many, by what rule, and among which that stand already. */
interface Planting {
  random: Random;
  count: number;
  tries: number;
  ground: readonly [lowest: number, highest: number];
  apart: number;
  gathers: PalmGroups;
  shareInSaltFront: number;
  /** The chance that a spot is planted. */
  chanceAt: (x: number, z: number) => number;
  among: readonly PalmSpot[];
  isAway: boolean;
}

function spotsOf(planting: Planting, dependencies: PalmsDependencies): PalmSpot[] {
  const { groundHeight, landmarks, isletZones } = dependencies;
  const { clearOfHut, clearOfPaths } = palmsConfig;
  const { random, count, tries, ground, shareInSaltFront, among, isAway, gathers } = planting;
  const { hut } = landmarks;
  const spots: PalmSpot[] = [];
  const isTooNear = (others: readonly PalmSpot[], x: number, z: number, apart: number) =>
    others.some((spot) => lengthOfSides(spot.x - x, spot.z - z) < apart);
  // Those that found a spot of their own; every one after the first so many stands by one of them.
  const firstOfEach: PalmSpot[] = [];
  for (let attempt = 0; spots.length < count && attempt < tries; attempt++) {
    const leansFrom =
      firstOfEach.length < gathers.groups
        ? null
        : firstOfEach[Math.floor(random() * firstOfEach.length)];
    const { x, z } =
      leansFrom === null
        ? landmarks.ringPoint(random)
        : spotBeside(random, leansFrom, gathers.within);
    if (leansFrom === null && random() > planting.chanceAt(x, z)) continue;
    const apart = leansFrom === null ? planting.apart : gathers.apart;
    const height = groundHeight(x, z);
    if (height < ground[0] || height > ground[1]) continue;
    if (lengthOfSides(x - hut.x, z - hut.z) < clearOfHut) continue;
    if (landmarks.pathDistance(x, z) < clearOfPaths) continue;
    if (isTooNear(spots, x, z, apart) || isTooNear(among, x, z, apart)) continue;
    // No coconut comes up in the shade of the grove, and few stand in the salt at the hedge's front.
    if (isletZones.grove(x, z) > palmsConfig.noneUnderGrove) continue;
    const behindOcean = isletZones.behindOceanBeach(x, z);
    if (behindOcean < palmsConfig.saltFront && random() > shareInSaltFront) continue;

    const { shareInAGap } = palmsConfig;
    const staysBelow = shareInAGap + (1 - shareInAGap) * isletZones.palmStand(x, z);
    const spot: PalmSpot = {
      x,
      z,
      ground: height,
      isByLagoon: isletZones.behindLagoonBeach(x, z) < behindOcean,
      isAway,
      isLeftOut: !isAway && ofItsOwn(x, z, 9) > staysBelow,
      leansFrom,
    };
    spots.push(spot);
    if (leansFrom === null) firstOfEach.push(spot);
  }
  return spots;
}

function findSpots(dependencies: PalmsDependencies): PalmSpot[] {
  const { groundHeight, landmarks, sandbank, isInRock } = dependencies;
  const { away } = palmsConfig;
  const spots = spotsOf(
    {
      ...palmsConfig,
      random: dependencies.random,
      chanceAt: (x, z) =>
        palmsConfig.plantedAnywhere + palmsConfig.plantedNearHome * landmarks.nearHome(x, z),
      among: [],
      isAway: false,
    },
    dependencies,
  );
  for (const [fromMiddleX, fromMiddleZ] of palmsConfig.onTheSandbank) {
    const x = sandbank.x + fromMiddleX;
    const z = sandbank.z + fromMiddleZ;
    const ground = groundHeight(x, z);
    spots.push({
      x,
      z,
      ground,
      isByLagoon: true,
      isAway: false,
      isLeftOut: false,
      leansFrom: null,
    });
  }
  spots.push(
    ...spotsOf(
      {
        ...away,
        random: dependencies.awayRandom,
        chanceAt: (x, z) => Math.max(away.plantedNearHome, landmarks.farFromHome(x, z) ** 2),
        among: spots,
        isAway: true,
      },
      dependencies,
    ),
  );
  // No palm grows through a rock. They are dropped only now, so that the rest stand where they
  // would without the rocks.
  return spots.filter((spot) => !isInRock(spot.x, spot.z, palmsConfig.clearOfRocks));
}

function createFrondMaterial(
  picture: CanvasTexture,
  uniforms: Record<string, IUniform>,
): MeshLambertMaterial {
  const material = smoothEdged(
    new MeshLambertMaterial({ map: picture, alphaTest: FROND_CUTOFF, side: DoubleSide }),
    EDGE_OF.aLeaflet,
  );
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = frondBlown(
      oneFrondOfThePicture(shader.vertexShader).replace(
        '#include <color_vertex>',
        shadeOfTheHeart(),
      ),
    );
    blownBy(shader, uniforms);
  };
  // A frond is thin: sunlight on its upper side glows through, yellow-green, when you look up at it from below.
  return inShadeOfLeaves(
    skyOnItsLeaves(
      lightLeavesFromBothSides(material, 'palm fronds', [0.46, 0.59, 0.36]),
      palmsConfig.fronds.skyOnIt,
    ),
    palmsConfig.fronds.lightInItsShade,
    palmsConfig.fronds.sunComesRound,
  );
}

/** A palm on its spot: its kind, size and lean. `index` is its place among all the palms. */
function placePalm(random: Random, spot: PalmSpot, index: number, form: CrownForm): Palm {
  const { fronds, away, ages } = palmsConfig;
  const isOnBeach = spot.ground < palmsConfig.beachBelow;
  const kindsHere = isOnBeach ? palmsConfig.kindsOnTheBeach : palmsConfig.kindsInland;
  const kind = chooseKind(random(), spot.isAway ? away.kinds : kindsHere);
  const trunk: TrunkConfig = palmsConfig.trunks[kind];
  let yaw = random() * FULL_TURN;
  const size = spread(random, trunk.size);
  const age = ofItsOwn(spot.x, spot.z, 7) < ages.share ? ages.old : ages.others;
  const taller = spot.isAway
    ? spread(random, away.taller)
    : age.taller.from + ofItsOwn(spot.x, spot.z, 8) * age.taller.range;
  if (kind === 'leaning' && isOnBeach) {
    // It leans out over the nearer water: outwards from the atoll's middle to the sea, inwards
    // to the lagoon.
    yaw =
      -Math.atan2(spot.z, spot.x) +
      (spot.isByLagoon ? FULL_TURN / 2 : 0) +
      (random() - 0.5) * palmsConfig.seawardSpread;
  } else if (spot.leansFrom !== null) {
    // (one of a group bends away from the rest, to the light)
    const { x, z } = spot.leansFrom;
    yaw =
      -Math.atan2(spot.z - z, spot.x - x) + (random() - 0.5) * palmsConfig.gathers.leansOutWithin;
  }
  const leanX = (random() - 0.5) * trunk.lean;
  const leanZ = (random() - 0.5) * trunk.lean;
  // The first palm is turned in Euler order XYZ and every later one in YZX, the fronds' order.
  // Kept on purpose: every palm's lean depends on it.
  const turn = new Quaternion().setFromEuler(
    new Euler(leanX, yaw, leanZ, index === 0 ? 'XYZ' : 'YZX'),
  );
  const foot = new Vector3(spot.x, spot.ground, spot.z);
  const matrix = new Matrix4().compose(foot, turn, new Vector3(size, size * taller, size));
  const crown = new Vector3(
    trunk.top[0] * size,
    (trunk.top[1] - fronds.belowTop) * size * taller,
    0,
  )
    .applyQuaternion(turn)
    .add(foot);
  // (a share of the palm's size, as all of a palm is: so what of its size the crown does not
  // follow is divided out of it)
  const crownSize =
    ('always' in trunk.crown ? trunk.crown.always : spread(random, trunk.crown)) *
    (spot.isAway ? 1 : age.crown) *
    size ** (ages.crownFollowsSize - 1);
  return { kind, trunk, matrix, size, crown, crownSize, form, wear: random() };
}

/** An instanced mesh with room for so many fronds and none in it yet. */
function createFrondMesh(
  shape: BufferGeometry,
  material: MeshLambertMaterial,
  room: number,
): InstancedMesh {
  const frondMesh = new InstancedMesh(shape, material, room);
  // (three.js makes room for as many colours as there are fronds when the first is set)
  frondMesh.instanceColor = new InstancedBufferAttribute(new Float32Array(room * 3), 3);
  frondMesh.count = 0;
  return frondMesh;
}

function addFrond(frondMesh: InstancedMesh, matrix: Matrix4, colour: Color): void {
  const index = frondMesh.count++;
  frondMesh.setMatrixAt(index, matrix);
  frondMesh.setColorAt(index, colour);
}

/**
 * The form of a palm's crown, by its place in its clump: from each palm of one to the next so far
 * through the forms that no two next to each other have the same.
 */
function formOf(spot: PalmSpot, placeInClump: number): CrownForm {
  const { forms } = palmsConfig.fronds;
  const { x, z } = spot.leansFrom ?? spot;
  let left = (ofItsOwn(x, z, 5) + placeInClump * GOLDEN_SHARE) % 1;
  return forms.find(({ share }) => (left -= share) < 0) ?? forms[0];
}

/** So many from the least to the most, by a number from 0 to 1. */
const soMany = ([least, most]: readonly [number, number], share: number) =>
  Math.min(most, least + Math.floor(share * (most - least + 1)));

/** A place on a trunk's line, by how far along it is: a curve from its foot, drawn towards `bend`, to its top. */
function onTheTrunk({ trunk, matrix }: Palm, along: number): Vector3 {
  const at = (axis: 0 | 1) =>
    (1 - along) ** 2 * trunk.foot[axis] +
    2 * along * (1 - along) * trunk.bend[axis] +
    along ** 2 * trunk.top[axis];
  return new Vector3(at(0), at(1), 0).applyMatrix4(matrix);
}

/** How far down its trunk a frond hangs beside it, as a place on the trunk's line. */
const HANGS_AS_FAR_AS = 0.45;

/**
 * Lifts a frond that hangs into its own trunk until it hangs beside it: `turned` is how it is
 * turned, `downTheTrunk` the way the trunk goes from its crown, and `clear` the least angle
 * between the two on the side the frond hangs to.
 */
function heldOffItsTrunk(turned: Quaternion, downTheTrunk: Vector3, clear: number): void {
  const runs = new Vector3(1, 0, 0).applyQuaternion(turned);
  const level = lengthOfSides(runs.x, runs.z);
  if (level < 1e-3) return;
  const comesOutBy =
    (downTheTrunk.x * runs.x + downTheTrunk.z * runs.z) / (level * -downTheTrunk.y);
  const steepest = Math.atan(comesOutBy) + clear - FULL_TURN / 4;
  const pitched = Math.atan2(runs.y, level);
  if (pitched >= steepest) return;
  const levelAcross = new Vector3(-runs.z / level, 0, runs.x / level);
  turned.premultiply(new Quaternion().setFromAxisAngle(levelAcross, steepest - pitched));
}

/** The nearest two lines of short straight pieces come to each other, looked at from the first's points. */
function nearestOf(points: readonly Vector3[], line: readonly Vector3[]): number {
  let nearest = Infinity;
  const along = new Vector3();
  const from = new Vector3();
  for (let piece = 0; piece + 1 < line.length; piece++) {
    along.subVectors(line[piece + 1], line[piece]);
    const long = along.lengthSq();
    for (const point of points) {
      from.subVectors(point, line[piece]);
      const share = Math.min(1, Math.max(0, from.dot(along) / long));
      nearest = Math.min(nearest, from.addScaledVector(along, -share).length());
    }
  }
  return nearest;
}

/** A trunk's line in so many pieces, and its frond's rib looked at in so many places. */
const TRUNKS_PIECES = 6;
const RIBS_PLACES = 9;

/** Turns the fronds that would lie through another palm's trunk to one side of it (palms-config.ts, `clearOfTrunks`). */
function turnedOffTheTrunks(
  frondMesh: InstancedMesh,
  palms: readonly Palm[],
  frondsOfEach: readonly number[],
): void {
  const { length, clearOfTrunks } = palmsConfig.fronds;
  const { within, inAWind, step, steps } = clearOfTrunks;
  const lines = palms.map((palm) =>
    Array.from({ length: TRUNKS_PIECES + 1 }, (_, i) => onTheTrunk(palm, i / TRUNKS_PIECES)),
  );
  const matrix = new Matrix4();
  const turned = new Matrix4();
  const turn = new Matrix4();
  let first = 0;
  palms.forEach((palm, which) => {
    const reach = 1.4 * length * palm.size * palm.crownSize;
    const linesAbout = lines.filter(
      (line, other) =>
        other !== which &&
        line.some((at) => lengthOfSides(at.x - palm.crown.x, at.z - palm.crown.z) < reach),
    );
    for (let frond = first; frond < first + frondsOfEach[which]; frond++) {
      if (linesAbout.length === 0) break;
      frondMesh.getMatrixAt(frond, matrix);
      const clearance = (of: Matrix4) =>
        Math.min(
          ...[0, inAWind].flatMap((wind) => {
            const rib = ribInTheWind(of, wind, RIBS_PLACES);
            return linesAbout.map((line) => nearestOf(rib, line));
          }),
        );
      let clearest = clearance(matrix);
      if (clearest >= within) continue;
      const foot = new Vector3().setFromMatrixPosition(matrix);
      const asItWas = matrix.clone();
      for (let tried = 2; tried < 2 * steps + 2 && clearest < within; tried++) {
        const by = Math.floor(tried / 2) * step * (tried % 2 === 0 ? 1 : -1);
        turned.copy(asItWas).setPosition(0, 0, 0).premultiply(turn.makeRotationY(by));
        turned.setPosition(foot);
        const clear = clearance(turned);
        if (clear <= clearest) continue;
        clearest = clear;
        frondMesh.setMatrixAt(frond, turned);
      }
    }
    first += frondsOfEach[which];
  });
}

/** Adds a palm's crown of fronds to the fronds' mesh; or, with none, only draws its random numbers. */
function growFronds(
  palmsRandom: Random,
  addedRandom: Random,
  palm: Palm,
  frondMesh: InstancedMesh | null,
): void {
  const config = palmsConfig.fronds;
  const { byAge, fromPalmToPalm } = config;
  const { form } = palm;
  const rotation = new Euler();
  const quaternion = new Quaternion();
  const scale = new Vector3();
  const matrix = new Matrix4();
  const colour = new Color();
  const foot = new Vector3();
  // What is this palm's own beside its form, by where it stands (and from no stream, so that no
  // palm moves for it): how its crown is tipped and swept, its cast of green, and whether its
  // oldest fronds are gone gold.
  const { x, z } = palm.crown;
  const own = (which: number) => ofItsOwn(x, z, which);
  const living = soMany(form.fronds, own(3));
  const dead = soMany(form.dead, palm.wear);
  const oldestLies = mix(form.oldestLies[0], form.oldestLies[1], own(6));
  const swept = mix(form.swept[0], form.swept[1], own(7));
  const tippedTowards = own(8) * FULL_TURN;
  const tipped = new Quaternion().setFromAxisAngle(
    new Vector3(Math.cos(tippedTowards), 0, Math.sin(tippedTowards)),
    own(9) * fromPalmToPalm.tipped,
  );
  const yellower = own(4) ** 2;
  const firstTurn = own(10) * FULL_TURN;
  const golden = own(11) ** 3;
  const downTheTrunk = onTheTrunk(palm, HANGS_AS_FAR_AS).sub(palm.crown);
  for (let f = 0; f < config.perPalm; f++) {
    // (a frond that is not there has drawn its random numbers like the rest, so that no palm
    // changes for it)
    const random = f < config.fromThePalmsStream ? palmsRandom : addedRandom;
    const pitchedBy = (random() - 0.5) * config.pitchSpread;
    const roll = (random() - 0.5) * config.rollSpread;
    const turnedBy = random() * config.turnSpread;
    const longer = spread(random, config.size);
    const archedBy = random() * byAge.arch.range;
    const brightness = spread(random, config.brightness);
    if (frondMesh === null || f >= Math.min(config.perPalm, living + dead)) continue;

    // Its age, from the youngest (0) to the oldest that lives (1); the dead are older yet.
    const isDead = f >= living;
    const age = Math.min(1, f / (living - 1));
    const grownBy = (by: number) => smoothstep(0, by, age);
    const turnAsItGrew = firstTurn + f * config.fromLeafToLeaf + turnedBy;
    // (the wind blows towards -x, which is half a turn round: a frond is swept towards it)
    const turn = turnAsItGrew + (isDead ? 0 : swept * Math.sin(turnAsItGrew));
    const pitch = isDead
      ? config.deadHangs + pitchedBy * 0.5
      : mix(config.youngestStands, oldestLies, age ** 0.8) +
        pitchedBy +
        swept * fromPalmToPalm.lifts * Math.cos(turnAsItGrew);
    quaternion.setFromEuler(rotation.set(roll, turn, pitch, 'YZX'));
    // (a dead one hangs by its weight, however its crown is tipped)
    if (!isDead) quaternion.premultiply(tipped);
    const size =
      palm.size *
      palm.crownSize *
      palm.trunk.frondSize *
      form.length *
      longer *
      mix(byAge.length.youngest, 1, grownBy(byAge.length.grownBy));
    const arch =
      form.arch *
      (isDead ? config.deadArches : 1) *
      (mix(byAge.arch.youngest, byAge.arch.oldest, grownBy(byAge.arch.grownBy)) + archedBy - 0.2);
    const { by: clearBy, arched } = config.clearOfItsTrunk;
    heldOffItsTrunk(quaternion, downTheTrunk, clearBy + arched * arch);
    const width = isDead
      ? config.deadWidth
      : mix(byAge.width.youngest, 1, grownBy(byAge.width.grownBy)) *
        (1 - (form.torn ?? 0) * age * own(12 + f));
    scale.set(size, size * Math.max(0.1, arch), size * width);
    // (the oldest spring from lower down the trunk: from one point, a crown was a star)
    foot.copy(palm.crown);
    foot.y -= config.oldestIsLower * palm.size * (isDead ? 1 : age);
    matrix.compose(foot, quaternion, scale);

    const { young, grown, old } = byAge.tints;
    const [deep, yellow] = [fromPalmToPalm.deepGreen, fromPalmToPalm.yellowGreen];
    const tint = (channel: number): number => {
      if (isDead) return config.deadTint[channel];
      const byItsAge =
        age < 0.4
          ? mix(young[channel], grown[channel], age / 0.4)
          : mix(grown[channel], old[channel], (age - 0.4) / 0.6);
      return (
        mix(byItsAge, config.goldenOld[channel], golden * smoothstep(0.75, 0.95, age)) *
        mix(deep[channel], yellow[channel], yellower)
      );
    };
    colour.setRGB(brightness * tint(0), brightness * tint(1), brightness * tint(2));
    addFrond(frondMesh, matrix, colour);
  }
}

/** One planting of young palms: under which of the grown ones, how many, and how much larger than the usual. */
interface YoungPlanting {
  random: Random;
  under: readonly PalmSpot[];
  count: number;
  tries: number;
  larger: number;
}

/** Where the young palms stand: each near a grown one, as nuts fall. */
function findYoungSpots(
  dependencies: PalmsDependencies,
  grown: readonly PalmSpot[],
  { random, under, count, tries, larger }: YoungPlanting,
): PalmSpot[] {
  const { groundHeight, landmarks, isletZones, isInRock } = dependencies;
  const { young } = palmsConfig;
  const spots: PalmSpot[] = [];
  if (under.length === 0) return spots;
  for (let attempt = 0; spots.length < count && attempt < tries; attempt++) {
    const parent = under[Math.floor(random() * under.length)];
    const way = random() * FULL_TURN;
    const away =
      young.fromAGrownPalm[0] + random() * (young.fromAGrownPalm[1] - young.fromAGrownPalm[0]);
    const x = parent.x + Math.cos(way) * away;
    const z = parent.z + Math.sin(way) * away;
    const height = groundHeight(x, z);
    if (height < young.ground[0] || height > young.ground[1]) continue;
    if (lengthOfSides(x - landmarks.hut.x, z - landmarks.hut.z) < young.clearOfHut) continue;
    if (landmarks.pathDistance(x, z) < young.clearOfPaths) continue;
    if (isletZones.grove(x, z) > palmsConfig.noneUnderGrove) continue;
    if (isletZones.behindOceanBeach(x, z) < young.behindOceanBeach) continue;
    if (isInRock(x, z, young.clearOfRocks)) continue;
    const isClear = (others: readonly PalmSpot[], by: number) =>
      others.every((other) => lengthOfSides(other.x - x, other.z - z) >= by);
    if (!isClear(spots, young.apart) || !isClear(grown, young.fromAGrownPalm[0])) continue;
    // It asks for room as a shrub does: a fountain of fronds from the ground, twice a man's height.
    const asStanding = {
      x,
      z,
      storey: 'shrub' as const,
      wood: young.standsAs.wood,
      crown: young.standsAs.crown * larger,
      leavesFrom: 0,
      leavesTo: young.standsAs.height * larger,
    };
    if (!dependencies.standingRoom.hasRoomFor(asStanding)) continue;
    dependencies.standingRoom.take(asStanding);
    spots.push({
      x,
      z,
      ground: height,
      isByLagoon: false,
      isAway: false,
      isLeftOut: false,
      leansFrom: null,
    });
  }
  return spots;
}

/** Adds a young palm's fronds to the fronds' mesh. */
function growYoungFronds(
  random: Random,
  spot: PalmSpot,
  larger: number,
  frondMesh: InstancedMesh,
): void {
  const { young } = palmsConfig;
  const rotation = new Euler();
  const quaternion = new Quaternion();
  const scale = new Vector3();
  const matrix = new Matrix4();
  const colour = new Color();
  const foot = new Vector3(spot.x, spot.ground + young.footHeight, spot.z);
  // (many small and a few well grown: of one size, four in a row were "like a nursery")
  const grown = random() ** young.fewAreWellGrown;
  const palmSize = (young.size.from + grown * young.size.range) * larger;
  const firstTurn = random() * FULL_TURN;
  for (let f = 0; f < young.fronds; f++) {
    // (the middle fronds stand highest: the newest come up in the middle)
    const pitch = spread(random, young.pitch) * (0.75 + (0.5 * f) / young.fronds);
    const turn = firstTurn + f * 2.4 + (random() - 0.5) * 0.5;
    quaternion.setFromEuler(rotation.set((random() - 0.5) * 0.4, turn, pitch, 'YZX'));
    const size = palmSize * (0.8 + 0.4 * random());
    scale.set(size, size * spread(random, young.arch), size);
    matrix.compose(foot, quaternion, scale);
    const brightness = spread(random, young.brightness);
    colour.setRGB(
      brightness * young.tint[0],
      brightness * young.tint[1],
      brightness * young.tint[2],
    );
    addFrond(frondMesh, matrix, colour);
  }
}

// How a grown palm stands, for the room it takes (standing-room.ts), as shares of its size: how
// far its swollen foot reaches, how much of its fronds' length its crown reaches level, and how
// far below the crown's middle its lowest fronds hang.
const FOOT_REACH = 0.34;
const CROWN_SHARE = 0.71;
const HANGS_BELOW_CROWN = 2.6;
/** Two palms' trunks come no nearer each other than this, anywhere along them; one that would is leaned afresh so many times. */
const TRUNKS_APART = 0.9;
const LEANS_TRIED = 4;
const SAMPLED_ALONG_A_TRUNK = 6;

/** Whether two trunks, each a line from foot to crown, come too near each other anywhere. */
function comeTooNear(footA: Vector3, crownA: Vector3, footB: Vector3, crownB: Vector3): boolean {
  if (footA.distanceTo(footB) > footA.distanceTo(crownA) + footB.distanceTo(crownB)) return false;
  for (let a = 1; a <= SAMPLED_ALONG_A_TRUNK; a++) {
    for (let b = 1; b <= SAMPLED_ALONG_A_TRUNK; b++) {
      const alongA = a / SAMPLED_ALONG_A_TRUNK;
      const alongB = b / SAMPLED_ALONG_A_TRUNK;
      const apart = lengthOfSides(
        footA.x + (crownA.x - footA.x) * alongA - footB.x - (crownB.x - footB.x) * alongB,
        footA.y + (crownA.y - footA.y) * alongA - footB.y - (crownB.y - footB.y) * alongB,
        footA.z + (crownA.z - footA.z) * alongA - footB.z - (crownB.z - footB.z) * alongB,
      );
      if (apart < TRUNKS_APART) return true;
    }
  }
  return false;
}

function createTrunk(trunk: TrunkConfig): Trunk {
  const { closeUp, full, simpler } = palmsConfig.trunkDetail;
  return {
    closeUpShape: createTrunkShape(trunk, closeUp),
    shape: createTrunkShape(trunk, full),
    simplerShape: createTrunkShape(trunk, simpler),
    palms: [],
    tints: [],
  };
}

/** A number from 0 to 1 that is a spot's own: the same wherever it is asked, and no stream's. */
function ofItsOwn(x: number, z: number, which: number): number {
  const mixed = Math.sin(x * 12.9898 + z * 78.233 + which * 37.719) * 43758.5453;
  return mixed - Math.floor(mixed);
}

/** A palm's own cast of bark, by where it stands. */
function barkTint(x: number, z: number): Color {
  const { lightness, cool, warm } = palmsConfig.bark.fromPalmToPalm;
  const light = lightness[0] + (lightness[1] - lightness[0]) * ofItsOwn(x, z, 1);
  const warmth = ofItsOwn(x, z, 2);
  return new Color(
    light * (cool[0] + (warm[0] - cool[0]) * warmth),
    light * (cool[1] + (warm[1] - cool[1]) * warmth),
    light * (cool[2] + (warm[2] - cool[2]) * warmth),
  );
}

export function createPalms(dependencies: PalmsDependencies): Palms {
  const { random, uniforms, instanceCells } = dependencies;
  const { fronds, trunks, reach, trunksReach, simplerBeyond, acrossTheLagoonBeyond, young, away } =
    palmsConfig;

  const frondPicture = paintFrondPicture(random, dependencies.maxAnisotropy);
  const frondShape = createFrondShape(fronds.pieces);
  const simplerFrondShape = createFrondShape(fronds.piecesFromAfar);
  const frondShapeAcrossTheLagoon = createFrondShape(fronds.piecesAcrossTheLagoon);
  const farthestFrondShape = createFrondShape(fronds.piecesOnTheFarShore);
  const frondMaterial = createFrondMaterial(frondPicture, uniforms);
  // A frond's shadow is cut out of its picture as the frond is.
  const frondShadowMaterial = new MeshDepthMaterial({
    depthPacking: RGBADepthPacking,
    map: frondPicture,
    alphaTest: FROND_CUTOFF,
  });
  frondShadowMaterial.customProgramCacheKey = () => "palm fronds' shadows";
  frondShadowMaterial.onBeforeCompile = (shader) => {
    shader.vertexShader = frondBlown(oneFrondOfThePicture(shader.vertexShader), true);
    blownBy(shader, uniforms);
  };
  for (let drawn = 0; drawn < DRAWN_BY_THE_PAINTED_BARK; drawn++) random();
  const { bark } = palmsConfig;
  const barkPicture = new CanvasTexture(
    tonedPicture(dependencies.photographs.coconutBark, bark.size[0], bark.size[1], bark.tone),
  );
  barkPicture.wrapS = RepeatWrapping;
  barkPicture.wrapT = RepeatWrapping;
  barkPicture.repeat.set(bark.timesAlong, bark.timesRound);
  barkPicture.anisotropy = Math.min(4, dependencies.maxAnisotropy);
  // (the coconuts under the crown, which this material also draws, are not bark)
  const barksMean = meanBrightness(barkPicture.image as HTMLCanvasElement);
  // The band of root stubs at a trunk's foot, from its photograph (root-stubs.ts).
  const rootsPicture = new Texture(dependencies.photographs.coconutRoots);
  rootsPicture.wrapS = RepeatWrapping;
  rootsPicture.wrapT = RepeatWrapping;
  rootsPicture.anisotropy = Math.min(4, dependencies.maxAnisotropy);
  rootsPicture.needsUpdate = true;
  const barkMaterial = wearingRootStubs(
    barkLaidWithoutRepeating(new MeshLambertMaterial({ map: barkPicture, vertexColors: true }), {
      name: 'palm bark',
      mean: barksMean,
      broad: {
        across: bark.broad.along,
        down: bark.broad.round,
        blurred: bark.broad.blurred,
        share: bark.broad.share,
      },
      ringsVary: bark.ringsVary,
      hasNuts: true,
      offTheGround: bark.offTheGround,
    }),
    { picture: rootsPicture, ...bark.rootStubs },
    barksMean,
  );
  trunksOfTheirOwn(barkMaterial, uniforms);
  const trunkShadowMaterial = trunksShadowMaterial();
  const trunksByKind: Record<TrunkKind, Trunk> = {
    ordinary: createTrunk(trunks.ordinary),
    tall: createTrunk(trunks.tall),
    leaning: createTrunk(trunks.leaning),
    young: createTrunk(trunks.young),
  };

  const spots = findSpots(dependencies);
  // (room for every young palm there may be: how many there are is known once the grown stand)
  /** How many fronds each palm has, in the order they are added to the mesh. */
  const frondsOfEach: number[] = [];
  const palms: Palm[] = [];
  const frondMesh = createFrondMesh(
    simplerFrondShape,
    frondMaterial,
    spots.length * fronds.perPalm + (young.count + away.young.count) * young.fronds,
  );
  const crowns: Crown[] = [];
  const hearts: Triple[] = [];
  const { standingRoom } = dependencies;
  // Each palm's trunk as a line from its foot to its crown: no two may cross.
  const trunkLines: { foot: Vector3; crown: Vector3 }[] = [];
  const crossesAnother = (palm: Palm, foot: Vector3): boolean =>
    trunkLines.some((other) => comeTooNear(foot, palm.crown, other.foot, other.crown));
  spots.forEach((spot, index) => {
    const foot = new Vector3(spot.x, spot.ground, spot.z);
    const itsRandom = spot.isAway ? dependencies.awayRandom : random;
    const placeInClump =
      spot.leansFrom === null
        ? 0
        : 1 + spots.slice(0, index).filter(({ leansFrom }) => leansFrom === spot.leansFrom).length;
    const form = formOf(spot, placeInClump);
    let palm = placePalm(itsRandom, spot, index, form);
    // One that would lean through another is given another lean, a few times over.
    for (let again = 0; again < LEANS_TRIED && crossesAnother(palm, foot); again++) {
      palm = placePalm(itsRandom, spot, index, form);
    }
    if (spot.isLeftOut) {
      growFronds(itsRandom, dependencies.addedFrondsRandom, palm, null);
      return;
    }
    trunkLines.push({ foot, crown: palm.crown });
    const crownHeight = palm.crown.y - spot.ground;
    standingRoom.take({
      x: spot.x,
      z: spot.z,
      storey: 'tree',
      wood: FOOT_REACH * palm.size,
      crown: CROWN_SHARE * fronds.length * palm.size * palm.crownSize,
      leavesFrom: crownHeight - HANGS_BELOW_CROWN * palm.size * palm.crownSize,
      leavesTo: crownHeight + fronds.length * palm.size * palm.crownSize,
      crownsMeet: 'high roof',
    });
    trunksByKind[palm.kind].palms.push(palm.matrix);
    trunksByKind[palm.kind].tints.push(barkTint(spot.x, spot.z));
    hearts.push([palm.crown.x, palm.crown.y, palm.crown.z]);
    crowns.push({
      x: palm.crown.x,
      z: palm.crown.z,
      reach: fronds.length * palm.size * palm.crownSize,
      kind: 'palm',
      foot: { x: spot.x, z: spot.z, radius: palmsConfig.footRadius * palm.size },
    });
    const frondsBefore = frondMesh.count;
    growFronds(itsRandom, dependencies.addedFrondsRandom, palm, frondMesh);
    frondsOfEach.push(frondMesh.count - frondsBefore);
    palms.push(palm);
  });
  turnedOffTheTrunks(frondMesh, palms, frondsOfEach);

  const standing = spots.filter((spot) => !spot.isLeftOut);
  const youngPlantings: YoungPlanting[] = [
    {
      ...young,
      random: dependencies.youngRandom,
      under: standing.filter((spot) => !spot.isAway),
      larger: 1,
    },
    {
      ...away.young,
      random: dependencies.awayRandom,
      under: standing.filter((spot) => spot.isAway),
    },
  ];
  for (const planting of youngPlantings) {
    for (const spot of findYoungSpots(dependencies, standing, planting)) {
      growYoungFronds(planting.random, spot, planting.larger, frondMesh);
      frondsOfEach.push(palmsConfig.young.fronds);
    }
  }

  const maySeaReach = (x: number, y: number, z: number) =>
    y <= dependencies.seaReach.clearAbove(x, z);
  for (const kind of TRUNK_KINDS) {
    const { closeUpShape, shape, simplerShape, palms: ofThisKind, tints } = trunksByKind[kind];
    if (ofThisKind.length === 0) continue;

    const mesh = new InstancedMesh(shape, barkMaterial, ofThisKind.length);
    mesh.name = 'palmTrunk';
    ofThisKind.forEach((palm, i) => {
      mesh.setMatrixAt(i, palm);
      mesh.setColorAt(i, tints[i]);
    });
    mesh.castShadow = true;
    mesh.customDepthMaterial = trunkShadowMaterial;
    // (a trunk under the canopy is in its shade: taking none, the palms' trunks stood out
    // "overly bright" there, Ryan, 7 December 2026. They never had taken any.)
    mesh.receiveShadow = true;
    instanceCells.split(mesh, {
      kind: 'plants',
      plantByPlant: { maySeaReach },
      reach: trunksReach,
      simpler: { shape: simplerShape, beyond: simplerBeyond },
      closeUp: { shape: closeUpShape, within: palmsConfig.closeUpWithin },
    });
  }
  frondMesh.name = 'palmFronds';
  frondMesh.castShadow = true;
  frondMesh.customDepthMaterial = frondShadowMaterial;
  instanceCells.split(frondMesh, {
    kind: 'plants',
    plantByPlant: { maySeaReach, instancesOfEach: frondsOfEach },
    reach,
    simpler: { shape: frondShapeAcrossTheLagoon, beyond: acrossTheLagoonBeyond },
    farther: { shape: farthestFrondShape, beyond: palmsConfig.onTheFarShoreBeyond },
    closeUp: { shape: frondShape, within: simplerBeyond },
  });

  return { barkPicture, crowns, hearts };
}
