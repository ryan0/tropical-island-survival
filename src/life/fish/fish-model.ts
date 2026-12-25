import {
  BufferGeometry,
  DataTexture,
  DoubleSide,
  Float32BufferAttribute,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshLambertMaterial,
  RGBAFormat,
  type IUniform,
} from 'three';
import { FULL_TURN, lengthOfSides, type Triple } from '../../core/maths';
import { glslFloat } from '../../shaders/defines';
import { patched } from '../../shaders/patched';
import type { FinStation, FishKind } from './fish-kind';

/** What a fish is drawn with: one unit long, nose towards +x. */
export interface FishModel {
  shape: BufferGeometry;
  /** The shape for an eye above the sea, to whom a fish is a few dots: its body roughly, and its tail. */
  shapeFromAbove: BufferGeometry;
  material: MeshLambertMaterial;
  /** Seconds, by which its body bends as it swims. */
  swimming: IUniform<number>;
}

/** Corners round the body at each of its stations, and which of its stations are kept: one in so many. */
const IN_FULL = { roundTheBody: 8, oneStationIn: 1 };
const ROUGHLY = { roundTheBody: 4, oneStationIn: 3 };
// Its side's picture: dots along it and up it, and how far up and down from its middle line it reaches,
// in lengths of the fish. Each dot is the mean of this many points of it a side.
const PICTURE_WIDTH = 256;
const PICTURE_HEIGHT = 128;
const PICTURE_REACH = 0.33;
const POINTS_IN_A_DOT = 2;

// It swims by a bend that runs down its body, wider to the tail: how far the tail goes to each side, how
// many radians of the bend are in its length, and the radians a second.
const BEND = { reach: 0.075, along: 4.2, pace: 11 };
// (and no two are in step: so many radians on for each metre between them)
const OUT_OF_STEP = 9;

// Its scales are mirrors, and throw back the light of the water all round them: a side is lit as though it
// leant to the sky by so much, or one turned from the sun was a black shape.
const LEANS_TO_THE_SKY = 1.7;
/** A fin in its middle plane stands in the light on both its sides, for light goes through it. */
const FIN_FACING: Triple = [0, 1, 0];

/** The way a side that faces (x, y, z) is lit as though it faced. */
function litFacing(x: number, y: number, z: number): Triple {
  const up = y + LEANS_TO_THE_SKY;
  const long = lengthOfSides(x, up, z);
  return [x / long, up / long, z / long];
}

/** The fish's body and fins, as triangles, with where on the picture of its side each corner is. */
function createShape(
  { body: wholeBody, fins, sideFin }: FishKind,
  { roundTheBody, oneStationIn }: typeof IN_FULL,
): BufferGeometry {
  const isRough = oneStationIn > 1;
  const last = wholeBody.length - 1;
  const body = wholeBody.filter((_, station) => station % oneStationIn === 0 || station === last);
  const positions: number[] = [];
  const facings: number[] = [];
  const triangles: number[] = [];

  body.forEach(([x, back, belly, halfWidth], station) => {
    const [aheadX, aheadBack, aheadBelly, aheadWidth] = body[Math.max(0, station - 1)];
    const [behindX, behindBack, behindBelly, behindWidth] =
      body[Math.min(body.length - 1, station + 1)];
    const middle = 0.5 * (back + belly);
    const halfHeight = 0.5 * (back - belly);
    const run = aheadX - behindX;
    const narrowing = (behindWidth - aheadWidth) / run;
    for (let corner = 0; corner < roundTheBody; corner++) {
      const angle = (corner / roundTheBody) * FULL_TURN;
      const up = Math.sin(angle);
      const out = Math.cos(angle);
      positions.push(x, middle + halfHeight * up, halfWidth * out);
      // (square to the ring's oval, and leaning to the nose or the tail as the outline does there)
      const steepness = up > 0 ? behindBack - aheadBack : aheadBelly - behindBelly;
      const facingUp = up / Math.max(halfHeight, 1e-3);
      const facingOut = out / Math.max(halfWidth, 1e-3);
      const square = lengthOfSides(facingUp, facingOut);
      const lean = Math.abs(up) * (steepness / run) + Math.abs(out) * narrowing;
      facings.push(...litFacing(lean, facingUp / square, facingOut / square));
      if (station === 0) continue;

      const next = (corner + 1) % roundTheBody;
      const here = station * roundTheBody;
      const ahead = here - roundTheBody;
      triangles.push(ahead + corner, ahead + next, here + corner);
      triangles.push(here + corner, ahead + next, here + next);
    }
  });

  function addFin(stations: readonly FinStation[], facing: Triple, footZ = 0, edgeZ = 0): void {
    const first = positions.length / 3;
    stations.forEach(([footX, footY, edgeX, edgeY], station) => {
      positions.push(footX, footY, footZ, edgeX, edgeY, edgeZ);
      facings.push(...facing, ...facing);
      if (station === 0) return;
      const foot = first + 2 * station;
      triangles.push(foot - 2, foot - 1, foot, foot, foot - 1, foot + 1);
    });
  }
  // (the tail is the last of a kind's fins)
  for (const fin of isRough ? fins.slice(-1) : fins) addFin(fin, FIN_FACING);
  const halfWidthThere = 0.85 * Math.max(...body.map(([, , , halfWidth]) => halfWidth));
  for (const side of isRough ? [] : [-1, 1]) {
    const foot = side * halfWidthThere;
    addFin(sideFin.stations, litFacing(0, 0, side), foot, foot + side * sideFin.standsOut);
  }

  const onPicture: number[] = [];
  for (let corner = 0; corner < positions.length; corner += 3) {
    onPicture.push(positions[corner] + 0.5, 0.5 + (0.5 * positions[corner + 1]) / PICTURE_REACH);
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(positions, 3));
  shape.setAttribute('normal', new Float32BufferAttribute(facings, 3));
  shape.setAttribute('uv', new Float32BufferAttribute(onPicture, 2));
  shape.setIndex(triangles);
  return shape;
}

