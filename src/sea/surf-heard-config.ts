// Distances are metres. The wave model gives a landing lip and white water from 0 to 1, and here each counts by the
// wave's height as well.

export const surfHeardConfig = {
  /** Spots looked at in every frame on each break, scattered over the water where it can be white. */
  breaks: {
    reef: { spots: 24, alongEachWay: 70, fromLine: [-34, 22] },
    shore: { spots: 16, alongEachWay: 14, fromLine: [-9, 3] },
  },
  /**
   * How well each part carries: it is half as loud this far off. (The high part of a sound is lost on the way: the reef's
   * hiss does not reach the beach, and its thump and roar do.)
   */
  carries: { thump: 60, roar: 60, hiss: 7 },
  /** So much on an average spot, in metres of wave, is as loud as each part gets. */
  loudestAt: { thump: 0.05, roar: 0.22, hiss: 0.1 },
  /**
   * How quickly each follows the waves as it grows and as it dies away: the share of the way a second. (A lip lands at
   * once; the foam it leaves fizzes on.)
   */
  grows: { thump: 14, roar: 3, hiss: 5 },
  dies: { thump: 3.5, roar: 1.6, hiss: 1.1 },
} as const;
