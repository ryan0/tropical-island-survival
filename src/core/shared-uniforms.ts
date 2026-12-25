import { Color, Vector2, Vector3, Vector4, type IUniform, type Texture } from 'three';
import { seaConfig } from '../sea/sea-config';
import { noWakeSteps, noWakeWays } from '../sea/wake';
import type { CloudUniforms } from '../sky/clouds';
import type { SkyLightUniforms } from '../sky/sky-light';
import { pixelsPerMetreAtAMetre } from './maths';
import type { Moment } from './moment';

/**
 * The value of `uDebugMode` that drains the sea: no water is drawn, nothing under it is tinted by
 * it, and the ground shows lines of equal depth. The shaders write it as 4.5 and above.
 */
export const SEA_DRAINED = 5;

/** Its values that give the sea colours of their own: one plain colour, and the sea floor's pictures. */
export const DEBUG_COLOURS: readonly number[] = [3, 4];

/**
 * The share of the fine ripples' slope that bends what is under the water (`uFineRipplesBend`).
 * It was all of it, and then none, when Ryan found the water "a bit busy for eyes" and the fine
 * ripples' bending was the shiver in it: they smear what is under them instead (what-is-behind.glsl).
 * A quarter is where he set it, with the sliders in hand, the evening of 26 November 2026; the
 * ripples of 23 December are finer, steeper and run faster, and of them a sixteenth does the same. (The
 * other levels he left as designed, at 1: the bending of light at the surface, which is water's
 * own and no less; the broad ripples' bending; the smear; the net of light.)
 */
const FINE_RIPPLES_BEND = 0.06;

/** The height a body's ends are given when there is no body: so far down that nothing is near it. */
export const NO_BODY = -1e5;

/**
 * The one set of uniforms that every hand-written shader shares. The sky's light and the
 * clouds own theirs; the rest are these.
 */
