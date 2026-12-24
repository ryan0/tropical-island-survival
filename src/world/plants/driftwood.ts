import { BufferAttribute, BufferGeometry } from 'three';
import type { ScannedShape } from './scanned-shape';
import type { Scan } from './scans';
import { GROUND_IN_A_MODEL } from './things-on-the-ground';
import { GRAIN } from './wood-grain';
import { lengthOfSides } from '../../core/maths';

// Driftwood: wood the sea has thrown up at the top of the beach and left, stripped of its bark
// and bleached silver, lying in the sand. Every photograph of an atoll's beach has some.
//
// Each piece is a scan of a real dead branch, cut down to a twelfth of its triangles (scans.ts;
// tools/scans/ bleaches its picture): a forked limb with its ends broken off, and a stouter log
// with a knob at one end. Built by a rule, round wood on a curve with three stubs standing off
// it, driftwood "could be refined" (Ryan, 7 December 2026), and a fresh judge shown both blind
// took the scan in five pairs of five: "thick, crooked... a ragged broken end and a snapped
// stub, which is what a real limb is", where the built one's "shapes are not wood's... horns,
// tusks or wire".
//
// A scan is a shape to start from, not a finished thing. Here it is drawn out long, sunk in
// the sand, lit, and given the places bare wood's grain is laid by (wood-grain.ts).
const DRIFTWOOD = {
  /**
   * Each piece: its length (m), the scans being of branches as long as a forearm; how many
   * times slimmer for its length than its scan it is drawn (at the scan's own stoutness every
   * piece was "short and thick... stumpy", where a drifted limb is long); and how far its
   * lowest point lies under the sand (m): "lies lower" was to the good in every pair it was
   * seen close in. Two more things were tried on judges' words and lost their blind pairs, 8
   * December 2026: slimmer still and tapering to its far end ("tapers thin to a point...
   * more like antler than a drift limb" from ten metres), and drawn lower than it stands, to
   * bring down an arm that stood in the air ("flattened like a slab pressed into the creepers").
   */
  pieces: {
    limb: { length: 3.1, slimmer: 1.4, sunk: 0.15, isAStick: false },
    log: { length: 2.5, slimmer: 1.9, sunk: 0.13, isAStick: false },
    // Sticks, which lie about every large piece in the photographs: scans of dry sticks as
    // long as an arm, at a little over their own size and no slimmer, hardly sunk. ("I think
    // less would be better or else swap out some of the larger pieces with more smaller sticks":
    // Ryan, 8 December 2026. A limb's scan drawn a fifth of its size had been "a small smooth
    // cream stick": a stick wants a shape of its own.)
    brokenStick: { length: 0.85, slimmer: 1, sunk: 0.02, isAStick: true },
    crookedStick: { length: 1.15, slimmer: 1, sunk: 0.025, isAStick: true },
    forkedStick: { length: 1.45, slimmer: 1, sunk: 0.03, isAStick: true },
  },
  /**
   * Where it meets the sand it is in its own shade: what its colour is multiplied by at the
   * sand's level, and how far up (m) that wears off. (Lit alike to its foot, "ends and arches
   * seem to hang just clear of the ground".)
   */
  shadedAtTheSand: { to: 0.5, within: 0.14 },
  /**
   * A stick is thinner than a wrist: its own shade at the sand wears off within this (m), and
   * the way it runs at a corner is found from the corners within this far (m).
   */
  aStick: { shadedWithin: 0.035, grainFollowsTheWoodWithin: 0.12 },
  /**
   * What its picture's colour is multiplied by on its top, and how much of that its underside
   * keeps. (Bleached wood in the sun is "about as bright as the sand", and round: its underside
   * kept lighter, as wood lit from the sand, a limb was "flat... almost unshaded, more like a
   * birch branch or a bone" to a judge who took the darker underside in four pairs of five.)
   */
  lit: 1.3,
  underside: 0.62,
  /**
   * The grain runs along each arm of a piece: the way an arm runs at a corner is found from the
   * corners within this far of it (m), twice a limb's thickness, and the grain is laid round
   * that way by how the corner faces. (Laid round the piece's whole length, the grain ran askew
   * on a fork's arms: "thin straight dark lines meeting at angles... folded paper".)
   */
  grainFollowsTheWoodWithin: 0.45,
} as const;

/** Which piece of driftwood: each is a scan of its own. */
export type DriftwoodPiece = keyof typeof DRIFTWOOD.pieces;

/**
 * For each corner of a shape, where the grain's picture is read: how far round its arm the
 * corner faces (in turns, from straight up, beginning again at straight down, which is in the
 * sand) and how far along the piece it is (m). The way an arm runs at a corner is the longest
 * spread of the corners near it.
 */
