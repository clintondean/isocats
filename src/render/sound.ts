import type { SimulationSnapshot, SoundCue, SoundCueKey, Vector3Like } from '../types'
import {
  ALERT_DUCK_GAIN,
  ALERT_DUCK_HOLD_SECONDS,
  ALERT_LEVELS,
  ALERT_STING_GAIN,
  ALERT_STINGS,
  ALERT_STING_TONE,
  AMBIENCE_CEILING_DB,
  AMBIENCE_LIMITER,
  AMBIENT_BUS_TRIM,
  createAlertGateState,
  getAmbientEmitterDistanceGain,
  getAmbientZoomGain,
  getLimiterMakeupTrim,
  getLifeCueGain,
  getStereoPan,
  getStingDuration,
  resolveAlertGate,
  resolveLifeVoiceSlot,
  type AlertStingKind,
  type ListenerView,
} from './audioMix'
import { getAmbienceConditions, type ClanAmbience } from './ambience'
import { AmbienceEngine, foldLoopEnds, getLoopBounds } from './ambienceEngine'
import { SOUND_LIBRARY, getAmbientEmitterTargetGain, type AmbientEmitterDefinition } from './soundLibrary'

export interface AudioSettings {
  masterVolume: number
  /** Wind, leaves, water, wildlife and storm. */
  ambientVolume: number
  /** Routine cat sounds: paws, purrs, eating, drinking, splashes. */
  lifeVolume: number
  /** Stings for important events. */
  alertsVolume: number
  muted: boolean
}

const AUDIO_SETTINGS_STORAGE_KEY = 'iso-cats:audio-settings:v2'
const LEGACY_AUDIO_SETTINGS_STORAGE_KEY = 'iso-cats:audio-settings:v1'

/** Recorded loops: crossfade over the seam, and skip the padding MP3 decoding adds. */
const LOOP_CROSSFADE_SECONDS = 1.5
const LOOP_TRIM_SECONDS = 0.06
/** A recorded bed that has been silent this long is stopped instead of looping unheard. */
const AMBIENT_IDLE_RELEASE_SECONDS = 6

const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  masterVolume: 0.8,
  ambientVolume: 0.6,
  lifeVolume: 0.6,
  alertsVolume: 0.8,
  muted: false,
}

interface ActiveAmbientPlayback {
  source: AudioBufferSourceNode
  gainNode: GainNode
  stereoPanner: StereoPannerNode | null
  silentSince: number | null
}

interface ActiveLifeVoice {
  id: number
  key: SoundCueKey
  gain: number
  endsAt: number
  source: AudioBufferSourceNode
  gainNode: GainNode
}

export interface AudioDebugSnapshot {
  contextState: string | null
  lifeVoices: Array<{ key: SoundCueKey; gain: number }>
  ambient: Record<string, number>
  /** The synthesised territory layers: bed levels, calls sounding now, recent calls. */
  territory: ReturnType<AmbienceEngine['getDebugSnapshot']> | null
  duckTarget: number
  /** How hard the ambience ceiling is holding the weather down right now, in dB (0 = not at all). */
  ambienceLimiterReductionDb: number
  alertsPlayed: AlertStingKind[]
  queuedAlert: AlertStingKind | null
  lastLifeDecision: string
}

type BrowserWindowWithWebkitAudio = Window & typeof globalThis & {
  webkitAudioContext?: typeof AudioContext
}

function canUseAudioSettingsStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
}

function clampUnit(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0
}

function readUnit(source: Record<string, unknown>, key: string, fallback: number): number {
  const value = source[key]
  return typeof value === 'number' && Number.isFinite(value) ? clampUnit(value) : fallback
}

function parseStoredSettings(serialized: string | null): Record<string, unknown> | null {
  if (!serialized) {
    return null
  }

  const parsed: unknown = JSON.parse(serialized)
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null
}

