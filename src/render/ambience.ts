import type { SeasonName, SimulationSnapshot } from '../types'
import type { ClanWorldProvider } from '../world/clanWorld'

/**
 * What each territory sounds like. Pure data and maths: no WebAudio in here, so the mix can be
 * tabulated and tested on its own. `ambienceEngine.ts` turns it into sound.
 *
 * Two kinds of layer, all synthesised (no recordings):
 * - beds: filtered noise that breathes with one shared, randomly wandering wind;
 * - calls: sparse one-off sounds (a bird phrase, a frog, a passing monster), never on a timer
 *   the ear could learn, and never closer together than MIN_CALL_GAP_SECONDS.
 *
 * Layers tied to a place read that place from the world provider, so they follow world edits.
 */

export interface AmbiencePoint {
  readonly x: number
  readonly z: number
}

/** Somewhere a sound comes from: full level inside `near`, silent from `far`. */
export interface AmbienceFeature {
  readonly points: readonly AmbiencePoint[]
  readonly near: number
  readonly far: number
}

export interface BedFilter {
  readonly type: 'lowpass' | 'highpass' | 'bandpass'
  readonly frequency: number
  readonly q: number
  /** Fraction the cutoff opens by at the height of a gust. */
  readonly gustSweep?: number
}

export type SeasonScale = Readonly<Record<SeasonName, number>>

export interface AmbienceBed {
  readonly id: string
  readonly filters: readonly BedFilter[]
  readonly level: number
  /** 0 = steady, 1 = falls to nothing in a lull. */
  readonly gustDepth: number
  readonly season: SeasonScale
  readonly day: number
  readonly night: number
  readonly feature?: AmbienceFeature
  /** Rain and storm wind: heard only during a thunderstorm, instead of being hushed by it. */
  readonly stormOnly?: boolean
  /** Send into the gorge echo. */
  readonly echo?: number
}

export type CallKind =
  | 'songbird'
  | 'woodpigeon'
  | 'woodpecker'
  | 'skylark'
  | 'moorhen'
  | 'duck'
  | 'fish-rise'
  | 'frog'
  | 'drip'
  | 'sheep'
  | 'owl'
  | 'cricket'
  | 'monster-pass'

export interface AmbienceCall {
  readonly id: string
  readonly kind: CallKind
  readonly level: number
  /** Average gap in seconds at full activity. Quieter seasons and hours stretch it. */
  readonly meanGapSeconds: number
  readonly season: SeasonScale
  readonly day: number
  readonly night: number
  readonly feature?: AmbienceFeature
  readonly echo?: number
}

export interface ClanAmbience {
  /** Trim for the whole territory, set by measurement so every clan sits at a similar level. */
  readonly level: number
  /** Random gap between changes of wind, in seconds. */
  readonly gustGapSeconds: readonly [number, number]
  readonly beds: readonly AmbienceBed[]
  readonly calls: readonly AmbienceCall[]
}

export interface AmbienceConditions {
  /** 0 at night, 1 by day, sliding through dawn and dusk. */
  readonly daylight: number
  readonly season: SeasonName
  /** 0 = no thunderstorm, otherwise its strength up to 1. */
  readonly storm: number
}

/** No two calls of any kind start closer together than this. */
export const MIN_CALL_GAP_SECONDS = 9
export const MAX_CALL_VOICES = 2
/** What is left of the wind and leaves under a thunderstorm, which has its own bed. */
export const STORM_BED_SCALE = 0.12
/** Below this activity a call does not happen at all. */
const MIN_CALL_ACTIVITY = 0.05

