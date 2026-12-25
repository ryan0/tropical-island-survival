<!-- A day's reading and measuring on 25 December 2026, by an Opus helper to a written brief ("lean and clean"). Nothing in it was read on a phone, but where it says so. -->

# Would the island be better off without three.js?

## The answer

**Stay on three.js, at 0.128.** Nothing else on offer would have the phone's graphics card draw this picture faster,
and none of the ready-made engines measured was much lighter on the program.

- **The card does the same work whoever asks it.** The shaders are ours already, all 11,900 lines, and so is the
  choice of what is drawn. Where the phone was asked, at the shore looking out, it was the card's colouring that
  held the frame.
- **What another way of drawing could save is the program's time,** which runs beside the card's. About half of the
  program's time is three.js's own bookkeeping. The same calls to the card, made from a plain list, take about a
  seventh of what three.js takes to make them.
- **But no other engine is that plain list.** Drawing one frame like ours, the newest three.js, PlayCanvas and
  Babylon.js cost the program about what ours costs or more, and three.js's new WebGPU renderer more. Only a drawing
  loop written for this game was quick (about a seventh), and it can be written _inside_ three.js, for the things
  drawn by the hundred, without touching a shader.
- **Is that loop worth writing? Only the phone can say,** in half a minute, by a button that was written and tried
  today ("The smallest first step", below). Until it has said that the program holds the frame, no.
- **WebGPU cannot be the only way we draw** at the end of 2026: about a quarter of Android phones in one survey lack
  it, and Chrome refuses it on a driver that the Pixel 10 has been sent.
- **A native engine** (Unity, Godot, Unreal) gives up the one page opened by a link; or, run in a browser, has the
  browser's limits and a longer load.

**What would change the answer:** the phone saying that the program holds the frame; Chrome lifting the 60 a second
it holds Android pages to, so that a frame has 8 ms and not 16; a game that needs hundreds more _different_ things
moving at once; or something that only the card's own computing can do, once WebGPU is sound on the phones that
matter.

**How sure.** That the card's work stays the same: certain, for it is the same shaders on the same corners. That
three.js is about half the program's time: well measured, two ways, on a desktop; the phone's own split has not been
read. That the card holds the shore: read on the phone on 23 December, at that spot, before today's changes. What
other people's phones do: only what others have written.

## The choices

"Program" is the program's time in milliseconds for one made-up frame of 380 draws on this desktop, busy with other
work (third measurement, below): good for comparing the rows, and nothing else. What each does to the card's time is
the same for all of them: nothing.

