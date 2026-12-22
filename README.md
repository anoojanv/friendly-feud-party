# Friendly Feud — 40-Round Interactive Party Web App

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/anoojanv/friendly-feud-party)

A broadcast-quality, zero-backend interactive web remake of **`Friendly_feud-40RoundsV2.pptm`**, crafted for smooth party-night hosting and dual-screen TV casting from a laptop.

- **Play Live (Permanent GitHub Pages):** https://anoojanv.github.io/friendly-feud-party/
- **TV Display View:** https://anoojanv.github.io/friendly-feud-party/?view=tv
- **Host Console View:** https://anoojanv.github.io/friendly-feud-party/?view=host
- **GitHub Repository:** https://github.com/anoojanv/friendly-feud-party
- **Deploy Your Own Copy to Netlify (1-Click):** [Deploy to Netlify](https://app.netlify.com/start/deploy?repository=https://github.com/anoojanv/friendly-feud-party)
- **Research & Architecture Docs:**
  - [PPTM Reverse-Engineering & Full Spec](docs/PPTM_RESEARCH_AND_SPEC.md)
  - [Google Slides vs. Web App Feasibility Evaluation](docs/GOOGLE_SLIDES_FEASIBILITY.md)

---

## Highlights & Improvements Over the Original PPTM

Every single one of the **40 survey rounds (320 answers)**, authentic **studio visuals**, and **10 game-show sound effects** (converted to fast-loading MP3s) were faithfully extracted from the original PowerPoint template—while fixing every bug and limitation discovered during reverse engineering:

- **Fixed Accidental Skip-Question Hitbox Bug**: In the original PPTM, clicking the outer border of `RESTART ROUND` or `REVEAL ALL ANSWERS` accidentally fired `SkipQuestion`. Every button in the web remake has clean, isolated hitboxes and an inline confirmation modal on `RESET SCORE`.
- **Snappy 0.7s Board Entry**: Replaces the PPTM's sluggish 6.1-second intro delay on every round with crisp staggered 3D entrance choreography and smooth 480ms `rotateX(180deg)` flip tiles.
- **Zero Text Clipping**: Dynamic condensed display sizing (`Barlow Condensed` / `Oswald`) ensures long answers like `REGISTRATION / INSURANCE` and `SOMEONE CUT YOU OFF`—plus all 5 bottom host controls—stay razor-sharp on a single line at every 16:9 resolution from laptops to 4K TVs.
- **Full-Screen Broadcast Strikes & Steal Mode**: Clicking Strike (`X`) spins in the persistent 1–3 red X indicators under the round pot **and** slams a dramatic full-screen 1× / 2× / 3× TV red X overlay across the board. Dedicated **Steal Miss (1 X)** (`S`) flashes a single big X + buzzer without resetting or overflowing the 3 strikes.
- **Toggleable Question Banner**: Barn-door horizontal reveal (`Q`) stays pinned until clicked or toggled off (with an optional 4-second auto-hide setting to match the PPTM if preferred).
- **Clean Audio Engine**: True polyphonic SFX + dedicated music channel with clean Stop/Mute (replacing the PPTM's `SILENCE.wav` interrupt hack).
- **Undo (`Z`), Multipliers (`1×/2×/3×`), Editable Team Names & Searchable Round Picker (1–40)**: Plus automatic `localStorage` persistence so an accidental refresh mid-party never loses scores!
- **Exact Original Point Values Preserved**: Includes all 40 rounds verbatim (including the 5 original PPTM non-100 rounds: R19=96, R23=97, R25=97, R29=101, R33=98).

---

## Dual-Screen TV Casting Guide

Run a clutter-free TV stage for players while controlling the entire game (with the full answer key visible!) privately on your laptop—synchronized instantaneously via `BroadcastChannel` + `localStorage`:

1. Open the app and click **Open Host Console** (`?view=host`) on your laptop.
2. Click **Launch TV Display Window** (`?view=tv`) to open the pure 16:9 broadcast TV stage (no host buttons, no spoilers).
3. Move the TV window to your living-room TV:
   - **HDMI / AirPlay Extended Display**: Drag the `?view=tv` browser window onto the TV screen and press **`F`** for Fullscreen.
   - **Chromecast (Chrome)**: In the `?view=tv` tab, open Chrome menu **`⋮ → Cast, save, and share → Cast tab`**.
4. Pick your **Audio Output** right in the Host Console (**TV Tab** vs **Host Laptop**) so music, dings, and buzzers play cleanly from one speaker with zero echo.

> Playing on a single screen? Use the default All-in-One view (`./`) and toggle the discreet **Answers (`H`)** drawer or hover the top-right utility pill anytime.

---

## Host Keyboard Shortcuts

Active in All-in-One and Host Console modes (automatically paused while typing in text inputs):

| Key | Action |
|---|---|
| `1` – `8` | Reveal answer tile 1–8 (`+ ding` & points) |
| `X` | Add Strike (1 → 2 → 3) + Buzzer *(after 3 strikes, fires Steal Miss)* |
| `S` | Steal Miss single X flash + Buzzer |
| `Backspace` | Clear all strikes |
| `Q` | Toggle Question Banner on/off |
| `R` | Reveal all remaining answers (unscored) |
| `A` or `←` | Award Round Pot to Team 1 |
| `L` or `→` | Award Round Pot to Team 2 |
| `N` | Advance to Next Round (or Final Scores after Round 40) |
| `C` | Play Audience Applause |
| `B` | Play Theme Bumper clip |
| `M` | Stop Music cleanly |
| `Z` | Undo last action (up to 30 steps) |
| `F` | Toggle Fullscreen |
| `H` | Toggle Host Answer Key Drawer |
| `?` | Open Keyboard Shortcuts Reference |

---

## Local Development & Deployment

```bash
npm install
npm run dev      # Start local Vite dev server
npm run build    # Type-check and build self-contained static bundle into ./dist
npm run preview  # Preview the production ./dist build locally
```

### Static Hosting Compatibility

Built with `base: './'`, query-parameter view routing (`?view=tv`, `?view=host`), and relative asset resolution (`document.baseURI`), so the exact same `dist/` folder deploys cleanly to **Netlify (`netlify.toml`)**, **GitHub Pages (`.github/workflows/deploy-pages.yml`)**, or any static file host with zero path rewrites or backend dependencies.
