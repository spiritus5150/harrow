# HARROW

**Play:** https://spiritus5150.github.io/harrow/ (on iPhone: open in Safari → Share → Add to Home Screen)

Third-person extraction survival game against alien tripod machines, built with three.js for mobile Safari (iPhone landscape) and desktop.

Tripods walk on two legs in front and one behind. The ground under a walking machine, and for about eleven metres
around its centre, is irradiated: 3 health a second at the edge, 12 dead centre. A stunned machine gives off none,
and nothing reaches you inside your own walls (`test/rad.js`).

Buildings are safe from machines until one has chased somebody into them. A hunting Tripod that watched its quarry go
indoors waits a few seconds, warns ("IT IS BRINGING THE BUILDING DOWN"), then a Pyre burns the building down from
where it stands and a Gleaner walks over and treads on it. Whoever is still inside loses 35 health and is left in the
open; come out before it strikes and the building is spared. Only machines can do this, and never to a squad's HQ, an
extraction point or a building a mission needs (`test/raze.js`).

The title music starts as soon as the title screen appears. Where the browser refuses sound before a touch (iPhone),
the loading screen ends on "Touch to begin" and the first touch anywhere starts it (`test/music.js`).

## The campaign: The Smallest Things

A prologue and a chain of story nights with three endings, told in on-screen text. You are one of the people left under
a dead town, going up for tins, water and medicine while the machines clear the streets. What you decide, and who you
bring home, is carried from night to night. The missions are in `game/src/game/campaign/missions/`, one file each;
`game/src/game/director/` runs their scripts, cutscenes and crowds. `test/campflow.js` plays the chain from start to
finish. A save from the old campaign keeps its stores and upgrades and starts the new story from the first night.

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

## Raid (16 players) and HQ Defense (up to four)

The two open modes, formerly Open World and Free Roam, are played on one map, **the Harrow Reach**: 840 m across,
with Ashgrove town in the middle (rebar), Hollow Pines forest to the west (cut timber) and snowbound Kestrel Ridge
to the east (quarry steel, the richest loot). A Raid lasts 45 minutes.

**Raid bosses** are Tripod variants, announced to everyone and marked on every compass: the Colossus (a giant Pyre),
the Reaper (a larger, faster Gleaner) and the Stormwalker (a Pyre whose radiation reaches about thirty metres). Each
leaves a marked wreck with its own alien part. Parts are built into the HQ at the workbench (Heat Lance: more damage
to machines; Lattice Shroud: less radiation; Grav Harness: more pack slots) or given at the defence flag, where one
is worth more than a whole level. Two bosses walk in per Raid; in HQ Defense one comes about every twenty minutes.
Test: `game/test/boss.js`.

**RAID** on the title screen (plain web host only) opens the lobby: set a callsign, create or join a squad
by code and FIND A RAID. Accounts, squads, stashes and matchmaking live on the game server
(`game/server/`, a Cloudflare Worker with two Durable Objects) at `https://harrow-server.spiritus5150.workers.dev`;
the address is `SERVER_URL` in `game/src/core/wsnet.js`. On `localhost` the game talks to a local
`npx wrangler dev --port 8787` instead. Deploy the server with `cd game/server && npx wrangler deploy`.

**Home defence in a Raid.** The flag in a squad's HQ works as it does in HQ Defense (same five defences,
levels, district materials, scouting, Wednesday and Friday sabotage, drills, and the Sunday siege), with these differences:

- The ledger is the squad's and lives on the game server (`home` op in `game/server/worker.js`; the rules are the
  shared `src/game/home.js`). Materials can be given from the pack or out of the squad stash, and the lobby shows
  the defence levels and the countdown.
- The siege is fought inside a shared raid: the machines walk on that squad's compound while the other crews are on
  the map. The device that runs the raid's AI (it may belong to another crew) runs the siege; several compounds can
  be under siege at once. The alarm cannot be rung in the last three and a half minutes before the sweep.
- Held: 300 season points plus 60 per week of the streak (to five), and supplies in the squad stash. Fallen:
  defences keep two fifths and the squad stash loses a tenth. A Sunday nobody fights is settled by the server at
  midnight Pacific from the defence score. The ledger is not wiped when the season turns.
- Tests: `test/server.js` (run the local server with `npx wrangler dev --port 8787 --var TEST:1` so the test can
  move the calendar) and `test/openhome.js` (two squadmates and a rival crew in one raid).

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
