# 🎄 Holiday Tetris — a classic under the winter sky

A faithful recreation of the classic retro Tetris experience, wrapped in a cozy
Christmas aesthetic — falling snow, a full winter moon, candy-cane garland panels,
bauble-gloss blocks and a glockenspiel rendition of the classic theme. All in pure
vanilla HTML, CSS and JavaScript. **No frameworks, no build tools, no assets.**

> ▶ **Play it:** open `index.html` in any modern browser — that's it.

---

## 🎮 Game modes

| Mode | Goal | Ranked by |
| --- | --- | --- |
| **Marathon** | Classic endless survival — gravity rises every 10 lines | Score |
| **Sprint 40** | Clear 40 lines as fast as you can | ⏱️ Time (centiseconds) |
| **Ultra** | Biggest score in a 3:00 countdown | Score |

## ✨ Features

- **Full standard Tetris rules**
  - 10×20 playfield, all 7 tetrominoes, 7-bag randomizer
  - **SRS rotation** with full wall-kick tables (I-piece included)
  - Ghost piece, hold slot, 5-piece next queue
  - DAS auto-repeat movement, soft & hard drops
  - 500 ms lock delay with move resets
- **Modern scoring**
  - T-spin detection (3-corner rule, full & mini)
  - Combos and back-to-back ×1.5 bonuses
  - Perfect-clear bonus
- **Three difficulty presets** with a per-mode **top-10 leaderboard**
  (arcade-style 3-initial name entry, saved in `localStorage`)
- **Game-over stats screen** — time, lines, level, pieces and per-piece counts
- **Holiday theme** — three parallax layers of CSS falling snow, a glowing winter
  moon, snow-covered hills, twinkling stars, garland-trimmed panels, a red/green/
  gold ice palette, warm sparkle effects on big clears and a soft frost overlay
- **Festive procedural audio** — every sound effect and a glockenspiel rendition of
  *Korobeiniki* (the classic Tetris theme) is generated live with the Web Audio API:
  bell lead with inharmonic partials, muted acoustic bass and shaken sleigh bells.
  Zero audio files.

## 🕹️ Controls

| Action | Keys |
| --- | --- |
| Move | `←` / `→` |
| Soft drop | `↓` |
| Rotate clockwise | `↑` / `X` |
| Rotate counter-clockwise | `Z` |
| Hard drop | `Space` |
| Hold | `C` / `Shift` |
| Pause | `P` / `Esc` |
| Mute | `M` |
| Select mode (title) | `←` / `→` |
| Start / restart | `Enter` |

## 🚀 Running it

No build step, no dependencies:

```sh
# just open the file…
start index.html        # Windows
open index.html         # macOS

# …or serve the folder
python -m http.server   # then visit http://localhost:8000
```

## 🧱 Tech

- **HTML5 Canvas** for the playfield (with pre-rendered glossy block sprites
  and device-pixel-ratio scaling for crisp rendering)
- **Web Audio API** for all sound — oscillators, filtered noise and a
  lookahead music sequencer
- Vanilla **CSS** for the theme (gradients, masks, keyframed snowfall and star twinkle)
- **Google Fonts** for the display type — *Mountains of Christmas* for headings,
  *Courier Prime* for the HUD numerals (with local fallbacks if the CDN is blocked)
- State saved in `localStorage` (leaderboards, mute preference, selected mode) under
  the `holiday-tetris-*` keys, so scores never mix with other themed builds

## ♿ Accessibility

All snowfall, twinkle and glow animations are disabled automatically when the
browser reports `prefers-reduced-motion: reduce`.

---

*Built with ❤️ and a lot of snow.*
