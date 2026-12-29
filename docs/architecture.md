# How the code hangs together

The game is a folder of files: `game/`. No build step, no framework, no package to install. The browser loads `index.html`, the scripts in `game/js` one after another, and draws with Three.js (r170, in `game/js/three.js`).

## One frame
1. `Game.step(dt)` moves the race: driving, rivals, traffic, combat, pick-ups, goals (`js/game.js`)
2. `World.update()` shows and hides pieces of the world by distance, and moves trains, birds and lights (`js/worlds.js`, `js/scenery.js`, `js/detail.js`)
3. `Mirror.render()` draws the world from below the road when the road is wet (`js/gfx.js`)
4. `Game.render()` draws the picture, then glow, light shafts, lens streaks and the colour table (`js/light.js`, `FINAL` in `js/game.js`)

The road is a line described by two numbers: `s`, the metres driven, and `x`, the metres right of the middle (`js/track.js`). Every car, coin and tree stands at an `s` and an `x`. That keeps driving, rivals and collisions small and fast.

## The files
| File | What it does |
|---|---|
| `core.js` | Missions, goals, cars, prices, saving, small helpers |
| `app.js` | Connection to the ATOSHI app, languages, season, daily goals |
| `modes.js`, `club.js` | Mission types, Drift Zone, Drag Strip, the drivers |
| `track.js` | The road |
| `worlds.js`, `scenery.js`, `detail.js` | Four worlds, landmarks, and the small things scattered beside the road |
| `gfx.js`, `light.js` | Materials for cars, road and buildings, reflections, colour tables, glow, light in the air |
| `cars.js`, `cockpit.js`, `crash.js` | Cars, driver's seat, dents and broken parts |
| `game.js` | The race: driving, rivals, combat, cameras, the garage scene |
| `weather.js` | Rain, drops on the lens, puddles, wheel spray, mist |
| `life.js` | Shops, steam, lamps, traffic lights, moving advertising |
| `harbour.js` | The race Harbour 2:17 AM: its places, rival and events |
| `launch.js` | The race start: the player's car on the road of the race |
| `win.js` | The winner scene |
| `ui.js`, `shop.js`, `board.js`, `lobby.js` | Screens, test shop, leaderboard, the driver on the home screen |
| `team.js` | Team race, 6 against 6, with private rooms |
| `audio.js` | Music, engine, effects |
| `ads.js` | Billboards, sponsor screen, ad studio |

## How it stays fast on a phone
- Things that repeat are drawn as instances: one call for all copies in 240 metres of road
- Far cars, trees and small things use simple shapes or are not drawn
- The picture gets less sharp, step by step, when a phone cannot keep up, and daytime reflections switch off
- Settings has Low, Medium, High, Ultra, and Auto, which changes by itself

## Pictures and models
Cars, garage, landmarks, the showroom and coins were modelled and rendered in Blender by scripts. Models are JSON files in `game/models`, surfaces are in `game/tex`.
