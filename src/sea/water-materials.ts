import { DoubleSide, ShaderMaterial, type IUniform, type Material } from 'three';
import { switchedOn } from '../shaders/defines';
import breakerVertexShader from './breaker.vert.glsl';
import bandVertexShader from './lagoon-shore-band.vert.glsl';
import { waterConfig } from './water-config';
import fragmentShader from './water.frag.glsl';
import vertexShader from './water.vert.glsl';

/** What the sea's shader is built for: only what the eye can now meet (see `suit`). */
export interface SeaAsSeen {
  isEyeUnderWater: boolean;
  /** The wind's strength, 0 to 1. */
  wind: number;
  /** Whether a debug mode asks for colours of its own (`uDebugMode` 3 and 4). */
  showsDebugColours: boolean;
  /** Whether any of the night is there: the moon, its light and the dark. */
  hasNight: boolean;
  /** Whether someone's wake is on the water. */
  hasWake: boolean;
}

/**
 * The sheets of water, all coloured by one shader: the wave mesh over the reef that the vertex
 * shader moves, the open sea beyond it that it moves too, the flat far sea, the lagoon that the wind's chop moves, the
 * band along the lagoon's shore that lifts into small waves in a high wind, and the breaker's own
 * mesh, which draws the strip round a breaking wave's crest.
 */
export type WaterSheet =
  | 'far sea'
  | 'lagoon'
  | 'open sea'
  | 'wave mesh'
  | 'wave mesh near the eye'
  | 'lagoon shore band'
  | 'breaker';

export interface WaterMaterialsDependencies {
  /** The uniforms every shader shares. */
  uniforms: Record<string, IUniform>;
  /** The configs' numbers, for water.frag.glsl and the shaders that move the sheets (sea-defines.ts). */
  defines: Readonly<Record<string, string>>;
  /**
   * Whether the picture of what is under the sea keeps smaller, softer copies of itself
   * (under-water-picture.ts's canPictureBeSoftened).
   */
  isPictureSoftened: boolean;
  /** Whether there is a picture of the foam lying on the sea (foam-picture.ts). */
  isFoamKept: boolean;
}

export interface WaterMaterials {
  create: (sheet: WaterSheet) => ShaderMaterial;
  /**
   * Draws none of the sea's surfaces while off: for the picture of what is under the sea, which
   * the surfaces read and so may not be drawn into.
   */
  show(isShown: boolean): void;
  /**
   * Has the shader built for what the eye can now meet: the surface from above or from below, and
   * what a high wind raises only in one. (Ryan's phone pays for the length of a shader
   * and not only for what of it runs: with the underside, the white horses and the debug colours
   * all in it, and none of them running, a frame took 3 to 6 ms more, 23 December 2026.)
   */
  suit(seen: SeaAsSeen): void;
  /**
   * Has `build` called with the shader suited to each thing the eye can meet in turn, so that
   * none is built as it is first met: that takes a phone long enough to be seen as a halt.
   */
  buildForAll(build: (isWaters: (material: Material) => boolean) => void): void;
}

