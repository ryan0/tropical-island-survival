import type { BufferGeometry } from 'three';
import { mix, smoothstep, type Triple } from '../../core/maths';
import { createMouldedMesh, times } from '../moulded-mesh';
import { finishedCoral, type Surface } from './coral-mesh';

// A giant clam as it is met on a reef: sunk in the rock to its lips, two shells folded into deep
// scallops that fit into one another, so that the gap between them winds along. Each shell is laid up of
// ledges, one for each season it grew, that jut from its folds, and is crusted over like the rock round
// it; its rim is a thin white line; and between the rims lies the mantle, dark, with a fine pale green
// edge and rows of light spots, going down blue into the slit
// (reference-photos/coral/giant-clam-with-pocillopora-rose-atoll.jpg). It is one sheet, laid
// from the foot of one shell up over the lips and down to the foot of the other.

const CLAM = {
  /** Half its length. */
  half: 0.56,
  /** The winding of the lips: so many folds from end to end, each so far to a side, and how blunt: under 1 a fold is broad and turns quickly into the next. */
  folds: 3,
  windsBy: 0.09,
  bluntness: 0.8,
  /** Half the gap between the rims in the middle, and at the hinge's end. */
  gap: [0.125, 0.006],
  /** It stands lower towards its ends, by this share. */
  lowerAtEnds: 0.34,
  /** A ledge juts so far (m) from the shell on the back of a fold, and by this share of that between the folds. */
  ledgeJuts: 0.042,
  ledgesBetweenFolds: 0.35,
  /** The mantle's edge line, and the slit it goes down into, as shares of its own colour. */
  edgeLine: [0.34, 0.42, 0.13] as Triple,
  slit: [0.12, 0.22, 0.6] as Triple,
};

/** Old shell, crusted over as the rock is; its clean new rim; and the mantle's spots, which are the tables' branchlets seen flat. */
const CRUSTED: Surface = [-0.62, 0.1, 0];
const CLEAN: Surface = [0, 0.1, 0];
const SPOTTED: Surface = [0, 0, 2];

/**
 * A place on the section across it, from the foot of a shell to the middle of the slit: how far out from the
 * rim (as a share of the gap, and metres more), how high, how much of the winding it follows, and its paint.
 */
interface SectionPlace {
  gaps: number;
  out: number;
  up: number;
  winds: number;
  /** How far a ledge juts there, as a share of the most. */
  juts: number;
  paint: (mantle: Triple) => Triple;
  surface: Surface;
}

/** How finely a clam is laid: how many pieces its length is cut in, and how many ledges its shells show. */
export interface ClamDetail {
  pieces: number;
  ledges: number;
  /** The rows across its mantle, each by how far in from the rim it lies (0 to 1). */
  mantleRows: readonly number[];
}
export const CLAM_NEAR: ClamDetail = {
  pieces: 78,
  ledges: 7,
  mantleRows: [0.07, 0.1, 0.24, 0.45, 0.68, 0.86, 1],
};
export const CLAM_FURTHER: ClamDetail = { pieces: 36, ledges: 0, mantleRows: [0.09, 0.44, 0.8, 1] };

/** How far out the shell stands from the rim, and how much of the winding it follows, from its foot (0) to its lip (1). */
const RIM_UP = 0.4;
const SHELL = { foot: -0.12, lip: 0.385, bulges: 0.13 };
const shellOut = (rise: number) =>
  0.02 + SHELL.bulges * Math.sin(Math.PI * (0.2 + 0.8 * rise)) ** 0.8;
const shellWinds = (rise: number) => mix(0.4, 1, smoothstep(0, 0.85, rise));

function shellPlace(rise: number, juts: number, light: number): SectionPlace {
  return {
    gaps: 1,
    out: rise >= 1 ? 0.012 : shellOut(rise),
    up: mix(SHELL.foot, SHELL.lip, rise),
    winds: shellWinds(rise),
    juts,
    paint: () => times([1, 0.97, 0.95], light * mix(0.5, 0.95, rise)),
    surface: CRUSTED,
  };
}

