import { windSpeedConfig } from '../sky/sky-config';
import { windsName, windSpeedAt, windStrengthAt } from '../sky/wind-speed';

export interface WindSlider {
  element: HTMLElement;
  /** Shows the wind that blows now, unless the player has set one. */
  show(strength: number): void;
}

/**
 * Sets the wind by its speed in kilometres an hour, or leaves it to its spells ("auto", as it
 * begins), when the slider goes along with the wind there is.
 */
export function createWindSlider(choose: (strength: number | null) => void): WindSlider {
  const element = document.createElement('div');
  element.className = 'mslide';

  const auto = document.createElement('button');
  auto.className = 'mopt on';
  auto.textContent = 'auto';
  // (the sky has an `auto` too)
  auto.setAttribute('aria-label', 'wind auto');

  const slider = document.createElement('input');
  slider.type = 'range';
  slider.min = '0';
  slider.max = String(windSpeedConfig.full);
  slider.step = '1';
  slider.setAttribute('aria-label', 'wind speed');

  const reading = document.createElement('output');
  element.append(auto, slider, reading);

  let isAuto = true;
  let shownSpeed = -1;

  function read(speed: number): void {
    if (speed === shownSpeed) return;
    shownSpeed = speed;
    const name = windsName(speed);
    reading.textContent = `${speed} km/h · ${name}`;
    slider.setAttribute('aria-valuetext', `${speed} kilometres an hour, ${name}`);
  }

  function leaveToItself(isLeft: boolean): void {
    isAuto = isLeft;
    auto.classList.toggle('on', isLeft);
  }

  auto.addEventListener('click', () => {
    leaveToItself(true);
    choose(null);
  });
  slider.addEventListener('input', () => {
    leaveToItself(false);
    read(slider.valueAsNumber);
    choose(windStrengthAt(slider.valueAsNumber));
  });

  return {
    element,
    show(strength) {
      if (!isAuto) return;
      const speed = Math.round(windSpeedAt(strength));
      if (speed !== shownSpeed) slider.value = String(speed);
      read(speed);
    },
  };
}
