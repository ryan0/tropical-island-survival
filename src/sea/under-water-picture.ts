import {
  Color,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  MirroredRepeatWrapping,
  RGBAFormat,
  Vector2,
  WebGLMultisampleRenderTarget,
  WebGLRenderTarget,
  type InstancedMesh,
  type Object3D,
  type PerspectiveCamera,
  type Scene,
  type WebGLRenderer,
} from 'three';
import type { SharedUniforms } from '../core/shared-uniforms';
import type { Terrain } from '../world/terrain';
import type { BehindLand } from './behind-land';
import { createSeaBacking } from './sea-backing';
import { seaConfig } from './sea-config';
import { projectionAcross } from './sea-in-view';
import {
  CLEAR_OF_SEA,
  NOT_IN_PICTURE,
  ONLY_IN_PICTURE,
  sortBySea,
  sortSquareBySea,
} from './sea-layers';
import type { SeaReach } from './sea-reach';
import { WATER_HIDES_BEYOND, type IntoSeaPicture } from './water-as-fog';
import type { WaterMaterials } from './water-materials';

// What is under the sea, as a picture drawn before each frame, for the sea's surface to read.
//
// Drawn straight onto the screen, a thing under water is where it would be with no water there,
// as sharp as in air, and the surface can only tint it: it reads as paint on a sheet. Water bends
// the eye's line at every ripple, so what is under it shimmers and its edges break up, and that
// is most of what makes it look like water. For the surface to bend what is behind it, what is
// behind it must be a picture it can read a little to one side: so everything that the water
// can lie over (everything that takes the scene's fog, but what stands still and clear of the
// sea) is drawn first into this one, a share of the screen's size, each thing as the light that
// reaches it leaves it, with its depth under the sea beside its colour, and raised to where it
// seems to be through a flat surface (water-as-fog.ts, raised-through-surface.glsl). The surface
// then draws all that the water does to the look of each thing, by the thing's own depth, and
// adds its ripples' bending (water-colour/what-is-behind.glsl, shaders/shared/water-veil.glsl): nothing under the
// sea draws any of that on itself, and the surface need not guess at what lies behind it.
//
// It costs the scene's triangles near the sea's surface drawn twice. What lies so deep that the
// surface always covers it is drawn into the picture alone, while there is a picture: the ground
// by leaving out the triangles of each tile that lie so deep (world/terrain-tiles.ts), and coral and
// the like by a layer of their own (sea-layers.ts). No depth texture is read (docs/DEVICE_NOTES.md): the depth
// is a number each thing writes beside its colour. While the eye is under the water the picture
// is not drawn, and the water between the eye and a thing is the fog's (through-water.glsl).

const config = seaConfig.underWaterPicture;
const NOTHING_THERE = new Color(0);

export interface UnderWaterPictureDependencies {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  uniforms: SharedUniforms;
  intoSeaPicture: IntoSeaPicture;
  waterMaterials: Pick<WaterMaterials, 'show'>;
  /** How far the sea's surface ever goes from its still level, at a place. */
  seaReach: SeaReach;
  /** The ground, which leaves out of a drawing what the sea always covers, or what it never reaches. */
  ground: Pick<Terrain, 'drawWhatSeaCovers' | 'drawWhatSeaReaches' | 'drawWhatWaterLetsThrough'>;
}

export interface UnderWaterPictureFrame {
  isCameraUnderWater: boolean;
  isSeaDrained: boolean;
  /** Which part of the view's width any of the sea shows in (sea-in-view.ts): elsewhere nothing under it does. */
  seaShows: { readonly from: number; readonly to: number };
  /**
   * How far the waves an eye afloat rides have lifted it, in metres: nought for an eye that
   * stands or flies.
   */
  eyeLiftedByWaves: number;
  /** What of it lies behind the land, from where the eye stands. */
  behindLand: BehindLand;
}

