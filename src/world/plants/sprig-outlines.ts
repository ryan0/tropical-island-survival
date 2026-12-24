import type { BufferGeometry } from 'three';
import { ROSETTE_SHAPES } from './leaf-rosettes';
import { SPRIG_CELL_SHOWS } from './rosette-pictures';
import { lengthOfSides } from '../../core/maths';

// How far the leaves in a sprig's picture reach, for its card to be cut to.
//
// A sprig is drawn as a card bearing a picture of its leaves (rosette-pictures.ts), and the card
// was the picture's whole square, of which a fifth is leaf. What is empty is drawn as nothing,
// but not for nothing: a graphics card reads the picture for every dot of every card over a spot
// to find that it is empty, and a phone's cannot leave out what is hidden behind a card that may
// have holes in it. Standing at the hedge, every dot of the screen was worked out thirteen times
// over, eleven of them for the hedge's cards (counted, 21 December 2026). Cut to an outline round
// the leaves, a card is two fifths of its square, and draws what it drew.

/** A corner of a card, across it and along it from its middle, in halves of its width. */
export type OutlinePoint = readonly [across: number, along: number];

/** One sprig's outline, each corner in turn round its middle: with as few corners as the square, and closer. */
export interface SprigOutline {
  /** Its corners lie on the square's diagonals: a card so cut has no more triangles than the square. */
  four: readonly OutlinePoint[];
  /** On the diagonals and half way between them. */
  eight: readonly OutlinePoint[];
}

/**
 * Left clear round the leaves, in halves of the card's width: from further off the graphics
 * card reads a smaller copy of the picture, in which a leaf's edge lies a dot or two further out
 * (cut-out-mipmaps.ts).
 */
const CLEAR_OF_THE_LEAVES = 0.05;
/** So many places along each side of a leaf's triangles are held inside, not its corners alone: the outline may turn in between two leaves. */
const PLACES_ALONG_A_SIDE = 4;
/** A corner is drawn in by so much at a time, less and less. */
const DRAWN_IN_BY = [0.16, 0.08, 0.04, 0.02, 0.01];
const FIRST_DIAGONAL = -0.75 * Math.PI;

interface Reached {
  /** Which way round from the first corner, and where. */
  angle: number;
  x: number;
  y: number;
}

/** The places a sprig laid open covers the outline of, as its picture shows it: the picture's top is -z. */
function placesReached(laidOpen: BufferGeometry): Reached[] {
  const corners = laidOpen.getAttribute('position');
  const places: Reached[] = [];
  for (let first = 0; first < corners.count; first += 3) {
    for (let side = 0; side < 3; side++) {
      const from = first + side;
      const to = first + ((side + 1) % 3);
      for (let place = 0; place < PLACES_ALONG_A_SIDE; place++) {
        const along = place / PLACES_ALONG_A_SIDE;
        const x = corners.getX(from) + (corners.getX(to) - corners.getX(from)) * along;
        const z = corners.getZ(from) + (corners.getZ(to) - corners.getZ(from)) * along;
        const y = -z / SPRIG_CELL_SHOWS;
        const angle = Math.atan2(y, x / SPRIG_CELL_SHOWS) - FIRST_DIAGONAL;
        places.push({ x: x / SPRIG_CELL_SHOWS, y, angle: angle < 0 ? angle + 2 * Math.PI : angle });
      }
    }
  }
  return places;
}

/**
 * The outline of so many corners, evenly round the middle from the square's first, that holds
 * every place: each corner begins on the square's edge and is drawn in, one after another and by
 * less and less, for as long as the sides that meet at it leave nothing out.
 */
function outlineOf(places: readonly Reached[], count: number): OutlinePoint[] {
  const apart = (2 * Math.PI) / count;
  const ways = Array.from({ length: count }, (_, corner): OutlinePoint => {
    const angle = FIRST_DIAGONAL + corner * apart;
    return [Math.cos(angle), Math.sin(angle)];
  });
  const furthest = ways.map(([x, y]) => 1 / Math.max(Math.abs(x), Math.abs(y)));
  const outBy = [...furthest];
  const beside = ways.map((_, corner) =>
    places.filter(({ angle }) => Math.floor(angle / apart) % count === corner),
  );
  /** How far inside a side the nearest place lies: less than nought if one is left out. */
  const clearOf = (side: number): number => {
    const next = (side + 1) % count;
    const fromX = ways[side][0] * outBy[side];
    const fromY = ways[side][1] * outBy[side];
    const alongX = ways[next][0] * outBy[next] - fromX;
    const alongY = ways[next][1] * outBy[next] - fromY;
    const length = lengthOfSides(alongX, alongY);
    return beside[side].reduce(
      (nearest, { x, y }) =>
        Math.min(nearest, (alongX * (y - fromY) - alongY * (x - fromX)) / length),
      Infinity,
    );
  };
  // (a leaf drawn nearly to the square's edge is as clear of it as it can be)
  const toBeClear = ways.map((_, side) => Math.min(CLEAR_OF_THE_LEAVES, clearOf(side)));
  const holds = (side: number) => clearOf(side) >= toBeClear[side];
  for (const by of DRAWN_IN_BY) {
    for (let isDrawnIn = true; isDrawnIn;) {
      isDrawnIn = false;
      for (let corner = 0; corner < count; corner++) {
        const before = (corner + count - 1) % count;
        if (outBy[corner] <= by) continue;
        outBy[corner] -= by;
        if (holds(corner) && holds(before)) isDrawnIn = true;
        else outBy[corner] += by;
      }
    }
  }
  return ways.map(([x, y], corner) => [x * outBy[corner], y * outBy[corner]]);
}

/**
 * The outlines of a kind's four sprigs, as its picture has them. `createShape` gives each as it
 * is drawn there, laid open.
 */
export function outlinesOfSprigs(
  createShape: (which: number, isLaidOpen: boolean) => BufferGeometry,
): SprigOutline[] {
  return Array.from({ length: ROSETTE_SHAPES }, (_, which) => {
    const laidOpen = createShape(which, true);
    const places = placesReached(laidOpen);
    laidOpen.dispose();
    return { four: outlineOf(places, 4), eight: outlineOf(places, 8) };
  });
}
