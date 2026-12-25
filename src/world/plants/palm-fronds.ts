import {
  type BufferGeometry,
  Color,
  Euler,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { FULL_TURN, lengthOfSides, mix, smoothstep } from '../../core/maths';
import { type Random, amount, ofItsOwn } from '../../core/random';
import { onTheTrunk, type Palm } from './palm-placed';
import type { PalmSpot } from './palm-spots';
import { frondsConfig } from './palm-fronds-config';
import { palmsConfig } from './palms-config';

// A palm's crown, frond by frond.

/** An instanced mesh with room for so many fronds and none in it yet. */
export function createFrondMesh(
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

/** So many from the least to the most, by a number from 0 to 1. */
const soMany = ([least, most]: readonly [number, number], share: number) =>
  Math.min(most, least + Math.floor(share * (most - least + 1)));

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

/** Adds a palm's crown of fronds to the fronds' mesh; or, with none, only draws its random numbers. */
export function growFronds(
  palmsRandom: Random,
  addedRandom: Random,
  palm: Palm,
  frondMesh: InstancedMesh | null,
): void {
  const config = frondsConfig;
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
    const longer = amount(random, config.size);
    const archedBy = random() * byAge.arch.spread;
    const brightness = amount(random, config.brightness);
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

/** Adds a young palm's fronds to the fronds' mesh. */
export function growYoungFronds(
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
  const palmSize = (young.size.least + grown * young.size.spread) * larger;
  const firstTurn = random() * FULL_TURN;
  for (let f = 0; f < young.fronds; f++) {
    // (the middle fronds stand highest: the newest come up in the middle)
    const pitch = amount(random, young.pitch) * (0.75 + (0.5 * f) / young.fronds);
    const turn = firstTurn + f * 2.4 + (random() - 0.5) * 0.5;
    quaternion.setFromEuler(rotation.set((random() - 0.5) * 0.4, turn, pitch, 'YZX'));
    const size = palmSize * (0.8 + 0.4 * random());
    scale.set(size, size * amount(random, young.arch), size);
    matrix.compose(foot, quaternion, scale);
    const brightness = amount(random, young.brightness);
    colour.setRGB(
      brightness * young.tint[0],
      brightness * young.tint[1],
      brightness * young.tint[2],
    );
    addFrond(frondMesh, matrix, colour);
  }
}
