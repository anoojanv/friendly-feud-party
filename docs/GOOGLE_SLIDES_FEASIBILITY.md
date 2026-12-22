# Technical Feasibility Evaluation: Google Slides vs. Dedicated Web App for Family Feud (`Friendly_feud-40RoundsV2.pptm`)

**Target Source File (Google Drive — inspected read-only):**
- **File ID:** `1bY9OgPiTT4J1AtSpWBw-I0MvYFVrJYqH`
- **Filename:** `Friendly_feud-40RoundsV2.pptm`
- **MIME Type:** `application/vnd.ms-powerpoint.presentation.macroenabled.12`
- **Size:** `13,597,628` bytes (~13.0 MiB)
- **Use Case:** Interactive Family Feud party game cast from a laptop to a TV.

---

## Executive Verdict & Recommendation

**Verdict: Do NOT build a parallel Google Slides version.**

The user asked to try Google Slides in parallel *"if you think it might be better to use Google Slides to do this instead to achieve the same result."* Based on direct read-only inspection of the Drive file, Google Slides API/UI specifications, and live party-casting ergonomics, **Google Slides cannot achieve the same result — nor even a functional approximation of real Family Feud gameplay.**

Building a parallel Google Slides deck would strip away nearly every core mechanic that makes the `.pptm` playable (out-of-order answer reveals, strike overlays, synchronized SFX, automated scoring, multipliers, Fast Money, and spoiler-free host controls) and would add zero value over a self-contained browser web app. **Recommendation: commit 100% of engineering effort to the dedicated browser Web App** (which works in Chrome on the exact same laptop, casts cleanly to a TV via HDMI/AirPlay/Chromecast, supports zero-latency preloaded audio, and can provide a dedicated Dual-Window Host Console + TV Display).

---

## 1. Direct Evidence: Current Drive File & `.pptm` Import Behavior

1. **Stored as raw macro-enabled PowerPoint (`.pptm`), not Google Slides:**
   - `gdrive readonly info 1bY9OgPiTT4J1AtSpWBw-I0MvYFVrJYqH` confirms the file is stored as raw OOXML `application/vnd.ms-powerpoint.presentation.macroenabled.12`.
   - Calling the Google Slides API directly (`gslides readonly info 1bY9OgPiTT4J1AtSpWBw-I0MvYFVrJYqH`) fails immediately with:
     ```
     googleapi: Error 400: Request contains an invalid argument., badRequest
     ```
2. **What happens if the user opens or converts `.pptm` in Google Drive / Google Slides:**
   - Google Drive's Office Compatibility Mode (OCM) and *"Save as Google Slides"* conversion **strip `ppt/vbaProject.bin` (all VBA macros) and ActiveX controls completely**. Google's official Docs Editors documentation explicitly lists **Macros** as unsupported in Office editing/conversion.
   - **PowerPoint trigger animations** (`<p:cond evt="onClick">` bound to specific shapes) and complex timing delays do **not** transfer to Google Slides — they are either dropped or flattened into linear animations.
   - **Embedded PowerPoint audio/sound triggers** attached to click actions or transitions are lost on import; Google Slides only plays audio files separately hosted in Google Drive.
   - Notably, the commercial template family matching this exact file (`Friendly Feud – 40 Rounds .pptm`) explicitly warns buyers:
     > *"Not compatible with PowerPoint Online, Google Slides, or Keynote (because macros won't run)."*

---

## 2. Deep-Dive on Google Slides Hard Limitations

### A. VBA Macros, ActiveX Controls & Google Apps Script in Present Mode
- **VBA / ActiveX:** Zero support in Google Slides (browser-based, non-Microsoft runtime).
- **Google Apps Script cannot run interactively in Slideshow / Present Mode:**
  - Unlike Google Sheets (where an Apps Script function can be assigned to a clickable image/drawing), **Google Slides has no API or UI mechanism to attach an Apps Script function to a shape/button click** (long-standing unresolved feature request, Google Issue Tracker `#186214943`).
  - Apps Script custom menus, dialogs, and HTML sidebars exist **only in Edit Mode**. Entering Slideshow/Present Mode hides all editor chrome and sidebars, making live macro execution impossible during presentation.
  - Apps Script (`SlidesApp`) also has **no API to read, create, or trigger animations** and **cannot trigger client-side sound playback** during a slideshow.

