# Friendly Feud — 40-Round Broadcast Party Web App

A prime-time TV broadcast-grade, zero-backend interactive web remake of **`Friendly_feud-40RoundsV2.pptm`**, crafted for effortless party-night hosting and clutter-free dual-screen TV casting from a laptop.

- **Play Live (GitHub Pages):** https://anoojanv.github.io/friendly-feud-party/
- **TV Broadcast Stage View:** https://anoojanv.github.io/friendly-feud-party/?view=tv
- **Host Control Console:** https://anoojanv.github.io/friendly-feud-party/?view=host
- **GitHub Repository:** https://github.com/anoojanv/friendly-feud-party
- **Research & Architecture Docs:**
  - [PPTM Reverse-Engineering & Full Spec](docs/PPTM_RESEARCH_AND_SPEC.md)
  - [Google Slides vs. Web App Feasibility Evaluation](docs/GOOGLE_SLIDES_FEASIBILITY.md)

---

## Broadcast Features & Party Upgrades

Every single one of the **40 built-in survey rounds (320 answers)**, authentic **studio visuals**, and **10 game-show audio assets** were faithfully extracted from the original PowerPoint template—and elevated into a true TV studio experience:

- **Auto-Clean TV Cast Mode**: Cast the main URL (`/`) or `?view=tv` straight to your TV. The instant you open the **Host Console (`?view=host`)** on your laptop, the TV window automatically switches into a spotless, zero-clutter 16:9 broadcast stage with chasing studio marquee LEDs, glowing active-team scoreboard spotlights, and non-blocking broadcast banners (`FACE-OFF`, `STEAL CHANCE!`, `DOUBLE / TRIPLE POINTS`, `BOARD CLEARED!`).
- **Web Audio API Studio Sound Engine (18 Broadcast Cues)**: Zero-latency preloaded Web Audio mixing with broadcast dynamics compression, independent **Music** & **SFX** volume sliders, smooth fade-outs, automatic music ducking behind SFX, live TV audio-unlock telemetry, and synthesized TV brass/bell cues (`#1 Top Answer` sparkle chime, `Round Win` big-band fanfare, `Board Cleared` arpeggio, `Face-Off` podium buzz, `3-Strike Steal` tension sting, countdown clock ticks/horn, and `Grand Finale` fanfare).
- **Zero-Scroll Laptop Host Console**: Studio-director dark control room tuned for 13"–15" laptops with live TV connection & audio status pills, 8 large answer-key cards (with 1-click accidental-reveal undo `↩`), Board Control selector (`Face-Off` | `Team 1` | `Team 2`), 10s/15s Steal Countdown Clock, Intermission Break toggle, Home / New Game Reset modal, and 6-pad soundboard.
- **Custom Party Rounds**: Add your own inside-joke survey rounds right from the Host Console (persisted in `localStorage` and synced instantaneously to the TV display), plus played/unplayed round tracking and **Random Unplayed** jump.
- **Full-Screen Broadcast Strikes & Steal Mode**: Clicking Strike (`X`) updates the persistent 1–3 red X indicators, slams a dramatic TV red X overlay with impact shake, and triggers the `STEAL CHANCE!` banner + tension sting on strike 3. Dedicated **Steal Missed (1 X)** (`S`) flashes a single giant X without modifying the 0–3 count.
- **Undo (`Z`), Multipliers (`1×/2×/3×`), Editable Team Names & Crash-Proof Persistence**: Changing multipliers mid-round recalculates the pot accurately from scored tiles, and automatic `localStorage` persistence ensures an accidental refresh never loses scores.
- **Exact Original Point Values Preserved**: Includes all 40 original rounds verbatim (including the 5 original non-100 rounds: R19=96, R23=97, R25=97, R29=101, R33=98).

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
| `X` | Add Strike (1 → 2 → 3 + Steal Chance sting at 3) |
| `S` | Steal Missed — single giant X + buzzer |
| `Backspace` | Clear all strikes |
| `Q` | Toggle Question Banner on TV |
| `R` | Reveal all remaining answers (unscored) |
| `A` or `←` | Award Round Pot to Team 1 |
| `L` or `→` | Award Round Pot to Team 2 |
| `N` / `P` | Next Round / Previous Round |
| `I` | Toggle TV Intermission Break screen + theme music |
| `C` | Play Studio Audience Applause |
| `B` | Play Theme Bumper clip |
| `M` | Smoothly fade out & stop music *(Mute/Unmute on TV)* |
| `Z` | Undo last action (up to 30 steps) |
| `F` | Toggle Fullscreen |
| `H` | Toggle Host Answer Key Drawer (solo mode) |
| `?` / `Esc` | Shortcuts Reference / Close modal or Question Banner |

---

## Local Development & GitHub Pages Deployment

```bash
npm install
npm run dev      # Start local Vite dev server
npm run build    # Type-check and build self-contained static bundle into ./dist
npm run preview  # Preview the production ./dist build locally
```

Built with `base: './'`, query-parameter view routing (`?view=tv`, `?view=host`), and relative asset resolution (`document.baseURI`), deployed automatically to **GitHub Pages** via `.github/workflows/deploy-pages.yml` on every push to `main` with zero backend dependencies.
