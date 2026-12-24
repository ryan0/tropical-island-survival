import { ShaderChunk } from 'three';

// three.js lights every corner by a "light probe" as well as by its lamps: nine colours that say
// what light comes from all round. The island has none, so all nine are black. But three.js 0.128
// still turns each corner's normal to the world for them and adds the nine up, twice for a leaf
// lit from both sides, and hands them to the shader again at each change of material: with near
// things drawn first (nearest-first.ts), that was a twentieth of the program's time.

const LINES = [
  ['lights_lambert_vertex', 'vIndirectFront += getLightProbeIrradiance( lightProbe, geometry );'],
  [
    'lights_lambert_vertex',
    'vIndirectBack += getLightProbeIrradiance( lightProbe, backGeometry );',
  ],
  // (the island's own materials are all Lambert: this one is for any other kind that is ever added)
  ['lights_fragment_begin', 'irradiance += getLightProbeIrradiance( lightProbe, geometry );'],
] as const;

/** Has every material made afterwards lit by the lamps alone. A three.js without these lines stops here. */
export function leaveOutTheLightProbe(): void {
  for (const [piece, line] of LINES) {
    if (!ShaderChunk[piece].includes(line)) {
      throw new Error(`three.js's ${piece} no longer reads a light probe as expected`);
    }
    ShaderChunk[piece] = ShaderChunk[piece].replace(line, '');
  }
}
