# 🕹️ The Arcade

Thirteen retro arcade games in pure HTML5 canvas + vanilla JavaScript — no frameworks,
no build step, no dependencies. Made to be served straight from **GitHub Pages**.

**Play it:** enable Pages (below) and visit `https://cheesedisguise.github.io/arcade/`

## Controls (same everywhere)

- **WASD** — move / steer / tilt (arrow keys work too)
- **E** — shoot / primary action (**Q** = secondary where a game has one)
- **E / Enter / Space** — start or restart
- **P** — pause · **🔊** button mutes
- Phones/tablets get an on-screen touch pad automatically

## The games

| Game | Tribute to | Notes |
|---|---|---|
| ⛄ **Snow Bros** | Snow Bros (Toaplan, 1990) | W jump · E snow · roll the balls, chain for PERFECT |
| 🟡 **Muncher** | Pac-Man | 4 ghost personalities, power pellets, bonus cherry |
| 🧱 **Blockfall** | Tetris | 7-bag, ghost piece, hard drop, **C to hold** |
| 👾 **Invaders** | Space Invaders | bitmap sprites, eroding bunkers, mystery saucer |
| ☄️ **Asteroids** | Asteroids | inertia, **S to brake**, Q hyperspace |
| 🧨 **Breaker** | Breakout/Arkanoid | power-up capsules, multiball |
| 🐛 **Centipede** | Centipede | every kill plants a mushroom, beware the spider |
| 🚀 **Missiles** | Missile Command | mouse or WASD+E, limited ammo, city bonuses |
| 🐤 **Flappy** | Flappy Bird | one button (E / click), gaps tighten as you score |
| 🌙 **Lander** | Lunar Lander | land slow + upright on x1.5 / x2 pads, watch fuel |
| 🐍 **Snake** | Snake | speed-ups and timed 50-point bonus apples |
| 🐸 **Hopper** | Frogger | logs carry, turtles dive, five lily pads to fill |
| 🏓 **Pong** | Pong | first to seven against the machine |

Hi-scores are saved in your browser (localStorage). All sound is synthesized live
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
