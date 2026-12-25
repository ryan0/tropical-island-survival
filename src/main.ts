import { Color, Vector3 } from 'three';
import { createAudio } from './audio/audio';
import { createAutomaticQuality } from './core/automatic-quality';
import {
  debugSwitches,
  describeBuild,
  describeEye,
  describeSpeed,
  FLYING_KEYS,
  FRAME_COST_HEADING,
  frameCostSwitches,
  shadersBuiltSoFar,
  shadowCostsInTurn,
  waterPartsInTurn,
  waterStagesInTurn,
  placesToFlyTo,
  SEEN_THROUGH_WATER_HEADING,
  SEEN_THROUGH_WATER_SHOWN_BY,
  seenThroughWaterSliders,
  steadyEyeSwitch,
  WATER_STAGES_HEADING,
  waterStageSwitches,
} from './core/debug-tools';
import { createFrameMeter } from './core/frame-meter';
import {
  createFrameRecording,
  recordingLeftUnfinished,
  type FrameRecorded,
} from './core/frame-recording';
import { keepWarnings } from './core/kept-warnings';
import { letPicturesGoOnceSent } from './core/let-go-once-sent';
import { reopenWhenContextIsLost } from './core/lost-context';
import { createRandomStreams } from './core/random';
import { drawSolidFirst } from './core/solid-first';
import { createShaderStarter } from './core/start-shaders';
import { createSharedUniforms, DEBUG_COLOURS, SEA_DRAINED } from './core/shared-uniforms';
import { describeShadows } from './core/shadows-report';
import { readPicture } from './core/read-picture';
import { pixelsPerMetreAtAMetre } from './core/maths';
import { createStage } from './core/stage';
import { createTestHooks } from './core/test-hooks';
import { createView } from './core/view';
import { whoHoldsTheFrameInTurn } from './core/who-holds-the-frame';
import { createLife, type LifeFrame } from './life/life';
import { createBody } from './player/body';
import { createFootprints } from './player/footprints';
import { createPlayer, type PlayerFrame } from './player/player';
import { seaConfig } from './sea/sea-config';
import { createSpray, type SprayFrame } from './sea/spray';
import { createSurfHeard } from './sea/surf-heard';
import { createUnderWater, type UnderWaterFrame } from './sea/under-water';
import { createWake } from './sea/wake';
import {
  canPictureBeSoftened,
  createUnderWaterPicture,
  type UnderWaterPictureFrame,
} from './sea/under-water-picture';
import { createBehindLand } from './sea/behind-land';
import { createWater, type WaterFrame } from './sea/water';
import { waterConfig } from './sea/water-config';
import { createWaterMaterials, type SeaAsSeen } from './sea/water-materials';
import { createCrestLine } from './sea/crest-line';
import { createBreaker } from './sea/breaker';
import { createBillowsPicture } from './sea/billows-picture';
import { createRipplesPicture } from './sea/ripples-picture';
import { frontPoint } from './sea/breaker-shapes';
import { createBreakerShapesPicture } from './sea/breaker-shapes-picture';
import { createCrestStatePicture } from './sea/crest-state-picture';
import { createCrestPicture, type BreakLines } from './sea/crest-picture';
import { createFoamPicture } from './sea/foam-picture';
import { createFloorHeightPicture } from './sea/floor-height-picture';
import { createSeaDefines, waveShaderSource } from './sea/sea-defines';
import { createSeaFloorPictures } from './sea/sea-floor-pictures';
import { createShoreRoundPicture } from './sea/shore-round-picture';
import { createSeaDrawnWhen } from './sea/sea-drawn-when';
import { createSeaInView } from './sea/sea-in-view';
import { createSwashPicture, swashDefines } from './sea/swash-picture';
import { withSurfObstacles } from './sea/surf-obstacles';
import { createSurfPuffsPicture, surfPuffsFile } from './sea/surf-puffs';
import { createWaveModel } from './sea/wave-model';
import { createCausticsTexture } from './shaders/caustics-texture';
import { canDrawHalfFloats } from './shaders/half-float-pictures';
import { createDetailTexture } from './shaders/detail-texture';
import { createCloudNoise } from './sky/cloud-noise';
import { createClouds, type CloudsFrame } from './sky/clouds';
import { cloudsConfig } from './sky/clouds-config';
import { createDayCycle } from './sky/day-cycle';
import { createLights, type LightsFrame } from './sky/lights';
import { createSkyDome } from './sky/sky-dome';
import { createSkyLight } from './sky/sky-light';
import { createSunGlare, type SunGlareFrame } from './sky/sun-glare';
import { createWeather, windDirection } from './sky/weather';
import { windSpeedAt } from './sky/wind-speed';
import { createWeatherMap } from './sky/weather-map';
import { showBuildLabel } from './ui/build-label';
import { watchCornerButton } from './ui/corner-button';
import { createDebugPanel } from './ui/debug-panel';
import { createFrameRateLabel } from './ui/frame-rate-label';
import { createSceneMenu } from './ui/scene-menu';
import { watchSoundButton } from './ui/sound-button';
import { createBeachFinds } from './world/beach/beach-finds';
import { createCamp } from './world/camp/camp';
import { createFire } from './world/camp/fire';
import { createGentleFloorPicture } from './sea/gentle-floor-picture';
import { createSeaReach } from './sea/sea-reach';
import { createChop } from './sea/chop';
import { createSeaState } from './sea/sea-state';
import { createInstanceCells } from './world/instance-cells';
import { createNearInstances } from './world/near-instances';
import { createViewToSpare } from './world/view-to-spare';
import { createStandingRoom } from './world/standing-room';
import { createKeptGroundHeight } from './world/kept-ground-height';
import { createIslandShape } from './world/island-shape';
import { createIsletZones } from './world/islet-zones';
import { createLandmarks } from './world/landmarks';
import { createGrass } from './world/plants/grass';
import { createPalms } from './world/plants/palms';
import { readPlantPhotographs } from './world/plants/photographs';
import { readPlantScans } from './world/plants/scans';
import { createPlants } from './world/plants/plants';
import { createReef } from './world/reef/reef';
import { createCoralRockPicture } from './world/rocks/coral-rock-picture';
import { createRocks } from './world/rocks/rocks';
import { createGroundTiles } from './world/ground-tiles/ground-tiles';
import { createSeaBedPicture } from './world/sea-bed/sea-bed-picture';
import { createTerrain } from './world/terrain';
import { createDrawnGround } from './world/touch-shades/cut-from-ground';
import { createTouchShades } from './world/touch-shades/touch-shades';
import { createTreeCoverMap } from './world/tree-cover-map';
import { worldConfig } from './world/world-config';

