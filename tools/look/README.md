# Measuring the look

Tools for comparing our pictures with reference photographs by measurement, not by eye alone. `docs/LOOK.md`
("Colour, measured") says why, how a colour is measured and what the photographs measure; this says how to run
a pass. They were written for the first sitting of "The look, against references" (`docs/ROADMAP_HISTORY.md`).

They need the page built (`npm run build`), `ffmpeg` on the path (it reads the pictures), and the reference
photographs in `reference-photos/`, which each machine keeps for itself. They are run with `node`, as
`tools/assemble-site.ts` is. What they make goes wherever it is told: `node_modules/.cache/look/` is a good
place, since git ignores it and a run of the checks, which clears `review/`, leaves it alone.

## Which tool answers which question

Each tool's opening lines say how it is run and what misleads.

| The question | The tool |
|---|---|
| **Is it the same, or what has changed?** | |
| Do two builds draw the same pictures, dot for dot? What a tidying must prove | `same-pictures.ts` (on this machine's card, some 250 pictures in a minute) |
| Do two builds ask the same of the graphics card in every frame of a walk, a swim, a flight and a few leaps? What a change to what is made, sorted or picked out for a frame must prove, and no still can | `same-draws.ts` (some thirteen hundred frames in a minute, for it draws none) |
| Do two builds say the very same to the graphics card, every call with every number, shader and picture it is given; and is all they have built the same? What a change that only moves code about must prove (one that tells the card something else to the same end asks the tool above) | `same-calls.ts` (from the page's opening through 133 frames, in half a minute; it draws none) |
| What do the tests' views look like, before and after? | `npm run compare`, and not a tool here |
| **What does it look like?** | |
| What do the look's views show, in one build? | `draw-views.ts`; the views are in `look-views.ts`, in groups: `colour`, `evening`, `weather`, `underWater`, `ground`, `reef`, `seaFloor`, `waterDepth`, `steepFloor`, `pairs`, `flyRound`, `ripples`, `nightSky` |
| How does our view stand beside the photograph it is matched to? | `pair-sheets.ts`, one sheet a pair |
| How does one plant of a kind stand beside its photographs, from the distances it is judged at? | `plant-bench.ts`; the kinds are in `plant-benches.ts` |
| Is a thing the same far off as near, and how does the one become the other? | `walk-up.ts`: a picture every half metre on one sheet. What changes by degrees in a shader does not show in `walk-changes.ts`, nor in stills at chosen distances |
| **How do its colours measure?** | |
| Do our materials have the photographs' colours? | `colour-board.ts`, on a board (`boards/*.json`: materials, and the parts of photographs and of our views that show each) |
| Is a material busier than the photographs have it? | `busyness.ts`, on a board |
| How green are the leaves in a picture, and how light beside its sand? | `leaf-colour.ts`; with `--fifths`, a part's dots from dark to light |
| What is this colour in OKLCH, and what is it moved by so much? | `colour.ts` |
| Which squares of a picture hold the material? | `contact-sheet.ts`: pictures on one sheet under a lettered grid |
| **What does it do in motion?** | |
| What does the player see as he wades or swims? | `wade.ts`: frame by frame, joined into a clip |
| How does the image under the water flow and wobble, in degrees a second? | `wade-flow.ts`, from `wade.ts`'s frames of a measuring build |
| What does a step swap at once, how much of the picture does it change, and which kinds? | `walk-changes.ts` |
| What blinks or leaps in play? | `blinks.ts`: sixty frames a second along a path on this machine's card, each held against those round it. Hold a build against another on the same paths |
| **What does a frame cost?** | |
| How many triangles and draws, in all? | `frame-counts.ts`, with the debug panel's switches on if asked |
| Which kinds draw them, into which picture, and how many times over does each cover the screen? | `frame-by-kind.ts` |
| How long does the program take over a frame, and in which functions? | `program-time.ts`: build against build, and not what a frame costs the phone |
| How long is the start, what takes it, and how long does the page stand still? | `start-time.ts`: `--against` opens other builds in turns with the first (`docs/research/the-start.md`) |
| How long does this machine's card take over a frame, build against build? | `card-time.ts`: which way a change goes and whether it is large, not what the phone will show. `--larger 3` draws three times the dots each way: a desktop's card colours a phone's few in no time, and what a shader costs shows only so. Needs an NVIDIA card (it asks `nvidia-smi` for the memory's clock) |
| How many instructions is a shader, how many numbers does it hold at once, and which are made early and used late? | `shader-registers.ts` (`docs/DECISIONS.md`, 265). Needs an NVIDIA card |
| **Does anything stand wrong?** | |
| Does a plant stand through another? | `standing-count.ts`: none is the bar |
| Does a coral show its open underside in the water? | `coral-feet.ts`; `--worst 5` says where the worst are |

What they share: `island-page.ts` opens a build, in software or on the card, and makes views of spots;
`debug-panel.ts` sets the panel's switches and sliders; `read-picture.ts`, `picture-parts.ts` and `oklch.ts`
measure pictures; `board.ts` reads a board; `page-picture.ts` lays out a sheet.

## A pass

Draw our views from the working files, and once from the build the branch left `main` at, for a "before" (the
checks keep that build; its file is named for its commit):

```
node tools/look/draw-views.ts node_modules/.cache/look/now
```

```
node tools/look/draw-views.ts node_modules/.cache/look/before --page node_modules/.cache/reference-builds/<commit>.html
```

Measure the board, change a colour, build, draw and measure again:

```
node tools/look/colour-board.ts tools/look/boards/colours.json node_modules/.cache/look/colour-board.png --now node_modules/.cache/look/now --before node_modules/.cache/look/before
```

The views from under water are a group of their own, with a board of their own:

```
node tools/look/draw-views.ts node_modules/.cache/look/under-water --group underWater
```

```
node tools/look/colour-board.ts tools/look/boards/under-water.json node_modules/.cache/look/under-water-board.png --now node_modules/.cache/look/under-water
```

The ground has a group of views and a board too (`--group ground`, `boards/ground.json`): the floor of the
grove, gravel, litter and low plants. The corals and the reef's floor close to are the group `reef` (the
under-water board measures coral from them), and the night sky the group `nightSky`, which has no board: a
photograph of the night is never what the eye saw. The sea floor itself is the group `seaFloor`, from a
swimmer's eye in a dozen places of the lagoon and the ocean's reef and from straight above, with the board
`boards/sea-floor.json` (sand, rock under turf, coralline crust, rubble); it draws on the `reef` group and on
`under-down-at-sand` too. Two more groups have no board: `waterDepth`, how the water hides its floor with
depth (out over a pool, across the lagoon from a low eye, a coral head and the reef flat from above), and
`steepFloor`, the drop-off's face and the walls of the reef's pools.

