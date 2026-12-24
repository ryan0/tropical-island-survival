import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Frustum,
  Matrix4,
  Mesh,
  ShaderMaterial,
  Vector3,
  type PerspectiveCamera,
  type Scene,
  type WebGLRenderer,
} from 'three';
import type { SharedUniforms } from '../core/shared-uniforms';
import { FULL_TURN, lengthOfSides } from '../core/maths';
import { waterConfig } from './water-config';

// Which part of the view, from its left to its right, any of the sea shows in past the land and its
// plants. Looking inland from the beach none of it does, and from among the trees it shows through a gap
// or two; and yet all of it was drawn, with the whole picture of what is under it: two fifths of a
// frame's draws, for next to no dots of the screen (24 December 2026).
//
// Nothing but the card can say what leaves hide. So a flat sheet lies a little over the still sea, drawn
// after the land and before the sea, in sectors round the eye, and the card is asked of each sector
// whether any dot of it showed. An eye well above the sheet sees nothing under it but through it: where
// none of it shows, no sea does, nor anything that is under the sea. The sea is then drawn from the first
// sector that shows to the last.
//
// The answers come a frame or two late. So a sector outside that part is not only asked about but
// seen, in about the sea's colour: that is what a gap which has just opened between two leaves shows
// until the sea is back. And what comes in at the side of a view that turns is taken to show.
//
// For an eye lower than the highest wave the sheet's rim stands up over the horizon, by as much as such a
// wave could show over a hedge that hid all of a flat sheet.

const config = waterConfig.seaInView;
const SECTOR = FULL_TURN / config.sectors;

interface Sector {
  readonly mesh: Mesh;
  /** The way its middle lies from the eye, counted as the camera's own turning is: 0 is -z, and it grows to the left. */
  readonly towards: number;
  /** Where its sides are in the frame about to be drawn, as shares of the view's width from its left. */
  from: number;
  to: number;
  isInView: boolean;
  /** How many answers running have been that none of it shows, and the frame the last was asked in. */
  timesUnseen: number;
  answeredFor: number;
  /** Answers to what was asked before this frame are too old to say that none shows. */
  askedAfreshIn: number;
}

/** An asking of the card, under way or waiting to be used. */
interface Asking {
  readonly query: WebGLQuery;
  about: Sector | null;
  inFrame: number;
}

export interface SeaInViewDependencies {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  uniforms: Pick<SharedUniforms, 'uSeaLevel' | 'uSkyHorizon'>;
}

export interface SeaInView {
  /** The part of the view's width that the sea is drawn in, as shares of it from its left: 0 to 1 is all of it, and none where they are one. */
  readonly from: number;
  readonly to: number;
  /** All that the eye sees in that part of the view. */
  readonly within: Frustum;
  /**
   * Once a frame, when the camera stands where the frame is drawn from: hears what the card has
   * answered, and asks again. `isHeldBack` is whether the sea comes after the land in this frame:
   * before the land, all of it shows as far as the card can tell.
   */
  update(isHeldBack: boolean): void;
  /** A cost switch: whether all of the sea is drawn whatever hides it, as it once was. */
  readonly isAlwaysDrawn: boolean;
  drawAlways(isAlways: boolean): void;
}

/** What a camera's projection is for a part of its view alone, from one share of its width to another. */
export function projectionAcross(whole: Matrix4, from: number, to: number, into: Matrix4): Matrix4 {
  const wider = 1 / (to - from);
  into.copy(whole);
  const { elements } = into;
  elements[0] *= wider;
  elements[8] = (elements[8] + (from + to - 1)) * wider;
  return into;
}

/** One sector of the sheet, its middle towards -z, with its rim turned up by a metre until it is scaled. */
function createSectorShape(): BufferGeometry {
  const [x, z] = [Math.tan(SECTOR / 2) * config.reach, -config.reach];
  const corners = [0, 0, 0, -x, 0, z, x, 0, z, -x, 1, z, x, 1, z];
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3));
  shape.setIndex([0, 1, 2, 1, 3, 4, 1, 4, 2]);
  return shape;
}

const wrapped = (angle: number) => angle - FULL_TURN * Math.round(angle / FULL_TURN);

