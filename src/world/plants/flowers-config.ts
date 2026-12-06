// Distances are metres. A pair is a range: lowest, highest. Ground heights are measured from
// still sea level; a flower's size is a multiple of its model's.

export const flowersConfig = {
  count: 350,
  /** They grow within this far of the middle of home, on ground at least so high, clear of rocks and paths. */
  lowestGround: 1.45,
  reachFromHome: 60,
  clearOfRocks: 0.1,
  clearOfPaths: 1.5,
  triesEach: 800,
  size: [0.7, 1.4],
  stemHeight: 0.2,
  stem: 0x3f7a2c,
  /**
   * What flowers where (docs/ISLET.md): the pink-purple trumpets of the beach morning glory out
   * among the creepers on the back of the ocean beach; the yellow of the beach pea and its like
   * under the hedge and the small trees; white and a little yellow in the islet's middle. And the
   * share of the spots tried in each that are taken: the creepers flower thickest. A creeper's
   * flower sits a hand above the sand, on a third of the stem the others stand on.
   */
  amongCreepers: { blooms: [0xd77bd0, 0xc566c4, 0xe59ad8], taken: 1, stemShare: 0.35 },
  underScrub: { blooms: [0xffe14a, 0xffd23a, 0xffffff], taken: 0.22, stemShare: 1 },
  inTheMiddle: { blooms: [0xffffff, 0xffffff, 0xffe14a], taken: 0.1, stemShare: 1 },
  /** How far behind the hedge's back the scrub's flowers go on, in metres. */
  underScrubFor: 9,
} as const;
