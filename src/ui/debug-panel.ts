export interface DebugSwitch {
  label: string;
  set(on: boolean): void;
  /** Whether it is on, where something other than its button can change that. */
  isOn?: () => boolean;
  /** A key that switches it too, whether or not the panel is open. */
  key?: string;
}

/** A button that does one thing each time it is pressed. */
export interface DebugAction {
  label: string;
  run: () => void;
}

/** A level set by sliding: for what only an eye can find the right amount of. */
export interface DebugSlider {
  label: string;
  lowest: number;
  highest: number;
  step: number;
  get: () => number;
  set: (value: number) => void;
}

/**
 * A group of the panel's controls under a heading: switches, buttons that each do one thing,
 * sliders, or any of them.
 */
export interface DebugSection {
  /** Left out for the first group, which needs none. */
  heading?: string;
  /**
   * Folded away, heading and all, until a switch of this name is on: the panel makes the switch
   * and puts it at the end of its first group. For controls that are seldom wanted and take room.
   */
  shownBy?: string;
  switches?: DebugSwitch[];
  actions?: DebugAction[];
  sliders?: DebugSlider[];
}

export interface DebugPanel {
  toggle: () => void;
  readonly isOpen: boolean;
  /** The names of the switches that are on. */
  readonly switchesOn: string[];
}

// What the panel reports changes as the page runs (the frame rate, the quality steps taken), so
// it is asked for again this often while the panel is open.
const REPORTED_EVERY_MILLISECONDS = 500;

function slider({ label, lowest, highest, step, get, set }: DebugSlider): HTMLElement {
  const element = document.createElement('label');
  element.className = 'debug-slider';
  const name = document.createElement('span');
  const says = () => {
    name.textContent = `${label} ${get().toFixed(2)}`;
  };
  const range = document.createElement('input');
  range.type = 'range';
  range.min = String(lowest);
  range.max = String(highest);
  range.step = String(step);
  range.value = String(get());
  range.addEventListener('input', () => {
    set(Number(range.value));
    says();
  });
  says();
  element.append(name, range);
  return element;
}

function button(className: string, label: string, onClick: () => void): HTMLButtonElement {
  const element = document.createElement('button');
  element.className = className;
  element.textContent = label;
  element.addEventListener('click', () => {
    onClick();
    // Or the next press of Space, which flies upwards, would press this button again.
    element.blur();
  });
  return element;
}

/**
 * @param describe The lines of text at the top of the panel, asked for again and again while it is open.
 * @param sections The panel's buttons, group by group.
 */
export function createDebugPanel(
  parent: HTMLElement,
  describe: () => string[],
  sections: DebugSection[],
): DebugPanel {
  // A folded section's switch shows and hides its element, which is made when the panel is first opened.
  const foldedElements = new Map<DebugSection, HTMLElement>();
  const unfoldingSwitches = new Map<DebugSection, DebugSwitch>();
  for (const section of sections) {
    if (section.shownBy === undefined) continue;
    unfoldingSwitches.set(section, {
      label: section.shownBy,
      set(on) {
        const element = foldedElements.get(section);
        if (element !== undefined) element.hidden = !on;
      },
    });
  }
  const switches = [
    ...sections.flatMap((section) => section.switches ?? []),
    ...unfoldingSwitches.values(),
  ];
  const report = document.createElement('div');
  report.className = 'debug-report';
  /** Those that are on, of the switches that do not say so themselves. */
  const switchedOn = new Set<DebugSwitch>();
  const switchButtons = new Map<DebugSwitch, HTMLButtonElement>();
  let panel: HTMLElement | null = null;
  let reporting: number | undefined;

  function isOn(one: DebugSwitch): boolean {
    return one.isOn?.() ?? switchedOn.has(one);
  }

  function showWhichAreOn(): void {
    for (const [one, element] of switchButtons) element.classList.toggle('on', isOn(one));
  }

  function flip(one: DebugSwitch): void {
    const on = !isOn(one);
    if (on) switchedOn.add(one);
    else switchedOn.delete(one);
    one.set(on);
    showWhichAreOn();
  }

  function writeReport(): void {
    report.textContent = describe().join('\n');
    showWhichAreOn();
  }

  function switchButton(one: DebugSwitch): HTMLButtonElement {
    const label = one.key === undefined ? one.label : `${one.label} (${one.key.toUpperCase()})`;
    const element = button('debug-switch', label, () => {
      flip(one);
    });
    switchButtons.set(one, element);
    return element;
  }

  function fill(element: HTMLElement, section: DebugSection): void {
    if (section.heading !== undefined) {
      const heading = document.createElement('div');
      heading.className = 'debug-heading';
      heading.textContent = section.heading;
      element.append(heading);
    }
    // (a section's buttons come before its switches: the one that records the frames is used
    // with each of the switches under it)
    for (const { label, run } of section.actions ?? []) {
      element.append(button('debug-switch', label, run));
    }
    for (const one of section.switches ?? []) element.append(switchButton(one));
    for (const one of section.sliders ?? []) element.append(slider(one));
  }

  function build(): HTMLElement {
    const element = document.createElement('div');
    element.className = 'debug-panel';
    element.append(report);
    sections.forEach((section, place) => {
      const unfolds = unfoldingSwitches.get(section);
      if (unfolds === undefined) {
        fill(element, section);
      } else {
        const block = document.createElement('div');
        block.hidden = !isOn(unfolds);
        fill(block, section);
        foldedElements.set(section, block);
        element.append(block);
      }
      if (place === 0) {
        for (const one of unfoldingSwitches.values()) element.append(switchButton(one));
      }
    });
    return element;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    const pressed = switches.find(({ key }) => key === event.key.toLowerCase());
    if (pressed !== undefined) flip(pressed);
  });

  return {
    toggle() {
      if (panel === null) {
        panel = build();
        parent.append(panel);
      } else {
        panel.hidden = !panel.hidden;
      }

      window.clearInterval(reporting);
      if (panel.hidden) return;
      writeReport();
      reporting = window.setInterval(writeReport, REPORTED_EVERY_MILLISECONDS);
    },
    get isOpen() {
      return panel !== null && !panel.hidden;
    },
    get switchesOn() {
      return switches.filter(isOn).map(({ label }) => label);
    },
  };
}