// Builds every system, wires them together and runs the frame loop.
//
// three.js numbers its objects as they are made and draws by those numbers where nothing else
// decides, so moving a line here can change which of two things is drawn first. It cannot move
// anything: each kind of thing that is placed draws from a random stream of its own, by name.

function pageElement(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (element === null) throw new Error(`the page has no #${id}`);
  return element;
}

// (first of all: three.js warns as the shaders are compiled, and a phone has no console)
const keptWarnings = keepWarnings();
const build = { version: import.meta.env.BUILD_VERSION, commit: import.meta.env.BUILD_COMMIT };
const testHooks = createTestHooks();
/** On screens with so many dots to a page's pixel, or more, leaves start with hard edges (plants/smooth-edges.ts). */
const HARD_LEAF_EDGES_FROM = 2;

const { renderer, canvas, scene, camera, fog, intoSeaPicture } = createStage(
  pageElement('err'),
  pageElement('hint'),
);
const randomStream = createRandomStreams(worldConfig.seed);
// (the only wait before the island is built: the browser reads these pictures, and the shapes
// that are scans of real things, in its own time)
const [plantPhotographs, plantScans, surfPuffs] = await Promise.all([
  readPlantPhotographs(),
  readPlantScans(),
  readPicture(surfPuffsFile),
]);
const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
const { hasCamp } = worldConfig;

// ---- the sky's pictures, and the uniforms every shader shares ----
const detailTexture = createDetailTexture();
const causticsTexture = createCausticsTexture(detailTexture.image.data);
const weather = createWeather();
const cloudPictureWidth = testHooks.cloudPictureWidth ?? cloudsConfig.pictureWidth;
const clouds = createClouds({
  renderer,
  weather,
  noise: createCloudNoise(),
  weatherMap: createWeatherMap(),
  pictureWidth: cloudPictureWidth,
});
const viewToSpare = createViewToSpare();
const standingRoom = createStandingRoom();
const dayCycle = createDayCycle();
const skyLight = createSkyLight();
const uniforms = createSharedUniforms(
  detailTexture,
  causticsTexture,
  skyLight.uniforms,
  clouds.uniforms,
);
const instanceCells = createInstanceCells(scene, uniforms.uDotsOfView);
const nearInstances = createNearInstances(scene, instanceCells);
const cloudShadeSpan = cloudsConfig.shadeMapSpan * 1000;

// ---- the land, the lights and the sky ----
const island = createIslandShape();
const landmarks = createLandmarks(island.groundHeight, island.radius);
const seaReach = createSeaReach(island);
const terrain = createTerrain({
  scene,
  renderer,
  random: randomStream('terrain'),
  randomOfRipples: randomStream('sand ripples'),
  groundTiles: createGroundTiles(randomStream, maxAnisotropy),
  seaBed: createSeaBedPicture(randomStream('sea bed'), maxAnisotropy),
  groundHeight: island.groundHeight,
  landmarks,
  seaReach,
  uniforms,
  windDirection: windDirection(),
  cloudShadeSpan,
});
const lights = createLights({ scene, renderer, camera });
const skyDome = createSkyDome({
  scene,
  uniforms,
  randomStream,
  cloudPictureWidth,
  cloudPictureHeight: clouds.pictureHeight,
});
const sunGlare = createSunGlare(pageElement('glare'), camera);

