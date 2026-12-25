# Tropical Island Survival

An explorable coral atoll that runs in a phone browser as one HTML page (three.js, hand-written shaders).
It began as a scene called "Lagoon" and is becoming a survival game in the spirit of The Long Dark and Green Hell.
Ryan directs it and judges it on his phone; Claude writes it.

## Where things stand

- `src/` is the build, all of it TypeScript under the code standards, one folder for each subject. `main.ts`
  builds every system and runs the frame loop. Each kind of thing that is placed draws from a random stream of
  its own, by name, so changing one never moves another and the order they are built in moves nothing. (That
  order still decides which of two things three.js draws first where nothing else does.)
- The rebuild around Vite and TypeScript matched build 78 to the pixel. **That build is now a stepping stone:
  the aim is to simplify and improve on it.** A refactor leaves every picture as it was; an improvement changes
  pictures on purpose and is shown before and after. Take care not to lose what has been gained, and do not let
  that care hold back what comes next.
- The waves are being rebuilt in passes (`docs/ROADMAP_HISTORY.md`, "The breaking wave, rebuilt"). They read the sea floor from two pictures made at
  start-up (`src/sea/sea-floor-pictures.ts`), not from a formula of their own, and their sizes and timing are
  written once for shader and program (`src/sea/wave-timing/timing.glsl`). Two swells run: a groundswell that is
  no wind's and breaks on the reef, and a windswell that follows the wind (`src/sea/sea-state.ts`); on them the wind raises a chop, eight short trains that move the meshes, the lagoon's among them by its shortest trains (`src/sea/chop.ts`, `src/sea/lagoon-mesh.ts`; 255, 267); only the far sea is a flat sheet. Along a crest
  a mesh of its own is the sea, with the lip and the white water it throws up (`src/sea/breaker.ts`), in any shape from soft to
  heavy by one number (`heavinessOf` in `timing.glsl`; 130), how it stands along its crest worked out once a frame in a small picture (`src/sea/crest-state-picture.ts`; 265), and the
  sea's mesh leaves that strip out; the ocean's beaches have a second such strip at the shore's size, by the same shader (`onShore`; 139 to 142); the ripples on its face go with the water, up and out with the lip
  (`src/sea/breaker-shapes-picture.ts`; `docs/DECISIONS.md`, 73); a cloud of puffs that end in drops stands on the white
  water and hangs along the lip's edge (`src/sea/surf-cloud.vert.glsl`), and both are lit by one picture of billows
  (`src/sea/billows.glsl`; 74 to 88, and `docs/ROADMAP_HISTORY.md` has what ties the wave to one swell); and the foam lying on the sea is a picture made each frame from the last one
  (`src/sea/foam-picture.ts`; `docs/DECISIONS.md`, 69 to 72). On the ocean's beach the thin sheet each wave throws up the sand, its froth and
  the wet sand are the sand's to draw, not the sea's, from a picture of the shore made each frame (`src/sea/swash-picture.ts`,
  `src/world/swash-on-sand.glsl`; 111 to 113). All water is coloured by one rule, how much of it the eye looks through
  (`src/sea/water.frag.glsl`, which is the order of its parts, each a file of `src/sea/water-colour/`; the colour is light the water has let by, and not a paint: 105;
  what the sea costs the phone is in `docs/DEVICE_NOTES.md`). The sea is solid and drawn before the land, or after it where plants stand before the eye (`src/sea/sea-drawn-when.ts`; 162), and then only across the part of the view
  that the card says it shows in (`src/sea/sea-in-view.ts`; 210), and its shader
  holds only what the eye can meet now (`suit` in `src/sea/water-materials.ts`; 120, 121, 164). Its ripples, on the open sea and on a wave's face alike, are one picture made at start-up of
  the waves a real wind raises, read at four sizes and changing as it goes (89 to 96, 104);
  a ripple is dark or bright by which way it faces and by nothing else, and how the sky lies on it goes by the depth under it (258, 259). What the shader reads early and uses late, every dot pays for (265).