function grainPlaces(positions: Float32Array, normals: Float32Array, within: number): Float32Array {
  const corners = positions.length / 3;
  const places = new Float32Array(corners * 2);
  for (let corner = 0; corner < corners; corner++) {
    const [x, y, z] = [positions[corner * 3], positions[corner * 3 + 1], positions[corner * 3 + 2]];
    const near: number[] = [];
    const middle = [0, 0, 0];
    for (let other = 0; other < corners; other++) {
      const [ox, oy, oz] = [
        positions[other * 3],
        positions[other * 3 + 1],
        positions[other * 3 + 2],
      ];
      if (lengthOfSides(ox - x, oy - y, oz - z) > within) continue;
      near.push(ox, oy, oz);
      middle[0] += ox;
      middle[1] += oy;
      middle[2] += oz;
    }
    const count = near.length / 3;
    middle.forEach((sum, axis) => (middle[axis] = sum / count));
    // The way the arm runs: the longest spread of the corners near, found by turning a guess
    // towards it a few times (a piece lies along x, so that is the first guess).
    let way = [1, 0, 0];
    for (let turn = 0; turn < 12; turn++) {
      const next = [0, 0, 0];
      for (let at = 0; at < near.length; at += 3) {
        const [dx, dy, dz] = [
          near[at] - middle[0],
          near[at + 1] - middle[1],
          near[at + 2] - middle[2],
        ];
        const along = dx * way[0] + dy * way[1] + dz * way[2];
        next[0] += along * dx;
        next[1] += along * dy;
        next[2] += along * dz;
      }
      const length = lengthOfSides(next[0], next[1], next[2]);
      if (length < 1e-9) break;
      way = [next[0] / length, next[1] / length, next[2] / length];
    }
    // The two ways square to the arm that the corner's facing is measured round by: as nearly
    // up as may be, and level. (Measured by where the corner stands from the arm's middle
    // line, a log's grain was "a herring-bone pattern that no weathered wood has": that middle
    // shifts from corner to corner. The way a corner faces is smooth.)
    const lift = [-way[1] * way[0], 1 - way[1] * way[1], -way[1] * way[2]];
    const liftLength = lengthOfSides(lift[0], lift[1], lift[2]) || 1;
    const up = [lift[0] / liftLength, lift[1] / liftLength, lift[2] / liftLength];
    const level = [
      way[1] * up[2] - way[2] * up[1],
      way[2] * up[0] - way[0] * up[2],
      way[0] * up[1] - way[1] * up[0],
    ];
    const faces = [normals[corner * 3], normals[corner * 3 + 1], normals[corner * 3 + 2]];
    const upward = faces[0] * up[0] + faces[1] * up[1] + faces[2] * up[2];
    const aside = faces[0] * level[0] + faces[1] * level[1] + faces[2] * level[2];
    places[corner * 2] = Math.atan2(aside, upward) / (2 * Math.PI);
    places[corner * 2 + 1] = x;
  }
  return places;
}

/**
 * A scanned piece as driftwood: `shape` made so many times its size that the piece's shape for
 * near the eye (`sizedBy`) is the piece's length, sunk into the sand, and lit.
 */
function driftwoodOf(
  shape: ScannedShape,
  sizedBy: ScannedShape,
  piece: DriftwoodPiece,
): BufferGeometry {
  const { shadedAtTheSand, lit, underside, aStick } = DRIFTWOOD;
  const { length, slimmer, sunk, isAStick } = DRIFTWOOD.pieces[piece];
  const shadedWithin = isAStick ? aStick.shadedWithin : shadedAtTheSand.within;
  const grainFollowsTheWoodWithin = isAStick
    ? aStick.grainFollowsTheWoodWithin
    : DRIFTWOOD.grainFollowsTheWoodWithin;
  let from = Infinity;
  let to = -Infinity;
  for (let at = 0; at < sizedBy.positions.length; at += 3) {
    from = Math.min(from, sizedBy.positions[at]);
    to = Math.max(to, sizedBy.positions[at]);
  }
  const longer = length / (to - from);
  const stouter = longer / slimmer;
  const positions = new Float32Array(shape.positions.length);
  const normals = new Float32Array(shape.positions.length);
  for (let at = 0; at < positions.length; at += 3) {
    positions[at] = shape.positions[at] * longer;
    positions[at + 1] = shape.positions[at + 1] * stouter;
    positions[at + 2] = shape.positions[at + 2] * stouter;
    // (drawn out along its length, its sides face a little more squarely out from it)
    const [alongIt, up, aside] = [
      shape.normals[at] / slimmer,
      shape.normals[at + 1],
      shape.normals[at + 2],
    ];
    const faces = lengthOfSides(alongIt, up, aside) || 1;
    normals[at] = alongIt / faces;
    normals[at + 1] = up / faces;
    normals[at + 2] = aside / faces;
  }
  const grain = grainPlaces(positions, normals, grainFollowsTheWoodWithin);
  const colours = new Float32Array(shape.positions.length);
  for (let at = 0; at < positions.length; at += 3) {
    positions[at + 1] += GROUND_IN_A_MODEL - sunk;
    const aboveTheSand = (positions[at + 1] - GROUND_IN_A_MODEL) / shadedWithin;
    const inItsOwnShade =
      shadedAtTheSand.to + (1 - shadedAtTheSand.to) * Math.min(1, Math.max(0, aboveTheSand));
    const faced = lit * (underside + (1 - underside) * (normals[at + 1] * 0.5 + 0.5));
    colours.fill(faced * inItsOwnShade, at, at + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new BufferAttribute(shape.uvs, 2));
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setAttribute('color', new BufferAttribute(colours, 3));
  geometry.setAttribute(GRAIN, new BufferAttribute(grain, 2));
  geometry.setIndex(new BufferAttribute(shape.triangles, 1));
  return geometry;
}

/** A piece of driftwood near the eye. */
export function driftwood(scan: Scan, piece: DriftwoodPiece): BufferGeometry {
  return driftwoodOf(scan.near, scan.near, piece);
}

/** The same from further off, and for its shadow: the scan cut down further. */
export function driftwoodFromAfar(scan: Scan, piece: DriftwoodPiece): BufferGeometry {
  return driftwoodOf(scan.afar, scan.near, piece);
}

/** A stick of driftwood, which has the one shape. */
export function driftwoodStick(shape: ScannedShape, piece: DriftwoodPiece): BufferGeometry {
  return driftwoodOf(shape, shape, piece);
}
