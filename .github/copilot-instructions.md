# Project Guidelines

Use this file for repo-wide defaults. For gameplay-file specifics, also follow `.github/instructions/riverclan-gameplay.instructions.md`.

## Scope

- Treat the project as a clan simulator with five playable camps: ThunderClan, RiverClan, ShadowClan, WindClan and SkyClan. Each clan owns its own world, terrain, roster, canon and content files; shared behaviour lives in `src/sim`. RiverClan is the only clan that fishes.
- Keep clan-facing copy and authored behavior inside the clan content contract and per-clan provider files instead of adding ad hoc UI strings or reviving placeholder content in active flows.

## Architecture

- Keep the project simulation-first. `src/sim/simulation.ts`, `src/sim/actions.ts`, and `src/types.ts` own authoritative gameplay state for autonomy, care priority, world events, newcomer decisions, predator raids, illness, sound cues, and save or load behavior.
- Keep renderer and launcher code thin. `src/engine/game.ts`, `src/main.ts`, and `src/style.css` should render, orchestrate, and validate existing state instead of inventing parallel gameplay state.
- Keep pause game-runtime-owned in `src/engine/game.ts`: it is distinct from simulation speed control and distinct from launcher screen suspension in `src/main.ts`, so do not move pause into `SimulationSpeedMultiplier` or serialize it into saved state.
- Route shared world ownership through `src/world/clanWorld.ts`, `src/world/riverClanWorld.ts`, and `src/world/clanWorldRegistry.ts` when that seam exists. Avoid reintroducing direct terrain/layout coupling that breaks launch order or world coherence.

## Milestones 1-8 Summary

- Milestones 1-2 established world coherence as a hard rule: fish stay in fish-only water bands, shoreline and island changes flow through shared constants, and movement, camera, and selection fixes should preserve readable physical behavior.
- Milestones 3-4 established simulation ownership for prey behavior, nest wear, world events, test-mode triggers, and alert flow. Renderer polish should reuse authoritative simulation fields rather than duplicate logic.
- Milestone 5 established clan-content routing through `src/data/clanContent/contract.ts` and authored provider files. Reuse that contract for clan-specific copy, prey flavor, event copy, and memorial/newcomer text.
- Milestone 6 established newcomer decision UX as deterministic and simulation-authored: visitor acceptance, timeout resolution, renaming, admission records, and relationship notes should stay simulation/content driven rather than UI-owned.
- Milestone 7 established per-clan continuity as a simulation-owned localStorage feature. Use versioned keys, defensive parsing, safe fallbacks, and launcher-level continue vs restart orchestration without teaching the UI to parse raw save payloads.
- Milestone 8 established camp authority overview, medicine triage, expanded inspection, predator raid tactics, and tactical overlay as core gameplay surfaces. UI summaries and overlays should stay derived from simulation-owned authority, raid, and persistence state.

## Durable Conventions

- Preserve reciprocal and player-priority behavior. Player-issued commands should preempt automatic actions, while simulation-owned social or care responses should still enqueue matching counterpart behavior when required.
- Reuse simulation-emitted semantic sound cues. Audio should flow from `SoundCue[]` drained from simulation and resolved in `src/render/sound.ts`, not from hard-coded asset paths in unrelated systems.
- Reuse existing browser persistence patterns. Notification history, audio settings, and clan saves should all use versioned localStorage keys, shape guards, and safe failure paths.
- Keep gameplay speed on the existing `SimulationSpeedMultiplier` seam at 1, 2, or 4, while pause remains a transient runtime overlay owned by the active game instance.
- Match the pause shortcut contract: `0` and `P` toggle user pause, `1`/`2`/`3` resume directly to the corresponding speed slot, and other gameplay or camera shortcuts stay blocked while user pause is active.
- Global letter shortcuts must ignore text-entry and `contenteditable` targets so naming and other typed input is not intercepted, while range sliders remain usable.
- User pause may survive temporary world-map suspension within the same runtime, but new or restarted launches must begin unpaused and pause must never be serialized into persistent state.
- Keep launcher and HUD interactions aligned with existing seams: portrait-strip selection uses `pointerdown`, the world-map overlay is non-interactive by default, and any saved-clan choice UI must opt back into pointer events above the Three.js canvas.
- Continue launches must render restored HUD and scene state before the first simulation tick. Avoid constructor-time synchronous animation that consumes visible saved state before the first frame.

## Build and Validation

- Validate substantive changes with `npm run build`.
- There is no pass/fail test suite beyond the build. Say that explicitly in results, use the scripts in `playtest/` (see `playtest/README.md`; open items are in `docs/HANDOFF.md`), and use focused browser smoke checks for launcher, persistence, events, inspection, and HUD flows.
- Add manual smoke checks for pause-control changes: cover pause toggle, direct speed resume, world-map return and resume, and continue vs restart launch flows.
- On Windows, prefer `npx vite --host 127.0.0.1 --port 4173` for live validation. The app serves from `/isocats/`, so browser imports and probes must respect that base path.