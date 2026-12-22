# Handover notes

State of the five-clan overhaul as of 22 December 2026. Start here when picking the work up again.

- How to test: [playtest/README.md](../playtest/README.md)
- Lore sources and confidence, per cat: [docs/lore/](lore/)
- Repo conventions: [.github/copilot-instructions.md](../.github/copilot-instructions.md)

Merging to `main` deploys to GitHub Pages (`.github/workflows/deploy-pages.yml`).

## Check by hand first

Nobody has checked these. Tick them off as you go.

- [ ] **Listen to the audio.** Levels were only measured. Try each clan by day, at night, in a storm and in a raid, zoomed out and right in. Routine sounds should stay in the background and alerts should stand out.
- [ ] **Smoothness on a real graphics card.** The test browser uses software rendering at about 1 fps. SkyClan has the most cats and is the one to try first.
- [ ] **Hunting animations.** Poses differ by prey, but nobody has watched them play.
- [ ] **Ordering a rat hunt in SkyClan.** The original attempt was refused by the queue bug below. That is fixed, but the hunt was not retried. No cat chose to hunt a rat in the final runs, in ShadowClan or SkyClan.
- [ ] **"Patrol Together"** as a player order in every clan. (SkyClan's playtest used patrol orders; this exact button was not clicked elsewhere.)
- [ ] **SkyClan: sending Clovertail to a nest.** The test click missed.
- [ ] **A storm in the live game**, start to finish. The rain was only tested in an offline render.

## Known flaws

| Where | Flaw |
|---|---|
| RiverClan | Grey patches on the stepping-stone crossing |
| ShadowClan | Grass triangles poke through the stream banks |
| All clans | Trees can hide the raid marker |
| ShadowClan, SkyClan | The panel for a rubbish heap can be titled "Lookout Rock", because heaps use that object kind |
| Audio | A storm's loudest moments come within about 4 dB of the "storm has cleared" chime. Every other alert has at least 6 dB of room |
| Build | Vite warns that the simulation chunk is over 550 kB. It is only a warning |

RiverClan's page crashed once at launch while the machine was overloaded. The likely cause is the test's own time limit. It has launched cleanly four times since.

## Lore to confirm

The main Warriors fan wiki blocks automated reading, so much of this rests on search summaries. Do not script around that block. Rosters were not checked against the books' own allegiance lists; someone with the books could settle most of this quickly.

- **SkyClan** is the least certain. Several coats and many eye colours are from memory, and sources conflict on Mint and Sage. Daylight Hollow and the Training Strip are invented.
- **ShadowClan:** many pelts and eyes, and the queens' ranks, are from memory or a fan work.
- **RiverClan:** the kits' coats and sexes are mostly from memory or chosen.
- **ThunderClan:** the looks of Tigerclaw, Sandstorm and Dustpelt are from memory. Darkstripe, Mousefur, Frostfur, Goldenflower and others are left out.
- **WindClan:** Emberkit and Willowkit come from material outside the novels.
- **Directions:** one source puts Highstones to the west (the game has north) and Carrionplace to the west (the game has northeast). Both were left alone.
- **Ages** are gameplay estimates for every cat.

## Decisions to confirm

- **Death from sickness** was added without being asked for. Severe untreated greencough or fever can kill. See `getIllnessDeathChancePerSecond` in `src/sim/mortalityRisk.ts`.
- **Raid odds**, per defender: about 0.1-0.4% when healthy, up to about 15% when worn out. See `getRaidDeathChance` in the same file.
- **The fresh-kill pile** running close to empty was left as it is, on purpose.

## What was tested

- Type check and production build pass. All five clans launch from the production build with no page errors.
- Each clan ran for 24 game-minutes (two runs of 12). No cats got stuck and none died of hunger, thirst or sickness. One cat died: Dustpelt, in a dog raid.
- Saving and reloading gives back the same clan in ThunderClan, RiverClan, ShadowClan and WindClan. SkyClan's was checked in the browser.
- Queens, births, apprentices and warrior names work. Raids of every kind are driven off.
- "Drink" is offered when right-clicking water in SkyClan, RiverClan and WindClan.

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
| Dens, cliffs, rats, heaps, barn | `src/engine/dens.ts`, `cliffs.ts`, `rats.ts`, `rubbish.ts`, `barn.ts`, on top of `meshKit.ts` |
| Background sound | `src/render/ambience.ts`, `ambienceEngine.ts`, `audioMix.ts` |
| Rosters and canon | `src/data/cats/`, `src/data/canon/` |
| Clan wording | `src/data/clanContent/` |

All in-game text should be original wording, not quoted from the books.
