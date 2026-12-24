import { FULL_TURN, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import type { PlantModel } from './plant-shape';
import { createTriangles, type Corner, type Triangles } from './plant-triangles';

// The atoll's one common fern (Microsorum grossum, the lauaʻe of the Cook Islands and Hawaiʻi):
// knee-high fronds cut nearly to the midrib into a dozen pairs of long lobes, each on a thin
// dark stalk from a rhizome that creeps over the ground, so that a plant is a loose clump of
// fronds standing and leaning every way. It grows in the shade under the palms and at the feet
// of the trees. Its frond is cut from a photograph (pictures/atoll-fern.webp).

// Where the frond is in its picture, as three.js reads one (across from the left, up from the
// foot): its stalk's end at the left and its tip at the right, its midrib a little above the
// picture's middle row.
const IN_THE_PICTURE = {
  along: [0.012, 0.985],
  across: [0.19, 0.81],
  midrib: 0.512,
} as const;

const FERN = {
  /** So many fronds to a plant near the eye, and so many of them further off. */
  // (more and smaller fronds on shorter stalks: with eleven on stalks as long as a forearm it
  // stood "on thin black stilts above the litter")
  // (and fewer and longer again, leaning every way: sixteen that stood up from one tight foot were
  // a bouquet, and so was each of its neighbours)
  fronds: 12,
  frondsFromAfar: 7,
  /** A frond's length (m); its width is this share of that, as in its picture. */
  length: [0.38, 0.9],
  breadth: 0.64,
  /** Its stalk: how long (m), and half its width. */
  stalk: [0.08, 0.26],
  stalkHalfWidth: 0.004,
  /** The fronds rise from within this far of the plant's middle (m). */
  footAcross: 0.42,
  /** How far a stalk leans out from upright, and how far the frond has bent over beyond that by its tip (radians). */
  leans: [0.12, 1.0],
  bendsOver: [0.35, 1.05],
  /** So many lengths to a frond's blade, near the eye and further off. */
  pieces: [3, 2],
  /** Its two halves stand this far up from flat about the midrib (radians): a shallow trough. */
  trough: 0.22,
  /** One frond in so many is old: its colour is multiplied by this. */
  oldShare: 0.14,
  oldTint: [1.5, 1.1, 0.5] as Triple,
  /** A frond's shade at its foot and along the rest of it. */
  shade: [0.82, 1],
  /** The dark of its stalk, as a multiple of the midrib's colour in the picture. */
  // (lighter than the midrib: as dark as it, a stalk was "a black wire" against the sand)
  stalkShade: 1.5,
} as const;

const mix = (from: number, to: number, share: number) => from + (to - from) * share;

function addFrond(triangles: Triangles, random: Random, pieces: number): void {
  const way = random() * FULL_TURN;
  const fromMiddle = random() * FERN.footAcross;
  const footWay = random() * FULL_TURN;
  const length = mix(FERN.length[0], FERN.length[1], random());
  const stalk = mix(FERN.stalk[0], FERN.stalk[1], random());
  const leans = mix(FERN.leans[0], FERN.leans[1], random() ** 1.5);
  const bendsOver = mix(FERN.bendsOver[0], FERN.bendsOver[1], random());
  const isOld = random() < FERN.oldShare;
  const light = 0.88 + 0.24 * random();
  const outX = Math.cos(way);
  const outZ = Math.sin(way);
  const acrossX = -outZ;
  const acrossZ = outX;
  const half = (length * FERN.breadth) / 2;
  const [edge, otherEdge] = IN_THE_PICTURE.across;
  const { midrib } = IN_THE_PICTURE;

  // The stalk: straight up and out from the ground to where the blade begins.
  const foot: Triple = [Math.cos(footWay) * fromMiddle, 0, Math.sin(footWay) * fromMiddle];
  const bladeFoot: Triple = [
    foot[0] + Math.sin(leans) * outX * stalk,
    Math.cos(leans) * stalk,
    foot[2] + Math.sin(leans) * outZ * stalk,
  ];
  const dark = FERN.stalkShade * light;
  const stalkAt = (at: Triple, side: number): Corner => [
    at[0] + acrossX * FERN.stalkHalfWidth * side,
    at[1],
    at[2] + acrossZ * FERN.stalkHalfWidth * side,
    IN_THE_PICTURE.along[0] + 0.01,
    midrib,
    outX,
    0.3,
    outZ,
    dark,
  ];
  triangles.add(stalkAt(foot, -1), stalkAt(foot, 1), stalkAt(bladeFoot, 1));
  triangles.add(stalkAt(foot, -1), stalkAt(bladeFoot, 1), stalkAt(bladeFoot, -1));

  let [x, y, z] = bladeFoot;
  let previous: Corner[] | null = null;
  for (let piece = 0; piece <= pieces; piece++) {
    const along = piece / pieces;
    // (from upright: it goes on as its stalk leans, and bends over towards its tip)
    const slope = leans + bendsOver * along ** 1.3;
    const faces: Triple = [-Math.cos(slope) * outX, Math.sin(slope), -Math.cos(slope) * outZ];
    const lifts = Math.sin(FERN.trough) * half;
    const reach = Math.cos(FERN.trough) * half;
    const shade = light * mix(FERN.shade[0], FERN.shade[1], Math.min(1, along * 2.5));
    const colour: Triple = isOld
      ? [shade * FERN.oldTint[0], shade * FERN.oldTint[1], shade * FERN.oldTint[2]]
      : [shade, shade, shade];
    const u = mix(IN_THE_PICTURE.along[0], IN_THE_PICTURE.along[1], along);
    const row: Corner[] = [-1, 0, 1].map((side) => {
      const up = Math.abs(side) * lifts;
      return [
        x + acrossX * reach * side + faces[0] * up,
        Math.max(0.01, y + faces[1] * up),
        z + acrossZ * reach * side + faces[2] * up,
        u,
        side === 0 ? midrib : side < 0 ? edge : otherEdge,
        // (lit as if it leant further back than it does: a frond lets the light through, and
        // one that stood with its back to the sun was near black)
        faces[0] * 0.55 - acrossX * side * 0.3,
        faces[1] * 0.55 + 0.45,
        faces[2] * 0.55 - acrossZ * side * 0.3,
        colour,
      ];
    });
    if (previous !== null) {
      for (let side = 0; side < 2; side++) {
        triangles.add(previous[side], previous[side + 1], row[side + 1]);
        triangles.add(previous[side], row[side + 1], row[side]);
      }
    }
    previous = row;
    const step = length / pieces;
    x += Math.sin(slope) * outX * step;
    z += Math.sin(slope) * outZ * step;
    y = Math.max(0.01, y + Math.cos(slope) * step);
  }
}

/** A frond's own run of numbers, begun from one draw of the plant's. */
function createFrondRandom(random: Random): Random {
  let state = Math.floor(random() * 0x7fffffff) || 1;
  return () => {
    state = (state * 48271) % 0x7fffffff;
    return state / 0x7fffffff;
  };
}

function fernShape(random: Random, isNear: boolean): Triangles {
  const triangles = createTriangles();
  for (let frond = 0; frond < FERN.fronds; frond++) {
    // (the same draws whether or not it is drawn, so that both shapes are the one plant)
    const frondsOwn = createFrondRandom(random);
    if (!isNear && frond >= FERN.frondsFromAfar) continue;
    addFrond(triangles, frondsOwn, FERN.pieces[isNear ? 0 : 1]);
  }
  return triangles;
}

/** A clump of the atoll's fern: its shape near the eye and from further off. */
export function atollFern(createRandom: () => Random): PlantModel {
  return {
    full: fernShape(createRandom(), true).geometry(),
    simpler: fernShape(createRandom(), false).geometry(),
  };
}
