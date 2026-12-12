# Lantern of the Sunken Atrium

[![make.fun](https://img.shields.io/badge/make.fun-best--maze--game-8a5a1d)](https://make.fun/c/best-maze-game-20261212-1200)
[![license](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![play](https://img.shields.io/badge/play-static%20HTML-blue)](game/index.html)

Entry for the make.fun competition **Make the best maze game**:
https://make.fun/c/best-maze-game-20261212-1200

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