// ---- the sea ----
const breakLines: BreakLines = {
  reef: (direction) => island.reefFromCentre(seaConfig.reefBreak, direction),
  shore: (direction) => island.reefFromCentre(seaConfig.shoreBreak, direction),
};
const seaFloor = createSeaFloorPictures(island.groundHeight, breakLines.reef);
uniforms.uSeaFloor.value = seaFloor.floor;
uniforms.uBreakTimes.value = seaFloor.breaks;
const floorHeight = createFloorHeightPicture(renderer);
uniforms.uFloorHeight.value = floorHeight?.texture ?? null;
uniforms.uGentleFloor.value = createGentleFloorPicture(renderer, uniforms.uFloorHeight.value);
uniforms.uShoreRound.value = createShoreRoundPicture();
const crests = createCrestPicture(seaFloor, breakLines);
uniforms.uCrests.value = crests.texture;
uniforms.uBreakerShapes.value = createBreakerShapesPicture();
uniforms.uBillows.value = createBillowsPicture(randomStream('billows'));
uniforms.uRipples.value = createRipplesPicture(randomStream('ripples'), maxAnisotropy);
uniforms.uSurfPuffs.value = createSurfPuffsPicture(surfPuffs);
const chop = createChop(windDirection(), island.inlet, {
  long: uniforms.uChopLong.value,
  short: uniforms.uChopShort.value,
});
const seaState = createSeaState(uniforms.uSwellStrengths.value, chop);
const waves = createWaveModel(island, seaFloor, uniforms.uSwellStrengths.value, chop);
const seaDefines = createSeaDefines({
  cloudShadeSpan,
  windDirection: windDirection(),
  chopDefines: chop.defines,
  openSeaSpeed: seaFloor.openSeaSpeed,
});
const waterMaterials = createWaterMaterials({
  uniforms,
  defines: seaDefines.water,
  isPictureSoftened: canPictureBeSoftened(renderer),
  isFoamKept: canDrawHalfFloats(renderer),
});
const foamPicture = createFoamPicture({
  renderer,
  uniforms,
  islandRadius: island.radius,
  waveDefines: seaDefines.waves,
});
const crestState = createCrestStatePicture({
  renderer,
  uniforms,
  breakerDefines: seaDefines.breaker,
});
const drawSwash = createSwashPicture({
  renderer,
  uniforms,
  waveDefines: seaDefines.waves,
});
const water = createWater({
  scene,
  camera,
  island,
  sandbank: island.sandbank,
  createMaterial: waterMaterials.create,
});
const crestLine = createCrestLine({ scene, uniforms, waveDefines: seaDefines.waves });
const breaker = createBreaker({
  scene,
  createMaterial: waterMaterials.create,
  uniforms,
  breakerDefines: seaDefines.breaker,
  breakLines,
  crestFollowed: { reef: seaFloor.crestFollowed, shore: crests.shoreCrestFollowed },
  uBreakerShown: uniforms.uBreakerShown,
});

// ---- what stands and grows on the island, and what lives there ----
uniforms.uCoralRock.value = createCoralRockPicture(plantPhotographs.coralRock, maxAnisotropy);
const rocks = createRocks({
  random: randomStream('rocks'),
  island,
  landmarks,
  hasCamp,
  uniforms,
  instanceCells,
  seaReach,
});
const isletZones = createIsletZones(
  island.groundHeight,
  island.radius,
  island.seaExposure,
  windDirection(),
);
const palms = createPalms({
  random: randomStream('palms'),
  youngRandom: randomStream('young palms'),
  awayRandom: randomStream('palms away from home'),
  addedFrondsRandom: randomStream('fronds added to the palms'),
  standingRoom,
  groundHeight: island.groundHeight,
  landmarks,
  isletZones,
  sandbank: island.sandbank,
  isInRock: rocks.isInRock,
  seaReach,
  uniforms,
  instanceCells,
  maxAnisotropy,
  photographs: plantPhotographs,
});
const plants = createPlants({
  randomFor: (kind) => randomStream(`plants: ${kind}`),
  standingRoom,
  groundHeight: island.groundHeight,
  landmarks,
  isletZones,
  isInRock: rocks.isInRock,
  seaReach,
  photographs: plantPhotographs,
  scans: plantScans,
  renderer,
  uniforms,
  nearInstances,
  palmBarkPicture: palms.barkPicture,
  palmCrowns: palms.crowns,
  instanceCells,
  maxAnisotropy,
  scene,
});
// (after the palms and the plants: no tuft grows inside one)
const tussocks = createGrass({
  random: randomStream('grass'),
  groundHeight: island.groundHeight,
  landmarks,
  sandbank: island.sandbank,
  isInRock: rocks.isInRock,
  isUnderGrove: (x, z) => isletZones.grove(x, z) > 0.5,
  uniforms,
  instanceCells,
  nearInstances,
  standingRoom,
  seaReach,
  bladesSheet: plantPhotographs.grassBlades,
});
uniforms.uTreeCover.value = createTreeCoverMap(
  [...palms.crowns, ...plants.crowns],
  rocks.shades,
  tussocks,
);
const beachFinds = createBeachFinds({
  instanceCells,
  randomStream,
  groundHeight: island.groundHeight,
  groundAsDrawn: terrain.shape,
  isInRock: rocks.isInRock,
  home: landmarks.home,
});
const drawnGround = createDrawnGround(terrain.shape);
createTouchShades({
  scene,
  things: [...plants.touching, ...beachFinds.touching],
  palmFeet: palms.crowns.flatMap(({ foot }) => foot ?? []),
  cutFromGround: drawnGround.cut,
  seaReach,
  uniforms,
});
// Every shader is asked for before the first picture, so that none is waited for as it is first met in play:
// and those of what there is so far already here, for the graphics driver builds them while the program goes on.
const shaders = createShaderStarter(renderer, scene, camera);
const underWaterPicture = createUnderWaterPicture({
  renderer,
  scene,
  camera,
  uniforms,
  intoSeaPicture,
  waterMaterials,
  seaReach,
  ground: terrain,
});
// (sorted first, for what stands clear of the sea has shaders of its own; and again when all is there)
const sortScene = () => {
  underWaterPicture.sortScene(
    new Map([...nearInstances.placesOfEach, ...instanceCells.placesOfEach]),
  );
};
sortScene();
shaders.startThoseOfNewThings();
waterMaterials.buildForAll(shaders.startThoseOf);

