# Button & Broom — a curling duel

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Bruce7K7K/button-and-broom/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Bruce7K7K/button-and-broom/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Aim it. Curl it. Sweep it home.** Button & Broom is a complete curling game in the browser: real sheet geometry, late-bending curl physics, a rival skip that reads the house and calls draws, guards and take-outs — and a broom you actually have to work. Sweeping carries your stone farther *and* straighter, exactly like the real thing. And in **500 Years on Ice**, a bilingual story mode, you play through five centuries of curling history — learning the sport by living its eras. No downloads, no assets, no network: open it and play, offline, on desktop or touch.

![Title menu — story mode featured over a Crazy Ice sheet](screenshots/1-cover.jpg)
![500 Years on Ice — the timeline of ten chapters](screenshots/5-story.jpg)
![Story card — China Breaks Through, 2009-2010](screenshots/6-storycard.jpg)
![Chapter 1 gameplay — 1511, rough pond ice, no sweeping](screenshots/7-storyplay.jpg)
![Shot Puzzle — curl around the guard, dotted preview, live ticker](screenshots/2-aim.jpg)
![Crazy Ice — bumpers, frost, speed strip, on-fire trail, commentary](screenshots/3-sweep.jpg)
![End banner — per-end score table and confetti](screenshots/4-end.jpg)

## Six ways to play

| Mode | What it is |
|---|---|
| **500 Years on Ice** | **Story mode.** Ten chapters from a Scottish pond in 1511 to Beijing 2022. Each era tells its story (EN/中文 toggle), then hands you the shot that era invented: no sweeping on rough ice, curling around the monks' guard, building guards under the first rules, sweeping unlocked across the Atlantic, Olympic pressure, hammer tactics, the freeze, China's double, mixed-doubles pre-placed stones, and a final home-ice stone. Stars unlock the next era; every chapter unlocks a fact; finishing all ten earns **Time Traveller** and the Spirit of Curling. Judges in a hurry can flip on **👁 Preview all eras / 预览全部章节** on the timeline (or open the game with `?story=all`) to see and play every chapter at once — previewing a locked chapter saves no progress. |
| **VS Rival AI** | A full match against the rival skip. Pick **Rookie / Club / Champion** — the skip's line-and-weight error, shot selection and sweeping strength all scale (measured mean miss on an open draw: 0.96 m / 0.41 m / 0.29 m). |
| **Crazy Ice** | The same duel on a trick sheet: springy **bumper posts** to bank shots off, a polished **speed strip** that lets stones glide, and **frost patches** that grab and kill them. Three layouts rotate end by end; the physics is real — bank around a guard, ride the strip, die in the frost. |
| **Shot Puzzles** | Eight preset endgames — clean take-out, around the guard, the double, the freeze, raise the guard, score two, thread the needle, last-stone drama. One or two stones, a clear goal, **0–3 stars** per puzzle, progress saved. Every puzzle was solver-checked: 3 stars is achievable on all eight. |
| **2 Players** | Local red-vs-blue on one keyboard/mouse. Same rules, hammer and all — settle it in person. |
| **Button Challenge** | 10 stones at the button. Scoring rings pay **100** (≤0.30 m) / **50** (four-foot) / **25** (eight-foot) / **10** (in the house). Guard stones appear from stone 4 and the layout tightens every throw. Best score is saved. |

Matches run **3, 5 or 8 ends**, 4 stones per team per end. Settings, story progress and language, puzzle stars, achievements and your challenge best persist in `localStorage`.

## 500 Years on Ice — the chapters

Curling's exact origin is debated — a stone inscribed 1511 was found near Dunblane, the first written record is Paisley in 1540, and Bruegel painted similar games in the Low Countries — so the story mode teaches the evidence honestly, uncertainty included. Each chapter is 1–2 stones, judged 0–3 stars, with an era palette (sepia pond → parchment → Victorian blue → Atlantic teal → alpine white → broadcast violet → Nagano blue → China red/gold → mixed-doubles teal → Beijing gold) and era rules: sweeping does not exist in 1511, is weak in 1540, and unlocks in 1807.

