# What the phone taught us

## The stretched-triangle bug (builds 17-21, fixed in 22)

**Symptom, on the phone only:** a few triangles of the wave mesh stretched across the whole scene - flat bands running
to the horizon, pillars going straight up. Never reproducible in the software renderer used for testing.

**What it was:** on that GPU some vertices of the wave mesh got an enormous displacement out of the vertex shader.
Injecting huge values by hand in the test renderer reproduces the screenshots exactly. A range check *inside* the
wave function did not stop it, so the bad value appeared between the function returning and the position being
assembled - i.e. the phone's shader compiler mishandled something about the shader's structure, not its maths.

**What had changed in the build where it started:**
1. the wave function gained `out` parameters (to hand back the lip's direction),
2. the wave mesh gained a second vertex attribute (`aTh`),
3. `main()` gained an `if` block after the position was computed.

Build 22 removed all three and the bug was gone. Which of them was the trigger was never isolated.

## Rules for `water.vert.glsl`, `waves.glsl` and the wave mesh

- No `out` / `inout` parameters. Functions return a value (`float`, `vec2`, `vec4`) and nothing else.
- The wave mesh carries `position` and nothing else. Anything per-vertex must be computed from the position.
- No branching in the vertex shader `main()` after the position is put together.
- Keep the **hard limit** at the end of `main()`: a vertex whose displacement is outside a small box
  (+-12 m sideways, -2.5..4 m vertically) is left at rest. It is written so that not-a-number and infinity fail it too.
  Normal waves stay inside about half of that box.
- The per-train code is generated *unrolled* (three copies of the same lines) - no loops, no uniform arrays.
- Prefer plain arithmetic to clever control flow (the breaking front's profile, `breakingFront` in `waves.glsl`, is branch-free on purpose).
- If a calculation can divide by zero or take `pow` of something negative, guard it (`max(x, 1e-4)`).

## Working without the device

- The software renderer cannot confirm a fix for a phone-only bug. Say so, ship a build number, ask for a screenshot.
- The build number (bottom centre) tells you whether a screenshot is from the current build.
- The frame rate shows at the top left of the screen (a switch in the debug panel hides it). The panel scrolls
  within the screen: it had grown taller than the phone held sideways, and its lowest buttons could not be reached.
- Debug panel: hold the DAY button ~1.5 s. It shows build, WebGL version and GPU string, the frame rate, where
  the eye is and how deep the floor is under it. Its switches are in three groups, and under them a row of
  buttons that fly the eye to places on the reef.
  - *For looking*: flying, draining the sea, the frame rate's label, wireframe, freezing the waves, the waves
    off, no falling lip, plain water colour, the sea floor's pictures drawn on the water, a line along the
    breaking crest.
  - *What a frame costs* (read the frame rate with one on, or press `record the frames` with it on: the
    panel shuts, every frame of 24 s is kept, and the panel opens again saying how many came late, with a
    timeline of the late ones over the shadows' redrawings and the sea at the eye, and which switches were
    on: `core/frame-recording.ts`; for dips that come and go, which an eye on the frame rate cannot place;
    and `record the shadows' costs in turn` and `record the water's stages in turn` record a few seconds
    under each of several conditions, from one spot in one run, since two recordings made minutes apart
    differ in more than the switch):
    `more dots` draws half as many dots again each way,
    so that costs hidden by the screen's 60 frames a second can be read; hiding the plants, the rocks, the
    coral or the ground; the ground as plain sand (`plain ground`); the sky in one colour; no shadows; hiding the wave mesh, the far sea, the
    breaker's own mesh or the spray along the breaking crest; the wave mesh drawn no finer than its second
    level (`coarse wave mesh`) or in one flat colour (`bare wave mesh`); the floor's height, or the shore,
    worked out by formula for every dot as they were until 19 November 2026 (`floor from the formula`, `shore
    from the formula`).
  - *End the water's colouring after* the depth, the ripples, the mirror, the colour, the white horses or the
    foam: what has been worked out so far is drawn, and nothing after it is worked out.

  Flying: the stick moves the eye the way it looks (push forward while looking up to climb), faster the higher
  it is; buttons at the right take it straight up and down, and
  `fast` hurries it (a keyboard has Space, C and Shift, and the wheel for the pace); it can go under water but
  not through the ground. With the sea drained no water is drawn, nothing is tinted by it, and the ground
  carries lines of equal depth a metre apart, every fifth bolder (they need WebGL 2).
- To find where a slow frame goes: switch `more dots` on if the frame rate is at 60, then read it with each of
  the cost switches and each of the colouring's stages on in turn. That is how the frames the water's new look
  cost were found in November 2026; no guess made from the software renderer's timings was right. A switch
  whose question has been answered is taken out again (the panel had grown to 34). Since 19 November 2026 the
  phone holds 60 with `more dots` on whatever is switched, so the switches tell nothing apart until something
  heavy is added or `more dots` is made to draw more (`MORE_DOTS`, `core/automatic-quality.ts`).
- **A shader's fragment part may read 13 pictures and no more**: WebGL 2 promises 16, but Chrome holds the
  graphics driver of Ryan's phone to 13, and from version 159 builds no shader that reads more ("Shadows on the
  Pixel 10", below). The ground's shader is the one at it: its grit (three.js's `map`), 11 of
  its own, and the sun's shadows, 13 in all, since 30 November 2026, when its four big tiles (gravel, litter,
  creepers, the sea bed) became the four layers of one picture (`world/ground-tile-layers.ts`); it had read
  16 since the 20th. A test counts every shader's and fails at 14 (`tests/shaders-compile.spec.ts`). So the
  next picture for the ground goes into a spare channel of one it reads already, as the sand's ripples went
  into the grit's red and blue (`world/ground-grit.ts`) and the lived-in sand's relief into the sea bed's
  blue; or as a fifth layer, if it is read as the four are; or another is taken out first.
- The phone reads a picture in the water's vertex shader without trouble, bytes or half floats, smoothly
  filtered (tried on 15 November 2026 with a picture of mounds in place of the waves).
- `uDebugMode` (a shared uniform) can switch parts of the water off without recompiling: 1 = waves off, 2 = no falling lip,
  3 = plain water colour; -1 to -5 = every wave on the reef held at one shape, from soft to heavy. Handy for narrowing down a bug from screenshots.
- The breaker's own mesh is drawn once, before the sea, which leaves out the strip it draws (`breaker.ts`,
  `crest-place.glsl`; since 22 December 2026: it was drawn twice, depth first). Its vertex shader reads the pictures
  of the front's cross-sections and of the billows. Nothing of it is thrown away: it is all the sea there is there, and
  the cloud over it gives it its soft edge (`surf-cloud.vert.glsl`). None of this, nor the foam's
  picture (half floats, drawn into every frame), has been on the phone yet.
