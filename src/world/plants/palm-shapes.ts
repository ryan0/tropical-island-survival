import {
  BufferGeometry,
  Float32BufferAttribute,
  CubicBezierCurve3,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type BufferAttribute,
} from 'three';
import { smoothstep, type Rgb } from '../../core/maths';
import { FROND_ENDS, frondReachesOut } from './palm-pictures';
import { palmsConfig, type TrunkConfig, type TrunkDetail } from './palms-config';

export interface ColouredShape {
  shape: BufferGeometry;
  /** The colour its picture is multiplied by. */
  colour: Rgb;
}

const TRUNK_RADIUS = 0.2;
/** The bark is drawn as its picture is. */
const WOOD: Rgb = [1, 1, 1];

/**
 * How far out a frond's strip goes at each end of each of its pieces, as a share of the picture's
 * half: as little as leaves no leaflet outside it.
 */
function outlineInPieces(pieces: number): number[] {
  const LOOKED_AT = 12;
  const at = (piece: number) => frondReachesOut((piece / pieces) * FROND_ENDS);
  const out = Array.from({ length: pieces + 1 }, (_, j) => at(j));
  for (let j = 0; j < pieces; j++) {
    let short = 0;
    for (let look = 1; look < LOOKED_AT; look++) {
      const share = look / LOOKED_AT;
      short = Math.max(short, at(j + share) - (out[j] + (out[j + 1] - out[j]) * share));
    }
    out[j] = Math.min(1, out[j] + short);
    out[j + 1] = Math.min(1, out[j + 1] + short);
  }
  return out;
}

/**
 * The strip a frond's picture is on, in `pieces` along its length. It arches up from the crown
 * and droops at the tip, its two halves hanging down from the midrib.
 */
export function createFrondShape(pieces: number): BufferGeometry {
  const { length, halfWidth } = palmsConfig.fronds;
  const reachesOut = outlineInPieces(pieces);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= pieces; j++) {
    const u = (j / pieces) * FROND_ENDS;
    const x = length * (u - 0.2 * u * u * u);
    const y = length * (0.5 * u - 0.92 * u * u);
    const out = reachesOut[j];
    const width = out * halfWidth * (0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, 0.15 + 0.8 * u)));
    // The two halves hang a little from the midrib, more towards the tip.
    const hang = 0.42 + 0.6 * u;
    positions.push(x, y - hang * width, -width, x, y, 0, x, y - hang * width, width);
    uvs.push(u, 0.5 - 0.5 * out, u, 0.5, u, 0.5 + 0.5 * out);
  }
  // Each piece is four triangles between two rows of three corners: edge, midrib, edge.
  for (let j = 0; j < pieces; j++) {
    const a = j * 3;
    indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(positions, 3));
  shape.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  return shape;
}

/** One of the coconuts under the crown, the `n`th round the trunk from its top. */
function createCoconut(top: TrunkConfig['top'], n: number, detail: TrunkDetail): BufferGeometry {
  const { radius, tallness, apart, out, belowTop } = palmsConfig.coconuts;
  const coconut = new SphereGeometry(
    radius,
    detail.coconutSegmentsRound,
    detail.coconutSegmentsDown,
  );
  coconut.scale(1, tallness, 1);
  coconut.translate(
    top[0] + Math.cos(n * apart) * out,
    top[1] - belowTop,
    Math.sin(n * apart) * out,
  );
  // It takes one colour, from the middle of the bark picture.
  const uv = coconut.attributes.uv;
  // (off the picture: the bark's material knows a coconut by it, and gives it no bark)
  for (let i = 0; i < uv.count; i++) uv.setXY(i, -1, -1);
  return coconut;
}

