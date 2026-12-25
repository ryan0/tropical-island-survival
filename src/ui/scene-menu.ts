import { createMenu } from './menu';
import { createWindSlider } from './wind-slider';

export interface SceneMenuActions {
  /** A time of day to hurry to and hold (0 midnight, 0.5 noon), or null to let the day run. */
  chooseTime: (phase: number | null) => void;
  /** How cloudy to make it (0 clear to 1 cloudy), or null to let the weather follow its spells. */
  chooseCloudCover: (cloudCover: number | null) => void;
  /** How strong a wind to make (0 to 1: sky/wind-speed.ts), or null. */
  chooseWind: (wind: number | null) => void;
  /** How big to make the groundswell (0.6 small, 1 usual, 1.5 large), or null. */
  chooseGroundswell: (size: number | null) => void;
  /** The button that turns the sound of the waves on and off. */
  soundButton: HTMLElement;
}

export interface SceneMenu {
  toggle: () => void;
  /** Once a frame: shows the wind that blows, while the menu is open. */
  update(windStrength: number): void;
}

/**
 * The menu under the corner button: choose the time of day, the sky, the wind and the swell (each can be
 * left on "auto" to follow its own cycle), and turn the sound on or off. For trying things
 * out; the game will have its own.
 */
export function createSceneMenu(parent: HTMLElement, actions: SceneMenuActions): SceneMenu {
  const windSlider = createWindSlider(actions.chooseWind);
  const menu = createMenu(parent, [
    {
      label: 'time',
      choices: [
        ['auto', null],
        ['dawn', 0.19],
        ['day', 0.5],
        ['golden', 0.754],
        ['sunset', 0.825],
        ['night', 0],
      ],
      choose: actions.chooseTime,
    },
    {
      label: 'sky',
      choices: [
        ['auto', null],
        ['clear', 0],
        ['few clouds', 0.45],
        ['cloudy', 1],
      ],
      choose: actions.chooseCloudCover,
    },
    { label: 'wind', control: windSlider.element },
    {
      label: 'swell',
      choices: [
        ['auto', null],
        ['small', 0.6],
        ['usual', 1],
        ['large', 1.5],
      ],
      choose: actions.chooseGroundswell,
    },
    { label: 'sound', control: actions.soundButton },
  ]);

  return {
    toggle: menu.toggle,
    update(windStrength) {
      if (menu.isOpen) windSlider.show(windStrength);
    },
  };
}
