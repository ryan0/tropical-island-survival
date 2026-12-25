import type { BufferGeometry } from 'three';
import { FULL_TURN, mix, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import type { PlantModel } from './plant-shape';
import { createTriangles, type Corner, type Triangles } from './plant-triangles';
import { addStrapStem, createLeafRandom, IN_THE_PICTURE as LILYS_PICTURE } from './spider-lily';
import { coconut, coconutFromAfar } from './things-on-the-ground';

// A coconut that has sprouted where it fell (docs/ISLET.md, "the stages of the coconut"): the
// nut lying half in the sand, grey and split at one end, and out of that end a bare stalk with
// a sheaf of its first leaves at the top, knee to waist high. A seedling's leaves are not a
// palm's feathers: each is one undivided blade, folded lengthwise as a fan is, that parts into
// two points at its end (reference-photos/islet-plants/coconut-sprouted-nut-...-brunei.jpg).
// They wear the spider lily's stretch of leaf (pictures/crinum.webp), which is ribbed along its
// length as they are: no photograph of a seedling's leaf flat on was found that may be shipped.
// (As the lily's own straps, smooth and broad and springing from the nut itself, they were
// "plastic"; the folds are what makes a leaf of them.)

const SPROUT = {
  /** The stalk: how high it stands, and how thick it is at its foot and its top (m). */
  stalk: { height: 0.36, radius: [0.02, 0.013], sides: [6, 3], colour: [0.72, 0.6, 0.36] },
  /** So many leaves; of so many lengths, near the eye and further off; so many folds in each half. */
  leaves: 4,
  pieces: [7, 3],
  folds: [4, 1],
  /** From the first, which is the shortest and leans out furthest, to the last, upright in the middle. */
  length: [0.46, 0.86],
  width: [0.1, 0.15],
  leansOut: [0.62, 0.1],
  bendsOver: [0.55, 0.12],
  /** They leave the stalk between these shares of its height. */
  leavesTheStalk: [0.62, 1],
  /** Widest at this share of its length; from the second it is in two points, so far apart (in half-widths). */
  widestAt: 0.42,
  partsFrom: 0.6,
  pointsApart: 1.15,
  /** How deep its folds are, in the width of one; and how far each half is raised from the midrib. */
  foldDepth: 0.55,
  channel: 0.45,
  // (these multiply the lily's picture; the last leaf is green, the first yellow, and both go so at the tip)
  green: [1.42, 1.38, 1.1] as Triple,
  yellow: [1.75, 1.3, 0.66] as Triple,
  scorched: [0.62, 0.3, 0.2] as Triple,
  /** The first leaf is scorched from this share of its length. */
  scorchedFrom: 0.72,
  /** How much darker the bottom of a fold is than its top. */
  foldShade: 0.1,
  /**
   * A whole nut is this many times the nut's model, and is lifted this far (m): every plant is
   * set into the ground by eight hundredths of its size, as suits a tree's foot, and a nut set
   * so deep showed only its back.
   */
  nut: 0.19,
  // (and it is slimmer than a nut lately fallen, its husk shrunk, and lies a third in the sand:
  // as round as the model and sitting on the sand it was "an upright egg" with the leaves out
  // of its top)
  nutsGirth: 0.8,
  nutLifted: 0.03,
} as const;
/** The nut's model is this long from its middle to its stalk's end (things-on-the-ground.ts). */
const NUTS_HALF_LENGTH = 0.95;

const between = ([from, to]: readonly [number, number], share: number) => mix(from, to, share);

/** One colour turned into another by `share`, and made so many times as bright. */
function blendOf(from: Triple, to: Triple, share: number, light: number): Triple {
  return [
    light * mix(from[0], to[0], share),
    light * mix(from[1], to[1], share),
    light * mix(from[2], to[2], share),
  ];
}

/** How wide the blade is at a share of its length, before it parts: 0 to 1. */
function widthAt(along: number): number {
  const { widestAt } = SPROUT;
  return along < widestAt
    ? 0.12 + 0.88 * Math.sin(((along / widestAt) * Math.PI) / 2) ** 1.2
    : 1 - 0.35 * ((along - widestAt) / (1 - widestAt)) ** 1.6;
}

/**
 * One blade, from its foot at `up` on the stalk, leaning out the way `way`. `youth` is 0 for the
 * first leaf and 1 for the last.
 */
function addBlade(
  triangles: Triangles,
  random: Random,
  up: number,
  way: number,
  youth: number,
  isNear: boolean,
): void {
  const { partsFrom, pointsApart, foldDepth, channel, scorchedFrom } = SPROUT;
  const pieces = SPROUT.pieces[isNear ? 0 : 1];
  const folds = SPROUT.folds[isNear ? 0 : 1];
  const length = between(SPROUT.length, youth) * (0.88 + 0.24 * random());
  const halfWidth = 0.5 * between(SPROUT.width, youth) * (0.9 + 0.2 * random());
  const leansOut = between(SPROUT.leansOut, youth) + (random() - 0.5) * 0.16;
  const bendsOver = between(SPROUT.bendsOver, youth) * (0.7 + 0.6 * random());
  const light = 0.9 + 0.2 * random();
  const pointsPart = pointsApart * (0.6 + 0.8 * random());
  const [outX, outZ] = [Math.cos(way), Math.sin(way)];
  const [acrossX, acrossZ] = [-outZ, outX];
  const [alongFrom, alongTo] = LILYS_PICTURE.leafAlong;
  const [edge, otherEdge] = LILYS_PICTURE.leafAcross;

  let out = 0;
  let height = up;
  let previous: Corner[][] | null = null;
  for (let piece = 0; piece <= pieces; piece++) {
    const along = piece / pieces;
    const leans = leansOut + bendsOver * along ** 1.6;
    // The way its upper side faces: up, and in towards the stalk's top.
    const faces: Triple = [-Math.cos(leans) * outX, Math.sin(leans), -Math.cos(leans) * outZ];
    const parted = Math.max(0, (along - partsFrom) / (1 - partsFrom));
    const scorch = youth === 0 ? Math.max(0, (along - scorchedFrom) / (1 - scorchedFrom)) : 0;
    const colour = blendOf(
      blendOf(SPROUT.yellow, SPROUT.green, youth * (1 - 0.6 * along * along), 1),
      SPROUT.scorched,
      Math.min(1, scorch * 1.6),
      light,
    );
    // (each half's folds, from the midrib out: the lines along which it is folded, high and low by turns)
    const row: Corner[][] = [-1, 1].map((side) => {
      const outer = mix(widthAt(along), pointsPart, parted ** 1.3) * halfWidth;
      const inner = pointsPart * halfWidth * parted ** 1.1;
      return Array.from({ length: folds + 1 }, (_, line): Corner => {
        const share = line / folds;
        const lateral = mix(inner, outer, share);
        const isLow = line % 2 === 1;
        const deep = isNear ? (foldDepth * (outer - inner)) / folds : 0;
        const raised = channel * lateral * (1 - parted) + (isLow ? -deep : 0);
        const shade = isLow ? 1 - SPROUT.foldShade : 1 + SPROUT.foldShade * 0.5;
        return [
          outX * out + acrossX * lateral * side + faces[0] * raised,
          height + faces[1] * raised,
          outZ * out + acrossZ * lateral * side + faces[2] * raised,
          mix(alongFrom, alongTo, along),
          mix(edge, otherEdge, 0.5 + 0.5 * side * share),
          faces[0],
          faces[1],
          faces[2],
          [colour[0] * shade, colour[1] * shade, colour[2] * shade],
        ];
      });
    });
    if (previous !== null) {
      for (let half = 0; half < 2; half++) {
        for (let fold = 0; fold < folds; fold++) {
          // (each face of a fold is lit by itself, or the folds do not show. It is lit as if it leant
          // further back than it does: a leaf lets the light through, and one that stood with its
          // back to the sun was black, a dark blade on bright sand. And it is tilted little: at 0.19
          // every other fold had no light at all from a low sun, and the leaf was striped with black)
          const tilts = (fold % 2 === 0 ? 1 : -1) * (half === 0 ? -1 : 1) * (isNear ? 0.08 : 0);
          const facing = (corner: Corner): Corner => [
            corner[0],
            corner[1],
            corner[2],
            corner[3],
            corner[4],
            corner[5] * 0.2 + acrossX * tilts,
            corner[6] * 0.2 + 0.8,
            corner[7] * 0.2 + acrossZ * tilts,
            corner[8],
          ];
          const nearIn = facing(previous[half][fold]);
          const nearOut = facing(previous[half][fold + 1]);
          const farIn = facing(row[half][fold]);
          const farOut = facing(row[half][fold + 1]);
          triangles.add(nearIn, nearOut, farOut);
          triangles.add(nearIn, farOut, farIn);
        }
      }
    }
    previous = row;
    const step = length / pieces;
    const runs = leansOut + bendsOver * ((piece + 0.5) / pieces) ** 1.6;
    out += Math.sin(runs) * step;
    height += Math.cos(runs) * step;
  }
}

function sproutShape(random: Random, isNear: boolean): BufferGeometry {
  const triangles = createTriangles();
  const { stalk, leaves } = SPROUT;
  addStrapStem(
    triangles,
    [0, 0, 0],
    [0, stalk.height, 0],
    [stalk.radius[0], stalk.radius[1]],
    stalk.sides[isNear ? 0 : 1],
    [...stalk.colour],
  );
  const firstWay = random() * FULL_TURN;
  for (let leaf = 0; leaf < leaves; leaf++) {
    // (a palm's leaves come one on each side of the last, a little further round each time)
    const way = firstWay + leaf * (FULL_TURN * 0.42) + (random() - 0.5) * 0.5;
    const youth = leaf / (leaves - 1);
    addBlade(
      triangles,
      createLeafRandom(random),
      stalk.height * between(SPROUT.leavesTheStalk, youth) - 0.01,
      way,
      youth,
      isNear,
    );
  }
  return triangles.geometry();
}

/** A sprouted nut's sheaf of first leaves: near the eye and from further off. */
export function coconutSprout(createRandom: () => Random): PlantModel {
  return { full: sproutShape(createRandom(), true), simpler: sproutShape(createRandom(), false) };
}

/** The nut it grows from, lying beside the shoot with the end it hung by at the shoot's foot. */
export function sproutedNut(): PlantModel {
  const beside = (nut: BufferGeometry) =>
    nut
      .scale(SPROUT.nut, SPROUT.nut * SPROUT.nutsGirth, SPROUT.nut * SPROUT.nutsGirth)
      .translate(NUTS_HALF_LENGTH * SPROUT.nut - 0.015, SPROUT.nutLifted, 0);
  return { full: beside(coconut()), simpler: beside(coconutFromAfar()) };
}
