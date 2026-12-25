# Code standards

Agreed with Ryan before the refactor began. They apply to everything in the repository.

## What we are after

1. Simple, clear and very readable.
2. Brief, where that does not cost clarity.
3. Self-documenting. Comments only where they earn their place.
4. No global variables. Dependencies are passed in.
5. Directories, files and names that are easy to follow.

## Structure

- One folder per subject (`sea`, `sky`, `world`, ...). One idea per file. A file that passes about 300 lines is
  probably two ideas.
- Files are kebab-case and named for what they hold: `lagoon-shore-waves.ts`, not `band.ts` or `38_water.js`.
  No number prefixes: order comes from imports.
- A shader lives beside the feature that uses it. Chunks used by several features live in `src/shaders/shared/`.
- Tests and tools live in `tests/` and `tools/`, never beside source.

## Dependencies

Each system is a factory. It receives exactly what it uses and returns what the rest of the program may call.
`main.ts` creates the systems and wires them together. There is no injection framework.

```ts
export function createSea({ scene, uniforms, island }: SeaDependencies): Sea {
  const farSea = createFarSea(uniforms);
  const waveMesh = createWaveMesh(uniforms, island);
  scene.add(farSea, waveMesh.group);

  return {
    update(frame) {
      farSea.position.set(frame.player.x, SEA_LEVEL, frame.player.z);
      waveMesh.showSectorsInView(frame.camera);
    },
  };
}
```

- No module-level mutable state. Two calls to a factory give two independent systems.
- Fixed configuration may be an imported constant. Anything that changes at run time is passed in.
- A system asks for the narrowest thing it needs: the wind's strength, not the whole weather system.
- What a frame is drawn for is told to every system as one object, the `Moment` (`src/core/moment.ts`): each asks for the
  fields it reads (`Pick<Moment, 'dt' | 'daylight'>`), and only a system told something else has an interface of its own.
- Debug hooks are one module that receives the systems. Nothing reaches for `window`.

## Names

- Say what the thing is: `whitecapFoam`, `stillWaterDepth`, `secondsSinceCrest`. Not `wD`, `sandD`, `lw.x`.
- Short names are fine for local maths over a few lines: `x`, `z`, `t`, `i`.
- Units are metres, seconds and radians. A name carries a unit only when it differs: `windKmPerHour`.
- `camelCase` for values and functions, `PascalCase` for types, `UPPER_SNAKE_CASE` for true constants.
- In shaders: uniforms start with `u`, varyings with `v`; everything else follows the rules above.

## Functions and data

- Functions and plain objects first. A class only where state and behaviour truly belong together.
- Small functions, early returns, no flags that switch a function between two jobs.
- Merge two pieces of code only when they are the same idea. Three similar lines beat a helper that needs options.
- Strict TypeScript. No `any`, no non-null `!` without a reason on the same line.
- Fail loudly at start-up (a missing shader chunk, a bad config). No silent fallbacks.

## Numbers

The scene holds hundreds of numbers tuned by eye. One a person might want to retune gets a name and lives in its
system's config. Pure maths constants stay inline.

```ts
export const whitecapConfig = {
  windAtOnset: 0.74,
  crestSpacing: [14, 10.5],
  crestHeight: { openSea: 0.6, lagoon: 0.2, reefFlat: 0.15 },
};
```

In a shader the same numbers are named `const` values at the top of the chunk, or come in as uniforms or defines
written from the config. Text substitution into shader source (`{{NAME}}`) is not carried over.

## Comments

- Write the code so that it needs none. Then add the ones that say **why**: a lesson from the phone, a number that
  looks arbitrary and is not, a constraint that is not visible from here.
- Never a comment that restates the code, records who asked for a change, or tells the story of how the code got
  this way. That belongs in the commit message or `docs/HISTORY.md`.

## Agreed exceptions

- **Shader maths tuned by eye keeps short "why" comments.** The code cannot say why foam starts at 0.85 m of depth.
- **The phone's rules beat tidiness.** Water vertex shaders stay branch-free with no `out` parameters
  (`docs/DEVICE_NOTES.md`). A lint check enforces this; it does not rest on comments.
- **Per-frame code allocates nothing.** It reuses vectors and arrays even where that reads a little worse.

## Shaders

- **One owner for each effect.** A thing the eye sees is drawn by one piece of code, and the file that owns it
  says so at its head. What the water does to the look of what is under it, for an eye above the sea, is the
  sea's surface's (`shaders/shared/water-veil.glsl`); for an eye under water it is the fog's
  (`through-water.glsl`); the light that reaches a thing is the thing's (`light-under-sea.glsl`). Before a
  second way of drawing an effect is added, every rule that draws it already is found, by searching for the
  effect and not by reading the file in hand, and the change's notes list them and say what becomes of each.
  The old rules are taken out, not switched off; where two must stand for a while, one function says which is
  in force and both ask it. (On 20 November 2026 the surface was given a way to bend what is under it while
  two older rules, in two other files, still moved the ground and its markings: rocks slid over the ground.)

- **A shader of our own that draws onto the screen ends with `onTheScreen`**, once (`shaders/shared/on-the-screen.glsl`):
  `addedOnTheScreen` where it adds light to what is behind it, `multipliedOnTheScreen` where it shades it. One that
  draws into a picture to be read later has none of them. three.js's own materials get it with their fog. Without it
  a thing is paler and greyer than all that stands round it.
- One statement per line, one declaration per line. Name intermediate values instead of nesting.
- Laid out like the TypeScript: spaces round operators, two-space indent, a blank line between functions and
  between the stages of a long one, a digit on both sides of a decimal point (`0.5`, `2.0`).
- A chunk states at its top what it draws and what it needs from outside (uniforms, defines, other chunks).
- A number a person might retune is a named `const` at the top of its chunk, or a define written from the
  system's config. A number used once in a tuned formula may stay beside the comment that says what it does.
- Making a shader readable never changes its maths: an expression is split into named values only where it
  is already grouped that way, and a texture read stays on the side of a branch it was on.
- A formula needed by both shader and program is written once and generated for the other side.

## Tooling

- Prettier formats; ESLint with the strict TypeScript rules lints. Neither is argued with in review.
- `npm run unused` lists files, exports and packages that nothing uses, and `npm run repeated` lines written twice.
  Neither is one of the checks: they are looked at when a piece of work is tidied. A file that is only read by
  other tools, and never run by hand, is named in `knip.json`, or it is taken for a tool.
- Checks run in GitHub Actions on every branch: types, lint, build, shader compile, the wave model's mirror test,
  and every reference view drawn without an error. A branch is ready when they pass and its changes have been
  reviewed against the last merged build (`npm run compare`).

## Commits and branches

- One step of the plan per branch. A commit either leaves every picture unchanged or changes them on purpose.
- The message says what changed and why in plain words.
- Ryan merges.
