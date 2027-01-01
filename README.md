# Button & Broom — a curling duel

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Bruce7K7K/button-and-broom/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Bruce7K7K/button-and-broom/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Aim it. Curl it. Sweep it home.** Button & Broom is a complete curling game in the browser: real sheet geometry, late-bending curl physics, a rival skip that reads the house and calls draws, guards and take-outs — and a broom you actually have to work. Sweeping carries your stone farther *and* straighter, exactly like the real thing. No downloads, no assets, no network: open it and play, offline, on desktop or touch.

![Title menu — five modes over a Crazy Ice sheet](screenshots/1-cover.jpg)
![Shot Puzzle — curl around the guard, dotted preview, live ticker](screenshots/2-aim.jpg)
![Crazy Ice — bumpers, frost, speed strip, on-fire trail, commentary](screenshots/3-sweep.jpg)
![End banner — per-end score table and confetti](screenshots/4-end.jpg)

## Five ways to play

| Mode | What it is |
|---|---|
| **VS Rival AI** | A full match against the rival skip. Pick **Rookie / Club / Champion** — the skip's line-and-weight error, shot selection and sweeping strength all scale (measured mean miss on an open draw: 0.96 m / 0.41 m / 0.29 m). |
| **Crazy Ice** | The same duel on a trick sheet: springy **bumper posts** to bank shots off, a polished **speed strip** that lets stones glide, and **frost patches** that grab and kill them. Three layouts rotate end by end; the physics is real — bank around a guard, ride the strip, die in the frost. |
| **Shot Puzzles** | Eight preset endgames — clean take-out, around the guard, the double, the freeze, raise the guard, score two, thread the needle, last-stone drama. One or two stones, a clear goal, **0–3 stars** per puzzle, progress saved. Every puzzle was solver-checked: 3 stars is achievable on all eight. |
| **2 Players** | Local red-vs-blue on one keyboard/mouse. Same rules, hammer and all — settle it in person. |
| **Button Challenge** | 10 stones at the button. Scoring rings pay **100** (≤0.30 m) / **50** (four-foot) / **25** (eight-foot) / **10** (in the house). Guard stones appear from stone 4 and the layout tightens every throw. Best score is saved. |

Matches run **3, 5 or 8 ends**, 4 stones per team per end. Settings, puzzle stars, achievements and your challenge best persist in `localStorage`.

## Every end is different

- **Ice conditions** — each match end rolls fresh ice, announced in an ice report: **Classic**, **Slow** (heavy pebble, throw harder), **Fast** (glass — everything runs long) or **Big Curl** (the turn bites, aim wide). Friction and curl really change; the aim preview, weight meter and the rival skip all read the same ice.
- **Live commentary** — a broadcast ticker calls every stone: doubles, bank shots, hogged stones, guards, freezes, disasters. It knows who threw, what moved and who counts now.
- **On-fire streaks** — chain good shots and your stone leaves a flame trail with an ON FIRE badge on the scoreboard. One poor stone puts it out.
- **8 achievements** — Double Trouble, Button Kisser, Shutout, Big End, Bank Shot, On Fire, Puzzle Master, Century. Unlocks toast on screen and persist.

## Real curling rules, enforced

- **Five-stone Free Guard Zone** — for the first five stones of an end, an opponent guard between the hog line and the tee line, outside the house, cannot be removed from play. Clear one and the thrown stone comes off and the guard is restored — the shaded FGZ band on the sheet counts the protected stones down. The rival skip respects it too.
- **No-tick rule** — in the same window, a centre-line guard cannot even be ticked off the centre line. Same penalty: stone removed, guard restored.
- **Hammer tactics** — the skip plays the hammer like a skip: draw for two when lying one with the last stone, blank to keep the hammer, bury it for the steal without it, force them to one. The commentary calls steals, blanks, forces and deuces by name.
- **Extra end** — tied after the last end? One more end decides it, hammer to the team that earned it. No draws.
- **Skip's broom target** — the captain's brush is planted beside your projected resting spot while you aim, the way a real skip gives you a line.
- **Split times & weight calls** — every throw is timed hack-to-hog and hog-to-tee and rated the way skips call weight: **HOG / GUARD / DRAW / HACK / BOARD WEIGHT**, quoted in the commentary.
- **Keener ice** — the pebble wears as the match goes on: each end the ice runs a touch farther and curls a touch more, stacked on the end's ice condition and announced in the ice report.
- **Hammer throws last** — and winning an end means giving the hammer up. Blank an end to keep it.
- **Hog-line rule** — a stone that never crosses the far hog line and touches nothing is removed. ("HOGGED!")
- **Closest stone scores** — one point per stone closer than the opponent's best; only one team scores per end.
- **Draws, guards, freezes, take-outs** all matter because the physics supports them: hitting weight really does clear the house.
- Per-end score table on the scoreboard and the end banner, hammer indicator, stones-remaining pips, whole-sheet minimap.

