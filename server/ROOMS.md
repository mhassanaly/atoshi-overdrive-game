# Room server for the 6 against 6 team race

```
cd rooms
npm install
node test.js                    checks the rules over real connections
ROOMS_PORT=8160 node room.js    starts it (put https/wss in front)
```
Tell the game the address: `rooms:'wss://your-server/...'` in the app's `hello` message, or `window.ATOSHI_ROOMS` before `js/team.js`.

- `rooms.cjs` holds all rules, `room.js` is the door (WebSocket). Rooms live in the memory of one process.
- With more than one process, send everybody with the same room code to the same process.
- The test version runs on Vercel. There, two players could land on different copies of the server; the game then tries again a few times. For the real app use a server that stays on.
- Players send their own position ten times a second. The server checks the form and limits of the numbers, not whether the driving is honest. **Do not pay ATOS or Force for private rooms without more checks.**
- Team and driver names are cleaned but not filtered for bad words. There is no free chat, only six fixed phrases.
- Before the real start: check the ATOSHI login when a player connects, and limit connections per member.
