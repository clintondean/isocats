# Playtest harness

Scripts for checking the game without playing it by hand. They are not part of the build. Most print results for you to read rather than passing or failing.

## Setup

Needs Node 22, Git Bash and Microsoft Edge.

    npm ci                    # in the repo root
    cd playtest && npm ci     # then run everything below from playtest/

## Simulation checks (no browser)

Run each as `node --import tsx <script>`. Clans are `thunder`, `river`, `shadow`, `wind` and `sky`.

| Script | What it shows |
|---|---|
| `soak.mts <clan> <minutes>` | **The main one.** Plays that many game-minutes; reports deaths, needs, hunts, events, stuck cats and prey in the wrong place. Look for `issues none` |
| `saves-and-illness.mts save` | Saves and reloads four clans (not SkyClan); expect `identical after load true` |
| `saves-and-illness.mts ill` | Who dies when a whole clan has greencough |
| `queens-and-rats.mts <clan> queen` | A litter from birth to warrior names |
| `queens-and-rats.mts <clan> healthy\|weak` | Up to 150 rat attacks; reports deaths and wound fever. Use `shadow` or `sky` |
| `raid-odds.mts` | Table of raid death odds by condition |
| `player-orders.mts` | Orders are accepted, and refused only after three |
| `hand-checks.mts rat\|patrol\|nest\|storm [clan]` | Player orders from start to finish: an ordered rat hunt, "Patrol Together" for several pairs per clan (legs walked, whether the partner came), Clovertail sent to her nest, a storm and its notices |
| `hand-checks.mts ratodds [clan]` | How often cats pick each kind of hunt on their own (`MINS=10`), and where a rat hunt ranks for each warrior |
| `kit-names.mts <clan>` | Everyone's name and rank after 14 moons |
| `den-spacing.mts` | Dens that are too close together |
| `perf.mts <clan>` | Processor time per game-minute (last seen: 1.6 to 3.6 s) |

A 12-minute soak takes up to three minutes. Two runs of 12 are more practical than one of 24.

## Browser checks

Start the dev server from the repo root first:

    npx vite --host 127.0.0.1 --port 4173 --strictPort

| Command | What it does |
|---|---|
| `node launch.mjs out <clan> 10` | Opens a clan from the map, saves screenshots to `out/`, prints page errors |
| `node closeup.mjs <clan> <tag> ./steps/<file>.mjs` | Runs scripted steps with close-up screenshots |
| `node audio-levels.mjs storm\|night\|max <clan>...` | Measures loudness |
| `node audio-levels.mjs alerts <clan>...` | Measures every alert against the loudest moment of a storm, a day and a night at three zoom levels; prints `UNDER 6 dB` if one is crowded. Takes a few minutes a clan. `SCENES=storm`, `ZOOMS=2.4`, `KINDS=raid` narrow it; `MAXED=1` puts every slider at full |
| `node audio-levels.mjs stop` | Checks that rain fades out when a storm ends |

Steps files: `camps-and-drink` (sky, river, wind), `shadow-heaps` (shadow), `rat-raid` (shadow, sky), `heap-panels` (any clan; what the info panel calls heaps, caves, barns and fences), `raid-under-trees` (thunder; raid ring seen through a canopy, `KIND=dog-raid` etc. to pick the raid). Water, any clan: `river-crossing` (river only; the stepping stones and both landings), `water-banks` (close-ups along streams and pools), `bank-probe` (counts where the ground shows through a bank; expect `"visible":0` or close to it) and `water-check` (the last two together).

`orders` (any clan) gives orders with real clicks: left-click the cat, right-click the target, click the menu entry. Pick the check with `CHECK=patrol`, `nest` (sky), `rat` (sky, shadow) or `storm` (started from Menu > Dev), and allow time with `LIMIT=570`:

    CHECK=storm LIMIT=570 node closeup.mjs sky storm ./steps/orders.mjs

To check the production build, run `npm run build` and `npx vite preview --host 127.0.0.1 --port 4180` in the repo root, then `PORT=4180 node launch.mjs out <clan> 10`. The other browser scripts need the dev server.

"GPU stall due to ReadPixels" warnings come from taking screenshots and can be ignored.

## Running several at once

`slot.sh` stops the machine being overloaded: it allows one browser and two simulations at a time, and the rest wait.

    bash slot.sh cpu 170 node --import tsx soak.mts wind 12
    bash slot.sh browser 100 node launch.mjs out wind 10

The number is a time limit in seconds. A run killed by the limit is not a pass, and in the browser it can look like a page crash.

## Before merging

1. `npm run build` in the repo root
2. `soak.mts` for every clan
3. `saves-and-illness.mts save`
4. `launch.mjs` for every clan

The Menu also has developer options for triggering events and births, in the dev server only.
