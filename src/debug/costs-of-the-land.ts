import type { DebugSwitch } from '../ui/debug-panel';
import type { Lights } from '../sky/lights';
import type { SkyDome } from '../sky/sky-dome';
import type { InstanceCells, InstanceKind } from '../world/instance-cells';
import type { Terrain } from '../world/terrain';

export interface CostsOfTheLandDependencies {
  instanceCells: InstanceCells;
  terrain: Terrain;
  skyDome: Pick<SkyDome, 'material'>;
  lights: Lights;
}

/** Cost switches for the land, all that stands on it, the sky over it and the shadows on it. */
export function costsOfTheLand(dependencies: CostsOfTheLandDependencies): DebugSwitch[] {
  const { instanceCells, terrain, skyDome, lights } = dependencies;
  const leaveOut = (kind: InstanceKind): DebugSwitch => ({
    label: `hide ${kind}`,
    set(on) {
      instanceCells.show(kind, !on);
    },
    isOn: () => !instanceCells.isShown(kind),
  });
  /** One kind of plant left out, or a few that are much alike, with what is drawn for the nearest of them. */
  const leaveOutNamed = (label: string, ...names: string[]): DebugSwitch => ({
    label,
    set(on) {
      for (const name of names) instanceCells.showNamed(name, !on);
    },
    isOn: () => !instanceCells.isNamedShown(names[0]),
  });
  return [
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
        instanceCells.drawWhole(on);
      },
      isOn: () => instanceCells.isDrawnWhole,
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
        instanceCells.cutNothingOut(on);
      },
      isOn: () => instanceCells.isNothingCutOut,
    },
    {
      // A leaf's edge covers a part of each dot it crosses (smooth-edges.ts), and the graphics card
      // mixes there what is before with what is behind. This cuts it all or nothing, as it was
      // until 22 December 2026, to read what the mixing costs the phone.
      label: 'hard leaf edges',
      set(on) {
        instanceCells.cutLeavesHard(on);
      },
      isOn: () => instanceCells.areLeavesCutHard,
    },
    {
      label: 'hide ground',
      set(on) {
        terrain.tiles.visible = !on;
      },
    },
    {
      // What the ground's colouring costs: the ground as plain sand, with none of terrain-colour.glsl
      // worked out. What is left is its triangles.
      label: 'plain ground',
      set(on) {
        terrain.drawBare(on);
      },
    },
    {
      // What the sky costs: the dome in one flat colour (sky.frag.glsl's SKY_BARE).
      label: 'plain sky',
      set(on) {
        skyDome.material.defines.SKY_BARE = on ? '' : false;
        skyDome.material.needsUpdate = true;
      },
    },
    {
      // What the sun's shadows cost: none are cast, and no shader has a line about them (so every lit one is
      // built again; automatic quality, as it drops the shadows in play, leaves the shaders as they are).
      label: 'no shadows',
      set(on) {
        lights.skyLamp.castShadow = !on;
      },
      isOn: () => !lights.skyLamp.castShadow,
    },
    {
      // What it saves that the shadows are redrawn for every third of a degree the sun turns: with this
      // on they are redrawn for every twelfth, four to seven times a second, as they were. (And to
      // see whether the shadows now move in steps that show.)
      label: 'shadows redrawn finely',
      set(on) {
        lights.redrawShadowsFinely(on);
      },
      isOn: () => lights.redrawsShadowsFinely,
    },
  ];
}