/** A trunk, standing on its foot at the origin, with its coconuts as part of the same shape. */
export function createTrunkShape(trunk: TrunkConfig, detail: TrunkDetail): BufferGeometry {
  const { foot, bend, top, girth } = trunk;
  const { segmentsAlong, segmentsRound } = detail;
  // Its line is the curve from its foot, drawn towards `bend`, to its top, but for how it
  // leaves the ground: no flatter than `leansAtMost` (outwards for each metre up), however it
  // leans above. (A leaning palm left the sand as flat as its curve began: its foot was "a
  // straight drum" lying in the sand, its open end standing out of it, where a real one's is
  // "a broad upright mound and the trunk curves out of it".)
  const setsOutBy = [(2 / 3) * (bend[0] - foot[0]), (2 / 3) * (bend[1] - foot[1])];
  const leansAtMost = palmsConfig.foot.leansAtMost * setsOutBy[1];
  const line = new CubicBezierCurve3(
    new Vector3(foot[0], foot[1], 0),
    new Vector3(
      foot[0] + Math.max(-leansAtMost, Math.min(leansAtMost, setsOutBy[0])),
      foot[1] + setsOutBy[1],
      0,
    ),
    new Vector3(top[0] + (2 / 3) * (bend[0] - top[0]), top[1] + (2 / 3) * (bend[1] - top[1]), 0),
    new Vector3(top[0], top[1], 0),
  );
  const { ringsAtItsFoot } = detail;
  const rings = segmentsAlong + ringsAtItsFoot.length;
  const tube = new TubeGeometry(line, rings, TRUNK_RADIUS, segmentsRound, false);
  // A swollen foot, and a boss of fibre and old leaf bases under the crown. (The foot swells
  // half as much again as it did: a trunk met the sand "on a hard line, with no flare".)
  const thicknessAlong = (u: number) =>
    girth * (1.25 - 0.62 * u + 1.5 * Math.exp(-u * 16) + 0.75 * Math.exp(-(1 - u) * 9));
  const position = tube.attributes.position;
  const uv = tube.attributes.uv;
  const middle = new Vector3();
  const moved = new Vector3();
  const runs = new Vector3();
  const normal = tube.attributes.normal;
  const atItsFoot = palmsConfig.foot;
  // Where each ring of corners stands along the trunk: one under the ground, those of its foot
  // at their heights, and the rest evenly from the last of them to the top. (The tube made
  // them evenly spaced: each is moved along the trunk's line and turned square to it there.
  // Left tilted as the tube had them, a leaning palm's foot was a drum sheared over.)
  const lastOfTheFoot =
    ringsAtItsFoot.length === 0 ? 0 : uAtHeight(line, ringsAtItsFoot[ringsAtItsFoot.length - 1]);
  const ringStandsAt = (ring: number): number => {
    if (ring === 0) return 0;
    if (ring <= ringsAtItsFoot.length) return uAtHeight(line, ringsAtItsFoot[ring - 1]);
    const above = (ring - ringsAtItsFoot.length) / (rings - ringsAtItsFoot.length);
    return lastOfTheFoot + (1 - lastOfTheFoot) * above;
  };
  const standsAt: number[] = [];
  const aboveTheGround: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const ring = Math.min(rings, Math.floor(i / (segmentsRound + 1)));
    const u = ringStandsAt(ring);
    standsAt.push(u);
    line.getPointAt(ring / rings, middle);
    line.getTangentAt(ring / rings, runs);
    // (a trunk's line lies in one plane, so a ring is turned about the plane's own way: what
    // of a corner lay across the line where the tube put it lies across it where it stands)
    const acrossWasX = -runs.y;
    const acrossWasY = runs.x;
    line.getPointAt(u, moved);
    line.getTangentAt(u, runs);
    const acrossX = -runs.y;
    const acrossY = runs.x;
    const out =
      (position.getX(i) - middle.x) * acrossWasX + (position.getY(i) - middle.y) * acrossWasY;
    // Its foot swells over its last two hands' height, less in its last hand's breadth above
    // the sand, and stands out in knobs there, where its roots break out of it by the hundred,
    // more to one side than the other: so far round the trunk this corner is, and so high
    // above the ground. (By its own height, and not by how far along the trunk its ring is: a
    // leaning palm's foot was a drum lying in the sand, swollen and dark all round up to one
    // ring, "a straight drum joined at a kink", where a real one is a mound at the ground
    // that the trunk curves out of.)
    const round = ((i % (segmentsRound + 1)) / segmentsRound) * Math.PI * 2;
    const aboveGround = Math.max(0, moved.y + out * acrossY * thicknessAlong(u));
    aboveTheGround.push(aboveGround);
    const spread =
      atItsFoot.spreads *
      (Math.exp(-aboveGround / atItsFoot.spreadsWithin) -
        atItsFoot.tucksIn * Math.exp(-aboveGround / atItsFoot.tucksInWithin));
    const lopsided = 1 + atItsFoot.lopsidedBy * Math.cos(round + 0.7);
    const knobbed =
      (Math.sin(atItsFoot.knobs * round + 1.3) +
        0.6 * Math.sin((atItsFoot.knobs + 3) * round + 4.1)) *
      Math.exp(-aboveGround / atItsFoot.knobbedWithin);
    const thickness = thicknessAlong(u) * (1 + spread * lopsided + atItsFoot.knobbedBy * knobbed);
    position.setXYZ(
      i,
      moved.x + out * acrossX * thickness,
      moved.y + out * acrossY * thickness,
      moved.z + (position.getZ(i) - middle.z) * thickness,
    );
    const facesOut = normal.getX(i) * acrossWasX + normal.getY(i) * acrossWasY;
    normal.setXY(i, facesOut * acrossX, facesOut * acrossY);
    // (its bark runs along it by how far along it a corner is)
    uv.setX(i, u);
  }
  // (The tube's own normals are kept: recomputed, they leave a hard light and dark seam down one side.)

  // From its foot to its top a trunk is not one colour: dark and stained where it stands in the
  // damp and its roots break out, pale and weathered up its middle, browner under the crown,
  // where the bark is young and the fibre of old leaf bases still clings.
  const { foot: atFoot, rootBand, underCrown } = palmsConfig.bark.upTheTrunk;
  const shades = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const u = standsAt[i];
    const nearFoot = 1 - smoothstep(0, atFoot.to, u);
    const nearCrown = smoothstep(underCrown.from, 1, u);
    const inItsRootBand = Math.exp(-aboveTheGround[i] / rootBand.within);
    for (let channel = 0; channel < 3; channel++) {
      shades[i * 3 + channel] =
        (1 + (atFoot.shade[channel] - 1) * nearFoot + (underCrown.shade[channel] - 1) * nearCrown) *
        (1 + (rootBand.shade[channel] - 1) * inItsRootBand);
    }
  }
  tube.setAttribute('color', new Float32BufferAttribute(shades, 3));

  const parts: ColouredShape[] = [{ shape: tube, colour: WOOD }];
  for (let n = 0; n < palmsConfig.coconuts.count; n++) {
    parts.push({ shape: createCoconut(top, n, detail), colour: palmsConfig.coconuts.colour });
  }
  return joinShapes(parts);
}

