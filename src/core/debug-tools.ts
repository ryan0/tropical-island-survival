import type {
  DirectionalLight,
  Object3D,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import type { Breaker } from '../sea/breaker';
import type { FoamPicture } from '../sea/foam-picture';
import type { CrestLine } from '../sea/crest-line';
import type { SeaFloorPictures } from '../sea/sea-floor-pictures';
import type { Body } from '../player/body';
import type { Spray } from '../sea/spray';
import type { Clouds } from '../sky/clouds';
import type { Lights } from '../sky/lights';
import { lightsConfig } from '../sky/lights-config';
import type { Wake } from '../sea/wake';
import type { SeaInView } from '../sea/sea-in-view';
import type { UnderWaterPicture } from '../sea/under-water-picture';
import type { Water } from '../sea/water';
import type { Player } from '../player/player';
import { FULL_TURN, lengthOfSides } from './maths';
import type { BuildInfo } from '../ui/build-label';
import type { DebugAction, DebugSlider, DebugSwitch } from '../ui/debug-panel';
import type { FrameRateLabel } from '../ui/frame-rate-label';
import type { InstanceCells, InstanceKind } from '../world/instance-cells';
import type { IslandShape } from '../world/island-shape';
import type { Terrain } from '../world/terrain';
import type { AutomaticQuality } from './automatic-quality';
import type { FrameMeter } from './frame-meter';
import type { RecordedUnder } from './frame-recording';
import { SEA_DRAINED, type SharedUniforms } from './shared-uniforms';
import type { TestHooks } from './test-hooks';

/** The graphics card's own name for itself, where the browser will say. */
function graphicsCardName(context: WebGLRenderingContext | WebGL2RenderingContext): string {
  try {
    const extension = context.getExtension('WEBGL_debug_renderer_info');
    if (extension === null) return 'n/a';
    return String(context.getParameter(extension.UNMASKED_RENDERER_WEBGL));
  } catch {
    return 'n/a';
  }
}

function fragmentPrecisionBits(context: WebGLRenderingContext | WebGL2RenderingContext): string {
  try {
    const format = context.getShaderPrecisionFormat(context.FRAGMENT_SHADER, context.HIGH_FLOAT);
    return format === null ? 'none' : String(format.precision);
  } catch {
    return 'n/a';
  }
}

/**
 * The lines at the top of the debug panel: which build this is and what it is running on.
 * They helped find a bug that showed only on one phone (docs/DEVICE_NOTES.md).
 */
export function describeBuild(
  renderer: WebGLRenderer,
  build: BuildInfo,
  water: Water,
  quality: AutomaticQuality,
  seaFloor: SeaFloorPictures,
  breaker: Breaker,
): string[] {
  const context = renderer.getContext();
  const webGl = renderer.capabilities.isWebGL2 ? '2' : '1';
  return [
    `build v${build.version} · ${build.commit} · WebGL${webGl} · frag highp bits ${fragmentPrecisionBits(context)} · three precision ${renderer.capabilities.precision}`,
    `GPU: ${graphicsCardName(context)}`,
    `water: ${water.waveMeshDescription} · breaker ${breaker.description} · quality stage ${quality.stage} · pixel ratio ${renderer.getPixelRatio()}`,
    `sea floor pictures: ${seaFloor.size} dots across, made in ${seaFloor.madeInMilliseconds.toFixed(0)} ms`,
  ];
}

/**
 * How fast the page is running and how much it is drawing, for the phone to report. A phone draws
 * no faster than its screen refreshes, so at full speed the frame rate says nothing of what is
 * to spare: the program's own time for a frame does.
 */
export function describeSpeed(renderer: WebGLRenderer, frames: FrameMeter): string {
  const { calls, triangles } = renderer.info.render;
  return [
    `${frames.framesPerSecond.toFixed(0)} frames a second`,
    `slowest ${frames.slowestFrameMilliseconds.toFixed(0)} ms`,
    `program ${frames.programMilliseconds.toFixed(1)} ms a frame`,
    `${calls} draws`,
    `${Math.round(triangles / 1000)} thousand triangles`,
  ].join(' · ');
}

/**
 * The places the water's colouring can be ended at (water.frag.glsl's WATER_STOPS_AFTER_...), in the
 * order the shader works.
 */
const WATER_STAGES = [
  { label: 'the depth', define: 'WATER_STOPS_AFTER_DEPTH' },
  { label: 'the ripples', define: 'WATER_STOPS_AFTER_RIPPLES' },
  { label: 'the mirror', define: 'WATER_STOPS_AFTER_MIRROR' },
  { label: 'the colour', define: 'WATER_STOPS_AFTER_COLOUR' },
  { label: 'the white horses', define: 'WATER_STOPS_AFTER_WHITE_HORSES' },
  { label: 'the foam', define: 'WATER_STOPS_AFTER_FOAM' },
] as const;

/** The keys that fly, for whoever has a keyboard. */
export const FLYING_KEYS =
  'flying: Space up · C down (or Ctrl, but Ctrl with W closes the tab) · Shift fast · wheel sets the pace';

/**
 * Where the eye is, to say where something was seen: and the ground under it, and how far along
 * the reef and in which direction from the atoll's centre that is, as the island's shape counts
 * them (0 degrees east, 90 south).
 */
export function describeEye(eye: { x: number; y: number; z: number }, island: IslandShape): string {
  const direction = Math.atan2(eye.z, eye.x);
  const offshore = lengthOfSides(eye.x, eye.z) - island.radius(direction);
  const ground = island.groundHeight(eye.x, eye.z);
  const degrees = ((direction / FULL_TURN) * 360 + 360) % 360;
  return [
    `eye at x ${eye.x.toFixed(0)}, z ${eye.z.toFixed(0)}`,
    `${eye.y.toFixed(1)} m above the sea`,
    ground < 0 ? `floor ${(-ground).toFixed(1)} m down` : `ground ${ground.toFixed(1)} m up`,
    offshore > 0
      ? `${island.alongReef(offshore, direction).toFixed(0)} m along the reef at ${degrees.toFixed(0)}°`
      : `at ${degrees.toFixed(0)}°`,
  ].join(' · ');
}

/** The everyday switches: for looking at the scene and at what the waves are doing. */
export function debugSwitches(
  water: Water,
  uniforms: SharedUniforms,
  testHooks: TestHooks,
  player: Pick<Player, 'setFlying' | 'isFlying'>,
  frameRate: FrameRateLabel,
  crestLine: CrestLine,
): DebugSwitch[] {
  // Only one of these can be on at a time: each button shows whether its own is.
  const waterDebug = (mode: number) => ({
    set(on: boolean) {
      uniforms.uDebugMode.value = on ? mode : 0;
    },
    isOn: () => uniforms.uDebugMode.value === mode,
  });
  return [
    { label: 'fly', key: 'f', set: player.setFlying, isOn: () => player.isFlying },
    { label: 'drain the sea', key: 'g', ...waterDebug(SEA_DRAINED) },
    { label: 'frame rate', set: frameRate.show, isOn: () => frameRate.isShown },
    {
      label: 'wireframe',
      set(on) {
        water.waveMaterial.wireframe = on;
      },
    },
    { label: 'freeze waves', set: testHooks.stopClock },
    { label: 'waves off', ...waterDebug(1) },
    { label: 'no falling lip', ...waterDebug(2) },
    { label: 'plain water colour', ...waterDebug(3) },
    { label: 'sea floor pictures', ...waterDebug(4) },
    { label: 'breaking crests', set: crestLine.show, isOn: () => crestLine.isShown },
    // Every wave on the reef breaks in the one shape, from soft to heavy (heavinessHeld in src/sea/waves.glsl).
    ...['soft', 'crumbling', 'plunging', 'barrelling', 'heavy'].map((shape, place) => ({
      label: `waves: ${shape}`,
      ...waterDebug(-1 - place),
    })),
  ];
}

/** Sets or clears a define on the sea's great sheets: the wave mesh, the far sea and the lagoon. */
function defineOnTheSea(water: Water, define: string, isDefined: boolean): void {
  const farSeas = water.farSea.material as ShaderMaterial;
  for (const material of [water.waveMaterial, water.lagoonMaterial, farSeas]) {
    // (three.js leaves out a define whose value is false)
    material.defines[define] = isDefined ? '' : false;
    material.needsUpdate = true;
  }
}

/** The wave mesh in one flat colour (water.frag.glsl's WATER_BARE), or as it is. */
function drawWaveMeshBare({ waveMaterial }: Water, isBare: boolean): void {
  waveMaterial.defines.WATER_BARE = isBare ? '' : false;
  waveMaterial.needsUpdate = true;
}

/** What the cost switches can leave out, or draw plainly, besides the water. */
export interface LandToLeaveOut {
  instanceCells: Pick<
    InstanceCells,
    | 'show'
    | 'isShown'
    | 'showNamed'
    | 'isNamedShown'
    | 'drawWhole'
    | 'isDrawnWhole'
    | 'cutNothingOut'
    | 'isNothingCutOut'
    | 'cutLeavesHard'
    | 'areLeavesCutHard'
  >;
  terrain: Terrain;
  /** The sky dome's material. */
  sky: ShaderMaterial;
  skyLamp: DirectionalLight;
  lights: Pick<Lights, 'redrawsShadowsFinely' | 'redrawShadowsFinely'>;
  drawSolidFirst: (isOn: boolean) => void;
  canvas: HTMLCanvasElement;
}

/** The heading over `frameCostSwitches`. */
export const FRAME_COST_HEADING =
  'what a frame costs: read the frame rate with one on, or record the frames with it';

/**
 * Switches for finding where a slow frame goes on the phone, which nothing but the phone can say
 * (docs/DEVICE_NOTES.md): each leaves something out or draws it more simply, and the frame rate
 * with it on says what that thing costs.
 */
export function frameCostSwitches(
  water: Water,
  uniforms: SharedUniforms,
  breaker: Breaker,
  foamPicture: FoamPicture | null,
  spray: Pick<
    Spray,
    'throwFromCrest' | 'isThrownFromCrest' | 'lookAtEverySpot' | 'looksAtEverySpot'
  >,
  quality: Pick<AutomaticQuality, 'drawMoreDots' | 'isDrawingMoreDots'>,
  land: LandToLeaveOut,
  underWaterPicture: Pick<
    UnderWaterPicture,
    | 'hasSofterCopies'
    | 'keepSofterCopies'
    | 'hasSmoothEdges'
    | 'smoothEdges'
    | 'isCoveredDrawnTwice'
    | 'drawCoveredTwice'
  >,
  seaInView: Pick<SeaInView, 'isAlwaysDrawn' | 'drawAlways'>,
  clouds: Pick<Clouds, 'standStill' | 'areStandingStill'>,
  ownMarks: {
    wake: Pick<Wake, 'isMade' | 'make'>;
    body: Pick<Body, 'throwsShadow' | 'throwShadow'>;
  },
): DebugSwitch[] {
  const leaveOut = (kind: InstanceKind): DebugSwitch => ({
    label: `hide ${kind}`,
    set(on) {
      land.instanceCells.show(kind, !on);
    },
    isOn: () => !land.instanceCells.isShown(kind),
  });
  /** One kind of plant left out, or a few that are much alike, with what is drawn for the nearest of them. */
  const leaveOutNamed = (label: string, ...names: string[]): DebugSwitch => ({
    label,
    set(on) {
      for (const name of names) land.instanceCells.showNamed(name, !on);
    },
    isOn: () => !land.instanceCells.isNamedShown(names[0]),
  });
  let isSolidFirst = false;
  return [
    {
      // Once the frame rate is at the screen's own 60, which hides what anything costs: half as many dots
      // again each way, so that every dot's work counts two and a quarter times over and the frame rate falls
      // to where the other switches can be told apart. Automatic quality stands still meanwhile.
      label: 'more dots',
      set: quality.drawMoreDots,
      isOn: () => quality.isDrawingMoreDots,
    },
    {
      // What the clouds cost, wherever the eye looks: a strip of the sky's picture is walked through the
      // air afresh every frame. With this on the clouds stand where they are.
      label: 'clouds stand still',
      set: clouds.standStill,
      isOn: () => clouds.areStandingStill,
    },
    {
      // What it costs that every dot of the ground, in the picture of what is under the sea, works out
      // by the law of refraction which point it shows: with this on only its corners are raised, and
      // the sand between them goes in proportion (a level floor then works like dough under a wader).
      label: 'ground by its corners',
      set(on) {
        uniforms.uGroundSeenDotByDot.value = on ? 0 : 1;
      },
      isOn: () => uniforms.uGroundSeenDotByDot.value === 0,
    },
    {
      // What the under-water picture's softer copies of itself cost, made every frame: with this on
      // none is made, and the ripples smear nothing.
      label: 'no softer copies',
      set(on) {
        underWaterPicture.keepSofterCopies(!on);
      },
      isOn: () => !underWaterPicture.hasSofterCopies,
    },
    {
      // What it costs that the edges of what is under the sea are smoothed: with this on, coral and
      // fish smaller than a dot of the under-water picture come and go as the eye walks.
      label: 'hard edges under the sea',
      set(on) {
        underWaterPicture.smoothEdges(!on);
      },
      isOn: () => !underWaterPicture.hasSmoothEdges,
    },
    {
      // What the wader's own wake costs: the sea's surface, the ground, the rocks and the coral each
      // look for its rings near him. With this on there is none to look for.
      label: 'no wake',
      set(on) {
        ownMarks.wake.make(!on);
      },
      isOn: () => !ownMarks.wake.isMade,
    },
    {
      // What the player's own shadow costs: the ground, the rocks and the coral each follow the sun's
      // light back past his body, near him.
      label: 'no shadow of his own',
      set(on) {
        ownMarks.body.throwShadow(!on);
      },
      isOn: () => !ownMarks.body.throwsShadow,
    },
    {
      // What it saves that the ground and the coral the sea's surface always covers are drawn into the
      // picture of what is under the sea and not onto the screen as well: with this on they are drawn
      // onto the screen too, under the surface that hides them, as they were.
      label: 'the deep drawn twice',
      set(on) {
        underWaterPicture.drawCoveredTwice(on);
      },
      isOn: () => underWaterPicture.isCoveredDrawnTwice,
    },
    {
      // What it saves that the sea is left out of a frame while the plants hide all of it: with this on
      // it is drawn there too, as it was.
      label: 'draw the hidden sea',
      set: seaInView.drawAlways,
      isOn: () => seaInView.isAlwaysDrawn,
    },
    {
      // Whether the phone's graphics card would sooner have all that is solid before any cut-out leaf
      // (solid-first.ts has why either might be the quicker). The picture is the same.
      label: 'solid things first',
      set(on) {
        land.drawSolidFirst(on);
        isSolidFirst = on;
      },
      isOn: () => isSolidFirst,
    },
    {
      // What it saves that the picture's contrast is the shaders' to give (on-the-screen.glsl): with this on the
      // browser lays a filter over the canvas again, though one that changes nothing, and puts the whole screen
      // together by it in every frame. (No count of the page's own shows that: only the frame rate and the heat.)
      label: "the browser's filter over it all",
      set(on) {
        land.canvas.style.filter = on ? 'contrast(1) saturate(1)' : '';
      },
      isOn: () => land.canvas.style.filter !== '',
    },
    // (each kind of thing left out of the picture and of the shadows)
    leaveOut('plants'),
    leaveOut('rocks'),
    leaveOut('coral'),
    // (what the sittings of 8 December 2026 added to the land, each by itself: the phone read 35
    // to 45 frames a second after them where it had read 45 to 55, and a frame's counts of
    // triangles and draws were all but level)
    leaveOutNamed("hide the hedge's young", 'youngBeachShrub'),
    leaveOutNamed('hide the fallen leaves', 'fallenLeaf'),
    leaveOutNamed(
      'hide the driftwood',
      'driftwood',
      'driftwoodLog',
      'driftwoodStickBroken',
      'driftwoodStickCrooked',
      'driftwoodStickForked',
    ),
    leaveOutNamed('hide the hedge', 'beachShrub'),
    {
      // What it costs that every square of plants, rocks and coral is drawn by a shader that may
      // leave a dot out (dissolving.ts): with this on the stipple is out of those shaders, and
      // squares come and go at once, as they did until 7 December 2026. A graphics card that
      // sorts out what is hidden before it colours anything cannot do so for such a shader.
      label: 'no stipple',
      set(on) {
        land.instanceCells.drawWhole(on);
      },
      isOn: () => land.instanceCells.isDrawnWhole,
    },
    {
      // The stipple was not it (the phone read 35 with and without, 8 December 2026), but a
      // leaf's card is cut out by its picture all the same, which is a dot left out as the
      // stipple's is: with this on no card is cut out and there is no stipple either, so that no
      // shader of a plant's, a rock's or a coral's leaves a dot out. Every plant is then a heap of
      // whole cards. If the frame rate rises, it is the cutting out the phone's graphics card
      // pays for, and leaves want to be shapes of their own outline.
      label: 'nothing cut out',
      set(on) {
        land.instanceCells.cutNothingOut(on);
      },
      isOn: () => land.instanceCells.isNothingCutOut,
    },
    {
      // A leaf's edge covers a part of each dot it crosses (smooth-edges.ts), and the graphics card
      // mixes there what is before with what is behind. This cuts it all or nothing, as it was
      // until 22 December 2026, to read what the mixing costs the phone.
      label: 'hard leaf edges',
      set(on) {
        land.instanceCells.cutLeavesHard(on);
      },
      isOn: () => land.instanceCells.areLeavesCutHard,
    },
    {
      label: 'hide ground',
      set(on) {
        land.terrain.tiles.visible = !on;
      },
    },
    {
      // What the ground's colouring costs: the ground in the plain colour of its corners, with none of
      // terrain-colour.glsl worked out (TERRAIN_BARE). What is left is its triangles.
      label: 'plain ground',
      set(on) {
        for (const material of [land.terrain.material, land.terrain.materialOnDryLand]) {
          material.defines = { ...material.defines, TERRAIN_BARE: on ? '' : false };
          material.needsUpdate = true;
        }
      },
    },
    {
      // What the sky costs: the dome in one flat colour (sky.frag.glsl's SKY_BARE).
      label: 'plain sky',
      set(on) {
        land.sky.defines.SKY_BARE = on ? '' : false;
        land.sky.needsUpdate = true;
      },
    },
    {
      // What the sun's shadows cost: none are cast (the same as automatic quality's second step down).
      label: 'no shadows',
      set(on) {
        land.skyLamp.castShadow = !on;
      },
      isOn: () => !land.skyLamp.castShadow,
    },
    {
      // What it saves that the shadows are redrawn for every third of a degree the sun turns: with this
      // on they are redrawn for every twelfth, four to seven times a second, as they were. (And to
      // see whether the shadows now move in steps that show.)
      label: 'shadows redrawn finely',
      set(on) {
        land.lights.redrawShadowsFinely(on);
      },
      isOn: () => land.lights.redrawsShadowsFinely,
    },
    {
      label: 'hide wave mesh',
      set(on) {
        water.waveMesh.visible = !on;
      },
    },
    {
      label: 'hide far sea',
      set(on) {
        water.farSea.visible = !on;
        water.lagoon.visible = !on;
      },
    },
    // (without it the sea draws the whole wave itself, with no lip and no white mass)
    { label: 'breaker mesh', key: 'b', set: breaker.show, isOn: () => breaker.isShown },
    // (what the picture of the foam costs: standing still, it is not drawn again)
    ...(foamPicture === null
      ? []
      : [
          {
            label: 'foam stands still',
            set: foamPicture.standStill,
            isOn: () => foamPicture.isStandingStill,
          },
        ]),
    // (the spray along the breaking crest: read the frame rate beside a breaking wave with and without)
    { label: 'crest spray', set: spray.throwFromCrest, isOn: () => spray.isThrownFromCrest },
    // (far from the breaking swell fewer spots are looked at for spray, each standing for more:
    // this looks at them all, as it was, to compare the spray and the program's time)
    {
      label: 'spray looked for at every spot',
      set: spray.lookAtEverySpot,
      isOn: () => spray.looksAtEverySpot,
    },
    // (what the wave mesh's points cost: no tile of it at its finest)
    { label: 'coarse wave mesh', set: water.drawWaveMeshCoarsely },
    {
      // What the wave mesh's colouring costs, all of it: the mesh drawn in one flat colour (water.frag.glsl's
      // WATER_BARE). What is left is its points and the filling of its triangles.
      label: 'bare wave mesh',
      set(on) {
        drawWaveMeshBare(water, on);
      },
    },
    {
      // The sea and the lagoon working the island's formula out for every dot, as they did until 19 November
      // 2026, where they now read the ground's height from a picture made from it (water.frag.glsl's
      // WATER_FLOOR_FROM_PICTURE; sea/floor-height-picture.ts): to compare the look and the frame rate. (The
      // breaker's mesh and the lagoon's shore band keep to the picture.)
      label: 'floor from the formula',
      set(on) {
        if (uniforms.uFloorHeight.value !== null)
          defineOnTheSea(water, 'WATER_FLOOR_FROM_PICTURE', !on);
      },
      isOn: () => water.waveMaterial.defines.WATER_FLOOR_FROM_PICTURE !== '',
    },
    {
      // The same for the shore: its formula worked out for every dot, where the sea and the lagoon now read it
      // from a picture of the shore round the atoll (WATER_SHORE_FROM_PICTURE; sea/shore-round-picture.ts).
      label: 'shore from the formula',
      set(on) {
        defineOnTheSea(water, 'WATER_SHORE_FROM_PICTURE', !on);
      },
      isOn: () => water.waveMaterial.defines.WATER_SHORE_FROM_PICTURE !== '',
    },
  ];
}

/** How many shaders the graphics card has been given since the page began (three.js numbers them). */
export function shadersBuiltSoFar(renderer: WebGLRenderer): number {
  let newest = -1;
  for (const { id } of renderer.info.programs ?? []) newest = Math.max(newest, id);
  return newest + 1;
}

/**
 * A condition for the frames to be recorded under: the things `find` gives take no shadow. They
 * are still drawn and still cast; their shaders are as they were, and skip the reading
 * (core/shadow-reading.ts, the fourth change).
 */
function takingNoShadow(name: string, find: () => readonly Object3D[]): RecordedUnder {
  let taking: Object3D[] = [];
  return {
    name,
    set(on) {
      if (on) taking = find().filter((thing) => thing.receiveShadow);
      for (const thing of taking) thing.receiveShadow = !on;
    },
  };
}

// (the shadows' picture at half its dots each way, for the measuring)
const FEWER_DOTS = 1024;

/**
 * Where the cost of shadows lies: conditions for the frames to be recorded under in turn, from
 * one spot (core/frame-recording.ts). On Ryan's phone shadows cost a chest-deep view of the
 * island 4 to 5 ms a frame, of which the number of readings is 1 to 1.7 (6 December 2026:
 * docs/ROADMAP.md, "The next performance pass"); these say where the rest goes. With nothing
 * taking a shadow no dot reads, but every shader is as it was: what is then still dearer than
 * `no shadows` is the work that is not the reading (every corner's place in the lamp's picture,
 * and one picture more for each shader). The first and the last are the island as it is: if they
 * differ, something else changed meanwhile.
 */
export function shadowCostsInTurn(
  renderer: WebGLRenderer,
  land: {
    scene: Scene;
    terrain: Pick<Terrain, 'tiles'>;
    instanceCells: Pick<InstanceCells, 'meshesOf'>;
    skyLamp: DirectionalLight;
  },
): RecordedUnder[] {
  const asItIs = (): void => undefined;
  const everything = (): Object3D[] => {
    const found: Object3D[] = [];
    land.scene.traverse((object) => found.push(object));
    return found;
  };
  return [
    { name: 'as it is', set: asItIs },
    takingNoShadow('nothing takes a shadow', everything),
    takingNoShadow('the ground takes none', () => land.terrain.tiles.children),
    takingNoShadow('the plants take none', () => land.instanceCells.meshesOf('plants')),
    {
      // (the same box of the world in a quarter of the dots: its shadows are blunter, and their
      // edges lifted half as far as they should be, which the measuring does not mind)
      name: `picture of ${FEWER_DOTS} dots`,
      set(on) {
        const { shadow } = land.skyLamp;
        shadow.mapSize.setScalar(on ? FEWER_DOTS : lightsConfig.shadows.mapSize);
        // (three.js makes the picture again, at the size asked, when it next draws the shadows;
        // its types say a lamp always has one)
        const made = shadow as unknown as { map: WebGLRenderTarget | null };
        made.map?.dispose();
        made.map = null;
        renderer.shadowMap.needsUpdate = true;
      },
    },
    {
      name: 'no shadows',
      set(on) {
        land.skyLamp.castShadow = !on;
      },
    },
    { name: 'as it is, again', set: asItIs },
  ];
}

/**
 * What each step of the sea's colouring costs: the frames as they are, and with the colouring
 * ended after each stage in turn (`waterStageSwitches`), from one spot. To be recorded with
 * `more dots`: the screen shows no more than its own 60 frames a second, and hides what is
 * quicker. (Not after the white horses: in most winds there are none.)
 */
export function waterStagesInTurn(water: Water): RecordedUnder[] {
  const asItIs = (): void => undefined;
  return [
    { name: 'as it is', set: asItIs },
    {
      name: 'bare wave mesh',
      set: (on) => {
        drawWaveMeshBare(water, on);
      },
    },
    ...waterStageSwitches(water)
      .filter(({ label }) => label !== 'the white horses')
      .map((stage) => ({
        name: `after ${stage.label}`,
        set(on: boolean) {
          stage.set(on);
        },
      })),
    { name: 'as it is, again', set: asItIs },
  ];
}

/**
 * What each part of what the sea draws costs: the frames as they are, and with one part left out
 * in turn, from one spot, with `more dots`.
 */
export function waterPartsInTurn(
  water: Water,
  breaker: Pick<Breaker, 'show' | 'showCloud'>,
  foamPicture: Pick<FoamPicture, 'standStill'> | null,
  clouds: Pick<Clouds, 'standStill'>,
): RecordedUnder[] {
  const asItIs = (): void => undefined;
  const without = (name: string, define: string): RecordedUnder => ({
    name,
    set: (on) => {
      defineOnTheSea(water, define, on);
    },
  });
  return [
    { name: 'as it is', set: asItIs },
    without('no floor seen', 'WATER_WITHOUT_FLOOR'),
    without('no foam on the sea', 'WATER_WITHOUT_FOAM'),
    {
      name: 'foam stands still',
      set: (on) => foamPicture?.standStill(on),
    },
    {
      name: "no breaker's mesh",
      set: (on) => {
        breaker.show(!on);
      },
    },
    {
      name: 'no cloud over surf',
      set: (on) => {
        breaker.showCloud(!on);
      },
    },
    { name: 'clouds stand still', set: clouds.standStill },
    { name: 'as it is, again', set: asItIs },
  ];
}

/** The heading over `seenThroughWaterSliders` and `steadyEyeSwitch`, and the switch that unfolds them. */
export const SEEN_THROUGH_WATER_HEADING =
  'what is seen through the water: levels only an eye can find (the middle of each is as designed)';
export const SEEN_THROUGH_WATER_SHOWN_BY = 'levels';

/**
 * Levels for how what is under the water looks and moves, which nothing but a person's eyes can
 * set (docs/ROADMAP.md, "Wading made him queasy"): moving through water in a full screen turned
 * Ryan's stomach, and what eases one person is not what eases another. He has set them (the
 * evening of 26 November 2026: core/shared-uniforms.ts has where), and they are folded away
 * behind the panel's `levels` switch, where they do not crowd it; the tools that measure what
 * moves under the water still set them (tools/look/wade.ts).
 */
export function seenThroughWaterSliders(uniforms: SharedUniforms): DebugSlider[] {
  const level = (
    label: string,
    held: { value: number },
    highest: number,
    step = 0.05,
  ): DebugSlider => ({
    label,
    lowest: 0,
    highest,
    step,
    get: () => held.value,
    set(value) {
      held.value = value;
    },
  });
  return [
    // (How strongly the sea bends light, as a share of what water does: at 1 what is under it is
    // drawn where it seems to be through water, at nought where it is, which is the look before
    // 20 November 2026 with the faults that had. Every level between is a liquid that bends light
    // less than water, and all that is under it keeps its places by that one law.)
    level('raising', uniforms.uRaisingShare, 1),
    level('ripples bend', uniforms.uBendingShare, 2),
    // (the far floor smeared by the fine ripples: at nought it is drawn sharp to the horizon)
    level('smeared by ripples', uniforms.uSmearingShare, 3),
    // (at 1 everything under shallow water shivers with the fine ripples, as before 26 November)
    level('fine ripples bend', uniforms.uFineRipplesBend, 1),
    level('light net', uniforms.uLightNetShare, 2),
    // (the player's own marks: how strong his wake is and how dark his shadow, 1 as designed)
    level('wake', uniforms.uWakeShare, 3),
    level('own shadow', uniforms.uOwnShadowShare, 1.6),
  ];
}

/**
 * A switch kept for comparing: the eye does not bob with each step, nor rise and fall while
 * afloat, nor ride the waves.
 */
export function steadyEyeSwitch(player: Pick<Player, 'isEyeSteady' | 'setEyeSteady'>): DebugSwitch {
  return { label: 'steady eye', set: player.setEyeSteady, isOn: () => player.isEyeSteady };
}

/** The heading over `waterStageSwitches`. */
export const WATER_STAGES_HEADING = "end the water's colouring after";

/**
 * Switches that end the colouring of the sea and the lagoon part-way and draw what has been worked
 * out so far, in the order the shader works: read with the frame rate, they say which part of the
 * colouring costs the frames. Only one can be on at a time.
 */
export function waterStageSwitches(water: Water): DebugSwitch[] {
  return WATER_STAGES.map((stage) => ({
    label: stage.label,
    set(on: boolean) {
      for (const other of WATER_STAGES) defineOnTheSea(water, other.define, on && other === stage);
    },
    isOn: () => water.waveMaterial.defines[stage.define] === '',
  }));
}

interface PlaceToFlyTo {
  label: string;
  /** The direction from the atoll's centre (radians: 0 east, a quarter turn south). */
  direction: number;
  /** How far out from the centre the eye is, and how high. */
  fromCentre: number;
  height: number;
  /** Whether it faces out to sea, or back at the atoll. */
  facesOut: boolean;
  /** How far down it looks (radians, negative down). */
  pitch: number;
}

function lookingOut(
  label: string,
  direction: number,
  fromCentre: number,
  height: number,
  pitch: number,
): PlaceToFlyTo {
  return { label, direction, fromCentre, height, facesOut: true, pitch };
}

function lookingBack(
  label: string,
  direction: number,
  fromCentre: number,
  height: number,
  pitch: number,
): PlaceToFlyTo {
  return { label, direction, fromCentre, height, facesOut: false, pitch };
}

/** Places to fly the eye to, for looking at the reef: direction, distance from the centre, height, pitch. */
const PLACES_TO_FLY_TO: PlaceToFlyTo[] = [
  lookingOut('home beach', 1.5708, 172, 6, -0.1),
  lookingOut('home basin', 1.62, 195, 25, -0.6),
  lookingOut('east basin', 0.31, 170, 30, -0.6),
  lookingOut('west basin', 3.47, 143, 30, -0.6),
  lookingOut('ridge', 1.5708, 286, 10, -0.3),
  lookingBack('reef front', 1.5708, 410, 12, -0.2),
  lookingOut('wide notch', 2.05, 235, 40, -0.75),
  lookingOut('east notch', 0.95, 245, 35, -0.75),
  lookingOut('small notch', 2.6, 240, 30, -0.75),
  lookingOut('east flank', 0.2, 235, 40, -0.7),
  lookingOut('pass', 3.55, 160, 45, -0.55),
  lookingBack('lee wall', 4.7124, 330, 20, -0.3),
  lookingOut('lagoon hole', 5.55, 20, 30, -0.75),
  lookingBack('above', 1.5708, 10, 395, -1.5),
];

/** The debug panel's buttons that fly the eye to a place. */
export function placesToFlyTo(player: Pick<Player, 'flyTo'>): DebugAction[] {
  return PLACES_TO_FLY_TO.map(({ label, direction, fromCentre, height, facesOut, pitch }) => ({
    label,
    run() {
      const outX = Math.cos(direction);
      const outZ = Math.sin(direction);
      // The eye looks along (-sin yaw, -cos yaw).
      const yaw = facesOut ? Math.atan2(-outX, -outZ) : Math.atan2(outX, outZ);
      player.flyTo(outX * fromCentre, height, outZ * fromCentre, yaw, pitch);
    },
  }));
}
