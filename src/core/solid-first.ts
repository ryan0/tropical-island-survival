import type { Material, Object3D, WebGLRenderer } from 'three';

/** What three.js puts in order: a thing to be drawn, with how far off it is. */
interface ToDraw {
  id: number;
  object: Object3D;
  material: Material;
  renderOrder: number;
  z: number;
}

// The plants stand at 0 to 1 in three.js's `renderOrder`, by how near they are (world/nearest-first.ts), and the
// ground at 1. What is under 0 or over 1 has its place for reasons of its own (`drawnBeforeLand` in sea/water-config.ts).
const isOfTheLand = ({ renderOrder }: ToDraw): boolean => renderOrder >= 0 && renderOrder <= 1;

const isCutOut = ({ material }: ToDraw): boolean => material.alphaTest > 0;

function solidThenCutOut(a: ToDraw, b: ToDraw): number {
  if (isOfTheLand(a) && isOfTheLand(b) && isCutOut(a) !== isCutOut(b)) return isCutOut(a) ? 1 : -1;
  return a.renderOrder - b.renderOrder || a.material.id - b.material.id || a.z - b.z || a.id - b.id;
}

/**
 * Has the land drawn with all that is solid first, the ground with it, and the cut-out leaves after; or,
 * as it is otherwise, with the ground last and leaves and wood together before it, the nearest first. The
 * makers of phones' graphics cards ask for the first, since a card that sorts out what is hidden before it
 * colours anything can do so only until something cut out is drawn; but our ground is dear to colour, and
 * leaves hide much of it. Which is quicker only a phone can say.
 */
export function drawSolidFirst(renderer: WebGLRenderer, isOn: boolean): void {
  // (three.js's types have the order it takes as a function of nothing; without one it goes back to its own)
  const takesAnOrder = renderer as unknown as {
    setOpaqueSort: (order: typeof solidThenCutOut | null) => void;
  };
  takesAnOrder.setOpaqueSort(isOn ? solidThenCutOut : null);
}