export function createWaterMaterials(dependencies: WaterMaterialsDependencies): WaterMaterials {
  const { uniforms, defines, isPictureSoftened, isFoamKept } = dependencies;
  const made: ShaderMaterial[] = [];

  /** The defines that say what can now be met, and whether each is set. */
  const met = {
    WATER_SEEN_FROM_BELOW: false,
    WATER_HAS_WHITECAPS: false,
    // (its shore's strip, for the mesh that has it in a high wind: water-config.ts, highWindFrom)
    WATER_LEAVES_SHORE_BAND: false,
    WATER_SHOWS_DEBUG_COLOURS: false,
    WATER_ON_A_PLAIN_DAY: false,
  };
  function setMet(define: keyof typeof met, isMet: boolean): void {
    if (met[define] === isMet) return;
    met[define] = isMet;
    for (const material of made) {
      // (only the lagoon's sheets read this one, and each define set builds a shader more)
      if (define === 'WATER_LEAVES_SHORE_BAND' && !('WATER_IS_LAGOON' in material.defines))
        continue;
      // (three.js leaves out a define whose value is false, and keeps each shader it has built)
      material.defines[define] = isMet ? '' : false;
      material.needsUpdate = true;
    }
  }
  function suit(seen: SeaAsSeen): void {
    const { isEyeUnderWater, wind, showsDebugColours } = seen;
    const hasWhitecaps = wind > waterConfig.whiteHorsesFromWind;
    const isShoreBandShown = wind > waterConfig.highWindFrom;
    const isPlainDay = !seen.hasNight && !seen.hasWake && hasWhitecaps;
    setMet('WATER_SEEN_FROM_BELOW', isEyeUnderWater);
    setMet('WATER_HAS_WHITECAPS', !isEyeUnderWater && hasWhitecaps);
    setMet('WATER_LEAVES_SHORE_BAND', !isEyeUnderWater && isShoreBandShown);
    setMet('WATER_SHOWS_DEBUG_COLOURS', !isEyeUnderWater && showsDebugColours);
    setMet('WATER_ON_A_PLAIN_DAY', !isEyeUnderWater && isPlainDay);
  }

  return {
    show(isShown) {
      for (const material of made) material.visible = isShown;
    },

    suit,

    buildForAll(build) {
      const isWaters = (material: Material) => made.some((ours) => ours === material);
      const fromAbove = {
        isEyeUnderWater: false,
        wind: 0,
        showsDebugColours: false,
        hasNight: true,
        hasWake: true,
      };
      for (const seen of [
        { ...fromAbove, isEyeUnderWater: true },
        { ...fromAbove, wind: 1 },
        { ...fromAbove, wind: 1, hasNight: false, hasWake: false },
        { ...fromAbove, wind: waterConfig.highWindFrom },
        { ...fromAbove, wind: waterConfig.highWindFrom, hasNight: false, hasWake: false },
        fromAbove,
      ]) {
        suit(seen);
        build(isWaters);
      }
    },

    create(sheet) {
      const isBreaker = sheet === 'breaker';
      const isBand = sheet === 'lagoon shore band';
      const isMovedByBigWaves =
        isBreaker || sheet === 'wave mesh' || sheet === 'wave mesh near the eye';
      const material = new ShaderMaterial({
        uniforms: { ...uniforms },
        // (Each sheet is compiled with only what it can show: water.frag.glsl says what these switch on.)
        defines: {
          ...defines,
          ...met,
          IS_FLAT_SHEET: sheet === 'far sea' ? '1.0' : '0.0',
          IS_SHORE_BAND: isBand ? '1.0' : '0.0',
          ...switchedOn({
            // (the ground's height read from its picture, where the graphics card could draw one)
            WATER_FLOOR_FROM_PICTURE: uniforms.uFloorHeight.value !== null,
            WATER_HAS_GENTLE_FLOOR: uniforms.uGentleFloor.value !== null,
            WATER_SHORE_FROM_PICTURE: true,
            WATER_PICTURE_HAS_SOFTER_COPIES: isPictureSoftened,
            WATER_STANDS_STEEP: isMovedByBigWaves,
            WATER_KEEPS_FOAM: isMovedByBigWaves && isFoamKept,
            WATER_IS_BREAKER: isBreaker,
            CREST_STATE_FROM_PICTURE: isBreaker && uniforms.uCrestState.value !== null,
            WATER_IS_LAGOON: isBand || sheet === 'lagoon',
            WATER_IS_DRAWN_OVER_LAND: isBand,
            WATER_LEAVES_STRIP_BY_DOT: sheet === 'wave mesh',
          }),
        },
        // (Solid: what shows through it is in its own colour, from the picture of what is under the sea.)
        extensions: { derivatives: true },
        fog: false,
        side: DoubleSide,
        // (A sheet that lies on another, or close along the sand, is drawn a little towards the eye.)
        polygonOffset: sheet !== 'far sea' && sheet !== 'lagoon',
        // (Where waves stand, by so much and no more. By its slope as well, the back of a wave seen edge on, which is all slope,
        // came before the white water in front of it: a ruled line, one dot high, along every crest.)
        polygonOffsetFactor: isMovedByBigWaves ? 0 : -1,
        polygonOffsetUnits: -4,
        vertexShader: isBreaker ? breakerVertexShader : isBand ? bandVertexShader : vertexShader,
        fragmentShader,
      });
      made.push(material);
      return material;
    },
  };
}
