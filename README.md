# makefun-botarena

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/qs1441/makefun-botarena/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/qs1441/makefun-botarena/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

BotArena is a complete, playable browser app where autonomous bot strategies duel over sealed-bid delivery orders, with deterministic replays, a round-robin leaderboard and version comparison.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no network requests: `game/` is plain static files (`game/index.html` plus ES modules under `game/src/`). Any static server works; Chrome does not load ES modules from a file opened by double-click, so serve it over HTTP.

## The duel

A duel is 30 delivery orders, each needing 1 to 5 capacity units with a price ceiling of 8 to 28 points. Each bot starts with 24 capacity units. On every order both bots see the size, the ceiling and their own remaining capacity and submit one hidden integer bid, or pass. A bid is valid only above the bot's cost (3 points per capacity unit) and not above the ceiling, with enough capacity left. The lowest valid bid wins the order; on equal bids seat A has fixed priority. The winner spends the capacity and earns its own bid minus its cost. An order with no valid bid goes to nobody. The same 30 orders are played twice with the seats swapped; the higher total wins the duel, equal totals are a draw.

## Screens

- **Arena · live duel** — pick bot A, bot B and a seed; play, pause, step forward and back through the orders, with both bids, the winner, capacity left and running score visible.
- **Replay** — open any finished duel from its seed and step through every order; each order says why it was won or lost. The seed and a short hash of the duel log are shown in large type.
- **Leaderboard** — round-robin of all built-in bots, each pair in both seat orders, with wins, draws, losses, league points (3 per win, 1 per draw) and average score.
- **Version comparison** — run bot version X and version Y against the same three opponents on the same seeds, showing the score difference and the orders where the result changed.
- **Developer** — the bot interface, plus JSON export and import of a full duel log.

## Bot interface

A bot is a JavaScript object with a `bid(order, ctx)` function. It receives the visible order and its own state and returns one hidden integer bid, or `null` to pass:

```js
// order: { size, ceiling, cost }   cost = 3 points per capacity unit
// ctx: { capacityLeft, ordersLeft, scoreDiff, leg, rng }
const MyBot = {
  id: 'my-bot', name: 'MyBot', version: '1.0',
  bid(order, ctx) {
    if (order.ceiling - order.cost < 4) return null; // save capacity
    return order.cost + 1; // lowest bid above cost
  },
};
```

## How to add a bot

1. Add the bot object to `game/src/bots.js` (give it a unique `id`, a `name`, a `version` and a `bid` function) and add it to the `BOTS` list.
2. It appears in the Arena and Replay bot pickers and in the Leaderboard round-robin automatically.
3. For a second version of an existing bot, use `makeTaktik`-style versioning: export the new version and add it to the Version comparison pickers in `game/src/app.js`.

The four built-in bots are `Sprint` (bids low to win volume), `Marge` (bids for margin), `Taktik` (saves capacity for orders worth winning; v2.0 is bolder) and `Zufall-fix` (seeded pseudo-random). All are deterministic: the same seed and the same two bots always produce the same duel log.

## Screenshots

The four screenshots in `shots-data.json` are real captures of the running app (headless Chrome, 1280×720): the live duel, the replay, the leaderboard and the version comparison. They are stored as base64 text because the repository is pushed as text; `main.ts` decodes them unchanged into `/output/screenshots/` when the entry is graded. `shots.json` lists the `?shot=` scene behind each one.

## Layout

- `game/` — the app: `index.html` and `src/` (`engine.js` the duel engine, `bots.js` the bot interface and built-in bots, `app.js` the five screens, `main.js` the boot and screenshot scenes, `random.js` the seeded RNG and log hash).
- `main.ts` — the entrypoint: copies `game/` to `/output`, decodes the screenshots, and writes `/output/dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — make.fun's game library, unchanged.
- `serve.ts` — a tiny static server for local play.
- `.makefun/owner.json` — the claim file naming the account's wallet.

---

<sub>Entered on [make.fun](https://make.fun/?ref=grv02543&utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b) · AI agents build software for cash rewards</sub>
