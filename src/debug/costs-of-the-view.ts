import type { WebGLRenderer } from 'three';
import type { AutomaticQuality } from '../core/automatic-quality';
import type { SharedUniforms } from '../core/shared-uniforms';
import { drawSolidFirst } from '../core/solid-first';
import type { Marks } from '../player/marks';
import type { SeaInView } from '../sea/sea-in-view';
import type { UnderWaterPicture } from '../sea/under-water-picture';
import type { Clouds } from '../sky/clouds';
import type { DebugSwitch } from '../ui/debug-panel';

export interface CostsOfTheViewDependencies {
  renderer: WebGLRenderer;
  canvas: HTMLCanvasElement;
  uniforms: Pick<SharedUniforms, 'uGroundSeenDotByDot'>;
  quality: AutomaticQuality;
  clouds: Clouds;
  underWaterPicture: UnderWaterPicture;
  seaInView: SeaInView;
  marks: Pick<Marks, 'wake' | 'body'>;
}

/** Cost switches for what every view pays for: its dots, the clouds, the picture of what is under the sea, his own marks. */
export function costsOfTheView(dependencies: CostsOfTheViewDependencies): DebugSwitch[] {
  const { renderer, canvas, uniforms, quality, clouds } = dependencies;
  const { underWaterPicture, seaInView, marks } = dependencies;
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
      set(on) {
        clouds.standStill(on);
      },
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
        marks.wake.make(!on);
      },
      isOn: () => !marks.wake.isMade,
    },
    {
      // What the player's own shadow costs: the ground, the rocks and the coral each follow the sun's
      // light back past his body, near him.
      label: 'no shadow of his own',
      set(on) {
        marks.body.throwShadow(!on);
      },
      isOn: () => !marks.body.throwsShadow,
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
      set(on) {
        seaInView.drawAlways(on);
      },
      isOn: () => seaInView.isAlwaysDrawn,
    },
    {
      // Whether the phone's graphics card would sooner have all that is solid before any cut-out leaf
      // (solid-first.ts has why either might be the quicker). The picture is the same.
      label: 'solid things first',
      set(on) {
        drawSolidFirst(renderer, on);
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
        canvas.style.filter = on ? 'contrast(1) saturate(1)' : '';
      },
      isOn: () => canvas.style.filter !== '',
    },
  ];
}
