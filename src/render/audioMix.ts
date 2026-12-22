/**
 * Pure mix maths for the camp audio. Nothing in here touches WebAudio, so every level the
 * mixer uses can be computed, tabulated and asserted without a sound card.
 *
 * The mix has three layers:
 * - ambience: the territory's own wind, wildlife and landmarks, water near the camera, storm in a storm;
 * - camp life: routine cat sounds. Quiet by default, positional, louder the closer you zoom;
 * - alerts: short synthesised stings for important events. Fixed level, never positional,
 *   and they briefly duck the other two layers.
 *
 * The ambience also has a ceiling (`AMBIENCE_CEILING_DB`) set from the quietest sting, so that a
 * storm at its loudest still leaves every alert room to be heard.
 */

export type AlertTone = 'story' | 'warning' | 'critical'

export type AlertStingKind = 'chime' | 'birth' | 'ceremony' | 'pulse' | 'storm' | 'storm-clear' | 'falling' | 'raid' | 'death'

export interface ListenerView {
  /** Camera zoom right now. */
  zoom: number
  /** Furthest-out zoom this world allows. */
  minZoom: number
  /** Closest zoom the camera allows. */
  maxZoom: number
  /** Viewport width / height. */
  aspect: number
}

export interface LifeCueMixInput {
  /** World distance from the camera focus to the sound's source. Undefined = not positional. */
  distance: number | undefined
  view: ListenerView
  /** Per-clip trim from the sound library. */
  assetGain: number
  /** Per-cue gain from the simulation (defaults to 1). */
  cueGain?: number
  /** True when the sound belongs to the cat the player has selected. */
  selected?: boolean
}

export interface LifeVoice {
  id: number
  gain: number
  endsAt: number
}

/** World half-height the orthographic camera shows at zoom 1. Mirrors the renderer's frustum. */
export const ORTHOGRAPHIC_BASE_HALF_HEIGHT = 12

/** Routine sounds sit well under the ambience bed even before zoom and distance are applied. */
export const LIFE_BUS_TRIM = 0.42
export const AMBIENT_BUS_TRIM = 0.5
export const LIFE_ZOOMED_OUT_GAIN = 0.04
export const LIFE_SELECTED_BOOST = 1.3
export const LIFE_SILENCE_THRESHOLD = 0.004
export const MAX_LIFE_VOICES = 4
/** A new sound must be clearly louder than the quietest playing one to take its voice. */
export const LIFE_VOICE_STEAL_MARGIN = 1.25

export const MIN_AUDIBLE_RADIUS = 5.5
export const MAX_AUDIBLE_RADIUS = 30

export const ALERT_LEVELS: Record<AlertTone, number> = { story: 0.5, warning: 0.6, critical: 0.72 }
/** Linear gain the life and ambience layers drop to under an alert: about -6, -7.5 and -9 dB. */
export const ALERT_DUCK_GAIN: Record<AlertTone, number> = { story: 0.5, warning: 0.42, critical: 0.355 }
export const ALERT_DUCK_HOLD_SECONDS = 1.5
export const ALERT_BUSY_WINDOW_MS = 1300
export const ALERT_REPEAT_WINDOW_MS = 2500

const ALERT_PRIORITY: Record<AlertTone, number> = { story: 0, warning: 1, critical: 2 }

export const ALERT_STING_TONE: Record<AlertStingKind, AlertTone> = {
  chime: 'story',
  birth: 'story',
  ceremony: 'story',
  'storm-clear': 'story',
  pulse: 'warning',
  storm: 'warning',
  falling: 'critical',
  raid: 'critical',
  death: 'critical',
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp((value - edge0) / Math.max(edge1 - edge0, 0.0001), 0, 1)
  return t * t * (3 - 2 * t)
}

/** 0 when zoomed fully out, 1 when zoomed fully in. Logarithmic, like the mouse wheel. */
export function getZoomLevel(view: ListenerView): number {
  const min = Math.max(view.minZoom, 0.01)
  const max = Math.max(view.maxZoom, min * 1.01)
  const zoom = clamp(view.zoom, min, max)
  return Math.log(zoom / min) / Math.log(max / min)
}

/** Camp-life level from zoom alone: nearly silent zoomed out, quiet at default, full close in. */
export function getLifeZoomGain(view: ListenerView): number {
  const level = getZoomLevel(view)
  return LIFE_ZOOMED_OUT_GAIN + (1 - LIFE_ZOOMED_OUT_GAIN) * Math.pow(level, 1.6)
}

/** Ambience also leans in with zoom, but much more gently than camp life. */
export function getAmbientZoomGain(view: ListenerView): number {
  return 0.5 + 0.5 * getZoomLevel(view)
}

/**
 * World radius around the camera focus inside which routine sounds can be heard. It follows
 * what is on screen, so zooming in narrows it to the cats being watched.
 */
export function getAudibleRadius(view: ListenerView): number {
  const visibleHalfHeight = ORTHOGRAPHIC_BASE_HALF_HEIGHT / Math.max(view.zoom, 0.01)
  const visibleHalfWidth = visibleHalfHeight * clamp(view.aspect, 0.5, 2.4)
  return clamp(Math.min(visibleHalfHeight * 1.15, visibleHalfWidth), MIN_AUDIBLE_RADIUS, MAX_AUDIBLE_RADIUS)
}

