import type { PerspectiveCamera, Scene } from 'three';
import type { FrameWatch } from '../core/frame-watch';
import { recordingLeftUnfinished, type RecordedUnder } from '../core/frame-recording';
import type { KeptWarnings } from '../core/kept-warnings';
import type { SharedUniforms } from '../core/shared-uniforms';
import { describeShadows } from '../core/shadows-report';
import type { TestHooks } from '../core/test-hooks';
import { whoHoldsTheFrameInTurn } from '../core/who-holds-the-frame';
import type { Player } from '../player/player';
import type { Sea } from '../sea/sea';
import type { Day } from '../sky/day';
import type { Weather } from '../sky/weather';
import { windSpeedAt } from '../sky/wind-speed';
import type { BuildInfo } from '../ui/build-label';
import { createDebugPanel, type DebugAction, type DebugPanel } from '../ui/debug-panel';
import type { FrameRateLabel } from '../ui/frame-rate-label';
import type { IslandShape } from '../world/island-shape';
import { costsOfTheLand, type CostsOfTheLandDependencies } from './costs-of-the-land';
import { costsOfTheSea, type CostsOfTheSeaDependencies } from './costs-of-the-sea';
import { costsOfTheView, type CostsOfTheViewDependencies } from './costs-of-the-view';
import { everydaySwitches } from './everyday-switches';
import { describeBuild, describeEye, describeSpeed, FLYING_KEYS } from './panel-report';
import { placesToFlyTo } from './places-to-fly-to';
import { shadowCostsInTurn, waterPartsInTurn, waterStagesInTurn } from './recorded-in-turn';
import { waterStageSwitches } from './sea-made-plainer';
import { seenThroughWaterLevels } from './seen-through-water';

export interface IslandPanelDependencies
  extends CostsOfTheViewDependencies, CostsOfTheLandDependencies, CostsOfTheSeaDependencies {
  scene: Scene;
  camera: PerspectiveCamera;
  uniforms: SharedUniforms;
  build: BuildInfo;
  keptWarnings: KeptWarnings;
  testHooks: TestHooks;
  frameWatch: FrameWatch;
  frameRateLabel: FrameRateLabel;
  island: IslandShape;
  sea: Sea;
  weather: Weather;
  day: Day;
  player: Player;
}

type WhenFound = (found: string[]) => void;

/**
 * The debug panel: what it says of the page and the phone, and the switches, buttons and levels by which a person
 * looks at the island, or finds out what a frame costs. (The tools press its buttons by their names.)
 */
export function createIslandPanel(dependencies: IslandPanelDependencies): DebugPanel {
  const { renderer, scene, camera, uniforms, build, keptWarnings, testHooks } = dependencies;
  const { frameWatch, frameRateLabel, quality, island, sea, clouds, lights } = dependencies;
  const { terrain, instanceCells, weather, day, player } = dependencies;

  // (what the button `look into the shadows` last found: core/shadows-report.ts)
  let shadowsFound: string[] = [];
  // (and what a recording of the frames last found: core/frame-recording.ts)
  const endedUnder = recordingLeftUnfinished();
  let framesFound: string[] =
    endedUnder === null
      ? []
      : [
          `THE LAST RECORDING OF THE FRAMES DID NOT FINISH: the page ended under "${endedUnder}"`,
          '',
        ];

  /**
   * Shuts the panel for a recording of the frames, and gives what is to be done with what the
   * recording finds: it goes to the head of the panel, with what the recording was made under, and
   * the panel opens again.
   */
  function shutUntilFramesAreFound(): WhenFound {
    const switchesOn = panel.switchesOn.join(', ');
    panel.toggle();
    return (found) => {
      framesFound = [
        ...found,
        `switches on: ${switchesOn}`,
        `wind ${Math.round(windSpeedAt(weather.wind.now))} km/h · cloud cover ${weather.cloudCover.now.toFixed(2)} · ${day.light.timeOfDay}`,
        describeEye(camera.position, island),
        '',
      ];
      if (!panel.isOpen) panel.toggle();
    };
  }

  /** Draws more dots until the frames are found: the screen's own 60 a second hides whatever is quicker. */
  function withMoreDots(whenFound: WhenFound): WhenFound {
    const wereMore = quality.isDrawingMoreDots;
    quality.drawMoreDots(true);
    return (found) => {
      quality.drawMoreDots(wereMore);
      whenFound(found);
    };
  }

  /** A button that records the frames from one spot under each of a few conditions in turn. */
  const recordInTurn = (
    label: string,
    conditions: () => RecordedUnder[],
    untilFound: () => WhenFound = shutUntilFramesAreFound,
  ): DebugAction => ({
    label,
    run() {
      frameWatch.recording.beginUnderEach(conditions(), untilFound());
    },
  });
  const shutWithMoreDots = () => withMoreDots(shutUntilFramesAreFound());

  const panel = createDebugPanel(
    document.body,
    () => [
      ...framesFound,
      ...describeBuild(renderer, build, sea, quality),
      describeSpeed(renderer, frameWatch.meter),
      describeEye(camera.position, island),
      FLYING_KEYS,
      ...shadowsFound,
      ...keptWarnings.lines(),
    ],
    [
      { switches: everydaySwitches(sea, uniforms, testHooks, player, frameRateLabel) },
      seenThroughWaterLevels(uniforms, player),
      {
        heading:
          'what a frame costs: read the frame rate with one on, or record the frames with it',
        actions: [
          {
            label: 'record the frames',
            run() {
              frameWatch.recording.begin(shutUntilFramesAreFound());
            },
          },
          recordInTurn('record who holds the frame, in turn', () =>
            whoHoldsTheFrameInTurn(renderer),
          ),
          recordInTurn("record the shadows' costs in turn", () =>
            shadowCostsInTurn(renderer, { scene, terrain, instanceCells, skyLamp: lights.skyLamp }),
          ),
          recordInTurn(
            "record the water's stages in turn",
            () => waterStagesInTurn(sea.water),
            shutWithMoreDots,
          ),
          recordInTurn(
            "record the water's parts in turn",
            () => waterPartsInTurn(sea, clouds),
            shutWithMoreDots,
          ),
        ],
        // For finding where a slow frame goes on the phone, which nothing but the phone can say
        // (docs/DEVICE_NOTES.md): each leaves something out or draws it more simply, and the frame rate
        // with it on says what that thing costs.
        switches: [
          ...costsOfTheView(dependencies),
          ...costsOfTheLand(dependencies),
          ...costsOfTheSea(dependencies),
        ],
      },
      { heading: "end the water's colouring after", switches: waterStageSwitches(sea.water) },
      {
        heading: 'for a fault that shows on one device only',
        actions: [
          {
            label: 'look into the shadows',
            run() {
              shadowsFound = [describeShadows(renderer, lights.skyLamp, lights.timesShadowsDrawn)];
            },
          },
        ],
      },
      { heading: 'fly to', actions: placesToFlyTo(player) },
    ],
  );
  return panel;
}
