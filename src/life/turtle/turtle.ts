import { Mesh, MeshLambertMaterial, Vector2, type IUniform, type Scene } from 'three';
import { FULL_TURN, lengthOfSides, mix, smoothstep } from '../../core/maths';
import type { Random } from '../../core/random';
import { staysUnderTheSea } from '../../sea/under-water-picture';
import { glslFloat, glslVec3 } from '../../shaders/defines';
import { patched } from '../../shaders/patched';
import type { GroundHeight } from '../../world/landmarks';
import { turtleConfig as config } from './turtle-config';
import { partRoundTheEye, type Eye } from '../part-round-the-eye';
import { yawAlong } from '../yaw-along';
import { createTurtlePicture } from './turtle-picture';
import { createTurtleShape, HIP, SHOULDER } from './turtle-shape';

export interface TurtleDependencies {
  scene: Scene;
  random: Random;
  groundHeight: GroundHeight;
  /** How many reads the graphics card may make along a surface seen edge on (its most anisotropy). */
  sharpness: number;
}

export interface Turtle {
  update(time: number, waterLevel: number, eye: Eye): void;
}

const RING_POINTS = 64;

/** How far from the atoll's centre the turtle's ring lies, in each of RING_POINTS directions. */
function measureRing(groundHeight: GroundHeight): number[] {
  const ring: number[] = [];
  for (let i = 0; i < RING_POINTS; i++) {
    const direction = (i / RING_POINTS) * FULL_TURN;
    let distance: number = config.ringFrom;
    while (
      distance < config.ringTo &&
      groundHeight(Math.cos(direction) * distance, Math.sin(direction) * distance) >
        config.ringGround
    ) {
      distance += 0.5;
    }
    ring.push(distance);
  }
  return ring;
}

const ROWS = `
attribute vec3 limb;
uniform vec2 uRowing;
vec3 rowed(vec3 from) {
  if (limb.x == 0.0) return from;
  // How far a limb is turned about its root: up, forward, and with its leading edge down. The tip follows the root.
  float stroke = uRowing.x - ${glslFloat(config.stroke.tipLags)} * limb.y;
  vec3 turned = limb.z > 0.5
    ? vec3(0.02 + 0.62 * sin(stroke), -0.18 + 0.34 * sin(stroke - 0.35), -0.42 * cos(stroke)) * uRowing.y
      + vec3(0.06, -0.22, 0.0) * (1.0 - uRowing.y)
    : vec3(0.04 + 0.1 * sin(stroke + 1.3), 0.1 * sin(0.5 * uRowing.x) * limb.x, 0.0);
  vec3 c = cos(turned);
  vec3 s = sin(turned);
  vec3 p = vec3(from.xy, from.z * limb.x);
  p.xy = vec2(p.x * c.z + p.y * s.z, p.y * c.z - p.x * s.z);
  p.xz = vec2(p.x * c.y + p.z * s.y, p.z * c.y - p.x * s.y);
  p.yz = vec2(p.y * c.x + p.z * s.x, p.z * c.x - p.y * s.x);
  return vec3(p.xy, p.z * limb.x);
}
vec3 limbRoot() {
  vec3 root = limb.z > 0.5 ? ${glslVec3(...SHOULDER)} : ${glslVec3(...HIP)};
  return vec3(root.xy, root.z * limb.x) * abs(limb.x);
}
`;

/** Its skin, whose shader has the limbs row: long slow strokes of the fore pair, the hind pair a rudder. */
function createSkin(random: Random, sharpness: number, rowing: IUniform<Vector2>) {
  const skin = new MeshLambertMaterial({
    map: createTurtlePicture(random, sharpness),
    vertexColors: true,
  });
  skin.onBeforeCompile = (shader) => {
    shader.uniforms.uRowing = rowing;
    shader.vertexShader =
      ROWS +
      patched(
        patched(
          shader.vertexShader,
          '#include <beginnormal_vertex>',
          'vec3 objectNormal = rowed(normal);',
        ),
        '#include <begin_vertex>',
        'vec3 transformed = rowed(position - limbRoot()) + limbRoot();',
      );
  };
  skin.customProgramCacheKey = () => 'turtle';
  return skin;
}

export function createTurtle({
  scene,
  random,
  groundHeight,
  sharpness,
}: TurtleDependencies): Turtle {
  /** How far on in its stroke it is, in radians, and how hard it rows: 1 rowing, and less as it glides. */
  const rowing = { value: new Vector2(0, 1) };
  const turtle = new Mesh(createTurtleShape(), createSkin(random, sharpness, rowing));
  turtle.name = 'turtle';
  // (at its shallowest even a lifted flipper is under the lagoon's ripples)
  staysUnderTheSea(turtle);
  scene.add(turtle);

  const ring = measureRing(groundHeight);

  function ringDistance(direction: number): number {
    const along = ((((direction / FULL_TURN) % 1) + 1) % 1) * RING_POINTS;
    const from = Math.floor(along);
    return mix(ring[from % RING_POINTS], ring[(from + 1) % RING_POINTS], along - from);
  }
  function ringX(direction: number): number {
    return ringDistance(direction) * Math.cos(direction);
  }
  function ringZ(direction: number): number {
    return ringDistance(direction) * Math.sin(direction);
  }

  return {
    update(time, waterLevel, eye) {
      const direction = time * config.pace + config.startsAt;
      const x = ringX(direction);
      const z = ringZ(direction);
      turtle.visible = lengthOfSides(x - eye.x, waterLevel - eye.y, z - eye.z) < config.shownWithin;
      if (!turtle.visible) return;
      const aheadX = ringX(direction + 0.01) - x;
      const aheadZ = ringZ(direction + 0.01) - z;
      // (a stroke down and back is quicker than the way up again; after some strokes it glides a while)
      const { pace, glides } = config.stroke;
      const beat = time * pace;
      const stroke = beat + 0.4 * Math.sin(beat);
      const effort = mix(glides.effort, 1, smoothstep(-0.7, 0.2, Math.sin(time * glides.pace)));
      rowing.value.set(stroke % (2 * FULL_TURN), effort);

      const { from, to, takes } = config.depth;
      const dive = (time * FULL_TURN) / takes;
      const depth = mix(from, to, 0.5 - 0.5 * Math.cos(dive));
      const sinks = (0.5 * (to - from) * Math.sin(dive) * FULL_TURN) / takes;
      const swims = config.pace * ringDistance(direction);
      // (each stroke lifts it a little, and it leans with the turn of its ring)
      turtle.position.set(x, waterLevel - depth - 0.025 * effort * Math.sin(stroke - 0.5), z);
      // (it goes round a swimmer, and neither over nor under)
      const swimsAt = turtle.position.y;
      partRoundTheEye(eye, turtle.position, config.partsRound);
      turtle.position.y = swimsAt;
      turtle.rotation.set(
        0.05 * Math.sin(time * 0.31),
        yawAlong(aheadX, aheadZ),
        -Math.atan2(sinks, swims) + 0.035 * effort * Math.cos(stroke - 0.5),
        'YZX',
      );
    },
  };
}
