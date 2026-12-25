import {
  BufferGeometry,
  DynamicDrawUsage,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  Points,
  ShaderMaterial,
  type Scene,
} from 'three';
import { sprayConfig } from './spray-config';
import fragmentShader from './spray.frag.glsl';
import vertexShader from './spray.vert.glsl';

// The spray is a pool of point sprites: droplets, which fall, and puffs of mist, which grow and
// hang in the air. Once all of them are in the air, each one thrown takes the place of the oldest.
// A tenth of the pool is in the air at most times, and that tenth alone is given to the graphics card:
// packed one after another at every step, in the pool's order, which is the order they are laid over
// one another in.

/** The light of the hour, as every shader shares it: the spray is lit as the foam is. */
export interface LightOfTheHourUniforms {
  uDaylight: { value: number };
  uNight: { value: number };
}

export interface SprayDroplets {
  /**
   * Throws one from (x, y, z) at (vx, vy, vz) metres a second, to last `seconds`. It starts `size`
   * across and grows by `growth` a second; at its brightest it shows `brightness`, 0 to 1.
   */
  launch(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    seconds: number,
    size: number,
    growth: number,
    brightness: number,
  ): void;
  /** Moves every one in the air on by `dt` seconds. */
  move(dt: number): void;
  /** `focalLength` is in pixels: how many a metre spans at a metre away. */
  show(focalLength: number): void;
}

const config = sprayConfig.flight;

/** What the card is given of one: its place, its size, how strongly it shows and its own number. */
const NUMBERS_EACH = 6;

export function createSprayDroplets(scene: Scene, light: LightOfTheHourUniforms): SprayDroplets {
  const count = sprayConfig.poolSize;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const alphas = new Float32Array(count);
  const velocities = new Float32Array(count * 3);
  const secondsLeft = new Float32Array(count);
  const lifetimes = new Float32Array(count);
  const growths = new Float32Array(count);
  const brightnesses = new Float32Array(count);
  let next = 0;

  // (each its own number, so that no two are torn alike: steps of the golden ratio, which never fall into a row)
  const ownNumbers = Float32Array.from({ length: count }, (_, i) => (i * 0.618034) % 1);

  const inTheAir = new Float32Array(count * NUMBERS_EACH);
  const given = new InterleavedBuffer(inTheAir, NUMBERS_EACH).setUsage(DynamicDrawUsage);
  const shape = new BufferGeometry();
  shape.setAttribute('position', new InterleavedBufferAttribute(given, 3, 0));
  shape.setAttribute('aSize', new InterleavedBufferAttribute(given, 1, 3));
  shape.setAttribute('aAlpha', new InterleavedBufferAttribute(given, 1, 4));
  shape.setAttribute('aOwnNumber', new InterleavedBufferAttribute(given, 1, 5));
  const uniforms = {
    uPixelsPerMetre: { value: 600 },
    uDaylight: light.uDaylight,
    uNight: light.uNight,
  };
  const points = new Points(
    shape,
    new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      fog: false,
      vertexShader,
      fragmentShader,
    }),
  );
  // The shape's bounds are never measured again as the droplets fly, so three.js must not use them.
  points.frustumCulled = false;
  // After the water and the bubbles under it.
  points.renderOrder = 7;
  scene.add(points);

  /** Puts one among those the card is given, as the `nth`. */
  function giveToCard(i: number, nth: number): void {
    const at = nth * NUMBERS_EACH;
    inTheAir[at] = positions[i * 3];
    inTheAir[at + 1] = positions[i * 3 + 1];
    inTheAir[at + 2] = positions[i * 3 + 2];
    inTheAir[at + 3] = sizes[i];
    inTheAir[at + 4] = alphas[i];
    inTheAir[at + 5] = ownNumbers[i];
  }

  function moveOne(i: number, dt: number, drag: number): void {
    secondsLeft[i] -= dt;
    const x = i * 3;
    const y = x + 1;
    const z = x + 2;
    velocities[y] -=
      (growths[i] > config.mistGrowsFasterThan ? config.mistFall : config.dropletFall) * dt;
    velocities[x] *= drag;
    velocities[y] *= drag;
    velocities[z] *= drag;
    positions[x] += velocities[x] * dt;
    positions[y] += velocities[y] * dt;
    positions[z] += velocities[z] * dt;
    sizes[i] += growths[i] * dt;
    const lifeLeft = secondsLeft[i] / lifetimes[i];
    alphas[i] =
      secondsLeft[i] > 0
        ? Math.min(1, (1 - lifeLeft) * config.fadeInSpeed) * lifeLeft * brightnesses[i]
        : 0;
  }

  return {
    launch(x, y, z, vx, vy, vz, seconds, size, growth, brightness) {
      const i = next;
      next = (next + 1) % count;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      velocities[i * 3] = vx;
      velocities[i * 3 + 1] = vy;
      velocities[i * 3 + 2] = vz;
      secondsLeft[i] = seconds;
      lifetimes[i] = seconds;
      sizes[i] = size;
      growths[i] = growth;
      brightnesses[i] = brightness;
    },

    move(dt) {
      const drag = 1 - config.drag * dt;
      let howMany = 0;
      for (let i = 0; i < count; i++) {
        if (secondsLeft[i] <= 0) continue;
        moveOne(i, dt, drag);
        if (alphas[i] > 0) giveToCard(i, howMany++);
      }
      points.visible = howMany > 0;
      shape.setDrawRange(0, howMany);
      given.updateRange.count = howMany * NUMBERS_EACH;
      given.needsUpdate = true;
    },

    show(focalLength) {
      uniforms.uPixelsPerMetre.value = focalLength;
    },
  };
}
