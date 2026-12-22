# Handover notes

State of the five-clan overhaul as of 22 December 2026. Start here when picking the work up again.

- How to test: [playtest/README.md](../playtest/README.md)
- Lore sources and confidence, per cat: [docs/lore/](lore/)
- Repo conventions: [.github/copilot-instructions.md](../.github/copilot-instructions.md)

Merging to `main` deploys to GitHub Pages (`.github/workflows/deploy-pages.yml`).

## Check by hand first

Nobody has checked these with eyes and ears. Tick them off as you go.

- [ ] **Listen to the audio.** Levels were only measured. Try each clan by day, at night, in a storm and in a raid, zoomed out and right in. Routine sounds should stay in the background and alerts should stand out.
- [ ] **Listen to a storm in particular.** A limiter now holds thunder under the alerts. Listen for flat thunderclaps, rain that dips and swells under each clap, and clipped calls on a calm night zoomed right in. Measured in Edge only.
- [ ] **Smoothness on a real graphics card.** The test browser uses software rendering at about 1 fps. SkyClan has the most cats and is the one to try first. Storms now draw 240 raindrops.
- [ ] **Hunting animations.** Poses differ by prey, but nobody has watched them play.
- [ ] **Storm rain in motion.** It is now dense enough to see in screenshots; nobody has watched it fall.
- [ ] **Clicking rats and nests at normal zoom.** Both are small targets when zoomed out.

Checked by script with real clicks on 22 December 2026 (see `playtest/steps/orders.mjs`): an ordered rat hunt in SkyClan and ShadowClan, "Patrol Together" in every clan, Clovertail to the nursery, and a storm from start to finish.

## Known flaws

| Where | Flaw |
|---|---|
| RiverClan | A few small teeth remain where the stepping-stone strip meets the north bank's sand; the island landing's sand apron is a hard-edged rectangle |
| WindClan, SkyClan | Where the stream or gorge river runs off the edge of the territory, the bank hangs over the edge raggedly |
| All clans | Raid rings show through trees, but only while the predator is being inspected. Cat selection rings and prey highlights are still hidden by trees |
| All clans | "Patrol Together" is only offered between cats with a written relationship (SkyClan: 26 of 90 warrior pairs). A partner can still be pulled away by another cat's greeting |
| ShadowClan, SkyClan | Cats never choose to hunt rats on their own; rats score too low and are the farthest prey |
| All clans | Cats do not seek shelter in a storm |
| Audio | With every slider at full, the "storm has cleared" chime has 5.6 dB over a storm's peak before ducking. At default sliders every alert has at least 7.3 dB |
| Build | Vite warns that the simulation chunk is over 550 kB. It is only a warning |

RiverClan's page crashed once at launch while the machine was overloaded. The likely cause is the test's own time limit. It has launched cleanly since.

## Lore to confirm

The main Warriors fan wiki blocks automated reading, so much of this rests on search summaries. Do not script around that block. A verification pass on 22 December 2026 used the official site's graphic-novel allegiance pages and character profiles; each `docs/lore/<clan>.md` has a "Verification pass" section. No printed allegiance page was read; someone with the books could settle most of what is left quickly.

- **SkyClan** is the least certain. Several coats and many eye colours are from memory, and sources conflict on Mint and Sage. Daylight Hollow and the Training Strip are invented.
- **ShadowClan:** many eye colours are disputed between fan sources. Dawncloud is an elder in the game; two fan pages say queen.
- **RiverClan:** the kits' coats and sexes are mostly from memory or chosen.
- **ThunderClan:** Tigerclaw, Sandstorm and Dustpelt are now confirmed from official pages. Fourteen cats are left out (Darkstripe, Mousefur, Frostfur, Goldenflower and others); their data is in `docs/lore/thunder.md`, ready to add. Whitestorm's mate is Brindleface in the game and Willowpelt on the official profile.
- **WindClan:** Emberkit and Willowkit come from material outside the novels.
- **Directions:** the official map puts Highstones north-west and Carrionplace north to north-east of the middle of the forest. The game has north and northeast; both were left alone.
- **Ages** are gameplay estimates for every cat.

## Decisions to confirm

- **Death from sickness** was added without being asked for. Severe untreated greencough or fever can kill. See `getIllnessDeathChancePerSecond` in `src/sim/mortalityRisk.ts`.
- **Raid odds**, per defender: about 0.1-0.4% when healthy, up to about 15% when worn out. See `getRaidDeathChance` in the same file.
- **The fresh-kill pile** running close to empty was left as it is, on purpose.
- **Resting at rubbish heaps** was removed without being asked for; heaps had inherited it from rocks.

