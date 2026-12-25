import {
  BufferGeometry,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedMesh,
  Quaternion,
  Vector3,
  type IUniform,
  type Scene,
} from 'three';
import { clamp } from '../../core/maths';
import { glslFloat } from '../../shaders/defines';
import { createGroundLightMaterial } from '../../world/ground-light-material';
import { createInstancePlacer } from '../../world/instances';
import type { DrawnGround, LieOfGround } from '../../world/touch-shades/cut-from-ground';
import { seaBirdsConfig } from './sea-birds-config';
import type { Attitude } from './sea-bird-flight';
import shadowShader from './sea-bird-shadows.glsl';

// The shadow a flying bird throws on the land: a card on the ground where the line from the sun
// (or the moon) through the bird comes down. The shadows' own picture holds only what stands still.

export interface SeaBirdShadowsDependencies {
  scene: Scene;
  /** The most birds. */
  count: number;
  drawnGround: DrawnGround;
  uniforms: Record<string, IUniform>;
}

export interface SeaBirdShadows {
  /** Each frame: begin, then each bird, then end. */
  begin(): void;
  throwFrom(bird: Attitude): void;
  end(): void;
}

const config = seaBirdsConfig.shadow;
const VARYINGS = `
varying vec2 vUnderBird;    // metres ahead of the bird's middle and out to its right
varying vec2 vThrown;    // how far its shadow has come, and how far its wings are spread (shares of level)
`;
const UP = new Vector3(0, 1, 0);

export function createSeaBirdShadows(dependencies: SeaBirdShadowsDependencies): SeaBirdShadows {
  const { scene, count, drawnGround, uniforms } = dependencies;
  const half = config.cardAcross / 2;
  const card = new BufferGeometry();
  const y = config.aboveGround;
  card.setAttribute(
    'position',
    new Float32BufferAttribute([-half, y, -half, -half, y, half, half, y, half, half, y, -half], 3),
  );
  card.setIndex([0, 1, 2, 0, 2, 3]);
  const thrown = new InstancedBufferAttribute(new Float32Array(count * 2), 2);
  card.setAttribute('aThrown', thrown);
  const mesh = new InstancedMesh(
    card,
    createGroundLightMaterial({
      uniforms: {},
      defines: { SUN_ACROSS: glslFloat(config.sunAcross), HALF_CARD: glslFloat(half) },
      vertexDeclarations: `attribute vec2 aThrown;\n${VARYINGS}`,
      vertexShader: '  vUnderBird = position.xz;\n  vThrown = aThrown;',
      fragmentShader: VARYINGS + shadowShader,
    }),
    count,
  );
  mesh.name = "sea birds' shadows";
  // three.js would hide them all whenever the one card at the origin is out of view.
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  scene.add(mesh);

  const lie: LieOfGround = { height: 0, risesX: 0, risesZ: 0 };
  const groundsUp = new Vector3();
  const facing = new Quaternion();
  const lean = new Quaternion();
  const placeInstance = createInstancePlacer();
  const sun = uniforms.uSunDirection.value as Vector3;
  const moon = uniforms.uMoonDirection.value as Vector3;

  return {
    begin() {
      mesh.count = 0;
    },
    throwFrom({ x, y: height, z, yaw, arm }) {
      const lamp = sun.y > 0 ? sun : moon;
      if (lamp.y < config.lowestLamp) return;
      // (it comes down to the beach's height, and then to the ground's own where that is)
      const first = (height - config.beachHeight) / lamp.y;
      if (!drawnGround.lieAt(x - lamp.x * first, z - lamp.z * first, lie)) return;
      const comes = (height - lie.height) / lamp.y;
      const onX = x - lamp.x * comes;
      const onZ = z - lamp.z * comes;
      if (!drawnGround.lieAt(onX, onZ, lie) || lie.height < config.lowestGround) return;
      groundsUp.set(-lie.risesX, 1, -lie.risesZ).normalize();
      facing.setFromAxisAngle(UP, yaw).premultiply(lean.setFromUnitVectors(UP, groundsUp));
      placeInstance(mesh, mesh.count, onX, lie.height, onZ, facing, 1, 1, 1);
      thrown.setXY(mesh.count, comes, clamp(Math.cos(arm), 0.4, 1));
      mesh.count++;
    },
    end() {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      thrown.needsUpdate = true;
    },
  };
}
