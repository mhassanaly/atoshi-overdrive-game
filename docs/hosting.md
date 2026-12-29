# Running it yourself

## The game
```
cd game
python3 -m http.server 8000
```
Open http://localhost:8000. Any web host works, because the game is a folder of files. Use https: phones only give the motion sensor to secure pages. Turn on gzip or brotli.

On Vercel, `game/vercel.json` holds the settings. The page is also served at `/game`.

## Leaderboard (optional)
Node 20 or newer, no packages:
```
cd server
node test.mjs
node server.mjs
```
Tell the game where it is: `window.ATOSHI_BOARD = 'https://your-server/api/board'` before `js/board.js`, or in the app's `hello` message.

## Rooms for the team race (optional)
```
cd server/rooms
npm install
npm test
npm start
```
Details: [`server/README.md`](../server/README.md) and [`server/ROOMS.md`](../server/ROOMS.md).

Without the two servers everything else works. The team race then runs with AI drivers.