| # | Era | You learn |
|---|---|---|
| 1 | **1511 Dunblane** — The Stone in the Pond | Weight, on rough ice with no broom |
| 2 | **1540 Paisley** — The Monks' Challenge | Line & curl around a guard |
| 3 | **1716–1838 Clubs & Rules** | Guards: build an end, then draw behind it |
| 4 | **1807 Montreal** — Across the Atlantic | Sweeping & the take-out (Ailsa Craig granite) |
| 5 | **1924 Chamonix** — The 82-Year Gold | Button precision under Olympic pressure |
| 6 | **1959–1966 World Stage** | Hammer tactics: play for the deuce |
| 7 | **1998 Nagano** — The Olympic Return | The freeze & the steal |
| 8 | **2009–2010 China Breaks Through** | The double take-out (world title, Olympic bronze) |
| 9 | **2018 PyeongChang** — New Forms | Mixed-doubles pre-placed position (wheelchair gold too) |
| 10 | **2022 Beijing** — Home Ice | The last stone, then the Spirit of Curling |

**Players vs judges.** Normal play unlocks chapter by chapter: earn at least one star to open the next era, and your stars, facts and the Time Traveller achievement persist. For judges and the curious, the timeline has a bilingual **👁 Preview all eras / 预览全部章节** toggle (key `V`, or launch with `?story=all` / `#judge` to land straight on the timeline with preview on). Preview opens all ten story cards and challenges immediately, marked with a 👁 PREVIEW badge — but finishing a chapter you have not unlocked yet saves nothing: no stars, no unlocks, no achievement, and the result card says so. Chapters you have already unlocked still save as usual even in preview. Preview is session-only and never persisted, so the next visit starts with normal unlocks again.

## Every end is different

- **Ice conditions** — each match end rolls fresh ice, announced in an ice report: **Classic**, **Slow** (heavy pebble, throw harder), **Fast** (glass — everything runs long) or **Big Curl** (the turn bites, aim wide). Friction and curl really change; the aim preview, weight meter and the rival skip all read the same ice.
- **Live commentary** — a broadcast ticker calls every stone: doubles, bank shots, hogged stones, guards, freezes, disasters. It knows who threw, what moved and who counts now.
- **On-fire streaks** — chain good shots and your stone leaves a flame trail with an ON FIRE badge on the scoreboard. One poor stone puts it out.
- **9 achievements** — Double Trouble, Button Kisser, Shutout, Big End, Bank Shot, On Fire, Puzzle Master, Century, Time Traveller. Unlocks toast on screen and persist.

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
| `1`–`6` | Pick mode on the menu (in puzzles: 1–8; on the story timeline: 1–9, 0 = chapter 10) |
| `L` | Toggle EN/中文 in story mode |
| `V` | Toggle 👁 Preview all eras on the story timeline (judges: all chapters open, locked ones save no progress; or launch with `?story=all`) |
| `Enter` | Begin a story chapter / next chapter |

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
- **Story** (`game/src/story.js`) — the ten bilingual chapters of 500 Years on Ice: story cards, era ice and sweep limits, star judges, unlock progression, and judge preview (all chapters enterable, preview-only results never saved). Every chapter was random-search checked: 3 stars is achievable on all ten.
- **Features** (`game/src/features.js`) — the eight Shot Puzzles with star judges, shot analysis (what moved, who counts, grade), the commentary line picker, and achievement definitions.
- **AI skip** (`game/src/ai.js`) — reads the house each throw: take-out when you're shot rock and close, guard when it holds shot, freeze behind cover, otherwise draw to the button — aiming off for its own curl, with human-sized Gaussian error scaled by difficulty. It sweeps its own stones, harder on Champion.
- **Rendering** (`game/src/render.js`) — everything drawn procedurally: granite speckle, rotating handles, brush animation, minimap with camera window, particles, tutorial overlay.
- **Audio** (`game/src/audio.js`) — oscillators and filtered noise only.

Self-checks (button weight, curl, sweep, take-out, preview accuracy, AI spread, ice conditions, speed-strip/frost zones, bumper banks, puzzle judges, commentary analysis, FGZ/no-tick violations and restoration, weight ratings, split times, end outcomes, keener ice, AI hammer tactics, story chapters — bilingual integrity, judges, unlocks, era sweep limits, judge preview saves nothing):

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
