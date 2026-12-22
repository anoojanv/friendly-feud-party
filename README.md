# Friendly Feud — 60-Round + Fast Money Broadcast Party Web App

A prime-time TV broadcast-grade, zero-backend interactive remake of **`Friendly_feud-40RoundsV2.pptm`**, expanded to **60 survey rounds across 8 categories** plus a full **2-Player Fast Money Bonus Round**, crafted for effortless living-room hosting and clutter-free dual-screen TV casting from a laptop.

- **Play Live (GitHub Pages):** https://anoojanv.github.io/friendly-feud-party/
- **TV Broadcast Stage View:** https://anoojanv.github.io/friendly-feud-party/?view=tv
- **Host Control Console:** https://anoojanv.github.io/friendly-feud-party/?view=host
- **GitHub Repository:** https://github.com/anoojanv/friendly-feud-party
- **Research & Architecture Docs:**
  - [PPTM Reverse-Engineering & Full Spec](docs/PPTM_RESEARCH_AND_SPEC.md)
  - [Google Slides vs. Web App Feasibility Evaluation](docs/GOOGLE_SLIDES_FEASIBILITY.md)

---

## Broadcast Features & Party Upgrades

Every single one of the **40 original survey rounds (preserved verbatim)** plus **20 new crowd-pleasing party rounds** (**60 rounds / 480 answers** across **8 categories**), **5 Fast Money bonus sets (25 lightning questions)**, authentic **studio visuals**, and **22 broadcast audio cues** work together seamlessly in any modern browser:

- **60 Survey Rounds Across 8 Categories**: Organized into ☀️ *Everyday Life*, 🍕 *Food & Drink*, 🏠 *Home & Family*, 🎬 *Pop Culture & Fun*, ✈️ *Travel & Outdoors*, 💼 *Work & Tech*, 🎉 *Party & Celebrations*, and 😂 *Wildcard & Funny* — with category filter chips, unplayed counts per category, **🎲 Random in Category**, and smart **Next Unplayed** progression.
- **Playable Fast Money Bonus Round (200-Point Chase)**: Full prime-time 5-row × 2-column TV LED Fast Money board (`?view=tv`) paired with a panic-free laptop Host Panel (`⚡ Fast Money`):
  - **5 Built-In Fast Money Sets** (25 lightning questions) with **1-click survey answer chips** (zero typing stress during the 20s/25s countdown!).
  - Automatic **`[P1 PICK]` red duplicate flags** during Player 2's turn + giant **`🚨 DUPLICATE "UH-OH!" (D)`** double-buzzer and TV red slam flash.
  - **`🙈 Hide P1 on TV`** studio curtain masks Player 1's column on the TV automatically when switching to Player 2.
  - Drift-free wall-clock **20s (P1) / 25s (P2)** digital countdown, single-key **`Space`** Answer → Points reveal stepper, and a 200-point confetti & brass **Grand Champion** celebration!
- **Non-Blocking TV Top Question Strip (`Off | 📌 Top Strip | 📺 Full Card`)**: Pin the survey question cleanly above the marquee board (with Category pill + docked 3-strike indicators) so guests can always read the question without blocking any of the 8 answer tiles. Flipping any tile while the Full Card is up automatically collapses it to the Top Strip so no answer ever flips invisibly.
- **Auto-Clean TV Cast Mode & Screen Wake Lock**: Cast `/` or `?view=tv` straight to your TV. Opening `?view=host` automatically puts the TV into spotless 16:9 Pure Broadcast Mode with pulsing **`STEAL CHANCE`** scoreboard spotlights, chasing 72-bulb studio marquee LEDs, and automatic **Screen Wake Lock** (`navigator.wakeLock`) so your laptop/TV never sleeps mid-party.
- **Web Audio API Studio Sound Engine (22 Broadcast Cues)**: Zero-latency preloaded Web Audio mixing with broadcast dynamics compression, independent **Music** & **SFX** volume sliders, automatic music ducking, live TV audio-unlock + TV music playback telemetry, suspended-context detonation protection, and synthesized studio cues (`#1 Top Answer`, `Round Win`, `Board Cleared`, `Face-Off`, `Steal Sting`, `Mechanical Tile Flip`, `Fast Money "UH-OH!" Duplicate`, `Fast Money 0-Pt Dud`, `200-Pt Fast Money Win`, and `Grand Finale`).
- **Zero-Scroll Laptop & Tablet Host Console**: Live **Remaining Points (`Remaining: XX pts (N left)`)** readout, non-truncating 2-line answer key cards (with 1-click `↩` unreveal), 0-point accidental award protection, post-award next-step highlights, custom category-tagged party rounds persisted in `localStorage`, and 30-step `Undo (Z)` that always preserves custom rounds.

