import { MathUtils } from 'three'
import type { SimulationSnapshot, SoundCue, SoundCueKey, Vector3Like } from '../types'
import { RIVERCLAN_AMBIENT_EMITTERS, SOUND_LIBRARY, getAmbientEmitterTargetGain } from './soundLibrary'

export interface AudioSettings {
  masterVolume: number
  ambientVolume: number
  effectsVolume: number
  muted: boolean
}

const AUDIO_SETTINGS_STORAGE_KEY = 'iso-cats:audio-settings:v1'

const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  masterVolume: 0.8,
  ambientVolume: 0.72,
  effectsVolume: 0.84,
  muted: false,
}

const ORTHOGRAPHIC_BASE_HALF_HEIGHT = 12

interface ActiveAmbientPlayback {
  source: AudioBufferSourceNode
  gainNode: GainNode
  stereoPanner: StereoPannerNode | null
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

function isPersistedAudioSettings(value: unknown): value is Partial<AudioSettings> {
  if (!value || typeof value !== 'object') {
    return false
  }

  const candidate = value as Partial<AudioSettings>
  return (
    (typeof candidate.masterVolume === 'undefined' || typeof candidate.masterVolume === 'number') &&
    (typeof candidate.ambientVolume === 'undefined' || typeof candidate.ambientVolume === 'number') &&
    (typeof candidate.effectsVolume === 'undefined' || typeof candidate.effectsVolume === 'number') &&
    (typeof candidate.muted === 'undefined' || typeof candidate.muted === 'boolean')
  )
}

function loadAudioSettings(): AudioSettings {
  if (!canUseAudioSettingsStorage()) {
    return { ...DEFAULT_AUDIO_SETTINGS }
  }

  try {
    const serialized = window.localStorage.getItem(AUDIO_SETTINGS_STORAGE_KEY)
    if (!serialized) {
      return { ...DEFAULT_AUDIO_SETTINGS }
    }

    const parsed = JSON.parse(serialized)
    if (!isPersistedAudioSettings(parsed)) {
      return { ...DEFAULT_AUDIO_SETTINGS }
    }

    return {
      masterVolume: clampUnit(parsed.masterVolume ?? DEFAULT_AUDIO_SETTINGS.masterVolume),
      ambientVolume: clampUnit(parsed.ambientVolume ?? DEFAULT_AUDIO_SETTINGS.ambientVolume),
      effectsVolume: clampUnit(parsed.effectsVolume ?? DEFAULT_AUDIO_SETTINGS.effectsVolume),
      muted: parsed.muted ?? DEFAULT_AUDIO_SETTINGS.muted,
    }
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS }
  }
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

function setAudioListenerPosition(listener: AudioListener, position: Vector3Like): void {
  if ('positionX' in listener && listener.positionX && listener.positionY && listener.positionZ) {
    listener.positionX.value = position.x
    listener.positionY.value = position.y
    listener.positionZ.value = position.z
    return
  }

  listener.setPosition(position.x, position.y, position.z)
}

export class ClanAudioManager {
  private readonly activationTarget: HTMLElement
  private readonly settings: AudioSettings = loadAudioSettings()
  private readonly activationHandlers = new Map<string, EventListener>()
  private readonly buffers = new Map<SoundCueKey, Promise<AudioBuffer | null>>()
  private readonly lastPlayedAt = new Map<string, number>()
  private readonly activeAmbient = new Map<string, ActiveAmbientPlayback>()
  private audioContext: AudioContext | null = null
  private masterGain: GainNode | null = null
  private ambientGain: GainNode | null = null
  private effectsGain: GainNode | null = null
  private paused = false
  private activated = false
  private listenerPosition: Vector3Like = { x: 0, y: 0.8, z: 0 }
  private listenerZoom = 0.2
  private listenerAspect = 1

