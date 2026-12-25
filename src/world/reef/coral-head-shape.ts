import type { BufferGeometry } from 'three';
import { lengthOfSides, mix, smoothstep, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import { mixed, times } from '../../core/triples';
import { lobesOver } from '../lobes';
import { addBall, createMouldedMesh, type Moulded } from '../moulded-mesh';
import { headProfile } from './coral-heads';
import { finishedCoral, KNOBBED, WEATHERED } from './coral-mesh';
import { lumpyField } from './lumpy-field';

// A coral head's colours, as its tint is multiplied by them: the living boulder coral of its
// sides is a khaki; its dead top is pale rock, crusted pink in patches and tufted with a
// yellow-green turf of algae in others.
const LIVING_SIDE: Triple = [1.05, 1.0, 0.82];
const DEAD_TOP: Triple = [1.12, 1.1, 1.04];
const PINK_CRUST: Triple = [1.16, 0.92, 0.98];
const ALGAL_TURF: Triple = [0.9, 0.96, 0.66];

/**
 * A head stands on the floor under its middle, and the floor is seldom level: so its sides go on
 * down below its foot in a skirt, or its downhill side hung in the water. The skirt is this
 * share of the ball below its middle, and reaches this many of the head's heights down for each
 * unit of the ball's.
 */
const HEAD_SKIRT = { downTo: -0.38, depth: 3.2 };
/** How many lobes the skin of a head's ball is cut into, and how deep the creases are, as a share of its width. */
const HEAD_LOBES = { count: 120, depth: 0.13 };

/**
 * A coral head: a great boulder coral that has grown up to the surface and can grow no higher.
 * Its sides are alive, in rounded lobes with dark creases between them; its top, which the low
 * tides kill, is flat old rock on which other corals stand. `cuts` is how finely it is cut.
 */
export function coralHead(random: Random, cuts: number): BufferGeometry {
  const lumps = lumpyField(random, 3);
  const otherLumps = lumpyField(random, 3);
  const outlinePhase = lumps(1, 2, 3) * 9;
  const lobeAt = lobesOver(random, HEAD_LOBES.count);
  const livingAt = (x: number, y: number, z: number) =>
    smoothstep(0.62, 0.84, lengthOfSides(x, z) + 0.12 * otherLumps(x * 4, y * 4, z * 4));

  const moulded: Moulded = (x, y, z) => {
    const isSkirt = y < 0;
    // (a corner of the skirt stands under the ball's rim)
    const out = lengthOfSides(x, z);
    const across = isSkirt ? 1 : out;
    // (the ball's lowest corner, which no triangle has, is out in no direction)
    const rimX = isSkirt ? x / (out || 1) : x;
    const rimZ = isSkirt ? z / (out || 1) : z;
    const angle = Math.atan2(z, x);
    const outline =
      1.03 +
      0.09 * Math.sin(angle * 2 + outlinePhase) +
      0.06 * Math.sin(angle * 5 + 1.7) +
      0.07 * lumps(rimX * 3, y * 3, rimZ * 3);
    const height = headProfile(across) * (0.92 + 0.08 * otherLumps(x * 4, 0, z * 4));
    const onSide = smoothstep(0.5, 0.86, across);
    const { risen, own } = lobeAt(x, y, z);
    const isLiving = livingAt(rimX, y, rimZ);
    // The foot spreads a little, so that the head runs into the sea floor.
    const foot = Math.max(0, 1 - height / 0.3);
    const swell = HEAD_LOBES.depth * (risen - 0.6 + 0.35 * own * risen);
    const reach = outline * (1 + onSide * swell + 0.08 * foot);
    const place: Triple = isSkirt
      ? [rimX * reach, y * HEAD_SKIRT.depth, rimZ * reach]
      : [x * reach, height * (1 + (0.25 + 0.75 * onSide) * swell), z * reach];

    // Light on a lobe and dark in a crease, and darker low down, out of the light.
    const side =
      mix(0.42, 1.06 + 0.1 * own, risen) *
      (0.68 + 0.32 * smoothstep(0, 0.55, isSkirt ? 0 : height));
    const crust = lumps(x * 3 + 3, y * 4, z * 3 + 1);
    const turf = otherLumps(x * 5, y * 5, z * 5);
    const rock = (0.84 + 0.2 * otherLumps(x * 9, y * 9, z * 9)) * mix(0.72, 1, risen);
    const dead = crust > 0.3 ? PINK_CRUST : turf > 0.45 ? ALGAL_TURF : DEAD_TOP;
    const paint = mixed(times(dead, rock), times(LIVING_SIDE, side), isLiving);
    return { place, paint };
  };
  const mesh = createMouldedMesh();
  addBall(mesh, cuts, HEAD_SKIRT.downTo, moulded);
  return finishedCoral(mesh, (x, _y, z) =>
    mixed(WEATHERED, KNOBBED, smoothstep(0.66, 0.9, lengthOfSides(x, z))),
  );
}
