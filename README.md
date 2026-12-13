# 🏮 EMBERWATCH — The Last Lantern Line

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/nyaa-desu/makefun-tactics-game-20261213/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/nyaa-desu/makefun-tactics-game-20261213/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Dusk at **Lantern Ford**. The Hollow Company has come to put the bridge-lanterns out,
and five of the Lantern Watch are all that stand between the river and the dark.
A complete, original, turn-based tactics game in the browser: command five named heroes
on a 12×9 grid, hold the Lantern Bridge, and defeat all **8 foes** — led by **Vane the
Wraithlord**. If Captain Kael falls, the lanterns go out and you lose on the spot.
One map, one battle, a real ending: victory and defeat screens tally turns, losses and MVP.

## The Lantern Watch (5 heroes, 5 classes)

| Hero | Class | Role |
|---|---|---|
| **Kael** | Captain | Sword, range 1, the anchor. His fall ends the game. |
| **Mira** | Archer | Longbow, range 2–3; hills stretch her to 4. |
| **Soren** | Ash Mage | Fireball range 1–2 that **splashes** neighbouring foes. |
| **Wren** | Lantern Cleric | Heals 13 HP (press **H**) or strikes with light, range 1–2. |
| **Talia** | River Lancer | Spear reach 1–2 and the squad's best legs: move 6. |

Against them: **8 named foes** — Vane the Wraithlord (boss, flies over the river),
3 bandit raiders, 2 black-fletched snipers, and 2 ford wraiths that drift across the water.

## The map: Lantern Ford (12×9, 7 terrain types)

Embergrass, **Pinewood** (+2 DEF, +15 avoid, slow), **Watch Hills** (+1 DEF, +1 ranged
reach), the impassable **Lantern River**, **Broken Walls**, the **Lantern Bridge** (the
only dry crossing), and a **Wayshrine** that heals 6 HP at the start of your turn.
Movement is true Dijkstra over terrain costs; allies can be passed through, enemies block.

## How to play

- **Your phase:** each hero moves once and acts once (strike, heal, or Wait), in any order.
  Click a hero → **blue tiles** are reachable → click to walk the path → **red tiles** are
  strike range → hover a foe for the full **damage forecast** (hit %, damage, crit %,
  counterattack) → click to strike. Foes counter if you're inside their range.
- **Enemy phase:** the Hollow Company advances on the nearest hero, prefers tiles it can
  strike from with cover, and focuses the softest target — Kael included.
- Every hit, miss, crit, splash, heal and counter is explained in the **combat log**
  with the actual percentages and rolls. Floating damage numbers, particles, screen
  shake on crits, phase banners, an activation-order strip, and a unit card with
  portrait, HP bar, stats, terrain and status keep the whole battle readable at a glance.
- **Undo** a move before acting, **Wait** to hold position, and watch the objective
  counter tick down from 8 foes to none.

### Controls (mouse + keyboard)

Click to select/move/strike · **Tab** cycle hero · **Arrow keys** move cursor ·
**Enter** confirm · **Space** end turn · **W** wait · **H** heal · **U** undo ·
**D** danger zone (every tile foes can strike next phase, purple-hatched) ·
**Esc** cancel · **M** mute · **?** help overlay · **R** play again after the ending.
Tiny WebAudio synth for steps, swings, hits, crits, heals and the victory arpeggio —
no audio files, no image assets, no network requests. Everything is drawn on canvas.

## Content counts

5 heroes · 5 classes · 8 foes (1 boss) · 12×9 grid · 7 terrain types · 13 named units
with titles and blurbs · title/cover, battle, attack-forecast and victory screens ·
deterministic `?seed=` replays · staged `?shot=cover|battle|attack|victory` scenes.

## Run it

Static files only — open `game/index.html`, or:

```sh
node serve.ts          # http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # package dossier + game + screenshots
```

Source is split by concern under `game/src/`: `data.js` (map, terrain, rosters),
`state.js` (rules: movement, combat maths, enemy AI), `render.js` (canvas art direction),
`input.js` (mouse/keyboard translation), `audio.js` (synth), `main.js` (turn controller).
