import {
  BufferGeometry,
  Float32BufferAttribute,
  QuadraticBezierCurve3,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type BufferAttribute,
} from 'three';
import { smoothstep, type Rgb } from '../../core/maths';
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
 * The strip a frond's picture is on, in `pieces` along its length. It arches up from the crown
 * and droops at the tip, its two halves hanging down from the midrib.
 */
export function createFrondShape(pieces: number): BufferGeometry {
  const { length, halfWidth } = palmsConfig.fronds;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= pieces; j++) {
    const u = j / pieces;
    const x = length * (u - 0.1 * u * u * u);
    const y = length * (0.46 * u - 0.64 * u * u);
    const width = halfWidth * (0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, 0.15 + 0.8 * u)));
    // The two halves hang a little from the midrib, more towards the tip.
    const hang = 0.26 + 0.4 * u;
    positions.push(x, y - hang * width, -width, x, y, 0, x, y - hang * width, width);
    uvs.push(u, 0, u, 0.5, u, 1);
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
  const line = new QuadraticBezierCurve3(
    new Vector3(foot[0], foot[1], 0),
    new Vector3(bend[0], bend[1], 0),
    new Vector3(top[0], top[1], 0),
  );
  const tube = new TubeGeometry(line, segmentsAlong, TRUNK_RADIUS, segmentsRound, false);
  // A swollen foot, and a boss of fibre and old leaf bases under the crown. (The foot swells
  // half as much again as it did: a trunk met the sand "on a hard line, with no flare".)
  const thicknessAlong = (u: number) =>
    girth * (1.25 - 0.62 * u + 1.5 * Math.exp(-u * 16) + 0.75 * Math.exp(-(1 - u) * 9));
  const position = tube.attributes.position;
  const middle = new Vector3();
  const { spreads, spreadsWithin, knobs, knobbedBy } = palmsConfig.foot;
  const atTheGround = uAtHeight(line, 0);
  const length = line.getLength();
  for (let i = 0; i < position.count; i++) {
    const u = Math.min(1, Math.floor(i / (segmentsRound + 1)) / segmentsAlong);
    line.getPointAt(u, middle);
    // Its foot spreads in its last hand's height above the sand, and in knobs, where its roots
    // break out of it by the hundred: so far round the trunk this corner is, and so high.
    const round = ((i % (segmentsRound + 1)) / segmentsRound) * Math.PI * 2;
    const aboveGround = Math.max(0, (u - atTheGround) * length);
    const atItsFoot = Math.exp(-aboveGround / spreadsWithin);
    const knobbed = Math.sin(knobs * round + 1.3) + 0.6 * Math.sin((knobs + 3) * round + 4.1);
    const thickness = thicknessAlong(u) * (1 + atItsFoot * (spreads + knobbedBy * knobbed));
    position.setXYZ(
      i,
      middle.x + (position.getX(i) - middle.x) * thickness,
      middle.y + (position.getY(i) - middle.y) * thickness,
      middle.z + (position.getZ(i) - middle.z) * thickness,
    );
  }
  // (The tube's own normals are kept: recomputed, they leave a hard light and dark seam down one side.)

  // From its foot to its top a trunk is not one colour: dark and stained where it stands in the
  // damp and its roots break out, pale and weathered up its middle, browner under the crown,
  // where the bark is young and the fibre of old leaf bases still clings.
  const { foot: atFoot, underCrown } = palmsConfig.bark.upTheTrunk;
  const shades = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const u = Math.min(1, Math.floor(i / (segmentsRound + 1)) / segmentsAlong);
    const nearFoot = 1 - smoothstep(0, atFoot.to, u);
    const nearCrown = smoothstep(underCrown.from, 1, u);
    for (let channel = 0; channel < 3; channel++) {
      shades[i * 3 + channel] =
        1 + (atFoot.shade[channel] - 1) * nearFoot + (underCrown.shade[channel] - 1) * nearCrown;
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
function uAtHeight(line: QuadraticBezierCurve3, height: number): number {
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
