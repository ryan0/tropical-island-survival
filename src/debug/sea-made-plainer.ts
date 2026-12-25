import type { ShaderMaterial } from 'three';
import type { Water } from '../sea/water';
import type { DebugSwitch } from '../ui/debug-panel';

/** Sets or clears a define on the sea's great sheets: the wave mesh, the far sea and the lagoon. */
export function defineOnTheSea(water: Water, define: string, isDefined: boolean): void {
  const farSeas = water.farSea.material as ShaderMaterial;
  for (const material of [...water.waveMaterials, water.lagoonMaterial, farSeas]) {
    // (three.js leaves out a define whose value is false)
    material.defines[define] = isDefined ? '' : false;
    material.needsUpdate = true;
  }
}

/** The wave mesh in one flat colour (water.frag.glsl's WATER_BARE), or as it is. */
export function drawWaveMeshBare({ waveMaterials }: Water, isBare: boolean): void {
  for (const material of waveMaterials) {
    material.defines.WATER_BARE = isBare ? '' : false;
    material.needsUpdate = true;
  }
}

/**
 * The places the water's colouring can be ended at (water.frag.glsl's WATER_STOPS_AFTER_...), in the
 * order the shader works.
 */
const WATER_STAGES = [
  { label: 'the depth', define: 'WATER_STOPS_AFTER_DEPTH' },
  { label: 'the ripples', define: 'WATER_STOPS_AFTER_RIPPLES' },
  { label: 'the mirror', define: 'WATER_STOPS_AFTER_MIRROR' },
  { label: 'the colour', define: 'WATER_STOPS_AFTER_COLOUR' },
  { label: 'the white horses', define: 'WATER_STOPS_AFTER_WHITE_HORSES' },
  { label: 'the foam', define: 'WATER_STOPS_AFTER_FOAM' },
] as const;

/**
 * Switches that end the colouring of the sea and the lagoon part-way and draw what has been worked
 * out so far, in the order the shader works: read with the frame rate, they say which part of the
 * colouring costs the frames. Only one can be on at a time.
 */
export function waterStageSwitches(water: Water): DebugSwitch[] {
  return WATER_STAGES.map((stage) => ({
    label: stage.label,
    set(on: boolean) {
      for (const other of WATER_STAGES) defineOnTheSea(water, other.define, on && other === stage);
    },
    isOn: () => water.waveMaterials[0].defines[stage.define] === '',
  }));
}