const reef = createReef({
  randomStream,
  island,
  groundHeight: island.groundHeight,
  groundAsDrawn: terrain.shape,
  reefRock: terrain.reefRock,
  landmarks,
  isInRock: rocks.isInRock,
  uniforms,
  instanceCells,
  seaReach,
});
uniforms.uReefMap.value = reef.map;
// The camp and its fire are a starting point for what the player will build; for now there is neither.
const fire = hasCamp
  ? createFire({ scene, uniforms, groundHeight: island.groundHeight, place: landmarks.fire })
  : null;
if (hasCamp) {
  createCamp({
    scene,
    random: randomStream('camp'),
    groundHeight: island.groundHeight,
    landmarks,
  });
}
const life = createLife({
  scene,
  randomStream,
  // (The animals ask for hundreds of heights a frame: kept-ground-height.ts.)
  groundHeight: createKeptGroundHeight(island.groundHeight),
  drawnGround,
  standingRoom,
  palmHearts: palms.hearts,
  uniforms,
  islandRadius: island.radius,
  home: landmarks.home,
  hut: landmarks.hut,
  pier: landmarks.pier,
  coralHeads: reef.heads,
  coralThickets: reef.thickets,
  maxAnisotropy,
});

// ---- the player, and the sea round the player ----
const player = createPlayer({
  camera,
  canvas,
  elements: {
    title: pageElement('title'),
    hint: pageElement('hint'),
    joystickPad: pageElement('joy'),
    joystickKnob: pageElement('knob'),
    caption: pageElement('cap'),
    flyButtonsParent: document.body,
  },
  island,
  sandbank: island.sandbank,
  landmarks,
  hasCamp,
  waves,
});
const footprints = createFootprints({
  scene,
  random: randomStream('footprints'),
  groundHeight: island.groundHeight,
  cutFromGround: drawnGround.cut,
  waves,
  groundNoise: terrain.noise,
  swashDefines: swashDefines(renderer),
  uniforms,
  player,
});
const wake = createWake({ uniforms, player });
const body = createBody({ uniforms, player, camera });
const underWater = createUnderWater({
  scene,
  camera,
  waves,
  fog,
  uniforms,
  wash: pageElement('wash'),
});
const seaInView = createSeaInView({ renderer, scene, camera, uniforms });
const audio = createAudio();
// The biggest things standing in the surf have foam round them, which the water's shader draws.
const rocksInSurf = [...rocks.inSurf].sort((a, b) => b.radius - a.radius);
if (floorHeight !== null) {
  uniforms.uFloorHeight.value = withSurfObstacles(renderer, floorHeight, rocksInSurf).texture;
}
const spray = createSpray({
  scene,
  camera,
  random: randomStream('spray'),
  randomOnCrest: randomStream('spray on the crest'),
  randomUnderWater: randomStream('bubble plumes'),
  uniforms,
  waves,
  crestOutsideLine: crests.crestOutsideLine,
  island,
  reefBreakLine: breakLines.reef,
  obstacles: rocksInSurf,
});
const surfHeard = createSurfHeard({
  camera,
  random: randomStream('surf heard'),
  waves,
  island,
  hear: audio.hearSurf,
});

