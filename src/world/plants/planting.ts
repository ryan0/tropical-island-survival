import { Color, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { FULL_TURN, lengthOfSides, type Rgb } from '../../core/maths';
import type { Random } from '../../core/random';
import type { IsletZones } from '../islet-zones';
import type { GroundHeight, Landmarks, Point } from '../landmarks';
import { spotBeside } from '../placing';
import type { IsInRock } from '../rocks/rocks';
import type { StandingRoom } from '../standing-room';
import type { TouchingThing } from '../touch-shades/touch-shades';
import type { Crown } from '../tree-cover-map';
import type { FarShapes } from './far-shapes';
import { GROUND_IN_A_MODEL } from './ground-in-a-model';
import { CROWN_SHARE_OF_REACH, isOffGround, type Spot } from './growing-places';
import { addTo, handOver, meshesOf, type KindMesh, type MeshesDrawnBy } from './kind-meshes';
import { footprintOf, laidOnTheGround, type Footprint } from './laid-on-the-ground';
import { castByItsHealth, type HealthDiffers } from './plant-health';
import type { PlantKind, PlantKindName } from './plant-kind';
import type { PlantModel } from './plant-models';
import { looksConfig } from './looks/looks-config';
import { plantsConfig, type PlantKindConfig } from './plants-config';

// How a kind is planted: spots are tried on the ring of land, or by others of its group; its own
// rule says how large one is there, if any; the register of standing room says whether there is
// room for it; and it is turned, leaned, coloured, and written down in all that will ask about it.

/** A long thing that lies on the ground is asked for room at these shares of its length, and keeps this far from wood (m). */
const ALONG_A_LYING_THING = [0.08, 0.3, 0.5, 0.7, 0.92];
const LYING_THINGS_CLEAR_OF_WOOD = 0.1;

/** How unequal the groups of a kind that gathers are: at 1 each draws as many as the next; higher, the first of them more. */
const SOME_GATHER_MORE = 1.7;

/** How a kind varies in its form if its settings do not say (plants-config.ts, `variesInForm`). */
const AS_MOST_KINDS_VARY = { leans: 0.06, across: [0.85, 1.15], tall: [0.8, 1.15] } as const;

/** How far a model reaches from its foot, level, at size 1. */
function levelReachOf(model: PlantModel): number {
  if (model.extent !== undefined) return model.extent.level;
  model.full.computeBoundingBox();
  const box = model.full.boundingBox;
  if (box === null) return 0;
  return Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z);
}

/** How high a kind's model stands (m), as it is drawn from far off. */
function heightOf(model: PlantModel): number {
  if (model.extent !== undefined) return model.extent.highestFromAfar;
  const shape = model.simpler ?? model.full;
  shape.computeBoundingBox();
  return shape.boundingBox?.max.y ?? 0;
}

/** A plant stands clear of rock by this much, for each of its size (m). */
const CLEAR_OF_ROCK = 0.3;

type ForSomeKinds<Setting> = Partial<Record<PlantKindName, Setting>>;

/** One of the things given, some of them far oftener than others, so that the groups are of every size. */
const oneToStandBy = (things: readonly Point[], random: Random): Point =>
  things[Math.floor(random() ** SOME_GATHER_MORE * things.length)];

/** How a kind stands from afar: its colour there, for each of its own, and how high its model stands (m). */
interface FromAfar {
  colour: Rgb;
  top: number;
}

/** One that has been planted, for those that keep their distance from it or gather by it. */
interface Standing extends Point {
  size: number;
}

/** A kind while it is being planted. */
interface Growing {
  kind: PlantKind;
  config: PlantKindConfig;
  /** The kind's own stream: the spots tried, its rule and its colours draw from it, in that order. */
  random: Random;
  meshes: KindMesh[];
  /** How far its leaves reach from its foot, for one of size 1 (m). */
  reach: number;
  clearOfPaths: number;
  /** For what lies along the ground: its model's own length and breadth. */
  lies: Footprint | null;
  /** For a kind that is seen from afar. */
  fromAfar: FromAfar | null;
  healthDiffers: HealthDiffers | undefined;
  standing: Standing[];
  /** What the next of it may come up beside: those that found a spot of their own. */
  gathersBy: Point[];
}

