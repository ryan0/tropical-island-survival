import { BufferAttribute, BufferGeometry } from 'three';
import { mix } from '../../core/maths';
import { unpackStone } from './packed-stone';
import type { RockKind } from './rocks-config';
import boulder11 from './shapes/boulder-11.stone?url&inline';
import boulder23 from './shapes/boulder-23.stone?url&inline';
import boulder37 from './shapes/boulder-37.stone?url&inline';
import cobble13 from './shapes/cobble-13.stone?url&inline';
import cobble2 from './shapes/cobble-2.stone?url&inline';
import coralLump from './shapes/coral-lump.stone?url&inline';
import crag19 from './shapes/crag-19.stone?url&inline';
import crag5 from './shapes/crag-5.stone?url&inline';
import karst31 from './shapes/karst-31.stone?url&inline';
import karst43 from './shapes/karst-43.stone?url&inline';
import karst7 from './shapes/karst-7.stone?url&inline';
import slab29 from './shapes/slab-29.stone?url&inline';
import slab3 from './shapes/slab-3.stone?url&inline';

// The rocks' shapes, carved ahead of time (tools/rocks/, which says how; packed-stone.ts).

/** A stone near the eye and, of some of the same corners, from afar; one that has only the one shape has no other. */
export interface RockShape {
  full: BufferGeometry;
  simpler: BufferGeometry | null;
}

/** Each kind's stones, by the seeds they were carved from (rocks-config.ts), as data URLs. */
const STONES: Record<RockKind, Readonly<Record<number, string>>> = {
  boulder: { 11: boulder11, 23: boulder23, 37: boulder37 },
  crag: { 5: crag5, 19: crag19 },
  slab: { 3: slab3, 29: slab29 },
  karst: { 7: karst7, 31: karst31, 43: karst43 },
  cobble: { 2: cobble2, 13: cobble13 },
};

/**
 * How light a corner is that sees none of the sky, and how that rises with what it sees: darker
 * than the sky alone would leave it, for the sun reaches into a hollow less than it does.
 */
const IN_THE_DARK = 0.22;
const DARKENS_BY = 1.35;
/** Sand lying in a hollow is so much paler than the rock, whatever the rock's own colour. */
const SAND_COLOUR = [2, 1.88, 1.62] as const;

function bytesOf(dataUrl: string): Uint8Array {
  return Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), (letter) =>
    letter.charCodeAt(0),
  );
}

function rockShapeOf(dataUrl: string): RockShape {
  const { positions, normals, sky, sand, near, afar } = unpackStone(bytesOf(dataUrl));
  const colours = new Float32Array(positions.length);
  for (let i = 0; i < sky.length; i++) {
    const light = mix(IN_THE_DARK, 1, Math.pow(sky[i], DARKENS_BY));
    for (let part = 0; part < 3; part++) {
      colours[i * 3 + part] = light * mix(1, SAND_COLOUR[part], sand[i]);
    }
  }
  const attributes = {
    position: new BufferAttribute(positions, 3),
    normal: new BufferAttribute(normals, 3),
    color: new BufferAttribute(colours, 3),
  };
  const shapeOf = (triangles: Uint16Array) => {
    const geometry = new BufferGeometry();
    geometry.attributes = attributes;
    geometry.setIndex(new BufferAttribute(triangles, 1));
    geometry.computeBoundingSphere();
    return geometry;
  };
  return { full: shapeOf(near), simpler: afar.length === 0 ? null : shapeOf(afar) };
}

export function createRockShape(kind: RockKind, seed: number): RockShape {
  return rockShapeOf(STONES[kind][seed]);
}

/** Broken coral washed up on the beach: a knobbed lump, a stub of a branching coral, a chip. */
export function createCoralLump(): RockShape {
  return rockShapeOf(coralLump);
}