export interface UnderWaterPicture {
  /**
   * Sorts the scene into what the picture holds and what it does not (sea-layers.ts). Call once
   * everything is in the scene.
   */
  sortScene(comeAndGo: ReadonlyMap<Object3D, Float32Array>): void;
  /** Sorts one square of instances made since then, of a shape and a material that were there. */
  sortSquare(square: InstancedMesh): void;
  /**
   * Draws the picture for the frame about to be drawn, while the eye is above a sea that is there. (The
   * renderer is left drawing into it.)
   */
  update(frame: UnderWaterPictureFrame): void;
  /**
   * A cost switch: whether the picture's smaller, softer copies of itself are made each frame
   * (they are, wherever the graphics card can make them). Without them nothing is smeared by
   * the ripples.
   */
  readonly hasSofterCopies: boolean;
  keepSofterCopies(areKept: boolean): void;
  /** A cost switch: whether the edges of what is drawn into the picture are smoothed. */
  readonly hasSmoothEdges: boolean;
  smoothEdges(areSmooth: boolean): void;
  /**
   * A cost switch: whether what the sea's surface always covers is drawn onto the screen as well
   * as into the picture, as everything under the sea once was.
   */
  readonly isCoveredDrawnTwice: boolean;
  drawCoveredTwice(isDrawnTwice: boolean): void;
}

/**
 * Whether the picture can keep smaller, softer copies of itself (mipmaps): the water's shaders
 * are compiled to read them or not by this (water-materials.ts).
 */
export function canPictureBeSoftened(renderer: WebGLRenderer): boolean {
  return renderer.capabilities.isWebGL2;
}

