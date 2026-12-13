# Lantern of the Sunken Atrium

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/0xsolsepatu/makefun-best-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/0xsolsepatu/makefun-best-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Entry for the make.fun competition **Make the best maze game**:
https://make.fun/c/best-maze-game-20261212-1200

![Lantern of the Sunken Atrium — cover](screenshots/1-cover.jpg)

![Exploring the flooded halls by lantern light](screenshots/3-deep.jpg)

Three flooded halls sleep below the city. Carry your lantern through each
maze, gather every sun shard to unbar the EXIT gate, and slip past the
sentries — a touch costs +5 seconds. Your map fills in as you walk; flares
reveal the dark and stun sentries; chalk marks your route; dash when a
corridor turns against you. Every run is timed and every step counted.

## Play

Open `game/index.html` in a desktop browser, or serve it:

```sh
node serve.ts   # http://localhost:8080
```

- **WASD / arrow keys** — walk (or click a corridor floor to path there)
- **Shift** — dash (stamina bar) · **F** — flare · **C** — chalk trail
- **P** — pause · **R** — restart hall · **M** — mute

Depth I Verdigris Atrium (3 shards) → Depth II Ember Vault (4 shards,
2 sentries) → Depth III Violet Observatory (5 shards, 3 sentries).
Final grade: S under 4:00, A under 6:00, B under 9:00.

Static files only, no network requests, no build step. All art is drawn in
code and all sound is synthesised with WebAudio.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.
