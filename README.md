# HARROW

**Play:** https://spiritus5150.github.io/harrow/ (on iPhone: open in Safari → Share → Add to Home Screen)

Third-person extraction survival game against alien tripod machines, built with three.js for mobile Safari (iPhone landscape) and desktop.

- `cd game && npm install && npm run build` — bundle to `public/game.js`
- `node pack.mjs` — produce the deployable `dist/` folder (assets packed)
- `npm run dev` / any static server on `public/` for local play
- `tools/blender/` and `tools/audio/` — scripts that generate every model and sound
- `CREDITS.md` — third-party asset licences

The `gh-pages` branch holds the built site (`game/dist` after `npm run build && node pack.mjs`).

## Two-player co-op

Two people with the published page open at the same time can raid together. One starts any raid (not the
tutorial); the other sees a `JOIN YOUR PARTNER` button on the title screen and in the Burrow, and drops in beside them.

- `game/src/core/net.js` — transport. In the published artifact it uses the platform's live `room`
  (declared as `{room: {topics: {co: "interact"}}}`); on `localhost` it falls back to `BroadcastChannel`,
  so two tabs (`?p=a`, `?p=b` give each tab its own save slot) can play against each other.
- `game/src/game/coop.js` — the session. The player who started the raid simulates Tripods, drones, rival
  crews and the clock; the partner renders them from ~6 snapshots a second and reports its own hits. Each
  player owns their own body, pack and health. Loot containers, objective steps, EMPs/flares and noise are
  shared. A player at 0 HP goes down for 45 s and can be pulled up; if the host leaves, the partner takes over.
- `game/test/coop.js` — two-tab end-to-end test (`node coop.js`, with `game/public` served on port 8099).

## Installable web app

`game/public/manifest.json`, `sw.js` and the `icon-*.png` files make the game installable from a normal web
host (Safari → Share → Add to Home Screen). The service worker keeps the large assets on the device and
fetches code fresh when online, so the installed app also starts offline. It is not registered on
`localhost` (append `?sw=1` to test it) or inside an embedding frame. Co-op needs the artifact's live room
and is switched off on a plain web host.

## Room-code co-op (plain web host)

Outside the Claude artifact the co-op chip opens a room panel: one player hosts and gets a four-letter
code, the other types it in. The two browsers then talk directly over a WebRTC data channel
(`peerjs`); the public PeerJS broker is used only to introduce them. `game/test/p2p.js` covers it
(`npx peerjs --port 9000 --path / --host 127.0.0.1` for a local broker, or `BROKER=public`).
