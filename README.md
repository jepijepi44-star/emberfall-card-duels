# Emberfall Duels

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/jepijepi44-star/emberfall-card-duels/rank.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/jepijepi44-star/emberfall-card-duels/reward.svg)](https://make.fun/c/best-card-game-20261218-0000)

Entry for the make.fun bounty **"Make the best card game"**:
<https://make.fun/c/best-card-game-20261218-0000>

Two lantern-keepers duel across a night-market table. You face **Mara Vane**,
keeper of the West Stall, in a complete original card game: 24 original cards
across four suits — **Ember** (red triangle), **Tide** (blue droplet),
**Leaf** (green crescent), **Stone** (amber diamond) — each suit told apart by
shape *and* colour, never text alone.

## How to play

- Both keepers start at **30 life**. Reduce Mara to 0 before she does the same to you.
- Energy grows by 1 each round (cap 8) and refills; spend it on cards from your hand.
  You draw 1 card per turn; boards hold up to 5 minions per side.
- **Click a card** in your hand to play it. **Click a glowing minion**, then a
  glowing target, to attack. Defenders strike back.
- Keywords combo in several ways:
  - 🛡 **GUARD** — must be attacked first; protects your keeper.
  - ⚡ **SWIFT** — attacks the turn it is played.
  - 🔥 **KINDLED** — +2 attack if a suit-mate is already on your board, so
    sequencing same-suit plays matters.
  - ✚ **MEND N** — heal your keeper when played.
  - ✦ **SPARK N** — burn the enemy keeper when played.
  - ➤ **PIERCE** — excess damage past a minion overflows onto the enemy keeper,
    the natural answer to a big Guard.
- Mara's **intent is always telegraphed** in the banner at the top — she will
  strike your Guard, save for a giant, or go lethal — so every turn you can
  counter her plan instead of guessing.
- Keyboard: **1–7** play a hand card, **Tab/←/→** select an attacker,
  **F** strike Mara directly, **Enter** end turn / start / rematch,
  **Esc** deselect, **M** mute, **R** new duel.
- If a deck runs out, fatigue bites harder each turn; from round 16 the market
  lamps gutter and both keepers lose life, so duels always resolve.
- All art is drawn in code and all sound is synthesized with WebAudio — no
  assets, no network, works offline from any static server.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
# or hand in the entry bundle:
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — canvas shell (1280×720, letterboxed).
- `game/src/cards-data.js` — the 24-card catalogue, suits, deck building.
- `game/src/world.js` — pure rules + Mara's AI + intent telegraph (no DOM;
  headless AI-vs-AI simulation imports this exact logic).
- `game/src/render.js` — night-market table, cards, keepers, title/end screens.
- `game/src/audio.js` — synthesized WebAudio foley and lantern pad.
- `game/src/shots.js` — staged `?shot=` scenes used for the screenshots.
- `game/src/main.js` — input, animation/fx, turn sequencing.
- `screenshots/` — cover (mid-duel), title, victory, defeat.
- `main.ts`, `serve.ts`, `vendor/makefun-game.ts` — make.fun kit starter.
