import { InstancedMesh, type IUniform, type MeshLambertMaterial } from 'three';
import type { Random } from '../../core/random';
import type { SeaReach } from '../../sea/sea-reach';
import type { InstanceCells } from '../instance-cells';
import type { IslandShape } from '../island-shape';
import type { Landmarks } from '../landmarks';
import type { LyingThing } from '../tree-cover-map';
import { createRockMaterial } from './rock-material';
import { placeRocks, type RockPlacement } from './rock-placement';
import { createRockShape } from './rock-shapes';
import { rocksConfig, type RockKind } from './rocks-config';
import { lengthOfSides } from '../../core/maths';

// Rocks, of five kinds, each in two or three different shapes. They are placed in groups, the
// way rock lies on a shore - a few big ones, smaller ones round them, cobbles spilling out -
// and not at random: boulder and crag groups on the waterline, ledges along it, karst behind
// the beach, lone crags out on the reef flat.

export interface RocksDependencies {
  /** The rocks' own stream. */
  random: Random;
  island: IslandShape;
  landmarks: Landmarks;
  /** Whether the camp is there: its fire has a ring of stones. */
  hasCamp: boolean;
  /** The uniforms every shader shares. */
  uniforms: Record<string, IUniform>;
  instanceCells: InstanceCells;
  /** How far the sea's surface ever goes from its still level, at a place. */
  seaReach: SeaReach;
}

/** Whether a point is inside a rock or within `margin` of one. */
export type IsInRock = (x: number, z: number, margin: number) => boolean;

export interface Rocks {
  /** Whether a point is inside a rock bigger than a cobble, or within `margin` of one: plants keep out. */
  isInRock: IsInRock;
  /** Rocks standing in the surf, which throw spray and gather foam. */
  inSurf: RockPlacement['inSurf'];
  /** Every rock bigger than a cobble as a thing that lies on the ground, for its shade on the sand round it. */
  shades: LyingThing[];
}

// How far a rock can reach from its own middle, at most.
const REACH = 4;
// And how far its foot can lie below it.
const FOOT_BELOW_MIDDLE = 2;
// The sand is in a rock's shade out to this share of how far the rock reaches, and lightens from there.
const SHADES_WITHIN = 0.6;

export function createRocks(dependencies: RocksDependencies): Rocks {
  const { random, island, landmarks, hasCamp, uniforms, instanceCells } = dependencies;
  const { kinds } = rocksConfig;
  const materials: Record<RockKind, MeshLambertMaterial> = {
    boulder: createRockMaterial(kinds.boulder.surface, uniforms),
    crag: createRockMaterial(kinds.crag.surface, uniforms),
    slab: createRockMaterial(kinds.slab.surface, uniforms),
    karst: createRockMaterial(kinds.karst.surface, uniforms),
    cobble: createRockMaterial(kinds.cobble.surface, uniforms),
  };
  const placement = placeRocks({ random, island, landmarks, hasCamp });

  for (const { kind, seed, rocks } of placement.shapes) {
    const { detail, detailFromAfar } = kinds[kind];
    const mesh = new InstancedMesh(
      createRockShape(kind, seed, detail),
      materials[kind],
      rocks.length,
    );
    rocks.forEach((rock, index) => {
      mesh.setMatrixAt(index, rock.matrix);
      mesh.setColorAt(index, rock.colour);
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    instanceCells.split(mesh, {
      kind: 'rocks',
      reach: REACH,
      shownWithin: kind === 'cobble' ? rocksConfig.cobblesShownWithin : 0,
      plantByPlant: {
        maySeaReach: (x, y, z) => y - FOOT_BELOW_MIDDLE <= dependencies.seaReach.clearAbove(x, z),
      },
      simpler:
        detailFromAfar === 0
          ? null
          : {
              shape: createRockShape(kind, seed, detailFromAfar),
              beyond: rocksConfig.simplerBeyond,
            },
    });
  }

  return {
    inSurf: placement.inSurf,
    shades: placement.spots.map(({ x, z, radius }) => ({
      from: [x, z],
      to: [x, z],
      halfThick: SHADES_WITHIN * radius,
    })),

    isInRock(x, z, margin) {
      for (const spot of placement.spots) {
        if (lengthOfSides(x - spot.x, z - spot.z) < spot.radius + margin) return true;
      }
      return false;
    },
  };
}
