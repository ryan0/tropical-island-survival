// What plant-bench.ts draws: for each kind of plant, one of it that stands on the island, from the
// distances a player sees it at, each beside the photograph it is to be told from.
//
// The bar is Ryan's (docs/ROADMAP_HISTORY.md, "The plants against photographs"): a plant of the ground or
// the lower canopy is judged at arm's length and at walking distance; a tall tree at arm's length
// for its trunk and foot, its crown from under it and from 10 to 30 m.

export interface BenchView {
  /** Names the picture, after the bench: `hedge-at-arms-length`. */
  name: string;
  /** How far the eye is from the plant's foot, level, in metres. */
  away: number;
  /** The eye's height above the ground it stands over. */
  eye: number;
  /** The height above the plant's foot that the eye looks at. */
  aim: number;
  /** Where the eye stands round the plant, in degrees as the island's directions go: 90 is south of it, seaward at home. */
  bearing: number;
  /**
   * Degrees, top to bottom. At the bench's 900 dots, 50 shows a thing at the size of the phone's
   * own dots (the phone held upright draws some 18 dots to a degree); less is a closer look than
   * the phone gives.
   */
  fieldOfView?: number;
  /** The photograph laid beside it, from the folder of reference photographs. */
  photo?: string;
  /** The time of day, 0.5 at noon: the usual is mid afternoon, when shapes show. */
  dayPhase?: number;
  cloudCover?: number;
}

export interface Bench {
  name: string;
  /** The name its meshes carry in the scene (src/world/plants/plant-kind.ts). */
  kind: string;
  /** The one drawn is the one of its kind nearest this spot (x, z). */
  near: readonly [number, number];
  views: BenchView[];
  /** More photographs of it, laid under the views. */
  photos?: string[];
  /** Only one that springs from the ground will do: a young palm's frond, not a crown's. */
  onTheGround?: boolean;
  /** Drawn with every other kind of plant left out: for one that stands in among others. */
  alone?: boolean;
}

const HOME_SHORE: readonly [number, number] = [10, 152];