// ---- the page's controls ----
const view = createView(renderer, camera);
// (a phone starts with its leaves cut hard, and the debug panel's switch smooths them: what the smooth edges
// cost its graphics card, and whether its driver draws them rightly, it has yet to say)
if (window.devicePixelRatio >= HARD_LEAF_EDGES_FROM) instanceCells.cutLeavesHard(true);
const quality = createAutomaticQuality(
  renderer,
  view,
  lights.skyLamp,
  testHooks.isAutomaticQualityOff,
);
const frameMeter = createFrameMeter();
const frameRateLabel = createFrameRateLabel(document.body);
const soundButton = pageElement('snd');
watchSoundButton(soundButton, audio.toggle);
const menu = createSceneMenu(document.body, {
  chooseTime(phase) {
    dayCycle.hold(phase !== null);
    dayCycle.hurryTo(phase);
  },
  chooseCloudCover: weather.cloudCover.choose,
  chooseWind: weather.wind.choose,
  chooseGroundswell: seaState.groundswell.choose,
  soundButton,
});
// (what the button `look into the shadows` last found: core/shadows-report.ts)
let shadowsFound = '';
// (and what `record the frames` last found: core/frame-recording.ts)
const frameRecording = createFrameRecording();
const endedUnder = recordingLeftUnfinished();
let framesFound: string[] =
  endedUnder === null
    ? []
    : [`THE LAST RECORDING OF THE FRAMES DID NOT FINISH: the page ended under "${endedUnder}"`, ''];
/**
 * Shuts the debug panel for a recording of the frames, and gives what is to be done with what the
 * recording finds: it goes to the head of the panel, with what the recording was made under, and
 * the panel opens again.
 */
function shutPanelUntilFramesAreFound(): (found: string[]) => void {
  const switchesOn = debugPanel.switchesOn.join(', ');
  debugPanel.toggle();
  return (found) => {
    framesFound = [
      ...found,
      `switches on: ${switchesOn}`,
      `wind ${Math.round(windSpeedAt(weather.wind.now))} km/h · cloud cover ${weather.cloudCover.now.toFixed(2)} · ${light.timeOfDay}`,
      describeEye(camera.position, island),
      '',
    ];
    if (!debugPanel.isOpen) debugPanel.toggle();
  };
}
/** Draws more dots until the frames are found: the screen's own 60 a second hides whatever is quicker. */
function withMoreDots(whenFound: (found: string[]) => void): (found: string[]) => void {
  const wereMore = quality.isDrawingMoreDots;
  quality.drawMoreDots(true);
  return (found) => {
    quality.drawMoreDots(wereMore);
    whenFound(found);
  };
}
const debugPanel = createDebugPanel(
  document.body,
  () => [
    ...framesFound,
    ...describeBuild(renderer, build, water, quality, seaFloor, breaker),
    describeSpeed(renderer, frameMeter),
    describeEye(camera.position, island),
    FLYING_KEYS,
    ...(shadowsFound === '' ? [] : [shadowsFound]),
    ...keptWarnings.lines(),
  ],
  [
    {
      switches: debugSwitches(water, uniforms, testHooks, player, frameRateLabel, crestLine),
    },
    {
      heading: SEEN_THROUGH_WATER_HEADING,
      shownBy: SEEN_THROUGH_WATER_SHOWN_BY,
      sliders: seenThroughWaterSliders(uniforms),
      switches: [steadyEyeSwitch(player)],
    },
    {
      heading: FRAME_COST_HEADING,
      actions: [
        {
          label: 'record the frames',
          run() {
            frameRecording.begin(shutPanelUntilFramesAreFound());
          },
        },
        {
          label: 'record who holds the frame, in turn',
          run() {
            frameRecording.beginUnderEach(
              whoHoldsTheFrameInTurn(renderer),
              shutPanelUntilFramesAreFound(),
            );
          },
        },
        {
          label: "record the shadows' costs in turn",
          run() {
            frameRecording.beginUnderEach(
              shadowCostsInTurn(renderer, {
                scene,
                terrain,
                instanceCells,
                skyLamp: lights.skyLamp,
              }),
              shutPanelUntilFramesAreFound(),
            );
          },
        },
        {
          label: "record the water's stages in turn",
          run() {
            frameRecording.beginUnderEach(
              waterStagesInTurn(water),
              withMoreDots(shutPanelUntilFramesAreFound()),
            );
          },
        },
        {
          label: "record the water's parts in turn",
          run() {
            frameRecording.beginUnderEach(
              waterPartsInTurn(water, breaker, foamPicture, clouds),
              withMoreDots(shutPanelUntilFramesAreFound()),
            );
          },
        },
      ],
      switches: frameCostSwitches(
        water,
        uniforms,
        breaker,
        foamPicture,
        spray,
        quality,
        {
          instanceCells,
          terrain,
          sky: skyDome.material,
          skyLamp: lights.skyLamp,
          lights,
          drawSolidFirst(isOn) {
            drawSolidFirst(renderer, isOn);
          },
          canvas,
        },
        underWaterPicture,
        seaInView,
        clouds,
        { wake, body },
      ),
    },
    { heading: WATER_STAGES_HEADING, switches: waterStageSwitches(water) },
    {
      heading: 'for a fault that shows on one device only',
      actions: [
        {
          label: 'look into the shadows',
          run() {
            shadowsFound = describeShadows(renderer, lights.skyLamp, lights.timesShadowsDrawn);
          },
        },
      ],
    },
    { heading: 'fly to', actions: placesToFlyTo(player) },
  ],
);
// The button in the corner names the time of day. A tap opens the menu; a long press, the debug panel.
const timeButton = pageElement('tod');
watchCornerButton(timeButton, { onTap: menu.toggle, onLongPress: debugPanel.toggle });
showBuildLabel(document.body, build);
testHooks.install({
  scene,
  camera,
  renderer,
  groundHeight: island.groundHeight,
  islandRadius: island.radius,
  waveHeight: waves.heightAt,
  swellStrengths: uniforms.uSwellStrengths.value,
  chop: { long: uniforms.uChopLong.value, short: uniforms.uChopShort.value },
  waveShaderSource: () => waveShaderSource(seaDefines),
  seaFloor,
  breakerFrontPoint: frontPoint,
  standing: () => standingRoom.count(),
  setWaveTime(time) {
    uniforms.uTime.value = time;
  },
  jumpToTimeOfDay: dayCycle.jumpTo,
  fixSunHeight: dayCycle.fixSunHeight,
  placePlayer(x, z, yaw, pitch) {
    player.place(x, z, yaw, pitch);
  },
  endIntro() {
    player.endIntro();
  },
});