export function createUnderWaterPicture(
  dependencies: UnderWaterPictureDependencies,
): UnderWaterPicture {
  const { renderer, scene, camera, uniforms, intoSeaPicture, waterMaterials } = dependencies;
  const { seaReach, ground } = dependencies;
  // Where the graphics card can make them for a picture of any size (WebGL 2), the picture keeps
  // smaller copies of itself, each half the last: the surface reads a small one where the fine
  // ripples would smear what is under them (SMEARED_BY_FINE_RIPPLES, water-colour/what-is-behind.glsl). They are
  // made every frame, as many as are ever read and whether or not any is: a picture that is to have
  // copies and has none reads as nothing at all, and the sea lost its floor.
  const hasSofterCopies = canPictureBeSoftened(renderer);
  function makePicture(hasSmoothEdges: boolean): WebGLRenderTarget {
    const Picture = hasSmoothEdges ? WebGLMultisampleRenderTarget : WebGLRenderTarget;
    const made = new Picture(1, 1, {
      format: RGBAFormat,
      minFilter: areSofterCopiesKept ? LinearMipmapLinearFilter : LinearFilter,
      magFilter: LinearFilter,
      generateMipmaps: areSofterCopiesKept,
      depthBuffer: true,
      // (Asked for only for what comes with it: a depth of 24 bits. A picture with no stencil gets
      // a depth of 16, which from 40 m up cannot tell a coral head's top from the floor a metre
      // under it: from the air the heads were drawn in stripes of themselves and the floor.)
      stencilBuffer: true,
    });
    if (made instanceof WebGLMultisampleRenderTarget) made.samples = config.samples;
    // (three-patches-plugin.ts has the card make no more copies than this.)
    Object.assign(made.texture, { copiesRead: config.copiesRead });
    // (Drawn as the screen is, so that every material is compiled once for both.)
    made.texture.encoding = renderer.outputEncoding;
    // (Water a wave has lifted reads the floor a little below itself, and at the foot of the screen
    // that is outside the picture: held at its last row, the foam on the sand ran down there in
    // stripes. Only WebGL 2 can turn a picture back at its edge that is no power of two across.)
    if (renderer.capabilities.isWebGL2) {
      made.texture.wrapS = made.texture.wrapT = MirroredRepeatWrapping;
    }
    uniforms.uUnderWaterPicture.value = made.texture;
    return made;
  }
  let areSofterCopiesKept = hasSofterCopies;
  let areEdgesSmooth = renderer.capabilities.isWebGL2;
  let picture = makePicture(areEdgesSmooth);
  camera.layers.enable(NOT_IN_PICTURE);
  camera.layers.enable(CLEAR_OF_SEA);

  // (three.js draws the shadows by what the frame's own camera sees, once it has listed what is
  // to go onto the screen: between the two the camera is given back what the eye does not see.)
  let isLandLeftOut = false;
  const { shadowMap } = renderer;
  const drawShadows = shadowMap.render.bind(shadowMap);
  shadowMap.render = (lights, ofScene, seenBy) => {
    seenBy.layers.enable(CLEAR_OF_SEA);
    drawShadows(lights, ofScene, seenBy);
    if (isLandLeftOut) seenBy.layers.disable(CLEAR_OF_SEA);
  };

  const screen = new Vector2();
  const wholeView = new Matrix4();
  let smearingWithCopies = uniforms.uSmearingShare.value;
  let isCoveredDrawnTwice = false;

  const backing = createSeaBacking(scene, uniforms);

  /** What the sea always covers is drawn onto the screen by the drawing that follows, or left out of it. */
  function drawWhatSeaCovers(isDrawn: boolean): void {
    if (isDrawn) camera.layers.enable(ONLY_IN_PICTURE);
    else camera.layers.disable(ONLY_IN_PICTURE);
    ground.drawWhatSeaCovers(isDrawn);
    backing.show(!isDrawn);
  }

  /** Makes the picture the size it is to be on this screen, and tells the surface where in it to read. */
  function fitToScreen(): void {
    renderer.getDrawingBufferSize(screen);
    const width = Math.max(1, Math.round(screen.x * config.shareOfScreen));
    const height = Math.max(1, Math.round(screen.y * config.shareOfScreen));
    if (picture.width !== width || picture.height !== height) picture.setSize(width, height);
    uniforms.uDotOfPicture.value.set(1 / screen.x, 1 / screen.y);
    // (A metre across, a metre from the eye, as a share of the picture: half of what the
    // camera's projection makes of it, since the picture runs from 0 to 1 and not -1 to 1.)
    const projection = camera.projectionMatrix.elements;
    uniforms.uPictureScale.value.set(projection[0] / 2, projection[5] / 2);
  }

  /** Draws the part of the picture that will be read, and leaves the scene as the screen's own drawing needs it. */
  function drawPicture({ seaShows, behindLand }: UnderWaterPictureFrame, eyeOverSea: number): void {
    const { width, height } = picture;
    // The shadows are drawn by whichever drawing comes first in a frame, from what its camera
    // sees: that must be the frame's own, with the palms in it, not this one's.
    const shadowsAreDue = renderer.shadowMap.needsUpdate;
    renderer.shadowMap.needsUpdate = false;
    // (Nothing there is as good as the deepest water: the surface hides it.)
    renderer.setClearColor(NOTHING_THERE, 1);
    waterMaterials.show(false);
    intoSeaPicture.begin(
      eyeOverSea,
      uniforms.uEyeOverRaisingLevel.value,
      uniforms.uRaisingShare.value,
    );
    camera.layers.disable(NOT_IN_PICTURE);
    camera.layers.disable(CLEAR_OF_SEA);
    ground.drawWhatSeaReaches(camera.position, behindLand);
    // (Only the part of it that will be read, by the camera's view of that part alone, so that three.js
    // leaves out what lies to either side.)
    const firstColumn = Math.floor(seaShows.from * width);
    const columns = Math.ceil(seaShows.to * width) - firstColumn;
    picture.viewport.set(firstColumn, 0, columns, height);
    wholeView.copy(camera.projectionMatrix);
    projectionAcross(
      wholeView,
      firstColumn / width,
      (firstColumn + columns) / width,
      camera.projectionMatrix,
    );
    renderer.setRenderTarget(picture);

    renderer.render(scene, camera);

    camera.projectionMatrix.copy(wholeView);
    camera.layers.enable(NOT_IN_PICTURE);
    camera.layers.enable(CLEAR_OF_SEA);
    drawWhatSeaCovers(isCoveredDrawnTwice);
    backing.layUnder(camera.position);
    intoSeaPicture.end();
    waterMaterials.show(true);
    renderer.shadowMap.needsUpdate = shadowsAreDue;
  }

  return {
    get hasSofterCopies() {
      return areSofterCopiesKept;
    },
    keepSofterCopies(areKept) {
      if (!hasSofterCopies || areKept === areSofterCopiesKept) return;

      areSofterCopiesKept = areKept;
      // (A picture that is to have copies and has none reads as nothing: so it is told that it
      // has none, and made afresh, and the surface asks for nothing softer than its own dots.)
      picture.texture.generateMipmaps = areKept;
      picture.texture.minFilter = areKept ? LinearMipmapLinearFilter : LinearFilter;
      picture.dispose();
      if (areKept) uniforms.uSmearingShare.value = smearingWithCopies;
      else {
        smearingWithCopies = uniforms.uSmearingShare.value;
        uniforms.uSmearingShare.value = 0;
      }
    },

    get hasSmoothEdges() {
      return areEdgesSmooth;
    },
    smoothEdges(areSmooth) {
      areEdgesSmooth = areSmooth && renderer.capabilities.isWebGL2;
      picture.dispose();
      picture = makePicture(areEdgesSmooth);
    },

    get isCoveredDrawnTwice() {
      return isCoveredDrawnTwice;
    },
    drawCoveredTwice(isDrawnTwice) {
      isCoveredDrawnTwice = isDrawnTwice;
    },

    sortScene(comeAndGo) {
      sortBySea({ scene, seaLevel: uniforms.uSeaLevel.value, seaReach, comeAndGo });
    },
    sortSquare(square) {
      sortSquareBySea(square, { seaLevel: uniforms.uSeaLevel.value, seaReach });
    },

    update(frame) {
      const { isCameraUnderWater, isSeaDrained, seaShows, eyeLiftedByWaves } = frame;
      const eyeOverSea = camera.position.y - uniforms.uSeaLevel.value;
      // The raising is worked out for a flat sea. A swimmer whom a wave lifts is lifted with the
      // water round him, so for him that sea lies as far under his eye as before, and the floor
      // further under it. (Worked out for the still sea's level, as if the sea had stayed down
      // and the eye alone gone up, a wave a hand's breadth high heaved the floor three metres
      // off by five degrees, where water lifted with the eye moves it two: measured, it was half
      // of all that moved under a swimmer on the reef flat, and it turned Ryan's stomach.)
      uniforms.uEyeOverRaisingLevel.value = eyeOverSea - eyeLiftedByWaves;

      isLandLeftOut = isCameraUnderWater && !isSeaDrained;
      if (isLandLeftOut) camera.layers.disable(CLEAR_OF_SEA);
      else camera.layers.enable(CLEAR_OF_SEA);

      if (seaShows.from >= seaShows.to) {
        waterMaterials.show(false);
        drawWhatSeaCovers(false);
        // (there is no picture to show through a crack, and no sea to have one)
        backing.show(false);
        return;
      }
      const isDrawn = !isCameraUnderWater && !isSeaDrained;
      uniforms.uPictureDrawn.value = isDrawn ? 1 : 0;
      // (With no picture, the screen is all there is to draw what is under the sea.)
      drawWhatSeaCovers(true);
      if (isLandLeftOut) ground.drawWhatWaterLetsThrough(camera.position, WATER_HIDES_BEYOND);
      waterMaterials.show(!isSeaDrained);
      if (!isDrawn) return;

      fitToScreen();
      drawPicture(frame, eyeOverSea);
    },
  };
}