## The pairs and the fly-round

Small pictures from poses chosen for them hid what Ryan found by flying about at full size. So a pass at the
water or at its floor ends with two sets drawn as large as he sees the game, and looked at so.

The pairs (`--group pairs`, `boards/pairs.json`): eight of our views, each beside the photograph it is matched
to, one sheet a pair:

```
node tools/look/draw-views.ts node_modules/.cache/look/pairs --group pairs --size 1600x900
```

```
node tools/look/pair-sheets.ts tools/look/boards/pairs.json node_modules/.cache/look/pairs node_modules/.cache/look/pair-sheets
```

The fly-round (`--group flyRound`): twelve spots from 5 to 40 m up, each at noon, at dusk and under cloud.
Look at them one at a time, with a part enlarged wherever something looks odd: a contact sheet of them is too
small to show a seam or a stepped edge.

```
node tools/look/draw-views.ts node_modules/.cache/look/fly-round --group flyRound --size 1600x900
```

A still cannot show one thing sliding over another: rocks once slid over the ground under the water, and no
picture here showed it. `--later 0.6` draws each view a second time, that many seconds on; lay the two side by
side, or take their difference (`ffmpeg ... blend=all_mode=difference`): what stands on the floor and the
floor's own markings must move together, and with the surface's bend set to nought for one build (`BENDS`,
`src/sea/water-colour/what-is-behind.glsl`) must not move at all.

