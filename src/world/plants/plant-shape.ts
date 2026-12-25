import type { BufferGeometry } from 'three';
import { FULL_TURN, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import { addBladeCrown, type BladeCrown } from './blade-crowns';
import { leverOf, type Bough } from './boughs';
import type { AtlasRegion } from './leaf-atlas';
import { addLeafMass, type LeafMass, type SprigPlace } from './leaf-masses';
import { addStem, type Stem } from './plant-stems';
import {
  addBallTriangles,
  createTriangles,
  type Corner,
  type ShapeLevels,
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
  /** For the furthest of a tall kind, seen from across the water. */
  farther?: BufferGeometry;
  /** For the few within some metres, of a kind a player comes within arm's length of. */
  closeUp?: BufferGeometry;
  /**
   * For a kind whose sprigs are drawn as their own leaves for the nearest of them
   * (near-instances.ts): where each sprig is in the model.
   */
  sprigs?: readonly SprigPlace[];
  /**
   * How far the full shape reaches from its foot, level, for the room it asks for, and how high
   * it stands from afar: measured from its corners if left out.
   */
  extent?: { level: number; highestFromAfar: number };
}

/** The dark heart of a bush: a plain ball that stops you seeing through it. */
export interface DarkCore {
  centre: Triple;
  radius: number;
  halfHeight: number;
  segments: number;
  rings: number;
  /** Whether it is left out of the simpler shape, which is seen from too far to see into. */
  notFromAfar?: boolean;
  /**
   * Whether it is in the simpler shape alone: from near enough to see between the leaves, a ball
   * behind them is seen for what it is ("black voids and flat olive slabs inside the hedge").
   */
  onlyFromAfar?: boolean;
  /** What its picture's colours are multiplied by: 1 if left out. */
  shade?: number;
  /**
   * Whether it is lit as the underside of things is, by what the ground throws up and never by
   * the sun, and reads one small spot of its picture: an inside is in shade. (Lit as a ball
   * under the sun, and its picture laid round it, a bush's heart showed between its leaves as
   * "bright horizontal lime streaks".)
   */
  isInShade?: boolean;
  /**
   * Close up it draws in to nothing as the eye comes near, by degrees: there the eye looks in
   * among the plant's own wood and leaves, and a ball behind them is "a dark slab".
   */
  goesCloseUp?: boolean;
}

export interface PlantShape {
  /** What is added from here on is part of a bough, and turns with it in the wind (boughs.ts); or, with null, of none. */
  turnWith(bough: Bough | null): void;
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
  /** A tall kind seen from across the water has another, with half the simpler one's triangles. */
  hasFarther?: boolean;
}

function addDarkCore(
  { full, simpler, farther, closeUp }: ShapeLevels,
  {
    centre: [cx, cy, cz],
    radius,
    halfHeight,
    segments,
    rings,
    notFromAfar,
    goesCloseUp,
    onlyFromAfar = false,
    shade = 1,
    isInShade = false,
  }: DarkCore,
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
        (segment / segments) * (isInShade ? 0.1 : 2),
        (ring / rings) * (isInShade ? 0.1 : 2),
        isInShade ? 0 : nx,
        isInShade ? -1 : ny * 0.6 + 0.4,
        isInShade ? 0 : nz,
        shade,
      ]);
    }
  }
  const gone = (corner: Corner): Corner => [cx, cy, cz, corner[3], corner[4], 0, 1, 0, shade];
  const whole = (corner: Corner): Shut => [
    corner[0],
    corner[1],
    corner[2],
    corner[5],
    corner[6],
    corner[7],
  ];
  addBallTriangles(corners, segments, rings, (a, b, c) => {
    if (notFromAfar !== true) {
      simpler.add(a, b, c, region);
      farther?.add(a, b, c, region);
    }
    if (onlyFromAfar) return;
    full.add(a, b, c, region);
    if (closeUp === null) return;
    if (goesCloseUp === true) {
      closeUp.addOpening(gone(a), gone(b), gone(c), region, whole(a), whole(b), whole(c));
    } else {
      closeUp.add(a, b, c, region);
    }
  });
}

/** `random` places the sprigs and the blades. */
export function createPlantShape(
  random: Random,
  { inLeafAtlas, hasCloseUp = false, hasFarther = false }: PlantShapeOptions,
): PlantShape {
  const levels: ShapeLevels = {
    full: createTriangles(),
    simpler: createTriangles(),
    farther: hasFarther ? createTriangles() : null,
    closeUp: hasCloseUp ? createTriangles() : null,
  };
  const inAtlas = (region: AtlasRegion) => (inLeafAtlas ? region : undefined);
  let itsBough: Bough | null = null;

  return {
    turnWith: (bough) => {
      // (nothing is seen to move from as far off as the furthest shape is for)
      for (const level of [levels.full, levels.simpler, levels.closeUp]) level?.turnWith(bough);
      itsBough = bough;
    },
    addDarkCore: (core) => {
      addDarkCore(levels, core, inAtlas('core'));
    },
    addLeafMass: (mass, placedBy = random) => {
      const places = addLeafMass(levels, placedBy, mass, inAtlas('leaf'));
      const bough = itsBough;
      if (bough === null) return places;
      const { way, quick } = bough;
      const runs: Triple = [way[0] * quick, way[1] * quick, way[2] * quick];
      return places.map((place) => ({
        ...place,
        swings: { runs, lever: leverOf(bough, ...place.centre) },
      }));
    },
    addStem: (stem) => {
      addStem(levels, stem, inAtlas('bark'));
    },
    addBladeCrown: (crown) => {
      addBladeCrown(levels, random, crown);
    },
    addToEveryShape: (draw) => {
      draw(levels.full);
      draw(levels.simpler);
      if (levels.farther !== null) draw(levels.farther);
      if (levels.closeUp !== null) draw(levels.closeUp);
    },
    model: () => ({
      full: levels.full.geometry(),
      simpler: levels.simpler.geometry(),
      farther: levels.farther?.geometry(),
      closeUp: levels.closeUp?.geometry(),
      extent: {
        level: levels.full.extent().level,
        highestFromAfar: levels.simpler.extent().highest,
      },
    }),
  };
}
