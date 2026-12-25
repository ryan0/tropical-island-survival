import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { Triple } from '../../core/maths';
import type { CrossedCards } from './grass-config';

// The crossed cards a tuft of grass is drawn with, beyond where it stands as blades (grass-tussock.ts).

/** Which way each of so many crossed cards runs from the middle to its right edge (radians, from x towards z). */
export function cardDirections(count: number): number[] {
  return Array.from({ length: count }, (_, card) => (card * Math.PI) / count + 0.3);
}

/** Flat cards, four corners each in turn from the picture's bottom left, lit as the ground they stand on is. */
function createCards(
  cards: readonly { corners: readonly Triple[]; left: number; right: number }[],
): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const normals: number[] = [];
  const corners: number[] = [];
  for (const [card, { corners: four, left, right }] of cards.entries()) {
    for (const corner of four) positions.push(...corner);
    uvs.push(left, 0, right, 0, right, 1, left, 1);
    // Pointing up, not out of the card: a tuft takes the light as the ground it grows from does.
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    // Each card is one face, seen from both sides: the material is two-sided and lit the same on each.
    const first = card * 4;
    corners.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(positions, 3));
  shape.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  shape.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  shape.setIndex(corners);
  return shape;
}

function uprightCard(direction: number, width: number, height: number): Triple[] {
  const x = (Math.cos(direction) * width) / 2;
  const z = (Math.sin(direction) * width) / 2;
  return [
    [-x, 0, -z],
    [x, 0, z],
    [x, height, z],
    [-x, height, -z],
  ];
}

/** How high over the ground a tussock's lying card is (m): over the sand where that is not quite level. */
const LYING_CARD_HEIGHT = 0.05;

/**
 * A tussock's cards: so many upright, crossed at its middle, and one lying on the ground, which
 * has the blades that lie out over the sand. Each bears its own part of the picture, the
 * upright ones' in turn from the left and the lying one's last (grass-pictures.ts,
 * `drawTussockOnCards`).
 */
export function createTussocksCards({ count, width, height }: CrossedCards): BufferGeometry {
  const share = 1 / (count + 1);
  const half = width / 2;
  return createCards([
    ...cardDirections(count).map((direction, card) => ({
      corners: uprightCard(direction, width, height),
      left: card * share,
      right: (card + 1) * share,
    })),
    {
      corners: [
        [-half, LYING_CARD_HEIGHT, half],
        [half, LYING_CARD_HEIGHT, half],
        [half, LYING_CARD_HEIGHT, -half],
        [-half, LYING_CARD_HEIGHT, -half],
      ],
      left: count * share,
      right: 1,
    },
  ]);
}
