# Friendly Feud (40 Rounds V2) — Complete Reverse-Engineering & Architecture Spec

> **Source File**: `Friendly_feud-40RoundsV2.pptm` (Google Drive ID: `1bY9OgPiTT4J1AtSpWBw-I0MvYFVrJYqH`, 13.0 MB / 13,597,628 bytes)  
> **Extracted Workspace**: `/home/antigravity/extracted/`  
> **Structured Data**: `/home/antigravity/extracted/game-data.json`  
> **VBA Source**: `/home/antigravity/extracted/vba/Module1.bas`  
> **Media Assets**: `/home/antigravity/extracted/media/` (11 WAVs, 14 images/SVGs, 3 HDPhoto effect layers)  
> **Rendered Slide Previews**: `/home/antigravity/extracted/previews/` (`slide-01.png`, `slide-02.png`, `slide-03.png`, `slide-04.png`, `slide-05.png`, `slide-43.png`, `slide-44.png`) — rendered via LibreOffice Impress headless (`150 DPI`). *Note: Because `Arial Narrow` / `KaribuNarrow-ExtraBold` are embedded in OOXML `.fntdata` and fall back to wider fonts in Linux LibreOffice, the web UI should use a crisp condensed display font (e.g., `Barlow Condensed` / `Oswald`) with responsive auto-fit so long answers (e.g., `REGISTRATION / INSURANCE`) and 5 bottom control labels stay crisp on a single line.*

---

## 1. How This PPTM Was Built (Provenance & Architecture)

### 1.1 Commercial Origin & Forensic Lineage
Forensic inspection of `docProps/core.xml`, `docProps/app.xml`, `ppt/tags/tag1.xml`, embedded image EXIF headers, shape names, and `vbaProject.bin` reveals a multi-generation commercial PowerPoint template:

| Field | Value | Forensic Insight |
|---|---|---|
| **Original Creator** (`dc:creator`) | `Alex` | Base template created `2020-03-04T17:07:36Z` (early COVID-19 virtual game night era). |
| **Last Modified By** (`cp:lastModifiedBy`) | `Amine naceur` | Commercialized & upgraded in `Microsoft Macintosh PowerPoint` (`AppVersion 16.0000`), modified `2026-05-04T12:16:31Z`, revision `137`, cumulative edit time `31,928` min. |
| **Commercial Storefront** | **PLR Supply** (`https://www.etsy.com/shop/PLRSupply`) | Sold on Etsy as *"Friendly Feud Family Game Night, Editable Powerpoint Game Show with Auto Score"* (listing `4472261454`). |
| **Fast Money Upsell** | Etsy listing `4470321947` (`FINAL75` 75% off) | Advertised on Slide 2 (`image4.jpg` created in Canva: `software=Canva doc=DAG9Qirb0WA user=UACE7kFk4HQ brand=Amine B Naceur's team`). **No Fast Money slides exist in this deck.** |
| **Multi-Locale Lineage Artifact** | `Rechteck: abgerundete Ecken 187` | The glowing yellow board border inside `Group 29` retains a German PowerPoint default shape name, proving an earlier iteration was edited on a German-locale PowerPoint install. |
| **Vestigial Legacy Artifacts** | `ShowScores`, `Slide40.SetBoard`, `2 ERROR`, `3 ERROR` | Orphaned macro links (`Team1`/`Team2` -> `ShowScores`; `ShowQuestion` -> `Slide40.SetBoard`) and hidden full-screen 2-X / 3-X overlay groups left over from the 2020 base template. |

### 1.2 Dual-Engine Architecture: OOXML Native Triggers + Minimal VBA
Contrary to complex ActiveX/UserForm PowerPoint games, this PPTM uses **zero UserForms, zero Class Modules, zero ActiveX controls, and zero external add-ins**. This deliberate choice guarantees **Mac + Windows PowerPoint desktop compatibility** (ActiveX fails on macOS PowerPoint).

Instead, it splits responsibility cleanly across two layers:

1. **OOXML PresentationML Animation Engine (`p:timing` + `a:hlinkClick`)** — handles all visuals and audio:
   - Board intro animations (`mainSeq`)
   - Answer tile 3D vertical flip/collapse & reveal (`interactiveSeq` on `AnswerNumber1..8`)
   - Question banner horizontal barn-door reveal & 4-second auto-hide (`interactiveSeq` on `ShowQuestion`)
   - 3-step sequential red strike X reveal (`interactiveSeq` on `Wrong Button`)
   - Unscored "Reveal All Answers" (`interactiveSeq` on `RevealAllAnswers`)
   - All sound effects (`<p:sndTgt>` on animation sequences and `<a:snd>` on shape hyperlinks)
   - Embedded theme song auto-play on Title and Final Scores slides (`media1.wav` via `playFrom(0.0)`)