function loadAudioSettings(): AudioSettings {
  if (!canUseAudioSettingsStorage()) {
    return { ...DEFAULT_AUDIO_SETTINGS }
  }

  try {
    const current = parseStoredSettings(window.localStorage.getItem(AUDIO_SETTINGS_STORAGE_KEY))
    if (current) {
      return {
        masterVolume: readUnit(current, 'masterVolume', DEFAULT_AUDIO_SETTINGS.masterVolume),
        ambientVolume: readUnit(current, 'ambientVolume', DEFAULT_AUDIO_SETTINGS.ambientVolume),
        lifeVolume: readUnit(current, 'lifeVolume', DEFAULT_AUDIO_SETTINGS.lifeVolume),
        alertsVolume: readUnit(current, 'alertsVolume', DEFAULT_AUDIO_SETTINGS.alertsVolume),
        muted: typeof current.muted === 'boolean' ? current.muted : DEFAULT_AUDIO_SETTINGS.muted,
      }
    }
  } catch {
    // Unreadable current settings: fall through to the legacy key, then to defaults.
  }

  try {
    // v1 had one loud "effects" slider. Keep the player's master level and mute choice, but start
    // the new layers from the rebalanced defaults instead of carrying the old loud mix forward.
    const legacy = parseStoredSettings(window.localStorage.getItem(LEGACY_AUDIO_SETTINGS_STORAGE_KEY))
    if (legacy) {
      const legacyEffects = readUnit(legacy, 'effectsVolume', 1)
      const legacyAmbient = readUnit(legacy, 'ambientVolume', 1)
      return {
        masterVolume: readUnit(legacy, 'masterVolume', DEFAULT_AUDIO_SETTINGS.masterVolume),
        ambientVolume: legacyAmbient === 0 ? 0 : DEFAULT_AUDIO_SETTINGS.ambientVolume,
        lifeVolume: legacyEffects === 0 ? 0 : DEFAULT_AUDIO_SETTINGS.lifeVolume,
        alertsVolume: legacyEffects === 0 ? 0 : DEFAULT_AUDIO_SETTINGS.alertsVolume,
        muted: typeof legacy.muted === 'boolean' ? legacy.muted : DEFAULT_AUDIO_SETTINGS.muted,
      }
    }
  } catch {
    // Unreadable legacy settings are simply ignored.
  }

  return { ...DEFAULT_AUDIO_SETTINGS }
}

function persistAudioSettings(settings: AudioSettings): void {
  if (!canUseAudioSettingsStorage()) {
    return
  }

  try {
    window.localStorage.setItem(AUDIO_SETTINGS_STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Storage failures should not break gameplay.
  }
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') {
    return null
  }

  const browserWindow = window as BrowserWindowWithWebkitAudio
  return browserWindow.AudioContext ?? browserWindow.webkitAudioContext ?? null
}

function distanceToPath(point: Vector3Like, path: ReadonlyArray<Pick<Vector3Like, 'x' | 'z'>>): { distance: number; dx: number } {
  let best = Infinity
  let bestDx = 0
  for (let index = 0; index < path.length; index += 1) {
    const a = path[index]
    const b = path[Math.min(index + 1, path.length - 1)]
    const abx = b.x - a.x
    const abz = b.z - a.z
    const lengthSquared = abx * abx + abz * abz
    const t = lengthSquared > 0 ? Math.min(1, Math.max(0, ((point.x - a.x) * abx + (point.z - a.z) * abz) / lengthSquared)) : 0
    const cx = a.x + abx * t
    const cz = a.z + abz * t
    const distance = Math.hypot(cx - point.x, cz - point.z)
    if (distance < best) {
      best = distance
      bestDx = cx - point.x
    }
  }
  return { distance: best, dx: bestDx }
}

/**
 * Camp audio mixer. Three layers feed the master level:
 *
 *   ambience ─► ceiling ─► Ambience slider ─┐
 *   camp life ──────────────────────────────┴─► duck ─┐
 *   alerts ───────────────────────────────────────────┴─► master ─► speakers
 *
 * The ceiling is a limiter set from the quietest alert sting (`AMBIENCE_CEILING_DB`), so no
 * thunderclap or gust can crowd an alert whatever the weather and zoom.
 *
 * Levels come from `audioMix.ts`; this class only owns the WebAudio nodes. Nothing in here may
 * throw into the game loop: a browser with no audio simply stays silent.
 */