/** 1 near the focus, smooth falloff, exactly 0 at and beyond the audible radius. */
export function getDistanceGain(distance: number, radius: number): number {
  if (!(distance < radius)) {
    return 0
  }

  return 1 - smoothstep(radius * 0.22, radius, Math.max(0, distance))
}

/** Final gain for one routine cue (before the player's Camp life and Master sliders). 0 = do not play. */
export function getLifeCueGain(input: LifeCueMixInput): number {
  const distanceGain = input.distance === undefined ? 1 : getDistanceGain(input.distance, getAudibleRadius(input.view))
  const gain =
    LIFE_BUS_TRIM *
    input.assetGain *
    clamp(input.cueGain ?? 1, 0, 1.5) *
    distanceGain *
    getLifeZoomGain(input.view) *
    (input.selected ? LIFE_SELECTED_BOOST : 1)
  return gain < LIFE_SILENCE_THRESHOLD ? 0 : gain
}

/** Stereo position of a source relative to the camera focus, -1 (left) to 1 (right). */
export function getStereoPan(dx: number, view: ListenerView): number {
  const visibleHalfWidth = (ORTHOGRAPHIC_BASE_HALF_HEIGHT / Math.max(view.zoom, 0.01)) * clamp(view.aspect, 0.5, 2.4)
  return clamp(dx / Math.max(visibleHalfWidth, 1), -1, 1) * 0.8
}

/**
 * Positional ambience (a shore or a stream): full inside `nearDistance`, gone by `farDistance`.
 * Unlike camp life this uses fixed world distances, so a stream on the far side of the
 * territory stays silent however far out the camera is.
 */
export function getAmbientEmitterDistanceGain(distance: number, nearDistance: number, farDistance: number): number {
  if (!(distance < farDistance)) {
    return 0
  }

  return 1 - smoothstep(nearDistance, farDistance, Math.max(0, distance))
}

/**
 * Voice cap for routine sounds. Returns 'play' when a voice is free, the id of the voice to
 * replace when the newcomer is clearly louder than the quietest one, or 'drop'.
 */
export function resolveLifeVoiceSlot(voices: readonly LifeVoice[], gain: number, now: number): 'play' | 'drop' | { steal: number } {
  const active = voices.filter((voice) => voice.endsAt > now)
  if (active.length < MAX_LIFE_VOICES) {
    return 'play'
  }

  const quietest = active.reduce((lowest, voice) => (voice.gain < lowest.gain ? voice : lowest))
  return gain > quietest.gain * LIFE_VOICE_STEAL_MARGIN ? { steal: quietest.id } : 'drop'
}

export interface AlertGateState {
  lastStartedAt: number
  lastTone: AlertTone | null
  lastByKind: Partial<Record<AlertStingKind, number>>
}

export function createAlertGateState(): AlertGateState {
  return { lastStartedAt: -Infinity, lastTone: null, lastByKind: {} }
}

/**
 * One sting at a time. A repeat of the same sting inside the repeat window is dropped; while
 * another sting is still sounding, only a more urgent one is queued to follow it.
 */
export function resolveAlertGate(state: AlertGateState, kind: AlertStingKind, now: number): 'play' | 'queue' | 'drop' {
  const lastOfKind = state.lastByKind[kind]
  if (lastOfKind !== undefined && now - lastOfKind < ALERT_REPEAT_WINDOW_MS) {
    return 'drop'
  }

  if (now - state.lastStartedAt >= ALERT_BUSY_WINDOW_MS || state.lastTone === null) {
    return 'play'
  }

  return ALERT_PRIORITY[ALERT_STING_TONE[kind]] > ALERT_PRIORITY[state.lastTone] ? 'queue' : 'drop'
}

/** Which sting an important simulation event gets. */
export function resolveAlertSting(kind: string, tone: AlertTone): AlertStingKind {
  switch (kind) {
    case 'predator':
    case 'rat-attack':
    case 'fox-raid':
    case 'dog-raid':
    case 'badger-raid':
      return 'raid'
    case 'death':
      return 'death'
    case 'birth':
      return 'birth'
    case 'succession':
      return 'ceremony'
    case 'weather':
      return tone === 'story' ? 'storm-clear' : 'storm'
    case 'visitor':
    case 'joining':
      // A stranger at the camp edge is news, not an alarm.
      return tone === 'critical' ? 'pulse' : 'chime'
    default:
      return tone === 'critical' ? 'falling' : tone === 'warning' ? 'pulse' : 'chime'
  }
}

export interface StingNote {
  /** Seconds after the sting starts. */
  at: number
  frequency: number
  duration: number
  wave: OscillatorType
  /** Peak level relative to the sting's alert level. */
  level: number
  /** Optional glide target, for a falling or rising note. */
  glideTo?: number
}

