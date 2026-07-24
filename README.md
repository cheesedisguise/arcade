# 🕹️ The Arcade

Nine retro arcade games in pure HTML5 canvas + vanilla JavaScript — no frameworks,
no build step, no dependencies. Made to be served straight from **GitHub Pages**.

**Play it:** enable Pages (below) and visit `https://cheesedisguise.github.io/arcade/`

## The games

| Game | Tribute to | Controls |
|---|---|---|
| ⛄ **Snow Bros** | Snow Bros (Toaplan, 1990) | ←→ run · Z jump · X throw snow |
| 🟡 **Muncher** | Pac-Man | Arrows |
| 🧱 **Blockfall** | Tetris | ←→ move · ↑/X/Z rotate · ↓ soft drop · Space hard drop |
| 👾 **Invaders** | Space Invaders | ←→ move · X fire |
| ☄️ **Asteroids** | Asteroids | ←→ turn · ↑ thrust · X fire · Z hyperspace |
| 🧨 **Breaker** | Breakout/Arkanoid | ←→ or mouse · X launch |
| 🐍 **Snake** | Snake | Arrows |
| 🐸 **Hopper** | Frogger | Arrows |
| 🏓 **Pong** | Pong | ↑↓ or mouse |

Everywhere: **Enter** starts / restarts, **P** pauses, the 🔊 button mutes.
On phones and tablets a touch pad appears automatically.
Hi-scores are saved in your browser (localStorage). Sound is synthesized live
with WebAudio — there are no asset files at all.

## Enable GitHub Pages

1. Repo **Settings** → **Pages**
2. Source: **Deploy from a branch**
3. Branch: **main**, folder **/ (root)** → Save
4. The site appears at `https://cheesedisguise.github.io/arcade/` after a minute or two.

## Run locally

Just open `index.html` in a browser, or:

```bash
python3 -m http.server 8000
# → http://localhost:8000
```

## Notes

- All games are original fan-made **tribute implementations** — every line of code,
  all art (canvas-drawn) and all sound (WebAudio synth) were created from scratch
  for this repo. No ROMs, sprites or audio were copied.
- Games run a fixed 60-steps/second logic loop (`assets/arcade.js`) so speed is
  consistent across displays.
- Snow Bros mechanics implemented: 3 snow hits roll an enemy into a ball, kicked
  balls ricochet and flatten enemies, balls knock other balls rolling (chains),
  and clearing the whole floor with one push pays a PERFECT bonus.
