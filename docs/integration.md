# Connecting it to an app

The game runs in a web view and talks to the app with JSON text. It sends to the first of these that exists: `window.AtoshiApp.postMessage` (Android), `window.ReactNativeWebView.postMessage`, or `webkit.messageHandlers.AtoshiApp` (iOS). The app answers with `window.AtoshiGame.receive({...})`.

| The game sends | When |
|---|---|
| `hello`, `game_ready` | It has loaded |
| `race_started`, `race_finished`, `tour_finished` | A race begins or ends, with its results |
| `reward_due` | A reward should be checked |
| `ad_result` | It asks for a rewarded ad |
| `pay_result` | It asks for a purchase |
| `season`, `haptic`, `need_motion`, `share_image` | Season place, vibration, motion sensor, share picture |

| The app answers | What it does |
|---|---|
| `{type:'hello', lang, user:{name}}` | Connects the game. Can also carry addresses for the leaderboard and rooms, and the season's settings |
| `{type:'reward_result', id, paid, amount}` | Shows the answer of the server |
| `{type:'ad_result', done:true}` | The rewarded ad was watched |
| `{type:'pay_result', done:true}` | The purchase went through |
| `{type:'balance', force, verifying}` | Shows real balances |
| `{type:'pause'}` | The app goes to the background |

**The game never pays anything.** Whatever runs on a phone can be changed there, so it only asks. The server decides, from its own table, once for each reward id. The amounts and limits of the live economy are not part of this repository; the numbers in the code are samples.

`game/app-test.html` plays the part of the app, to try every message.