2. **Single VBA Standard Module (`Module1.bas`, 260 lines)** — handles cross-slide numeric state & button visibility:
   - **Global State** (module-level `Long` integers, explicitly typed for Mac/Win 64-bit VBA safety):
     - `Public intTeam1 As Long` — Team 1 cumulative game score
     - `Public intTeam2 As Long` — Team 2 cumulative game score
     - `Dim intScore As Long` — Current round pot ("TotalScore")
   - **7 Subroutines + 1 Anti-Resale Check Function**:
     - `FeudSecurityCheck() As Boolean` — Runs before every button macro. Verifies Slide 1 `licImgMain` exists as a picture with custom OOXML tags `PNS_IMG_AUTH="IMG-LIC-PLRSUPPLY-2026-88421"` & `PNS_IMG_ROLE="VISIBLE-LICENSE-SCREEN"` (`ppt/tags/tag1.xml`), plus 3 hidden anchor textboxes on Slide 1 (`_tmp_anchor_03="LX-7F2A-9C41-BRAND"`, `grpRefA9="LX-3D88-0B17-BRAND"`, `bgAnchor="LX-E5C2-44F9-BRAND"`). In `SECURITY_MODE = "SILENT"` (default), all buttons silently stop working if Slide 1 is deleted/modified.
     - `Correct(oshp As Shape)` — Triggered by clicking `AnswerNumber1..8` **simultaneously** with the OOXML flip animation. Reads `OvalNumber = CInt(oshp.TextFrame.TextRange.Text)`, looks up `Shapes("Point" & OvalNumber)` on the current slide, adds to `intScore`, and updates `Shapes("TotalScore")`.
     - `AddToScores(oshp As Shape)` — Triggered by `AddTeam1Score` or `AddTeam2Score`. Checks `InStr(oshp.Name, "1")` / `"2"`, adds `intScore` to `intTeam1` or `intTeam2`, **loops over ALL 44 slides** to write updated `Team1` and `Team2` text values everywhere (keeping Slide 44 Final Scores in sync), then hides `AddTeam1Score`, `AddTeam2Score`, `ShowQuestion` and makes `NextRound` visible on the current slide.
     - `NextRound()` — Resets `intScore = 0` and `TotalScore = "0"`, advances to `slideIndex + 1`.
     - `SkipQuestion()` — Resets `intScore = 0` and `TotalScore = "0"`, advances to `slideIndex + 1`.
     - `ResetScore()` — Resets `intScore`, `intTeam1`, `intTeam2` to `0` and zeroes `TotalScore`, `Team1`, `Team2` across all 44 slides.
     - `ResetRound()` — Resets ONLY `intScore = 0` and `TotalScore = "0"`, restores button visibility (`NextRound=False`, `AddTeam1Score/AddTeam2Score/ShowQuestion=True`), and calls `ssw.View.GotoSlide curIdx` to reload the slide and reset all OOXML animations/reveals/strikes.
     - `OnSlideShowTerminate()` — Triggered by Slide 44's `Restart Game` button (`Rectangle 12`). Resets all 3 score variables, resets score text and button visibility across all 44 slides, and jumps to Slide 3 (Title Screen; note the VBA comment mistakenly says `' Jump to Round 1 slide (Slide 3)` from before the license/promo slides shifted numbering).

### 1.3 Bugs & Quirks Discovered in the Original PPTM (Fix These in the Web Remake!)
1. **Accidental Skip-Question Hitbox Bug**: On every round slide, `RestartRoundButtonShape` and `RevealAllAnswersButtonShape` (the rounded background rectangles behind the text boxes) were duplicated from `SkipQuestionButtonShape` and **still carry `ppaction://macro?name=SkipQuestion`**. Clicking the outer edge of `RESTART ROUND` or `REVEAL ALL ANSWERS` accidentally skips the round!
2. **Points Sum Anomalies (5 of 40 Rounds ≠ 100)**:
   - Round 19 (Slide 22, glovebox): **96** (`28+18+14+11+9+7+5+4`)
   - Round 23 (Slide 26, camping): **97** (`41+20+10+8+6+5+4+3`)
   - Round 25 (Slide 28, medicine cabinet): **97** (`26+20+16+10+8+7+6+4`)
   - Round 29 (Slide 32, no phone): **101** (`45+28+10+7+5+3+2+1`)
   - Round 33 (Slide 36, dog ran away): **98** (`23+17+16+12+10+8+7+5`)
   - *Recommendation*: Preserve exact original points verbatim in default data so the game matches the PPTM 100%.