- A sheet of water is compiled with only what it can show: the readings of the detail texture that steep water
  needs are behind defines that only the wave mesh and the breaker's mesh are given (`water-materials.ts`).
- The water's fragment shader follows the eye's line on under the surface: one reading of the waves' picture of
  the floor for the depth round about, one more of it 16 m on along the line of sight, and near a coral head
  four of the reef's map, inside a branch (neither picture has mipmaps); and for a film of water with no floor
  beyond it, the ground's height once more, in a branch of its own. The ground's vertex shader tilts the normal
  of ground under water towards level before three.js lights it (`terrain-materials.ts`). On the phone since 18 November
  2026; Ryan named no fault in either.
- New to the phone on 18 November 2026, and seen there since with no fault named. A second small repeating
  texture, the caustics texture (`caustics-texture.ts`), read twice by the ground, the rocks and the coral,
  outside any branch. (The vertex shaders of those three also moved each vertex under the sea sideways by
  three sines, until 20 November 2026, when the sea's surface took over all bending.) The line of three.js's Lambert fragment shader that works out the sun's light is
  replaced in those three materials (`sunlight-under-water.ts`), which names that line as three.js 0.128 writes
  it and stops with an error if it is not there. The water's ripples are read at places that move four times
  as fast, from a clock wrapped every 1000 s. Two branches in the water's fragment shader are taken on arithmetic
  alone, with noise inside and no texture: the sun's sparkle and the moon's glitter. The water's readings of
  the waves' picture of the floor, and its first reading of the reef's map, are inside branches now, so that the
  open sea can skip them (neither picture has mipmaps).
- The software renderer works out both sides of an `if` that differs from dot to dot (it shades four dots at a
  time and masks the results), so it shows no saving from work a branch skips; the phone's graphics card does
  skip it. Its timings are fair only for what every dot pays. (Found on 18 November 2026: skipping some forty
  noises for most dots of the ground changed its timings by nothing.)
- What the Pixel 10 said on 18 November 2026, from the ocean beach looking out to sea: 30 to 45 frames a second;
  with the sea drained 55 to 60; with the wave mesh hidden 55 to 60; with the far sea hidden 38 to 40. The wave
  mesh is what costs, and the rest of the scene is close to its own limit.
- Anisotropic filtering of a texture the water reads many times is dear in the software renderer (a fifth of a
  frame at anisotropy 4, for the detail texture, which the wave mesh reads ten times for each dot) and costs the
  Pixel 10 nothing that can be read: 41 to 46 frames a second filtered plainly, 43 to 46 at anisotropy 4 (19
  November 2026). Nor did skipping six of the wave mesh's sixteen readings gain anything: an experiment read
  them inside a branch with `textureGrad`, given derivatives taken before the branch, and the phone gave 41 to
  44. It was taken out again, and the rule about reading before a branch stands. Texture readings are not what
  this phone is short of.
- The wave mesh drawn in one flat colour (`bare wave mesh`) gave 60 frames a second, and drawn coarsely (`coarse
  wave mesh`) 44: its cost is the arithmetic of its fragment shader, not its points. The switches `water: depth
  only`, `to ripples`, `to mirror`, `to colour` and `no floor formula` are there to say which arithmetic.
- The stages of the wave mesh's colouring on the Pixel 10 (19 November 2026, ocean beach, out to sea): stopped
  after the depth, after the ripples or after the mirror, 60 frames a second; stopped after the colour, 50; all
  of it, 41 to 46; all of it without the island's formula, 50. The formula, worked out for every dot (and a
  second time inside a branch), is about 3 ms of a frame: on this phone arithmetic is dear and a texture
  reading is cheap, so a formula that every dot works out wants to be a picture.
- The water reads the ground's height from a picture the graphics card draws at start-up (a 2048-dot half-float
  picture with one channel, drawn into as a render target, no mipmaps: `floor-height-picture.ts`). On the Pixel
  10 that gave 55 frames a second where the formula gave 39 to 45 (19 November 2026), and Ryan named no fault in
  the picture. Drawing into a half-float picture was new to the phone, and worked.
- The profile of the wave mesh's colouring with `more dots` (19 November 2026) showed no one dear part: the
  cost builds from the mirror on. And the frame rate the phone shows is a mix of frames that made the next
  refresh and frames that missed it: 55 is mostly sixties with some thirties, not 18 ms a frame.
- With the floor and the shore read from pictures, and nothing worked out that cannot show, the Pixel 10 gave
  60 frames a second from the ocean beach again (19 November 2026).
- So the software renderer is a poor guide to this phone twice over: it overstates what texture filtering costs,
  and it cannot see what a branch saves. Add a switch and read the phone.
