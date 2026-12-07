import type { BufferGeometry } from 'three';
import { FULL_TURN, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import { addBladeCrown, type BladeCrown } from './blade-crowns';
import type { AtlasRegion } from './leaf-atlas';
import { addLeafMass, type LeafMass, type SprigPlace } from './leaf-masses';
import {
  addBallTriangles,
  createTriangles,
  type ShapeLevels,
  type Corner,
  type Shade,
  type Shut,
  type Triangles,
} from './plant-triangles';

// A plant shape collects the triangles of one kind of plant, part by part (a dark core, a mass of
// leaves, a stem, a crown of blades), and writes each part twice: in full, and thinned out for
// the simpler shape drawn for plants further away. Building both at once from the same random
// numbers is what makes the two the same plant.

/** One kind of plant, in full and as it is drawn further away. */
export interface PlantModel {
  full: BufferGeometry;
  /** For plants further away; null for a kind that has only the one shape. */
  simpler: BufferGeometry | null;
  /** For the few within some metres, of a kind a player comes within arm's length of. */
  closeUp?: BufferGeometry;
  /**
   * For a kind whose sprigs are drawn as their own leaves for the nearest of them
   * (near-instances.ts): where each sprig is in the model.
   */
  sprigs?: readonly SprigPlace[];
}

/** The dark heart of a bush: a plain ball that stops you seeing through it. */
export interface DarkCore {
  centre: Triple;
  radius: number;
  halfHeight: number;
  segments: number;
  rings: number;
}

/** A stem from one point to another: five-sided, or of as many sides as it says. */
export interface Stem {
  from: Triple;
  to: Triple;
  fromRadius: number;
  toRadius: number;
  /** Where along the bark picture it starts. */
  barkStart: number;
  /** How bright its bark is beside the plant's leaves, or its colour: 1 if left out. */
  shade?: Shade;
  /** A trunk thick enough to be walked up to wants more sides than a twig's five. */
  sides?: number;
  /**
   * Which of the plant's shapes it is part of: all of them unless it says. A thing made of many
   * thin stems (a cone of roots) has them bent and round near to, and few and straight from afar.
   */
  drawnIn?: 'the nearer shapes' | 'the simpler shape';
  /**
   * For a twig that is there only close up: it is part of the shape for close up alone, and
   * shut it is a point here (its tip), so that it grows out as the eye comes near
   * (plant-triangles.ts, `addOpening`).
   */
  opensFrom?: Triple;
  /**
   * How much of the bark picture's length it takes: the usual three tenths show its bands, which
   * a smooth-barked trunk wants next to none of.
   */
  barkSpan?: number;
  /**
   * For a stem with bark of its own picture, laid again and again: how many times the picture
   * goes round it. Left out, every side reads the same strip, as the leaf atlas's bark wants.
   */
  barkRound?: number;
  /**
   * The way the wood runs at each end of the stem (at a bend, half way between the stem before
   * and this one). A stem's ends are level rings: one that leans far over is then flattened to
   * a blade, unless each ring is drawn out along the lean by as much as the lean flattens it.
   * Left out, the rings are round, as an upright stem's should be.
   */
  runs?: { atFoot: Triple; atTop: Triple };
}

export interface PlantShape {
  addDarkCore(core: DarkCore): void;
  /**
   * `placedBy` is a stream of random numbers of its own for the mass's sprigs, in place of the
   * shape's: for a part added to a kind since, so that every shape made after it stays as it was.
   */
  addLeafMass(mass: LeafMass, placedBy?: Random): SprigPlace[];
  addStem(stem: Stem): void;
  addBladeCrown(crown: BladeCrown): void;
  /** For a part that is none of these (a flower's petals): `draw` adds its triangles, once to each of the plant's shapes. */
  addToEveryShape(draw: (triangles: Triangles) => void): void;
  model(): PlantModel;
}

export interface PlantShapeOptions {
  /** Drawn with the leaf atlas: each part's texture coordinates land in its region of it. */
  inLeafAtlas: boolean;
  /**
   * A kind a player comes within arm's length of has a third shape, drawn for the few of it
   * within some metres: its sprigs are cups of leaves and not flat cards, and there are more of
   * them, so that the plant is not seen through.
   */
  hasCloseUp?: boolean;
}

function addDarkCore(
  { full, simpler, closeUp }: ShapeLevels,
  { centre: [cx, cy, cz], radius, halfHeight, segments, rings }: DarkCore,
  region: AtlasRegion | undefined,
): void {
  const corners: Corner[] = [];
  for (let ring = 0; ring <= rings; ring++) {
    for (let segment = 0; segment <= segments; segment++) {
      const th = (segment / segments) * FULL_TURN;
      const ph = (ring / rings) * Math.PI;
      const nx = Math.sin(ph) * Math.cos(th);
      const ny = Math.cos(ph);
      const nz = Math.sin(ph) * Math.sin(th);
      corners.push([
        cx + nx * radius,
        cy + ny * halfHeight,
        cz + nz * radius,
        (segment / segments) * 2,
        (ring / rings) * 2,
        nx,
        ny * 0.6 + 0.4,
        nz,
      ]);
    }
  }
  addBallTriangles(corners, segments, rings, (a, b, c) => {
    full.add(a, b, c, region);
    simpler.add(a, b, c, region);
    closeUp?.add(a, b, c, region);
  });
}

/** No stem's ring is drawn out by more than this, however far it leans. */
const MOST_DRAWN_OUT = 2.6;

/**
 * A point of a level ring, moved out along the way its stem leans by as much as the lean
 * flattens the stem: seen square to the stem, the ring is then round.
 */
function drawnOutAlongTheLean(x: number, z: number, runs: Triple | undefined): [number, number] {
  if (runs === undefined) return [x, z];
  const level = Math.hypot(runs[0], runs[2]);
  const length = Math.hypot(level, runs[1]);
  if (level < 1e-6 || length < 1e-6) return [x, z];
  const drawnOut = Math.min(MOST_DRAWN_OUT, length / Math.max(Math.abs(runs[1]), 1e-6));
  const leanX = runs[0] / level;
  const leanZ = runs[2] / level;
  const alongTheLean = (x * leanX + z * leanZ) * (drawnOut - 1);
  return [x + leanX * alongTheLean, z + leanZ * alongTheLean];
}

/**
 * The way a stem's side faces at a point of its ring: level and out, tipped up a little, for an
 * upright stem; square to the way the wood runs, for one whose run is given. (Lit as if it stood
 * upright, a limb that leans far over was bright along its underside.)
 */
function facingOutFrom(cos: number, sin: number, runs: Triple | undefined): Triple {
  if (runs === undefined) return [cos, 0.2, sin];
  const length = Math.hypot(runs[0], runs[1], runs[2]) || 1;
  const alongIt = (cos * runs[0] + sin * runs[2]) / length;
  return [
    cos - (alongIt * runs[0]) / length,
    -(alongIt * runs[1]) / length,
    sin - (alongIt * runs[2]) / length,
  ];
}

function addStem(
  { full, simpler, closeUp }: ShapeLevels,
  stem: Stem,
  region: AtlasRegion | undefined,
): void {
  const { from, to, fromRadius: r0, toRadius: r1, barkStart: v, shade = 1, sides = 5 } = stem;
  const span = stem.barkSpan ?? 0.3;
  const [x0, y0, z0] = from;
  const [x1, y1, z1] = to;
  const turn = FULL_TURN / sides;
  for (let side = 0; side < sides; side++) {
    // (the next side's first angle worked out the same way, to the last bit: worked out as this
    // side's plus a turn, the two differed by a hair and the sky sparkled through the join)
    const a0 = side * turn;
    const a1 = (side + 1) * turn;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    const { barkRound, runs } = stem;
    const u0 = barkRound === undefined ? 0.1 : (side / sides) * barkRound;
    const u1 = barkRound === undefined ? 0.2 : ((side + 1) / sides) * barkRound;
    const [fx0, fz0] = drawnOutAlongTheLean(c0 * r0, s0 * r0, runs?.atFoot);
    const [fx1, fz1] = drawnOutAlongTheLean(c1 * r0, s1 * r0, runs?.atFoot);
    const [tx0, tz0] = drawnOutAlongTheLean(c0 * r1, s0 * r1, runs?.atTop);
    const [tx1, tz1] = drawnOutAlongTheLean(c1 * r1, s1 * r1, runs?.atTop);
    const foot0: Corner = [
      x0 + fx0,
      y0,
      z0 + fz0,
      u0,
      v,
      ...facingOutFrom(c0, s0, runs?.atFoot),
      shade,
    ];
    const foot1: Corner = [
      x0 + fx1,
      y0,
      z0 + fz1,
      u1,
      v,
      ...facingOutFrom(c1, s1, runs?.atFoot),
      shade,
    ];
    const top1: Corner = [
      x1 + tx1,
      y1,
      z1 + tz1,
      u1,
      v + span,
      ...facingOutFrom(c1, s1, runs?.atTop),
      shade,
    ];
    const top0: Corner = [
      x1 + tx0,
      y1,
      z1 + tz0,
      u0,
      v + span,
      ...facingOutFrom(c0, s0, runs?.atTop),
      shade,
    ];
    if (stem.opensFrom !== undefined) {
      const gone: Shut = [...stem.opensFrom, 0, 1, 0];
      closeUp?.addOpening(foot0, foot1, top1, region, gone, gone, gone);
      closeUp?.addOpening(foot0, top1, top0, region, gone, gone, gone);
      continue;
    }
    const levels =
      stem.drawnIn === undefined
        ? [full, simpler, closeUp]
        : stem.drawnIn === 'the simpler shape'
          ? [simpler]
          : [full, closeUp];
    for (const level of levels) {
      level?.add(foot0, foot1, top1, region);
      level?.add(foot0, top1, top0, region);
    }
  }
}

/** `random` places the sprigs and the blades. */
export function createPlantShape(
  random: Random,
  { inLeafAtlas, hasCloseUp = false }: PlantShapeOptions,
): PlantShape {
  const levels: ShapeLevels = {
    full: createTriangles(),
    simpler: createTriangles(),
    closeUp: hasCloseUp ? createTriangles() : null,
  };
  const inAtlas = (region: AtlasRegion) => (inLeafAtlas ? region : undefined);

  return {
    addDarkCore: (core) => {
      addDarkCore(levels, core, inAtlas('core'));
    },
    addLeafMass: (mass, placedBy = random) => addLeafMass(levels, placedBy, mass, inAtlas('leaf')),
    addStem: (stem) => {
      addStem(levels, stem, inAtlas('bark'));
    },
    addBladeCrown: (crown) => {
      addBladeCrown(levels, random, crown);
    },
    addToEveryShape: (draw) => {
      draw(levels.full);
      draw(levels.simpler);
      if (levels.closeUp !== null) draw(levels.closeUp);
    },
    model: () => ({
      full: levels.full.geometry(),
      simpler: levels.simpler.geometry(),
      closeUp: levels.closeUp?.geometry(),
    }),
  };
}