3. **No Double-Click Guard on Reveal / No Undo**: In PowerPoint, `AnswerNumber1..8` disappears after click so it can't be double-scored, but if the host clicks the wrong slot or awards the wrong team, they must hit `ResetRound` and replay the entire round. The web remake should offer undo/manual score adjust!
4. **Inconsistent Button Text Casing**: Slide 4 `NextRound` reads `"Next ROUND"` (mixed case) whereas Slides 5–43 read `"NEXT ROUND"`. `ShowQuestion` has a leading space (`" REVEAL QUESTION"`).
5. **No Automatic Strike Clear / Single-Strike vs Steal Distinction**: Clicking `Wrong Button` advances linearly `1 -> 2 -> 3` with no way to reset strikes independently (e.g., for the opposing team's 1-strike steal attempt!) without restarting the whole round.
6. **4-Second Question Auto-Hide**: `REVEAL QUESTION` slides open the question banner and forcibly hides it after 4,000 ms. In real party play, hosts often want the question pinned or toggleable on demand.
7. **Music Stop Hack**: Clicking the red mute speaker plays `audio9.wav` (`SILENCE.wav`, 2.28s of silence) solely to interrupt PowerPoint's single-channel hyperlink audio (`audio10.wav` or `audio4.wav`). Web Audio can stop/toggle music cleanly.
8. **Vestigial Dead Macro Links**: `Team1`/`Team2` point to nonexistent `ShowScores`; `ShowQuestion` points to nonexistent `Slide40.SetBoard`.
9. **6.1-Second Intro Delay on Every Round**: `AnswerNumber1..8` don't start animating in until `t=4000ms` (finishing at `t=6600ms`), forcing the host to wait 6+ seconds at the start of every single round! In the web app, compress the board intro to ~0.8–1.2s (snappy and TV-authentic).

---

## 2. Full Slide-by-Slide Inventory (44 Slides)

- **Canvas**: 16:9 Widescreen (`12192000 × 6858000 EMU` = `13.333" × 7.500"`, equivalent to `1920 × 1080 px` at 144 DPI).
- **Slide Transition (All 44 Slides)**: `<p:transition spd="slow" p14:dur="2000" advClick="0"/>` (advance on slide click disabled so accidental clicks never skip rounds!).
- **Speaker Notes**: 43 `notesSlide*.xml` files exist, **all 43 are completely empty** (no host notes or hidden clues).
- **Master/Layouts**: 1 Slide Master (`slideMaster1.xml`), 11 standard Office layouts (`slideLayout1..11`), Office 2013–2022 Theme (`theme1.xml`).

| Slide # | File | Role | Key Content / Details |
|---:|---|---|---|
| **1** | `slide1.xml` | License / DRM Screen | `licImgMain` (`image1.png`) anti-resale notice + `Contact us` link to Etsy + 3 hidden anchor shapes (`_tmp_anchor_03`, `grpRefA9`, `bgAnchor`) required by `FeudSecurityCheck()`. **Skip in web app.** |
| **2** | `slide2.xml` | Upsell Promo Slide | Studio background (`image2.jpg`) + Canva promo card (`image4.jpg`) advertising Fast Money Round add-on (75% off code `FINAL75`) + `FRIENDLY FEUD` button jumping to Slide 3. **Skip in web app.** |
| **3** | `slide3.xml` | **Title / Start Screen** | Studio stage background (`image2.jpg`), 4 animated white radial spotlight trapezoids, `Group 17` (`image6.png` blue dotted oval badge + `image7.png` gold "FRIENDLY FEUD" wordmark), auto-playing `AI Theme Song.wav` (`media1.wav`), and `START GAME` button (`STARTgameB`) playing `push.wav` (`audio1.wav`) and jumping to Slide 4. |
| **4–43** | `slide4.xml` – `slide43.xml` | **40 Playable Rounds** | Standardized 8-answer Family Feud board (2 columns × 4 rows). All 40 rounds have 8 answers, 1× multiplier, identical layout, 12 animation sequences, and full host control bar. See complete table below & `game-data.json`. |
| **44** | `slide44.xml` | **Final Scores Screen** | Warm gold marquee stage background (`image14.jpeg`), 4 spinning white spotlight beams, `FINAL SCORES` header, large `TEAM 1` & `TEAM 2` score boxes (`Team1`, `Team2`, 80pt), auto-playing `AI Theme Song.wav` (`media1.wav`), and `Restart Game` button (`OnSlideShowTerminate`). |

### Complete 40-Round Directory (Slides 4–43)
*(Full verbatim answers and point values for all 320 answers are in `/home/antigravity/extracted/game-data.json`.)*

| Round | Slide | Sum | Question | #1 Answer (Pts) |
|---:|---:|---:|---|---|
| 1 | 4 | 100 | Name something you would find in a haunted house. | GHOSTS (24) |
| 2 | 5 | 100 | What is something you do when you wake up in the morning? | BRUSH TEETH (25) |
| 3 | 6 | 100 | Name something in a bakery a baker might call his wife. | HONEY BUN (25) |
| 4 | 7 | 100 | Name something you keep in your car 'just in case'. | FIRST AID KIT (28) |
| 5 | 8 | 100 | Name a place with long bathroom lines. | CONCERT (32) |
| 6 | 9 | 100 | Name a fruit that is red. | APPLE (35) |
| 7 | 10 | 100 | Name something in an office that makes lots of noise. | PRINTER / COPIER (36) |
| 8 | 11 | 100 | Name a word that rhymes with 'Election'. | SELECTION (30) |
| 9 | 12 | 100 | Name something you might find in a school. | DESKS (30) |
| 10 | 13 | 100 | Name a bad habit people try to quit. | SMOKING / VAPING (42) |
| 11 | 14 | 100 | Name things that come in pairs. | SHOES (40) |
| 12 | 15 | 100 | Name something you do when you are home alone. | SING OUT LOUD (25) |
| 13 | 16 | 100 | Name an animal you might see at the zoo. | LION (30) |
| 14 | 17 | 100 | Name something some people are scared to ride. | ROLLER COASTER (45) |
| 15 | 18 | 100 | Name a reason you might not respond to a text. | BUSY / AT WORK (35) |
| 16 | 19 | 100 | Name something you do to an item before giving it as a gift. | WRAP IT (45) |
| 17 | 20 | 100 | Name something you find in the kitchen. | REFRIGERATOR (28) |
| 18 | 21 | 100 | Name a profession that deserves a raise. | TEACHERS (38) |
| 19 | 22 | **96** | Name something you keep in your car's glovebox. | REGISTRATION / INSURANCE (28) |
| 20 | 23 | 100 | Name a fruit you eat without peeling. | APPLE (35) |
| 21 | 24 | 100 | Name something people frequently lose. | KEYS (38) |
| 22 | 25 | 100 | Name a job that requires a uniform. | POLICE OFFICER (35) |
| 23 | 26 | **97** | Name something you bring camping. | TENT (41) |
| 24 | 27 | 100 | Name a reason to honk your horn. | SOMEONE CUT YOU OFF (35) |
| 25 | 28 | **97** | Name something in a medicine cabinet. | PAINKILLERS (26) |
| 26 | 29 | 100 | Name a popular pizza topping. | PEPPERONI (45) |
| 27 | 30 | 100 | Name something associated with Superman. | CAPE (30) |
| 28 | 31 | 100 | Name something people tend to do when they are nervous. | BITE NAILS (30) |
| 29 | 32 | **101** | Name a place where you aren't supposed to use your phone. | MOVIE THEATER (45) |
| 30 | 33 | 100 | Name something you buy by the roll. | TOILET PAPER (45) |
| 31 | 34 | 100 | Name something a snowman might have nightmares about. | THE SUN (42) |
| 32 | 35 | 100 | Name a place where you are told to use your 'inside voice'. | LIBRARY (48) |
| 33 | 36 | **98** | If your dog ran away, name something you'd be surprised he took with him. | CAR KEYS (23) |
| 34 | 37 | 100 | Fill in the blank: Hold the ______. | PHONE (30) |
| 35 | 38 | 100 | Name a sport played without a ball. | SWIMMING (30) |
| 36 | 39 | 100 | Name a fruit you might find in a smoothie. | STRAWBERRY (30) |
| 37 | 40 | 100 | Name something you'd hate to forget when going on vacation. | PASSPORT / ID (32) |
| 38 | 41 | 100 | Name a place where people often lose their keys. | IN THE COUCH (28) |
| 39 | 42 | 100 | Name a reason people might dance. | WEDDING (40) |
| 40 | 43 | 100 | Name something many kids seem hooked on these days. | PHONES / SCREENS (35) |

---

## 3. Complete Sound & Animation Catalog

### 3.1 Audio Asset Inventory (All 11 Embedded WAVs)
All audio files are **uncompressed Microsoft PCM RIFF WAVE** (natively decodable by all modern browsers via `<audio>` and Web Audio API). However, `media1.wav` (3.18 MB), `audio4.wav` (1.26 MB), `audio2.wav` (509 KB), and `audio10.wav` (292 KB) are bulky raw WAVs, and several files use vintage 8-bit 11.025 kHz PCM — converting large tracks to MP3/OGG or serving clean normalized audio is recommended for fast web loading.

| File | Original Embedded Name | Duration | Format | Size | Trigger Condition | Game Role |
|---|---|---:|---|---:|---|---|
| `media1.wav` | `AI Theme Song.wav` | 99.528s | 8-bit, 16 kHz, Stereo | 3.18 MB | Slide 3 & Slide 44 `mainSeq` `playFrom(0.0)` | Full game show theme music (Title + Final Scores) |
| `audio1.wav` | `push.wav` | 1.418s | 8-bit, 11.025 kHz, Mono | 15.7 KB | Click `START GAME` (`STARTgameB`) on Slide 3 | Game start transition button SFX |
| `audio2.wav` | `ding-sound-effect_1-[AudioTrimmer.com].wav` | 2.952s | 16-bit, 44.1 kHz, Stereo | 509 KB | Click `AnswerNumber1..8` (`<p:sndTgt>`) | **Correct Answer Ding!** |
| `audio3.wav` | `jeprody wrong answer sound.wav` | 1.176s | 16-bit, 44.1 kHz, Stereo | 203 KB | Click `Wrong Button` Steps 1, 2, 3 (`<p:sndTgt>`) | **Strike Buzzer!** |
| `audio4.wav` | `applause_ub4IBLQ.wav` | 7.132s | 16-bit, 44.1 kHz, Stereo | 1.26 MB | Click `Clapping` icon (`a:hlinkClick`) | Audience applause SFX |
| `audio5.wav` | `breeze.wav` | 0.378s | 8-bit, 11.025 kHz, Mono | 4.3 KB | Click `SKIP QUESTION` (`a:hlinkClick`) | Skip round whoosh SFX |
| `audio6.wav` | `chimes.wav` | 1.689s | 8-bit, 22.05 kHz, Mono | 37.3 KB | Click `RESET SCORE` (`a:hlinkClick`) | Score reset chimes SFX |
| `audio7.wav` | `click.wav` | 0.052s | 8-bit, 11.025 kHz, Mono | 616 B | Click `RESTART ROUND` (`a:hlinkClick`) | UI click SFX |
| `audio8.wav` | `explode.wav` | 2.135s | 8-bit, 11.025 kHz, Mono | 23.6 KB | Click `REVEAL ALL ANSWERS` (`a:hlinkClick`) | Dramatic reveal-all SFX |
| `audio9.wav` | `SILENCE.wav` | 2.279s | 16-bit, 44.1 kHz, Stereo | 393 KB | Click red Mute Speaker (`a:hlinkClick`) | PowerPoint audio-interrupt hack (in web: stop/mute music) |
| `audio10.wav` | `family-feud-theme (mp3cut.net) (1).wav` | 13.550s | 8-bit, 11.025 kHz, Stereo | 292 KB | Click yellow Sound icon (`a:hlinkClick`) | Short Family Feud theme bumper clip |

### 3.2 Complete OOXML Animation Choreography

1. **Title Screen (Slide 3) & Final Scores (Slide 44) Spotlights**:
   - Four translucent radial-gradient white trapezoid beams (`Trapezium 2/5/12`, `2.73" × 26.09"`, pivoted far off-slide at `y = -5.5"`) continuously spin (`presetClass="emph" presetID="8"`) with 0ms / 500ms staggered starts to create sweeping TV studio searchlights.
   - `media1.wav` starts immediately (`CMD playFrom(0.0)`).

2. **Round Entry (`mainSeq` on Slides 4–43)**:
   - `t=0ms`: `QuestionHere` immediately hides (`exit id=1`) and at `t=100ms` translates left by `-0.9789` slide widths (`13.05"`) from off-canvas (`x=14.33"`) to centered over the board (`x=1.28"`) so it sits ready to open.
   - `t=100ms`: `Group 29` (board frame) + `Box1..Box8` zoom/fade in (`entr id=31`, `1000ms`).
   - `t=4000ms` to `t=6100ms` (staggered every `300ms`): `AnswerNumber1..8` fade in (`entr id=10`, `500ms`) and glide into place (`path id=63`, `250ms`). *(Web UX note: shorten initial delay from 4000ms to ~200ms with 60–80ms stagger!)*

3. **Answer Reveal (`interactiveSeq` on `AnswerNumber1..8`)**:
   - Simultaneous VBA `Correct(oshp)` updates `TotalScore`.
   - `t=0ms`: `audio2.wav` (`ding`) plays.
   - `t=0ms`: `BoxN` and `AnswerNumberN` perform vertical 3D flip/swivel exit (`exit presetID=19 presetSubtype=5`, `dur=1200ms`, animating `ppt_h` via cosine curve `1.0 -> 0.92 -> 0.71 -> 0.38 -> 0 -> -0.38 -> -0.71 -> -0.92 -> -1.0`), cut hidden at `t=200ms` (`exit id=1`).
   - `t=400ms`: `Answer0N` (answer text plate) and `PointN` (point badge) snap visible (`entr id=1`).
   - *Web Implementation*: Smooth CSS 3D `rotateX(180deg)` flip card (`450–550ms`, `perspective: 1000px`, `backface-visibility: hidden`) with a bright gold flash highlight on reveal!

4. **Wrong Answer / Strike (`interactiveSeq` on `Wrong Button`)**:
   - 3 sequential click steps targeting `Wrong 1` (Step 1), `Wrong 2` (Step 2), `Wrong 3` (Step 3).
   - Each step triggers `audio3.wav` (buzzer) + `entr presetID=35` ("Pinwheel/Spin-Grow", `750ms`): `fade` in + `style.rotation` from `720°` to `0°` + `ppt_h` / `ppt_w` scaling from `0` to full size!
   - *Web Enhancement*: Also flash a dramatic full-screen TV-style 1× / 2× / 3× red X overlay for ~1.1s (matching the iconic TV show & the hidden `2 ERROR`/`3 ERROR` concept) while keeping the 3 persistent mini red X indicators lit below the round score!

5. **Reveal Question (`interactiveSeq` on `ShowQuestion`)**:
   - `t=0ms`: `QuestionHere` opens from center via `entr id=16 sub=42` (`barn(outHorizontal)`, `500ms`) covering the board (`10.65" × 4.96"`).
   - `t=4000ms`: Automatically closes via `exit id=16 sub=26` (`barn(inHorizontal)`, `500ms`).

6. **Reveal All Answers (`interactiveSeq` on `RevealAllAnswers`)**:
   - Plays `audio8.wav` (`explode.wav`).
   - Instantly reveals (`entr id=1`, `delay=0`) all 8 `Answer01..08` and `Point1..8` without invoking VBA `Correct()` — allowing the host to show missed answers at the end of a round without altering the score!

---

## 4. Visual Design System

### 4.1 Color Palette (Extracted Exact Hex & Gradients)
- **Primary Studio Blues** (from `presProps.xml` MRU + Slide 4 XML):
  - Deep Navy Shadow: `#031263`, `#090E1D`, `#0E3C7C`
  - Classic Board Navy: `#1F3678`, `#22346C`, `#294A84`
  - Electric Game-Show Blue: `#004BBA`, `#0253BF`, `#005DD4`, `#0266E7`, `#1763BF`, `#186CD1`
  - Sky / Ice Highlight Blue: `#5C9FFA`, `#A6CAEC`, `#C7D5ED`, `#00B0F0`
- **Marquee Golds & Oranges**:
  - Neon Frame Yellow: `#FFF100`, `#FFFF00`, `#EDDF00`, `#E9DC00`
  - Metallic Gold Accent: `#FFC000` (Scoreboard borders, transfer arrows, outer frame glow)
  - Warm Studio Orange: `#ED7D31` (`accent2`, studio lights, button borders)
- **Strike & Alert Reds**:
  - Vivid Buzzer Red: `#FF0000`
  - Crimson Shade: `#C00000` (Start button border, Reveal Question gradient bottom)
- **Neutrals**:
  - Crisp White: `#FFFFFF` (Primary text, answer text, scoreboard digits)
  - Pure Black: `#000000` (Inner board recess behind tiles, text drop shadows)

### 4.2 Typography & Embedded Fonts
- **Embedded in PPTM**: `KaribuNarrow-ExtraBold` (`font5–8.fntdata`) and `Arial Narrow` (`font1–4.fntdata`).
- **Typography Scale**:
  - **Number Oval (`1`–`8`)**: `KaribuNarrow-ExtraBold`, `60pt`, Bold, `#FFFFFF` fill, `1pt #031263` outline + deep navy glow/shadow.
  - **Answer Text (`Answer01..08`)**: `Arial Narrow`, `36pt`, Bold, ALL CAPS, `#FFFFFF` to `#A6CAEC` vertical sheen + hard black drop shadow.
  - **Point Badge (`Point1..8`)**: `Arial Narrow`, `44pt`, Bold, `#FFFFFF` + black outer shadow.
  - **Round Pot (`TotalScore`)**: `Arial Narrow`, `54pt`, Bold, `#FFFFFF` + black shadow.
  - **Team Scores (`Team1`, `Team2`)**: `Arial Narrow`, `44pt` (on round slides) / `80pt` (on Final Scores slide), Bold, `#FFFFFF`.
  - **Question Banner (`QuestionHere`)**: `Arial Narrow`, `48pt`, Bold, `#FFFF00` yellow fill with light-blue-to-yellow gradient stroke.
  - **Round Label (`Round Number`)**: `Arial`, `14pt`, Bold, `#FFFFFF`, ALL CAPS (`ROUND 1`–`ROUND 40`).
  - **Final Scores Header**: `Arial Rounded MT Bold`, `44pt`.
  - **Bottom Control Buttons**: `Arial Narrow`, `16pt`, Bold, ALL CAPS.
- *Web Font Pairing*: Load condensed impact display fonts from Google Fonts (e.g., `Oswald` / `Anton` / `Barlow Condensed` ExtraBold) to faithfully match `KaribuNarrow-ExtraBold` and `Arial Narrow` Bold!

### 4.3 Component Styling & Geometry (13.333" × 7.500" Canvas -> % of 16:9 Stage)

| Component | Position (x, y) | Size (w × h) | % of 16:9 Canvas (x, y, w, h) | Visual Recipe |
|---|---|---|---|---|
| **Studio Backdrop** | `0.00", 0.00"` | `13.33" × 7.50"` | `0%, 0%, 100%, 100%` | `image2.jpg` (round & title slides) / `image14.jpeg` (final scores) |
| **Team 1 Scoreboard** | `0.25", 0.13"` | `1.89" × 0.92"` | `1.9%, 1.7%, 14.2%, 12.3%` | Rounded rect, radial blue (`#005DD4` -> `#22346C` -> `#A6CAEC`), `2pt #FFC000` gold border, soft black shadow |
| **Team 2 Scoreboard** | `11.19", 0.13"` | `1.89" × 0.94"` | `83.9%, 1.7%, 14.2%, 12.5%` | Same as Team 1 |
| **Round Pot (`TotalScore`)** | `5.58", 0.06"` | `2.18" × 1.05"` | `41.9%, 0.8%, 16.4%, 14.0%` | Rounded rect, radial blue, `2.5pt #FFC000` gold border, `ROUND N` label at top (`y=0.08"`), large `54pt` score |
| **Award Arrows (`ScoreToTeam1/2`)** | `4.24"` / `7.85"`, `y=0.33"` | `1.20" × 0.58"` | Left `31.8%`, Right `58.9%` | Gold (`#FFC000`) block arrows with `3.5pt #FFFFFF` border & warm orange outer glow (`#ED7D31`) |
| **Strike Indicators (`Wrong 1/2/3`)** | `5.76"`, `6.39"`, `7.02"`, `y=1.18"` | `0.53" × 0.52"` each | Centered at `43.2% / 47.9% / 52.7%`, `y=15.7%` | `image3.png` glowing red rounded square with crisp white X |
| **Main Board Frame (`Group 29`)** | `0.89", 1.24"` | `11.43" × 5.73"` | `6.7%, 16.5%, 85.7%, 76.4%` | 3 nested rounded rects: outer soft gold ring (`#FFC000`), glowing neon-yellow marquee border (`10.5pt #FFF100` with `#FFC000` glow), inner solid `#000000` black recess (`10.63" × 5.03"`) |
| **Unrevealed Card (`Box1..8`)** | Col 1 `x=1.49"`, Col 2 `x=6.72"`, Rows `y=1.73", 2.95", 4.17", 5.39"` | `5.04" × 1.06"` | Each col `37.8%` wide, row height `14.1%` | 90° glossy metallic blue gradient (`#004BBA` -> `#186CD1` -> `#1763BF` -> `#0E3C7C`), `3.5pt` silver-blue border, 3D sloped bevel |
| **Number Oval (`AnswerNumber1..8`)** | Centered in each `Box` (`x=3.33"` / `8.56"`) | `1.40" × 0.84"` | `10.5% × 11.2%` | Ellipse, 330° gradient (`#031263` -> `#004BBA` -> `#F7F7F7`), `2pt` ice-white rim (`#C7D5ED` -> `#FFFFFF`), 3D bevel, `60pt` white bold numeral |
| **Revealed Answer (`Answer01..08`)** | Same as `Box1..8` | `5.04" × 1.06"` | Same as `Box1..8` | Brighter top-sheen blue gradient (`#A6CAEC` 3% -> `#5C9FFA` 15% -> `#186CD1` 42% -> `#1763BF` 55% -> `#0E3C7C` 73%), `3.5pt` metallic border |
| **Point Box (`Point1..8`)** | Right end of answer (`x=5.57"` / `10.81"`) | `0.91" × 0.98"` | `6.8% × 13.1%` | Vertical accent-blue gradient (`#5B9BD5` dark-to-light), `1.75pt` silver border, 3D slope bevel, `44pt` white bold points |
| **Question Overlay (`QuestionHere`)** | Centered over board (`x=1.28", y=1.58"`) | `10.65" × 4.96"` | `79.9% × 66.1%` | Rounded rect, vertical blue gradient (`#5C9FFA` -> `#005DD4` -> `#22346C`), `6pt #1F3678` border, `48pt` `#FFFF00` bold text |
| **Next Round Overlay (`NextRound`)** | Center of board (`x=5.66", y=3.14"`) | `1.89" × 1.76"` | `42.5%, 41.9%, 14.2%, 23.5%` | Rounded rect, navy-to-sky gradient (`#1F3678` -> `#A6CAEC`), `4.25pt #FFC000` gold border, white outer glow |
| **Left Audio Dock** | `x=0.12"–0.18"`, `y=4.84"` & `5.79"` | ~`0.95" × 0.90"` | Bottom-left gutter | Yellow speaker (`image13.svg` — Theme clip) above Red mute speaker (`image11.svg` — Stop music) |
| **Right FX Dock** | `x=12.44"–12.47"`, `y=4.83"` & `5.72"` | ~`0.80" × 0.81"` | Bottom-right gutter | White rounded-square Clapping button (`image8.png` with gold `#E9DC00` border) above Red Strike X button (`image9.png`) |
| **Bottom Host Control Bar** | `y=6.97"`, 5 equal pill buttons across `x=0.40"` to `12.71"` | `2.32" × 0.46"` each | `y=92.9%`, 5× `17.4%` wide | Left-to-right: **REVEAL ALL ANSWERS** (amber-orange `#ED7D31`->`#FFC000`), **RESTART ROUND** (cyan `#00B0F0`->`#A6CAEC`), **RESET SCORE** (navy `#1F3678`->`#005DD4`), **SKIP QUESTION** (gold-yellow `#FFFF00`->`#FFC000`), **REVEAL QUESTION** (red `#FF0000`->`#C00000` with `#EDDF00` border) |

### 4.4 Extracted Media Asset Manifest (`/home/antigravity/extracted/media/`)
- **Usable directly in web app**:
  - `image2.jpg` (`2816×1536`) — TV studio stage background (Title & Rounds)
  - `image14.jpeg` (`1364×767`) — Golden marquee stage background (Final Scores)
  - `image6.png` (`952×598`) — Blue dotted Friendly Feud oval emblem
  - `image7.png` (`2752×1536`) — Transparent gold beveled "FRIENDLY FEUD" wordmark
  - `image3.png` / `image9.png` (`650×443`) — Glowing red rounded square with white X (strike indicator & buzzer button)
  - `image8.png` (`512×512`) — Clapping hands icon
  - `image11.svg` / `image10.png` — Red mute speaker icon
  - `image13.svg` / `image12.png` — Yellow play sound icon
- **PPTM-only / Skip in web app**:
  - `image1.png` (`4290×2355`) — PLR Supply license/DRM screen
  - `image4.jpg` (`2611×2334`) — Canva Fast Money upsell promo image
  - `image5.png` (`128×128`) — PowerPoint default speaker placeholder icon (placed off-slide for `media1.wav`)
  - `hdphoto1..3.wdp` — PowerPoint JPEG-XR effect caches (sharpen/saturation/color-temp adjustments applied in Office)

---

## 5. Host Workflow & Party-Play Mechanics

### 5.1 Standard TV-Style Play Loop Supported by the Template
1. **Title Screen**: Theme music (`media1.wav`) plays automatically as players gather and pick two teams (Team 1 vs Team 2). Host clicks **START GAME** (`audio1.wav`).
2. **Round Start & Face-Off**:
   - Board displays `ROUND N` and 8 numbered blue tiles (`1`–`8`).
   - Host clicks **REVEAL QUESTION** to display the survey question (or reads it aloud from a separate host sheet / host view).
   - Two opposing captains buzz in (verbally or with physical/phone buzzers) to guess top answers.
   - Host clicks the matching number tile (`1`–`8`) -> tile flips with **ding** (`audio2.wav`), revealing answer & points, automatically adding points to the center **Round Pot** (`TotalScore`).
   - Whichever team wins the face-off chooses to **Play** or **Pass**.
3. **Playing the Board**:
   - Active team members take turns guessing.
   - Correct guess -> Host clicks matching tile -> **ding** + points added to center pot.
   - Wrong guess -> Host clicks red **X (Wrong Button)** -> **buzzer** (`audio3.wav`) + Strike `1`, `2`, `3` spins into view.
4. **The Steal**:
   - After 3 strikes, the opposing team huddles and gives **one** steal answer.
   - If correct -> Host clicks the tile (points added to pot), then clicks the **gold arrow** pointing toward the stealing team (`AddTeam1Score` / `AddTeam2Score`) to bank the entire pot into that team's cumulative score!
   - If wrong -> Host hits the buzzer (`audio3.wav`) and awards the pot to the original team via their gold arrow.
5. **Post-Round Reveal & Advance**:
   - Awarding the pot hides the arrows and displays the center **NEXT ROUND** button.
   - Before advancing, the host can click **REVEAL ALL ANSWERS** (`audio8.wav`) to show the unguessed answers on the board **without adding their points to the score**.
   - Host clicks **NEXT ROUND** (or **SKIP QUESTION** at any time) to move to the next round.
6. **Live Soundboard & Game Show Flair**:
   - Host can fire **Applause** (`audio4.wav`) for great answers/round wins, play the **Theme Bumper** (`audio10.wav`) between rounds, or **Mute/Stop** (`audio9.wav`) on cue.
7. **Finale**:
   - After Round 40 (or whenever the host jumps to Final Scores), Slide 44 celebrates both final team scores with `AI Theme Song.wav` and spotlights, plus **Restart Game**.

### 5.2 High-Value Enhancements for the Web App Remake
While staying 100% faithful to the PPTM's visual style, sound effects, and all 40 rounds:
- **Editable Team Names & Custom Game Length**: Let the host rename `TEAM 1` / `TEAM 2`, pick any round or shuffle/jump via a discreet Round Picker, or end early to Final Scores.
- **Host Cheat-Sheet / Dual-Screen or Drawer Mode**: In PowerPoint, the host had to print a separate PDF to know which tile (`1`–`8`) matched a player's spoken guess! A collapsible/toggleable **Host Answer Key Drawer** (or optional second-window Host Console synced via `BroadcastChannel`) is a massive real-world party upgrade!
- **Independent Strike Control & Steal Mode**: Allow clicking `X` for a single steal buzzer without messing up the 3-strike counter, plus a one-click "Clear Strikes" toggle and dramatic full-screen red X flash overlay!
- **Keyboard Shortcuts for Smooth Hosting**:
  - `1`–`8`: Reveal answer slot 1–8
  - `X`: Trigger strike + buzzer
  - `Q`: Toggle question banner (pinned until toggled off, instead of forced 4s hide!)
  - `R`: Reveal all remaining answers (unscored)
  - `A` / `L` (or `Left` / `Right` arrows): Award round pot to Team 1 / Team 2
  - `C`: Applause | `M`: Toggle theme music | `N`: Next round | `Z`: Undo last action
- **Optional Point Multipliers (1× / 2× / 3×)**: Default to 1× (matching the PPTM), with an optional toggle for TV-style Double / Triple rounds!