/** How far along a trunk's line, 0 to 1, it stands at a height above the ground (m): found by halving. */
function uAtHeight(line: CubicBezierCurve3, height: number): number {
  let low = 0;
  let high = 0.5;
  for (let step = 0; step < 20; step++) {
    const middle = (low + high) / 2;
    if (line.getPointAt(middle).y < height) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

/** One shape of loose triangles made of several, each part with its colour on its corners. */
export function joinShapes(parts: readonly ColouredShape[]): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colours: number[] = [];
  for (const { shape, colour } of parts) {
    const triangles = shape.index === null ? shape : shape.toNonIndexed();
    const corners = triangles.attributes.position.array;
    positions.push(...Array.from(corners));
    normals.push(...Array.from(triangles.attributes.normal.array));
    uvs.push(...Array.from(triangles.attributes.uv.array));
    // (a part with shades of its own at its corners has them multiplied by its colour)
    const own = triangles.attributes.color as BufferAttribute | undefined;
    for (let i = 0; i < corners.length; i += 3) {
      const at = i / 3;
      colours.push(
        colour[0] * (own?.getX(at) ?? 1),
        colour[1] * (own?.getY(at) ?? 1),
        colour[2] * (own?.getZ(at) ?? 1),
      );
    }
  }
  const joined = new BufferGeometry();
  joined.setAttribute('position', new Float32BufferAttribute(positions, 3));
  joined.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  joined.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  joined.setAttribute('color', new Float32BufferAttribute(colours, 3));
  return joined;
}
