import type { MeshLambertMaterial } from 'three';
import { changeShader } from '../../core/changed-shaders';
import { FULL_TURN, type Triple } from '../../core/maths';
import { cross, mixed, unit } from '../../core/triples';
import { LEAF_PICTURE } from './pandanus-leaf-picture';
import type { Corner, Triangles } from './plant-triangles';

// The fruit: a head of wedge-shaped keys, each standing out of it, orange where ripe. It hangs in a low
// head (a shape says which). (The leaves' material draws it on some trees only: kinds/screw-pine.ts.)
export const FRUIT = {
  /** Half its width and half its length. */
  radii: [0.105, 0.13],
  hangs: 0.2,
  /** So many keys round it and so many rings of them; each stands so far out of the ball and fills so much of its cell. */
  around: 12,
  rings: 7,
  standsOut: 0.24,
  // (its keys are packed tight, with a dark line between them: further apart and darker
  // between, it was "an orange checkerboard")
  keyFills: 0.93,
  key: [0.94, 0.6, 0.18] as Triple,
  between: [0.5, 0.33, 0.1] as Triple,
  atStalk: [0.5, 0.56, 0.2] as Triple,
};

const UP: Triple = [0, 1, 0];

/**
 * A head of keys hanging from `from` the way `hangs` runs: a dark ball with a key standing out of
 * it over each of its cells, each key a facet of its own shade, lit as it faces; or from afar a
 * plain ball of the keys' colour. (Knobbed by pushing every second corner of one ball out, it
 * was smooth wedges, "a tangerine", "peeled segments".)
 */
export function addFruit(into: Triangles, from: Triple, hangs: Triple, hasKeys: boolean): void {
  const { radii, around, rings, standsOut, key, between, atStalk } = FRUIT;
  const middle: Triple = [
    from[0] + hangs[0] * radii[1],
    from[1] + hangs[1] * radii[1],
    from[2] + hangs[2] * radii[1],
  ];
  const axis: Triple = [-hangs[0], -hangs[1], -hangs[2]];
  const first = unit(cross(axis, Math.abs(axis[1]) < 0.9 ? UP : [1, 0, 0]));
  const second = cross(axis, first);
  /** The way out of the ball's middle at so far down it and so far round. */
  const outAt = (down: number, round: number): Triple => [
    Math.sin(down) * (Math.cos(round) * first[0] + Math.sin(round) * second[0]) +
      Math.cos(down) * axis[0],
    Math.sin(down) * (Math.cos(round) * first[1] + Math.sin(round) * second[1]) +
      Math.cos(down) * axis[1],
    Math.sin(down) * (Math.cos(round) * first[2] + Math.sin(round) * second[2]) +
      Math.cos(down) * axis[2],
  ];
  /** A corner on the ball made so many times as large, facing `faces`. */
  const corner = (
    down: number,
    round: number,
    large: number,
    faces: Triple,
    colour: Triple,
  ): Corner => {
    const out = Math.sin(down) * radii[0] * large;
    const along = Math.cos(down) * radii[1] * large;
    return [
      middle[0] +
        out * (Math.cos(round) * first[0] + Math.sin(round) * second[0]) +
        along * axis[0],
      middle[1] +
        out * (Math.cos(round) * first[1] + Math.sin(round) * second[1]) +
        along * axis[1],
      middle[2] +
        out * (Math.cos(round) * first[2] + Math.sin(round) * second[2]) +
        along * axis[2],
      LEAF_PICTURE.plain[0],
      LEAF_PICTURE.plain[1],
      faces[0],
      faces[1],
      faces[2],
      colour,
    ];
  };
  const quad = (
    downs: readonly [number, number],
    rounds: readonly [number, number],
    large: number,
    faces: Triple | null,
    colour: Triple,
  ) => {
    const at = (down: number, round: number) =>
      corner(down, round, large, faces ?? outAt(down, round), colour);
    const a = at(downs[0], rounds[0]);
    const b = at(downs[1], rounds[0]);
    const c = at(downs[1], rounds[1]);
    const d = at(downs[0], rounds[1]);
    into.add(a, b, d);
    into.add(b, c, d);
  };
  for (let ring = 0; ring < rings; ring++) {
    for (let segment = 0; segment < around; segment++) {
      const downs: [number, number] = [(ring / rings) * Math.PI, ((ring + 1) / rings) * Math.PI];
      // (each ring of keys is set half a key round from the last, as bricks are)
      const set = ring % 2 === 0 ? 0 : 0.5;
      const rounds: [number, number] = [
        ((segment + set) / around) * FULL_TURN,
        ((segment + set + 1) / around) * FULL_TURN,
      ];
      // (green towards its stalk, and no two keys one shade)
      const ripe = Math.min(1, ring / (rings * 0.45));
      const shade = 0.82 + 0.36 * (0.5 + 0.5 * Math.sin(ring * 7.3 + segment * 4.1));
      const colour = mixed(atStalk, key, ripe).map((c) => c * shade) as [number, number, number];
      if (!hasKeys) {
        quad(downs, rounds, 1, null, colour);
        continue;
      }
      quad(downs, rounds, 1, null, between);
      // The key: the cell drawn in towards its own middle and stood out of the ball, rising to
      // a point at its middle, lighter there and darker at its rim. (Flat, the keys were "a
      // grid painted on a ball".)
      const downMid = (downs[0] + downs[1]) / 2;
      const roundMid = (rounds[0] + rounds[1]) / 2;
      const drawnIn = (value: number, mid: number) => mid + (value - mid) * FRUIT.keyFills;
      const rim = colour.map((c) => c * 0.72) as [number, number, number];
      const lit = colour.map((c) => c * 1.12) as [number, number, number];
      const rimAt = (down: number, round: number) =>
        corner(
          drawnIn(down, downMid),
          drawnIn(round, roundMid),
          1 + standsOut * 0.4,
          outAt(down, round),
          rim,
        );
      const peak = corner(downMid, roundMid, 1 + standsOut, outAt(downMid, roundMid), lit);
      const round4 = [
        rimAt(downs[0], rounds[0]),
        rimAt(downs[1], rounds[0]),
        rimAt(downs[1], rounds[1]),
        rimAt(downs[0], rounds[1]),
      ];
      for (let side = 0; side < 4; side++) into.add(round4[side], round4[(side + 1) % 4], peak);
    }
  }
}

/**
 * Has the leaves' material draw the fruit on this share of the trees only, each tree by where it
 * stands: what reads the picture's plain rows is the fruit, and on a tree without, it is drawn
 * to a point at the tree's foot, inside its trunk.
 */
export function bearingFruitOnSome(
  material: MeshLambertMaterial,
  share: number,
): MeshLambertMaterial {
  changeShader(material, (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      [
        '#include <begin_vertex>',
        '#ifdef USE_INSTANCING',
        ' float treeOfItsOwn = fract( sin( dot( instanceMatrix[3].xz, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );',
        ` transformed *= 1.0 - step( uv.y, ${(30 / 256).toFixed(3)} ) * step( ${share.toFixed(2)}, treeOfItsOwn );`,
        '#endif',
      ].join('\n'),
    );
  });
  return material;
}