## Controls

| Input | Action |
|---|---|
| Mouse move / drag | Aim the line (dotted preview shows the curl and resting spot) |
| `Q` / `E` (or tap top corners on touch) | Choose the turn — in-turn curls right, out-turn left |
| Hold + release (mouse or finger) | Set the weight on the meter and throw |
| Hold + wiggle while it slides | **Sweep** — farther and straighter; wiggle speed is brush power |
| `←` / `→` | Fine aim |
| `P` / `Esc` | Pause |
| `H` | How-to-play tutorial (also shown on first launch) |
| `R` | Restart / rematch |
| `M` | Back to menu |
| `1`–`5` | Pick mode on the menu (in puzzles: pick puzzle 1–8) |

The weight meter is labelled the way a skip calls it — **HOG · GUARD · HOUSE · BUTTON · THROUGH** — so you learn the vocabulary while you play.

## Feel

- Camera that leans in and follows the stone down the sheet, then settles on the house.
- Ice with pebble texture, skate scratches, old brush lanes and arena-light sheen; the polished trail your broom leaves stays on the ice.
- Granite collisions spray ice chips and shake the camera on hard hits; sweeping throws up spray; end wins rain confetti.
- Fully synthesised WebAudio — granite click, release whoosh, brush hiss that follows your wiggle, stone rumble, crowd cheer. Zero audio files.
- Animated score banners, pulsing play button, crowd in the stands.

## How it works

Plain Canvas 2D + ES modules, no dependencies, no build step. The sheet is modelled in metres at real scale (4.75 m wide, hog line 10.97 m, tee 17.37 m, 12-foot house).

- **Physics** (`game/src/physics.js`) — fixed-step integrator: ice friction, curl as a sideways acceleration perpendicular to travel that *grows as the stone slows* (the late bend, ~0.74 m total on a button draw), equal-mass elastic collisions with restitution 0.94, and sweeping that cuts drag by up to 28% and curl by up to 45%. An environment parameter carries the end's ice condition plus Crazy Ice friction zones and bumper posts, so preview, AI and real slides all agree. The aim preview runs the *same* integrator, so what you see is what the stone does.
- **Features** (`game/src/features.js`) — the eight Shot Puzzles with star judges, shot analysis (what moved, who counts, grade), the commentary line picker, and achievement definitions.
- **AI skip** (`game/src/ai.js`) — reads the house each throw: take-out when you're shot rock and close, guard when it holds shot, freeze behind cover, otherwise draw to the button — aiming off for its own curl, with human-sized Gaussian error scaled by difficulty. It sweeps its own stones, harder on Champion.
- **Rendering** (`game/src/render.js`) — everything drawn procedurally: granite speckle, rotating handles, brush animation, minimap with camera window, particles, tutorial overlay.
- **Audio** (`game/src/audio.js`) — oscillators and filtered noise only.

Self-checks (button weight, curl, sweep, take-out, preview accuracy, AI spread, ice conditions, speed-strip/frost zones, bumper banks, puzzle judges, commentary analysis, FGZ/no-tick violations and restoration, weight ratings, split times, end outcomes, keener ice, AI hammer tactics):

```sh
node tests/physics.test.mjs
```

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or just open `game/index.html` in a browser — it runs fully offline.

---

<sub>Entered on [make.fun](https://make.fun/?ref=bruce7k7k&utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
