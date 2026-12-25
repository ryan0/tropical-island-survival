# Judging a phone from this desk (25 December 2026)

What can be known of a phone's frame without the phone, and of phones we do not have. How to measure the one
we do have is in `tools/phone/README.md`; what each maker's card finds dear is in `rendering-on-phones.md`.

"Tried" was run here on this day. "Maker", "code" and "hearsay" say who is speaking where a thing was only read.

## 1. The Pixel 10's frame, guessed from counts

```
node tools/look/phone-estimate.ts dist/index.html
```

**It is a quarter off, and that is not good enough to decide by.** The phone's 22 readings by hand (8 to 24 December, five
builds, each made again from its commit and counted at the same place) were fitted with the plainest sum there is: so many
milliseconds for a frame at all, and so many for each draw, for what the corners hand on, and for the dots coloured,
each dot times the length of its shader. Each reading then guessed from the other 21
[tried; `phone-estimate.ts --readings` says it again]:

| | Off by, as a rule | At the worst |
|---|---|---|
| Each reading guessed from the others | 23% | 68% (the hedge of 8 December, the one reading with many corners), then 34% |
| The whole of the newest build read (7f584c8) guessed from the older ones | 19% | 34% |
| Saying the same middling figure for every place | 28% | |

- **Its worst misses are the ones that matter.** For the newest build it says 19 ms on the shore looking out and 21 from the
  break looking back, where the phone took 29 and 30. Both look over the breaking strips, and the shore's own strip was new in that build:
  something in them costs the phone some 10 ms that is in none of the four. The length of the corners' own shaders was counted as
  well, and explained no more of it [tried]. What was not counted: how often a corner's shader reads a picture (five or six, in the
  breaking strips), what it does over and over in a loop, and what waits for a picture drawn just before
  (`rendering-on-phones.md`, the first change it lists). So that is where to look, with the phone in hand.
- *What it does say:* of a frame of 20 to 30 ms, some 12 ms is there whatever is drawn. That is large, and could be the passes, the
  browser's own work over the page (below), or the way a screen at 60 rounds a frame up; these readings cannot part them.
- *What spoils it:* the places are guessed from words, six of the readings are ranges of 10 or 20 frames a second, six touch
  60, where the screen hides what is to spare, and it is not known how warm the phone was.
- *What this machine's own card says of the time* was tried first in place of counts, and was worse: with others at work
  here one build at one place came out at two and a half times itself.

**What would mend it is just what the measuring page collects**: at eight known places, a frame flat out with no ceiling, at
the game's dots and at two and a quarter times as many (which parts what goes by dots from all else), and what the card charges for a sum, a
picture read, a corner. Two runs of it are worth more than all 22 readings. Put them in `tools/look/phone-readings.ts` in the place of these.

**Seen on the way:** the page's style sheet laid a filter (`contrast(1.07) saturate(1.14)`) over the whole picture, which the shaders have
taken over since (25 December 2026); the sun's glare still lies over it with `mix-blend-mode: screen`, and the buttons blur what is behind them
(`backdrop-filter`). All that is the browser's work, at the screen's full sharpness and not the game's, in no count of
ours; and any of it keeps the picture from going to the screen by the shortest way. The measuring page has a condition for each:
`the browser's filter again` puts one back, so what it adds is what the change saved, and `nothing laid over the page` takes the glare, the
buttons and the words away. If the glare costs what it may, it too can be done in the last shader we have.

## 2. Phones we do not have: what this machine can imitate

```
node tools/look/on-a-lesser-phone.ts dist/index.html
```

opens the page as phones with less to give would, by software, and fails if they would refuse anything.

| What | Can it be imitated? | How |
|---|---|---|
| Pictures a shader reads, numbers handed from corner to dot, numbers told to it, the size of a picture | **Yes** [tried] | The page is told the phone's limits in place of this card's, and every shader it builds is counted against them |
| What the phone's browser does not offer (extensions) | **Yes** [tried] | Withheld from the page |
| Losing the graphics context | **Yes** [tried]: the page says so in words, and stops | `WEBGL_lose_context` |
| A slower processor | Roughly: `--slower 4` [tried: the page opened in 48 s for 20, on a busy machine] | Chrome's own throttle. It sleeps between the page's steps; a phone's slow memory and small caches are not in it |
| How much memory the page asks for | **Yes** [tried] | Every picture and list of corners the page makes is added up |
| How much a phone allows | **No** | Safari ends a page over a limit it does not publish, with no warning to the page [WebKit bug 300782] |
| Half precision | By writing the shaders anew: `--half <folder>` [tried] | See below |
| A driver's faults | **No** | All three of the Pixel 10's (`DEVICE_NOTES.md`) passed every test here |
| Speed, heat | **No** | Section 1 is the nearest |