export class ClanAudioManager {
  private readonly activationTarget: HTMLElement
  private readonly settings: AudioSettings = loadAudioSettings()
  private readonly activationHandlers = new Map<string, EventListener>()
  private readonly buffers = new Map<SoundCueKey, Promise<AudioBuffer | null>>()
  private readonly lastPlayedBySource = new Map<string, number>()
  private readonly lastPlayedByKey = new Map<SoundCueKey, number>()
  private readonly activeAmbient = new Map<string, ActiveAmbientPlayback>()
  private readonly pendingAmbient = new Set<string>()
  private readonly ambientLevels = new Map<string, number>()
  private readonly ambientEmitters: readonly AmbientEmitterDefinition[]
  private readonly ambience: ClanAmbience | null
  private ambienceEngine: AmbienceEngine | null = null
  private readonly lifeVoices: ActiveLifeVoice[] = []
  private readonly alertGate = createAlertGateState()
  private readonly alertsPlayed: AlertStingKind[] = []
  private queuedAlert: AlertStingKind | null = null
  private queuedAlertTimer: number | null = null
  private nextVoiceId = 1
  private lastLifeDecision = ''
  private duckTarget = 1
  private disposed = false
  private audioContext: AudioContext | null = null
  private masterGain: GainNode | null = null
  private duckGain: GainNode | null = null
  private ambientGain: GainNode | null = null
  /** Where every ambience source plugs in: ahead of the ceiling and the Ambience slider. */
  private ambientInput: GainNode | null = null
  private ambientLimiter: DynamicsCompressorNode | null = null
  private lifeGain: GainNode | null = null
  private alertGain: GainNode | null = null
  private paused = false
  private activated = false
  private listenerPosition: Vector3Like = { x: 0, y: 0.8, z: 0 }
  private listenerView: ListenerView = { zoom: 0.58, minZoom: 0.15, maxZoom: 2.4, aspect: 1.6 }

  public constructor(activationTarget: HTMLElement, ambientEmitters: readonly AmbientEmitterDefinition[] = [], ambience: ClanAmbience | null = null) {
    this.activationTarget = activationTarget
    this.ambientEmitters = ambientEmitters
    this.ambience = ambience
    this.installActivationListeners()
  }

  public getSettings(): AudioSettings {
    return { ...this.settings }
  }

  public isActivated(): boolean {
    return this.activated
  }

  public updateSettings(next: Partial<AudioSettings>): AudioSettings {
    if (typeof next.masterVolume === 'number') {
      this.settings.masterVolume = clampUnit(next.masterVolume)
    }
    if (typeof next.ambientVolume === 'number') {
      this.settings.ambientVolume = clampUnit(next.ambientVolume)
    }
    if (typeof next.lifeVolume === 'number') {
      this.settings.lifeVolume = clampUnit(next.lifeVolume)
    }
    if (typeof next.alertsVolume === 'number') {
      this.settings.alertsVolume = clampUnit(next.alertsVolume)
    }
    if (typeof next.muted === 'boolean') {
      this.settings.muted = next.muted
    }

    persistAudioSettings(this.settings)
    this.applySettingsToNodes()
    return this.getSettings()
  }

  public setPaused(paused: boolean): void {
    this.paused = paused
    if (!this.audioContext) {
      return
    }

    if (paused) {
      void this.audioContext.suspend().catch(() => {})
      return
    }

    void this.resumeIfAllowed()
  }

  /** Where the camera is looking and how closely. Drives every positional and zoom-based level. */
  public updateListener(position: Vector3Like, view: ListenerView): void {
    this.listenerPosition = { x: position.x, y: position.y, z: position.z }
    this.listenerView = { ...view }
  }

  /** Routine simulation sounds. `selectedSourceId` is the cat the player has selected, if any. */
  public playCues(cues: SoundCue[], selectedSourceId: string | null = null): void {
    for (const cue of cues) {
      void this.playCue(cue, selectedSourceId).catch(() => {
        // A sound that cannot play must never interrupt the simulation frame.
      })
    }
  }

  /** An important event. Plays at a fixed level wherever the camera is and ducks everything else. */
  public playAlert(kind: AlertStingKind): void {
    try {
      this.requestAlert(kind)
    } catch {
      // Alerts are a courtesy; never let one break the frame.
    }
  }