export function createSeaInView(dependencies: SeaInViewDependencies): SeaInView {
  const { renderer, scene, camera, uniforms } = dependencies;
  const context: unknown = renderer.getContext();
  // (an older browser cannot ask its card: all of the sea is always drawn)
  const gl = context instanceof WebGL2RenderingContext ? context : null;

  function createSheetMaterial(isSeen: boolean): ShaderMaterial {
    const material = new ShaderMaterial({
      uniforms: { uSkyHorizon: uniforms.uSkyHorizon },
      vertexShader:
        'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform vec3 uSkyHorizon;',
        `const vec3 SEA_BESIDE_SKY = vec3(${config.seaBesideSky.map((share) => share.toFixed(2)).join(', ')});`,
        'void main() { gl_FragColor = vec4(uSkyHorizon * SEA_BESIDE_SKY, 1.0); }',
      ].join('\n'),
      side: DoubleSide,
      fog: false,
    });
    material.colorWrite = material.depthWrite = isSeen;
    return material;
  }
  const onlyAskedAbout = createSheetMaterial(false);
  const inPlaceOfSea = createSheetMaterial(true);

  const free: Asking[] = [];
  const underWay: Asking[] = [];
  if (gl !== null) {
    for (let each = 0; each < config.askingsAtMost; each++) {
      free.push({ query: gl.createQuery(), about: null, inFrame: 0 });
    }
  }

  let frame = 0;
  const shape = createSectorShape();
  const sectors = Array.from({ length: gl === null ? 0 : config.sectors }, (_, each): Sector => {
    const mesh = new Mesh(shape, onlyAskedAbout);
    const sector: Sector = {
      mesh,
      towards: each * SECTOR,
      from: 0,
      to: 0,
      isInView: false,
      timesUnseen: 0,
      answeredFor: 0,
      askedAfreshIn: 0,
    };
    mesh.rotation.y = sector.towards;
    mesh.frustumCulled = false;
    mesh.renderOrder = config.drawnInTurn;
    mesh.visible = false;
    // (three.js calls these either side of drawing it)
    let asking: Asking | undefined;
    mesh.onBeforeRender = () => {
      asking = free.pop();
      if (asking !== undefined) gl?.beginQuery(gl.ANY_SAMPLES_PASSED, asking.query);
    };
    mesh.onAfterRender = () => {
      if (asking === undefined) return;
      gl?.endQuery(gl.ANY_SAMPLES_PASSED);
      asking.about = sector;
      asking.inFrame = frame;
      underWay.push(asking);
    };
    scene.add(mesh);
    return sector;
  });

  function hearAnswers(): void {
    if (gl === null) return;
    // (the oldest first, and none after one that is still awaited: the card answers in turn)
    let heard = 0;
    for (const asking of underWay) {
      if (gl.getQueryParameter(asking.query, gl.QUERY_RESULT_AVAILABLE) !== true) break;
      heard++;
      free.push(asking);
      const { about, inFrame } = asking;
      if (about === null) continue;
      if (gl.getQueryParameter(asking.query, gl.QUERY_RESULT) !== 0) about.timesUnseen = 0;
      else if (inFrame >= about.askedAfreshIn) about.timesUnseen++;
      about.answeredFor = inFrame;
    }
    underWay.copyWithin(0, heard);
    underWay.length -= heard;
  }

  function askAfresh(sector: Sector): void {
    sector.timesUnseen = 0;
    sector.askedAfreshIn = frame;
  }

  const isUnseen = (sector: Sector) =>
    sector.timesUnseen >= config.unseenTimesRunning &&
    frame - sector.answeredFor <= config.answersHoldFor;

  const looks = new Vector3();
  const rightwards = new Vector3();
  const stoodAt = new Vector3(Infinity, Infinity, Infinity);
  let lookedTowards = 0;
  let isAlwaysDrawn = false;
  let from = 0;
  let to = 1;
  const within = new Frustum();
  const projection = new Matrix4();

  /** Where each sector's sides are on the screen; false where the camera looks too steeply, or lies on its side. */
  function placeSectors(turnedTo: number): boolean {
    const { elements } = camera.matrixWorld;
    rightwards.set(elements[0], elements[1], elements[2]);
    const slopeUp = Math.tan((camera.fov * Math.PI) / 360);
    const slopeAcross = slopeUp * camera.aspect;
    // How far a line of sight a metre long along the way the eye looks goes over the ground, in the
    // view's top row and in its bottom one: a way over the ground crosses the two in different places.
    const level = lengthOfSides(looks.x, looks.z);
    const inTopRow = level - slopeUp * looks.y;
    const inBottomRow = level + slopeUp * looks.y;
    if (Math.min(inTopRow, inBottomRow) < config.steepest) return false;
    if (Math.abs(rightwards.y) > config.leansAtMost) return false;

    for (const sector of sectors) {
      const aside = wrapped(sector.towards - turnedTo);
      const [leftSide, rightSide] = [aside + SECTOR / 2, aside - SECTOR / 2];
      sector.isInView = Math.max(Math.abs(leftSide), Math.abs(rightSide)) < FULL_TURN / 4;
      if (!sector.isInView) continue;
      const [left, right] = [Math.tan(leftSide), Math.tan(rightSide)];
      const furthestLeft = Math.max(left * inTopRow, left * inBottomRow);
      const furthestRight = Math.min(right * inTopRow, right * inBottomRow);
      sector.from = 0.5 - furthestLeft / slopeAcross / 2;
      sector.to = 0.5 - furthestRight / slopeAcross / 2;
      sector.isInView = sector.from < 1 && sector.to > 0;
    }
    return true;
  }

  return {
    get from() {
      return from;
    },
    get to() {
      return to;
    },
    within,
    get isAlwaysDrawn() {
      return isAlwaysDrawn;
    },
    drawAlways(isAlways) {
      isAlwaysDrawn = isAlways;
    },

    update(isHeldBack) {
      frame++;
      hearAnswers();
      camera.updateMatrixWorld();
      camera.getWorldDirection(looks);
      const eye = camera.position;
      const eyeOverSea = eye.y - uniforms.uSeaLevel.value;
      const turnedTo = Math.atan2(-looks.x, -looks.z);
      const hasTurnedBy = wrapped(turnedTo - lookedTowards);
      const isElsewhere =
        eye.distanceTo(stoodAt) > config.leapsOver.metres ||
        Math.abs(hasTurnedBy) > config.leapsOver.turning;
      lookedTowards = turnedTo;
      stoodAt.copy(eye);

      const canBeAsked =
        isHeldBack && !isAlwaysDrawn && eyeOverSea > config.eyeAtLeast && placeSectors(turnedTo);
      const waveOverEye = Math.max(0, config.highestWave.height - eyeOverSea);
      const rim = (waveOverEye / config.highestWave.noNearerThan) * config.reach;

      from = canBeAsked ? 1 : 0;
      to = canBeAsked ? 0 : 1;
      for (const sector of sectors) {
        const { mesh } = sector;
        mesh.visible = canBeAsked && sector.isInView;
        const comesIn =
          (sector.from < 0 && hasTurnedBy > config.standsStillUnder) ||
          (sector.to > 1 && hasTurnedBy < -config.standsStillUnder);
        if (!mesh.visible || isElsewhere || comesIn) askAfresh(sector);
        if (!mesh.visible) continue;
        mesh.position.set(eye.x, uniforms.uSeaLevel.value + config.sheetOverSea, eye.z);
        mesh.scale.y = rim;
        if (isUnseen(sector)) continue;
        from = Math.min(from, sector.from);
        to = Math.max(to, sector.to);
      }
      for (const { mesh, from: left, to: right } of sectors) {
        if (mesh.visible)
          mesh.material = right <= from || left >= to ? inPlaceOfSea : onlyAskedAbout;
      }

      // (with a little to spare: the ripples show what is under them from a little to one side)
      if (from < to) {
        from = Math.max(0, from - config.toSpare);
        to = Math.min(1, to + config.toSpare);
      } else from = to = 0;
      const isAnySeen = from < to;
      projectionAcross(
        camera.projectionMatrix,
        isAnySeen ? from : 0,
        isAnySeen ? to : 1,
        projection,
      );
      within.setFromProjectionMatrix(projection.multiply(camera.matrixWorldInverse));
    },
  };
}
