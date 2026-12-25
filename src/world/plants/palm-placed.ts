import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { FULL_TURN, lengthOfSides } from '../../core/maths';
import { type Random, amount, ofItsOwn } from '../../core/random';
import type { PalmSpot } from './palm-spots';
import { type CrownForm, frondsConfig } from './palm-fronds-config';
import { type KindChance, palmsConfig, type TrunkConfig, type TrunkKind } from './palms-config';

// One palm on its spot: its kind, its size, how it leans and turns, and its crown's form.

/** One palm, placed: what its fronds need to know of it. */
export interface Palm {
  kind: TrunkKind;
  trunk: TrunkConfig;
  /** Where it stands, how it is turned and how big it is. */
  matrix: Matrix4;
  size: number;
  /** Where its fronds spring from. */
  crown: Vector3;
  crownSize: number;
  form: CrownForm;
  /** Where between the least and the most its crown is worn, 0 to 1 (palm-fronds-config.ts, `CrownForm`). */
  wear: number;
}

/** A share that, added again and again, falls furthest from where it fell before. */
const GOLDEN_SHARE = 0.618;

function chooseKind(chance: number, kinds: readonly KindChance[]): TrunkKind {
  const choice = kinds.find(({ below }) => chance < below);
  if (choice === undefined) throw new Error('the kinds of palm do not cover every chance');
  return choice.kind;
}

/** A palm on its spot: its kind, size and lean. `index` is its place among all the palms. */
function placePalm(random: Random, spot: PalmSpot, index: number, form: CrownForm): Palm {
  const { away, ages } = palmsConfig;
  const isOnBeach = spot.ground < palmsConfig.beachBelow;
  const kindsHere = isOnBeach ? palmsConfig.kindsOnTheBeach : palmsConfig.kindsInland;
  const kind = chooseKind(random(), spot.isAway ? away.kinds : kindsHere);
  const trunk: TrunkConfig = palmsConfig.trunks[kind];
  let yaw = random() * FULL_TURN;
  const size = amount(random, trunk.size);
  const age = ofItsOwn(spot.x, spot.z, 7) < ages.share ? ages.old : ages.others;
  const taller = spot.isAway
    ? amount(random, away.taller)
    : age.taller.least + ofItsOwn(spot.x, spot.z, 8) * age.taller.spread;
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
    (trunk.top[1] - frondsConfig.belowTop) * size * taller,
    0,
  )
    .applyQuaternion(turn)
    .add(foot);
  // (a share of the palm's size, as all of a palm is: so what of its size the crown does not
  // follow is divided out of it)
  const crownSize =
    ('always' in trunk.crown ? trunk.crown.always : amount(random, trunk.crown)) *
    (spot.isAway ? 1 : age.crown) *
    size ** (ages.crownFollowsSize - 1);
  return { kind, trunk, matrix, size, crown, crownSize, form, wear: random() };
}

/** Which of a clump's palms one is, by its place among all of them: 0 for its first, and for one by itself. */
const placeInItsClump = (spots: readonly PalmSpot[], { leansFrom }: PalmSpot, index: number) =>
  leansFrom === null
    ? 0
    : 1 + spots.slice(0, index).filter((other) => other.leansFrom === leansFrom).length;

/**
 * The form of each palm's crown, by its place in its clump: from each palm of one to the next so
 * far through the forms that no two next to each other have the same.
 */
export function formsOf(spots: readonly PalmSpot[]): CrownForm[] {
  const { forms } = frondsConfig;
  return spots.map((spot, index) => {
    const { x, z } = spot.leansFrom ?? spot;
    let left = (ofItsOwn(x, z, 5) + placeInItsClump(spots, spot, index) * GOLDEN_SHARE) % 1;
    return forms.find(({ share }) => (left -= share) < 0) ?? forms[0];
  });
}

/** A place on a trunk's line, by how far along it is: a curve from its foot, drawn towards `bend`, to its top. */
export function onTheTrunk({ trunk, matrix }: Palm, along: number): Vector3 {
  const at = (axis: 0 | 1) =>
    (1 - along) ** 2 * trunk.foot[axis] +
    2 * along * (1 - along) * trunk.bend[axis] +
    along ** 2 * trunk.top[axis];
  return new Vector3(at(0), at(1), 0).applyMatrix4(matrix);
}

// How a grown palm stands, for the room it takes (standing-room.ts), as shares of its size: how
// far its swollen foot reaches, how much of its fronds' length its crown reaches level, and how
// far below the crown's middle its lowest fronds hang.
const FOOT_REACH = 0.34;
const CROWN_SHARE = 0.71;
const HANGS_BELOW_CROWN = 2.6;

/** The room a grown palm takes among the other plants. */
export function roomOf({ size, crown, crownSize }: Palm, spot: PalmSpot) {
  const { length } = frondsConfig;
  const crownHeight = crown.y - spot.ground;
  return {
    x: spot.x,
    z: spot.z,
    storey: 'tree' as const,
    wood: FOOT_REACH * size,
    crown: CROWN_SHARE * length * size * crownSize,
    leavesFrom: crownHeight - HANGS_BELOW_CROWN * size * crownSize,
    leavesTo: crownHeight + length * size * crownSize,
    crownsMeet: 'high roof' as const,
  };
}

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

/** Returns what places a palm clear of the trunks of those it has placed before. */
export function placingClearOfEachOther() {
  // (each palm's trunk as a line from its foot to its crown: no two may cross)
  const trunkLines: { foot: Vector3; crown: Vector3 }[] = [];
  return (random: Random, spot: PalmSpot, index: number, form: CrownForm): Palm => {
    const foot = new Vector3(spot.x, spot.ground, spot.z);
    const crossesAnother = ({ crown }: Palm): boolean =>
      trunkLines.some((other) => comeTooNear(foot, crown, other.foot, other.crown));
    let palm = placePalm(random, spot, index, form);
    // One that would lean through another is given another lean, a few times over.
    for (let again = 0; again < LEANS_TRIED && crossesAnother(palm); again++) {
      palm = placePalm(random, spot, index, form);
    }
    if (!spot.isLeftOut) trunkLines.push({ foot, crown: palm.crown });
    return palm;
  };
}