A board's figure for a row is the average of its photographs. Where they differ in kind (the sea at sunset
under storm cloud, in a pink calm, under an orange sky) the average is a colour none of them has, and the
row cannot steer: measure it photograph by photograph (`picture-parts.ts`) before acting on it.

The same pairs of frames measure how busy the water is: the mean difference between a view and itself a tenth
of a second on (`--later 0.1`), with one thing switched off at a time in a scratch copy of the code (the
wobble, the net of light), says how much of what moves is each one's (`docs/ROADMAP_HISTORY.md`, "After the
weekend"). It measures change, not comfort: that is the phone's to say.

### What moves as the eye moves

All of that holds the eye still, and so it missed what turned Ryan's stomach: wading and swimming through
the shallows (`docs/ROADMAP_HISTORY.md`, "Wading made him queasy"). A slow sway of much of the view counts for
little in a frame-to-frame difference and for most in a stomach; and an eye that moves through the ripples,
or rises on a wave, moves everything under the water in ways no still eye sees. `wade.ts` draws what the
player sees as the keys walk him through the water, a frame at a time on the page's stepped clock, and joins
the frames into a clip that plays at full speed:

```
node tools/look/wade.ts node_modules/.cache/look/wade --walk lagoon-swim --seconds 3
```

`--switches "steady eye"` turns on switches of the debug panel by their labels, and `--levels "ripples
bend=0,smeared by ripples=0"` sets its sliders by theirs. The walks are
named in the tool: wading the lagoon's shore and the ocean beach's swash, and swimming the lagoon's shelf
and the reef flat, where the eye is half a metre over the water. A clip shows motion; whether it is easy on
the eye is his to say, in a full screen on the desktop and on the phone.

`wade-flow.ts` puts a figure on it: how the image of what is under the water moves at each spot of the
screen (its flow), and how much that changes from frame to frame (its wobble), in degrees a second. It reads
frames drawn from a *measuring build*: a scratch copy of the code (`git worktree add --detach <folder>
HEAD`, with `node_modules` linked into it) in which three things are changed and `npx vite build` run:

1. `src/sea/water-as-fog.ts`, in `SEEN_THROUGH_WATER`, straight after the fog is mixed into the colour of an
   eye in air: every thing is coloured by where in the world it lies, a metre to a round of colour.

   ```glsl
   vec3 fromEyeInWorld = ( vec4( vPlaceFromEye.xyz, 0.0 ) * viewMatrix ).xyz;
   vec3 eyeInWorld = - ( vec4( viewMatrix[ 3 ].xyz, 0.0 ) * viewMatrix ).xyz;
   gl_FragColor.rgb = vec3( fract( eyeInWorld.xz + fromEyeInWorld.xz ), 0.0 );
   ```

2. `src/sea/water.frag.glsl`, as the last line of `colourTheWater`: the surface shows only what it reads from behind
   itself, and marks itself in blue.

   ```glsl
   if (uPictureDrawn > 0.5) gl_FragColor = vec4(behind.rg, 1.0, 1.0);
   ```

3. `index.html`: the canvas's `filter` taken out, and `#glare` given `display: none`. They
   change the colours the measure reads.
4. The ground shows, dot by dot, another point than the one its triangle has for it
   (`ground-colour/point-shown.glsl`), and that is the point to colour it by: in
   `terrain-declarations.glsl`, `#define SHOWS_ANOTHER_PLACE` and `vec2 placeShownInstead = vec2(0.0);`; in
   `point-shown.glsl`, `placeShownInstead = xz;` straight after `xz` is set; and in the first edit,
   `placeShown = placeShownInstead;` under `#ifdef SHOWS_ANOTHER_PLACE` before the colour is written.

With `--truth`, `wade.ts` also records, for spots of every tenth frame, the point of the floor that the law
of refraction shows there through a flat, still sea (the eye's line bent at the surface and followed down
to the ground), and `wade-flow.ts` then says how far the picture lies from it, in degrees on the screen.
Draw such a walk with `--levels "ripples bend=0,smeared by ripples=0"`: the ripples' work is not the law's.

