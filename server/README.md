# Leaderboard server

`board.js` holds all the rules. `server.mjs` runs it on your own machine or container (Node 20 or newer, no packages):

```
node test.mjs      15 checks
node server.mjs    port 8150, scores in ./data   (PORT and DATA can be set)
```

Point the game to it: set `window.ATOSHI_BOARD = 'https://your-server/api/board'` before `js/board.js` in `index.html`, or send `board:'https://...'` in the app's `hello` message.

## Calls
| Call | What it does |
|---|---|
| `GET /api/board` | The four boards (first ten), hall of fame, number of players. Use this to show the top 10 on the ATOSHI community page |
| `GET /api/board?me=<public id>` | The same, plus the place of one player |
| `POST {do:'start', key}` | A signed ticket when a race begins |
| `POST {do:'score', key, t, sig, mode, won, stars, time, dist, track, ...}` | The result. The server checks it and works out the points itself |
| `POST {do:'leave', key}` | Deletes the player |

Boards: `pts` points this week, `dr` best drift, `dg` fastest 1/4 mile, `to` longest World Tour. A new week starts on Monday 00:00 UTC, and the first three go to the hall of fame.

## What the server checks
Ticket is real, belongs to this player and is used once. The race did not end faster than the clock. Distance after every 5 seconds is possible. Top 60 races a day count for points.

This stops simple cheating, not a determined attacker, because the race itself runs on the phone. **Do not pay ATOS or Force from this board without more checks.**

## Before 15 million users
1. **Real accounts.** Today a player is a random `key` kept on the phone. Send `boardAuth` (a short-lived login token) in `hello`. The game passes it on as `auth` in every call. Check it on your server and use the ATOSHI member id instead of `key`.
2. **A real database.** Scores are in one file, which is fine for a test with up to 3,000 players. For everybody, replace `load()` and `write()` with a database, for example a sorted set in Redis or an indexed SQL table.
3. **Names.** Names are cleaned (letters, numbers, 14 characters), but bad words are not filtered. Use your own filter.
4. Limit the number of calls per member and per address.