- For an eye above the sea, everything the water does to the look of what is under it is the sea's surface's to
  draw, and nothing else's: what is under the sea is drawn first into a picture, each thing with its depth
  beside its colour and on the line it seems to lie on through a flat surface, further off at its own depth
  (`src/sea/under-water-picture.ts`, `src/shaders/shared/raised-through-surface.glsl`; the ground, whose
  corners are far apart, finds dot by dot the point it shows, `seen-through-surface.glsl`; what the surface
  always covers is drawn into that picture alone, `src/sea/sea-reach.ts`), and the surface reads it
  bent by its ripples, and greys and hides each thing by that thing's own depth
  (`src/shaders/shared/water-veil.glsl`). That picture's dots are large, a stride of the floor from a beach: whatever is
  finer than a dot goes by degrees, or it crawls (`docs/DECISIONS.md`, 110). A thing's own shader
  draws only the light that reaches it (`src/shaders/shared/light-under-sea.glsl`).
- The ground is drawn in tiles, and coloured by one long shader: `src/world/terrain-colour.glsl` is the order it goes
  in, and each part, with its numbers, is a file of `src/world/ground-colour/`. It reads pictures made at start-up
  wherever it once worked a formula out for every dot: its noise and random numbers, the shore, the reef's cover, the
  turf's patterns (`src/world/terrain-declarations.glsl`). The islet's ground is coral sand from shore to shore; stones, the
  trees' litter and creepers are pictures of the real things laid over it (`src/world/ground-tiles/`), by the
  land's broad patterns and a map of what stands over each spot (`src/world/tree-cover-map.ts`). The sea's
  floor is sand, rubble and rock by how much of each belongs in a place; the rock is a picture of reef
  pavement that the sand floods to a level (`src/world/sea-bed/`), and ground too steep for sand to lie on is
  bare rock. The dark where a nut, a log or a trunk touches the ground is a mesh of cards, one draw for them all
  (`src/world/touch-shades/`; `docs/DECISIONS.md`, 100). The pictures laid over the sand, the tide's wrack among them (249), and the sea bed's are the layers of one picture
  (`src/world/ground-tile-layers.ts`), which keeps the ground's shader to the 13 pictures the phone allows. One
  lamp lights the scene, the sun's by day and the moon's by night (`src/sky/lights.ts`), and every lit shader
  reads its shadows by three.js's lines changed in five ways, three of them for the phone's graphics driver
  (`src/core/shadow-reading.ts`); that picture holds two drawings of the shadows, so that they creep with the sun and never leap (`src/sky/creeping-shadows.ts`; 244); a full moon rises as
  the sun sets and crosses the sky through the night, among stars that are points, the bright ones in their
  real places, turning about the pole (`src/sky/stars.ts`).
