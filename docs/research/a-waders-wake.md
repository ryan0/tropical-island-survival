<!-- Notes from a night's reading on 27 November 2026, by an agent to a written brief, for the rework of the wake a wader or swimmer makes (src/shaders/shared/wake-rings.glsl) and of his shadow on the floor. Kept as written. What it could not confirm is marked so. -->

# A wader's wake: research notes

27 Nov 2026. Web research, arithmetic and twelve photographs (`docs/reference-photos/wading-wake.md`).
"Confirmed" means read in the source at the URL given. "Search summary" means a search engine's digest of the
source, not the source. "Computed" means worked out by me from a confirmed formula (Python; g = 9.81 m/s², surface
tension over density T = 7.3e-5 m³/s², viscosity ν = 1e-6 m²/s, n = 1.333). "Seen" means in a photograph of the
set, named in brackets. "Inferred" and "recalled" are mine and unconfirmed. U = the wader's speed, k = 2π/λ,
s = the surface's slope, d = the water's depth, r and t = distance from and time since a disturbance.

## What to build on

1. **Nothing leads a moving wader:** his waves' energy travels at half his speed or less, so it falls behind,
   within 19.5° of his track; ripples ahead reach 1 cm. He sees his wake looking back, or when he stops.
2. **Behind him is a V, not rings:** two arms of 2 to 4 straight crests 1.5 to 2.5 m long, spaced by his speed,
   `(2/3)·2πU²/g` (0.11 m at 0.5 m/s, 0.43 m at 1.0); between them a streak of crinkled ripples of 2 to 8 cm.
3. **Rings come only from a plunge** and are never even: spacing `8πr²/(g·t²)`, crests outrunning the band 2:1.
4. **It is weak:** slope 0.02 to 0.07 beyond half a metre, the wind's own being 0.055 to 0.115; viscosity does
   not end it. On the floor its crests shade ±10 to 30 % under a net of ±100 %; looking down he sees no rings.
5. **The shadow** is 0.17 to 0.2 of the sunlit floor and bluer, sharp to 1 cm in thin water; under 0.3 to 1 m
   its edge wanders 1 to 10 cm with the ripples, and the bright lines stop at it.
6. A form with no texture: two patches of straight crests launched at each step (the end of section C).

## A. What the water does

### A1. A leg moving steadily