/** Half the section: the shell, ledge over ledge, its white lip, and the mantle. */
function sectionOf({ ledges, mantleRows }: ClamDetail): SectionPlace[] {
  const places = [shellPlace(0, 0, 0.8)];
  // (each ledge comes out as it rises, and the shell starts again from under its edge)
  for (let ledge = 1; ledge <= ledges; ledge++) {
    const rise = ledge / (ledges + 1);
    places.push(shellPlace(rise, 1, 1.35), shellPlace(rise + 0.022, 0.05, 0.5));
  }
  if (ledges === 0) places.push(shellPlace(0.4, 0.4, 0.95), shellPlace(0.78, 0.4, 0.95));
  places.push(shellPlace(1, 0, 1.1));
  const lip = { winds: 1, juts: 0, surface: CLEAN, paint: () => [1.35, 1.33, 1.28] as Triple };
  places.push({ gaps: 1, out: 0, up: RIM_UP, ...lip }, { gaps: 0.955, out: 0, up: 0.392, ...lip });
  for (const inwards of mantleRows) {
    const isEdge = inwards === mantleRows[0];
    places.push({
      gaps: 0.95 * (1 - inwards),
      out: 0,
      // (it swells up a little from the rim, and then sinks to the slit)
      up:
        0.383 +
        0.02 * Math.sin(Math.PI * Math.min(1, 1.7 * inwards)) -
        0.08 * smoothstep(0.5, 1, inwards),
      winds: 1,
      juts: 0,
      paint: (mantle) => {
        if (isEdge) return CLAM.edgeLine;
        const deep = smoothstep(0.55, 1, inwards);
        const { slit } = CLAM;
        return [0, 1, 2].map((part) =>
          mix(mantle[part], 0.45 * slit[part], deep),
        ) as unknown as Triple;
      },
      surface: isEdge ? CLEAN : SPOTTED,
    });
  }
  return places;
}

/** A giant clam whose mantle is so coloured. */
export function giantClam(mantle: Triple, detail: ClamDetail): BufferGeometry {
  const mesh = createMouldedMesh();
  const section = sectionOf(detail);
  const middle = section.length - 1;
  const across = 2 * middle + 1;
  const { pieces } = detail;
  for (let piece = 0; piece <= pieces; piece++) {
    const along = (2 * piece) / pieces - 1;
    const full = Math.sqrt(1 - along * along);
    const fold = Math.sin(along * CLAM.folds * Math.PI);
    const winding = CLAM.windsBy * full ** 0.6 * Math.sign(fold) * Math.abs(fold) ** CLAM.bluntness;
    const gap = mix(CLAM.gap[1], CLAM.gap[0], full);
    const stands = 1 - CLAM.lowerAtEnds * along * along;
    for (let row = 0; row < across; row++) {
      const side = row <= middle ? 1 : -1;
      const part = section[row <= middle ? row : across - 1 - row];
      // (broken here and there, as old ledges are)
      const broken = 0.75 + 0.25 * Math.sin(along * 41 + part.up * 60 + side);
      const onFold = mix(CLAM.ledgesBetweenFolds, 1, 0.5 + 0.5 * side * fold);
      const juts = part.juts * CLAM.ledgeJuts * onFold * broken;
      // (the slit closes at its two ends)
      const up = part.gaps < 1 ? mix(RIM_UP, part.up, full ** 0.5) : part.up;
      const out = part.gaps * gap + (part.out + juts) * (0.08 + 0.92 * full);
      mesh.places.push(
        along * CLAM.half * (part.gaps === 1 ? 1 + 0.4 * part.out : 1),
        up > 0 ? up * stands : up,
        side * out + winding * part.winds,
      );
      mesh.paint.push(...part.paint(mantle));
    }
  }
  for (let piece = 0; piece < pieces; piece++) {
    for (let row = 0; row < across - 1; row++) {
      const here = piece * across + row;
      const next = here + across;
      mesh.triangles.push(here, next, here + 1, here + 1, next, next + 1);
    }
  }
  return finishedCoral(mesh, (_x, _y, _z, corner) => {
    const row = corner % across;
    return section[row <= middle ? row : across - 1 - row].surface;
  });
}