| Choice | Program | What would be rewritten | On the phones | The page | How alive, and what it opens |
|---|---|---|---|---|---|
| **Stay on 0.128 as it is** | 1.8 to 2.4 (2.8 to 3.0 without our changes to it) | nothing | known: three faults of the Pixel 10's driver found and gone round | 4.24 MB, 2.21 packed; three.js is 0.60 and 0.15 of it | Released April 2021, and nobody mends it but us: the 13 or so places we change in it are ours to keep |
| **Stay, and thin it from inside** | towards 0.3 for what goes by the new way | one new file for the loop, and the kinds drawn by the hundred handed to it; no shader | the same calls, so the same risks | the same | Room for more plants and animals, if the phone says that the program needs it |
| **three.js 0.188, its WebGL renderer** | 1.7 to 2.2 | nine files in November's trial of 0.187, and more now: the changed places, and the shadow, fog and lamp lines we replace. Its Lambert is lit at every dot and no longer at every corner, which is dearer for the card | the same fault with shadows on the Pixel 10 until its naming is changed as ours is; a fault of Adreno's with structs is gone round since 0.157 [9] | some 40 KB more in November | A release every month or two; "no plans to add larger new features" to this renderer [7]. Many meshes in one call (`BatchedMesh`) |
| **three.js 0.188, its WebGPU renderer** | 2.6 to 3.6; 3.2 to 3.5 where it falls back to WebGL | every shader: it takes neither `ShaderMaterial` nor `onBeforeCompile` [7], and 41 of our files use those or three.js's shader pieces | WebGPU where there is one, WebGL elsewhere; "still in an experimental state" [7] | larger: the library is twice the size, unpacked | Where three.js is going. The card's own computing |
| **A thin renderer of our own** (or on twgl, OGL, PicoGL) | 0.3 | the 128 files that use three.js for more than its types; the lamp, fog, shadow and instancing lines we have from it | all that three.js knows of phones' drivers, learned again | 0.15 MB less at most, packed | twgl is alive; OGL, regl and PicoGL have had no release for one to five years [11] |
| **Babylon.js** | 2.4 to 4.0; 5.5 on WebGPU | everything that builds the scene, and what surrounds every shader | WebGL and WebGPU both; its short cuts for constant scenes are WebGPU's alone | 9.1 MB whole, 2.0 packed; less if cut down | Very alive. Physics, tools, an editor |
| **PlayCanvas** | 2.2 to 2.3 (but see below) | the same | the same | 3.0 MB, 0.8 packed | Very alive. The same |
| **WebGPU by hand** | 0.5; 0.1 with the still things kept as one bundle, but more for the browser | everything, the shaders into another language, and a WebGL copy of it all for phones without | see "WebGPU on phones" | less | The card's own computing; draws the card decides on itself |
| **Unity, Godot, Unreal, Bevy, Defold** | not measured | everything | in a browser WebGL2 again (Godot has nothing else there [10]); as an app the phone's own drivers, and the best speed there is | by what others write, Unity from about 10 MB in several files, Defold about 1 MB | An app in a shop, and no more a page opened by a link |

Our page put into an app as it is (a web view) gets a place in a shop and no speed: it is the same Chrome or Safari
inside. A few people report it slower; nobody was found who had measured it.

## What was measured

All on a desktop (GeForce RTX 5060, Chromium 158), and the program's time alone. The phone's program took 9 ms a
frame looking out to sea and 13 looking back on 23 December (`docs/ROADMAP.md`), where this machine takes about 2:
the _shares_ below should carry over, the milliseconds do not. Other helpers kept the machine busy all day, so times
are what the system's own books say a thread truly ran for, the least of several goes. Even so the same mean
measured twice came out up to a third apart, and single places more; nothing here hangs on less than that.

**1. What three.js costs our frame.** The mean of eight places, with the parts told apart by running the page
without three.js's `render`, and by playing its calls back alone (2, below):

| a frame, ms | this morning's build | with today's work on the program |
|---|---|---|
| the program in all | 2.23 | 1.88 |
| our own code | 0.89 | 0.89 |
| three.js's own bookkeeping | 1.16 (52%) | 0.87 (46%) |
| the calls to the card themselves | 0.18 | 0.12 |
| how many calls | 2,264 | 1,481 |

The browser's profiler, read by another helper, put three.js at 49 to 55% of the morning's build. The right-hand
column is three.js still, only told less and asked less: a third of the calls and a quarter of its own time went
without leaving it.

**2. The same frame without three.js.** One frame of the island was written down as the calls it makes, and the list
played back by itself: the same calls with the same numbers and nothing between, which is the least any engine could
cost us. 0.18 ms, against the 1.34 three.js takes to make them. Calls that say what the card knows already were only
2 to 9% of them, so there is little to be had by asking less often; it is the deciding that costs. (The list is
short and lies ready in memory, which flatters it. The browser's other process, which hands the calls on, took 1.4
ms for the page and 0.6 for the list.)

**3. One frame drawn by each engine.** 380 draws in view, 250 of them of 12 copies each, 600 things out of view and
1,500 hidden; 12 shaders, 40 materials, 24 pictures. Built in each library by its own usual means; all were seen to
draw the same boxes. In ms a frame: the program's time in two to four goes without the card (a software driver, and
no corners asked for); the same in one go on the card; and in that go, the browser's other process, which hands the
calls on to the driver:

| | program, without the card | program, on the card | the browser, on the card | calls |
|---|---|---|---|---|
| a loop by hand, WebGL2 (finds what is in view, sorts, sets what changes) | 0.26 to 0.29 | 0.31 to 0.33 | 0.8 | 2,030 |
| the same with its shared numbers in blocks | 0.23 to 0.26 | 0.27 | 1.0 | 1,459 |
| three.js 0.128 as it comes | 2.80 to 3.00 | 2.90 | 1.9 | 5,159 |
| three.js 0.128 with our changes | 2.14 to 2.40 | 1.81 | 1.2 | 2,159 |
| three.js 0.187 | 1.98 | 2.11 | 1.4 | 1,634 |
| three.js 0.188 | 1.75 to 2.21 | 1.91 | 1.2 | 1,634 |
| PlayCanvas 2.25 | 2.18 to 2.30 | 8.89 | 1.8 | 2,004 |
| Babylon.js 9.40 | 2.43 to 3.44 | 3.96 | 1.7 | 1,639 |
| the same, on WebGPU | | 5.52 | 3.9 | 3,678 |
| three.js 0.188's WebGPU renderer, on WebGPU | 2.60 to 2.80 | 3.62 | 3.0 | 2,909 |
| the same, the still things kept as one bundle | 2.68 | 3.35 | 4.4 | 20 |
| the same renderer, on WebGL | 3.18 | 3.50 | 2.2 | 2,952 |
| a loop by hand, WebGPU | | 0.53 | 2.3 | 2,719 |
| the same, the still things kept as one bundle | | 0.07 | 1.4 | 7 |

PlayCanvas's figure swings too far to be trusted: 8.89 here, 2.2 three times over without the card, and 0.79 by the
clock in an earlier, shorter go on it, where three.js 0.188 took 1.35 and the loop 0.17. It may be lighter than
three.js; it was never near the loop. And WebGPU by hand all but frees the program, but the browser then spent more
on the frame than it did for WebGL by hand. (That is Chromium on Linux, where WebGPU has still to be switched on by
hand: a phone may differ.)

**4. Our own page on a newer three.js.** The page of 15 November on 0.128 and on 0.187, at three places: the calls
fell by half to two thirds, and three.js's own time did not fall (0.56 to 1.19 ms on 0.128, 0.73 to 1.18 on 0.187).

**5. What holds the phone's frame.** Read on the phone in December, by the owner (`docs/DEVICE_NOTES.md`,
`docs/ROADMAP.md`): at the shore looking out, 41 frames a second; with the breaking wave drawn in one plain colour,
every call and corner still made, 60; with no sea at all, 60, while the program still took 9.9 ms. A renderer that
cost nothing would have changed nothing there. Nobody has asked so among the plants, or looking back at the island,
where the program takes longer and the card has more corners.

## The smallest first step

**Ask the phone who holds the frame.** The debug panel's recorder already takes the frames under one condition after
another, from one spot. A trial button gave it these, every call still made by the program in the first three:

| | what the card is spared |
|---|---|
| as it is | nothing |
| one dot coloured | nearly all its colouring |
| no corners drawn | its corners too |
| no draw asked for | the draws themselves, and the browser's work of handing them on |
| as it is, again | nothing (how far the first and last differ is how far to trust the rest) |

It is one file of 78 lines and ten lines in `main.ts`; tried on the desktop it ran through and put the picture back.
It is not in the program: a trial, handed over with this. On the phone it takes half a minute at each of "shore
out", "break, back" and "shore inland" (the places the measuring uses).

- **If a spot that is under 60 comes to 60 with one dot coloured,** the card's colouring holds it; if only with no
  corners drawn, its corners do. No engine helps with either: `rendering-on-phones.md` has the list to work down.
- **If it stays under 60 with no corners drawn,** the program or the browser holds it, and the loop is worth its
  proof.
- **If it is at 60 as it is,** the phone would only run cooler for it.