/** Original, deliberately simple motifs. Every sting is under 1.2 seconds. */
export const ALERT_STINGS: Record<AlertStingKind, readonly StingNote[]> = {
  // Soft two-note rise.
  chime: [
    { at: 0, frequency: 587.33, duration: 0.42, wave: 'sine', level: 0.8 },
    { at: 0.17, frequency: 880, duration: 0.6, wave: 'sine', level: 1 },
  ],
  // Three light steps upward.
  birth: [
    { at: 0, frequency: 659.25, duration: 0.3, wave: 'sine', level: 0.7 },
    { at: 0.14, frequency: 783.99, duration: 0.3, wave: 'sine', level: 0.8 },
    { at: 0.28, frequency: 987.77, duration: 0.62, wave: 'triangle', level: 0.9 },
  ],
  // An open fifth that settles: used for namings and successions.
  ceremony: [
    { at: 0, frequency: 392, duration: 0.9, wave: 'triangle', level: 0.75 },
    { at: 0.1, frequency: 587.33, duration: 0.85, wave: 'sine', level: 0.85 },
    { at: 0.34, frequency: 783.99, duration: 0.7, wave: 'sine', level: 0.8 },
  ],
  // One quiet settling note when a storm passes.
  'storm-clear': [{ at: 0, frequency: 523.25, duration: 0.8, wave: 'sine', level: 0.7, glideTo: 659.25 }],
  // Low double pulse.
  pulse: [
    { at: 0, frequency: 196, duration: 0.2, wave: 'triangle', level: 1 },
    { at: 0.28, frequency: 196, duration: 0.26, wave: 'triangle', level: 0.9 },
  ],
  // A low roll that swells and drops.
  storm: [
    { at: 0, frequency: 110, duration: 0.5, wave: 'triangle', level: 1, glideTo: 82.41 },
    { at: 0.32, frequency: 164.81, duration: 0.6, wave: 'sine', level: 0.7, glideTo: 123.47 },
  ],
  // Sharper falling three-note figure.
  falling: [
    { at: 0, frequency: 659.25, duration: 0.18, wave: 'triangle', level: 1 },
    { at: 0.15, frequency: 523.25, duration: 0.18, wave: 'triangle', level: 0.95 },
    { at: 0.3, frequency: 392, duration: 0.42, wave: 'triangle', level: 0.9 },
  ],
  // Two urgent drops, the second lower.
  raid: [
    { at: 0, frequency: 440, duration: 0.2, wave: 'sawtooth', level: 0.55, glideTo: 329.63 },
    { at: 0.24, frequency: 392, duration: 0.2, wave: 'sawtooth', level: 0.55, glideTo: 293.66 },
    { at: 0.48, frequency: 220, duration: 0.5, wave: 'triangle', level: 1 },
  ],
  // Slow, low two-note fall.
  death: [
    { at: 0, frequency: 293.66, duration: 0.55, wave: 'sine', level: 1 },
    { at: 0.4, frequency: 220, duration: 0.75, wave: 'sine', level: 0.95 },
  ],
}

/** Every sting note peaks at its tone's level times its own level times this. */
export const ALERT_STING_GAIN = 0.5

/** Loudest instant of a sting on the alert layer, before the player's Alerts and Master sliders. */
export function getStingPeak(kind: AlertStingKind): number {
  return ALERT_LEVELS[ALERT_STING_TONE[kind]] * ALERT_STING_GAIN * Math.max(...ALERT_STINGS[kind].map((note) => note.level))
}

/** Level of a sting at its loudest: the RMS of a steady tone with that peak (3 dB under it). */
export function getStingLevel(kind: AlertStingKind): number {
  return getStingPeak(kind) / Math.SQRT2
}

/** No moment of the ambience may come closer than this to the quietest sting, even with no ducking. */
export const ALERT_HEADROOM_DB = 6

/**
 * Ceiling for the ambience layer in dBFS, before the player's Ambience and Master sliders. It is
 * derived from the stings, not tuned: whatever the weather does (a thunderclap, a gust at full
 * zoom), its peaks are held `ALERT_HEADROOM_DB` under the level of the quietest sting. A quieter
 * sting added later lowers the ceiling with it.
 */
export const AMBIENCE_CEILING_DB =
  20 * Math.log10(Math.min(...(Object.keys(ALERT_STINGS) as AlertStingKind[]).map(getStingLevel))) - ALERT_HEADROOM_DB

/** Limiter that enforces the ceiling: a hard knee, fast enough to catch a thunderclap. */
export const AMBIENCE_LIMITER = { ratio: 20, knee: 0, attack: 0.003, release: 0.25 } as const

/**
 * WebAudio compressors add make-up gain on their own: the level a full-scale input comes out at,
 * inverted and raised to the power 0.6 (Web Audio API, DynamicsCompressorNode). This is the
 * linear gain that undoes it, so that everything under the ceiling passes at exactly its old level.
 */
export function getLimiterMakeupTrim(thresholdDb: number, ratio: number): number {
  const fullScaleOutputDb = thresholdDb - thresholdDb / ratio
  return Math.pow(10, (fullScaleOutputDb * 0.6) / 20)
}

export function getStingDuration(kind: AlertStingKind): number {
  return Math.max(...ALERT_STINGS[kind].map((note) => note.at + note.duration))
}
