import type { BufferGeometry } from 'three';
import { mix, type Triple } from '../../core/maths';
import { createMouldedMesh, times } from '../moulded-mesh';
import { finishedCoral, type Surface } from './coral-mesh';

// A giant clam as it is met on a reef: sunk in the rock to its lips, two shells folded into deep
// scallops that fit into one another, so that the gap between them winds along; each shell's rim
// a thin white line; and between the rims the mantle, dark and patterned, brightest along its
// edge, going down into the slit
// (reference-photos/coral/giant-clam-with-pocillopora-rose-atoll.jpg). It is one sheet, laid
// from the foot of one shell up over the lips and down to the foot of the other.

const CLAM = {
  /** Half its length, and how many pieces that length is cut in. */
  half: 0.56,
  pieces: 36,
  /** The winding of the lips: so many folds from end to end, each so far to a side. */
  folds: 3.25,
  windsBy: 0.08,
  /** Half the gap between the rims in the middle, and at the hinge's end. */
  gap: [0.125, 0.015],
  /** It stands lower towards its ends, by this share. */
  lowerAtEnds: 0.34,
  /** The hollows of its mantle's pattern are this dark beside its spots. */
  patterned: 0.45,
} as const;

/** Old shell, crusted: a little of the corals' fine skin and warts. */
const CRUSTED: Surface = [0, 0.16, 0.1];

/**
 * The section across it, from the foot of a shell to the middle of the slit: how far out from the
 * rim (as a share of the gap, and metres more), how high, how much of the winding it follows, and
 * its paint, as shares of the shell's own colour, white and the mantle's.
 */
const SECTION: readonly {
  gaps: number;
  out: number;
  up: number;
  winds: number;
  shell: number;
  mantle: number;
}[] = [
  { gaps: 1, out: 0.1, up: -0.12, winds: 0.45, shell: 0.4, mantle: 0 },
  { gaps: 1, out: 0.16, up: 0.08, winds: 0.7, shell: 0.5, mantle: 0 },
  { gaps: 1, out: 0.1, up: 0.27, winds: 0.95, shell: 0.66, mantle: 0 },
  { gaps: 1, out: 0.03, up: 0.385, winds: 1, shell: 0.85, mantle: 0 },
  { gaps: 1, out: 0.0, up: 0.4, winds: 1, shell: 1.3, mantle: 0 },
  { gaps: 0.9, out: 0, up: 0.385, winds: 1, shell: 0, mantle: 1.7 },
  { gaps: 0.56, out: 0, up: 0.395, winds: 1, shell: 0, mantle: 0.95 },
  { gaps: 0.2, out: 0, up: 0.33, winds: 1, shell: 0, mantle: 0.55 },
  { gaps: 0, out: 0, up: 0.24, winds: 1, shell: 0, mantle: 0.12 },
];

/** A giant clam whose mantle is so coloured. */
export function giantClam(mantle: Triple): BufferGeometry {
  const mesh = createMouldedMesh();
  const middle = SECTION.length - 1;
  const across = 2 * middle + 1;
  for (let piece = 0; piece <= CLAM.pieces; piece++) {
    const along = (2 * piece) / CLAM.pieces - 1;
    const full = Math.sqrt(1 - along * along);
    const winding = CLAM.windsBy * full ** 0.6 * Math.sin(along * CLAM.folds * Math.PI);
    const gap = mix(CLAM.gap[1], CLAM.gap[0], full);
    const stands = 1 - CLAM.lowerAtEnds * along * along;
    for (let row = 0; row < across; row++) {
      const side = row <= middle ? 1 : -1;
      const part = SECTION[row <= middle ? row : across - 1 - row];
      const out = part.gaps * gap + part.out * (0.08 + 0.92 * full);
      mesh.places.push(
        along * CLAM.half * (part.gaps === 1 ? 1 + 0.4 * part.out : 1),
        part.up > 0 ? part.up * stands : part.up,
        side * out + winding * part.winds,
      );
      const isSpot = (piece * 7 + row * 5) % 3 !== 0;
      const paint: Triple =
        part.mantle > 0
          ? times(mantle, part.mantle * (isSpot ? 1 : 1 - CLAM.patterned))
          : times([1, 1, 1], part.shell);
      mesh.paint.push(...paint);
    }
  }
  for (let piece = 0; piece < CLAM.pieces; piece++) {
    for (let row = 0; row < across - 1; row++) {
      const here = piece * across + row;
      const next = here + across;
      mesh.triangles.push(here, next, here + 1, here + 1, next, next + 1);
    }
  }
  return finishedCoral(mesh, CRUSTED);
}
