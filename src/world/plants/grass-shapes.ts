import {
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Float32BufferAttribute,
  MeshLambertMaterial,
  type IUniform,
} from 'three';
import { FULL_TURN } from '../../core/maths';
import { createRandomStreams } from '../../core/random';
import { keepCoverageFarOff } from './cut-out-mipmaps';
import type { CrossedCards, Tussock } from './grass-config';
import { lightLeavesFromBothSides } from './leaf-light';

/** Upright cards crossed at the middle, standing on y = 0. */
export function createCrossedCards({ count, width, height }: CrossedCards): BufferGeometry {
  const shape = new BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const normals: number[] = [];
  const corners: number[] = [];
  for (let card = 0; card < count; card++) {
    const direction = (card * Math.PI) / count + 0.3;
    const x = (Math.cos(direction) * width) / 2;
    const z = (Math.sin(direction) * width) / 2;
    const first = card * 4;
    positions.push(-x, 0, -z, x, 0, z, x, height, z, -x, height, -z);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    // Pointing up, not out of the card: a tuft takes the light as the ground it grows from does.
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    // Each card is one face, seen from both sides: the material is two-sided and lit the same on each.
    corners.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  shape.setAttribute('position', new Float32BufferAttribute(positions, 3));
  shape.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  shape.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  shape.setIndex(corners);
  return shape;
}

// A blade is a ribbon of three lengths, bending over as it goes; so many times as wide at its
// foot as at its tip, and darker there, down among the others.
const BLADE_LENGTHS = 3;
const BLADE_TIP_SHARE = 0.25;
const BLADE_FOOT_SHADE = 0.55;
// How far across a tussock's foot is, as a share of its cards' width.
const FOOT_ACROSS = 0.16;
// (the tussocks' blades are placed by a stream of their own: the grass's one stream goes on as it did)
const tussockStreams = createRandomStreams(718293645);

/**
 * A tussock of bunchgrass, standing on y = 0 in the room the tuft's cards take: blades from one
 * foot, a few upright and most leaning out and bending over, some of them dead and the colour of
 * straw, and on some kinds stalks that end in a seed head. Its colours are multiples of the
 * tuft's own colour, as its cards' picture is.
 */
export function createTussock(kind: string, cards: CrossedCards, tussock: Tussock): BufferGeometry {
  const random = tussockStreams(kind);
  const positions: number[] = [];
  const normals: number[] = [];
  const colours: number[] = [];
  const corners: number[] = [];
  const reach = cards.width / 2;

  function addBlade(as: 'blade' | 'stalk' | 'thatch'): void {
    const isStalk = as === 'stalk';
    const isThatch = as === 'thatch';
    const way = random() * FULL_TURN;
    // From upright: a stalk stands, a blade leans out, more of them a little than a lot; the
    // thatch lies out nearly flat.
    const leans = isStalk
      ? random() * 0.25
      : isThatch
        ? 1.0 + 0.5 * random()
        : 0.12 + 1.05 * random() ** 1.3;
    const bendsOver = isStalk ? 0.15 : tussock.bendsOver * (0.5 + random());
    const length =
      cards.height *
      (isStalk ? 1.05 : isThatch ? 0.3 + 0.3 * random() : 0.6 + 0.5 * random()) *
      (1 - 0.3 * Math.min(1, leans));
    const isDead = isThatch || (!isStalk && random() < tussock.deadShare);
    const [red, green, blue] = isStalk || isDead ? tussock.straw : tussock.green;
    // (the thatch is old and greyed)
    const light = (0.85 + random() * 0.3) * (isThatch ? 0.8 : 1);
    const width = (isStalk ? 0.35 : 0.6 + random() * 0.6) * tussock.bladeWidth;
    const acrossX = -Math.sin(way);
    const acrossZ = Math.cos(way);
    // (a tussock is many shoots side by side: its blades rise from a foot a hand across)
    const fromMiddle = random() * (isStalk ? 0.05 : FOOT_ACROSS / 2) * cards.width;
    let x = Math.cos(way) * fromMiddle;
    let y = 0;
    let z = Math.sin(way) * fromMiddle;
    const first = positions.length / 3;
    for (let step = 0; step <= BLADE_LENGTHS; step++) {
      const along = step / BLADE_LENGTHS;
      const half = (width / 2) * (1 - (1 - BLADE_TIP_SHARE) * along);
      const shade = light * (BLADE_FOOT_SHADE + (1 - BLADE_FOOT_SHADE) * Math.sqrt(along));
      for (const side of [-1, 1]) {
        positions.push(x + acrossX * half * side, y, z + acrossZ * half * side);
        // (lit as the ground is, each blade leaning the light a little its own way)
        normals.push(Math.cos(way) * 0.3, 1, Math.sin(way) * 0.3);
        colours.push(red * shade, green * shade, blue * shade);
      }
      if (step === BLADE_LENGTHS) break;
      const slope = Math.min(1.9, leans + bendsOver * ((step + 0.5) / BLADE_LENGTHS) ** 1.5);
      const out = Math.min(reach, Math.sin(slope) * (length / BLADE_LENGTHS));
      x += Math.cos(way) * out;
      z += Math.sin(way) * out;
      y = Math.max(0.02, y + Math.cos(slope) * (length / BLADE_LENGTHS));
      const at = first + step * 2;
      corners.push(at, at + 1, at + 3, at, at + 3, at + 2);
    }
    if (!isStalk) return;
    // A seed head: a narrow diamond at the stalk's tip.
    const head = positions.length / 3;
    const [headRed, headGreen, headBlue] = tussock.straw;
    const size = tussock.seedHead;
    positions.push(x, y - size, z, x + acrossX * size * 0.22, y, z + acrossZ * size * 0.22);
    positions.push(x, y + size * 3, z, x - acrossX * size * 0.22, y, z - acrossZ * size * 0.22);
    for (let corner = 0; corner < 4; corner++) {
      normals.push(0, 1, 0);
      colours.push(headRed * 1.05, headGreen * 1.05, headBlue);
    }
    corners.push(head, head + 1, head + 2, head, head + 2, head + 3);
  }

  for (let blade = 0; blade < tussock.blades; blade++) addBlade('blade');
  for (let stalk = 0; stalk < tussock.stalks; stalk++) addBlade('stalk');
  for (let blade = 0; blade < tussock.thatch; blade++) addBlade('thatch');

  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(positions, 3));
  shape.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  shape.setAttribute('color', new Float32BufferAttribute(colours, 3));
  shape.setIndex(corners);
  return shape;
}