export type SharedUniforms = Record<string, IUniform> &
  SkyLightUniforms &
  CloudUniforms & {
    /** Seconds on the clock the waves run by. */
    uTime: { value: number };
    /** Height of the still sea surface. */
    uSeaLevel: { value: number };
    /** 1 when the camera is under water, and the water's own colour there. */
    uUnderWater: { value: number };
    uUnderWaterColour: { value: Color };
    /**
     * A debug switch: 0 normal, 1 waves off, 2 no falling lip, 3 plain water colour, 4 the sea
     * floor's pictures drawn on the water, 5 the sea drained (SEA_DRAINED), to see its floor; -1 to
     * -5 every wave on the reef held at one shape, from soft to heavy.
     */
    uDebugMode: { value: number };
    /** The detail texture. */
    uDetail: { value: Texture };
    /** The ripples the wind raises on the sea (sea/ripples-picture.ts). */
    uRipples: { value: Texture | null };
    /** The caustics texture: the net of light on whatever lies under the water. */
    uCaustics: { value: Texture };
    /** The map of how high the coral heads stand, once the reef is built. */
    uReefMap: { value: Texture | null };
    /** The skin of old coral rock, which every rock of the shore wears (world/rocks/coral-rock-picture.ts). */
    uCoralRock: { value: Texture | null };
    /** The map of what stands over the ground, once the palms and plants are put (world/tree-cover-map.ts). */
    uTreeCover: { value: Texture | null };
    /** The sea floor as the waves know it, once it is made (sea/sea-floor-pictures.ts). */
    uSeaFloor: { value: Texture | null };
    uBreakTimes: { value: Texture | null };
    /** The ground's height as a picture, where the graphics card can draw one (sea/floor-height-picture.ts). */
    uFloorHeight: { value: Texture | null };
    /** The ground's height with its steep places filled in (sea/gentle-floor-picture.ts). */
    uGentleFloor: { value: Texture | null };
    /** The shore in each direction from the centre, once it is made (sea/shore-round-picture.ts). */
    uShoreRound: { value: Texture | null };
    /** The same with the swash on it as it stands now (sea/swash-picture.ts). */
    uShoreNow: { value: Texture | null };
    /** Where the main swell's crest lies, once it is made (sea/crest-picture.ts). */
    uCrests: { value: Texture | null };
    /** The breaking front's cross-sections, once they are made (sea/breaker-shapes-picture.ts). */
    uBreakerShapes: { value: Texture | null };
    /** The billows of white water, once they are made (sea/billows-picture.ts). */
    uBillows: { value: Texture | null };
    /** The puffs of spray a breaking wave throws up, once they are read (sea/surf-puffs.ts). */
    uSurfPuffs: { value: Texture | null };
    /** 1 while that mesh is drawn: the sea then leaves out the strip it draws (sea/breaker.ts). */
    uBreakerShown: { value: number };
    /** How big the groundswell (x) and the windswell (y) are now, as shares of their usual size (sea/sea-state.ts). */
    uSwellStrengths: { value: Vector2 };
    /** How high each train of the wind's chop stands (sea/chop.ts): the four long ones, and the four short. */
    uChopLong: { value: Vector4 };
    uChopShort: { value: Vector4 };
    /** The foam lying on the sea, and the direction of the stretch of shore the picture holds (sea/foam-picture.ts). */
    uFoam: { value: Texture | null };
    uFoamCentre: { value: number };
    /** How the wave stands along its crest, and the direction the picture is finest in (sea/crest-state-picture.ts). */
    uCrestState: { value: Texture | null };
    uCrestStateCentre: { value: number };
    /** How long after the moment that picture was drawn for this frame is (s). */
    uCrestStateLate: { value: number };
    /** The directions that mesh can follow a crest in: the middle of their arc, and half its width. */
    /** The camera's position, for materials three.js does not give it to. */
    uCameraPosition: { value: Vector3 };
    /** The middle of the screen in its own dots, and how many of them a radian is there (world/dissolving.ts). */
    uDotsOfView: { value: Vector3 };
    /**
     * The scene under the sea as a picture, for the sea's surface to read bent
     * (sea/under-water-picture.ts): the picture; 1 while it is drawn; one dot of the screen as a
     * share of it, across and down; and how many shares of it a metre a metre from the eye spans.
     */
    uUnderWaterPicture: { value: Texture | null };
    uPictureDrawn: { value: number };
    uDotOfPicture: { value: Vector2 };
    uPictureScale: { value: Vector2 };
    /**
     * Levels the debug panel's sliders set, for what only an eye can find the right amount of
     * (debug/seen-through-water.ts). How strongly the sea bends light, as a share of what water does:
     * at 1 what is under it is drawn where it seems to be through water, at nought where it is
     * (shaders/shared/raised-through-surface.glsl). How much the ripples bend it, 1 as designed. The share of the
     * fine ripples' slope that bends what is
     * under them, as the broad ripples' whole slope does: at 1 everything under shallow water
     * shivers, at nought it only sways. How much the fine ripples smear it, 1 as designed. And how
     * much of the net of light there is on it, 1 as designed. And how strong the wader's own wake
     * and his own shadow are drawn (sea/wake.ts, player/body.ts), 1 as designed.
     */
    uRaisingShare: { value: number };
    uWakeShare: { value: number };
    uOwnShadowShare: { value: number };
    uBendingShare: { value: number };
    uFineRipplesBend: { value: number };
    uSmearingShare: { value: number };
    uLightNetShare: { value: number };
    /**
     * 1 while each dot of the ground works out for itself, in the picture of what is under the
     * sea, which point of the ground it shows (world/terrain-colour.glsl); 0 with the cost switch
     * `ground by its corners` on, to read on the phone what that costs.
     */
    uGroundSeenDotByDot: { value: number };
    /**
     * How high the eye is above the level the raising takes the sea to lie at, in metres: the
     * still sea's, lifted with a swimmer whom a wave lifts (sea/under-water-picture.ts sets it).
     */
    uEyeOverRaisingLevel: { value: number };
    /**
     * The wake of someone wading or swimming (sea/wake.ts, shaders/shared/wake-shape.glsl): each
     * of his last steps' place (x, z), the moment it was made by the waves' clock, and its
     * strength, 0 to 1; the way he was going at each (x, z, one long), his pace (m/s) and a
     * number, 0 to 1, that makes it unlike the last; and where he is (x, z).
     */
    uWakeSteps: { value: Vector4[] };
    uWakeWays: { value: Vector4[] };
    uWader: { value: Vector4 };
    /**
     * The two ends of the player's body, for his shadow (player/body.ts,
     * shaders/shared/own-shadow.glsl). With no body to throw one, the head lies far under the world.
     */
    uBodyFoot: { value: Vector3 };
    uBodyHead: { value: Vector3 };
  };