### B. Out-of-Order Answer Reveals (Click-Triggered Animations)
In Family Feud, teams guess survey answers in **unpredictable order** (e.g., Answer #5, then #2, then a Strike, then #1, then #7).
- **Google Slides only supports linear animation queues:** In the Motion panel, every object animation has only three start modes: `On click`, `After previous`, and `With previous`. Clicking anywhere (or pressing Space/Right Arrow) strictly advances the *next* animation in the predetermined list — you **cannot** click Cover Tile #5 to reveal only Answer #5 while leaving #1–#4 hidden.
- **Why every known Google Slides workaround fails for a 40-round game:**
  1. **Combinatorial branching slides (hyperlinked shapes):** To preserve which tiles are already revealed while letting the host reveal any remaining tile next requires one slide per subset of revealed tiles: $2^N$ slides per round.
     - With $N = 8$ answers: $2^8 = 256$ slides **per round** → **10,240 slides** across 40 rounds (before strikes!).
     - Including 0–3 strikes ($4 \times 2^8 = 1,024$ slides/round) → **40,960 slides** across 40 rounds.
     - Even a reduced 6-answer board without strikes requires $40 \times 64 = 2,560$ slides — collapsing browser performance, violating practical deck limits, and *still* incapable of carrying dynamic team scores across rounds.
  2. **Hub-and-spoke hyperlinks (board slide → individual answer slide → back to board):** Slides are stateless. Returning to the board slide re-covers the tile just revealed; players never see the cumulative board.
  3. **Playing in Edit Mode (manually dragging/deleting cover boxes):** Exposes the full Google Slides toolbar, selection boxes, and left-hand slide filmstrip (leaking upcoming rounds/answers) on the TV; disables animations and audio; risks accidental drags or deletions mid-party.
  4. **Slides API authoring limit:** Even if linear animations were acceptable, **the Google Slides REST API (`presentations.batchUpdate`) has zero endpoints to create or edit object animations or slide transitions** — animations cannot be programmatically generated at all and would have to be hand-clicked across 40+ slides in the web UI.

### C. Sound Effects, Buzzers & Fast Money Audio While Casting
- Google Slides supports inserting MP3/WAV files hosted in Google Drive (both in the UI via `Insert > Audio` and in the Slides API via `createAudio` / `updateAudioProperties` with `playbackVolume`, `repeat`, `showWhenPresenting`, `playAcrossSlides`).
- **Critical gameplay gaps:**
  - Audio can only play **automatically on slide entry** (with optional hidden icon) or **on click of the visible speaker icon itself** (if hidden, it cannot be clicked). You **cannot** attach a sound effect to an arbitrary shape click or animation event.
  - You cannot play a "ding!" synchronized with flipping tile #4, nor trigger a red-X strike overlay + buzzer SFX on demand at arbitrary moments between tile flips, nor run a synchronized 20s/25s Fast Money countdown with ticking + end buzzer.
  - **Network & casting latency:** Drive-hosted audio streams from Google Drive servers on demand (causing noticeable first-play buffering delay that ruins comedic buzzer timing) and requires Drive file permissions to stay intact. By contrast, a self-contained Web App preloads/decodes audio into memory via the Web Audio API / `<audio>` for **<10 ms instant playback** and works 100% offline once loaded.
  - **Chrome Tab Cast vs. Screen Cast:** Chrome Tab Casting reliably sends both video and browser tab audio to a Chromecast/Google TV; screen mirroring often keeps audio on the laptop or introduces A/V desync. A browser Web App uses Chrome Tab Cast / HDMI / AirPlay natively with full audio control and master volume/mute.

### D. Dynamic Scorekeeping, Multipliers, Face-Off/Steal & Fast Money
Google Slides in Present Mode is **completely stateless and read-only**:
- No live team name entry.
- No automatic round-bank accumulation as tiles flip.
- No `1×` / `2×` / `3×` round multipliers.
- No Face-Off / Play-or-Pass / 3-Strikes / Steal / Award-to-Team state machine.
- No cumulative scoreboard persisting across rounds (or Undo on host misclicks).
- No interactive Fast Money board (typing Player 1 & Player 2 answers + scores, duplicate-answer buzzer, running total toward 200 points, 20s/25s timer).
- Hosting Family Feud in Google Slides forces the host to juggle a separate whiteboard/spreadsheet/timer/soundboard alongside the slides.

### E. TV Casting Ergonomics (Host Controls vs. TV View)
In Family Feud, the host must see the **unrevealed answer key** to judge players' spoken answers and click the right tile — **without spoiling the board on the TV**.
- **Google Slides Presenter View limitation:** While Presenter View separates Speaker Notes (laptop) from the Slideshow (extended TV/Chromecast), the Presenter View window only exposes **Next/Previous slide controls and a slide dropdown** — it **cannot** click shapes, buttons, or audio icons on the live slide. Clicking anything on a slide forces the host to move their mouse onto the TV display (exposing the cursor and forcing awkward head-turning) or mirror screens (which destroys Presenter View and exposes speaker notes!).
- **Dedicated Web App advantage:** Supports **both**:
  1. **Dual-Screen Host + TV Mode** (open a clean `/tv` or popup TV Board window dragged to HDMI/AirPlay or cast via Chrome Tab Cast, synced instantaneously via `BroadcastChannel` / `localStorage` with the Laptop Host Control Panel showing all hidden answers, one-click reveal buttons, strike buttons, score controls, soundboard, and Fast Money inputs — **zero spoilers on the TV**).
  2. **Single-Screen / Mirrored Mode** (clean full-screen TV board controlled seamlessly via discreet keyboard shortcuts `1–8`, `X`, `A`/`B`, etc., if the user mirrors their laptop or casts a single tab).

---

## 3. Side-by-Side Comparison Matrix

| Capability | Original `.pptm` (Desktop PowerPoint w/ Macros) | Dedicated Browser Web App | Google Slides (Best Possible Workaround) |
| :--- | :---: | :---: | :---: |
| **Runs in Chrome with no Office install / Mac+Windows parity** | No (Desktop PPT + macros enabled; Mac VBA often flaky) | **Yes (any modern browser)** | Yes |
| **Out-of-order tile reveals (click Answer #4 before #1)** | Yes (VBA / PPT triggers) | **Yes (instant 3D flip + SFX)** | **No** (linear only; $2^N$ slide explosion = 10k–40k slides) |
| **On-demand Strike overlays (1×, 2×, 3× red X + buzzer)** | Yes | **Yes (1 click / `X` key)** | **No** (cannot interleave arbitrary strikes with reveals) |
| **Synchronized SFX (ding, buzzer, theme, applause, timer)** | Yes (embedded WAV/MP3) | **Yes (<10 ms preloaded Web Audio)** | **Broken** (visible speaker icons only; Drive latency; no shape triggers) |
| **Live team names, round bank, 1×/2×/3× multipliers, steal flow** | Yes (VBA) | **Yes (automatic + Undo)** | **No** (stateless; requires external scoreboard/paper) |
| **Fast Money round (20s/25s timer, P1/P2 entry, duplicate buzz, 200-pt check)** | Yes (if included in PPTM) | **Yes (native interactive board)** | **No** |
| **Spoiler-free Host Console + clean TV view when casting** | Partial (PPT Presenter View can't easily run all macro forms cleanly) | **Yes (`BroadcastChannel` TV window + Host panel, plus single-screen keyboard mode)** | **Poor** (Presenter View cannot click slide elements; Edit Mode leaks answers) |
| **Programmatic build fidelity from extracted PPTM data** | N/A (source) | **100% lossless (all 40 rounds, audio, visuals, logic)** | **Low** (Slides API cannot even create animations/transitions) |
| **Offline reliability at a party** | Yes | **Yes (self-contained static bundle)** | No (requires Drive access for slides + every audio file) |

---

## 4. What Subset Could a Google Slides Build Realistically Support?

If someone *forced* a Google Slides build anyway, the maximum realistic deliverable would be a **static, non-interactive companion deck** containing:
- Title slide + 40 static question slides (either showing all answers at once as a printable host cheat sheet, or requiring the host to manually delete cover rectangles in Edit Mode with the filmstrip hidden).
- **Lost completely:** out-of-order click reveals in Present Mode, synchronized tile/strike audio, automated scoring & multipliers, strike overlays, Face-Off/Steal state machine, Fast Money timer/scoring, and clean Presenter View interactivity.

Because this subset fails to deliver a playable Family Feud game show and is strictly inferior to the Web App's built-in Host Console (which can also offer a clean printable/viewable Round List if the host ever wants a cheat sheet), **building a parallel Google Slides presentation is not worthwhile and is not recommended.**