/**
 * Each tuft sways on its own beat, set by where it stands. The bend grows with the square of the
 * height, so the foot stays put and the tips move most.
 */
function swayInTheWind(sway: number): string {
  return [
    '#include <begin_vertex>',
    '#ifdef USE_INSTANCING',
    ' float gph=instanceMatrix[3].x*.35+instanceMatrix[3].z*.27;float gw=sin(uTime*1.7+gph)+.5*sin(uTime*3.1+gph*1.7);',
    ` float gk=position.y*position.y*uWind*1.5*${sway.toFixed(3)};transformed.x+=gw*gk;transformed.z+=gw*gk*.6;`,
    '#endif',
  ].join('\n');
}

/** A tuft is drawn where its picture is more opaque than this. */
const TUFT_CUTOFF = 0.45;

/**
 * The material of one kind of tuft: its picture, cut out where the picture is clear, lit the same
 * from both sides and bent by the wind. `name` must differ for each kind (leaf-light.ts says
 * why). `uniforms` are the ones every shader shares, read when the tuft is first drawn.
 */
export function createSwayingMaterial(
  picture: HTMLCanvasElement,
  sway: number,
  name: string,
  uniforms: Record<string, IUniform>,
): MeshLambertMaterial {
  const map = new CanvasTexture(picture);
  keepCoverageFarOff(map, TUFT_CUTOFF);
  const material = lightLeavesFromBothSides(
    new MeshLambertMaterial({ map, alphaTest: TUFT_CUTOFF, side: DoubleSide }),
    name,
  );
  const lightLeaves = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    lightLeaves(shader, renderer);
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWind = uniforms.uWind;
    shader.vertexShader =
      'uniform float uTime,uWind;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', swayInTheWind(sway));
  };
  return material;
}

/**
 * The material of a tussock's blades (`createTussock`): their own colours, lit the same from both
 * sides and bent by the wind as the tuft's cards are. `name` must differ for each kind.
 */
export function createSwayingBlades(
  sway: number,
  name: string,
  uniforms: Record<string, IUniform>,
  /** A tussock is at its full size within the first of these distances from the eye, and nothing at the second. */
  grownBetween: readonly [fully: number, notAtAll: number],
  /** How far the pool of tussocks reaches, as a share of how far it may (near-instances.ts). */
  reachShare: { value: number },
): MeshLambertMaterial {
  const material = lightLeavesFromBothSides(
    new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }),
    name,
  );
  const lightLeaves = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    lightLeaves(shader, renderer);
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWind = uniforms.uWind;
    // (the shared camera uniform, not three.js's own: docs/DEVICE_NOTES.md)
    shader.uniforms.uCameraPosition = uniforms.uCameraPosition;
    shader.uniforms.uNearReach = reachShare;
    // It rises out of its cards as the eye comes near, and is not suddenly there.
    const grows = [
      '#ifdef USE_INSTANCING',
      ` transformed *= 1.0 - smoothstep( ${grownBetween[0].toFixed(1)} * uNearReach, ${grownBetween[1].toFixed(1)} * uNearReach, distance( ( modelMatrix * instanceMatrix[3] ).xz, uCameraPosition.xz ) );`,
      '#endif',
    ].join('\n');
    shader.vertexShader =
      'uniform float uTime,uWind,uNearReach;\nuniform vec3 uCameraPosition;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `${swayInTheWind(sway)}\n${grows}`);
  };
  return material;
}