## What was tested

- Type check and production build pass. All five clans launch from the production build with no page errors.
- Each clan ran for 24 game-minutes (two runs of 12). No cats got stuck and none died of hunger, thirst or sickness. One cat died: Dustpelt, in a dog raid.
- Saving and reloading gives back the same clan in ThunderClan, RiverClan, ShadowClan and WindClan. SkyClan's was checked in the browser.
- Queens, births, apprentices and warrior names work. Raids of every kind are driven off.
- "Drink" is offered when right-clicking water in SkyClan, RiverClan and WindClan.

## Speed

Measured on integrated Intel graphics, fully zoomed out, where it was slowest. Checks are under "Speed" in `playtest/README.md`.

| Clan | Frame before | Frame after | Draw calls before | after |
|---|---|---|---|---|
| ThunderClan | 23 ms | 11 ms | 1,569 | 333 |
| RiverClan | 42 ms | 13 ms | 1,949 | 461 |
| ShadowClan | 35 ms | 11 ms | 1,569 to 1,949 | 305 |
| WindClan | 38 ms | 12 ms | 1,569 to 1,949 | 357 |
| SkyClan | 37 ms | 11 ms | 1,899 | 347 |

- Each cat was 57 separate meshes and each prey animal about 20. Parts that move together are now merged, and every cat and prey part is drawn in one batch (`src/engine/meshBake.ts`, `partBatch.ts`). **A new cat or prey part must go through `bakeRigidParts` or it is drawn on its own.**
- Selection rings and highlights at zero opacity are hidden instead of drawn. Rain is one instanced mesh.
- The shaders for sun-only, moon-only and both-lights shadows are built at launch, so dawn, dusk and lightning no longer stall. This was 5 ms a frame at 4x speed.
- SkyClan route-finding works out only as much of a distance map as each trip needs (same routes on 40,000 random trips, a third of the time). Object collision shapes are remembered instead of rebuilt each step. The simulation costs 30 to 50% less processor time in every clan.
- On displays with two or more device pixels per CSS pixel antialiasing is off (the picture is already double resolution), and the drawing resolution steps down if frames stay slower than 24 ms. If a step does not help it is undone and not retried for two minutes.
- Not done, as the remaining cost is spread thinly: fitting the shadow map to the view, merging nests and other animated scenery, and the moulting patches on cats in newleaf.

## Cat models and animation

Cats were rebuilt: big heads and eyes, jointed legs that bend to reach their footfalls, a five-joint tail, and separate proportions for kits and apprentices (`src/engine/catModel.ts`). Posing is in `src/engine/catAnimation.ts`: walk, trot and gallop, sitting, lying, eating, washing, stretching, and blinking, ear twitches and pupils that widen at night. A cat gets the next model up when it grows. Checks are under "Cat models and animation" in `playtest/README.md`.

- Motion was judged from still frames. Tree-scratching, washing, stretching, swimming and raid fight poses were not caught on camera.
- Walking feet slide slightly, because strides are capped by the short legs.
- Foxes, dogs and badgers still use the old kind of model.

## Bugs fixed along the way

- Water could not be clicked in any clan.
- A cat's own errands could fill its queue, so it refused player orders.
- Cats with no wound could catch wound fever.
- RiverClan never hunted on land.
- Moss warnings repeated too often.

## Where things are

| Area | Files |
|---|---|
| Death odds | `src/sim/mortalityRisk.ts` |
| Queens, raids, events | `src/sim/simulation.ts`, `src/sim/actions.ts` |
| Cat model and animation | `src/engine/catModel.ts`, `catAnimation.ts` |
| Drawing cats and prey in one batch | `src/engine/meshBake.ts`, `partBatch.ts` |
| Dens, cliffs, rats, heaps, barn | `src/engine/dens.ts`, `cliffs.ts`, `rats.ts`, `rubbish.ts`, `barn.ts`, on top of `meshKit.ts` |
| Background sound | `src/render/ambience.ts`, `ambienceEngine.ts`, `audioMix.ts` |
| Rosters and canon | `src/data/cats/`, `src/data/canon/` |
| Clan wording | `src/data/clanContent/` |

All in-game text should be original wording, not quoted from the books.