  public updateAmbient(snapshot: SimulationSnapshot): void {
    if (!this.audioContext || !this.activated || this.paused) {
      return
    }

    const audible = !this.settings.muted && this.settings.masterVolume > 0 && this.settings.ambientVolume > 0
    try {
      this.ambienceEngine?.update({
        conditions: getAmbienceConditions(snapshot),
        position: this.listenerPosition,
        view: this.listenerView,
        audible,
      })
    } catch {
      // Ambience is decoration; it must never interrupt the frame.
    }

    for (const emitter of this.ambientEmitters) {
      const mix = this.resolveAmbientMix(emitter, audible ? getAmbientEmitterTargetGain(emitter, snapshot) : 0)
      this.ambientLevels.set(emitter.id, mix.gain)
      if (mix.gain <= 0 && !this.activeAmbient.has(emitter.id)) {
        // Do not fetch, decode or loop a bed that is silent (the storm on a clear day, a stream
        // on the far side of the territory).
        continue
      }

      void this.syncAmbientEmitter(emitter, mix.gain, mix.pan).catch(() => {
        this.pendingAmbient.delete(emitter.id)
      })
    }
  }

  /** Read-only view of the live mix, for the settings panel and automated checks. */
  public getDebugSnapshot(): AudioDebugSnapshot {
    const now = performance.now()
    return {
      contextState: this.audioContext?.state ?? null,
      lifeVoices: this.lifeVoices.filter((voice) => voice.endsAt > now).map((voice) => ({ key: voice.key, gain: voice.gain })),
      ambient: Object.fromEntries(this.ambientLevels),
      territory: this.ambienceEngine?.getDebugSnapshot() ?? null,
      duckTarget: this.duckTarget,
      ambienceLimiterReductionDb: this.ambientLimiter?.reduction ?? 0,
      alertsPlayed: [...this.alertsPlayed],
      queuedAlert: this.queuedAlert,
      lastLifeDecision: this.lastLifeDecision,
    }
  }

  public dispose(): void {
    this.disposed = true
    for (const [eventName, handler] of this.activationHandlers) {
      this.activationTarget.removeEventListener(eventName, handler)
    }
    this.activationHandlers.clear()
    if (this.queuedAlertTimer !== null) {
      window.clearTimeout(this.queuedAlertTimer)
      this.queuedAlertTimer = null
    }
    this.queuedAlert = null

    try {
      this.ambienceEngine?.dispose()
    } catch {
      // The context is gone; closing it below releases the rest.
    }
    this.ambienceEngine = null

    for (const id of [...this.activeAmbient.keys()]) {
      this.releaseAmbientPlayback(id)
    }
    for (const voice of this.lifeVoices) {
      try {
        voice.source.stop()
        voice.source.disconnect()
        voice.gainNode.disconnect()
      } catch {
        // Already finished.
      }
    }
    this.lifeVoices.length = 0
    this.pendingAmbient.clear()
    this.buffers.clear()

    if (this.audioContext) {
      void this.audioContext.close().catch(() => {})
      this.audioContext = null
      this.masterGain = null
      this.duckGain = null
      this.ambientGain = null
      this.ambientInput = null
      this.ambientLimiter = null
      this.lifeGain = null
      this.alertGain = null
    }
  }

  private installActivationListeners(): void {
    const activationEvents: Array<keyof HTMLElementEventMap> = ['pointerdown', 'keydown', 'touchstart']

    for (const eventName of activationEvents) {
      const handler: EventListener = () => {
        void this.ensureActivated().catch(() => {})
      }
      this.activationHandlers.set(eventName, handler)
      this.activationTarget.addEventListener(eventName, handler, { passive: true })
    }
  }

  private ensureNodes(context: AudioContext): void {
    if (this.masterGain) {
      return
    }

    this.masterGain = context.createGain()
    this.duckGain = context.createGain()
    this.ambientGain = context.createGain()
    this.lifeGain = context.createGain()
    this.alertGain = context.createGain()

    this.ambientInput = context.createGain()
    this.connectAmbienceCeiling(context, this.ambientInput, this.ambientGain)
    this.ambientGain.connect(this.duckGain)
    this.lifeGain.connect(this.duckGain)
    this.duckGain.connect(this.masterGain)
    this.alertGain.connect(this.masterGain)
    this.masterGain.connect(context.destination)
    if (this.ambience) {
      this.ambienceEngine = new AmbienceEngine(context, this.ambientInput, this.ambience)
    }
    this.applySettingsToNodes()
  }