  public constructor(activationTarget: HTMLElement) {
    this.activationTarget = activationTarget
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
    if (typeof next.effectsVolume === 'number') {
      this.settings.effectsVolume = clampUnit(next.effectsVolume)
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

  public updateListener(position: Vector3Like, cameraZoom: number, aspectRatio = 1): void {
    this.listenerPosition = { x: position.x, y: position.y, z: position.z }
    this.listenerZoom = cameraZoom
    this.listenerAspect = Math.max(0.5, aspectRatio)

    if (!this.audioContext) {
      return
    }

    setAudioListenerPosition(this.audioContext.listener, this.listenerPosition)
  }

  public playCues(cues: SoundCue[]): void {
    for (const cue of cues) {
      void this.playCue(cue)
    }
  }

  public updateAmbient(snapshot: SimulationSnapshot): void {
    if (!this.audioContext || !this.activated || this.paused) {
      return
    }

    for (const emitter of RIVERCLAN_AMBIENT_EMITTERS) {
      const targetGain = getAmbientEmitterTargetGain(emitter, snapshot)
      void this.syncAmbientEmitter(
        emitter.id,
        emitter.key,
        targetGain,
        emitter.position,
        emitter.followListener ?? false,
        emitter.playbackRate ?? 1,
        emitter.startOffsetSeconds ?? 0,
      )
    }
  }

  public dispose(): void {
    for (const [eventName, handler] of this.activationHandlers) {
      this.activationTarget.removeEventListener(eventName, handler)
    }
    this.activationHandlers.clear()

    for (const playback of this.activeAmbient.values()) {
      playback.source.stop()
    }
    this.activeAmbient.clear()

    if (this.audioContext) {
      void this.audioContext.close().catch(() => {})
      this.audioContext = null
      this.masterGain = null
      this.ambientGain = null
      this.effectsGain = null
    }
  }

  private installActivationListeners(): void {
    const activationEvents: Array<keyof HTMLElementEventMap> = ['pointerdown', 'keydown', 'touchstart']

    for (const eventName of activationEvents) {
      const handler: EventListener = () => {
        void this.ensureActivated()
      }
      this.activationHandlers.set(eventName, handler)
      this.activationTarget.addEventListener(eventName, handler, { passive: true })
    }
  }

  private ensureNodes(context: AudioContext): void {
    if (this.masterGain && this.ambientGain && this.effectsGain) {
      return
    }

    this.masterGain = context.createGain()
    this.ambientGain = context.createGain()
    this.effectsGain = context.createGain()

    this.ambientGain.connect(this.masterGain)
    this.effectsGain.connect(this.masterGain)
    this.masterGain.connect(context.destination)
    setAudioListenerPosition(context.listener, this.listenerPosition)
    this.applySettingsToNodes()
  }

  private async playCue(cue: SoundCue): Promise<void> {
    if (!this.audioContext || !this.activated || this.paused) {
      return
    }

    const asset = SOUND_LIBRARY[cue.key]
    if (!asset || asset.channel !== 'effect') {
      return
    }

    const dedupeKey = `${cue.key}:${cue.sourceId ?? 'global'}`
    const now = performance.now()
    const cooldownMs = cue.cooldownMs ?? asset.cooldownMs
    const lastPlayed = this.lastPlayedAt.get(dedupeKey)
    if (lastPlayed && now - lastPlayed < cooldownMs) {
      return
    }

    const buffer = await this.getBuffer(cue.key)
    if (!buffer || !this.audioContext || !this.effectsGain) {
      return
    }

    const source = this.audioContext.createBufferSource()
    source.buffer = buffer

    const gainNode = this.audioContext.createGain()
    const stereoPanner = typeof this.audioContext.createStereoPanner === 'function' ? this.audioContext.createStereoPanner() : null
    const spatial = cue.sourcePosition ? this.resolveSpatialMix(cue.sourcePosition, asset.minDistance, asset.maxDistance) : { pan: 0, gain: 1 }
    const cueGain = asset.baseGain * (cue.gain ?? 1) * spatial.gain
    if (cueGain <= 0.01) {
      return
    }

    gainNode.gain.value = cueGain
    if (stereoPanner) {
      stereoPanner.pan.value = spatial.pan
      source.connect(stereoPanner)
      stereoPanner.connect(gainNode)
    } else {
      source.connect(gainNode)
    }
    gainNode.connect(this.effectsGain)
    source.start()
    source.addEventListener('ended', () => {
      gainNode.disconnect()
      stereoPanner?.disconnect()
    })
    this.lastPlayedAt.set(dedupeKey, now)
  }

  private async syncAmbientEmitter(
    emitterId: string,
    key: Extract<SoundCueKey, 'ambient-river-base' | 'ambient-thunderstorm'>,
    targetGain: number,
    position: Vector3Like | undefined,
    followListener: boolean,
    playbackRate: number,
    startOffsetSeconds: number,
  ): Promise<void> {
    const asset = SOUND_LIBRARY[key]
    if (!this.audioContext || !this.ambientGain || !asset || asset.channel !== 'ambient') {
      return
    }

    let playback = this.activeAmbient.get(emitterId)
    if (!playback) {
      const buffer = await this.getBuffer(key)
      if (!buffer || !this.audioContext || !this.ambientGain) {
        return
      }

      const source = this.audioContext.createBufferSource()
      source.buffer = buffer
      source.loop = asset.loop
      source.playbackRate.value = playbackRate

      const gainNode = this.audioContext.createGain()
      gainNode.gain.value = 0
      const stereoPanner = typeof this.audioContext.createStereoPanner === 'function' ? this.audioContext.createStereoPanner() : null
      if (stereoPanner) {
        source.connect(stereoPanner)
        stereoPanner.connect(gainNode)
      } else {
        source.connect(gainNode)
      }
      gainNode.connect(this.ambientGain)
      source.start(0, startOffsetSeconds)
      playback = { source, gainNode, stereoPanner }
      this.activeAmbient.set(emitterId, playback)
    }

    const spatial = followListener || !position ? { pan: 0, gain: 1 } : this.resolveSpatialMix(position, asset.minDistance, asset.maxDistance)
    const finalGain = asset.baseGain * targetGain * spatial.gain
    playback.gainNode.gain.setTargetAtTime(finalGain, this.audioContext.currentTime, 0.22)
    if (playback.stereoPanner) {
      playback.stereoPanner.pan.setTargetAtTime(spatial.pan, this.audioContext.currentTime, 0.18)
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
      return await this.audioContext.decodeAudioData(arrayBuffer)
    } catch {
      return null
    }
  }

  private resolveSpatialMix(sourcePosition: Vector3Like, minDistance = 1, maxDistance = 24): { pan: number; gain: number } {
    const dx = sourcePosition.x - this.listenerPosition.x
    const dz = sourcePosition.z - this.listenerPosition.z
    const distance = Math.hypot(dx, dz) / Math.max(this.listenerZoom, 0.12)
    const clampedMaxDistance = Math.max(maxDistance, minDistance + 0.01)
    const normalizedDistance = MathUtils.clamp((distance - minDistance) / (clampedMaxDistance - minDistance), 0, 1)
    const gain = 1 - normalizedDistance * normalizedDistance
    const visibleHalfWidth = ORTHOGRAPHIC_BASE_HALF_HEIGHT * this.listenerAspect / Math.max(this.listenerZoom, 0.12)
    const pan = MathUtils.clamp(dx / Math.max(visibleHalfWidth * 0.9, 1), -1, 1)
    return { pan, gain }
  }

  private applySettingsToNodes(): void {
    const mutedScale = this.settings.muted ? 0 : 1
    if (this.masterGain) {
      this.masterGain.gain.value = this.settings.masterVolume * mutedScale
    }
    if (this.ambientGain) {
      this.ambientGain.gain.value = this.settings.ambientVolume
    }
    if (this.effectsGain) {
      this.effectsGain.gain.value = this.settings.effectsVolume
    }
  }

  private async ensureActivated(): Promise<void> {
    const AudioContextConstructor = getAudioContextConstructor()
    if (!AudioContextConstructor) {
      return
    }

    if (!this.audioContext) {
      this.audioContext = new AudioContextConstructor()
      this.ensureNodes(this.audioContext)
    }

    this.activated = true
    setAudioListenerPosition(this.audioContext.listener, this.listenerPosition)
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