---

## Dual-Screen TV Casting Guide

Run a spotless TV stage for players while controlling the entire show privately on your laptop—synchronized instantaneously via `BroadcastChannel` + `localStorage`:

1. Open **https://anoojanv.github.io/friendly-feud-party/** on your laptop and click **Open Host Console** (`?view=host`)—or open `?view=host` and click **Open TV Window** (`?view=tv`).
2. Put the TV tab on your living-room TV:
   - **HDMI / AirPlay Extended Display**: Drag the TV browser window onto the TV screen and press **`F`** for Fullscreen.
   - **Chromecast (Chrome)**: On the TV tab, open Chrome menu **`⋮ → Cast, save, and share → Cast tab`**.
3. Click once anywhere on the TV tab to unlock TV browser audio (the Host Console shows **`🔊 TV Audio Ready`** as soon as it's unlocked—click **Test Ding** to verify!).
4. Choose **TV Cast** or **Host Laptop** under **Studio Audio** so music, dings, and buzzers play from one speaker with zero echo.

> Hosting on a single screen? Use the main URL (`/`) directly and press **`H`** anytime for a quick Host Answer Key drawer.

---

## Host Keyboard Shortcuts

Active in Host Console and Single-Screen modes (automatically paused while typing in text inputs):

| Key | Action |
|---|---|
| `1` – `8` | Reveal answer tile 1–8 (`#1` plays Top Answer shimmer!) |
| `Q` | Cycle TV Question Display: `Off` → `📌 Top Strip` → `📺 Full Card` |
| `R` | Reveal all remaining answers (unscored) |
| `X` | Add Strike (1 → 2 → 3 + Steal Chance sting & TV spotlight at 3) |
| `S` | Steal Missed — single giant X + buzzer |
| `K` or `Backspace` | Clear all strikes |
| `T` | Start / Stop 10s Steal Clock *(or 20s/25s clock in Fast Money)* |
| `A` or `←` | Award Round Pot to Team 1 |
| `L` or `→` | Award Round Pot to Team 2 |
| `N` / `P` | Next Round / Previous Round |
| `Space` *(Fast Money)* | Reveal Next Step (Answer → Points → 200-pt Win Fanfare!) |
| `D` *(Fast Money)* | Trigger Duplicate **"UH-OH!"** double-buzzer + TV red slam flash |
| `I` | Toggle TV Intermission Break screen + theme music |
| `C` | Play Studio Audience Applause |
| `B` | Play Theme Bumper clip |
| `M` | Smoothly fade out & stop music *(Mute/Unmute on TV)* |
| `Z` | Undo last action (up to 30 steps) |
| `F` | Toggle Fullscreen |
| `H` | Toggle Host Answer Key Drawer (solo mode) |
| `?` / `Esc` | Shortcuts Reference / Close modal or hide Question |

---

## Local Development & GitHub Pages Deployment

```bash
npm install
npm run dev      # Start local Vite dev server
npm run build    # Type-check and build self-contained static bundle into ./dist
npm run preview  # Preview the production ./dist build locally
```

Built with `base: './'`, query-parameter view routing (`?view=tv`, `?view=host`), and relative asset resolution (`document.baseURI`), deployed automatically to **GitHub Pages** via `.github/workflows/deploy-pages.yml` on every push to `main` with zero backend dependencies.