// ---- the frame loop ----
// What each system is told every frame. The objects are made once and refilled: a frame must
// allocate nothing.
const sunDirection = uniforms.uSunDirection.value;
const moonDirection = uniforms.uMoonDirection.value;
const light = skyLight.light;
const playerFrame: PlayerFrame = { time: 0, dt: 0, cameraOverride: undefined };
const cloudsFrame: CloudsFrame = {
  time: 0,
  dt: 0,
  realSeconds: 0,
  isClockStopped: false,
  sunDirection,
  moonDirection,
  night: 0,
  cameraPosition: camera.position,
};
const underWaterFrame: UnderWaterFrame = {
  time: 0,
  daylight: 1,
  night: 0,
  sunThrough: 1,
  isSeaDrained: false,
  pixelRatio: 1,
  viewHeight: 0,
};
const lightsFrame: LightsFrame = {
  sunDirection,
  moonDirection,
  daylight: 1,
  night: 0,
  sunElevation: 0,
  sunColour: light.sunColour,
  sunThrough: 1,
};
const lifeFrame: LifeFrame = {
  time: 0,
  waveTime: 0,
  dt: 0,
  daylight: 1,
  night: 0,
  waterLevel: 0,
  player: camera.position,
};
const sprayFrame: SprayFrame = {
  time: 0,
  dt: 0,
  daylight: 1,
  night: 0,
  isCameraUnderWater: false,
  isSeaDrained: false,
  pixelRatio: 1,
  viewHeight: 0,
};
const glareFrame: SunGlareFrame = {
  sunDirection,
  sunElevation: 0,
  night: 0,
  sunThrough: 1,
  isUnderWater: false,
  viewWidth: 0,
  viewHeight: 0,
};
const behindLand = createBehindLand(island);
const waterFrame: WaterFrame = {
  wind: 0,
  isCameraUnderWater: false,
  seaShowsWithin: seaInView.within,
  behindLand,
};
const eyeLooks = new Vector3();
/** Where the plants' shapes are chosen from: the eye, but for a tool (test-hooks.ts). */
const shapesChosenFrom = new Vector3();
const frameRecorded: FrameRecorded = {
  realSeconds: 0,
  programSeconds: 0,
  timesShadowsDrawn: 0,
  seaAtEye: 0,
  breakingAtEye: 0,
  isEyeUnderWater: false,
  draws: 0,
  triangles: 0,
  shadersBuilt: 0,
  eye: camera.position,
  look: eyeLooks,
};
const clearedTo = new Color();
const seaAsSeen: SeaAsSeen = {
  isEyeUnderWater: false,
  wind: 0,
  showsDebugColours: false,
  hasNight: false,
  hasWake: false,
};
const underWaterPictureFrame: UnderWaterPictureFrame = {
  isCameraUnderWater: false,
  isSeaDrained: false,
  seaShows: seaInView,
  eyeLiftedByWaves: 0,
  behindLand,
};
// The turtle and the dolphins break the surface at the height the sea has off the pier's end.
const waterLevelX = landmarks.pier.x + 2.3;
const waterLevelZ = landmarks.pier.z0 + landmarks.pier.length - 3;
// No frame is taken to be longer than this, however long the phone took over it.
const LONGEST_STEP = 0.05;

const startedAt = performance.now();
let lastFrameAt = startedAt;