**What it found: nothing is over, on any of them** [tried, the build of 25 December]:

| | The most the page asks for | Pixel 10 | The least a phone in use reports | An iPhone |
|---|---|---|---|---|
| Pictures a fragment shader reads | 12 | 13 | 16 | 16 |
| Lots of four numbers handed from corner to dot | 10 | 15 from Chrome 160 | 15 | 30 |
| Lots of four told to a fragment shader | 49 | 256 | 256 | 1024 |
| Lots of four told to a corner shader | 38 | 256 | 256 | 1024 |
| Dots across the largest picture | 4096 | 8192 | **4096: none to spare** | 8192 |

The page has the card keep about 205 MB. (Counted with the tests' small pictures of the clouds; a phone's are four times as
large each way, and add some 50 MB.) No phone says how much is too much; it is the figure to watch for iPhones and for phones with 4 GB.

*What common phones allow* is from a [survey of browsers in use](https://web3dsurvey.com/webgl2), Android's share of it:
13 pictures in all of them and 16 in 95 of 100; 15 lots handed on in all, 16 in 93; 256 told in all, more in
only 58; pictures of 4096 dots in all, 8192 in 98 of 100 (of all browsers). The card's own timer answers in 4 of a thousand Androids
and 8 of a thousand iPhones. The rows for the Pixel 10 are from `rendering-on-phones.md`.

**Half precision.** Desktop cards pay `mediump` no heed, so a shader that would break by it looks right here. ANGLE, the
layer Chrome draws through, could once round as a phone does (`WEBGL_debug_shader_precision`), but [the extension was
rejected](https://registry.khronos.org/webgl/extensions/rejected/WEBGL_debug_shader_precision/) and nothing of
it is left in the Chromium 158 and 159 on this machine [tried: none of its names is in the program]. So
`half-the-numbers.ts` rewrites each fragment shader as the page hands it over, so that every value kept is
rounded as a half float is.

**The island hardly minds** [tried, seven views, stills only]: with everything a fragment shader is told, handed or works
out kept to half precision, 1 dot in 100 differs clearly (2 in the worst view): the sun's glitter on the sea, which
falls elsewhere, and the edges of some leaves. No bands and no blocks. Two cautions: it cannot round the steps inside one line
of sums, so it shows less harm than there may be; and what crawls shows only in motion.

It matters only if `mediump` is ever wanted for phones with a Mali, Adreno or Apple card: on the Pixel 10 it
gave nothing (`DECISIONS.md`, 108), and from Chrome 160 it is ignored there.

**Safari.** No browser on this machine is Safari: Playwright's WebKit for Linux draws through another layer than an iPhone's
does, and would test the page's script and not its shaders. What is known: 60 frames a second unless a setting is changed
[WebKit bugs 280183, 294338]; no timer of the card's and no reading between the dots of a 32-bit picture (both are withheld by the tool above); a page that
is too large is ended without a word. An iPhone of anybody's, opened on the public site, says more than all of this: the
measuring page runs there too, though it has not been tried in Safari.

## 3. The makers' own compilers

Each turns a shader into its card's instructions and says how many cycles they take, with no phone. **None has been
installed or run.** All want an answer to one question first: does it know the card we have?

| | Imagination (Pixel 10) | Arm (most Android phones, older Pixels) | Qualcomm (Galaxy S26 Ultra) |
|---|---|---|---|
| Tool | PVRShaderEditor and its Profiling Compilers | Mali Offline Compiler, `malioc` | Adreno Offline Compiler, `aoc` |
| On Linux | Yes [[maker's forum](https://forums.imgtec.com/t/do-you-have-a-offline-complier-to-support-opengl/4123)] | Yes, 64-bit Intel or AMD [[maker](https://learn.arm.com/install-guides/ams/)] | Not confirmed |
| Cost | Free, with an account [[maker](https://developer.imaginationtech.com/solutions/pvrshadereditor)]; its terms were not read | "All features ... are available free of charge without any additional license" [maker, the same guide] | From Qualcomm's Software Center; terms not found |
| Knows our card? | **Not said.** Its list names Series 6 to 9, B and C, [not D](https://docs.imgtec.com/performance-guides/graphics-recommendations/html/topics/pvrshadereditor.html), and the Pixel 10's DXT-48 is a D | Not ours. Up to Immortalis-G925 in [8.6](https://documentation-service.arm.com/static/674866c827eda361ad4dc590) | Not ours |
| Takes WebGL's shaders? | GLSL for OpenGL ES | GLSL for OpenGL ES | Vulkan's, [as Meta describes it](https://developers.meta.com/horizon/documentation/unreal/unreal-adreno-offline-compiler/): ours would need translating |

**Worth doing: Arm's.** It is free, runs here, reads our language, and speaks for the largest share of Android phones. It
cannot say what a shader costs the Pixel 10, but a shader's longest path and the unit that holds it up are much
the same question on any phone. To install it, by hand:

1. Download the Linux package from [Arm Performance Studio](https://developer.arm.com/Tools%20and%20Software/Arm%20Performance%20Studio#Downloads)
   (`Arm_Performance_Studio_2026.5_linux_x86-64.tgz` when this was written).
2. Unpack it and try the compiler. (The version in the name is that of the file.)

```
tar xzf ~/Downloads/Arm_Performance_Studio_2026.5_linux_x86-64.tgz -C ~
```

```
~/Arm_Performance_Studio_2026.5/mali_offline_compiler/malioc --list
```

A shader is then asked about with `malioc --core Immortalis-G925 --opengles sea.frag`; the text to give it is the one the page
hands the browser (`getShaderSource`), with three.js's `#version 300 es` first.

**Worth a quarter of an hour: Imagination's.** Make an account, download PVRShaderEditor, and look in its list of
compilers for a D-Series or DXT core. If it is there, it is the best tool we could have: cycles for the very card. If the newest is C,
it is still a nearer cousin than Arm's. **Not worth it now: Qualcomm's.**

## 4. Phones in the cloud

Real phones, looked at and driven through the browser or from this machine.

| | Which phones | Cost | What it could tell us |
|---|---|---|---|
| [Android Device Streaming](https://developer.android.com/studio/run/android-device-streaming) (Google) | Pixel 9, 9a, 9 Pro (Mali-G715), and some of Samsung's, Xiaomi's, OPPO's, OnePlus's and vivo's. **No Pixel 10 is named** | [30 minutes a month free, then 15 cents a minute](https://firebase.google.com/docs/test-lab/usage-quotas-pricing) on a paid plan | **The most: it gives `adb`**, so `over-cable.ts` could run there as on a cable. Wants a Google account with a Firebase project, and Android Studio or Google's new `android` command |
| [Samsung Remote Test Lab](https://developer.samsung.com/remote-test-lab) | Galaxy S26 series, Z Fold8, Z Flip8, tablets | Free with a Samsung account; how much a day was not found | The published site opened in Chrome: does it draw, are there faults, and the measuring page's results, read off the screen |
| [BrowserStack](https://www.browserstack.com/pricing) and its like | Thousands, iPhones too; whether a Pixel 10, not confirmed | Paid by the month (from 39 dollars by one [third party's](https://www.softwareadvice.com/testing/browserstack-profile/) word), with a short trial | The same, and **the only iPhones here** |

What to ask of any of them: that the page draws, that nothing is missing, and **one build against another**. A phone in a
rack is on its charger and may be warm, and its screen is being filmed and sent, which its card pays for: its
rate by itself is not a player's.

## 5. What would tell us most, in order

1. The measuring page on the Pixel 10, two builds in turns, cold and again after ten minutes (`tools/phone/README.md`).
2. The same with the hold at 60 off, by the cable: it says how much is to spare where the screen now says 60.
3. The published site and its measuring page on one Galaxy S26 (Samsung's lab) and one Pixel 9 (Google's): the two
   other kinds of card, for nothing.
4. An iPhone of anybody's, for five minutes.
