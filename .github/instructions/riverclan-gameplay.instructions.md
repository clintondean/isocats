---
description: "Use when changing iso-cats gameplay simulation, cat behavior, Three.js rendering, world layout, camera zoom, launcher flow, or Vite dev tooling. Covers RiverClan scope, simulation authority, world coherence, and validation."
name: "RiverClan Gameplay Conventions"
applyTo:
  - "src/**/*.ts"
  - "src/**/*.css"
  - "vite.config.ts"
---

# RiverClan Gameplay Conventions

- Keep clan scope explicit in user-facing flows. The current launcher lists all clans but only RiverClan is implemented today; if that changes, make the new scope obvious in the map flow and implementation plan rather than leaving partial behavior ambiguous.
- Keep story-arc scope explicit as well. Yellowcough, carrionplace sickness, and other later-arc event content are planned future additions; do not fold them into the current RiverClan slice unless the user explicitly asks for that story arc work.
- Treat the simulation and shared data as the source of truth for gameplay. Movement heading, social queueing, prey placement, and other behavior rules should be fixed in simulation or layout code first; rendering should reflect that state rather than hiding contradictions.
- Preserve reciprocal social behavior. If one cat initiates a social interaction that requires a response, the target cat should receive a matching high-priority response action instead of silently continuing unrelated autonomous work.
- Keep world constraints physically coherent. Fish stay in water, camp wear stays visually distinct from surrounding grass, and terrain or island-size changes should flow through shared scale or layout constants so authored objects, prey homes, cat starts, and camera limits remain aligned.
- When adjusting movement, camera, or selection visuals, prefer readable physical behavior over visual shortcuts: cats turn before walking, selected indicators stay visibly above terrain, and zoom limits must protect the scene from collapsing, clipping, or distorting at extreme distances.
- Prefer small targeted edits in the controlling code path. For gameplay bugs, change the simulation, terrain, or layout authority before patching the UI symptom.
- Validate substantive changes with `npm run build`. This repo currently has no automated test script, so say that explicitly when reporting verification. For Windows Vite issues, keep the cache outside `node_modules/.vite`.