export const plantBenches: Bench[] = [
  {
    name: 'hedge',
    kind: 'beachShrub',
    near: HOME_SHORE,
    views: [
      {
        name: 'at-arms-length',
        away: 1.3,
        eye: 1.6,
        aim: 0.9,
        bearing: 90,
        photo: 'islet-plants/naupaka-leaves-in-sun-with-hand-for-scale-maui.jpg',
      },
      {
        name: 'walking-up',
        away: 4,
        eye: 1.7,
        aim: 0.8,
        bearing: 90,
        photo: 'islet-plants/naupaka-rosettes-rising-out-of-dune-sand-midway.jpg',
      },
      {
        name: 'walking-up-under-cloud',
        away: 3,
        eye: 1.7,
        aim: 0.6,
        bearing: 90,
        cloudCover: 1,
        dayPhase: 0.5,
        photo: 'islet-plants/naupaka-mound-edge-meeting-beach-sand-midway.jpg',
      },
      {
        name: 'from-the-beach',
        away: 9,
        eye: 1.7,
        aim: 1,
        bearing: 90,
        photo: 'islet-plants/naupaka-hedge-along-top-of-beach-midway.jpg',
      },
    ],
  },
  {
    // Walking up to it: nothing may be seen to change from one step to the next.
    name: 'hedge-coming-up',
    kind: 'beachShrub',
    near: HOME_SHORE,
    views: [
      { name: 'from-13-m', away: 13, eye: 1.7, aim: 0.8, bearing: 90, fieldOfView: 30 },
      { name: 'from-10-m', away: 10, eye: 1.7, aim: 0.8, bearing: 90, fieldOfView: 30 },
      { name: 'from-8-m', away: 8, eye: 1.7, aim: 0.8, bearing: 90, fieldOfView: 30 },
      { name: 'from-6-m', away: 6, eye: 1.7, aim: 0.8, bearing: 90, fieldOfView: 30 },
      { name: 'from-4-m', away: 4, eye: 1.7, aim: 0.8, bearing: 90, fieldOfView: 30 },
    ],
  },
  {
    // From where its far shape takes over from its nearer one (`simplerBeyond`): the two must be
    // the one bush from here.
    name: 'hedge-far-off',
    kind: 'beachShrub',
    near: HOME_SHORE,
    views: [
      { name: 'from-36-m', away: 36, eye: 1.7, aim: 0.8, bearing: 90, fieldOfView: 20 },
      { name: 'from-26-m', away: 26, eye: 1.7, aim: 0.8, bearing: 90, fieldOfView: 20 },
    ],
  },
  {
    // The hedge's young, at its bushes' feet: looked down on from a step away, and from the beach.
    name: 'hedge-young',
    kind: 'youngBeachShrub',
    near: [5, 162],
    views: [
      {
        name: 'at-the-feet',
        away: 1,
        eye: 1.6,
        aim: 0.15,
        bearing: 90,
        photo: 'islet-plants/naupaka-low-plant-on-sand-from-above-laysan.jpg',
      },
      {
        name: 'walking-up',
        away: 3,
        eye: 1.7,
        aim: 0.2,
        bearing: 90,
        photo: 'islet-plants/naupaka-rosettes-rising-out-of-dune-sand-midway.jpg',
      },
      {
        name: 'from-the-beach',
        away: 8,
        eye: 1.7,
        aim: 0.3,
        bearing: 90,
        photo: 'islet-plants/naupaka-mound-edge-meeting-beach-sand-midway.jpg',
      },
    ],
  },
  {
    name: 'creepers',
    kind: 'vineMat',
    near: [10, 158],
    views: [
      { name: 'at-the-feet', away: 0.9, eye: 1.6, aim: 0, bearing: 90 },
      { name: 'walking-up', away: 3, eye: 1.7, aim: 0, bearing: 90 },
    ],
  },
  {
    name: 'grass',
    kind: 'grass-seedHeads',
    near: [-8, 145],
    views: [
      { name: 'at-the-feet', away: 1.1, eye: 1.6, aim: 0.25, bearing: 90 },
      { name: 'walking-up', away: 3, eye: 1.7, aim: 0.3, bearing: 90 },
    ],
  },
  {
    name: 'bunchgrass',
    kind: 'grass-dune',
    near: [10, 158],
    views: [
      {
        name: 'at-the-feet',
        away: 1.1,
        eye: 1.6,
        aim: 0.2,
        bearing: 90,
        photo: 'islet-plants/lepturus-tussock-green-and-dead-blades-knee-height-midway.jpg',
      },
      {
        name: 'walking-up',
        away: 3,
        eye: 1.7,
        aim: 0.3,
        bearing: 90,
        photo: 'islet-plants/lepturus-tussock-on-beach-sand-from-knee-height-laysan.jpg',
      },
    ],
  },
  {
    name: 'palm-from-the-ground',
    kind: 'palmTrunk',
    near: [-8, 145],
    views: [
      // (among the trunks under the canopy, where a trunk that takes no shadow stands out)
      { name: 'under-the-canopy', away: 7, eye: 1.6, aim: 1.6, bearing: 300, fieldOfView: 60 },
      { name: 'trunk-at-arms-length', away: 0.9, eye: 1.6, aim: 1.4, bearing: 90 },
      { name: 'foot', away: 1.8, eye: 1.6, aim: 0.2, bearing: 200 },

      { name: 'from-under', away: 2.5, eye: 1.6, aim: 7, bearing: 90, fieldOfView: 70 },
    ],
  },
  {
    // Far enough back that the bark's picture is seen many times over: does its repeating show?
    // (Alone: a trunk seen whole has no shrub in front of it.)
    name: 'palm-trunk',
    kind: 'palmTrunk',
    alone: true,
    near: [-8, 145],
    views: [
      { name: 'from-3-m', away: 3, eye: 1.6, aim: 1.8, bearing: 200, fieldOfView: 60 },
      { name: 'whole', away: 7, eye: 1.6, aim: 3.5, bearing: 200, fieldOfView: 60 },
      { name: 'two-palms', away: 4, eye: 1.6, aim: 1.6, bearing: 20, fieldOfView: 75 },
      // (several trunks at once, to see that no two are the one colour: Ryan, 7 December 2026,
      // "not enough variation from tree to tree or top to bottom")
      { name: 'many-palms', away: 16, eye: 1.6, aim: 3, bearing: 20, fieldOfView: 75 },
      {
        name: 'many-palms-the-other-way',
        away: 16,
        eye: 1.6,
        aim: 3,
        bearing: 200,
        fieldOfView: 75,
      },
    ],
  },
  {
    name: 'young-palm',
    kind: 'palmFronds',
    onTheGround: true,
    near: [-8, 142],
    views: [
      {
        name: 'at-arms-length',
        away: 1.6,
        eye: 1.6,
        aim: 0.9,
        bearing: 90,
        photo: 'islet-plants/young-coconut-seedling-split-leaves-nut-on-ground-midway.jpg',
      },
      {
        name: 'walking-up',
        away: 5,
        eye: 1.7,
        aim: 1,
        bearing: 90,
        fieldOfView: 60,
        photo:
          'islet-plants/young-coconut-juveniles-head-high-under-tall-palm-with-person-midway.jpg',
      },
    ],
  },
  {
    name: 'fallen-frond',
    kind: 'fallenFrond',
    near: [-14, 136],
    views: [{ name: 'at-the-feet', away: 1.2, eye: 1.6, aim: 0, bearing: 90 }],
  },
  {
    name: 'fallen-nut',
    kind: 'coconut',
    // (the nut nearest [-14, 136] lies under a pandanus's root)
    near: [-22, 132],
    views: [
      { name: 'at-the-feet', away: 0.7, eye: 1.6, aim: 0, bearing: 90, fieldOfView: 35 },
      { name: 'walking-up', away: 2.2, eye: 1.7, aim: 0, bearing: 200, fieldOfView: 45 },
    ],
  },
  {
    name: 'stump',
    kind: 'stump',
    near: [-8, 145],
    views: [{ name: 'walking-up', away: 2.2, eye: 1.6, aim: 0.3, bearing: 90 }],
  },
  {
    name: 'beach-pea',
    kind: 'peaMat',
    near: [-8, 145],
    views: [
      {
        name: 'at-the-feet',
        away: 0.9,
        eye: 1.6,
        aim: 0.05,
        bearing: 90,
        photo: 'islet-plants/beach-pea-runner-on-sand-from-above-taiwan.jpg',
      },
      { name: 'walking-up', away: 3, eye: 1.7, aim: 0.05, bearing: 200 },
    ],
  },
  {
    name: 'fern',
    kind: 'fern',
    near: [-8, 138],
    views: [
      {
        name: 'at-arms-length',
        away: 1.3,
        eye: 1.6,
        aim: 0.3,
        bearing: 90,
        photo: 'islet-plants/atoll-fern-ground-cover-at-foot-of-coconut-palms-rakahanga.jpg',
      },
      { name: 'walking-up', away: 4, eye: 1.7, aim: 0.3, bearing: 200 },
    ],
  },
  {
    name: 'sprouted-nut',
    kind: 'sproutedNut',
    near: [-22, 131],
    views: [
      {
        name: 'at-arms-length',
        away: 1.3,
        eye: 1.6,
        aim: 0.35,
        bearing: 90,
        photo: 'islet-plants/young-coconut-seedling-split-leaves-nut-on-ground-midway.jpg',
      },
      {
        name: 'walking-up',
        away: 4,
        eye: 1.7,
        aim: 0.4,
        bearing: 200,
        photo: 'islet-plants/young-coconut-sprouted-nut-on-white-sand-aitutaki.jpg',
      },
    ],
  },
  {
    name: 'fallen-trunk',
    kind: 'fallenTrunk',
    near: [-8, 145],
    views: [
      { name: 'walking-up', away: 4, eye: 1.7, aim: 0.2, bearing: 60 },
      { name: 'its-broken-end', away: 1.6, eye: 1.6, aim: 0.2, bearing: 150 },
    ],
  },
  {
    name: 'fallen-leaf',
    kind: 'fallenLeaf',
    near: [-8, 140],
    views: [
      { name: 'at-the-feet', away: 1.2, eye: 1.6, aim: 0, bearing: 90 },
      { name: 'crouched', away: 0.7, eye: 0.7, aim: 0, bearing: 200 },
      { name: 'walking-up', away: 5, eye: 1.7, aim: 0, bearing: 60 },
    ],
  },
  {
    name: 'dead-bush',
    kind: 'deadBush',
    near: HOME_SHORE,
    views: [
      { name: 'walking-up', away: 4, eye: 1.7, aim: 0.4, bearing: 60 },
      { name: 'at-arms-length', away: 1.5, eye: 1.6, aim: 0.5, bearing: 150 },
      { name: 'from-12-m', away: 12, eye: 1.7, aim: 0.5, bearing: 100, fieldOfView: 40 },
    ],
  },
  {
    name: 'driftwood',
    kind: 'driftwood',
    near: HOME_SHORE,
    views: [
      { name: 'walking-up', away: 4, eye: 1.7, aim: 0.2, bearing: 60 },
      { name: 'at-the-feet', away: 1.6, eye: 1.6, aim: 0.1, bearing: 150 },
      { name: 'from-12-m', away: 12, eye: 1.7, aim: 0.3, bearing: 100, fieldOfView: 40 },
    ],
  },
  {
    name: 'spider-lily',
    kind: 'rosette',
    near: [-8, 145],
    views: [
      {
        name: 'at-arms-length',
        away: 1.3,
        eye: 1.6,
        aim: 0.5,
        bearing: 90,
        photo: 'islet-plants/spider-lily-flower-head-and-leaf-bases-close-manihiki.jpg',
      },
      {
        name: 'walking-up',
        away: 3.5,
        eye: 1.7,
        aim: 0.5,
        bearing: 90,
        photo: 'islet-plants/spider-lily-clump-in-flower-on-sand-manihiki.jpg',
      },
    ],
  },
  {
    name: 'beach-sunflower',
    kind: 'beachSunflower',
    near: [-8, 142],
    views: [
      {
        name: 'at-arms-length',
        away: 1.5,
        eye: 1.6,
        aim: 0.7,
        bearing: 90,
        photo:
          'islet-plants/beach-sunflower-opposite-toothed-leaves-and-flower-close-meedhoo-maldives.jpg',
      },
      {
        name: 'walking-up',
        away: 4.5,
        eye: 1.7,
        aim: 0.7,
        bearing: 90,
        photo: 'islet-plants/beach-sunflower-thicket-over-shrubs-at-top-of-beach-maldives.jpg',
      },
      // (for a critic, who had two pictures to go by: the other side, its foot, from above, under
      // cloud, from further off)
      { name: 'from-the-other-side', away: 1.6, eye: 1.5, aim: 0.6, bearing: 250 },
      { name: 'foot-and-stems', away: 1.2, eye: 0.9, aim: 0.25, bearing: 160 },
      { name: 'from-above', away: 1.2, eye: 2.2, aim: 0.4, bearing: 30, fieldOfView: 60 },
      {
        name: 'walking-up-under-cloud',
        away: 4.5,
        eye: 1.7,
        aim: 0.7,
        bearing: 200,
        cloudCover: 1,
      },
      { name: 'from-9-m', away: 9, eye: 1.7, aim: 0.7, bearing: 90, fieldOfView: 35 },
    ],
  },
  {
    name: 'scrub',
    kind: 'scrubBush',
    near: [-8, 140],
    views: [
      { name: 'at-arms-length', away: 1.6, eye: 1.6, aim: 1, bearing: 90 },
      { name: 'walking-up', away: 5, eye: 1.7, aim: 1.2, bearing: 90 },
      // (for a critic: its stems and foot, its leaves from under them, its outline, under cloud)
      { name: 'from-the-other-side', away: 1.8, eye: 1.5, aim: 1, bearing: 250 },
      { name: 'foot-and-stems', away: 1.3, eye: 1, aim: 0.3, bearing: 160 },
      {
        name: 'leaves-from-under-them',
        away: 0.8,
        eye: 1.2,
        aim: 2.2,
        bearing: 40,
        fieldOfView: 65,
      },
      {
        name: 'outline-against-the-sky',
        away: 6,
        eye: 0.6,
        aim: 1.6,
        bearing: 300,
        fieldOfView: 45,
      },
      { name: 'walking-up-under-cloud', away: 5, eye: 1.7, aim: 1.2, bearing: 200, cloudCover: 1 },
      { name: 'from-10-m', away: 10, eye: 1.7, aim: 1.2, bearing: 90, fieldOfView: 35 },
    ],
  },
  {
    name: 'pandanus',
    kind: 'screwPine',
    near: [0, 140],
    views: [
      { name: 'roots-at-arms-length', away: 1.4, eye: 1.6, aim: 0.7, bearing: 90 },
      { name: 'roots-from-the-other-side', away: 1.4, eye: 1.4, aim: 0.6, bearing: 250 },
      { name: 'trunk-and-fork', away: 1.8, eye: 1.6, aim: 2.0, bearing: 20 },
      { name: 'leaves-at-arms-length', away: 2.2, eye: 1.6, aim: 2.8, bearing: 200 },
      { name: 'outline-against-the-sky', away: 9, eye: 0.5, aim: 3, bearing: 300, fieldOfView: 45 },
      { name: 'from-14-m', away: 14, eye: 1.7, aim: 2.4, bearing: 90, fieldOfView: 30 },
      { name: 'under-the-crown', away: 2.5, eye: 1.6, aim: 2.6, bearing: 90, fieldOfView: 60 },
      // (its fruit hangs in a low head: from four sides, so that one of them shows it)
      { name: 'fruit-from-the-north', away: 2.4, eye: 1.7, aim: 3, bearing: 0, fieldOfView: 50 },
      { name: 'fruit-from-the-south', away: 2.4, eye: 1.7, aim: 3, bearing: 180, fieldOfView: 50 },
      { name: 'fruit-from-the-west', away: 2.4, eye: 1.7, aim: 3, bearing: 270, fieldOfView: 50 },
      { name: 'walking-up', away: 7, eye: 1.7, aim: 2, bearing: 90 },
    ],
  },
  {
    // The broadleaf tree (Cordia) round the home clearing: its leaves begin above a man's head.
    name: 'broadleaf',
    kind: 'broadleafTree',
    near: [-8, 130],
    views: [
      { name: 'trunk-at-arms-length', away: 1.6, eye: 1.6, aim: 1.3, bearing: 90 },
      { name: 'fork-from-a-step-away', away: 1.4, eye: 1.7, aim: 2.0, bearing: 20 },
      { name: 'fork-from-the-other-side', away: 1.4, eye: 1.6, aim: 2.0, bearing: 200 },
      { name: 'foot', away: 1.5, eye: 1.2, aim: 0.25, bearing: 140 },
      { name: 'leaves-from-under-them', away: 2.4, eye: 1.6, aim: 3.2, bearing: 90 },
      { name: 'crown-from-underneath', away: 0.9, eye: 1.6, aim: 5, bearing: 60, fieldOfView: 70 },
      { name: 'walking-up', away: 7, eye: 1.7, aim: 2.4, bearing: 90 },
      { name: 'walking-up-under-cloud', away: 7, eye: 1.7, aim: 2.4, bearing: 200, cloudCover: 1 },
      { name: 'from-15-m', away: 15, eye: 1.7, aim: 2.6, bearing: 90, fieldOfView: 30 },
      {
        name: 'outline-against-the-sky',
        away: 9,
        eye: 0.5,
        aim: 3.6,
        bearing: 300,
        fieldOfView: 45,
      },
    ],
  },
  {
    // The grove's tree (Pisonia): tall, pale-trunked, its roof far overhead.
    name: 'grove',
    kind: 'groveTree',
    near: [40, 110],
    views: [
      { name: 'trunk-at-arms-length', away: 1.8, eye: 1.6, aim: 1.4, bearing: 90 },
      { name: 'trunks-from-the-other-side', away: 2.2, eye: 1.6, aim: 1.6, bearing: 250 },
      { name: 'foot-and-roots', away: 2.6, eye: 1.4, aim: 0.3, bearing: 140 },
      // (a fresh critic, 7 December 2026: "the limbs end in flat caps hanging above the litter".
      // From one spot close to, what was wrong with the foot could not be told.)
      { name: 'foot-from-5-m', away: 5, eye: 1.6, aim: 0.8, bearing: 140 },
      { name: 'foot-from-the-other-side', away: 3.2, eye: 1.5, aim: 0.4, bearing: 320 },
      { name: 'fork-from-below', away: 2, eye: 1.6, aim: 4, bearing: 20, fieldOfView: 60 },
      { name: 'roof-from-underneath', away: 1.2, eye: 1.6, aim: 10, bearing: 60, fieldOfView: 75 },
      { name: 'walking-up', away: 12, eye: 1.7, aim: 5, bearing: 90, fieldOfView: 60 },
      {
        name: 'walking-up-under-cloud',
        away: 12,
        eye: 1.7,
        aim: 5,
        bearing: 200,
        fieldOfView: 60,
        cloudCover: 1,
      },
      { name: 'from-30-m', away: 30, eye: 1.7, aim: 6, bearing: 90, fieldOfView: 35 },
    ],
  },
  {
    name: 'heliotrope',
    kind: 'treeHeliotrope',
    near: [-30, 150],
    views: [
      { name: 'at-arms-length', away: 1.6, eye: 1.6, aim: 1.2, bearing: 90 },
      // (its crown hangs to a man's height: the leaves at its edge are met at arm's length)
      { name: 'leaves-at-arms-length', away: 2.6, eye: 1.6, aim: 2.3, bearing: 90 },
      { name: 'walking-up', away: 6, eye: 1.7, aim: 1.5, bearing: 90 },
      { name: 'walking-up-under-cloud', away: 6, eye: 1.7, aim: 1.5, bearing: 200, cloudCover: 1 },
      { name: 'from-12-m', away: 12, eye: 1.7, aim: 1.8, bearing: 90, fieldOfView: 30 },
      // (Ryan, 7 December 2026: "gaps where the branches meet", "the trunk looks inverted up
      // close", "floating leaves": its fork from a step away on two sides, its foot, its crown
      // from underneath and its outline against the sky were none of them looked at)
      { name: 'fork-from-a-step-away', away: 1.3, eye: 1.7, aim: 1.2, bearing: 20 },
      { name: 'fork-from-the-other-side', away: 1.3, eye: 1.5, aim: 1.2, bearing: 200 },
      { name: 'foot', away: 1.5, eye: 1.2, aim: 0.25, bearing: 140 },
      {
        name: 'crown-from-underneath',
        away: 0.9,
        eye: 1.6,
        aim: 4.2,
        bearing: 60,
        fieldOfView: 70,
      },
      { name: 'outline-against-the-sky', away: 14, eye: 0.5, aim: 3, bearing: 0, fieldOfView: 30 },
    ],
  },
];
