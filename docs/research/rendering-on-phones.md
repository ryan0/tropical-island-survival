<!-- A day's reading on 25 December 2026, by an Opus helper to a written brief ("lean and clean"). Nothing in it was read on a phone. -->

# How a page like ours is best drawn on phones' graphics cards, the Pixel 10's first

The changes worth trying come first, the reasons and their sources after them. "Counted" was counted in the build of
25 December, one frame at each of eight places at the phone's size (618 by 1290 dots); "reckoned" is arithmetic on
those counts. **No saving here has been read on the phone.** Letters in square brackets are sources, at the end.

## Three facts to act on whatever else is done

- **Chrome 160 (stable on 5 January 2027) holds this card's shaders to 60 numbers handed from corner to dot, in 15
  lots of four; a shader over that does not link.** We are inside: the most is 38 declared, 35 used, 12 lots (the sea
  plants'; the breaker 34). `docs/DEVICE_NOTES.md` ("the 60 once written here ... was undone") is right for Chrome 159
  and wrong from 160. The same version makes every `mediump` a `highp` on this card: half precision is worth nothing
  on the Pixel 10 for good.
- **Chrome on Android gives pages 60 frames a second at most, on 90 and 120 Hz screens too**
  (`ThrottleMainFrameTo60Hz`, on by default in 159). It can be switched off for our own readings, and the phone then
  says how much is to spare (last section).
- **From Chrome 158 each change of the picture drawn into is a flush on this card.** Counted: 11 such changes a frame
  where 7 would do (two of the clouds, the swash, the crest's state, the picture under the sea, its copying out, the
  screen; the foam's, where it is redrawn, adds two).

## The list, most promising first

Safe enough to do at once: the free half of 1, all of 4, and 13. To be read on the phone before any work: 3, 6 and 8.

**1. Draw the crest's state a frame ahead, and not at all when no breaker is drawn.**
`src/sea/crest-state-picture.ts`, `src/main.ts`. It is the one picture that is drawn in a frame and read by *corners*
in the same frame. A card of this kind works out the corners of one frame while it still colours the last; corners
that wait for a picture drawn just now must wait for all the colouring queued before it, so the two go one after the
other. (Arm, Apple and Imagination all name this as the thing to avoid.) *Saving:* nothing to several ms, up to the
whole time the corners take (reckoned 2 to 4 ms on land): the widest range here, and cheap to find out. It came in on
25 December, the day the phone was called "a bit worse". *How:* two pictures in turn: at the start of frame n draw the
state for the time frame n+1 will be drawn at (so the waves' clock must be settled a frame early), and read the one
drawn in n-1. Drawn *last* in the frame it would wait just the same. First and freely: skip it when neither the
breaker nor its cloud is drawn (it is drawn in the forest too). *Risk:* low; a crest off its mesh if the clock is not
the same. *Others:* the same gain on Mali and iPhones; Adreno loses its early sorting of corners by it too. *Test
here:* `tools/look/same-pictures.ts`; the gain only on the phone: freeze the picture and read the rate in the grove,
where it shows nowhere.

**2. Hand fewer numbers from corner to dot.** `src/sea/water-as-fog.ts`, `src/core/shadow-reading.ts`,
`src/world/plants/leaf-light.ts`, and three.js's Lambert chunks. This card writes every corner to memory with all it
hands on. Counted: 20 to 33 numbers a corner on land; 474 thousand corners looking inland from the shore, 610 thousand
in the grove. Reckoned: 50 and 65 MB a frame, written and read back; with the packing below 33 and 41 (**-35%**).
Packing, with the same light: the sun's light in front and behind and the sky's share are one number each, not three
(one sun and one sky light all of them: 12 numbers become 3; the two colours are uniforms); `fogDepth` is
`-vPlaceFromEye.z`; `vPlaceFromEye.w` is a dot product with a uniform; the shadow's fourth number is always 1.
*Saving:* reckoned 0.5 to 1 ms on land (all the plants cost 12 ms on 21 December, when they were some two million
corners: 5 or 6 ms a million; taking half of that for what a corner hands on), looking inland or back at the island;
nothing looking out to sea. *Risk:* middling, for it touches every Lambert shader; pictures must differ by rounding
alone. The camp fire's lamp, if it is ever lit in these shaders, needs its own numbers. *Others:* Mali and iPhones the
same way; Adreno holds each in a register. *Test:* `tools/look/same-pictures.ts`, then the count again (each thing
drawn, its corners, and the numbers its program hands on).

**3. No `discard` in the shader of a solid thing that is not dissolving just now.** `src/world/dissolving.ts`. Rocks,
trunks, corals, driftwood, shells and the far mounds all end in the stipple's `discard`. Counted: 24 to 40% of the
corners on land are solid things so drawn, beside 50 to 66% that are true cut-outs. A card that finds what is hidden
before it colours cannot do so for a shader that may leave a dot out: such a thing hides nothing in time, and is
itself coloured where something drawn after it covers it. *How:* two programs a kind, the stippled one only for
squares part gone (`goes` > 0), the whole one built after the start so that the start is no longer. *Saving:* reckoned
1 ms or less in the grove, more over the reef under water and at rocks. The panel's `no stipple` gave nothing at the
hedge, where the leaves' own cut-out remained; **read it at the reef, at rocks and among trunks first: that is this
change's whole gain.** *Risk:* low; more programs (see 12). *Others:* the most on iPhones and Mali (before G725), some
on Adreno.

**4. The passes' housekeeping: five small things, the same pictures.** `tools/three-patches-plugin.ts`,
`src/shaders/picture-drawn-once.ts`, `src/sea/under-water-picture.ts`.
 a. **Our hint that the samples are done with comes too late, and costs a change of picture.** Chrome flushes as the
    picture drawn into changes, before the copy, so colours *and depths* are already written out; ANGLE then binds the
    samples again to pass the hint on. Tell the card before the copy, while they are still bound:
    `invalidateFramebuffer(FRAMEBUFFER, [DEPTH_STENCIL_ATTACHMENT])`, and nothing after.
 b. three.js binds the samples for drawing once more after the copy: leave that out.
 c. `createPicturePainter` goes back to the screen after each picture, four times a frame, and nothing is drawn there:
    go straight on to the next.
 d. The picture under the sea makes all its 9 smaller copies and reads three at most (8 dots x 0.75: copy 2.6). Set
    `TEXTURE_MAX_LEVEL` to 3.
 e. The shadows' picture, when it is redrawn: only its colours are read (three.js packs the depth into them), so give
    up its depths before leaving it. (Its half is also cleared through a colour mask, which costs this card two whole
    drawings of it; twice a second, so it can wait.)
 *Saving:* 11 changes become 7, about 3 MB a frame not written, 6 small passes gone: reckoned 0.2 to 0.8 ms, and some
 heat. *Risk:* very low. *Others:* the same on Mali (whose driver flushes at each change too) and Adreno. *Test:*
 `tools/look/same-pictures.ts`; count the changes of picture in a frame.

**5. The sea's shader: hold fewer values at once, and be shorter far off.** `src/sea/water.frag.glsl`,
`src/sea/water-materials.ts`. It is the dearest thing on the shore (8 ms and more after the mirror, 23 December), and
the phone paid 3 to 6 ms for code that never ran. That is what makers say a long shader does: the registers for its
widest moment are set aside for every dot, so fewer dots are worked on at once, and the code does not fit its cache.
So look for the *widest moment*, not the sums: work a value out where it is used (265 found this), do the foam's and
the glints' readings one after the other, and give the sheets beyond some distance a program without what cannot be
seen there. *Saving:* the largest on the shore, 2 to 5 ms if found. *Risk:* middling. *Test here:* nothing on this
machine shows registers; **Arm's `malioc` does** (offline, for Linux, a download in Arm Performance Studio and free as
far as we know; it says registers, spills and cycles for a Mali, which is the best guide to be had without the phone).
Ryan's to install.

**6. Two samples, not four, in the picture under the sea.** `src/sea/sea-config.ts` (`samples`). Imagination: 2 are
all but free, 4 "will noticeably impact". *Saving:* unknown, reckoned 0.2 to 0.6 ms; bounded by `hard edges under the
sea`, which has still to be read on the phone. *Risk:* the coral's edges under water: a blind test. *Others:* 2 are
free on Adreno; 4 are nearly free on Mali and iPhones.

**7. Triangles smaller than makers advise.** `src/world/plants/far-shapes.ts`, the detail distances. Counted: 405
thousand triangles on 797 thousand dots looking inland, 514 in the grove: two dots of the screen for each asked for
(some are off it or turned away, and some lie over others). Makers ask for 10 to 32. The heaviest at the grove are the
tree heliotrope (12 of 65 MB, and 5 more for its near shape), the beach shrub (8), the grove tree and the turf (5
each); at the break looking back the palms' fronds (6) and the screw pine (5). The driftwood sticks share no corner at
all (390 corners for 130 triangles). *Saving:* goes with the corners; the 21 December cut is the proof. *Risk:* the
look: blind test, one kind a time.

**8. Solid things first, then cut-outs, nearest first: as a switch for the phone to answer.**
`src/world/nearest-first.ts`. We draw trunks and leaves together, nearest first, and the ground after them.
Imagination and Apple say: everything solid, then cut-outs, then blended; the order within the solid does not matter
to them. But our ground is the dearest shader on land and leaves hide much of it, so theirs may lose here. *Saving:*
unknown, either way. *Risk:* none to the picture. *Others:* on Mali and Adreno nearest first is right, so this could
be only for PowerVR and Apple. Worth trying after 3, not before: until then trunks and rocks are not solid to the
card.

**9. Step down when the phone grows hot, and up again.** `src/core/automatic-quality.ts`. It settles for good after
the first 90 frames quicker than 24 ms, while the phone is cool, and steps only above 36 ms. The Pixel 10's card runs
at 396 MHz or 1.1 GHz and little between, and phones hold 3 to 6 W, not the first minute's. Watch the share of late
frames all along, and change the dots by a tenth at a time, both ways. *Saving:* steadiness, not speed. *Risk:* the
look (Ryan's word on how few dots are too few). *Others:* matters most on the cheap ones.

**10. Corners' data in one packed buffer.** `src/world/plants/*`, `instances.ts`. Counted: 44 to 68 bytes a corner in
4 to 8 separate buffers, all 32-bit floats: directions fit in 4 bytes, colours in 4, picture places in 4: about 24.
Makers: one interleaved buffer for PowerVR and Adreno; place apart from the rest for Mali and iPhones. *Saving:* small
(under 0.5 ms), for an instance's corners are read again from a cache. *Risk:* low. More of the program's time may go
with it: three.js sets 370 to 480 pointers a frame, 2 to 4 for each thing drawn.

**11. Which pictures need half floats.** `src/sea/foam-picture.ts`, `crest-state-picture.ts`. Four half floats a dot
count as two readings on PowerVR. Where 8 bits or fewer channels do (`RG16F`, `RGB10_A2`), use them. *Saving:* small.
*Risk:* banding.

**12. Fewer programs.** Counted: 113 built, 91 when only the numbers written into them differ, and three are the same
to the letter (23, 24, 32: driftwood). Chrome keeps **no** built programs for this card between visits (its driver bug
list, 496), so each opening of the page builds them all. The numbers could be uniforms: five programs for rocks are
one, twelve for leaves are four. *Saving:* the opening, and changes of program (117 a frame looking inland). *Risk:*
low, but a number in a uniform is not folded away: only where it is not used in the dearest sums.

**13. A test at 15 lots of four and 60 numbers.** `tests/shaders-compile.spec.ts`, beside the one at 13 pictures; and
mend `DEVICE_NOTES.md`. No saving: it keeps Chrome 160 from taking a shader away unseen.

## Not worth doing (looked at, and why)

- *Half precision for the Pixel's sake:* Chrome 160 undoes it. (It would help Mali, Adreno and iPhones: a later pass,
  if those are ever short.)
- *A drawing of depths alone first:* every maker says no.
- *`stencil: false` for the canvas:* Chrome makes 24 + 8 bits either way.
- *Compressed pictures (ASTC, ETC2):* readings are not what this phone is short of; ours are painted at start-up and
  would have to be packed there. Only if memory runs short on iPhones.
- *Merging draws (`WEBGL_multi_draw`):* saves the program's time, not the card's; `program`'s to judge.

## Reading the phone better

- **Above 60:** the flag for the 60 cap has expired from `chrome://flags` in 159, but with a cable: switch on
  `chrome://flags/#enable-command-line-on-non-rooted-devices`, send the line below, and force-stop Chrome. With Smooth
  Display on, a frame of 9 ms then reads 110 and not 60. (From Chrome's source; not tried.)

  ```
  adb shell 'echo "chrome --disable-features=ThrottleMainFrameTo60Hz" > /data/local/tmp/chrome-command-line'
  ```

- **The card's own time:** `chrome://flags/#enable-webgl-developer-extensions` is what lets Android's Chrome offer
  `EXT_disjoint_timer_query_webgl2`. Whether Imagination's driver answers it is not known: ask the page.

---

# What was found, and how sure it is

**How sure** is said after each fact: **maker** (the card's or the browser's maker says so in its guide), **code**
(read in Chrome's or ANGLE's own source), **measured** (and by whom), **counted** (in our own build, by us),
**reckoned** (arithmetic on those), **hearsay** (a forum, a review, one voice). Nothing here was read on a phone by
us.

## 1. The Pixel 10's card: PowerVR DXT-48-1536

**How it works.** Two halves. First every corner of the picture is worked out, and what it hands on is written to
ordinary memory with, for each tile of the screen, a list of the triangles in it (the *parameter buffer*). Then the
tiles are coloured one after another in memory on the chip: first which triangle shows at each dot, then the colour of
that one alone. [maker: Imagination, *Vertex processing* and *Further TBDR details*, [I1][I2]]

| What it charges for | How sure |
|---|---|
| **Each number a corner hands on** takes room in the parameter buffer and time to work out. | maker [I3], and "each varying requires additional space in the parameter buffer", quoted in [A1] |
| A full parameter buffer means the picture is drawn in parts, each part written out and read back. It is sized so that most programs never meet it. | maker, on its forum, 2012 [I4]; that the driver tries first to grow it: hearsay. How large it is on this phone: **not known** |
| **Small triangles**: avoid those under 32 dots. Those under one dot are thrown away, but their corners are paid for. | maker [I5] |
| **Order**: solid, then cut-out, then blended. Distance does not matter among the solid; it may help among the cut-out. | maker [I6] |
| **`discard`, and alpha to coverage**: the depth is not known until the shader has run, and what comes after in the tile waits for it. | maker [I7] |
| **Changing the picture drawn into**: finish one before the next, and never come back to it. | maker [I6] |
| **A whole clear is free; a clear through a colour mask costs two full-screen drawings.** Tell the card that depth and stencil are done with *before* leaving a picture. | maker [I8] |
| **2 samples are "virtually free", 4 "will noticeably impact"** (smaller tiles, so more of them); the family this card belongs to may bear 4 better. | maker [I9] |
| Long shaders by their **registers**: how many values must be held at once, not only how many sums. | maker [I10] |
| Half precision would halve that, but Chrome 160 takes it away on this card. | maker; code [C1] |
| A picture of four half floats counts as two readings. A reading at a place the shader works out is no longer dear. | maker [I11] |
| Corners' data in one interleaved buffer, indexed and in an order kind to its cache; faces turned away left out. | maker [I12] |
| The corners of one frame should be worked out while the last is still being coloured. | maker (Imagination, Arm [M2], Apple [A2]) |

**Its clock.** It runs at 396 MHz or 1.1 GHz and all but never between, in bursts; the card's own power at the high
clock rose from 275 to 480 mW in a game. [measured: Android Authority, a system trace of four minutes of one game,
2025, [P1]] So a scene that is just too much for the low clock is drawn now at one and now at the other, and **a dip
that keeps time with nothing of ours may be the clock's.** [our inference]

**Heat.** Reviewers disagree: 95% of its speed kept through 20 minutes [measured: Notebookcheck, Pro XL, [P4]], 86%
[measured: HotHardware, [P5]], quicker to heat than the year before's card, and to slow than the Pixel 9 [measured: Android Authority, 2025 and July 2026, [P2]].

**Driver.** Sold with 24.3; a newer one came with Android 16's QPR3 beta at the end of 2025; by Android 17 most of its faults in well-known games were gone. [Android Authority, [P2]] Its own OpenGL ES driver is still used on the Pixel 10; the
Pixel 11 (an older design of card, CXTP-48-1536) has gone over to ANGLE on Vulkan. [measured: the same, [P3]]

**What Chrome does because of this driver.** [code: ANGLE's list of workarounds compared branch by branch, [C1];
Chrome's list of driver bugs, [C2]]

| Chrome | On Imagination's cards | What it means here |
|---|---|---|
| now | built programs are not kept between visits (bug list 496) | every opening builds all 113 |
| 154 on | 13 pictures to a shader (491) | known; a test holds it |
| 157 on | a flush before mipmaps are made | one a frame, for the picture under the sea |
| **158 on** | **a flush at each change of the picture drawn into**, while the old one is still bound | 11 a frame; our hint after the copy comes too late |
| **160** (stable 5 January 2027) | **15 lots of four, 60 numbers in all, or the program does not link**; all precision made high; outputs given a value at the start | we have at most 12 lots and 38 numbers; a test is wanted |

## 2. The others

| Phones | Card | What it finds dear | What it bears well | Limits a page meets |
|---|---|---|---|---|
| **Pixel 10** | PowerVR DXT-48-1536 | numbers handed on, `discard`, long shaders, changes of picture | hidden solid things, picture readings, 2 samples | 13 pictures; 60 numbers from Chrome 160 |
| **iPhones** (the most sold phone in every quarter of 2026) | Apple, a cousin of PowerVR | the same: corner waits for a picture just drawn, passes, `discard`; solid, then cut-out, then blended | hidden solid things in any order, 4 samples, half precision | 16 pictures, 31 lots; **memory: the page is ended, not slowed** |
| **Pixel 6 to 9; Galaxy A17 (Mali-G68), A07 (Mali-G57); Redmi A5 (one core of Mali-G57)** | Arm Mali | writing pictures out to memory; copying out samples by a blit; each change of picture; `discard`, until G720/G925's new way | 4 samples if never written out; half precision | 16 pictures; 15 lots or more |
| **Galaxy S26 Ultra; the other S26 in North America, Japan and China** | Qualcomm Adreno | `discard`, blending or masked writes *early* in the frame (its first sorting by depth is off from there on); pictures read by corners (each corner is worked out twice); shaders longer than its cache | 2 samples; half precision; solid things nearest first | 16 pictures; 15 lots or more |
| **S26 and S26+ elsewhere; some S24** | Samsung Xclipse (AMD) | **no tiles: it draws straight to memory**, so covering a dot twice costs memory each time | many corners; changes of picture (our inference from that) | 16 pictures; ANGLE on Vulkan |
| **the cheapest older Androids** | PowerVR GE8xxx, Mali-G52, Adreno 610 | everything | nothing | GE8320 has about half the speed of *one core* of Mali-G57; Chrome cannot bring the page back after a lost context |

Sources, in order: section 1; Apple [A1][A2][A3] (maker) and ANGLE's Metal part [C3] (code); Arm [M1][M2] (maker);
Qualcomm [Q1] (maker); Samsung's own engineer: "some Samsung handsets are now based on an IMR", and that the S24's
card is AMD's RDNA 2 [S1] (maker), ANGLE on Vulkan from a public survey [W1]; best sellers from Counterpoint [B1]
(measured); A17, A07 and Redmi A5 from GSMArena; relative speed of the cheap ones from Notebookcheck's games
(measured, small samples). Which A-series phones carry which card changes by year and country: only the ones named
were looked up.

**Arm Mali, more closely** [maker, M1]. Corners are worked out in two halves: places first, the rest only for
triangles that show; so the place belongs in a small buffer of its own and everything else in a second one. 10 to 20
dots to a triangle at least. No drawing of depths first. Its driver flushes at each change of picture. Four samples
resolved on the chip cost 0.5 GB a second at 1080p60; copied out by a blit, 3.9: three.js 0.128 does the second for
our picture under the sea, and WebGL offers no other way that was found. From G725/G925 the card finds hidden dots
behind cut-outs too, and order stops mattering, until the first draw that is not fit for it.

**Qualcomm Adreno** [maker, Q1]. The early sorting by depth ("LRZ") is not written by what may discard, and is off
until the next clear once something blends or writes through a mask with depth on. So: solid first, cut-outs late. A
corner's shader that reads pictures pays twice, and with enough of them the driver gives up tiles altogether. Our
breaker's and its cloud's corners read five or six.

**Apple** [maker, A1 to A3]. Three classes, drawn in this order: solid, "feedback" (discard, or a depth written by the
shader; "alpha tested foliage falls into this category"), blended. No drawing of depths first. A picture made in one
pass and read by the *corners* of the next leaves a hole in the frame. Memory: Safari ends a page over a limit of its
own, well below the phone's; several reports since iOS 26 of pages that ran on iOS 18 [hearsay: three.js's forum,
April 2026; WebKit bugs 300782, 290623]. **How much is allowed is not published.**

**Xclipse.** A fault: on Android 15, corners' data that ends exactly at its buffer's end is drawn broken; browsers pad
it with one more corner. [Firefox bug 1983036]

## 3. Limits

- *Pictures in a shader:* 13 on the Pixel 10, 16 everywhere else that matters. [code C1, C3; survey W1]
- *Numbers from corner to dot:* 15 lots of four are had by every browser surveyed, 16 by 99 in 100, 28 by 96.
  [measured, W1] So 15 is the rule to keep for all.
- *Size of a picture:* 4096 everywhere, 8192 in 98 of 100. Chrome holds Android to 8192. [W1; code]
- *Samples:* 4 everywhere; Chrome holds Android to 4. [W1; code]
- *Losing the context:* Chrome blocks a page that loses it (`docs/DEVICE_NOTES.md`); on PowerVR GE8xxx it does not
  come back at all. [code C2, entry 299]

## 4. Keeping the rate, and heat

- **Chrome on Android gives a page 60 frames a second at most** since `ThrottleMainFrameTo60Hz` was switched on by
  default (it is on in 159; not in apps that show pages inside themselves). [code C4] **Safari on iPhones too**, by a
  setting in its Feature Flags, and 30 in Low Power Mode. [code and engineers' words: WebKit's own commit, A4] So a
  frame has 16.7 ms on every phone, and one that takes 17 waits for the next: 30, not 58. A "45" is a mix of the two
  (as `DEVICE_NOTES.md` has it).
- **A phone holds 3 to 6 W in all, however long; 8 or 9 for moments.** Power goes up about with the square of the
  clock. When Samsung's engineers help a studio, they first lock the phone to the speed it can hold for ever, and tune
  for that. "Testing for 30 seconds, and then letting the device cool down" misleads. [maker, S1]
- **Memory is what costs power**: arithmetic has got cheaper much faster than memory has. [maker, S1; Arm M1] So
  writing and reading less (the first four changes above) counts twice: now, and after ten minutes.
- Google's advice to games: ease off as the phone warms and before it slows, and test for 15 minutes or more. [maker,
  G1] A page cannot ask how warm the phone is; it can only watch its own late frames.
- *For our own readings, then:* the first minute flatters. Read the rate after ten minutes in one place as well, on
  the battery, and say which it was.

## 5. Where this differs from what the project believes or does

1. `DEVICE_NOTES.md`, "Shadows on the Pixel 10": the limit of 60 numbers is back in Chrome 160 (change 13).
2. The hint in `tools/three-patches-plugin.ts` that the samples are done with saves nothing from Chrome 158 on, and
costs a flush (change 4a). It was right for the Chrome before.
3. `nearest-first.ts` says that among leaves nearest first "is the only saving there is". True of leaves; but trunks,
rocks and corals would be spared without any order if their shaders held no `discard` (changes 3 and 8).
4. `DECISIONS.md` 265 (the crest's state in a picture) saves arithmetic at each corner, and may cost more than it
saves by making the corners wait (change 1).
5. "60 is all its screen shows" (`DEVICE_NOTES.md`): it is Chrome that stops at 60; the screen has 120.
6. *Agreed with:* corners are what this phone pays for; half precision gives nothing; readings are cheap and
arithmetic dear; code that never runs is paid for; what is read early and used late, every dot pays for; no drawing of
depths first; asking what shows by `ANY_SAMPLES_PASSED` and reading the answer when it is there.

## 6. Not known

- How large the parameter buffer is here, and whether the island ever fills it. (A sign would be a sudden step in the
  time of a frame as corners grow, not a slope.)
- Whether this driver really makes corners wait for a whole earlier picture, or only for what they read: change 1
  stands on makers' general word.
- Whether a cut-out leaf that covers solid ground spares the ground its colouring here (change 8).
- How many registers this card gives a dot before it slows. Imagination publishes no number, and its free shader tool
  (PVRShaderEditor; an account is needed) could not be confirmed to know this family.
- Whether `EXT_disjoint_timer_query_webgl2` answers on this driver.
- Xclipse's habits beyond "no tiles"; how much memory iPhones allow a page.

## Sources

Imagination, all under `https://docs.imgtec.com/`: [I1]
`starter-guides/powervr-architecture/html/topics/vertex-processing.html` · [I2] `.../further-tbdr-details.html` · [I3]
`performance-guides/graphics-recommendations/html/topics/the-parameter-buffer.html` · [I5] `.../triangle-size.html` ·
[I6] `.../sorting-geometry-effectively-on-powervr.html` · [I7]
`starter-guides/powervr-architecture/html/topics/rules/do-not-use-discard.html` · [I8]
`performance-guides/.../using-glclear-and-glcolormask-on-powervr.html` · [I9] `.../msaa-performance.html` · [I10]
`.../optimising-register-pressure-on-powervr.html` · [I11] `.../texture-sampling.html` · [I12]
`.../optimising-vertex-and-index-buffers.html`. [I4] <https://forums.imgtec.com/t/msaa-and-the-parameter-buffer/1426>

Chrome and ANGLE: [C1]
<https://chromium.googlesource.com/angle/angle/+/refs/heads/chromium/8195/src/libANGLE/renderer/gl/renderergl_utils.cpp>
(and 8103, 8127, 8154 in place of 8195), `FramebufferGL.cpp`, `StateManagerGL.cpp` beside it · [C2]
<https://chromium.googlesource.com/chromium/src/+/refs/heads/main/gpu/config/gpu_driver_bug_list.json> · [C3] ANGLE's
`src/libANGLE/renderer/metal/DisplayMtl.mm` · [C4]
<https://chromium.googlesource.com/chromium/src/+/refs/branch-heads/8154/cc/base/features.cc>

Arm: [M1] *Arm GPU Best Practices Developer Guide* 3.4,
<https://documentation-service.arm.com/static/67a62b17091bfc3e0a947695> · [M2] Arm at Vulkanised 2025, talk T18.
Qualcomm: [Q1] <https://docs.qualcomm.com/bundle/publicresource/80-78185-2/topics/mobile_best_practices.md> Samsung:
[S1] R. Potter, *Mobile GPU 101*, SIGGRAPH 2024,
<https://community.arm.com/cfs-file/__key/communityserver-blogs-components-weblogfiles/00-00-00-20-66/siggraph_5F00_mmg_5F00_2024_5F00_Mobile101.pdf>
Apple: [A1] quoted by A. Rosenzweig, <https://alyssarosenzweig.ca/blog/asahi-gpu-part-5.html> · [A2]
<https://developer.apple.com/videos/play/wwdc2020/10632/> · [A3]
<https://developer.apple.com/videos/play/wwdc2020/10602/> · [A4]
<https://mail-archive.com/webkit-changes@lists.webkit.org/msg241179.html> Google: [G1]
<https://developer.android.com/games/optimize/adpf/best-practices-adpf> The phone: [P1]
<https://www.androidauthority.com/tensor-g5-gpu-clock-3599280/> · [P2]
<https://www.androidauthority.com/pixel-10-tensor-g5-benchmarks-3591999/>,
<https://www.androidauthority.com/pixel-10-gaming-android-17-update-pixel-11-worried-3693728/> · [P3]
<https://www.androidauthority.com/pixel-11-angle-gpu-test-gaming-problem-3712446/> · [P4]
<https://www.notebookcheck.net/Google-Pixel-10-Pro-XL-and-Tensor-G5-deliver-class-leading-stability-in-GPU-test.1097994.0.html>
· [P5] <https://hothardware.com/reviews/pixel-10-series-review?page=2> Surveys: [W1] <https://web3dsurvey.com/webgl2>
(no split by phone) · [B1] <https://counterpointresearch.com/en/insights/global-smartphone-sales-top-10-best-sellers>
