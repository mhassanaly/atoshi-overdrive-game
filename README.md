<p align="center">
  <a href="https://atoshi-overdrive.vercel.app/game"><img src="docs/page/hero.jpg" width="100%" alt="The ATOSHI Overdrive cover: an orange racing car on a wet street at night, under the name of the game"></a>
</p>

<h1 align="center">ATOSHI Overdrive</h1>

<p align="center">
  <b>3D street racing and car combat, on a phone, in the browser.</b><br>
  Four worlds, forty missions, twelve cars, and one race through a storm at the harbour. Race, drift, and knock rivals off the road.<br>
  Made to play inside the ATOSHI app.
</p>

<p align="center">
  <a href="https://atoshi-overdrive.vercel.app/game"><img src="docs/page/play.png" height="62" alt="Play now"></a>
  &nbsp;
  <a href="docs/overdrive-film.mp4"><img src="docs/page/watch.png" height="62" alt="Watch the film"></a>
</p>

<p align="center">
  <a href="docs/overdrive-film.mp4"><img src="docs/page/film.webp" width="100%" alt="Moving pictures from the game: racing, drifting, and driving through the four worlds"></a>
  <br><sub>Filmed in the game itself. <a href="docs/overdrive-film.mp4">The whole film, with sound</a>.</sub>
</p>

**On this page:** [The start](#ready-on-the-road) · [Harbour](#harbour-217-am) · [The game](#the-game) · [Worlds](#four-worlds) · [Controls](#controls) · [Graphics](#how-the-picture-is-made) · [Run it](#run-it) · [Folders](#folders) · [Status](#where-it-stands) · [Documents](#documents)

## Ready on the road

<img src="docs/page/launch.jpg" width="100%" alt="Four phones with the race start screen: the player's own car on the road of the next race, in the city, at the coast, in the canyon and in space">

Your own car waits on the road of the next race. Engine, tyres and nitro switch on, the headlights come alive, and it drives off.

## Harbour, 2:17 AM

<a href="https://atoshi-overdrive.vercel.app/game"><img src="docs/page/harbour.jpg" width="100%" alt="The harbour race: an orange car in heavy rain under a red container crane, the amber railway tunnel, and the wet shop street"></a>

One race built like a film: a wet shop street, a rival through deep water, an amber railway tunnel, and then the harbour opens with its red crane. Rain, puddles, spray and mist change along the way.

## The game

<table>
  <tr>
    <td valign="top" width="50%"><b>40 missions</b><br>Street races, beat the clock, pursuit, takedown hunt, speed trap, knockout, drift, drag and a boss in every world. Three stars each.</td>
    <td valign="top" width="50%"><b>Drift Zone and Drag Strip</b><br>12 events each. Drift alone or behind a rival. Launch on green and shift in the green zone.</td>
  </tr>
  <tr>
    <td valign="top"><b>World Tour</b><br>One endless drive through all four worlds. It gets harder each time.</td>
    <td valign="top"><b>Team race, 6 against 6</b><br>With AI drivers, or with friends in a private room with a code.</td>
  </tr>
  <tr>
    <td valign="top"><b>12 cars and a garage</b><br>Upgrades, tuning, paint, wraps, wheels, neon and parts. Won with stars, coins or skill.</td>
    <td valign="top"><b>12 drivers</b><br>Pick one, or use a helmet or your own photo. Your name, number and plate are on the car.</td>
  </tr>
  <tr>
    <td valign="top"><b>Four views</b><br>Behind the car, far, bonnet, and the driver's seat with a working dashboard.</td>
    <td valign="top"><b>Seasons and a leaderboard</b><br>Daily goals, race days, a weekly cup, leagues, and a new top 10 every week.</td>
  </tr>
</table>

<img src="docs/page/phones.jpg" width="100%" alt="Four phones: home screen, garage, missions and team race">

## Four worlds

<img src="docs/page/worlds.jpg" width="100%" alt="Neon City, Sunset Coast, Red Canyon and Orbit Ring">

Neon City, Sunset Coast, Red Canyon and Orbit Ring. Each changes with the time of day and the weather: golden hour, midnight rain, thunderstorm, sandstorm, nebula.

## Controls

| | Phone | Keyboard |
|---|---|---|
| Steer | Tilt, buttons, or slide | Left and right arrows, or A and D |
| Accelerate and brake | The car speeds up by itself, or choose your own pedals in Settings | Up and down arrows, or W and S |
| Drift | Drift button | Space |
| Nitro | Nitro button | Shift, or N |
| Pulse, knocks rivals out | Pulse button | E or F |
| Next view | View button | C |

A new player only has to steer. The car never steers by itself. It works upright and sideways, even when screen rotation is locked.

## How the picture is made

| | |
|---|---|
| **Procedural instancing** | Fences, flags, plants, stones, birds and space rocks are placed by rules and drawn hundreds at a time |
| **PBR surfaces** | Road, paving, rock, car paint and glass react to light as the real materials do |
| **Planar reflections** | The world is drawn a second time from below, for wet roads that really mirror it |
| **Glow** | Neon and lamps bleed into the air, tinted by the world, with long lens streaks |
| **Light in the air** | Sun rays, headlight beams, street lamps and searchlights |
| **Living weather** | Rain, drops on the lens, puddles, wheel spray and mist that change during a race |
| **Living city** | Lit shops, steam, swinging lamps, traffic lights and moving advertising |
| **Colour grading** | A colour table for each world and time of day |
| **Picture settings** | Low, Medium, High, Ultra, and Auto, which adapts to the phone |

Three.js and plain JavaScript. No build step and no framework. Models and pictures of rooms come from Blender. More in [`docs/architecture.md`](docs/architecture.md).

## Run it

```
cd game
python3 -m http.server 8000
```

Open http://localhost:8000. The steps for the leaderboard and the rooms are in [`docs/hosting.md`](docs/hosting.md).

## Folders

| Folder | What is in it |
|---|---|
| `game/` | The game, ready for any web host |
| `game/app-test.html` | Plays the part of the ATOSHI app, with test numbers |
| `server/` | Leaderboard server, with its tests |
| `server/rooms/` | Room server of the team race, with its tests |
| `docs/` | Documents, the film and the pictures of this page |

## Where it stands

| Part | State |
|---|---|
| Missions, World Tour, Harbour race, Drift Zone, Drag Strip, garage | Live |
| Team race with private rooms | Live, on a test server |
| Leaderboard | Live, on a test server |
| Season and rewards | Test: the game asks, nothing is paid |
| Shop and ads | Test: nothing is charged, prices are examples |
| Inside the ATOSHI app | To come, after approval |
| Tests on many different phones | To come |

Game coins have no cash value and are not ATOS. The game never credits ATOS or Force by itself. 

**The economy is private.** Reward amounts, limits and shop prices are kept on the ATOSHI server and are not part of this repository. The numbers in the code are samples, there only so that the screens can be tried.

## Documents

[Architecture](docs/architecture.md) · [Hosting](docs/hosting.md) · [Connecting it to an app](docs/integration.md) · [Privacy](docs/privacy.md) · [Changelog](CHANGELOG.md) · [Security](SECURITY.md) · [Parts from outside](ASSETS.md) · [Rights](LICENSE.md)

<sub>Copyright 2026 ATOSHI and the makers of ATOSHI Overdrive. The code can be read here; using it needs permission. See <a href="LICENSE.md">Rights</a>.</sub>