export interface PlantingDependencies extends MeshesDrawnBy {
  /** A stream of its own for each kind's places, by the kind's name. (Their shapes come from streams of their own.) */
  randomFor: (kind: string) => Random;
  /** What stands where: each plant asks it for room, and is written down in it. */
  standingRoom: StandingRoom;
  groundHeight: GroundHeight;
  landmarks: Landmarks;
  /** Where a spot lies on the ring of land: the plants grow in belts that follow its shores. */
  isletZones: IsletZones;
  /** Whether a point is inside a rock or within `margin` of one. */
  isInRock: IsInRock;
}

/** What is written down of the plants as they are planted. */
export interface PlantsWrittenDown {
  crowns: Crown[];
  touching: TouchingThing[];
  farShapes: FarShapes;
}

/** Returns what plants all of a kind. */
export function createPlanting(
  dependencies: PlantingDependencies,
  { crowns, touching, farShapes }: PlantsWrittenDown,
): (kind: PlantKind) => void {
  const { randomFor, standingRoom, groundHeight, landmarks, isletZones, isInRock } = dependencies;
  /** Where those of each kind stand that have been planted so far. */
  const standingOf = new Map<string, Standing[]>();

  // (the one being planted)
  const turn = new Quaternion();
  const tilt = new Euler();
  const scale = new Vector3();
  const position = new Vector3();
  const colour = new Color();
  const barkColour = new Color();
  const colourFromAfar = new Color();
  const spot: Spot = {
    x: 0,
    z: 0,
    height: 0,
    behindOcean: 0,
    behindLagoon: 0,
    exposure: 0,
    grove: 0,
    isInAGroup: false,
  };

  function begun(kind: PlantKind): Growing {
    const { name, parts } = kind;
    const config: PlantKindConfig = plantsConfig.kinds[name];
    const { gathers, stands } = config;
    const { model } = parts[0];
    const standing: Standing[] = [];
    standingOf.set(name, standing);
    const { underfoot, waistHighAndOver } = plantsConfig.clearOfPaths;
    const fromAfar = (plantsConfig.fromAfar.colours as ForSomeKinds<Rgb>)[name];
    return {
      kind,
      config,
      random: randomFor(name),
      meshes: meshesOf(kind, config.count),
      reach: levelReachOf(model),
      clearOfPaths:
        stands === undefined || stands.storey === 'ground' ? underfoot : waistHighAndOver,
      lies: config.liesOnTheGround === true ? footprintOf(model.full) : null,
      fromAfar: fromAfar === undefined ? null : { colour: fromAfar, top: heightOf(model) },
      healthDiffers: (looksConfig.healthDiffers as ForSomeKinds<HealthDiffers>)[name],
      standing,
      gathersBy: gathers?.beside?.flatMap((beside) => standingOf.get(beside) ?? []) ?? [],
    };
  }

  /** A spot tried for the next of a kind, or null for one where none of it may stand. */
  function spotTriedFor({ kind, config, random, clearOfPaths, ...growing }: Growing): Spot | null {
    const { gathers } = config;
    const besideAnother =
      gathers === undefined || growing.standing.length < gathers.groups
        ? null
        : spotBeside(random, oneToStandBy(growing.gathersBy, random), [0, gathers.within]);
    const { x, z } = besideAnother ?? landmarks.ringPoint(random, kind.triedBetween);
    const height = groundHeight(x, z);
    const isNearHut =
      lengthOfSides(x - landmarks.hut.x, z - landmarks.hut.z) < plantsConfig.clearOfHut;
    if (isNearHut || landmarks.pathDistance(x, z) < clearOfPaths) return null;
    // (most tries land in the sea or on the beach: where one lies on the ring is worked out only
    // for those on ground the kind grows on)
    if (isOffGround(height, config.ground)) return null;
    spot.x = x;
    spot.z = z;
    spot.height = height;
    spot.behindOcean = isletZones.behindOceanBeach(x, z);
    spot.behindLagoon = isletZones.behindLagoonBeach(x, z);
    spot.exposure = isletZones.exposure(x, z);
    spot.grove = isletZones.grove(x, z);
    spot.isInAGroup = besideAnother !== null;
    return spot;
  }

  /** The room one of that size asks for among what stands already; null for what merely lies on the ground. */
  function roomAskedFor({ config: { stands }, reach }: Growing, { x, z }: Spot, size: number) {
    if (stands === undefined) return null;
    return {
      x,
      z,
      storey: stands.storey,
      wood: stands.wood * size,
      crown: reach * size,
      leavesFrom: stands.leaves[0] * size,
      leavesTo: stands.leaves[1] * size,
      creeps: stands.creeps,
      crownsMeet: stands.crownsMeet,
    };
  }

  function isTooNearItsOwn({ config: { apart }, standing }: Growing, { x, z }: Spot, size: number) {
    if (apart === undefined) return false;
    return standing.some(
      (other) => lengthOfSides(other.x - x, other.z - z) < (apart * (other.size + size)) / 2,
    );
  }

  /** How a long thing is turned that lies along the shore, or off it by up to `off` (radians): `chance` is from 0 to 1. */
  function alongTheShore(x: number, z: number, off: number, chance: number): number {
    const risesInX = groundHeight(x + 1, z) - groundHeight(x - 1, z);
    const risesInZ = groundHeight(x, z + 1) - groundHeight(x, z - 1);
    // (either end first: the first half of the chances one way round, the second the other)
    const [endFirst, share] = chance < 0.5 ? [0, chance * 2] : [Math.PI, chance * 2 - 1];
    return Math.atan2(-risesInX, -risesInZ) + endFirst + (share * 2 - 1) * off;
  }

  /**
   * Turns and leans one, gives it its form, and sets it on the ground. False if it lies on ground
   * that curves away from under it.
   */
  function setDown({ config, random, lies }: Growing, { x, z, height }: Spot, size: number) {
    // (as many numbers drawn whatever the kind: so that a kind given a form of its own moves
    // no other plant, and none of its own)
    const { leans, across, tall } = config.variesInForm ?? AS_MOST_KINDS_VARY;
    tilt.set(
      (random() - 0.5) * 2 * leans,
      random() * FULL_TURN,
      (random() - 0.5) * 2 * leans,
      'XYZ',
    );
    scale.set(
      size * (across[0] + random() * (across[1] - across[0])),
      size * (tall[0] + random() * (tall[1] - tall[0])),
      size * (across[0] + random() * (across[1] - across[0])),
    );
    position.set(x, height - GROUND_IN_A_MODEL * size, z);
    if (config.liesAlongTheShore !== undefined) {
      tilt.y = alongTheShore(x, z, config.liesAlongTheShore, tilt.y / FULL_TURN);
    }
    let isOnLevelGround = true;
    if (lies !== null) {
      const lying = laidOnTheGround(lies, x, z, tilt.y, scale.x, scale.z, groundHeight);
      // (turned first, then tilted about its own length and breadth)
      tilt.set(lying.roll, tilt.y, lying.pitch, 'YZX');
      position.y = lying.height - GROUND_IN_A_MODEL * size;
      isOnLevelGround = lying.groundCurvesBy <= plantsConfig.lyingThings.groundCurvesAtMost;
    }
    turn.setFromEuler(tilt);
    return isOnLevelGround;
  }

  function chooseColours({ kind, random, healthDiffers }: Growing, { x, z }: Spot): void {
    kind.chooseColour(colour, random);
    barkColour.copy(colour);
    if (healthDiffers !== undefined) castByItsHealth(colour, healthDiffers, x, z);
  }

  /**
   * Whether a long thing lies through a bush, a trunk or a log: its middle had room, and its ends
   * "come up through the bush's leaves", "run straight into" a trunk.
   */
  function liesThroughSomething({ config, lies }: Growing, { x, z }: Spot): boolean {
    if (lies === null || config.keepsItsLengthClear !== true) return false;
    const cos = Math.cos(tilt.y);
    const sin = Math.sin(tilt.y);
    return ALONG_A_LYING_THING.some((share) => {
      const along = (lies.from + (lies.to - lies.from) * share) * scale.x;
      return standingRoom.isTakenAt(x + along * cos, z - along * sin, LYING_THINGS_CLEAR_OF_WOOD);
    });
  }

  /** Writes down where one touches the ground, for the dark there. */
  function writeDownItsTouch(meshes: readonly KindMesh[], size: number): void {
    // (its last part is what is at the ground: its first is its leaves)
    const atTheGround = meshes.filter((each) => each.takes(size)).pop();
    if (atTheGround === undefined) return;
    const { model, grown } = atTheGround;
    touching.push({
      shape: model.full,
      matrix: new Matrix4().compose(position, turn, scale.clone().divideScalar(grown)),
      groundAt: GROUND_IN_A_MODEL * grown,
    });
  }

  /** What stands for one beyond where it is shown as itself: a mound, and under a tree's its trunk. */
  function standFromAfar(growing: Growing, { x, z }: Spot, { colour: cast, top }: FromAfar): void {
    const { config, reach } = growing;
    const { trunk, mound } = plantsConfig.fromAfar;
    const shownBeyond = config.shownWithin;
    const leavesBegin = (config.stands?.leaves[0] ?? 0) * scale.y;
    if (leavesBegin > trunk.underLeavesFrom) {
      farShapes.add({
        x,
        z,
        from: position.y,
        to: position.y + leavesBegin + trunk.intoItsLeaves,
        reach: trunk.reach * scale.y,
        colour: colourFromAfar.setRGB(...trunk.colour),
        shownBeyond,
      });
    }
    farShapes.add({
      x,
      z,
      from: position.y + leavesBegin,
      to: position.y + top * scale.y * mound.height,
      reach: ((CROWN_SHARE_OF_REACH * reach * (scale.x + scale.z)) / 2) * mound.reach,
      colour: colourFromAfar.setRGB(colour.r * cast[0], colour.g * cast[1], colour.b * cast[2]),
      shownBeyond,
    });
  }

  function writeDownItsCrown({ kind, config, reach }: Growing, { x, z }: Spot, size: number): void {
    if (kind.crownKind === undefined) return;
    const { stands } = config;
    crowns.push({
      x,
      z,
      reach: CROWN_SHARE_OF_REACH * reach * size,
      kind: kind.crownKind,
      // (a tree's trunk marks the ground at its foot: tree-cover-map.ts)
      foot:
        kind.crownKind === 'tree' && stands !== undefined
          ? { x, z, radius: stands.wood * size }
          : undefined,
    });
  }

  return (kind) => {
    const growing = begun(kind);
    const { config, random, meshes, standing, gathersBy } = growing;
    for (let tried = 0; tried < config.tries && standing.length < config.count; tried++) {
      if (spotTriedFor(growing) === null) continue;
      const size = kind.sizeAt(spot, random);
      if (size === 0) continue;
      const { x, z } = spot;
      const room = roomAskedFor(growing, spot, size);
      const isTaken = room === null ? standingRoom.isTakenAt(x, z) : !standingRoom.hasRoomFor(room);
      if (isTaken || isTooNearItsOwn(growing, spot, size)) continue;

      const isOnLevelGround = setDown(growing, spot, size);
      chooseColours(growing, spot);
      // Checked last, after every random draw, so that the other plants do not move.
      if (isInRock(x, z, CLEAR_OF_ROCK * size) || !isOnLevelGround) continue;
      if (liesThroughSomething(growing, spot)) continue;

      if (config.touchesTheGround === true) writeDownItsTouch(meshes, size);
      if (growing.fromAfar !== null) standFromAfar(growing, spot, growing.fromAfar);
      addTo(meshes, size, { position, turn, scale }, colour, barkColour);
      writeDownItsCrown(growing, spot, size);
      if (room !== null) standingRoom.take(room);
      standing.push({ x, z, size });
      if (!spot.isInAGroup) gathersBy.push({ x, z });
    }
    for (const each of meshes) handOver(each, config, dependencies);
  };
}
