import type { BufferGeometry, Color, IUniform, Material, WebGLRenderer } from 'three';
import type { Rgb } from '../../core/maths';
import type { Random } from '../../core/random';
import type { IsletZones } from '../islet-zones';
import type { Landmarks } from '../landmarks';
import type { CrownKind } from '../tree-cover-map';
import type { GrowingPlaces, Spot } from './growing-places';
import type { PlantPhotographs } from './photographs';
import type { PlantModel, PlantModels } from './plant-models';
import type { plantsConfig } from './plants-config';

// What a kind of plant is to the rest of the island: what it is drawn with, where it grows, how
// large and of what colour. Each kind's file in kinds/ makes its own; its counts and distances are
// in plants-config.ts, by its name; and planting.ts plants them.

export type PlantKindName = keyof typeof plantsConfig.kinds;

export interface PlantKind {
  /** Its meshes carry it, so that a tool can find one of the kind to look at (tools/look/plant-bench.ts). */
  name: PlantKindName;
  parts: PlantPart[];
  /** The size of one planted here, on ground of a height it grows on, or 0 for none. */
  sizeAt: (spot: Spot, random: Random) => number;
  chooseColour: (colour: Color, random: Random) => void;
  /** For a kind that stands over the ground and drops its litter on it: what kind of crown it has. */
  crownKind?: CrownKind;
  /**
   * For a kind that grows in one stretch of the ring only: the directions from the atoll's
   * centre its spots are tried between (radians). Tried all round, nearly every try would miss.
   */
  triedBetween?: readonly [from: number, to: number];
}

/** One mesh of a kind of plant; a kind of several parts has them standing in the same places. */
export interface PlantPart {
  model: PlantModel;
  material: Material;
  /** For a part cut out of a picture: its shadow must be cut out the same. */
  shadowMaterial?: Material;
  /** What its shape for close up is drawn with: the material that opens its cups by degrees. */
  closeUpMaterial?: Material;
  /** And its shadow, which must open as it does. */
  closeUpShadowMaterial?: Material;
  /** For a kind whose sprigs are drawn as their own leaves for the nearest of them: that shape, and what it is drawn with. */
  sprigAsLeaves?: {
    shapes: readonly BufferGeometry[];
    material: Material;
    /** So many of the kind's sprigs at most, the nearest, are drawn so. */
    atMost: number;
    /** How far the pools of them reach, which their growing goes by (near-instances.ts). */
    reachShare: { value: number };
  };
  /**
   * For a kind whose leaves are one size however large it stands: its large ones, of `fromSize`
   * and over, are drawn with this model, made `grown` times as large each way, and not with the
   * usual one made larger.
   */
  larger?: { model: PlantModel; fromSize: number; grown: number };
  /**
   * What each plant's own colour is multiplied by for this part alone: for a kind whose leaves
   * and wood share that colour, and whose leaves' picture wants what no toning of it can give
   * (more blue than its photograph has).
   */
  tint?: Rgb;
  /** Bark: it does not take the cast a plant's leaves have from its health (plant-health.ts). */
  isWood?: true;
}

/** What a part is drawn with, near and far, and its shadow. */
export type LeafyLook = Pick<
  PlantPart,
  'material' | 'shadowMaterial' | 'closeUpMaterial' | 'closeUpShadowMaterial'
>;

/** What the kinds are made from. */
export interface KindDependencies {
  models: PlantModels;
  /** The leaves and bark that are cut from photographs. */
  photographs: PlantPhotographs;
  /** The rules that several kinds' own rules are made of. */
  places: GrowingPlaces;
  landmarks: Landmarks;
  isletZones: IsletZones;
  /** Draws, once, the pictures of sprigs that are drawn as their own leaves near to. */
  renderer: WebGLRenderer;
  /** The uniforms every shader shares: a shape for close up reads where the eye is. */
  uniforms: Record<string, IUniform>;
  /** The most anisotropic filtering the graphics card offers. */
  maxAnisotropy: number;
}