```
node tools/look/wade.ts <frames> --page <the measuring build's dist/index.html> --walk reef-swim --size 960x540 --no-clip
```

```
node tools/look/wade-flow.ts <frames>
```

(Beside a level floor, look at what stands on it and at a steep wall, from a few spots a metre apart: on 26
November 2026 the walks' measures, all over level sand, were good, and Ryan found at once that the floor
moved against the coral heads and that rock crawled on the reef's walls. And what a frame costs to hand to
the graphics card is counted by `frame-counts.ts`, the picture, the shadows and the screen together.)

Draw each walk as it is and with each switch on, and one with nothing bent or raised and a steady eye, which
gives the floor's own unevenness and the measure's blur (0.2 to 0.4 degrees a second): the differences say
whose the wobble is. On 26 November 2026 they said it was the eye's own rise and fall, a step's bob and a
wave ridden, far more than the ripples' bending, which arithmetic had made the most of it. The figure is how
much moves, not how it feels: his eyes decide, and the switches are for that.

To see whether what is seen through the water lies where the screen's own drawing has it (at a waterline, at
the edge of a wave's run up a beach), paint stripes across the ground in a scratch copy of the code, a line
at the end of `terrain-colour.glsl` that darkens every other half metre of `xz.x + xz.y`: a stripe must run
unbroken across the water's edge, bent there and not stepped. A seam along the lagoon's shore was found and
its mending proved so; sand has no markings bold enough to show it.

The sand's ripples have a group of their own, `ripples`: straight down from 3 m in every quarter of the atoll,
and from 6 m at dusk. A fault in them shows only from above and enlarged, and best of all in their picture
drawn by itself, lit from one side and tiled, which is where to look first.

To move a colour of ours by a measured amount (here: seven tenths of its saturation, ten degrees towards green,
a little lighter), and get it back as the code writes it:

```
node tools/look/colour.ts move 0.07 0.36 0.84 0.05 0.7 -10
```

To see whether a material is busier than the photographs have it:

```
node tools/look/busyness.ts tools/look/boards/busyness.json --now node_modules/.cache/look/now
```

To add a material to a board, or a photograph to a material, lay the pictures under a grid and read off the
squares that hold the material and nothing else:

```
node tools/look/contact-sheet.ts node_modules/.cache/look/sheet.png reference-photos/coral/*.jpg --across 4 --cell 470
```

Two things to mind. A board's figure is only as good as its parts: before a figure is acted on, lay the views
it names under the grid and see that each part holds the material the row is called, at the distance it says
(for two sittings a row called "coral within a few metres" lay on heads ten metres off). And compare a run
with a run of the same views: one page draws them in turn, and a view drawn after other views can differ by a
hair from the same view drawn alone (the sky turns with the day, and the day is hurried on from the last view's).

## To keep in mind

- **A still taken after the clock has jumped shows foam that is not there in play.** What lies on the sea is remembered from frame to
  frame, and after a jump it is guessed (`leftByWavesGoneBy` in `src/sea/foam-picture.frag.glsl`): pale veils hang on a wave's face.
  Play some seconds up to the moment before judging foam (24 December 2026).
- **The figures are to steer by, not to hit.** A photograph's exposure and white balance are its own, and a
  part of ours is never quite the same thing as a part of theirs. Several photographs from different cameras
  for each material, and a look at the pictures themselves after every change.
- **A part is named by where it lies in its picture.** Move a view's pose, or what stands in front of it, and
  every board that names a part of that view must be looked over again on a contact sheet.
- **One material to a part.** A blade of grass across a patch of sand turns its colour and doubles its spread.
- **The pictures come from the software renderer**, as the tests' do: stills and colour can be trusted, motion
  and frame rate cannot. And the phone shows Adaptive colour, which deepens everything, photographs included.
- **Pictures to be compared are drawn one run at a time.** Two or three runs of the page at once, on one
  machine, gave pictures whose shadows differed from the same build's drawn alone (softer, and a tree's shade
  lying where it had not: 8 December 2026, the trees' feet): a blind round would have judged the shadows.
- **Natural light under water.** A flash puts back the red that water takes away: `SOURCES.md` in each folder
  of photographs says which were lit by one.
