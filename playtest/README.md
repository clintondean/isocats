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

### Cat models and animation

The model is in `src/engine/catModel.ts` and the posing in `src/engine/catAnimation.ts`. Three steps files show them close up (use `GPU=1`):

| Steps file | What it shows |
|---|---|
| `cat-studio` | Portraits from several angles. `CATS=Bluestar,Cloudkit`, `VIEWS=3`, `MAG=3` |
| `cat-motion` | Frames of one cat in a chosen state, with its speed and gait. `WANT=walk`, `run`, `sit`, `sleep` or an action id such as `visit-fresh-kill`; `SIDE=0` is side-on |
| `cat-grow` | Ages a kit into an apprentice and checks the model is swapped; expect `"after":"apprentice"` |

### Speed

The browser scripts draw with a software renderer unless `GPU=1` is set, which uses the real graphics card. Measure speed only with `GPU=1`. Headless frames are capped near 32 a second, so read **frame ms**, not fps; `UNCAPPED=1` lifts the cap, `DPR=2` imitates a dense display and `VIEW=2560x1440` sets the window size.

    GPU=1 node closeup.mjs sky perf ./steps/perf-profile.mjs

| Steps file | What it reports |
|---|---|
| `perf-profile` | Frame ms, draw calls and time per game-loop stage at three zoom levels. `STORM=1`, `SPEED=4`, `FRAMES=90` |
| `cpu-profile` | Which functions the script time goes to. `ZOOM=min`, `SPEED=4`, `SECONDS=8`, `TOP=30` |
| `perf-attrib` | Frame cost with shadows frozen, or cats, prey or objects hidden |
| `scene-census` | What is drawn as separate meshes, by group. Cats and prey should be almost entirely absent: their parts are drawn together in one batch |
| `program-churn` | With `COUNT_PROGRAMS=1`: which materials make three.js look its shader up again every frame. Expect only the four or five scene-wide ones |
| `gpu-attrib` | With `UNCAPPED=1`: frames a second at lower resolutions and with shadows changed, to see what limits the graphics card |
| `resolution-watch` | With `DPR=2`: the drawing resolution stepping down when frames stay slow, and stepping back when that did not help |
| `look-check` | Close-ups of cats and prey, plus a click on every cat. Cats tucked inside a den select the den; any other miss is a fault |

As of December 2026 on integrated Intel graphics every clan draws a frame in 8 to 13 ms with 130 to 460 draw calls. A cat or prey animal whose parts show up in `scene-census` again, or draw calls back in the thousands, means something was added outside the batch (see `src/engine/meshBake.ts` and `partBatch.ts`).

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
