import type { Rgb } from '../../core/maths';

// A kind of fish as seen from its side: its outline, its fins and how it is marked. All is in lengths of the
// fish, nose towards +x at 0.5 and the ends of its tail at -0.5, belly down; taken from photographs of the real
// kinds, which are not shipped.

/** The body at one place along it: how high its back is, how low its belly, and half its width. */
export type Station = readonly [x: number, back: number, belly: number, halfWidth: number];

/** A fin at one place along its foot: the foot, and the outer edge over it. */
export type FinStation = readonly [footX: number, footY: number, edgeX: number, edgeY: number];

export interface FishKind {
  /** From the nose to the root of the tail. */
  body: readonly Station[];
  /** The fins in the fish's middle plane, its tail the last of them. */
  fins: readonly (readonly FinStation[])[];
  /** The fin on each side behind the gill, folded out from the body by this much at its edge. */
  sideFin: { stations: readonly FinStation[]; standsOut: number };
  /** The colour of its side at a point. */
  paint: (x: number, y: number) => Rgb;
}