- The land's plants stand in belts that follow the shores, as a real atoll islet's do: creepers on the back of
  the beach, a hedge the salt cuts into a ramp where the sea beats hardest, its young in a skirt at its feet,
  a belt of silver heliotrope and pandanus, a grove of tall pale-trunked trees east of home, a fringe at the
  lagoon. A spot knows its belt by
  how far it lies behind the back of each beach (`src/world/islet-zones.ts`), each kind has its rule, and stands in groups by one more
  (`gathers` in `plants-config.ts`; `docs/DECISIONS.md`, 226 to 230)
  (`src/world/plants/kinds/`, a file for each kind, its rule and its look; `src/world/plants/plants.ts` has their order), every plant asks one register for room, the largest first, so that none
  stands through another (`src/world/standing-room.ts`; `tools/look/standing-count.ts` counts what breaks its
  rule, and none is the bar: a crown's reach is measured from its model, so a change to a crown is counted
  after), and `docs/ISLET.md` has what grows where, what it gave the people who
  lived on it, and what to build next. Realism is where the plants start, and not a law. Each kind is being
  brought to photographs of the real plant, the ones a player comes nearest first (`docs/ROADMAP_HISTORY.md`, "The
  plants against photographs"): its leaves, flowers and bark are cut from photographs that may be shipped
  (`tools/plant-pictures/`; public domain or attribution only, named in `CREDITS.md`), which the page reads
  before it builds anything (`src/world/plants/photographs.ts`); what a rule builds badly may be a scan of
  the real thing cut down to a twelfth of its triangles, as driftwood is (`tools/scans/`,
  `src/world/plants/scans.ts`; `docs/DECISIONS.md`, 46); a kind seen at arm's length has a finer shape
  for the few of it near the eye (`hasCloseUp` in `plant-shape.ts`, `src/world/near-instances.ts`); every
  tree's trunk and limbs are laid by one builder (`src/world/plants/tree-frames.ts`), its roots ridges of
  its trunk's own skin (`docs/DECISIONS.md`, 48); a palm's foot is a band of root stubs from a photograph
  (`src/world/plants/root-stubs.ts`; `docs/DECISIONS.md`, 49, has what was tried against the clear line
  where other wood meets the ground); a tussock's blades wear scans of real blades that say what a dot
  is made of, each grass giving them its own colours; the nearest tussocks stand as their blades alone,
  and a tuft's card is a picture of that same tussock, so that far is made from near and not beside it
  (`grass-blades.ts`, `grass-pictures.ts`; `docs/DECISIONS.md`, 50); and
  `tools/look/plant-bench.ts` draws one plant of a kind beside its photographs from the distances it is
  judged at. "Better than it was" is not the bar: a kind is gone through by a fault list (repetition, seams,
  floating, clipping, popping, jagged edges, flat light, no thickness, straightness, scale), at a desktop's
  size as well as the phone's, and by a fresh helper shown only the photographs and our pictures
  (`docs/ROADMAP_HISTORY.md`, "Ryan's notes on the first sitting"). What is drawn finer near the eye must be the
  same plant as what is drawn further off, and must come and go by degrees, never at once: a square
  of plants changes shape, and comes and goes, through a stipple over three metres
  (`src/world/dissolving.ts`), and a tree or a shrub by itself in half a second; what is drawn for the nearest of a kind grows by how far its pool
  reaches (`src/world/near-instances.ts`); beyond where a bush is shown as itself it stands as a mound
  (`src/world/plants/far-shapes.ts`), and a tall tree from 62 m is pairs of its own sprigs (`docs/DECISIONS.md`, 99). A still cannot show a swap: what a step changes at once is
  measured by walking the eye (`tools/look/walk-changes.ts`), and what changes by degrees is looked at in a walk up to the thing, a picture every half metre (`tools/look/walk-up.ts`), and what flickers or leaps is found by playing the island (`tools/look/blinks.ts`; 237): five pairs of stills passed a grass whose far
  mound turned into another plant at five paces. A kind's green is
  set from what its photographs measure (`tools/look/leaf-colour.ts`; `docs/LOOK.md`, "Leaves against
  photographs"). What is drawn by the hundred has its
  corners shared, its cards cut to their leaves, and stands in small squares, and of the nearest things only
  those in view are drawn (`docs/DECISIONS.md`, 51); trees, palms' crowns, shrubs, trunks and rocks, which stand further apart, are drawn one
  by one, each in the shape for its own distance (`src/world/gathered-instances.ts`; 126, 127, 163); squares out of reach are hidden by the block, for three.js
  goes through every object in the scene at every drawing (58); a plant's room is still measured by its cards uncut, so
  that cutting them moves nothing. What a frame draws is counted kind by kind (`tools/look/frame-by-kind.ts`),
  builds are timed against each other on this machine's own card (`tools/look/card-time.ts`), and a saving is
  kept where a fresh helper, shown a build with it and one without from the same views (the build's stamp
  cut off, the sides shuffled), cannot pick the cheaper; where it can, the cheaper shape is mended first
  (`docs/ROADMAP_HISTORY.md`, "The fourth sitting"). A finer shape added near the eye is put to the same helper the
  other way about, and kept only where it is picked over what it replaces: critics' words alone rebuilt a
  fallen frond three times before a blind choice of five pairs took it out (`docs/DECISIONS.md`, 43).
- Every stone is carved ahead of time from a recipe (`tools/rocks/`; `src/world/rocks/shapes/`), near shape and far from one set of corners, with the sky
  each corner sees baked in; sand laps up its foot by the ground's own height (`docs/DECISIONS.md`, 231).
- One wind moves every palm, tree, shrub and tuft (`src/world/plants/wind-in-plants.ts`; 247), and wood is stiff: a bough turns as one piece about its joint (`src/world/plants/boughs.ts`; 253). What lives here belongs to an atoll:
  white terns and black noddies that roost in the palms at dusk, ghost crabs, a green turtle, chromis over the corals (`src/life/`; 250, 251).
- The player has no body to see yet, but the world is marked by him: prints in dry sand
  (`src/player/footprints.ts`; hollows cut from the ground's own triangles), a wake where he wades or swims (`src/sea/wake.ts`; its one shape,
  `src/shaders/shared/wake-shape.glsl`, gives the sea's surface its slope and the floor its light) and his own
  shadow (`src/player/body.ts`, `src/shaders/shared/own-shadow.glsl`), which is part of the sun's light as
  every shader that colours inside three.js's Lambert has it (`src/shaders/sunlight-under-water.ts`).
- A coral is known by its surface: a picture of real ones (`src/world/reef/coral-surface-picture.ts`) is read
  by the coral's shader, and each model says which surface it has. A coral head is one great boulder coral.
  Every coral is built of branches and moulded balls by one builder, which the crabs share
  (`src/world/moulded-mesh.ts`; `docs/DECISIONS.md`, 52). A coral is hollow underneath, so each is stood by its
  whole foot on the triangles that are drawn (`src/world/reef/reef-footing.ts`; `tools/look/coral-feet.ts` counts what hangs, and none is the bar).
  The corals that grow straight on the reef are one cover laid by patterns (`src/world/reef/coral-cover.ts`), and far off
  they are a few shapes that all kinds share. Turtle grass stands in beds that the ground shows as dark patches from afar,
  by lines written in the shader and in the program, which are changed together
  (`src/world/sea-plants/grass-beds.ts`; `docs/DECISIONS.md`, 97 and 98).
- To an eye under water, the water between it and a thing takes the thing's colour with distance, red first
  (`src/shaders/shared/through-water.glsl`). Every material gets that from three.js's fog, which has a second
  case for it (`src/sea/water-as-fog.ts`: the same place writes each thing's depth into the picture above); the
  surface from below is a window of sky and a mirror beyond it
  (`seenFromUnderWater` in `src/sea/water-colour/functions/from-under-water.glsl`); `src/sea/under-water.ts` owns what hangs in the water,
  but for the bubbles a breaking wave drives down, which are the spray's (`src/sea/bubble-plumes.ts`).
- The refactor is finished (`docs/REFACTOR_PLAN.md` is its record). What comes next, in the order agreed, is in
  `docs/ROADMAP.md`. Read all of it before starting work (it is short): where things stand, what to do first, what
  is open. How each thing came about is in `docs/ROADMAP_HISTORY.md`, by section.
- Build 78, the last build made before this repository existed, is at the git tag `build-78`, in the folder
  `legacy/` there. Nothing in the repository uses it.

## How we work with Ryan

- **The phone is the judge, and for what turns the stomach a full screen on the desktop:** the larger view is
  the harder test. The test renderer is software GL at under one frame a second. It can show a still
  picture and catch shader errors; it cannot show motion or frame rate. Say plainly what only the phone can confirm.
  The frame rate shows in the corner of the screen. The debug panel (hold the corner button) reports it too, with
  the program's time for a frame, the draws and triangles, where the eye is and how deep the floor is under it. Its `fly` switch (or F) lets the stick move the
  eye the way it looks, over land and sea, to look at anything from anywhere: Space and C go up and down, Shift
  goes fast, the wheel sets the pace, and a phone gets buttons for the same. Switched off, the player comes down
  where the eye was. `drain the sea` (or G) draws no water and marks the floor with lines of equal depth, a metre
  apart. A row of buttons flies the eye to the reef's places. To find where a slow frame goes, have Ryan read
  the frame rate with the panel's cost switches on, one at a time, or press its `record the frames` with one
  on, which keeps 24 s frame by frame and says what the late ones kept time with (`docs/DEVICE_NOTES.md`):
  the test renderer's timings have misled every time they were trusted. What can be trusted here: counts of
  what each frame
  draws, frame by frame with the day running (they found the shadows' picture drawn afresh on every frame,
  27 November 2026), and the browser's profiler for the program's own time (`docs/ROADMAP_HISTORY.md`, "The next
  performance pass").
- **Review goes in three steps.** Claude compares every change with the last merged build (`npm run compare`),
  looks at the pictures itself, and says which views changed, wanted or not; for a small change, and between
  passes at one thing, that is the whole review. Ryan looks at the before and after on the desktop
  (`review/index.html`). The phone signs off a batch of related work.
- **Match the references.** Ryan sends photos, phone screenshots and videos; they are kept in `reference-photos/`,
  which git ignores (videos of waves in `reference-photos/waves/`). The look rules and what each reference showed
  are in `docs/LOOK.md`. The aim is what a person's eye would see there, not a camera's picture of it: what is
  the camera's in a photograph is not matched, and nothing a camera adds is drawn. Colour is measured against the photos, not judged by eye alone (`docs/LOOK.md`,
  "Colour, measured"; the tools are in `tools/look/`). He often asks for several passes in a row at one thing.
  A pass at the water or its floor is judged at the size he sees the game, on the pairs (our view beside a
  photo from the same height and light) and the fly-round (from 5 to 40 m up, at noon, dusk and under cloud):
  small pictures from chosen poses at noon hid faults he found at once (`tools/look/README.md`).
- **Discuss first.** Architecture, structure and style changes are agreed before they are made.
- **He watches as the work is done.** His dev server shows the working files as they are saved: a shader left
  half changed, or coloured for a test, is on his screen at once. Say so before an experiment that will break
  the picture, and keep such states short.
- **Find the cause before mending.** Draw the thing by itself and look, before naming a cause from the code:
  on 20 November 2026 three causes named from reading were wrong, and each cost a round (`docs/ROADMAP_HISTORY.md`,
  "Why the passes went round in circles"). What moves is measured with the eye moving as the player's does
  (`tools/look/wade.ts`, `wade-flow.ts`): measured with the eye still, on 26 November, the wrong thing was
  softened; and measured over level sand alone, the same day, a floor that moved against the coral standing
  on it and rock that crawled on steep walls went unseen: look beside a thing and at a wall, from spots a
  metre apart. A fault that only the phone shows is drawn by itself on the phone, which answers in
  words: a page of tests the dev server serves (`tools/phone/`), what the debug panel reads back from
  the graphics card, and, for a fault that ends the page, the island run under one condition at a time
  with how far it got written where the next load reads it (`docs/DEVICE_NOTES.md`, "Shadows on the
  Pixel 10": five causes named from reading were wrong there, 27 to 30 November). Look up early whether
  others have met it on that device. A trial changes one thing, and keeps a picture that shows it did:
  two there did not do what their names said. And what a thing costs is measured from one spot in one
  run, with the island as it is recorded before and after: two recordings made minutes apart differed in
  place, view and weather as well as in the switch (6 December 2026; the panel's `record the shadows'
  costs in turn` does it so). A change to how something is drawn is made across the
  whole code, not in the file in hand (`docs/CODE_STANDARDS.md`, "One owner for each effect").
- **Ryan commits, merges and deploys.** Edit freely and run safe commands. By default leave the work uncommitted
  on a branch for him to review; commits, merges, pushes and anything destructive are his. For a long sitting he
  has each time, when asked in its plan, had milestones committed and pushed to a work branch, so that he can
  try them from the Pages preview on the phone: ask in each plan, and never merge into `main` or push to it.
  He merges in the same checkout the work is done in, and may leave it on `main`: look at which branch is
  checked out before every commit.
  Put each shell command you ask him to run in its own code block.
- **Installing is his too.** For a new package or system tool, say what is needed and why, give the command, and
  carry on with whatever does not need it.
- **When he steps away,** plan first and briefly; put in the plan the command that keeps his machine awake; on
  his return give one short report with a before-and-after sheet for each thing, what only the phone can say,
  and how to compare. A plan in several sittings is run one sitting at a time, with his notes between.
- **Hours.** Estimates given as a person would work have run to twice what the work took: give what such work
  has taken before, and never cut quality to meet a figure ("take as much time as you need to get a high
  quality").
- **The docs are the memory.** He works from the desktop, a laptop and the phone, with whichever agent is to
  hand: what a session learns that the next will need goes into `docs/ROADMAP.md` ("Where things stand",
  "What to do first"; finished work moves to the end of the history), `docs/LOOK.md`, `docs/DECISIONS.md` and here, before the session ends. The
  reference photographs are on his desktop only (`docs/reference-photos/README.md`).
- **Tests must earn their time.** The project is young and how fast we can iterate matters more than coverage.
  Add a test only where it catches what the existing ones cannot; do not add one for each piece of work.
- **Delegate when it pays.** Hand a piece of work to a smaller model (Opus, Sonnet) when the saving in time or
  usage is appreciable and there is no concern that quality would suffer. Otherwise do it yourself. For work on
  the look (agreed 19 November 2026): agents gather references and build what stands by itself to a written
  brief; Claude does every pass at a look, every change to the water's and the ground's shaders, the merging,
  and judges every picture Ryan is shown (`docs/ROADMAP_HISTORY.md`, "Who does what").
- **Reports are short and lead with the result.** One preview picture per visible change. He wants to understand
  what happened at a high level, not read a log.
- **Every build shows its number on screen**, so a screenshot proves which build is on the phone.

## Hard rules

These come from bugs that only appeared on Ryan's phone. Details: `docs/DEVICE_NOTES.md`.

- Vertex shaders that move water: no `out`/`inout` parameters, no loops, no arrays, no branching after the
  position is assembled, guarded `pow` and divisions, and a hard limit on how far a vertex may move.
- Water meshes carry `position` and nothing else.
- Read a mipmapped texture before a branch, never inside it.
- Name the shadows' picture to a shader by itself, never as three.js does, as a list of one picture: with the
  list, the phone's driver loses the graphics context within seconds once more than one shader reads shadows (a
  fault other three.js pages have there). `src/core/shadow-reading.ts` has every lit shader read them so, and
  `tools/three-patches-plugin.ts` changes the one line of three.js that needs.
- A fragment shader reads 13 pictures at most, the shadows' among them: Chrome holds the phone's driver to that,
  and from version 159 will not build a shader that reads more. The ground's comes nearest; a test fails at
  14 (`tests/shaders-compile.spec.ts`).
- A shader hands on 15 lots of four numbers from corner to dot at most (60 in all): from version 160 (January 2027)
  Chrome will not build one with more for the phone's card. The same test fails at 16.
- Whatever draws onto the screen ends its shader in `onTheScreen`, `addedOnTheScreen` or `multipliedOnTheScreen`
  (`src/shaders/shared/on-the-screen.glsl`): the whole picture's contrast and strength of colour are given there, and not by a
  filter the browser lays over the page. A picture that another shader reads does not.
- What corners read is drawn a frame ahead (`src/sea/crest-state-picture.ts`): a phone's card places a frame's corners while it
  colours the last frame's dots, and corners that wait for a picture of their own frame stop both.
- A picture or a shape may be read and changed until it is first drawn, and never after: the program's copy is let go once
  sent (`src/core/let-go-once-sent.ts`). What must go on reading one keeps its own copy, and a tool that reads shapes opens
  the page with `holdsEverything` (`tests/scene-page.ts`). A page that paints a canvas gets it from `src/core/canvas.ts`.
- What stands whole has no `discard` in its shader, and a frame changes as seldom as it can what it draws into: each is dear on a
  card that draws in tiles (`docs/research/rendering-on-phones.md`).
- Ask "and" and "or" with `&&` and `||`, never by gathering comparisons into a vector (`bvec`) and asking `all`
  or `any` of it: on the phone `all` says no to every point. (three.js 0.128's shadows asked so, and none showed
  there.)
- In a patched built-in material, use the shared camera uniform, not `cameraPosition`.
- The shape of the island is defined once and shared by shaders and program. So is anything else both need.
- The water shader knows the ground only as a formula, or a picture made from it (`src/sea/floor-height-picture.ts`);
  the ground is drawn as triangles. Within a hand's depth of the water's edge the two disagree, so the sand shader
  draws everything there.

## Code standards (full text: `docs/CODE_STANDARDS.md`)

- Simple, clear, very readable; concise where that costs no clarity.
- Self-documenting names. Comments say why, never what. Shader maths tuned by eye keeps short "why" comments.
- No global mutable state. Each system is a factory that receives what it uses and returns its `update`.
- Functions and plain data before classes. Strict TypeScript, no `any`.
- Files in kebab-case named for what they hold; shaders live beside the feature that uses them.
- Numbers a person might retune have names and live in that system's config.
- Per-frame code allocates nothing.

## Commands

Node 22, npm; once per machine: `npm ci` and `npx playwright install --only-shell chromium`. Cutting a video
into stills needs `ffmpeg`.

```
npm run dev        # dev server
npm run dev:phone  # the same, open to the phone on the home network: it prints a QR code to scan, and a
                   # second for the phone's own tests (tools/phone)
npm run check      # types, lint, build, tests: what GitHub runs on every branch (about three minutes; four
                   # on the first run after a merge, which draws the reference build's pictures)
npm run check:quick   # the same with a handful of the tests, for use while working (under a minute)
npm run compare    # builds, draws every view and writes review/index.html; `-- -g lagoon` for the views so named
npm run format     # let Prettier rewrite the files
npm run unused     # what is exported and used nowhere (knip); npm run repeated: what is written twice (jscpd)
npm run site       # the whole Pages site into site/, as GitHub publishes it
```

On Android 17 the phone's Chrome reaches the dev server only once it is allowed **Nearby devices** (Settings →
Apps → Chrome → Permissions; some builds call it Local network). Until then it shows `ERR_TOO_MANY_RETRIES`, and
nothing reaches the computer.

The tests fail on what is broken: a view that cannot be drawn, a page error, a shader that does not compile, a
control that changes nothing, a silent page, the wave model's two copies drifting apart.

What has changed is reported, not failed. Every view in `tests/reference-views.ts` is drawn from the working
files and from the reference build: the commit the branch left `main` at, which is the last one Ryan merged. It
is built once and its pictures drawn once, and both are kept in `node_modules/.cache/`. The run ends by listing
the pictures that differ and writing `review/index.html`: changed views first, each before and after and with
the differing pixels marked, pink where they differ clearly and blue where faintly (a shift of under a pixel
leaves many faint ones and nothing to see). The same run compares where every object in the scene is (animals are mostly out
of the pictures), the page after its controls are used, and the sound. `REFERENCE=<commit or tag> npm run
compare` compares with another commit. Run one check at a time: each run replaces `review/`. The reference build
is built with the working files' packages, so a run cannot compare across a change of packages.

GitHub publishes `main` to <https://ryan0.github.io/tropical-island-survival/>, every unmerged branch to
`preview/<branch>/` below it (`preview/` lists them). Its checks have no reference build to compare with, so
they catch only what is broken; a test that fails there is named on the run's own page.

## Conventions

- Metres, seconds, radians. Y is up. Still sea level is y = 0. The atoll's centre is the origin.
- `th = atan(z, x)` is the direction from the centre. Home is in the south (+z), on the ocean side.
- The swell comes from the south. The wind blows towards -x (it comes from the east).
- The wind is chosen and shown in km/h, 0 to 40; everything it moves goes by a strength from 0 to 1, made from the speed in one
  place (`src/sky/wind-speed.ts`): 0.33 is 9 km/h, 0.66 is 23, 1 is 40. Cloud cover is 0 (clear) to 1 (cloudy).

## Where to read more

| File | What it holds |
|---|---|
| `docs/REFACTOR_PLAN.md` | The refactor, finished: the layout, what each step did, the reference views |
| `docs/CODE_STANDARDS.md` | The agreed code standards with examples |
| `docs/DECISIONS.md` | Why the project is built the way it is |
| `docs/LOOK.md` | What it should look like, what was rejected and why; what the reference photos measure |
| `tools/look/README.md` | How to measure our pictures against the reference photos |
| `docs/ROADMAP.md` | Where things stand, what to do first, what is open, what waits for Ryan's word. Kept short |
| `docs/ROADMAP_HISTORY.md` | How each thing came about, sitting by sitting: what was tried, what the judges said. A finished piece's account goes at its end |
| `docs/research/` | Studies of 25 December 2026: how phones' graphics cards are best drawn to, whether another engine than three.js would serve us, how to test for phones we do not have |
| `tools/phone/README.md` | Having the phone measured by one tap, or over a cable |
| `docs/REEF.md` | What belongs in each region of the reef and lagoon, from research; the order of the reef's redesign; what a tide would take |
| `docs/ISLET.md` | What grows in each belt of the land, from research; where each kind of plant stands and what it gave; what to build next |
| `docs/study/` | The study of 7 December 2026: free models and textures for our kinds, each licence read at its source, and how each species grows and varies |
| `docs/DEVICE_NOTES.md` | What the phone taught us about shaders |
| `docs/HISTORY.md` | Notes from builds 26-78: what changed and why |
| `CREDITS.md` | Whose photographs the plants' leaves and bark are cut from, and whose scans the driftwood is cut down from (written by `tools/credits.ts`, which the tools that cut them call) |