const ALWAYS: SeasonScale = { newleaf: 1, greenleaf: 1, leaffall: 1, leafbare: 1 }
const WIND: SeasonScale = { newleaf: 1, greenleaf: 0.85, leaffall: 1.15, leafbare: 1.4 }
const LEAVES: SeasonScale = { newleaf: 0.75, greenleaf: 1, leaffall: 1.1, leafbare: 0.25 }
const BIRDS: SeasonScale = { newleaf: 1.2, greenleaf: 1, leaffall: 0.6, leafbare: 0.25 }
const SINGERS: SeasonScale = { newleaf: 1.2, greenleaf: 1, leaffall: 0.35, leafbare: 0 }
const INSECTS: SeasonScale = { newleaf: 0.4, greenleaf: 1, leaffall: 0.5, leafbare: 0 }
const FROGS: SeasonScale = { newleaf: 1.2, greenleaf: 1, leaffall: 0.4, leafbare: 0 }

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp01((value - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

export function getDaylight(timeOfDay: number): number {
  return smoothstep(5, 6.5, timeOfDay) * (1 - smoothstep(19, 20.5, timeOfDay))
}

/** Strength of the current thunderstorm: 0 when there is none, building to 1 over its first stretch. */
export function getStormStrength(snapshot: Pick<SimulationSnapshot, 'activeWorldEvents'>): number {
  const storm = snapshot.activeWorldEvents.find((event) => event.kind === 'thunderstorm')
  return storm ? 0.52 + 0.48 * Math.min(1, storm.elapsedMs / Math.max(storm.durationMs * 0.22, 1)) : 0
}

export function getAmbienceConditions(snapshot: Pick<SimulationSnapshot, 'timeOfDay' | 'currentSeason' | 'activeWorldEvents'>): AmbienceConditions {
  return {
    daylight: getDaylight(snapshot.timeOfDay),
    season: snapshot.currentSeason,
    storm: getStormStrength(snapshot),
  }
}

function getHourScale(layer: { day: number; night: number }, daylight: number): number {
  return layer.night + (layer.day - layer.night) * daylight
}

/** Bed level before distance, zoom and sliders. `gust` is the shared wind, 0 (lull) to 1. */
export function getBedLevel(bed: AmbienceBed, conditions: AmbienceConditions, gust: number): number {
  const weather = bed.stormOnly ? conditions.storm : conditions.storm > 0 ? STORM_BED_SCALE : 1
  return (
    bed.level *
    bed.season[conditions.season] *
    getHourScale(bed, conditions.daylight) *
    (1 - bed.gustDepth * (1 - clamp01(gust))) *
    weather
  )
}

/** How lively a call is now: 1 = its normal rate, 0 = silent. Everything shelters from a storm. */
export function getCallActivity(call: AmbienceCall, conditions: AmbienceConditions): number {
  const activity = conditions.storm > 0 ? 0 : call.season[conditions.season] * getHourScale(call, conditions.daylight)
  return activity < MIN_CALL_ACTIVITY ? 0 : activity
}

/** Random wait until the next call: between half and roughly two and a half times the average gap. */
export function getNextCallGapSeconds(call: AmbienceCall, activity: number, random: () => number): number {
  const spread = 0.5 - 0.5 * Math.log(1 - random() * 0.98)
  return (call.meanGapSeconds * spread) / Math.max(activity, MIN_CALL_ACTIVITY)
}

// ---------------------------------------------------------------------------------------------
// Territories
// ---------------------------------------------------------------------------------------------

/** Every place whose id or label matches, as one feature. Undefined if the world has none. */
function findObjects(world: ClanWorldProvider, pattern: RegExp, near: number, far: number): AmbienceFeature | undefined {
  const points = world.layout
    .createCampObjects()
    .filter((object) => pattern.test(object.id) || pattern.test(object.label))
    .map((object) => ({ x: object.position.x, z: object.position.z }))
  return points.length > 0 ? { points, near, far } : undefined
}

function findPools(world: ClanWorldProvider, near: number, far: number): AmbienceFeature | undefined {
  const points = (world.terrain.waterFeatures ?? []).flatMap((feature) =>
    feature.kind === 'pool' && Math.min(feature.radiusX, feature.radiusZ) >= 1 ? [{ x: feature.center.x, z: feature.center.z }] : [],
  )
  return points.length > 0 ? { points, near, far } : undefined
}

/** Where a gorge river leaves the rock: the end of the stream nearest the Rockpile (or the camp). */
function findRiverSource(world: ClanWorldProvider, near: number, far: number): AmbienceFeature | undefined {
  const ends = (world.terrain.waterFeatures ?? []).flatMap((feature) =>
    feature.kind === 'stream' && feature.points.length > 0 ? [feature.points[0], feature.points[feature.points.length - 1]] : [],
  )
  if (ends.length === 0) {
    return undefined
  }

  const rock = findObjects(world, /rockpile|whispering/i, near, far)?.points[0] ?? { x: 0, z: 0 }
  const source = ends.reduce((best, end) => (Math.hypot(end.x - rock.x, end.z - rock.z) < Math.hypot(best.x - rock.x, best.z - rock.z) ? end : best))
  return { points: [{ x: source.x, z: source.z }], near, far }
}

/** Keeps a placed layer only when the world really has that place. */
function placed<T extends object>(feature: AmbienceFeature | undefined, layer: T): Array<T & { feature: AmbienceFeature }> {
  return feature ? [{ ...layer, feature }] : []
}

const OWL: AmbienceCall = { id: 'owl', kind: 'owl', level: 0.05, meanGapSeconds: 75, season: { newleaf: 0.8, greenleaf: 0.8, leaffall: 1.2, leafbare: 1 }, day: 0, night: 1 }
const CRICKETS: AmbienceCall = { id: 'crickets', kind: 'cricket', level: 0.014, meanGapSeconds: 42, season: INSECTS, day: 0, night: 1 }

/**
 * Rain and wind under the recorded thunder, so a storm is a fuller sound than a calm day without
 * louder claps. The same everywhere, so the territory's own trim is divided back out.
 */
function createStormBeds(territoryLevel: number): AmbienceBed[] {
  const shared = { season: ALWAYS, day: 1, night: 1, stormOnly: true }
  return [
    { ...shared, id: 'storm-rain', filters: [{ type: 'highpass', frequency: 700, q: 0.4 }, { type: 'lowpass', frequency: 5200, q: 0.4 }], level: 0.2 / territoryLevel, gustDepth: 0.15 },
    { ...shared, id: 'storm-wind', filters: [{ type: 'bandpass', frequency: 300, q: 0.5, gustSweep: 0.5 }], level: 0.175 / territoryLevel, gustDepth: 0.5 },
  ]
}

/** The Thunderpath and Twolegplace, for whichever territories border them. */
function createTwolegLayers(world: ClanWorldProvider): Pick<ClanAmbience, 'beds' | 'calls'> {
  // ShadowClan's camp lies near enough to hear monsters faintly; ThunderClan's ravine does not.
  const road = findObjects(world, /thunderpath/i, 8, world.clanId === 'shadow' ? 50 : 36)
  const nests = findObjects(world, /twoleg.*(fence|nest|place)/i, 6, 42)
  return {
    beds: [
      ...placed(road, { id: 'thunderpath-rumble', filters: [{ type: 'lowpass', frequency: 170, q: 0.5 }], level: 0.07, gustDepth: 0, season: ALWAYS, day: 1, night: 0.55 } as const),
      ...placed(nests, { id: 'twolegplace-hum', filters: [{ type: 'bandpass', frequency: 240, q: 0.7 }], level: 0.05, gustDepth: 0.1, season: ALWAYS, day: 1, night: 0.5 } as const),
    ],
    calls: placed(road, { id: 'monster', kind: 'monster-pass', level: 0.16, meanGapSeconds: 58, season: ALWAYS, day: 1, night: 0.4 } as const),
  }
}

function createTerritory(world: ClanWorldProvider): ClanAmbience {
  switch (world.clanId) {
    // Broadleaf forest under oaks, with owls in the Owl Tree.
    case 'thunder': {
      const owlTree = findObjects(world, /owl.?tree/i, 14, 90)
      return {
        level: 2.5,
        gustGapSeconds: [5, 13],
        beds: [
          { id: 'leaves', filters: [{ type: 'highpass', frequency: 1300, q: 0.5 }, { type: 'lowpass', frequency: 4200, q: 0.4, gustSweep: 0.35 }], level: 0.09, gustDepth: 0.65, season: LEAVES, day: 1, night: 0.7 },
          { id: 'canopy-wind', filters: [{ type: 'bandpass', frequency: 330, q: 0.5, gustSweep: 0.3 }], level: 0.065, gustDepth: 0.55, season: WIND, day: 1, night: 0.85 },
        ],
        calls: [
          { id: 'songbird', kind: 'songbird', level: 0.034, meanGapSeconds: 34, season: BIRDS, day: 1, night: 0 },
          { id: 'woodpigeon', kind: 'woodpigeon', level: 0.045, meanGapSeconds: 80, season: SINGERS, day: 1, night: 0 },
          { id: 'woodpecker', kind: 'woodpecker', level: 0.05, meanGapSeconds: 130, season: { newleaf: 1.4, greenleaf: 0.8, leaffall: 0.5, leafbare: 0.4 }, day: 1, night: 0 },
          owlTree ? { ...OWL, meanGapSeconds: 55, feature: owlTree } : OWL,
          CRICKETS,
        ],
      }
    }
    // The river itself is the recorded loop in `soundLibrary.ts`; this adds reeds and water birds.
    case 'river': {
      const reeds = findObjects(world, /reed|sedge/i, 5, 26)
      return {
        level: 3.0,
        gustGapSeconds: [5, 12],
        beds: [
          { id: 'water-breeze', filters: [{ type: 'bandpass', frequency: 420, q: 0.45, gustSweep: 0.25 }], level: 0.05, gustDepth: 0.5, season: WIND, day: 1, night: 0.8 },
          ...placed(reeds, { id: 'reeds', filters: [{ type: 'bandpass', frequency: 2900, q: 0.8, gustSweep: 0.3 }], level: 0.11, gustDepth: 0.75, season: { newleaf: 0.8, greenleaf: 1, leaffall: 1, leafbare: 0.7 }, day: 1, night: 0.75 } as const),
        ],
        calls: [
          { id: 'moorhen', kind: 'moorhen', level: 0.036, meanGapSeconds: 42, season: BIRDS, day: 1, night: 0.1 },
          { id: 'duck', kind: 'duck', level: 0.04, meanGapSeconds: 85, season: { newleaf: 1, greenleaf: 1, leaffall: 0.9, leafbare: 0.45 }, day: 1, night: 0 },
          { id: 'fish-rise', kind: 'fish-rise', level: 0.05, meanGapSeconds: 60, season: { newleaf: 1, greenleaf: 1, leaffall: 0.7, leafbare: 0.2 }, day: 1, night: 0.7 },
          { ...OWL, meanGapSeconds: 110 },
          CRICKETS,
        ],
      }
    }
    // Pines over marsh. Frogs belong to the pools; the marsh drips day and night.
    case 'shadow': {
      const pools = findPools(world, 7, 34)
      return {
        level: 3.0,
        gustGapSeconds: [6, 15],
        beds: [
          { id: 'pine-wind', filters: [{ type: 'bandpass', frequency: 720, q: 0.9, gustSweep: 0.45 }, { type: 'lowpass', frequency: 1900, q: 0.4 }], level: 0.12, gustDepth: 0.6, season: WIND, day: 1, night: 0.9 },
          ...placed(pools, { id: 'marsh-midges', filters: [{ type: 'bandpass', frequency: 4600, q: 7 }], level: 0.05, gustDepth: 0, season: INSECTS, day: 0.6, night: 1 } as const),
        ],
        calls: [
          ...placed(pools, { id: 'frog', kind: 'frog', level: 0.05, meanGapSeconds: 38, season: FROGS, day: 0.45, night: 1 } as const),
          ...placed(pools, { id: 'marsh-drip', kind: 'drip', level: 0.045, meanGapSeconds: 55, season: { newleaf: 1, greenleaf: 0.8, leaffall: 1, leafbare: 0.5 }, day: 1, night: 1, echo: 0.25 } as const),
          { id: 'songbird', kind: 'songbird', level: 0.022, meanGapSeconds: 90, season: BIRDS, day: 1, night: 0 },
          { ...OWL, meanGapSeconds: 95 },
          // The frogs and midges already fill a marsh night.
          { ...CRICKETS, meanGapSeconds: 110 },
        ],
      }
    }
    // Open moor: the strongest, gustiest wind, larks overhead, sheep at the farm.
    case 'wind': {
      const farm = findObjects(world, /farm/i, 10, 75)
      return {
        level: 2.1,
        gustGapSeconds: [3, 9],
        beds: [
          { id: 'moor-wind', filters: [{ type: 'bandpass', frequency: 260, q: 0.45, gustSweep: 0.7 }], level: 0.15, gustDepth: 0.7, season: WIND, day: 1, night: 0.85 },
          { id: 'heather-hiss', filters: [{ type: 'bandpass', frequency: 1500, q: 0.6, gustSweep: 0.4 }], level: 0.065, gustDepth: 0.85, season: WIND, day: 1, night: 0.8 },
        ],
        calls: [
          { id: 'skylark', kind: 'skylark', level: 0.022, meanGapSeconds: 48, season: SINGERS, day: 1, night: 0 },
          ...placed(farm, { id: 'sheep', kind: 'sheep', level: 0.07, meanGapSeconds: 60, season: ALWAYS, day: 1, night: 0.1 } as const),
          { ...OWL, level: 0.035, meanGapSeconds: 130 },
          { ...CRICKETS, meanGapSeconds: 32 },
        ],
      }
    }
    // A sandy gorge: wind hollow between the cliffs, water echoing where the river leaves the rock.
    case 'sky': {
      const source = findRiverSource(world, 5, 34)
      return {
        level: 2.6,
        gustGapSeconds: [4, 11],
        beds: [
          { id: 'gorge-wind', filters: [{ type: 'bandpass', frequency: 210, q: 2.6, gustSweep: 0.45 }], level: 0.13, gustDepth: 0.7, season: WIND, day: 1, night: 0.9 },
          { id: 'gorge-moan', filters: [{ type: 'bandpass', frequency: 470, q: 5, gustSweep: 0.3 }], level: 0.09, gustDepth: 0.95, season: WIND, day: 1, night: 0.9 },
          ...placed(source, { id: 'river-source', filters: [{ type: 'bandpass', frequency: 850, q: 0.7 }], level: 0.08, gustDepth: 0, season: { newleaf: 1.1, greenleaf: 0.85, leaffall: 1, leafbare: 0.8 }, day: 1, night: 0.9, echo: 0.5 } as const),
        ],
        calls: [
          ...placed(source, { id: 'cave-drip', kind: 'drip', level: 0.05, meanGapSeconds: 42, season: ALWAYS, day: 1, night: 1, echo: 0.6 } as const),
          { id: 'songbird', kind: 'songbird', level: 0.028, meanGapSeconds: 48, season: BIRDS, day: 1, night: 0, echo: 0.3 },
          { ...OWL, meanGapSeconds: 90, echo: 0.4 },
          CRICKETS,
        ],
      }
    }
  }
}

export function createClanAmbience(world: ClanWorldProvider): ClanAmbience {
  const territory = createTerritory(world)
  const twolegs = createTwolegLayers(world)
  return { ...territory, beds: [...territory.beds, ...twolegs.beds, ...createStormBeds(territory.level)], calls: [...territory.calls, ...twolegs.calls] }
}

// ---------------------------------------------------------------------------------------------
// Call scores
// ---------------------------------------------------------------------------------------------

export interface CallNote {
  /** Seconds after the call starts. Notes never overlap: one oscillator plays the whole call. */
  readonly at: number
  readonly duration: number
  readonly from: number
  readonly to: number
  readonly level: number
}

export interface TonalCallScore {
  readonly voice: 'tone'
  readonly wave: OscillatorType
  readonly notes: readonly CallNote[]
  readonly filter: BedFilter
  /** Wavering pitch and level, for an owl or a sheep. */
  readonly waver?: { readonly rate: number; readonly pitchHz: number; readonly level: number }
}

export interface NoiseCallScore {
  readonly voice: 'noise'
  readonly duration: number
  readonly peakAt: number
  readonly frequency: number
  readonly peakFrequency: number
}

export type CallScore = TonalCallScore | NoiseCallScore

/** Writes one fresh variation of a call. Same kind, never the same notes twice. */
export function composeCall(kind: CallKind, random: () => number): CallScore {
  const between = (min: number, max: number): number => min + (max - min) * random()
  const count = (min: number, max: number): number => Math.floor(between(min, max + 1))
  const notes: CallNote[] = []
  let at = 0
  const note = (duration: number, from: number, to: number, level: number, gap: number): void => {
    notes.push({ at, duration, from, to, level })
    at += duration + gap
  }
  const soft = (frequency: number): BedFilter => ({ type: 'lowpass', frequency, q: 0.5 })

  switch (kind) {
    case 'songbird': {
      const base = between(2300, 3300)
      for (let index = count(3, 6); index > 0; index -= 1) {
        const from = base * between(0.85, 1.25)
        note(between(0.07, 0.17), from, from * between(0.82, 1.2), between(0.5, 1), between(0.05, 0.14))
      }
      return { voice: 'tone', wave: 'sine', notes, filter: soft(5000) }
    }
    case 'woodpigeon': {
      const base = between(430, 490)
      for (let phrase = count(1, 2); phrase > 0; phrase -= 1) {
        note(0.24, base * 0.94, base, 0.7, 0.07)
        note(0.5, base, base * 1.06, 1, 0.09)
        note(0.42, base * 1.03, base * 0.95, 0.85, 0.2)
        note(0.2, base * 0.97, base * 0.95, 0.6, 0.07)
        note(0.24, base * 0.97, base * 0.93, 0.6, 0.5)
      }
      return { voice: 'tone', wave: 'triangle', notes, filter: soft(900) }
    }
    case 'woodpecker': {
      const base = between(850, 1150)
      const strikes = count(9, 14)
      for (let index = 0; index < strikes; index += 1) {
        note(0.026, base * 1.25, base * 0.7, 1 - (index / strikes) * 0.7, between(0.026, 0.032))
      }
      return { voice: 'tone', wave: 'triangle', notes, filter: soft(1800) }
    }
    case 'skylark': {
      // A run of tiny repeated figures that keeps changing its mind.
      const end = between(3.2, 5.5)
      while (at < end) {
        const from = between(2700, 4300)
        const to = from * between(0.8, 1.22)
        const swell = 0.35 + 0.65 * Math.sin(Math.PI * clamp01(at / end))
        for (let repeat = count(2, 5); repeat > 0; repeat -= 1) {
          note(between(0.045, 0.075), from, to, swell * between(0.6, 1), between(0.02, 0.04))
        }
      }
      return { voice: 'tone', wave: 'sine', notes, filter: soft(5200) }
    }
    case 'moorhen': {
      const base = between(880, 1080)
      for (let index = count(1, 3); index > 0; index -= 1) {
        note(between(0.08, 0.13), base * 1.15, base * 0.85, between(0.7, 1), between(0.22, 0.5))
      }
      return { voice: 'tone', wave: 'triangle', notes, filter: { type: 'bandpass', frequency: 1300, q: 0.8 } }
    }
    case 'duck': {
      const base = between(250, 300)
      const quacks = count(2, 4)
      for (let index = 0; index < quacks; index += 1) {
        note(0.17, base * 1.12, base * 0.88, 1 - (index / quacks) * 0.6, between(0.1, 0.16))
      }
      return { voice: 'tone', wave: 'sawtooth', notes, filter: { type: 'bandpass', frequency: 950, q: 1.4 } }
    }
    case 'fish-rise':
      note(0.09, between(300, 380), between(620, 760), 1, 0.05)
      note(0.06, between(480, 560), between(800, 900), 0.4, 0)
      return { voice: 'tone', wave: 'sine', notes, filter: soft(1400) }
    case 'frog': {
      const base = between(420, 620)
      for (let croak = count(1, 3); croak > 0; croak -= 1) {
        const pulses = count(7, 11)
        for (let index = 0; index < pulses; index += 1) {
          note(0.022, base, base * 0.92, 0.45 + 0.55 * Math.sin((Math.PI * (index + 1)) / (pulses + 1)), 0.011)
        }
        at += between(0.35, 0.7)
      }
      return { voice: 'tone', wave: 'triangle', notes, filter: { type: 'bandpass', frequency: base * 1.6, q: 0.7 } }
    }
    case 'drip':
      for (let index = count(1, 3); index > 0; index -= 1) {
        const from = between(700, 1050)
        note(0.055, from, from * between(1.35, 1.6), between(0.5, 1), between(0.4, 1.1))
      }
      return { voice: 'tone', wave: 'sine', notes, filter: soft(2200) }
    case 'sheep': {
      const base = between(270, 380)
      for (let index = count(1, 2); index > 0; index -= 1) {
        note(between(0.6, 0.95), base * 1.05, base * 0.9, between(0.7, 1), between(0.5, 1.1))
      }
      return { voice: 'tone', wave: 'sawtooth', notes, filter: { type: 'bandpass', frequency: 760, q: 1.1 }, waver: { rate: between(6, 8), pitchHz: 12, level: 0.35 } }
    }
    case 'owl': {
      const base = between(560, 680)
      note(0.55, base * 0.97, base, 0.8, between(1.1, 1.7))
      note(0.12, base * 0.94, base * 0.96, 0.4, 0.12)
      note(between(0.9, 1.25), base, base * 0.93, 1, 0)
      return { voice: 'tone', wave: 'sine', notes, filter: soft(1200), waver: { rate: between(8, 11), pitchHz: 5, level: 0.22 } }
    }
    case 'cricket': {
      const base = between(3700, 4300)
      for (let chirp = count(3, 6); chirp > 0; chirp -= 1) {
        for (let pulse = 0; pulse < 3; pulse += 1) {
          note(0.02, base, base * 0.99, 0.6 + pulse * 0.2, 0.014)
        }
        at += between(0.32, 0.5)
      }
      return { voice: 'tone', wave: 'sine', notes, filter: soft(5000) }
    }
    case 'monster-pass': {
      const duration = between(6, 10)
      return { voice: 'noise', duration, peakAt: duration * between(0.4, 0.55), frequency: 140, peakFrequency: between(380, 560) }
    }
  }
}

export function getCallDuration(score: CallScore): number {
  if (score.voice === 'noise') {
    return score.duration
  }
  const last = score.notes[score.notes.length - 1]
  return last.at + last.duration
}