function frame(now: number): void {
  const begunAt = performance.now();
  const realSeconds = (now - lastFrameAt) / 1000;
  // (never backwards: the browser may date the first frame from before the page had finished
  // building, by seconds on a slow start, and a step back in time undid the ending of the
  // flight that a trial had asked for, 30 November 2026)
  const dt = Math.max(0, Math.min(LONGEST_STEP, realSeconds));
  const time = (now - startedAt) / 1000;
  lastFrameAt = now;
  const isClockStopped = testHooks.isClockStopped();
  // (Whoever asks the wave model asks for the sea that is drawn, and with the clock stopped that one stands still.)
  const seaTime = isClockStopped ? uniforms.uTime.value : time;

  shaders.makeOneReady();
  quality.update(realSeconds, player.isIntroRunning);
  view.update();

  playerFrame.time = seaTime;
  playerFrame.dt = dt;
  playerFrame.cameraOverride = testHooks.cameraPose();
  player.update(playerFrame);
  footprints.update();
  wake.update(time, dt);
  body.update();
  player.updatePlaceNames(dt);

  // The light of the moment, which most of what follows reads.
  dayCycle.update(dt, realSeconds, isClockStopped);
  skyLight.update(
    dayCycle.sunHeight(),
    dayCycle.isMorning(),
    dayCycle.moonHeight(),
    dayCycle.moonAlongArc(),
  );
  timeButton.textContent = light.timeOfDay;
  if (!isClockStopped) uniforms.uTime.value = time;
  uniforms.uSeaLevel.value = seaConfig.level;
  uniforms.uCameraPosition.value.copy(camera.position);
  const pixelRatio = renderer.getPixelRatio();
  uniforms.uDotsOfView.value.set(
    (view.width * pixelRatio) / 2,
    (view.height * pixelRatio) / 2,
    pixelsPerMetreAtAMetre(camera.fov, view.height * pixelRatio),
  );
  fog.color.copy(uniforms.uSkyHorizon.value);
  skyDome.update(camera.position, dayCycle.phase, renderer.getPixelRatio());

  if (isClockStopped) weather.set(testHooks.cloudCover(), testHooks.wind());
  menu.update(weather.wind.now);
  cloudsFrame.time = uniforms.uTime.value;
  cloudsFrame.dt = dt;
  cloudsFrame.realSeconds = realSeconds;
  cloudsFrame.isClockStopped = isClockStopped;
  cloudsFrame.night = light.night;
  clouds.update(cloudsFrame);

  const isSeaDrained = uniforms.uDebugMode.value === SEA_DRAINED;
  underWaterFrame.time = seaTime;
  underWaterFrame.daylight = light.daylight;
  underWaterFrame.night = light.night;
  underWaterFrame.sunThrough = clouds.sunThrough;
  underWaterFrame.isSeaDrained = isSeaDrained;
  underWaterFrame.pixelRatio = renderer.getPixelRatio();
  underWaterFrame.viewHeight = view.height;
  underWater.update(underWaterFrame);

  lightsFrame.daylight = light.daylight;
  lightsFrame.night = light.night;
  lightsFrame.sunElevation = light.sunElevation;
  lightsFrame.sunThrough = clouds.sunThrough;
  lights.update(lightsFrame);

  fire?.update(time, light.daylight);
  audio.update(light.night);

  lifeFrame.time = time;
  lifeFrame.waveTime = uniforms.uTime.value;
  lifeFrame.dt = dt;
  lifeFrame.daylight = light.daylight;
  lifeFrame.night = light.night;
  lifeFrame.waterLevel = waves.heightAt(waterLevelX, waterLevelZ, seaTime);
  life.update(lifeFrame);

  sprayFrame.time = seaTime;
  sprayFrame.dt = dt;
  sprayFrame.daylight = light.daylight;
  sprayFrame.night = light.night;
  sprayFrame.isCameraUnderWater = underWater.isCameraUnder;
  sprayFrame.isSeaDrained = isSeaDrained;
  sprayFrame.pixelRatio = renderer.getPixelRatio();
  sprayFrame.viewHeight = view.height;
  spray.update(sprayFrame);
  surfHeard.update(sprayFrame);

  glareFrame.sunElevation = light.sunElevation;
  glareFrame.night = light.night;
  glareFrame.sunThrough = clouds.sunThrough;
  glareFrame.isUnderWater = underWater.isCameraUnder;
  glareFrame.viewWidth = view.width;
  glareFrame.viewHeight = view.height;
  sunGlare.update(glareFrame);

  camera.getWorldDirection(eyeLooks);
  seaDrawnWhen.choose(camera.position, eyeLooks);
  seaInView.update(seaDrawnWhen.isAfterLand && !underWater.isCameraUnder && !isSeaDrained);
  behindLand.lookFrom(camera.position, !underWater.isCameraUnder);
  waterFrame.wind = uniforms.uWind.value;
  waterFrame.isCameraUnderWater = underWater.isCameraUnder;
  water.update(waterFrame);
  if (isClockStopped) seaState.set(testHooks.groundswell(), weather.wind.now);
  else seaState.update(dt, weather.wind.now);
  seaAsSeen.isEyeUnderWater = underWater.isCameraUnder;
  seaAsSeen.wind = uniforms.uWind.value;
  seaAsSeen.showsDebugColours = DEBUG_COLOURS.includes(uniforms.uDebugMode.value);
  seaAsSeen.hasNight = uniforms.uNight.value > 0;
  seaAsSeen.hasWake = wake.isSeenAt(time);
  waterMaterials.suit(seaAsSeen);
  drawSwash?.();

  const chosenFrom = testHooks.shapesChosenFrom();
  if (chosenFrom === undefined) shapesChosenFrom.copy(camera.position);
  else shapesChosenFrom.set(chosenFrom[0], chosenFrom[1], chosenFrom[2]);
  breaker.chooseDetail(shapesChosenFrom, seaInView, behindLand);
  foamPicture?.update(camera);
  if (breaker.isAnyInView) {
    crestState?.update(camera.position, isClockStopped ? 0 : realSeconds);
  }
  viewToSpare.update(camera);
  const shadowsDue = renderer.shadowMap.needsUpdate ? lights.shadowsBox : null;
  instanceCells.update(shapesChosenFrom, viewToSpare, shadowsDue, dt);
  nearInstances.update(shapesChosenFrom, viewToSpare);
  plants.update(shapesChosenFrom, viewToSpare);

  underWaterPictureFrame.isCameraUnderWater = underWater.isCameraUnder;
  underWaterPictureFrame.isSeaDrained = isSeaDrained;
  // (a camera the tests have placed is no swimmer's eye)
  underWaterPictureFrame.eyeLiftedByWaves =
    playerFrame.cameraOverride === undefined ? player.liftedByWaves : 0;
  // Where everything is, worked out once for the frame's two drawings (the scene is told not to
  // work it out again at each: `scene.autoUpdate`, below).
  scene.updateMatrixWorld();
  underWaterPicture.update(underWaterPictureFrame);
  // Nothing shows of the colour the screen is cleared to, for the sky is all round. But now and then a
  // graphics card leaves one of a dot's four samples unwritten along an edge, and black there was a
  // dark thread on the sea for one frame. Between the sky's colour and the sea's it is not seen.
  clearedTo.copy(uniforms.uSkyHorizon.value).multiplyScalar(waterConfig.clearedToOfHorizon);
  renderer.setClearColor(clearedTo, 1);
  // (whatever picture was drawn into last)
  renderer.setRenderTarget(null);
  renderer.render(scene, camera);
  const programSeconds = (performance.now() - begunAt) / 1000;
  frameMeter.update(realSeconds, programSeconds);
  frameRateLabel.update(frameMeter.framesPerSecond);
  if (frameRecording.isUnderWay) {
    frameRecorded.realSeconds = realSeconds;
    frameRecorded.programSeconds = programSeconds;
    frameRecorded.timesShadowsDrawn = lights.timesShadowsDrawn;
    frameRecorded.seaAtEye = waves.heightAt(camera.position.x, camera.position.z, seaTime);
    // (the wave model says what is breaking at the spot it was last asked the height of)
    frameRecorded.breakingAtEye = Math.max(
      waves.spot.bore,
      waves.spot.fallingLip,
      waves.spot.landingLip,
    );
    frameRecorded.isEyeUnderWater = underWater.isCameraUnder;
    frameRecorded.draws = renderer.info.render.calls;
    frameRecorded.triangles = renderer.info.render.triangles;
    frameRecorded.shadersBuilt = shadersBuiltSoFar(renderer);
    frameRecording.record(frameRecorded);
  }
  requestAnimationFrame(frame);
}
const seaDrawnWhen = createSeaDrawnWhen({
  scene,
  camera,
  isPlanted: (x, z) =>
    isletZones.behindOceanBeach(x, z) > 0 && isletZones.behindLagoonBeach(x, z) > 0,
});
sortScene();
instanceCells.sortThoseMadeLater((square) => {
  underWaterPicture.sortSquare(square);
});
shaders.startThoseOfNewThings();
letPicturesGoOnceSent(scene, uniforms);
const { whereHeWas } = reopenWhenContextIsLost(canvas, () => ({
  x: camera.position.x,
  z: camera.position.z,
  yaw: camera.rotation.y,
  pitch: camera.rotation.x,
  dayPhase: dayCycle.phase,
}));
if (whereHeWas !== null) {
  player.place(whereHeWas.x, whereHeWas.z, whereHeWas.yaw, whereHeWas.pitch);
  player.endIntro();
  dayCycle.jumpTo(whereHeWas.dayPhase);
}
// three.js goes through every object of a scene at each drawing of it, to work out where each
// is; and the scene is drawn twice a frame, into the picture of what is under the sea and onto the
// screen, with nothing moved between. The frame does it once (above).
scene.autoUpdate = false;
requestAnimationFrame(frame);