Deep-water dispersion with surface tension, `ω² = g·k + T·k³` (confirmed, Moisy and Rabaud 2014,
https://ar5iv.labs.arxiv.org/html/1406.0422). Computed from it: least phase speed `(4gT)^¼` = 0.231 m/s at
λ = 1.71 cm; least group speed 0.178 m/s at λ = 4.4 cm (the paper: 0.77 of the least phase speed; Wikipedia:
0.23 m/s and 1.7 cm, https://en.wikipedia.org/wiki/Capillary_wave).

- **Below 0.23 m/s no steady wave forms** ("If U < c_m then no waves can follow the disturbance", Gjevik,
  Pedersen and Trulsen's Oslo notes, §5, https://www.mn.uio.no/math/personer/vit/karstent/web/MEK4320kompendium.pdf;
  so too Moisy and Rabaud). That is for straight, steady motion: an object on a circle radiates at any speed
  (confirmed, https://arxiv.org/abs/0704.3990), so a leg that starts, stops and swings always makes some waves
  (inferred).
- Above it two trains keep pace: gravity waves behind and capillary waves ahead (confirmed, Oslo notes). Computed,
  with how far ahead the capillaries get in their life `1/(2νk²)`:

| U | behind, straight astern `2πU²/g` | ahead | reaches ahead | hump `U²/2g` |
|---|---|---|---|---|
| 0.3 m/s | 0.05 m | 5.7 mm | 49 mm | 0.5 cm |
| 0.5 m/s | 0.16 m | 1.9 mm | 11 mm | 1.3 cm |
| 0.75 m/s | 0.36 m | 0.8 mm | 3 mm | 2.9 cm |
| 1.0 m/s | 0.64 m | 0.5 mm | 1 mm | 5.1 cm |
| 1.5 m/s | 1.44 m | 0.2 mm | 0.4 mm | 11.5 cm |

- **The wedge.** A wave travelling at θ to the track has `k = g/(U²·cos²θ)`. Each arm lies `asin(1/3)` = 19.47°
  off the track (confirmed, https://en.wikipedia.org/wiki/Kelvin_wake_pattern). On the arm θ = 35.26°: `λ =
  (2/3)·2πU²/g` (0.107, 0.24, 0.43 m at 0.5, 0.75, 1.0 m/s), the crests lie 55° to the track, and the energy
  runs at `0.408·U` along θ, which is U/3 forward and 0.236·U outward over the ground (computed).
- **Everywhere in the wedge** (computed; agrees to four figures with Eq. 21 of Colen and Kolomeisky,
  https://ar5iv.arxiv.org/html/1902.01884). x = distance astern, y = distance off the track, τ = |y|/x,
  q = √(1 − 8τ²) (no wave where 8τ² > 1). Waves across the track have `T = 2τ/(1 + q)`, the arms' waves
  `T = (1 + q)/(4τ)`; each has phase `(g·x/U²)·(1 − T·τ)·√(1 + T²)` and wavenumber `(g/U²)·(1 + T²)`.
- **Size and speed** (confirmed, Moisy and Rabaud). A body makes most strongly waves of about its own length.
  Cylinders 3 and 6 cm across kept Kelvin's angle up to `U/√(gD)` = 1.5, which a leg 0.12 m across reaches at
  1.6 m/s (computed): **a wader's wedge is always the full 19.5°.** Between 1 and 1.94 times the least speed
  (0.23 to 0.45 m/s) there are no arms, only "smooth and slightly curved capillary ripples in front".
- **Depth.** The pattern is deep water's while `U/√(g·d)` is small (0.58 at 1.0 m/s in 0.3 m); the wedge opens
  to 90° as it reaches 1 (search summary, https://icce-ojs-tamu.tdl.org/icce/article/download/2034/1706/8979).
  Waves shorter than twice the depth do not feel the floor (2 % slower at λ = 1 m in 0.3 m, computed).

**The body is blunt, so much of what it makes is not waves** (confirmed, Ageorges et al. 2019, cylinders 1.4 to
16 cm towed at `U/√(gD)` 0.2 to 2.4, https://arxiv.org/pdf/1905.08015):

- A fountain climbs the front, its height going as U² and following Bernoulli at low speed (`U²/2g`, the
  table); a hollow sinks behind, its depth going as U² too. "V-shaped wakes" show in their measured surfaces.
- Eddies are shed at `0.2·U/D`: 0.8 Hz for a leg at 0.5 m/s, 1.7 Hz at 1.0 (computed). At the surface the
  orderly shedding gives way to small eddies (search summary, Koo et al. 2010,
  https://user.engineering.uiowa.edu/~yng/papers/FEDSM-ICNMM2010-30102.pdf).
- **Air is drawn down from about 0.75 m/s.** A 5 cm cylinder: none at 0.68 m/s, bubbles in the wake at 0.78, in
  the hollow at 0.91; a 16 cm one: 0.75 and 1.25 m/s (computed from their Froude numbers).

**What is seen at each speed** (inferred from the above and the photographs):

| U | the surface | what shows |
|---|---|---|
| under 0.23 m/s | hump under 3 mm, no waves | nothing (seen, standing: `mombasa-…`) |
| 0.23 to 0.45 | ripples of 0.5 to 10 cm wrapped round each leg, 2 to 8 cm ahead | fine arcs within 0.1 to 0.4 m of the feet (seen: `own-feet-standing-…`, `own-foot-clear-shallows-…`) |
| 0.45 to 0.75 | arms with crests 0.09 to 0.24 m apart, hump 1 to 3 cm, eddies at about 1 Hz | the V and the crinkled streak (seen: `campeche-…`) |
| 0.75 to 1.0 | crests 0.24 to 0.43 m apart, hump 3 to 5 cm, air drawn down | bubbles and foam beside the leg (seen: `own-leg-moving-…`), broad low crests |
| 1.5 (running, ankle deep) | hump 11 cm; in 0.3 m of water the wedge starts to open | spray and white water |

### A2. Rings from one disturbance

In two dimensions, a hump of area Q let go from rest in deep water (the Cauchy-Poisson problem):
`η = Q·√g·t / (2·√π·x^1.5) · cos(g·t²/(4x) − π/4)` where `g·t²/(4x)` is large; the local wavelength is
`8π·x²/(g·t²)`, and a crest keeps `g·t²/(4x)` constant, so it moves at `2x/t` (confirmed, Oslo notes, §2.7).
Round a point, for a hump of volume Q and radius a, by the same method (derived by me; against the full
integral, done numerically for a = 0.08 m, out by at most 18 % of the band's greatest height at 2 s, 7 % at 5 s):

- `k0 = g·t²/(4r²)`, phase `φ = g·t²/(4r)`, height `η = Q·k0/(√2·π·r) · exp(−(k0·a)²/4) · cos φ`,
  slope outward `s = Q·k0²/(√2·π·r) · exp(−(k0·a)²/4) · sin φ`. Q in m³, η in m.
- **Spacing** `8π·r²/(g·t²)`: wide outside, tight inside, and at one place it shrinks as 1/t². **Crests run at
  2r/t**, twice the band's speed: they are born at its inner edge, pass through it and fade at its front.
- **The size sifts the wavelengths:** waves shorter than about 2π·a are missing (Oslo notes: no capillary waves
  "unless L < λm", 1.7 cm). The steepest ring has `k0 = 2/a`, so it travels at `√(g·a/8)` (0.31 m/s for a =
  0.08 m, 0.43 for 0.15), and its slope is `0.33·Q/(a²·r)`, which falls as 1/t.
- Computed from the full integral, Q = 1 litre, a = 0.08 m, 0.5 m of water, surface tension in:

| t | steepest slope | at r | crests at r = |
|---|---|---|---|
| 2 s | 0.078 | 0.58 m | 0.36, 0.53, 0.79, 1.45 m |
| 3 s | 0.054 | 0.95 m | 0.71, 0.89, 1.18, 1.73, 3.00 m |
| 5 s | 0.033 | 1.46 m | 1.09, 1.23, 1.41, 1.64, 1.96, 2.44, 3.21, 4.51 m |

- **A calm disc grows in the middle** at the least group speed: "the waves then propagate outside an expanding
  circle of fluid at rest" (confirmed, Wikipedia, Capillary wave). In the table its edge moves at 0.22 m/s.
- **Shallow water** adds only a front: nothing outruns `√(g·d)`, 1.7, 2.2 and 3.1 m/s in 0.3, 0.5 and 1.0 m
  (confirmed, Oslo notes, §2.9; numbers computed). A leg's waves are too short to feel the floor.
- **Why a drop's rings look even and a leg's do not** (inferred): a source under 2 cm makes ripples 2 to 6 cm
  long, which all travel at 0.18 to 0.20 m/s and so keep together (seen: `child-…`, `lake-seeley-…`). A leg's
  are 10 to 60 cm long and travel at 0.2 to 0.5 m/s, each length at its own speed.

**How they end.** A clean surface damps height as `exp(−2ν·k²·t)` (search summary, Jenkins and Jacobs 1997,
https://deepblue.lib.umich.edu/bitstream/2027.42/70585/2/PHFLE6-9-5-1256-1.pdf); under a surface film, as the
sea often has (recalled), the rate is `k·√(ν·ω)/(2√2)` (search summary, https://arxiv.org/pdf/1607.04556):

| λ | 5 mm | 1 cm | 1.7 cm | 3 cm | 5 cm | 10 cm | 30 cm | 1 m |
|---|---|---|---|---|---|---|---|---|
| life, clean | 0.3 s | 1.3 s | 3.7 s | 11 s | 32 s | 2 min | 19 min | 3.5 h |
| life, film | 0.1 s | 0.4 s | 0.8 s | 1.9 s | 3.7 s | 9 s | 36 s | 2.7 min |
| travels in a film life | 5 cm | 11 cm | 19 cm | 35 cm | 0.7 m | 1.9 m | 12 m | 100 m |

- **Viscosity ends only ripples under 5 cm.** A wake's waves fade by spreading (slope ∝ 1/t for a ring, about
  1/√distance along an arm) and are lost among the wind's ripples (inferred). An angler wading knee deep at a
  walking pace saw "ripples on the surface of the water that were extending out 50 feet" (confirmed,
  https://www.flyfisherman.com/editorial/wading-strategies/152111): 15 m is half a minute's travel.

### A3. How steep

- No measurement of the waves round a wading person was found. Computed for a ring (A2), one litre: slope 0.13
  at 0.3 m and 1 s, 0.05 at 1 m, 0.03 at 1.5 m. The top `1/k` of a leg 0.01 m² in section, for k = 25, is 0.4
  litre (my estimate), so halve those: **0.02 to 0.07 beyond half a metre.**
- At the leg the hump is `U²/2g` over about 0.06 m: slope 0.2 at 0.5 m/s, 0.8 at 1.0 m/s, where it breaks
  (computed; a wave cannot be steeper than about 0.44, recalled). The present rings start at 0.3 with crests
  0.3 m apart: waves 2.9 cm high. The wind's ripples are 0.055 rms in calm, 0.115 at 2 m/s (the low-eye notes).

### A4. What makes it irregular

- **Two legs, by turns.** Chest deep, eight adults walked at 0.58 m/s with strides of 0.84 m and at 0.85 m/s
  with strides of 0.70 m (search summary of a 2016 Journal of Sports Sciences study): 1.4 to 2.4 steps a
  second (computed). The planted leg turns about its foot, so ankle deep a leg is still and then plunges, and
  waist deep the trunk moves evenly (inferred).
- **Speed sets the wavelength,** as U²: a tenth faster is a fifth longer, so crests made at different paces do
  not join. In a drawing of section C's patches, steps 30 % uneven and a slow turn broke the arms into short
  bent pieces; even steps on a straight line gave whole crests (computed and drawn).
- **Eddies** at 0.8 to 1.7 Hz beat against steps at 1.4 to 2.4 Hz, and at the surface they are small and
  disordered (A1). **The wind's ripples** are as steep as the wake or steeper. Rings from the two legs cross
  into diamonds (seen: `lake-seeley-…`).

### A5. Swimming slowly at the surface

- A towed mannequin's wave drag was up to 50 to 60 % of the total at 1.7 m/s at the surface (confirmed, Vennell,
  Pease and Wilson 2006, Europe PMC's record of PubMed 16439236). At 0.6 m/s a body 1.8 m long has `U/√(gL)` =
  0.14 and makes waves 0.23 m long: little (computed). Seen: a snorkeller lying at the surface leaves nothing
  to see among a light breeze's ripples (`dry-tortugas-…`).
- Breaststroke has "the highest level of intracyclic velocity variation among the competitive strokes" (search
  summary, https://doi.org/10.1186/s40798-022-00467-2): its wake comes in pulses, one a stroke. Inferred: each
  surge sends an arc astern, the kick leaves a boil, and the hands, parting the water just under the surface,
  raise low humps and swirls ahead of the face: the one thing here that disturbs the water before the eye.

## B. What it looks like

### B6. The pattern round the legs

**How a ripple shows.** Sunlight from overhead through a surface of curvature η″ lands with brightness
`1/|1 + 0.25·d·η″|` (computed; the quarter is 1 − 1/n). A crest of slope s and wavenumber k swings the light by
`0.25·d·s·k` while that is small, and focuses to a line at depth `4/(s·k)`. Caustic sheets meet the bed in
"bright dancing lines" (confirmed, https://atoptics.co.uk/fz706.htm); "low wind speeds generate the strongest
light fluctuations" (confirmed, Hieronymi, https://meetingorganizer.copernicus.org/EGU2013/EGU2013-1144.pdf).

| ripple (computed) | λ 2 cm, s 0.1 | λ 5 cm, s 0.1 | λ 10 cm, s 0.1 | λ 30 cm, s 0.1 | λ 30 cm, s 0.05 | λ 60 cm, s 0.05 |
|---|---|---|---|---|---|---|
| focuses at | 0.13 m | 0.32 m | 0.64 m | 1.9 m | 3.8 m | 7.6 m |
| light swing at 0.5 m | a net | a net | ±80 % | ±26 % | ±13 % | ±7 % |

So **short ripples draw the lines; a wake's long crests only shade the floor in soft bands** under the water's
own net. A crest also shifts the floor's image by `0.25·s·d` looking down: 6 mm for slope 0.05 over 0.5 m.

**Seen in the photographs:**

- **From 4 to 6 m off, standing** (`campeche-…`, a woman wading knee deep at a slow walk): a dark smooth
  crescent 0.5 to 0.8 m wide round the front of the legs; two arms sweeping back, each 2 to 4 thin parallel
  crests 0.10 to 0.15 m apart and 1.5 to 2.5 m long; fine crinkled water between them for about a metre; **the
  water ahead untouched, her reflection whole.** No closed ring. The arms are no stronger than the breeze's
  ripples further out. The spacing fits 0.5 to 0.6 m/s by A1 (computed).
- **From the wader's own eye, 0.3 to 1 m of water** (`own-leg-and-own-shadow-…`, `own-leg-moving-…`,
  `own-foot-clear-shallows-…`): no rings and no V. What shows is the leg's outline wobbling in scallops 2 to
  5 cm long, the water's own irregular ripples, bubbles and foam beside a leg moved fast, and the body's
  shadow. In the third, faint arcs 1 to 2 cm apart sit within 10 cm of the shin, weaker than the water's net.
- **In water a hand deep or less** (`own-feet-standing-…`, `foot-in-thin-seawater-…`, `mombasa-…`): the
  ripples are short enough to draw lines. Bright arcs ring the feet out to 0.4 m, 3 to 8 cm apart, uneven,
  broken, laced with the water's own net; or the net's cells (1 to 3 cm) are pressed into lines round the foot.
- **Rings proper** (`child-…`, a small foot in a film of spent swash; `lake-seeley-…`, drops or pebbles over
  0.2 to 0.3 m of sand): 5 to 10 rings 3 to 10 cm apart, reaching about 1 m. Even these vary in spacing and in
  brightness round the ring; each bright line is thin with a broad dark band inside it; there is a sharp outer
  front; crossing sets break into diamonds and bright knots.
- **Eye against camera** (inferred): a photograph freezes the net in a thousandth of a second; the eye gathers
  light over a twentieth or so, in which a 5 cm ripple moves 1 to 2 cm: lines it does not follow look softer.

### B7. His own shadow

- **Sharpness, dry.** The sun is 31.5 to 32.5 arcminutes across (confirmed,
  https://en.wikipedia.org/wiki/Angular_diameter): an edge blurs over 0.0093 × its distance along the ray. For a
  head 1.7 m up: 1.6 to 2.2 cm with the sun 75° to 45° up, 3.2 cm at 30° (6.3 cm along the ground), 4.6 cm at
  20° (computed). Seen (`midway-atoll-…`): crisp at the feet, 1 to 2 cm soft at the hats, their shape clear.
- **Under water** the head's blur is 1.2 to 1.5 cm (computed). What moves the edge is the ripples, by `G·s·d`,
  G = 0.35 with the sun 60° up and 0.88 at 30° (the low-eye notes' gain): calm to a 2 m/s breeze, 0.6 to 1.2 cm
  in 0.3 m and 1.9 to 4 cm in 1 m with a high sun, 1.4 to 3 cm and 4.8 to 10 cm with a low one (computed). For a
  part under water, d is only the water below it: **the legs' shadow stays sharp, the trunk's wanders** (inferred).
- Seen: under 3 to 10 cm of water the edge is sharp to about 1 cm, and **the bright net stops at it: no bright
  lines inside the shadow** (`mombasa-…`). Under 0.6 to 1 m the edge is scalloped and soft over 5 to 10 cm
  (`own-leg-and-own-shadow-…`). Thrown from wet sand across foam into deeper water it is crisp on the sand,
  pale on the foam and a faint soft patch on the water (`own-shadow-across-…`).
- **Darkness.** At midday direct sun gives 111 000 to 120 000 lux and shade under a whole clear sky 20 000
  (confirmed, https://en.wikipedia.org/wiki/Daylight): **a shadow is 0.17 to 0.18 of the sunlit ground.**
  Measured on the photographs (sRGB decoded; the camera's own contrast is in these): 0.20 for a trunk and 0.27
  for a leg under thin water (`mombasa-…`), 0.05 on dry coral sand (`midway-atoll-…`, a hard-contrast
  picture), 0.05 to 0.1 under 0.6 to 1 m (`own-leg-and-own-shadow-…`).
- **Colour.** Shadow over sunlit, red, green, blue: 0.16, 0.21, 0.29 under thin water; 0.03, 0.07, 0.25 under
  0.6 to 1 m (measured). Lit by the sky and the water's scattered light, it is blue, and bluer with depth; a
  narrow shadow is lighter than a broad one, the bright floor beside it lighting it (inferred).

## C. How others draw it

| method | what it is | cost | the look |
|---|---|---|---|
| Wave simulation in a texture | Height and speed on a grid round the player, stepped each frame. Crest's "multi-resolution simulation", 60 steps a second, limited by a Courant number; too much feedback "causes strong 'ring' artifacts". Tessendorf's iWave convolves with a kernel "13 × 13 or larger" for true dispersion. | One or two render targets, a pass a frame | The wake and its crossings come out by themselves |
| Wave particles (Yuksel, House, Keyser 2007) | Particles drawn into a height field by the graphics card; used for fine detail in Uncharted's water (search summary) | A render target | Whether lengths travel at their own speeds the page does not say |
| Water wave packets (Jeschke and Wojtan 2017) | Particles each carrying "an entire group of wave trains", with a wavelength and an amplitude; "runs in real time for moderately challenging scenarios" | Packets drawn into a texture | Dispersion built in; wakes are not circles |
| Ripple sprites | Quads with a ripple's normals drawn into an off-screen texture the water reads; "hundreds of ripples" in under 0.1 ms | A render target | Circles, as painted |
| Analytic ripple (Softimage's Ripple shader) | One ring with a Group Velocity ("the speed of the center of the envelope") and a greater Phase Velocity (of the wave that 'lives' under the envelope) | A dozen operations | A ring whose crests run through it |
| Wake built along the path (Glassner 2002) | For each past point of a duck's path, Kelvin's wave curve added into a grid, its height `cos(c·t)`, fading as `exp(−(b·t)²)`; curved paths by distance along the path | Not real time | A true V that follows a curved path |
| Kelvin's pattern in closed form | The phase of A1; a Godot demo fills a texture with it in a compute shader | Two square roots a wave | Exact, but only for a straight steady path |

Sources (confirmed unless marked): https://crest.readthedocs.io/en/stable/user/waves.html; Tessendorf (search
summary), https://jtessen.people.clemson.edu/reports/papers_files/Interactive_Water_Surfaces.pdf;
https://cemyuksel.com/research/waveparticles/; https://visualcomputing.ist.ac.at/publications/2017/WWP;
https://discourse.threejs.org/t/screen-space-water-ripples-with-world-space-player-movement-in-three-js/87814;
https://download.autodesk.com/global/docs/softimage2014/en_us/files/shaderpresets169.htm;
https://www.glassner.com/wp-content/uploads/2014/04/CG-CGA-PDF-02-07-Duck-July02.pdf;
https://antzgames.github.io/godot/demo/Godot_Boat.

**How they escape the circles** (my reading): a simulation and the packets get dispersion, crossing and the
path's history for nothing; sprites rely on painted, rotated, short-lived textures bent by the water's own
normals; the closed forms are exact and stiff. Only the last three rows need no texture.

### A form for the shader

Two patches of straight crests launched at each step, one to each side: the packets idea, summed in the
fragment shader (inferred; computed and drawn from above for 0.5 and 1.0 m/s). With û the heading at the step
and n̂ = û turned 35.26° to that side:

- `k = 1.5·g/U²`, `ω = √(g·k) = 1.2247·g/U`, the patch's middle at `P_step + 0.408·U·t·n̂`, its light and slope
  from `cos(k·n̂·(x − P_step) − ω·t)` under a round envelope 0.2 to 0.3 m wide that grows slowly, the slope
  falling as about `1/(1 + 0.6·t)`. About a dozen operations a patch; six steps are twelve patches.
  At 0.5 m/s: λ 0.107 m, k 58.9, ω 24.0, patch speed 0.20 m/s. At 1.0 m/s: λ 0.427 m, k 14.7, ω 12.0, 0.41 m/s.
- At a steady pace successive patches agree in phase (`ω = k·U·cos 35.26°`), so their crests join into the arms
  at 19.47°. When pace or heading changes they disagree and the crests break: the irregularity is the wader's
  own. When he stops, the patches run on and pass him, as the real wake does.
- Add: the hump and hollow at the legs (smooth, `U²/2g`); a streak of the water's own short ripples, steepened,
  0.3 to 0.6 m wide along the last 1 to 3 m of track, with bubbles above 0.75 m/s; nothing ahead; nothing
  below 0.23 m/s; below 0.45 m/s only fine ripples within 0.4 m of the legs.
- A ring, where one is wanted (a plunge into thin water, a stroke, a stop): A2's `k0`, `φ` and slope, about
  fifteen operations, in place of even sine ripples.
- Strength: slope 0.05 to 0.1 at launch for 0.5 to 0.75 m/s, growing as U² (A3). It is an estimate: set it
  against `campeche-…`, where the arms are no stronger than the breeze's ripples.

## What the research could not find

- A measurement of the waves round a wading or standing person: heights, slopes, reach. The slopes here are
  computed for an assumed litre or less of water moved. Steps a second knee and waist deep.
- A free picture of a wader's wake from his own eye over sunlit sand, knee to waist deep, with the wake plain in
  it: the three own-eye pictures show none, which may be the answer. Any picture of a head-up breaststroker's
  wake from close above or from his own eye; stroke rates and speeds of ordinary swimmers.
- Lamb's own statement of the ring formula (§255): the form here is derived and checked numerically.
- How Sea of Thieves, The Witcher 3, Breath of the Wild and Unreal's water plugin draw a character's wake, from
  a source that could be read; whether wave particles disperse.
- A measured brightness of a shadow under water against the sunlit floor, other than from photographs.