/** The picture of its side, which its body and fins wear. */
function paintSide({ paint }: FishKind): DataTexture {
  const dots = new Uint8Array(PICTURE_WIDTH * PICTURE_HEIGHT * 4);
  for (let row = 0, at = 0; row < PICTURE_HEIGHT; row++) {
    for (let column = 0; column < PICTURE_WIDTH; column++, at += 4) {
      const sum = [0, 0, 0];
      for (let point = 0; point < POINTS_IN_A_DOT * POINTS_IN_A_DOT; point++) {
        const across = ((point % POINTS_IN_A_DOT) + 0.5) / POINTS_IN_A_DOT;
        const up = (Math.floor(point / POINTS_IN_A_DOT) + 0.5) / POINTS_IN_A_DOT;
        const x = (column + across) / PICTURE_WIDTH - 0.5;
        const y = ((2 * (row + up)) / PICTURE_HEIGHT - 1) * PICTURE_REACH;
        paint(x, y).forEach((light, channel) => (sum[channel] += light));
      }
      for (let channel = 0; channel < 3; channel++) {
        dots[at + channel] = Math.round((255 * sum[channel]) / (POINTS_IN_A_DOT * POINTS_IN_A_DOT));
      }
      dots[at + 3] = 255;
    }
  }
  const picture = new DataTexture(dots, PICTURE_WIDTH, PICTURE_HEIGHT, RGBAFormat);
  picture.magFilter = LinearFilter;
  picture.minFilter = LinearMipmapLinearFilter;
  picture.generateMipmaps = true;
  picture.needsUpdate = true;
  return picture;
}

const BENDS_AS_IT_SWIMS = `#include <begin_vertex>
 {
  float tailward=clamp((.35-position.x)/.85,0.,1.);
  float step=uSwimming*${glslFloat(BEND.pace)}+(instanceMatrix[3].x+instanceMatrix[3].z)*${glslFloat(OUT_OF_STEP)};
  transformed.z+=${glslFloat(BEND.reach)}*tailward*tailward*sin(step+position.x*${glslFloat(BEND.along)});
 }`;

/** A kind of fish, to be drawn as many times as there are of it. */
export function createFishModel(kind: FishKind): FishModel {
  const swimming = { value: 0 };
  const material = new MeshLambertMaterial({ map: paintSide(kind), side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSwimming = swimming;
    shader.vertexShader =
      'uniform float uSwimming;\n' +
      patched(shader.vertexShader, '#include <begin_vertex>', BENDS_AS_IT_SWIMS);
    // (three.js darkens the side of a sheet that is turned from the lamp)
    shader.fragmentShader = shader.fragmentShader.replace(/gl_FrontFacing/g, 'true');
  };
  material.customProgramCacheKey = () => 'fish';
  return {
    shape: createShape(kind, IN_FULL),
    shapeFromAbove: createShape(kind, ROUGHLY),
    material,
    swimming,
  };
}
