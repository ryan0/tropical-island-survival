import { NO_BODY, type SharedUniforms } from '../core/shared-uniforms';
import { playerConfig } from './player-config';

// Where the player's body is. Nothing draws the body itself yet: the eye is all there is of him.
// But the sun does not shine through him, and what is lit says so (shaders/shared/own-shadow.glsl):
// here the two ends of him are told to the shaders, upright from the ground under him to the top
// of his head while he stands or wades, and nearly level behind his eye while he is afloat.

const { body, swimming } = playerConfig;

export interface BodyDependencies {
  uniforms: Pick<SharedUniforms, 'uBodyFoot' | 'uBodyHead'>;
  player: {
    readonly position: { x: number; y: number; z: number };
    readonly groundHeight: number;
    readonly isFlying: boolean;
    readonly isIntroRunning: boolean;
  };
  /** The scene's camera: the body lies the way it is turned. */
  camera: { rotation: { y: number } };
}

export interface Body {
  update(): void;
  /** A cost switch: with no shadow thrown, no shader looks for one. */
  readonly throwsShadow: boolean;
  throwShadow(isThrown: boolean): void;
}

export function createBody({ uniforms, player, camera }: BodyDependencies): Body {
  const foot = uniforms.uBodyFoot.value;
  const head = uniforms.uBodyHead.value;
  const eye = player.position;
  let throwsShadow = true;

  return {
    get throwsShadow() {
      return throwsShadow;
    },
    throwShadow(isThrown) {
      throwsShadow = isThrown;
    },

    update() {
      // (An eye that flies, or is flown in at the start, has no body under it.)
      if (!throwsShadow || player.isFlying || player.isIntroRunning) {
        foot.set(0, NO_BODY, 0);
        head.set(0, NO_BODY, 0);
        return;
      }

      head.set(eye.x, eye.y + body.headOverEye, eye.z);
      if (player.groundHeight >= swimming.below) {
        foot.set(eye.x, player.groundHeight, eye.z);
        return;
      }

      // Afloat: he lies behind his eye, the way he faces.
      const yaw = camera.rotation.y;
      foot.set(
        eye.x + Math.sin(yaw) * body.afloatLong,
        eye.y + body.headOverEye - body.feetUnder,
        eye.z + Math.cos(yaw) * body.afloatLong,
      );
    },
  };
}
