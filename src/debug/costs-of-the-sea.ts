import type { SharedUniforms } from '../core/shared-uniforms';
import type { Sea } from '../sea/sea';
import type { Spray } from '../sea/spray';
import type { DebugSwitch } from '../ui/debug-panel';
import { defineOnTheSea, drawWaveMeshBare } from './sea-made-plainer';

export interface CostsOfTheSeaDependencies {
  sea: Pick<Sea, 'water' | 'breaker' | 'foamPicture'>;
  spray: Spray;
  uniforms: Pick<SharedUniforms, 'uFloorHeight'>;
}

/** Cost switches for the sea: its meshes, its foam and its spray. */
export function costsOfTheSea({ sea, spray, uniforms }: CostsOfTheSeaDependencies): DebugSwitch[] {
  const { water, breaker, foamPicture } = sea;
  return [
    {
      label: 'hide wave mesh',
      set(on) {
        water.waveMesh.visible = !on;
      },
    },
    {
      label: 'hide far sea',
      set(on) {
        water.farSea.visible = !on;
        water.lagoon.visible = !on;
      },
    },
    // (without it the sea draws the whole wave itself, with no lip and no white mass)
    { label: 'breaker mesh', key: 'b', set: breaker.show, isOn: () => breaker.isShown },
    // (what the picture of the foam costs: standing still, it is not drawn again)
    ...(foamPicture === null
      ? []
      : [
          {
            label: 'foam stands still',
            set: foamPicture.standStill,
            isOn: () => foamPicture.isStandingStill,
          },
        ]),
    // (the spray along the breaking crest: read the frame rate beside a breaking wave with and without)
    { label: 'crest spray', set: spray.throwFromCrest, isOn: () => spray.isThrownFromCrest },
    // (far from the breaking swell fewer spots are looked at for spray, each standing for more:
    // this looks at them all, as it was, to compare the spray and the program's time)
    {
      label: 'spray looked for at every spot',
      set: spray.lookAtEverySpot,
      isOn: () => spray.looksAtEverySpot,
    },
    // (what the wave mesh's points cost: no tile of it at its finest)
    { label: 'coarse wave mesh', set: water.drawWaveMeshCoarsely },
    {
      // What the wave mesh's colouring costs, all of it: the mesh drawn in one flat colour (water.frag.glsl's
      // WATER_BARE). What is left is its points and the filling of its triangles.
      label: 'bare wave mesh',
      set(on) {
        drawWaveMeshBare(water, on);
      },
    },
    {
      // The sea and the lagoon working the island's formula out for every dot, as they did until 19 November
      // 2026, where they now read the ground's height from a picture made from it (water.frag.glsl's
      // WATER_FLOOR_FROM_PICTURE; sea/floor-height-picture.ts): to compare the look and the frame rate. (The
      // breaker's mesh and the lagoon's shore band keep to the picture.)
      label: 'floor from the formula',
      set(on) {
        if (uniforms.uFloorHeight.value !== null)
          defineOnTheSea(water, 'WATER_FLOOR_FROM_PICTURE', !on);
      },
      isOn: () => water.waveMaterials[0].defines.WATER_FLOOR_FROM_PICTURE !== '',
    },
    {
      // The same for the shore: its formula worked out for every dot, where the sea and the lagoon now read it
      // from a picture of the shore round the atoll (WATER_SHORE_FROM_PICTURE; sea/shore-round-picture.ts).
      label: 'shore from the formula',
      set(on) {
        defineOnTheSea(water, 'WATER_SHORE_FROM_PICTURE', !on);
      },
      isOn: () => water.waveMaterials[0].defines.WATER_SHORE_FROM_PICTURE !== '',
    },
  ];
}
