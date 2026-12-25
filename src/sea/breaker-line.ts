import { Sphere, Vector3 } from 'three';
import { FULL_TURN, HALF_TURN } from '../core/maths';
import type { Point } from '../world/landmarks';
import type { Stretch } from './behind-land';
import type { BreakLineFromCentre } from './crest-rays';
import { waterConfig } from './water-config';

// Where the breaker's strips lie: along the line the waves break on, wherever there is a crest to
// follow (crest-rays.ts), cut into pieces. A stretch or a piece is the directions of its columns from
// the atoll's centre. The shader moves the corners to the crest, which is never further from that
// line than the strip's `reachFromLine`: so by the line one knows whether a piece is in view.

/** What a piece covers of the sea, as high as its mesh ever stands, and its cloud. */
export interface WhereItLies {
  mesh: Stretch;
  cloud: Stretch;
}

/**
 * The stretches of the line along which the swell has a crest to follow, each as the directions of
 * its columns, `columnsApart` metres apart along the line.
 */
export function stretchesFollowed(
  crestFollowed: (direction: number) => number,
  breakLineFromCentre: BreakLineFromCentre,
  columnsApart: number,
): number[][] {
  const stretches: number[][] = [];
  let stretch: number[] = [];
  const endStretch = () => {
    if (stretch.length > 1) stretches.push(stretch);
    stretch = [];
  };
  // (Round from where there is no crest, if there is such a place, so that no stretch is cut by the start.)
  let from = -HALF_TURN;
  while (from < HALF_TURN && crestFollowed(from) > 0) from += 0.01;
  let direction = from;
  while (direction < from + FULL_TURN) {
    if (crestFollowed(direction) > 0) stretch.push(direction);
    else endStretch();
    direction += columnsApart / breakLineFromCentre(direction);
  }
  // (Followed all the way round, it closes on itself.)
  if (stretch.length > 0 && crestFollowed(from) > 0) stretch.push(from + FULL_TURN);
  endStretch();
  return stretches;
}

/** A stretch cut into pieces of so many columns: each shares its last column with the next one's first. */
export function piecesOf(stretch: readonly number[], columnsInAPiece: number): number[][] {
  const pieces: number[][] = [];
  for (let first = 0; first < stretch.length - 1; first += columnsInAPiece) {
    pieces.push(stretch.slice(first, first + columnsInAPiece + 1));
  }
  return pieces;
}

/** Points along a piece, at its start, its middle and its end: it is as near as the nearest of them. */
export function probesOf(
  piece: readonly number[],
  breakLineFromCentre: BreakLineFromCentre,
): Vector3[] {
  return [piece[0], piece[Math.floor(piece.length / 2)], piece[piece.length - 1]].map((direction) =>
    new Vector3(Math.cos(direction), 0, Math.sin(direction)).multiplyScalar(
      breakLineFromCentre(direction),
    ),
  );
}

/** A ball round all that a piece with these probes may draw. */
export function boundsOf([start, middle, end]: readonly Vector3[], reachFromLine: number): Sphere {
  const furthest = Math.max(middle.distanceTo(start), middle.distanceTo(end));
  return new Sphere(middle, furthest + reachFromLine);
}

/** (Its outline is seen from the eye as nearly the same by these few points as by all of its columns.) */
export function whereLies(
  piece: readonly number[],
  breakLineFromCentre: BreakLineFromCentre,
  reachFromLine: number,
): WhereItLies {
  const along = [0, 0.25, 0.5, 0.75, 1].map((part) => piece[Math.round(part * (piece.length - 1))]);
  const edge = (directions: readonly number[], outsideLine: number): Point[] =>
    directions.map((direction) => {
      const fromCentre = breakLineFromCentre(direction) + outsideLine;
      return { x: Math.cos(direction) * fromCentre, z: Math.sin(direction) * fromCentre };
    });
  const outline = [...edge(along, reachFromLine), ...edge([...along].reverse(), -reachFromLine)];
  const { ocean, cloud } = waterConfig.behindLand.standsUpTo;
  return { mesh: { outline, standsUpTo: ocean }, cloud: { outline, standsUpTo: cloud } };
}