  /**
   * Holds the ambience under its ceiling. Sounds below the ceiling pass unchanged; a browser
   * without a compressor simply gets the ambience unlimited, as before.
   */
  private connectAmbienceCeiling(context: AudioContext, input: GainNode, output: GainNode): void {
    try {
      const limiter = context.createDynamicsCompressor()
      limiter.threshold.value = AMBIENCE_CEILING_DB
      limiter.ratio.value = AMBIENCE_LIMITER.ratio
      limiter.knee.value = AMBIENCE_LIMITER.knee
      limiter.attack.value = AMBIENCE_LIMITER.attack
      limiter.release.value = AMBIENCE_LIMITER.release
      const trim = context.createGain()
      trim.gain.value = getLimiterMakeupTrim(AMBIENCE_CEILING_DB, AMBIENCE_LIMITER.ratio)
      input.connect(limiter)
      limiter.connect(trim)
      trim.connect(output)
      this.ambientLimiter = limiter
    } catch {
      this.ambientLimiter = null
      input.connect(output)
    }
  }

  private async playCue(cue: SoundCue, selectedSourceId: string | null): Promise<void> {
    if (!this.audioContext || !this.activated || this.paused || this.settings.muted || this.settings.lifeVolume <= 0) {
      return
    }

    const asset = SOUND_LIBRARY[cue.key]
    if (!asset || asset.channel !== 'effect') {
      return
    }

    // Level first: a sound that would be inaudible (far away, zoomed out) never costs a voice,
    // a decode or a rate-limit slot.
    const dx = cue.sourcePosition ? cue.sourcePosition.x - this.listenerPosition.x : 0
    const dz = cue.sourcePosition ? cue.sourcePosition.z - this.listenerPosition.z : 0
    const selected = Boolean(selectedSourceId && cue.sourceId === selectedSourceId)
    const baseGain = getLifeCueGain({
      distance: cue.sourcePosition ? Math.hypot(dx, dz) : undefined,
      view: this.listenerView,
      assetGain: asset.baseGain,
      cueGain: cue.gain,
      selected,
    })
    if (baseGain <= 0) {
      this.lastLifeDecision = `silent:${cue.key}`
      return
    }

    const now = performance.now()
    const sourceKey = `${cue.key}:${cue.sourceId ?? 'global'}`
    const sourceCooldownMs = Math.max(cue.cooldownMs ?? 0, asset.cooldownMs)
    const lastFromSource = this.lastPlayedBySource.get(sourceKey)
    const lastOfKey = this.lastPlayedByKey.get(cue.key)
    if ((lastFromSource !== undefined && now - lastFromSource < sourceCooldownMs) || (lastOfKey !== undefined && now - lastOfKey < (asset.minIntervalMs ?? 0))) {
      this.lastLifeDecision = `rate-limited:${cue.key}`
      return
    }

    const slot = resolveLifeVoiceSlot(this.lifeVoices, baseGain, now)
    if (slot === 'drop') {
      this.lastLifeDecision = `voice-cap:${cue.key}`
      return
    }

    // Claim the rate-limit slots before the first await so a burst of identical cues that
    // arrives while the clip is still decoding cannot all start at once when it resolves.
    this.lastPlayedBySource.set(sourceKey, now)
    this.lastPlayedByKey.set(cue.key, now)
    const buffer = await this.getBuffer(cue.key)
    if (!buffer || !this.audioContext || !this.lifeGain || this.paused || this.disposed) {
      return
    }

    const startedAt = performance.now()
    const liveSlot = resolveLifeVoiceSlot(this.lifeVoices, baseGain, startedAt)
    if (liveSlot === 'drop') {
      this.lastLifeDecision = `voice-cap:${cue.key}`
      return
    }
    if (liveSlot !== 'play') {
      this.stopLifeVoice(liveSlot.steal)
    }

    // Small random variation so a repeated clip does not sound like a machine.
    const gain = baseGain * (0.88 + Math.random() * 0.24)
    const context = this.audioContext
    const source = context.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = 0.94 + Math.random() * 0.12

    const duration = Math.min(buffer.duration, asset.maxDurationSeconds ?? buffer.duration)
    const offset = buffer.duration > duration * 2 ? Math.random() * (buffer.duration - duration) : 0
    const gainNode = context.createGain()
    const t0 = context.currentTime
    gainNode.gain.setValueAtTime(0, t0)
    gainNode.gain.linearRampToValueAtTime(gain, t0 + 0.04)
    gainNode.gain.setValueAtTime(gain, t0 + Math.max(0.05, duration - 0.28))
    gainNode.gain.linearRampToValueAtTime(0, t0 + duration)

    const stereoPanner = typeof context.createStereoPanner === 'function' ? context.createStereoPanner() : null
    if (stereoPanner) {
      stereoPanner.pan.value = cue.sourcePosition ? getStereoPan(dx, this.listenerView) : 0
      source.connect(stereoPanner)
      stereoPanner.connect(gainNode)
    } else {
      source.connect(gainNode)
    }
    gainNode.connect(this.lifeGain)

    const voice: ActiveLifeVoice = { id: this.nextVoiceId++, key: cue.key, gain: baseGain, endsAt: startedAt + duration * 1000, source, gainNode }
    this.lifeVoices.push(voice)
    this.lastLifeDecision = `played:${cue.key}@${baseGain.toFixed(3)}`
    source.addEventListener('ended', () => {
      source.disconnect()
      gainNode.disconnect()
      stereoPanner?.disconnect()
      const index = this.lifeVoices.indexOf(voice)
      if (index >= 0) {
        this.lifeVoices.splice(index, 1)
      }
    })
    source.start(0, offset, duration + 0.05)
  }

