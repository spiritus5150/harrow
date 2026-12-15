# HARROW

**Play:** https://spiritus5150.github.io/harrow/ (on iPhone: open in Safari → Share → Add to Home Screen)

Third-person extraction survival game against alien tripod machines, built with three.js for mobile Safari (iPhone landscape) and desktop.

- `cd game && npm install && npm run build` — bundle to `public/game.js`
- `node pack.mjs` — produce the deployable `dist/` folder (assets packed)
- `npm run dev` / any static server on `public/` for local play
- `tools/blender/` and `tools/audio/` — scripts that generate every model and sound
- `CREDITS.md` — third-party asset licences

The `gh-pages` branch holds the built site (`game/dist` after `npm run build && node pack.mjs`).

## Co-op (up to four players)

Up to four people with the game open at the same time can raid together. One starts any raid (not the
tutorial); the others see a `JOIN THE RAID` button on the title screen and in the Burrow, and drop in beside them.

- `game/src/core/net.js` — transport. In the published artifact it uses the platform's live `room`
  (declared as `{room: {topics: {co: "interact"}}}`); on `localhost` it falls back to `BroadcastChannel`,
  so two tabs (`?p=a`, `?p=b` give each tab its own save slot) can play against each other.
- `game/src/game/coop.js` — the session. The player who started the raid simulates Tripods, drones, rival
  crews and the clock; the partner renders them from ~6 snapshots a second and reports its own hits. Each
  player owns their own body, pack and health. Loot containers, objective steps, EMPs/flares and noise are
  shared. A player at 0 HP goes down for 45 s and can be pulled up; if the host leaves, the remaining player
  with the lowest id takes over and the others follow it.
- `game/test/coop.js` (two tabs) and `game/test/crew.js` (three tabs) — end-to-end tests (`node coop.js`, with
  `game/public` served on port 8099).

## Open world (16 players)

**OPEN WORLD** on the title screen (plain web host only) opens the lobby: set a callsign, create or join a squad
by code, pick a map and FIND A RAID. Accounts, squads, stashes and matchmaking live on the game server
(`game/server/`, a Cloudflare Worker with two Durable Objects) at `https://harrow-server.spiritus5150.workers.dev`;
the address is `SERVER_URL` in `game/src/core/wsnet.js`. On `localhost` the game talks to a local
`npx wrangler dev --port 8787` instead. Deploy the server with `cd game/server && npx wrangler deploy`.

## Installable web app

`game/public/manifest.json`, `sw.js` and the `icon-*.png` files make the game installable from a normal web
host (Safari → Share → Add to Home Screen). The service worker keeps the large assets on the device and
fetches code fresh when online, so the installed app also starts offline. It is not registered on
`localhost` (append `?sw=1` to test it) or inside an embedding frame. Co-op needs the artifact's live room
and is switched off on a plain web host.

## Room-code co-op (plain web host)

Outside the Claude artifact the co-op chip opens a room panel: one player hosts and gets a four-letter
code, up to three others type it in. Everyone connects to the room's host over WebRTC data channels
(`peerjs`), and the host passes messages between the others; the public PeerJS broker is used only to
introduce them. `game/test/p2p.js` covers it
(`npx peerjs --port 9000 --path / --host 127.0.0.1` for a local broker, or `BROKER=public`).