**Then, and only then, the proof of the loop.** One file that draws one kind of thing, the instanced squares, from a
flat list in a fixed order, setting only what differs from the draw before. three.js still builds the geometry, the
materials and the shaders, and is told afterwards that the card's state is not as it left it
(`renderer.resetState()`). Reckoned from the shares above and the phone's 9 to 13 ms, it could give back 2 to 3 ms
of the _program's_ time. Keep it if the pictures are the same dot for dot (`tools/look/same-pictures.ts`) and the
phone's program time falls by a millisecond or more. What it could break: the order of things
(`src/sea/sea-drawn-when.ts`), the picture of what is under the sea, the shadows.

**A newer three.js** is worth a try when something in it is wanted, and not for speed. What the move took in
November is in `docs/DEVICE_NOTES.md`.

## WebGPU on phones

What it has that WebGL2 has not: computing on the card that is not drawing, the card deciding for itself what is in
view, and a list of draws kept whole from one frame to the next. The third saves the program's time, as our own loop
would. The first two are for things we do not do yet; the sea's pictures are already worked out on the card, by
shaders that draw.

- **Where it runs.** Chrome on Android: Arm's, Qualcomm's and Intel's cards since version 121, Imagination's (the
  Pixel 10's) since 139 on Android 16 [1]; Samsung's Xclipse and Huawei's are refused [2]. Safari has it on by
  itself since iOS 26. One survey of visitors to many sites: 82% of all have it, 87% on iPhones, 75% on Android;
  WebGL2 is at 98% [3].
- **On the Pixel 10 it stands on shaky ground.** Chrome's list of what it refuses names the PowerVR driver 25.1,
  "known to have significant issues": not yet in Chrome 150, there in 153 and since [2]. The Pixel 10 was sold with
  24.3 and was sent 25.1 with an update of Android 16 [4]. Which it has today only the phone can say
  (`chrome://gpu`).
- **On iPhones** it flickered and crashed under instanced drawing until iOS 26.4 [5], and lost memory (mended, with
  a second leak reported in October 2026 [6]).
- **three.js's own renderer for it** is reported slow with many things: open since February 2025, with a Pixel 8a at
  19 frames a second against 57 for the old one [8].

## Sources

Read on 25 December 2026. In the project's own docs: `docs/DEVICE_NOTES.md`, `docs/ROADMAP.md`.

1. <https://github.com/gpuweb/gpuweb/wiki/Implementation-Status>
2. <https://chromium.googlesource.com/chromium/src/+/HEAD/gpu/config/webgpu_blocklist_impl.cc>, and the same file at
   150, 153, 156, 158, 159 and 160
3. <https://web3dsurvey.com/webgpu>, <https://web3dsurvey.com/webgl2>
4. <https://9to5google.com/2025/12/18/pixel-10s-promised-gpu-update-arrives-in-android-16-qpr3/>
5. <https://bugs.webkit.org/show_bug.cgi?id=302711>, <https://bugs.webkit.org/show_bug.cgi?id=301627>
6. <https://bugs.webkit.org/show_bug.cgi?id=303203>
7. <https://threejs.org/manual/pages/webgpurenderer.html>
8. <https://github.com/mrdoob/three.js/issues/30560>; a desktop's figures, 4.5 ms against 9.7 for 4,000 meshes:
   <https://discourse.threejs.org/t/webgpurenderer-2x-slower-cpu-and-5-10x-slower-first-frame-than-webglrenderer-on-many-mesh-scenes-r183-same-on-both-backends/91904>
9. <https://github.com/mrdoob/three.js/wiki/Migration-Guide>, <https://github.com/mrdoob/three.js/pull/26805>
10. <https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html>
11. Releases, from npm: three 0.188.0 (21 December 2026), @babylonjs/core 9.40.0 (14 December 2026), playcanvas
    2.25.0 (17 December 2026), twgl.js 7.0.6 (21 December 2026); ogl 1.0.11 (January 2025), regl 2.1.1 (November
    2024), picogl 0.17.9 (January 2022). Sizes are of the released files.
