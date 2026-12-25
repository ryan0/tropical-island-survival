// The breaking wave's front in cross-section, from the softest wave to the heaviest: the numbers that
// breaker-shapes.ts draws it by. Lengths are in wave heights; a stage is a moment of the breaking, at
// which the lip has left the crest (0) and has landed (1) (wave-timing/timing.glsl).

/** One kind of wave. */
export interface BreakerShape {
  /** The foot of the face is this far ahead of the crest. */
  footAhead: number;
  /** The face curves up out of the trough, the flatter at first the greater this is. */
  flatness: number;
  /** How far the face is an upright, hollow one (1) and not a slope up to a round crest (0). */
  upright: number;
  /** How far below the trough the sea is drawn down before the wave, as the lip is thrown. */
  drawnDown: number;
  /**
   * The lip: how far ahead its tip has gone when it lands; how far it has fallen by then; and how
   * thick it is where it leaves the crest and at its tip, measured square to it. (Measured straight
   * down it came to an edge: the tip points steeply down, and was a third as thick as this.)
   */
  lip: { thrown: number; falls: number; atCrest: number; atTip: number };
  /** How much of the way the crest carries its water along with it before it breaks (0 to 1). */
  carries: number;
  /** The white mass where the lip lands goes no higher than this. */
  splashes: number;
  /**
   * The roller: at which stage it is there (every lip lands at stage 1: two shapes whose lips
   * landed at different stages folded through themselves when mixed; how soon that is, is
   * `stageOfLip`'s, breaker-front.glsl), how far down the face its toe is then (0 to 1), and how
   * thick it lies on the face when it has come right down. None for a wave whose lip falls clear.
   */
  roller: { from: number; toe: number; thick: number } | null;
}

export const breakerShapesConfig = {
  /** The scale, from the softest to the heaviest: evenly spaced from 0 to 1. */
  scale: [
    // Soft: rounded, and white from the crest down.
    {
      footAhead: 1.25,
      flatness: 2.6,
      upright: 0,
      drawnDown: 0,
      lip: { thrown: 0, falls: 0, atCrest: 0, atTip: 0 },
      carries: 0,
      splashes: 0.9,
      roller: { from: 0, toe: 0, thick: 0.24 },
    },
    // Crumbling: a small lip, which lands high on the face.
    {
      footAhead: 0.95,
      flatness: 1.9,
      upright: 0.55,
      drawnDown: 0,
      lip: { thrown: 0.26, falls: 0.34, atCrest: 0.11, atTip: 0.08 },
      carries: 0.45,
      splashes: 0.95,
      roller: { from: 1, toe: 0.42, thick: 0.28 },
    },
    // Plunging: the lip falls to the foot of the face.
    {
      footAhead: 0.62,
      flatness: 1.5,
      upright: 1,
      drawnDown: 0,
      lip: { thrown: 0.5, falls: 0.9, atCrest: 0.17, atTip: 0.12 },
      carries: 1,
      splashes: 1.0,
      roller: null,
    },
    // Barrelling: it is thrown clear, and there is a tube behind it.
    {
      footAhead: 0.95,
      flatness: 1.5,
      upright: 1,
      drawnDown: 0.04,
      lip: { thrown: 0.95, falls: 0.92, atCrest: 0.19, atTip: 0.14 },
      carries: 1,
      splashes: 1.25,
      roller: null,
    },
    // Heavy: a ledge of water, thick to its tip, with the sea drawn down before it.
    {
      footAhead: 0.88,
      flatness: 1.8,
      upright: 1,
      drawnDown: 0.14,
      lip: { thrown: 1.15, falls: 1.04, atCrest: 0.34, atTip: 0.25 },
      carries: 1,
      splashes: 1.45,
      roller: null,
    },
  ] satisfies BreakerShape[],

  /**
   * How the path along the front is shared out among its parts: each ends at this share of the way
   * along, and the lip's top (or the roller's) at the end.
   */
  path: { faceEnds: 0.4, undersideEnds: 0.62, tipEnds: 0.74 },

  timing: {
    /**
     * The landed lip has become the white mass by this stage: quickly, for on the way the path
     * folds through itself.
     */
    burstFormedBy: 1.14,
    /** A soft wave's roller has come all the way down its face by this stage. */
    rollerDownBy: 2.2,
    /**
     * The hollow under a small lip fills in over so many stages after it lands. (Sooner, the change
     * from lip to roller stood on the crest as a cliff.)
     */
    lipFillsIn: 0.65,
  },

  /**
   * A wave's face has no edge at its foot: the trough ahead curves up into it. So the path runs in
   * along the trough from this far ahead of the foot.
   */
  runIn: 1.0,
  /** A round crest: so far ahead of the crest and so far below it the slope of the face begins. */
  roundCrest: { ahead: 0.17, below: 0.11 },
  /**
   * The white mass a landed lip throws up. It starts low, rises fast at first and slows to its highest,
   * which it reaches at the stage `highestAt`, a second and more after the lip landed: so along a wave
   * that breaks bit by bit it is a long wedge, low where the lip has just come down, as the footage has
   * it. It has settled to `settlesTo` by `settledBy`. Its front runs on ahead of where the lip landed,
   * from `frontAhead[0]` to `frontAhead[1]`.
   */
  splash: {
    startsAs: 0.22,
    highestAt: 1.95,
    settlesTo: 0.7,
    settledBy: 3.2,
    frontAhead: [0.1, 0.8],
  },
  /**
   * A roller is so thick, as a share of its thickest, while its toe is still at the crest; its blunt
   * front takes up this share of its length, and by the crest it has thinned to this much. Between the
   * stages it `settles` at it comes to the same heap as a splash.
   */
  rollers: { startsAs: 0.18, bluntOver: 0.24, atCrest: 0.12, settles: [1.9, 2.9] },

  /**
   * The crest begins to carry its water along at the stage `from`; and in a stage of the wave's
   * breaking the wave goes so many of its own heights, before the lip is thrown and while it is in
   * the air. (By the wave's speed and timing.glsl's stages: nearly the same for every size of wave.)
   */
  crestCarries: { from: -0.8, aStageBefore: 4.5, aStageInTheAir: 1.65 },

  /**
   * The picture of all of them (breaker-shapes-picture.ts): dots across for each, one for each place
   * along the front from its foot to its back; and dots down, one for each stage of its breaking from
   * `firstStage` to `lastStage`.
   */
  picture: { places: 64, stages: 96, firstStage: -1.4, lastStage: 3.8 },
} as const;