  private stopLifeVoice(id: number): void {
    const voice = this.lifeVoices.find((candidate) => candidate.id === id)
    if (!voice || !this.audioContext) {
      return
    }

    voice.endsAt = 0
    try {
      const now = this.audioContext.currentTime
      voice.gainNode.gain.cancelScheduledValues(now)
      voice.gainNode.gain.setTargetAtTime(0, now, 0.02)
      voice.source.stop(now + 0.09)
    } catch {
      // Already finished.
    }
  }

  private requestAlert(kind: AlertStingKind): void {
    if (!this.audioContext || !this.alertGain || !this.activated || this.paused || this.disposed) {
      return
    }

    const now = performance.now()
    const decision = resolveAlertGate(this.alertGate, kind, now)
    if (decision === 'drop') {
      return
    }

    if (decision === 'queue') {
      // One slot: the most recent urgent sting waits for the current one to finish.
      this.queuedAlert = kind
      if (this.queuedAlertTimer === null) {
        const wait = Math.max(60, this.alertGate.lastStartedAt + 1300 - now)
        this.queuedAlertTimer = window.setTimeout(() => {
          this.queuedAlertTimer = null
          const queued = this.queuedAlert
          this.queuedAlert = null
          if (queued) {
            this.playAlert(queued)
          }
        }, wait)
      }
      return
    }

    this.startSting(kind, now)
  }

  private startSting(kind: AlertStingKind, now: number): void {
    const context = this.audioContext
    if (!context || !this.alertGain) {
      return
    }

    const tone = ALERT_STING_TONE[kind]
    this.alertGate.lastStartedAt = now
    this.alertGate.lastTone = tone
    this.alertGate.lastByKind[kind] = now
    this.alertsPlayed.push(kind)
    if (this.alertsPlayed.length > 24) {
      this.alertsPlayed.shift()
    }

    const level = ALERT_LEVELS[tone]
    const t0 = context.currentTime + 0.02
    for (const note of ALERT_STINGS[kind]) {
      const oscillator = context.createOscillator()
      oscillator.type = note.wave
      oscillator.frequency.setValueAtTime(note.frequency, t0 + note.at)
      if (note.glideTo) {
        oscillator.frequency.exponentialRampToValueAtTime(note.glideTo, t0 + note.at + note.duration)
      }

      // Sawtooth notes are softened so even the urgent stings stay gentle.
      const filter = context.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = note.wave === 'sawtooth' ? 1400 : 3200

      const envelope = context.createGain()
      const peak = level * note.level * ALERT_STING_GAIN
      envelope.gain.setValueAtTime(0.0001, t0 + note.at)
      envelope.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + note.at + 0.025)
      envelope.gain.exponentialRampToValueAtTime(0.0001, t0 + note.at + note.duration)

      oscillator.connect(filter)
      filter.connect(envelope)
      envelope.connect(this.alertGain)
      oscillator.addEventListener('ended', () => {
        oscillator.disconnect()
        filter.disconnect()
        envelope.disconnect()
      })
      oscillator.start(t0 + note.at)
      oscillator.stop(t0 + note.at + note.duration + 0.05)
    }

    if (kind === 'raid') {
      void this.layerAlertSample('fx-hiss', 0.3, 1.1).catch(() => {})
    }

