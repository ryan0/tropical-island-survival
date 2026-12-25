import { Box3, InstancedMesh, Vector3, type BufferGeometry, type Material } from 'three';
import type { SeaReach } from '../../sea/sea-reach';
import type { InstanceCells, SharedSquares, SplitOptions } from '../instance-cells';
import type { CoralsFromAfar } from './coral-from-afar';
import { CORAL_KINDS, coralKinds, ofEachKind, type CoralKind } from './coral-kinds';
import type { CoralShapes } from './coral-shapes';
import { reefConfig } from './reef-config';
import type { TurnedCoral } from './turned-coral';

// How the reef's corals are drawn: the heads each as itself; and all else near the eye each kind by
// its own models, and further off all the kinds of a square together by a few far shapes.

export interface CoralDrawing {
  /** Every coral, turned and tinted. */
  corals: readonly TurnedCoral[];
  shapes: Record<CoralKind, CoralShapes>;
  shapesFromAfar: CoralsFromAfar;
  material: Material;
  instanceCells: InstanceCells;
  seaReach: SeaReach;
}

const { drawing } = reefConfig;
/** How far a head, and anything else, can reach from its own middle (m). */
const HEAD_REACH = 8;
const CORAL_REACH = 2.5;
const HEADS_IN_SQUARES_OF = 16;

export function drawCorals(dependencies: CoralDrawing): void {
  const { corals, shapes, shapesFromAfar, material, instanceCells, seaReach } = dependencies;

  /** Draws some corals with one shape, or nothing where there are none. */
  function draw(
    name: string,
    shape: BufferGeometry,
    of: readonly TurnedCoral[],
    options: Omit<SplitOptions, 'kind'>,
  ): void {
    if (of.length === 0) return;
    const mesh = new InstancedMesh(shape, material, of.length);
    mesh.name = name;
    of.forEach(({ matrix, colour }, index) => {
      mesh.setMatrixAt(index, matrix);
      mesh.setColorAt(index, colour);
    });
    instanceCells.split(mesh, { kind: 'coral', ...options });
  }

  /** Draws the corals of a kind by its own models, finer and simpler by how far off they are. */
  function drawKind(
    kind: CoralKind,
    of: readonly TurnedCoral[],
    options: Omit<SplitOptions, 'kind'>,
  ): void {
    const { usual, closeUp, simpler } = shapes[kind];
    const { closeUpWithin, simplerBeyond } = coralKinds[kind];
    for (const [model, shape] of usual.entries()) {
      draw(
        `${kind} coral`,
        shape,
        of.filter((coral) => coral.kind === kind && coral.model === model),
        {
          ...options,
          closeUp:
            closeUp && closeUpWithin !== undefined
              ? { shape: closeUp[model], within: closeUpWithin }
              : null,
          simpler:
            simpler && simplerBeyond !== undefined
              ? { shape: simpler[model], beyond: simplerBeyond }
              : null,
          changesShapeIn: drawing.changesShapeIn,
        },
      );
    }
  }

  drawKind('head', corals, {
    reach: HEAD_REACH,
    cellSize: HEADS_IN_SQUARES_OF,
    shownWithin: drawing.headsShownWithin,
  });

  function drawInSquares(others: readonly TurnedCoral[]): void {
    const { nearWithin, shownWithin, smallShownWithin, smallUnder } = drawing;
    const inSquares = {
      reach: CORAL_REACH,
      sharedSquares: squaresOf(others, drawing.side),
      shareFromAboveSea: drawing.shareFromAboveSea,
    };
    for (const kind of CORAL_KINDS) {
      if (kind === 'head') continue;
      drawKind(kind, others, {
        ...inSquares,
        cellSize: coralKinds[kind].nearSide ?? drawing.nearSide,
        shownWithin: nearWithin,
        isMadeWhenNear: true,
      });
    }

    const { mound, smallMound, table, thicket } = shapesFromAfar;
    const isMound = ({ kind }: TurnedCoral) => kind !== 'table' && kind !== 'stag';
    const isSmall = ({ size }: TurnedCoral) => size < smallUnder;
    const drawFar = (
      name: string,
      shape: BufferGeometry,
      within: number,
      isOfIt: (coral: TurnedCoral) => boolean,
    ) => {
      draw(`${name} coral from afar`, shape, others.filter(isOfIt), {
        ...inSquares,
        shownWithin: within,
        shownBeyond: nearWithin,
      });
    };
    drawFar('mounds', mound, shownWithin, (coral) => isMound(coral) && !isSmall(coral));
    drawFar('small', smallMound, smallShownWithin, (coral) => isMound(coral) && isSmall(coral));
    drawFar('table', table, shownWithin, ({ kind }) => kind === 'table');
    drawFar('stag', thicket, shownWithin, ({ kind }) => kind === 'stag');
  }

  // What the sea always covers is kept apart from what it does not: while the eye is over the sea
  // that is drawn once, into the picture of what is under it, and one coral that stands high had
  // its whole square drawn a second time, onto the screen.
  const farShapes = Object.values(shapesFromAfar) as BufferGeometry[];
  const boxes = ofEachKind((kind) => {
    const { usual, closeUp } = shapes[kind];
    return usual.map((shape, model) => boxOfAll([shape, closeUp?.[model] ?? shape, ...farShapes]));
  });
  const isAlwaysCovered = (coral: TurnedCoral) =>
    highestPoint(coral, boxes[coral.kind][coral.model]) < -seaReach.alwaysUnder(coral.x, coral.z);
  const others = corals.filter(({ kind }) => kind !== 'head');
  drawInSquares(others.filter(isAlwaysCovered));
  drawInSquares(others.filter((coral) => !isAlwaysCovered(coral)));
}

/** The box that all of some shapes lie in. */
function boxOfAll(shapes: readonly BufferGeometry[]): Box3 {
  const box = new Box3();
  for (const shape of shapes) {
    shape.computeBoundingBox();
    if (shape.boundingBox !== null) box.union(shape.boundingBox);
  }
  return box;
}

/** No part of a coral is higher than this, given the box its shapes lie in at size 1. */
function highestPoint({ matrix }: TurnedCoral, { min, max }: Box3): number {
  const at = matrix.elements;
  return (
    at[13] +
    Math.max(at[1] * min.x, at[1] * max.x) +
    Math.max(at[5] * min.y, at[5] * max.y) +
    Math.max(at[9] * min.z, at[9] * max.z)
  );
}

/** The squares of the map some corals stand in, each with the middle of all that stands in it. */
function squaresOf(corals: readonly TurnedCoral[], side: number): SharedSquares {
  const keyOf = (x: number, z: number) => `${Math.floor(x / side)},${Math.floor(z / side)}`;
  const placesIn = new Map<string, Vector3[]>();
  for (const { x, z, matrix } of corals) {
    const place = new Vector3().setFromMatrixPosition(matrix);
    const key = keyOf(x, z);
    const others = placesIn.get(key);
    if (others === undefined) placesIn.set(key, [place]);
    else others.push(place);
  }
  const squares = new Map<string, ReturnType<SharedSquares['at']>>();
  for (const [key, places] of placesIn) {
    const middle = new Vector3();
    for (const place of places) middle.add(place);
    middle.multiplyScalar(1 / places.length);
    const radius = Math.max(...places.map((place) => place.distanceTo(middle)));
    squares.set(key, { middle, radius });
  }
  return {
    side,
    at(x, z) {
      const square = squares.get(keyOf(x, z));
      if (square === undefined) throw new Error('a square with no coral in it');
      return square;
    },
  };
}
