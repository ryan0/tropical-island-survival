import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Points,
  PointsMaterial,
  type Scene,
  type Shader,
} from 'three';
import { within, type Random, type Range } from '../core/random';
import { staysOnLand } from '../sea/under-water-picture';
import { glslFloat, glslVec3 } from '../shaders/defines';
import type { GroundHeight, Point } from '../world/landmarks';
import { ANY_DIRECTION, mustFindPlace, squareAround } from '../world/placing';
import { lifeConfig } from './life-config';

export interface FirefliesDependencies {
  scene: Scene;
  random: Random;
  groundHeight: GroundHeight;
  /** The middle of the home islet. */
  home: Point;
  hut: Point;
}

export interface Fireflies {
  /** `night` is 0 by day and 1 at night. */
  update(time: number, night: number): void;
}

const config = lifeConfig.fireflies;

const PLACE_IS_KNOWN = '#include <logdepthbuf_vertex>';
const COLOUR_IS_KNOWN = '#include <color_fragment>';

/** The heart is so many times brighter than the screen can show: so its middle is white, and its edge its colour. */
const BRIGHTEST_HEART = 1.7;

/**
 * To the eye a firefly is a point of light, almost white, with a faint glare close round it. Far off the point is less than
 * a dot of the screen: it is drawn no narrower than the eye would see it move from dot to dot without a flicker, and so much
 * the fainter, as the stars are (sky/stars.vert.glsl).
 */
function createLightMaterial(): PointsMaterial {
  const material = new PointsMaterial({
    // (three.js gives the shader this times the screen's dots for each of the page's)
    size: 1,
    vertexColors: true,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
    opacity: 0,
  });
  const { heart, narrowestHeart, heartsStrength, glare, glaresStrength } = config.light;
  const varyings = `
varying vec2 vHeart;    // how wide the point is (dots), and how bright
varying vec2 vGlare;    // and the same of the glare
varying float vReach;    // half the card's width (dots)
`;
  material.onBeforeCompile = (shader: Shader) => {
    if (
      !shader.vertexShader.includes(PLACE_IS_KNOWN) ||
      !shader.fragmentShader.includes(COLOUR_IS_KNOWN)
    ) {
      throw new Error("three.js's points shader has not the lines the fireflies' light goes by");
    }
    shader.vertexShader =
      varyings +
      shader.vertexShader.replace(
        PLACE_IS_KNOWN,
        `${PLACE_IS_KNOWN}
  float dotsAMetre = size * scale * projectionMatrix[1][1] / max(-mvPosition.z, 0.1);
  float heart = ${glslFloat(heart)} * dotsAMetre;
  float drawnHeart = max(heart, ${glslFloat(narrowestHeart)});
  float lost = heart / drawnHeart;
  vHeart = vec2(drawnHeart, min(${glslFloat(BRIGHTEST_HEART)}, ${glslFloat(heartsStrength)} * lost * lost));
  float glare = ${glslFloat(glare)} * dotsAMetre;
  vGlare = vec2(max(glare, 0.01), ${glslFloat(glaresStrength)} * smoothstep(1.5, 4.0, glare));
  vReach = max(3.0 * drawnHeart, glare);
  gl_PointSize = 2.0 * vReach;`,
      );
    shader.fragmentShader =
      varyings +
      shader.fragmentShader
        .replace(
          COLOUR_IS_KNOWN,
          `${COLOUR_IS_KNOWN}
  float fromMiddle = 2.0 * vReach * length(gl_PointCoord - 0.5);
  float inHeart = fromMiddle / vHeart.x;
  float inGlare = max(1.0 - fromMiddle / vGlare.x, 0.0);
  diffuseColor.rgb *= ${glslVec3(...config.light.heartsColour)} * vHeart.y * exp(-0.5 * inHeart * inHeart)
    + ${glslVec3(...config.light.glaresColour)} * vGlare.y * inGlare * inGlare;`,
        )
        .replace(
          '#include <fog_fragment>',
          'gl_FragColor.rgb = addedOnTheScreen( gl_FragColor.rgb );',
        );
  };
  return material;
}

/** A firefly's light, 0 to 1, so many seconds after it began to flash. */
function lightOfFlash(seconds: number): number {
  const { comesUp, diesAway } = config.flash;
  const flash =
    seconds < comesUp ? seconds / comesUp : Math.max(0, 1 - (seconds - comesUp) / diesAway) ** 2;
  return config.glowsBetween + (1 - config.glowsBetween) * flash;
}

export function createFireflies(dependencies: FirefliesDependencies): Fireflies {
  const { scene, random, groundHeight, home, hut } = dependencies;
  // x, y, z for each firefly: the spot it hovers about, where it is in each of its three
  // sways, and where it is drawn.
  const homes = new Float32Array(config.count * 3);
  const phases = new Float32Array(config.count * 3);
  const positions = new Float32Array(config.count * 3);
  // Seconds from one flash of each to its next, and its light now (red, green and blue alike).
  const flashesEvery = new Float32Array(config.count);
  const lights = new Float32Array(config.count * 3);
  const shape = new BufferGeometry();
  const nearTheHut: Range = [-config.reachFromHut, config.reachFromHut];

  for (let i = 0; i < config.count; i++) {
    let x: number;
    let z: number;
    if (i < config.roundTheHut) {
      x = hut.x + within(random, nearTheHut);
      z = hut.z + within(random, nearTheHut);
    } else {
      ({ x, z } = mustFindPlace(
        'a firefly',
        random,
        groundHeight,
        squareAround(home, config.reachFromHome),
        config.tries,
        (height) => height > config.lowestGround,
      ));
    }
    homes[i * 3] = x;
    homes[i * 3 + 1] = groundHeight(x, z) + within(random, config.heightAboveGround);
    homes[i * 3 + 2] = z;
    phases[i * 3] = within(random, ANY_DIRECTION);
    phases[i * 3 + 1] = within(random, ANY_DIRECTION);
    phases[i * 3 + 2] = within(random, ANY_DIRECTION);
  }

  for (let i = 0; i < config.count; i++) flashesEvery[i] = within(random, config.flashesEvery);

  const positionAttribute = new BufferAttribute(positions, 3);
  shape.setAttribute('position', positionAttribute);
  const lightAttribute = new BufferAttribute(lights, 3);
  shape.setAttribute('color', lightAttribute);
  const material = createLightMaterial();
  const points = new Points(shape, material);
  // The shape's own bounds are all zeros until the first night, so three.js would hide it.
  points.frustumCulled = false;
  staysOnLand(points);
  scene.add(points);

  return {
    update(time, night) {
      material.opacity = night;
      points.visible = night > config.outAboveNight;
      if (!points.visible) return;

      for (let i = 0; i < config.count; i++) {
        const x = i * 3;
        const y = x + 1;
        const z = x + 2;
        positions[x] = homes[x] + 1.0 * Math.sin(0.5 * time + phases[x]);
        positions[y] = homes[y] + 0.4 * Math.sin(0.7 * time + phases[y]);
        positions[z] = homes[z] + 1.0 * Math.cos(0.4 * time + phases[z]);
        const sinceFlash = (time + phases[x] * flashesEvery[i]) % flashesEvery[i];
        lights.fill(lightOfFlash(sinceFlash), x, x + 3);
      }
      positionAttribute.needsUpdate = true;
      lightAttribute.needsUpdate = true;
    },
  };
}