    this.duck(ALERT_DUCK_GAIN[tone], Math.max(ALERT_DUCK_HOLD_SECONDS, getStingDuration(kind) + 0.3))
  }

  /** A real sample under a synthesised sting (the hiss under a raid), on the alert layer. */
  private async layerAlertSample(key: SoundCueKey, gain: number, seconds: number): Promise<void> {
    const buffer = await this.getBuffer(key)
    if (!buffer || !this.audioContext || !this.alertGain || this.paused || this.disposed) {
      return
    }

    const context = this.audioContext
    const source = context.createBufferSource()
    source.buffer = buffer
    const gainNode = context.createGain()
    const t0 = context.currentTime
    const duration = Math.min(seconds, buffer.duration)
    gainNode.gain.setValueAtTime(gain, t0)
    gainNode.gain.setValueAtTime(gain, t0 + Math.max(0.05, duration - 0.3))
    gainNode.gain.linearRampToValueAtTime(0, t0 + duration)
    source.connect(gainNode)
    gainNode.connect(this.alertGain)
    source.addEventListener('ended', () => {
      source.disconnect()
      gainNode.disconnect()
    })
    source.start(0, 0, duration + 0.05)
  }

  private duck(targetGain: number, holdSeconds: number): void {
    if (!this.audioContext || !this.duckGain) {
      return
    }

    const now = this.audioContext.currentTime
    this.duckTarget = targetGain
    this.duckGain.gain.cancelScheduledValues(now)
    this.duckGain.gain.setTargetAtTime(targetGain, now, 0.03)
    this.duckGain.gain.setTargetAtTime(1, now + holdSeconds, 0.22)
    window.setTimeout(() => {
      this.duckTarget = 1
    }, holdSeconds * 1000)
  }

  private resolveAmbientMix(emitter: AmbientEmitterDefinition, eventGain: number): { gain: number; pan: number } {
    const asset = SOUND_LIBRARY[emitter.key]
    let positional = 1
    let pan = 0
    if (!emitter.followListener && emitter.position) {
      const nearest = emitter.path && emitter.path.length > 0
        ? distanceToPath(this.listenerPosition, emitter.path)
        : {
            distance: Math.hypot(emitter.position.x - this.listenerPosition.x, emitter.position.z - this.listenerPosition.z),
            dx: emitter.position.x - this.listenerPosition.x,
          }
      positional = getAmbientEmitterDistanceGain(nearest.distance, emitter.nearDistance ?? 6, emitter.farDistance ?? 30)
      pan = getStereoPan(nearest.dx, this.listenerView) * 0.6
    }

    // The storm is weather, not a place: it does not thin out when the camera pulls back.
    const zoomGain = emitter.key === 'ambient-thunderstorm' ? 1 : getAmbientZoomGain(this.listenerView)
    const gain = AMBIENT_BUS_TRIM * asset.baseGain * eventGain * positional * zoomGain
    return { gain: gain < 0.003 ? 0 : gain, pan }
  }

  private async syncAmbientEmitter(emitter: AmbientEmitterDefinition, gain: number, pan: number): Promise<void> {
    const asset = SOUND_LIBRARY[emitter.key]
    if (!this.audioContext || !this.ambientGain || !asset || asset.channel !== 'ambient') {
      return
    }

    let playback = this.activeAmbient.get(emitter.id)
    if (!playback) {
      // This runs every frame. Without the pending guard, every frame that passes while the clip
      // downloads and decodes would start its own looping source once the buffer resolves, and
      // all but the last would loop forever at zero gain.
      if (this.pendingAmbient.has(emitter.id)) {
        return
      }

      this.pendingAmbient.add(emitter.id)
      let buffer: AudioBuffer | null
      try {
        buffer = await this.getBuffer(emitter.key)
      } finally {
        this.pendingAmbient.delete(emitter.id)
      }
      if (!buffer || !this.audioContext || !this.ambientGain || this.disposed || this.activeAmbient.has(emitter.id)) {
        return
      }

      const source = this.audioContext.createBufferSource()
      source.buffer = buffer
      const bounds = getLoopBounds(buffer, LOOP_CROSSFADE_SECONDS, LOOP_TRIM_SECONDS, asset.silentTailSeconds)
      source.loop = asset.loop
      source.loopStart = bounds.start
      source.loopEnd = bounds.end
      source.playbackRate.value = emitter.playbackRate ?? 1

      const gainNode = this.audioContext.createGain()
      gainNode.gain.value = 0
      const stereoPanner = typeof this.audioContext.createStereoPanner === 'function' ? this.audioContext.createStereoPanner() : null
      if (stereoPanner) {
        source.connect(stereoPanner)
        stereoPanner.connect(gainNode)
      } else {
        source.connect(gainNode)
      }
      gainNode.connect(this.ambientInput ?? this.ambientGain)
      source.start(0, bounds.start + ((emitter.startOffsetSeconds ?? 0) % Math.max(bounds.end - bounds.start, 0.001)))
      playback = { source, gainNode, stereoPanner, silentSince: null }
      this.activeAmbient.set(emitter.id, playback)
    }

    const now = this.audioContext.currentTime
    if (gain > 0) {
      playback.silentSince = null
    } else if (playback.silentSince === null) {
      playback.silentSince = now
    } else if (now - playback.silentSince > AMBIENT_IDLE_RELEASE_SECONDS) {
      this.releaseAmbientPlayback(emitter.id)
      return
    }

    // Slow time constant: beds drift in and out (a storm arriving, the camera leaving a stream).
    playback.gainNode.gain.setTargetAtTime(gain, this.audioContext.currentTime, 0.6)
    if (playback.stereoPanner) {
      playback.stereoPanner.pan.setTargetAtTime(pan, this.audioContext.currentTime, 0.3)
    }
  }

  private releaseAmbientPlayback(id: string): void {
    const playback = this.activeAmbient.get(id)
    this.activeAmbient.delete(id)
    try {
      playback?.source.stop()
      playback?.source.disconnect()
      playback?.gainNode.disconnect()
      playback?.stereoPanner?.disconnect()
    } catch {
      // Already stopped or the context is gone; nothing left to release.
    }
  }

  private async getBuffer(key: SoundCueKey): Promise<AudioBuffer | null> {
    const existing = this.buffers.get(key)
    if (existing) {
      return existing
    }

    const loadPromise = this.loadBuffer(key)
    this.buffers.set(key, loadPromise)
    return loadPromise
  }

  private async loadBuffer(key: SoundCueKey): Promise<AudioBuffer | null> {
    const asset = SOUND_LIBRARY[key]
    if (!asset || !this.audioContext) {
      return null
    }

    try {
      const response = await fetch(asset.url)
      if (!response.ok) {
        return null
      }

      const arrayBuffer = await response.arrayBuffer()
      const buffer = await this.audioContext.decodeAudioData(arrayBuffer)
      if (asset.loop) {
        foldLoopEnds(buffer, LOOP_CROSSFADE_SECONDS, LOOP_TRIM_SECONDS, asset.silentTailSeconds)
      }
      return buffer
    } catch {
      return null
    }
  }

  private applySettingsToNodes(): void {
    const mutedScale = this.settings.muted ? 0 : 1
    if (this.masterGain) {
      this.masterGain.gain.value = this.settings.masterVolume * mutedScale
    }
    if (this.ambientGain) {
      this.ambientGain.gain.value = this.settings.ambientVolume
    }
    if (this.lifeGain) {
      this.lifeGain.gain.value = this.settings.lifeVolume
    }
    if (this.alertGain) {
      this.alertGain.gain.value = this.settings.alertsVolume
    }
  }

  private async ensureActivated(): Promise<void> {
    const AudioContextConstructor = getAudioContextConstructor()
    if (!AudioContextConstructor || this.disposed) {
      return
    }

    if (!this.audioContext) {
      try {
        this.audioContext = new AudioContextConstructor()
        this.ensureNodes(this.audioContext)
      } catch {
        // No audio device, or the browser refused another context: stay silent and keep playing.
        this.audioContext = null
        this.masterGain = null
        this.duckGain = null
        this.ambientGain = null
      this.ambientInput = null
      this.ambientLimiter = null
        this.lifeGain = null
        this.alertGain = null
        return
      }
    }

    this.activated = true
    await this.resumeIfAllowed()

    for (const [eventName, handler] of this.activationHandlers) {
      this.activationTarget.removeEventListener(eventName, handler)
    }
    this.activationHandlers.clear()
  }

  private async resumeIfAllowed(): Promise<void> {
    if (!this.audioContext || this.paused) {
      return
    }

    if (this.audioContext.state !== 'running') {
      await this.audioContext.resume().catch(() => {})
    }
  }
}
