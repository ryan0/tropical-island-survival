# Breaker shapes: numbers for choosing them

Gathered on 23 December 2026 for "Breaking waves of every shape" (`docs/ROADMAP_HISTORY.md`). The pictures it speaks of are on Ryan's desktop, in
`reference-photos/waves/breaker-types/`, with their sources and licences beside them.

H = wave height, T = period, L0 = 1.56 T² (deep-water length, m), slope 1:X. "(est.)" = my judgement, much of it from the pictures. "(calc.)" = my arithmetic.

## 1. Surf similarity (Iribarren)
ξ0 = tan α / √(H0/L0); ξb uses breaking height Hb instead of H0.

| | by ξ0 | by ξb |
|---|---|---|
| spilling | < 0.5 | < 0.4 |
| plunging | 0.5 – 3.3 | 0.4 – 2.0 |
| collapsing / surging | > 3.3 | > 2.0 |

https://en.wikipedia.org/wiki/Iribarren_number
No separate collapsing limit: it is the border between plunging and surging. Plane-slope lab limits; poor on fringing reefs (§7) and too coarse for surf shapes (http://large.stanford.edu/courses/2018/ph240/sehgal2/docs/iod-2003.pdf).

Steepness needed to plunge (calc.): 1.5 m at 12 s, steeper than 1:24; 1 m at 5 s, 1:12; 0.2 m at 4 s, 1:22; 0.2 m at 12 s, 1:17 (steeper than 1:10 it surges).

## 2. How hollow (Mead & Black 2001)
Vortex ratio Y = barrel length / width (low = round, hollow). Y = 0.065 X + 0.821, R² = 0.71, X from slope 1:X along the wave's path (IOD review above).

| class | Y | slope (calc.) |
|---|---|---|
| extreme | 1.6–1.9 | 1:12–1:17 |
| very high | 1.9–2.2 | 1:17–1:21 |
| high | 2.2–2.5 | 1:21–1:26 |
| medium/high | 2.5–2.8 | 1:26–1:30 |
| medium | 2.8–3.1 | 1:30–1:35 |

Bands seen only as a search snippet: https://www.researchgate.net/publication/228605528_Predicting_the_breaking_intensity_of_surfing_waves

Disagreements:
- Lab reef at 1:10: Y 1.46–2.28. Beach at 1:37–1:50: Y 1.70–3.15, mean 2.55, much rounder than the formula predicts; slope explained little (R² 0.2). https://www2.whoi.edu/staff/elgar/wp-content/uploads/sites/153/2021/08/145.pdf
- A ledge steeper than 1:4 tends to surge or collapse (IOD review).
- Not found: a source tying "mushy / square / slab" to values of Y, or typical reef-break and beach-break gradients.

## 3. Breaker index γ = Hb / depth
- Flat bed 0.78; γ rises with slope, falls with wave steepness; plunging about 20% above spilling; data very scattered. γ = 1.06 + 0.14 ln ξb. https://marinespecies.org/traits/wiki/Breaker_index
- Goda's formula from that page (calc.), for depth/L0 = 0.05 → 0.15: slope 1:40, 0.76 → 0.61; 1:20, 0.84 → 0.65; 1:10, 1.02 → 0.74; 1:6, 1.28 → 0.86.
- Heavy overturning waves in a wave pool: H / still depth 2.05–2.57 (single solitary-type waves, so not comparable). https://www.cambridge.org/core/services/aop-cambridge-core/content/view/4236FD21F9A9EA5AFCF6ED8966B93596/S002211202300040Xa.pdf
- Not found: a γ for slabs.

## 4. Wind
- Onshore: breaks earlier, deeper, further out, more spilling. Offshore: later, shallower, closer in, more plunging. Depth changes a lot, height hardly (Douglass 1990, via https://d-nb.info/1144240395/34; also https://par.nsf.gov/servlets/purl/10197338).
- Pool, 2.25 m waves, cross-wind/wave speed −1.2 (offshore) to +0.7: offshore gives bigger, rounder barrels. Examples: width/length 0.51 offshore vs 0.35 onshore (Y ≈ 2.0 vs 2.9), barrel area 1.74 vs 1.47 m². (Feddersen 2023, pool link above.)
- Open beach: same direction but weak (R² 0.2); strong offshore wind visibly throws spray back off the crest (O'Dea, link in §2).
- Not verified: Galloway 1989's numbers; size of the change in γ.

## 5. What the eye sees
Lip flight time ≈ 1.7 √(H/g): 0.7 s at 1.5 m, 0.25 s at 0.2 m (calc. from deep-water lab breakers: throw 0.68–0.90 H forward, fall 0.63–0.77 H, lands at 65–68°, tip about 1.5× crest speed; https://api.drum.lib.umd.edu/server/api/core/bitstreams/1b48a7f3-10a2-48d7-8c30-00a0175ce772/content).
Barrels on a beach: length 0.45–1.05 Hb, axis 40–72° from level, steeper ones shorter (O'Dea).

| stage | order in time | throw | face | lip | white and spray |
|---|---|---|---|---|---|
| Spilling | crest sharpens; small white patch on top; tumbles down the face, spreading along the crest; bore to the foot; lasts many seconds | none (est.) | 30–45° (est.) | none | grows slowly, little spray |
| Crumbling / semi-plunging | face steepens near the crest; small lip pitches; lands high on the face; tumbles as spilling | 0.1–0.4 H (est.) | 45–70° (est.) | thin | moderate, some drops |
| Open barrel | face vertical; lip projects; falls to the trough; tube stays open, peels; splash-up; spit and white cloud | 0.7–1 H | vertical, concave | 0.1–0.15 H (est.) | much, after impact |
| Slab | water draws down in front; sudden step-like face; thick mass pitches; round, wide cavity; explodes | ≥ 1 H (est.) | vertical to overhanging | 0.25–0.4 H (est.) | huge cloud, higher than the wave |
| Small shore break | smooth steep glassy face; thin lip, often in several places at once; dumps on or just before sand; burst; swash and lace | 0.2–0.5 H (est.) | near vertical | very thin | burst of drops, gone fast |
| Collapsing | crest never pitches; lower face bulges and falls into foam; rushes up sand | none | steep low down | none | foam at the foot |
| Surging | swell slides up the sand, crest fades | none | gentle | none | hardly any |

Definitions: https://en.wikipedia.org/wiki/Breaking_wave

## 6. Variation
- Peel angle (between white-water trail and unbroken crest) 0–90°: 0 = closes out all at once, larger = slower peel. Sections change in height, peel angle and hollowness with uneven bed and mixed swells (IOD review).
- Same beach, an hour apart: Y 2.07 vs 2.92. One wave changes within 0.5 s and 1–3 m: roundest and steepest when the lip first lands, then longer and flatter (Y 1.7 → 5.0, angle 72° → 32°) (O'Dea).
- Why one in a set barrels and the next crumbles: no direct source. Likely (est.): its own H and T, so where it breaks; the foam and backwash left by the one before; local wind gusts.

## 7. Reefs and sheltered beaches
- Fringing reef lab (fore-reef 1:3–1:12): reef-flat depth / H0 sets the type: ≤1.8 plunging, 1.8–2.7 spilling, >2.7 no breaking (fuzzy borders). Fore-reef slope mattered little. https://dr.ntu.edu.sg/server/api/core/bitstreams/d5834982-b959-4ec8-9df7-3126199f0717/content
- Reef-protected beach (calc. + est.): little swell gets in; what arrives is small. Short lagoon wind-waves on a flat bottom spill or lap; on a steep sand face they make tiny plunges; long-period remnants surge or collapse. No field source found.

## Reading the pictures
The long-lens reef shots smear the face into streaks and freeze spray: that is the camera's, not the eye's. No true side-profile shot was found; the best profiles are the three-quarter and down-the-line barrel views.