export function createSharedUniforms(
  detailTexture: Texture,
  causticsTexture: Texture,
  skyLight: SkyLightUniforms,
  clouds: CloudUniforms,
): SharedUniforms {
  return {
    uTime: { value: 0 },
    uSeaLevel: { value: 0 },
    uUnderWater: { value: 0 },
    uDebugMode: { value: 0 },
    uUnderWaterColour: { value: new Color() },
    uDetail: { value: detailTexture },
    uRipples: { value: null },
    uCaustics: { value: causticsTexture },
    uReefMap: { value: null },
    uCoralRock: { value: null },
    uTreeCover: { value: null },
    uSeaFloor: { value: null },
    uBreakTimes: { value: null },
    uFloorHeight: { value: null },
    uGentleFloor: { value: null },
    uShoreRound: { value: null },
    uShoreNow: { value: null },
    uCrests: { value: null },
    uBreakerShapes: { value: null },
    uBillows: { value: null },
    uSurfPuffs: { value: null },
    uBreakerShown: { value: 1 },
    uSwellStrengths: { value: new Vector2(1, 1) },
    uChopLong: { value: new Vector4() },
    uChopShort: { value: new Vector4() },
    uFoam: { value: null },
    uFoamCentre: { value: 0 },
    uCrestState: { value: null },
    uCrestStateCentre: { value: 0 },
    uCrestStateLate: { value: 0 },
    uCameraPosition: { value: new Vector3() },
    uDotsOfView: { value: new Vector3(1, 1, 1) },
    uUnderWaterPicture: { value: null },
    uPictureDrawn: { value: 0 },
    uDotOfPicture: { value: new Vector2(1, 1) },
    uPictureScale: { value: new Vector2(1, 1) },
    uRaisingShare: { value: 1 },
    uWakeShare: { value: 1 },
    uOwnShadowShare: { value: 1 },
    uBendingShare: { value: 1 },
    uFineRipplesBend: { value: FINE_RIPPLES_BEND },
    uSmearingShare: { value: 1 },
    uLightNetShare: { value: 1 },
    uGroundSeenDotByDot: { value: 1 },
    uEyeOverRaisingLevel: { value: 1 },
    uWakeSteps: { value: noWakeSteps() },
    uWakeWays: { value: noWakeWays() },
    uWader: { value: new Vector4(0, 0, 0, 0) },
    uBodyFoot: { value: new Vector3(0, NO_BODY, 0) },
    uBodyHead: { value: new Vector3(0, NO_BODY, 0) },
    ...skyLight,
    ...clouds,
  };
}

/** Tells every shader the moment of the frame about to be drawn: its time, where the eye is, and the dots it is drawn in. */
export function tellShaders(
  uniforms: SharedUniforms,
  moment: Pick<Moment, 'time' | 'cameraPosition' | 'viewWidth' | 'viewHeight' | 'pixelRatio'>,
  fieldOfView: number,
): void {
  const width = moment.viewWidth * moment.pixelRatio;
  const height = moment.viewHeight * moment.pixelRatio;
  uniforms.uTime.value = moment.time;
  uniforms.uSeaLevel.value = seaConfig.level;
  uniforms.uCameraPosition.value.copy(moment.cameraPosition);
  uniforms.uDotsOfView.value.set(
    width / 2,
    height / 2,
    pixelsPerMetreAtAMetre(fieldOfView, height),
  );
}