- Performance can only be judged on the phone. `90_main.js` lowers resolution, then shadows, if the frame rate is poor.
- What the Pixel 10 can afford (16 November 2026, by the debug panel's switches): the wave mesh's points are what
  it pays for. 123 thousand of them in view held it to about 50 frames a second; 31 thousand, and it drew 60.
  The coral painted on the sea floor, a pattern worked out for every pixel of it, cost nothing that could be
  measured. To find where a slow frame goes, add a switch that leaves the suspect out and read the frame rate.
- The phone in question takes 1080x2424 screenshots (shared scaled to 864x1939); its GPU model is not known. Since
  November 2026 Ryan's phone is a Pixel 10.
- If the browser refuses WebGL, the page says why: three.js's error, the browser's own reason, and which kinds of
  WebGL it offers. If the graphics context is lost while the page runs, it says so, with the frames drawn so far.
- After a page loses its context, Chrome blocks that address from WebGL: the page then reports "Web page caused the
  context loss and was blocked", with WebGL 2 and WebGL 1 both refused. It is not the phone lacking WebGL. The block
  lasts until Chrome is closed (swiped away from the recent apps) and opened again.

## three.js 0.187 loses the phone's graphics context (trial, 15 November 2026)

A trial of moving from three.js 0.128 to 0.187, on the branch `three-trial` (kept on Ryan's machine, not merged).

**On the desktop it is a cheap move.** Nine files: an option three.js no longer has; a line break ahead of
three.js's shader in the materials that patch it; two variables three.js renamed (`texelColor`, `vUv`), and `vColor`
now four numbers; colour management switched off so colours are drawn as written; light strengths multiplied by π;
the leaf lighting patch rewritten, because Lambert materials are now lit for each pixel and not each corner. All
tests passed, and no picture differed clearly in more than 2% of its pixels.

**On the phone the picture showed for a second, flickered, and the context was lost.** With shadows switched off it
held. With shadows it was lost after 84 to 188 frames whatever was tried: read plainly instead of through the
graphics card's comparison, a map of a quarter the size, the map drawn once and never again, the map drawn every
frame. The page creates no textures, framebuffers or programs after its first two frames, so nothing of ours piles
up: the fault is below the page, in the phone's driver.

**What was suspected then, and was wrong:** reading a depth texture, which three.js now draws its shadows into
and reads, where 0.128 packs the depth into an ordinary colour picture. **What it was** (30 November 2026,
"Shadows on the Pixel 10", below): 0.128 had seemed happy with shadows on this phone only because a test in its
shader fails there and its shadows were never read; with that test mended it lost the context as 0.187 did.
The fault is in how every three.js names a lamp's shadow picture to its shaders, and the island now names it
another way. Whether this phone's driver minds a depth texture is not known: nothing of ours reads one.

**So three.js stayed at 0.128,** and is there still. With the cause known a newer three.js is worth another
try when one is wanted for its own sake: the trial's branch has all the move took, and the newer one needs the
same naming of its shadow picture (and has the plain test already).

## Shadows on the Pixel 10: three faults of its graphics driver (27 to 30 November 2026)

Ryan's phone is a Pixel 10: a PowerVR D-Series DXT-48-1536, which Chrome (158, then) draws through ANGLE on
Imagination's own OpenGL ES driver. He found on 27 November that "the shadows do not render at all on phone
though they work well on desktop", on `main` as on the work in hand. It took four days and three faults.

**The three faults, and what the island does about each.**

1. *A vector of yes and no, asked whether all of it is yes, says no.* three.js 0.128 asks whether a point is
   inside the lamp's picture so (`all( bvec4( x >= 0.0, … ) )`): on this phone the answer is no for every
   point, the picture is never read, and everything is lit. **The island asks with a plain `&&`**
   (`core/shadow-reading.ts`; three.js itself has since come to). Hard rule: never `all` or `any` of a `bvec`.
2. *A lamp's shadow picture named to the shaders as a list of pictures loses the graphics context,* within
   seconds, once more than one shader reads shadows so named. Every three.js names it so
   (`uniform sampler2D directionalShadowMap[ 1 ]`, a list of one for one lamp). With one shader reading, 49
   drawings a frame held for as long as it was tried; a second shader given the reading, and it was gone in
   5 frames. **The island names the sun's shadow picture by itself** (`core/shadow-reading.ts`, and one line
   of three.js changed so that it hands such a name the first of its list: `tools/three-patches-plugin.ts`).
   It is what three.js 0.187 died of here on 15 November. Others have it: at least six three.js projects
   report the Pixel 10 losing its context with shadow maps since August 2026, all ended by switching shadows
   off or by leaving one shader to read them (<https://github.com/mephistopheles4/stacks/issues/381>, the
   one that measured it; <https://github.com/laanlabs/openPlan3D/pull/137>;
   <https://github.com/mrdoob/three.js/issues/34311>, closed as the device's). None names the list as the
   cause, and it has not been told to anyone outside.
3. *A shader's fragment part may read 13 pictures.* Chrome reports 13 for this driver on purpose (since its
   version 154: a fault of the driver's with more), and from 159 builds no shader that reads more
   (<https://chromium.googlesource.com/angle/angle/+/f8aa82af774eba5e0aaa9a33934f9a2cceb25023>). The ground's
   read 16. With Chrome 158 it was built all the same, and drawn rightly while its 16th picture, the
   shadows', was never truly read; read, the context was gone in 5 frames. **The ground's four big tiles are
   the four layers of one picture** (`world/ground-tile-layers.ts`): 13 in all, and a test fails at 14
   (`tests/shaders-compile.spec.ts`).

**What held at the end** (30 November, Chrome 158): the island whole, the ground in full, everything reading
shadows, 30 s standing on the beach at 58 frames a second and 30 s through the opening flight at 55. On the
desktop every view is the same to the dot as before any of it.

**What is not known.** Why the driver does any of these. Whether Chrome 159, which flushes before leaving a
framebuffer for this driver's sake, changes anything.

**What a shader may hand from its corners to its dots: 60 numbers, in 15 lots of four, from Chrome 160** (stable on
5 January 2027; looked up on 25 December 2026). A shader that hands on more does not link there, and its thing is not drawn. Up to Chrome 159
the limit for this driver is 1024 numbers declared (`limitOutputVaryingsTo256AtCompileTime`): a first form of that change held it to
60 and was undone the day after
(<https://github.com/google/angle/commit/318948133839dcf445f6b39854538f776e3302b3>), and from 160 the 60 is back. Ours are inside
it: the sea plants' shader hands on the most, 12 lots and 38 numbers. A test fails at 16 lots
(`tests/shaders-compile.spec.ts`). The same version works out every `mediump` number at `highp` on this card, so
half precision gains nothing on it (`docs/research/rendering-on-phones.md`).

The phone's frame rate with shadows on the cost switches: every reading before 30 November was taken with
none. (In the water, that evening, with shadows read: "generally is solid 60", with the dips it had before:
`ROADMAP_HISTORY.md`, "The next performance pass".)

**How it was found, for the next fault only the phone shows.** The phone was asked, and answered in words.

- *A page of tests the dev server serves* (`npm run dev:phone` prints its address; `tools/phone/shadows.ts`):
  three.js's shadows drawn by themselves and what came of each drawing read back from the graphics card. Its
  first form drew six shadows, each with one more of what the island does: the phone failed the plainest, with
  the lamp's picture rightly drawn, so the fault was in three.js's own reading. Its second showed three.js's
  shader's numbers at each step as colours (asked: yes; inside the picture: no; where it looked: right), a
  shader written by hand with one of three.js's ways at a time (only the test by vectors failed) and
  three.js's own with one way at a time done otherwise (only the plain test mended it). That was the first
  fault, in two rounds.
- *Trials of the island itself, for a fault that ends the page.* `?trial=…` in the island's address ran it
  under one condition, wrote twice a second where the next page load could read it how far it had got (with
  a small picture of the view, what the graphics card said was wrong, and the console's lines), and a page
  listed what each trial came to. After a lost context Chrome gives the address no WebGL until it is closed
  and opened again: so each loss cost him a restart. The runs that found things: *the island put together a
  piece at a time* in one run, each step written down before the frame that first had it (the ground alone
  read shadows unharmed, and it went as the plants arrived); *one shader given the reading in more and more
  drawings, then a second* (49 a frame held; the second lost it); and the same *with the ground drawn plain*,
  which parted the second fault from the third. The trials' code is not kept in the repository.
- *Looking it up.* What broke it open was reading what others had found: that the Pixel 10 loses its context
  with three.js's shadows whoever draws them, that one page had survived by leaving one shader to read them,
  and that Chrome's 13 is a limit set on purpose. It was asked for on the fourth day, by him ("I feel like
  there is something we're missing").

**What went wrong on the way, so as not to again.**

- *Five causes named from reading or from a pattern were wrong,* and each cost a round: a number given its
  value where it is declared; the shader's way of handing the picture through two functions; the picture
  being drawn afresh on every frame; a picture that is also drawn into (a plain copy of it lost the context
  as well); and "about a dozen drawings a frame", the others' reckoning, which was the list seen from outside.
- *Two trials did not do what their names said:* one that was to leave the plants out left them in, and one
  that was to leave the flight out flew. A trial's kept picture would have shown it; from then on it was
  looked at here before the trial was handed over.
- *Two faults were tangled* in every trial where the ground in full read shadows, and the runs seemed to
  contradict one another until the ground was drawn plain. And automatic quality was running in every trial
  until it was noticed: a second thing changing.
- *What a trial's page wrote to the console was not kept* until the last day. It was the console's lines
  (the picture units a shader used) that showed which shader had been given the reading.

**Still there for the next one:** the tests page, which now says of a device whether three.js's own shadows
show there and whether the island's way of reading them holds, kept up for hundreds of frames as a frame of
the island's has them; the debug panel's `look into the shadows`, which reads the scene's own shadow picture
back and says what the graphics card allows a shader, which shaders it would not take, and what three.js has
said to the console since start-up (`core/kept-warnings.ts`: a phone has no console to look in); and the dev
server's `/build-78.html`, the last build made before the repository, to ask whether a fault is older than it.

**Noticed by the way, not yet mended:** some grass is placed at no size (9 tufts of turf, 3 of seed-head
grass, 10 of dune grass: a matrix of noughts), for which three.js's shader divides by nought in turning the
normal. Their triangles have no area and draw no dot.

## What the plants cost the Pixel 10: readings at the hedge (8 December 2026)

Ryan read the frame rate standing at the hedge, the panel's switches on one at a time:

| Switch on | Frames a second |
|---|---|
| none | 35 |
| `no stipple` | 35 |
| `hide the driftwood` | 36 |
| `hide the fallen leaves` | 36 |
| `hide the hedge's young` | 38 |
| `hide the hedge` | 45 |
| `hide plants` | 60 (the most Chrome gives a page: they cost at least this much) |

A frame there is 1,280 thousand triangles on the screen in 614 draws. The hedge is 268 thousand of them
(a fifth) and 6 of the frame's 29 ms; its young are 28 thousand and 2 ms; all the plants are 12 ms at
least. So it is not triangles the phone pays for: the hedge's young cost, for each triangle, three times
what the hedge does and many times what the trees do. What the two have most of is leaves' cards near the
eye, one over another, and a card is cut out by its picture: a dot is left out where the picture is
clear. The phone's graphics card (a PowerVR, above) sorts out what is hidden before it colours anything,
and cannot for a shader that may leave a dot out: every card over a dot is then worked out, the hidden
ones too. The stipple leaves dots out in the same way, and `no stipple` gave nothing because it took the
stipple out and left the cut-out in.

`nothing cut out` (the panel, from `8c1289c`) asks it: every card whole, no stipple, so that no plant's
shader leaves a dot out. Every plant is then a heap of black-edged cards. **Never read on the phone, and no
longer needed for the hedge:** on 21 December 2026 both halves of the question were cut down without it
(`DECISIONS.md`, 51).

*That "it is not triangles" was too quickly said.* Counted since, the same readings fit a cost for each corner
as well as one for each layer of cards: the hedge was a fifth of the frame's corners and gave back a fifth of
its time, and all the plants most of both. More than half of all corners were repeats, which nobody had
counted; a card of the phone's kind writes each to memory with all that its fragment shader is told, by
reckoning some 120 bytes, and so near 300 MB a frame. The readings on this page cannot tell the one cost from the other.
After the pass of 21 December both are down (corners by 52 to 73 in the hundred, dots worked out by 12 to 41, the
hedge's most), and **the phone reads "now fairly consistent 60fps though occasionally drops" (Ryan, 22 December
2026) where it read 33 in the island's middle and 45 in the water.** This machine's card had shown a tenth to a
quarter on land and nothing in the water: so it is corners the phone pays for, and they are the first thing to
count when it slows. 60 is all that Chrome gives a page on Android, on a screen of 90 or 120 pictures a second too, so how
much is to spare is not known; what the drops keep time with is to be found (the panel's `record the frames`).

**This machine's own graphics card can time a frame** (21 December 2026; `tools/look/card-time.ts`). It is a
desktop's, which finds corners cheap, and it misled three times before it could be used. A card slows when it
has little to do, and one build came out 56 in the hundred dearer than itself; so it is kept busy, the builds
taken in turn, and read by its memory's clock. Then, with frames sent on each other's heels, each one's time
took in some of its neighbour's, and two builds that ask the very same of the card came out 0.70 and 1.13 ms:
the pass above was thought to save 45 in the hundred at the hedge. With two milliseconds between frames it
saves 20 to 28 at the hedge, 12 to 21 in the island's middle, 9 to 21 in the grove, and **nothing that can be
read chest deep in the water**. Those two like builds still read up to a tenth apart: a difference smaller
than that says nothing. **Always time two builds that must agree beside the two that are asked about.**

## What the sea costs the Pixel 10: readings near the breaking waves (23 December 2026)

Ryan read the frame rate standing near the break, the panel's switches on one at a time:

| Switch on | Frames a second |
|---|---|
| none | 34 to 43 |
| `foam stands still` | 37 to 47 |
| `crest spray` off | 37 to 47 |
| `no softer copies` | 35 to 44 |
| `hide wave mesh` | 60, now and then 50 |

So the foam's picture and the spray are worth about 2 ms each, the softer copies under 1, and the sea's own mesh the rest: 9 ms
at least. (`hide wave mesh` leaves the breaker's mesh and the far sea in.) On this machine's card the sea's mesh has no one culprit:
its cost is spread over the mirror, the colour, the foam and the picture of the floor. Two guesses were measured and were
wrong: few dots are coloured twice (1.00 to 1.03 times), and reading the ripples with fewer samples saves 3 in a hundred.

What was done (`DECISIONS.md`, 106 and 107) takes about a tenth off what the whole sea costs this card. **Read on the phone the
same day, with that in (93f622c):**

| Where | Frames a second |
|---|---|
| on the shore, looking out | 37 to 44 |
| swimming in deeper water, towards the waves | 50 to 60 |
| where the waves break | about 45 |
| there, looking back at the shore | about 35 |
| swimming back to the shore in deeper water | about 30 |
| in the forest, mid-island | 40 to 60 |

And a recording on the shore looking out (x 54, z 137), as frames a second, frames late in a hundred, and milliseconds:

| Condition | Rate | Late | ms |
|---|---|---|---|
| as it is | 41.1 | 44 | 24.3 |
| in full precision | 41.6 | 41 | 24.1 |
| no wave mesh | 59.9 | 0 | 16.7 |
| no breaker's mesh | 47.6 | 26 | 21.0 |
| bare wave mesh; after the depth, the ripples, the mirror | 59.7 to 59.9 | | 16.7 |

- Half precision gives nothing, and is gone (`DECISIONS.md`, 108).
- The mesh's corners are not the cost: drawn in one plain colour it keeps the screen's rate.
- At least 8 ms lie in what the sea's shader does *after the mirror*: the water's colour, the picture of the floor read bent, the foam,
  the glints. That is more than the sums there can need by themselves, so one of them is suspected of something particular.
- The breaker with its cloud costs 3.3 ms from a shore where it is a few dots tall.
- Looking back at the shore is dear in draws as well: 340 to 422 for the screen, where looking out has 70 to 94.

The recorder kept eight conditions and dropped the rest without a word, so the last stages and the second `as it is` were missing; it
now refuses more than eight. And nothing quicker than the screen's 16.7 ms can be told apart: both recordings of the sea now draw
half as many dots again each way, so what they say is to be compared within one recording and not with the rates above. **To be read, about
50 s each, holding still:** on the shore looking out, `record the water's stages in turn` and `record the water's parts in turn`; and in
deeper water facing the shore, `record the water's parts in turn`. **And since the picture under the sea has smooth edges** (110): the rate with
`hard edges under the sea` on and off. It is a tenth to a sixth dearer to this card, 0.09 ms, most of it the copying out of the samples, which a
phone's card may do for less or for more.

**Read on the phone the same evening (3fda6e6), with half as many dots again each way, 4.5 s to a condition.** So the milliseconds are about
twice what the game's own are.

On the shore looking out (x -21, z 166; wind 0.37, overcast), the colouring ended after each stage:

| Ended after | Rate | ms | So the stage costs |
|---|---|---|---|
| nothing: as it is | 22.7, again 23.5 | 44.1, 42.6 | |
| bare wave mesh | 47.8 | 20.9 | |
| the depth | 46.0 | 21.7 | 0.8 |
| the ripples | 42.5 | 23.5 | 1.8 |
| the mirror | 33.7 | 29.7 | 6.2 |
| the colour | 28.5 | 35.1 | 5.4 |
| the foam | 23.8 | 42.0 | 6.9 |

And one part left out in turn, there (golden hour) and swimming in deeper water facing the shore (x -1, z 243, 529 to 560 draws):

| Left out | Shore, ms | Swimming, ms |
|---|---|---|
| nothing: as it is | 40.3, again 41.8 | 35.7, again 35.6 |
| the code that never runs ("spares") | 35.1 | 32.8 |
| the floor seen through the water | 38.1 | 33.7 |
| the foam on the sea | 33.9 | 32.7 |
| the foam picture's steps | 42.0 | 33.4 |
| the breaker's mesh | 39.5 | 32.9 |
| the cloud over the surf | 42.3 | 34.3 |

- **The phone pays for code that never runs**: 3 to 6 ms for the underside, the white horses and the debug colours, with none of them in
  force. They are now compiled in only when they can be met (`DECISIONS.md`, 121). They stood in the "foam" stage above, so most of what that
  stage seemed to cost may be theirs.
- The program's own time is 9 ms a frame looking out and 13 looking back at the shore.
- **To be read again on the build with 120 and 121 in**: the same three recordings, from the same places.

**Read on the phone with 120 to 125 in (1096fad, the same night).** "Much smoother"; and "the major area for optimization is the island
itself":

| Where | Frames a second | Before (93f622c) |
|---|---|---|
| on the shore, looking out | about 45 | 37 to 44 |
| deeper water, looking out | 55 to 60 | 50 to 60 |
| deeper water, looking back at the island | 30 to 40 | about 30 |
| where the waves break, looking out | about 50 | about 45 |
| on the beach, looking inland | 30 | not read |

**Whatever holds the island costs more than the sea.** What was done about it is in `DECISIONS.md`, 126 to 128. He also means
the phone to be held sideways later: that view takes in more than twice as much of the island at once, and `card-time.ts --sideways` times it.

**Read on the phone with 126 to 159 in (093b85d, 24 December 2026):** "getting an average of 40fps, slightly better in deeper water". The fourth
pass followed (`DECISIONS.md`, 160 to 165). **To be read on the build with it in:** the five rough readings of the table above.
On this machine's card, against 093b85d, at the phone's size and with three times its dots each way (where colouring counts for more):

| Where | At the phone's size | Three times the dots | Draws |
|---|---|---|---|
| on the shore, looking out | -8% | -6% | 208 to 196 |
| on the shore, along the beach | -18% | -17% | 295 to 255 |
| deeper water, looking out | -8% | -9% | 139 to 140 |
| deeper water, looking back | -11% | -4% | 746 to 392 |
| where the waves break, looking out | -5% | -4% | 171 to 171 |
| there, looking back | -17% | -7% | 820 to 446 |
| on the beach, looking inland | -9% | -11% | 599 to 369 |
| in the grove | -16% | -8% | 387 to 288 |

**Read on the phone with 160 to 223 in (7f584c8, 24 December 2026, midday).** "Overall much better":

| Where | Frames a second | Last read (1096fad, before the shore's own breaking waves) |
|---|---|---|
| on the shore, looking out | "3-40": taken as 30 to 40 | about 45 |
| on the shore, looking inland | 40 to 60, by the angle and how near the shore break he stands | 30 |
| deeper water, looking out at the waves | 50 to 60 | 55 to 60 |
| deeper water, looking back at the shore | 45 | 30 to 40 |
| where the waves break, looking out | about 50 | about 50 |
| there, looking back at the island | about 33 | about 35 (93f622c) |
| on the lagoon's shore, looking out or inland | 60 | not read |

**The island is no longer what holds it: the ocean's shore is.** The lagoon's side, with the same plants and no breaking waves, keeps the screen's
rate both ways; inland it is up by half again. The two that have not gained are the two that look over the breaking strip near at hand: from the
ocean's beach out, and from the break back over the lagoon. The shore's own strip of breaking waves (139 to 142) came in between the two readings.
On this machine's card, at twice the phone's dots each way, a frame without that strip is 11% cheaper from the beach looking out and 2% cheaper from
the break looking back: part of it, then, and not all.

## New on 25 December 2026, in the evening: made faster, and nothing of it read on the phone

**First, by one tap:** `npm run dev:phone`, scan the second code, press the first button and leave the phone alone. It plays the last
merged build and this one in turns at five places and says which is quicker and by how much, give or take. Then `say who holds the
frame` (three minutes): how much of a frame is dots, corners, draws and the program. (`tools/phone/README.md`; from the preview on
GitHub's pages the same page stands beside the build.) **Ask who holds the frame before anything else is tried for speed.**

What was changed for the phone's sake, and what the desktop's card said of it, is in `DECISIONS.md`, 270 to 279. What only the phone can say:

- The picture's contrast is given in the shaders and not by the browser. The panel's `the browser's filter over it all` puts the old way back.
- What stands whole is drawn without `discard`, and half as much goes from corner to dot. The panel's `solid things first` draws
  in another order.
- The crest's state is drawn a frame ahead, and what is drawn into changes 7 times a frame and not 11.
- The page holds 337 MB where it held 531 (on the desktop). Whether the phone keeps the page alive longer beside other tabs.
- Whether its browser gives a lost context back: the page opens itself afresh only then.
- **A pale thread round leaves before the ground, one frame long,** most likely while something else on the page moves or fades. The
  desktop's canvas lost its samples so (`DECISIONS.md`, 284), and Chrome keeps them the same way on Android wherever the driver offers
  it. The measuring page asks the phone's card and says so. If it loses them, time a buffer of our own there before using one.
- With the screen off the surf is silent, and comes back with it. The first walk after opening should be smoother: 14 leaf shaders were built during it.

## New on 25 December 2026, by day: the sea's surface, and not yet on the phone

- **The lagoon is a mesh now, moved by the chop** (`src/sea/lagoon-mesh.ts`), where it was a flat sheet. From its shore a frame draws 426 thousand triangles for 378, in 418 draws for 353; swimming in its west 238 for 210, in 220 for 186. This desktop's card takes 2% longer from the shore, 7% swimming and 8% at the inlet, and the same on the
  ocean's beach. The phone read 60 on the lagoon's shore before, the most Chrome gives a page, so how much it had to spare there is not known. *To ask for:* the lagoon's shore looking out, and swimming in the middle of the lagoon.
- **The menu's wind is a slider** (`src/ui/wind-slider.ts`), tried by touch only in the desktop's browser at a phone's size.
- **A picture of half floats, drawn every frame and read by the corners of the breaking wave and its cloud** (`src/sea/crest-state-picture.ts`; `texture2DLod` in a vertex shader). Where the card cannot draw such a picture
  each corner works the same out for itself, as before. If the breaking wave is missing, flat or torn on the phone, that is where to look first.
- **What it costs.** On this desktop's card a whole frame is 2 to 4% dearer than `main` was on the morning of 25 December, at the phone's size and at three times it. It was 5 to 9% before the foam's patterns were read where they are used. The phone's
  driver has rules of its own (`DECISIONS.md`, 265).
- *Readings to ask for:* the frame rate at the usual breeze and at a full wind, from the beach looking out, outside the reef looking along it, and where the waves break; the same three on `main`.

## New on 25 December 2026, and not yet on the phone

(Of the list below, the phone has had the shadows: "the shadows look good on phone"; and the frame rate was "similar if not slightly better".)

- **The chop is worked out in the vertex shaders of the wave mesh, the breaking strips and the spray** (`chopAt` in `waves.glsl`): eight sines and eight cosines a corner, four at a time, with no loop, array or branch. The run-up on the
  beach is worked out once a corner where it was three times, and the sea's nearest triangles are drawn first. This desktop's card takes 2% less to 3% more. To be read: looking out to sea from the beach, and at the break, at the usual breeze and at a full wind.
- **The two water vertex shaders read one more picture a corner** (`toldOfWave`), and a tree's or shrub's corner carries two more attributes of four bytes (`boughs.ts`): 13 slots at the most, of the 16 a phone promises.

## New on 24 December 2026, evening, and not all of it seen on the phone

- **The shadows' picture holds two drawings** (`src/sky/creeping-shadows.ts`): two bytes of depth each, one in red and green and one in blue and alpha, each written with the other two held shut by
  `gl.colorMask`. Nothing else of ours draws so. If shadows are missing, doubled or striped, that is where to look first.
- **A leaf's edge is handed to the card as coverage in whole quarters**, for a card may settle a share between two samples by a pattern fixed to the screen. This desktop's does; whether the phone's does is not known.
- **The wind moves every tree and shrub in the vertex shader**, palms to 130 m and shrubs to 60. If the island's frame rate has fallen, shorten `PALMS_SWAY_WITHIN` in `src/world/plants/wind-in-plants.ts` to 40 and 60 m first.
- **The clouds** are walked in half as many steps; a new cost switch, `clouds stand still`, says what they cost wherever the eye looks. On this desktop's card the halving took a tenth off a whole frame, so what is left of them may well cost as much again.
- *Readings to ask for:* from the beach looking out, and where the waves break looking back: nothing on, then `clouds stand still`, `hide wave mesh` and `crest spray` off, one at a time; and `hide plants` at the second spot.

## New on 22 December 2026 and not yet on the phone

- Every leaf's edge by `alphaToCoverage` (`src/world/plants/smooth-edges.ts`): each cut-out plant's shader takes one
  `fwidth` of its picture's opacity and hands the card a coverage. On screens of 2 dots to a pixel or more it is off when
  the page opens, and the panel's `hard leaf edges` is on: press it off among the palms, and see whether the outlines
  are calmer as you turn, whether anything flickers or goes to a stipple, and what the frame rate does. If all is
  well, take `HARD_LEAF_EDGES_FROM` out of `main.ts`.

## Things three.js (r128) does that are easy to trip over

- It goes through every object in the scene at every drawing (the shadows' and the under-water picture's too), seen or
  not, unless a parent is `visible = false`. Doubling the objects from 8,100 to 15,600 cost the program an eighth of its
  time for a frame, on a fast desktop. What is out of reach is hidden by the block (`src/world/instance-cells.ts`).
- An `InstancedMesh` is never left out for being behind the eye: its constructor sets `frustumCulled = false`. Set it
  to true, with a bounding sphere round all its copies.

- `cameraPosition` is only filled in for ShaderMaterial, Phong, Toon and Standard materials. In a patched LAMBERT
  material it stays at the origin and nothing warns you. Use the shared uniform `uCameraPosition`.
- The scene under the sea is drawn each frame into a picture half the screen's size, which the sea's surface
  reads (`sea/under-water-picture.ts`), whenever the eye is above the sea. It is a colour picture with an
  ordinary depth buffer, as the shadow map is, and no depth texture is read: each thing writes its depth under
  the sea into the picture's alpha. During that drawing the sea's own materials are hidden, since a material
  may not be drawn into a picture it reads; and the shadow map is not redrawn, since the first drawing of a
  frame draws it from what its own camera sees. On the phone on 20 November 2026 as a trial: with `more dots`
  on as well it made 39 to 42 frames a second (its cost by itself has not been read), and Ryan named no fault
  in the drawing. Its size is `seaConfig.underWaterPicture.shareOfScreen`. What lay under the sea was drawn
  twice, into the picture and onto the screen, where the surface then covered all of it: since 26 November
  2026 what the surface always covers is drawn into the picture alone (`sea/sea-reach.ts`). **Read on the
  phone that evening:** "fairly consistently 60 fps, rare brief dips to 55ish", where the same work drawn
  twice had been about 50; with the cost switch `the deep drawn twice` on, "the frames drop". And `ground by
  its corners` and `no softer copies` had "little to no discernible effect": the three Newton steps for
  every corner, the ground's dot-by-dot rule and the picture's softer copies are not what a frame is spent
  on.
- New on 20 November 2026 and not yet on the phone: every built-in material's vertex shader ends by moving
  the vertex, while the picture of what is under the sea is drawn (`sea/water-as-fog.ts`, in three.js's
  `fog_vertex`): up, by how much nearer the surface it seems (`raised-through-surface.glsl`). It is two
  rounds of plain arithmetic with an inverse square root and a square root of numbers that cannot be nought
  or less, no loop, no branch, and it moves a vertex by no more than its depth under the sea. On the screen
  itself nothing is moved. Since 24 November 2026 it also moves what stands out of the sea, within 0.6 m of
  it, down, by at most that much (one more inverse square root, square root and division, as safe): so that
  a triangle across a waterline is moved in proportion along its whole length.
- New on 26 November 2026 and not yet on the phone, **to be read there**: that rule is now three of Newton's
  steps (each two inverse square roots and a division by a number that cannot be nought), from a first guess
  that takes one division, with a square root at each end: about twice the arithmetic for every corner of
  everything drawn into the picture. One more number goes from every built-in material's vertex shader to
  its fragment shader (how far the corner was raised). And in that picture only, every dot of the ground
  works out by the law of refraction which point of itself it shows (one normalising, one square root, two
  divisions, behind a test on a uniform, before any picture is read) and moves the place it looks its shadow
  up at to match (`shaders/shared/seen-through-surface.glsl`, `world/terrain-materials.ts`). If the frame rate has
  fallen, the picture's size (`shareOfScreen`) and these are where to look first.
- New the same night and not yet on the phone: the sea's fragment shader reads one picture more, the gentle
  floor's (`sea/gentle-floor-picture.ts`: 1024 dots square, one channel of half floats, no smaller copies,
  read inside the branch that reads the under-water picture; eleven pictures in all). It is made at start-up
  by five small drawings into half-float pictures, as the floor's height picture is. (For an hour that
  shader asked how its water's depth changes across the screen, `dFdx` and `dFdy` of a number read from a
  picture: the graphics card answers in squares of four dots, and the squares showed. Not to be done again
  for anything that places what is drawn.)
- **On the phone nothing took a shadow, and with that mended the island lost its graphics context**
  (27 to 30 November 2026): three faults of the Pixel 10's graphics driver, each now worked round. Told in
  full in "Shadows on the Pixel 10", above. Every frame rate read on the phone before 30 November was read
  with no shadow taken there.
- **The shadows' picture was drawn afresh on every frame or every third, until 27 November 2026**
  (`ROADMAP_HISTORY.md`, "The next performance pass"): found by counting what each frame draws, over some hundreds
  of frames, with the day running. Any reading of the frame rate before that date has that in it. The cost
  switch `shadows redrawn finely` draws them four times as often as now, which is still far less often
  than they were.
- New on 27 November 2026 and not yet on the phone: the camera's nearest distance is changed as the eye nears
  the sea's surface (0.2 m as a rule, 0.12 within 0.6 m of it, 0.03 within 0.14 m), its projection made
  afresh each time; and an element of the page (`#wash`) is laid over the view while the eye passes through
  the surface, its opacity and colour set each frame of the passage and at no other time.
- New the evening of 26 November 2026 and not yet on the phone: that rule now moves a corner *along the
  level*, further from the eye, to where the eye's line comes down to the corner's own depth (and up only
  where 3000 m stops it short); the same arithmetic with one more division, by the eye's height, which is
  never less than 0.1. Three numbers go on to the fragment shader where one did. The ground's dot-by-dot
  rule now asks how its place changes across the screen (`dFdx`, `dFdy`: WebGL 2's own, worked out before
  any branch) and divides by a number held above 0.06. The picture's depth is 24 bits and comes with a
  stencil, which nothing uses.
- New on 27 November 2026, and **read on the phone that night: the wake and the shadow "do not discernibly
  affect the fps"** (as first built; the wake has since two lists and twice the arithmetic): the fragment
  shaders of the sea, the ground, the rocks and the coral each hold two lists of six `vec4` uniforms (the
  wake's steps) and go through them in a loop of a fixed length, with two sines, two cosines and three
  exponentials for each step, inside a branch on how far the dot is from the wader; and those of
  the ground, the rocks and the coral work out how near the sun's line passes the player's body (two
  divisions and a square root, twice), inside a branch likewise. No picture is read in either branch. The
  sea's shader had such a list and loop already (the things standing in the surf); the others had not. The
  sea's mirror is now worked out with one exponential and one square root where it took a few products.
- New the same night, and **to be read on the phone with the debug panel's `smeared by ripples` slider at
  nought and at 1**: the picture of what is under the sea keeps smaller copies of itself (mipmaps), made
  afresh every frame, where WebGL 2 allows (`under-water-picture.ts`); the sea's surface reads one of them
  once more for every dot (`texture2DLodEXT`, which names its copy and so may sit inside a branch), and its
  other readings of the picture name the picture's own dots likewise. (Four times more, since that evening,
  and only where there is a smear to read: inside a branch on a number that differs from dot to dot. Each
  names its copy, so none needs to know how its place changes across the screen.) The copies are made whatever the
  slider says (a picture that is to have copies and has none reads as nothing): at nought what is saved is
  only the reading of a softer copy.
- **To read these on the phone,** two cost switches (the debug panel, "what a frame costs"): `ground by its
  corners` leaves out the dot-by-dot working of the ground in the under-water picture, and `no softer copies`
  stops the picture's copies being made (and with them the smear). The three Newton steps in every vertex
  shader have no switch: if the frame rate has fallen and neither switch gives it back, they are next.
- A built-in material's uniforms are copied from three.js's own list for its kind when it is first compiled:
  colours, vectors and plain arrays are copied, but a typed array (`Float32Array`) is handed over as it is. So
  one typed array put into every kind's list is shared by every built-in material, and writing into it
  reaches them all: that is how every material is told to write its depth into the picture of what is under
  the sea (`sea/water-as-fog.ts`). It must be put there
  before any material is compiled.
- A texture read inside an `if` may be taken at the wrong level of detail on some GPUs. Read the texture before the
  branch (the terrain shader does this for the detail texture) or use a texture without mipmaps.
- An instanced mesh is never culled unless `frustumCulled` is set, and opaque things are drawn in order of material
  first and distance second - so distance order only helps between meshes that share a material and have their own
  positions (24_instances.js gives every map square one).
- The back of a two-sided surface is lit as if it faced the other way. For leaves use `leafLight()` (39_foliage.js).
