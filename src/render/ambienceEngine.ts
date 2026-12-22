import type { Vector3Like } from '../types'
import {
  MAX_CALL_VOICES,
  MIN_CALL_GAP_SECONDS,
  composeCall,
  getBedLevel,
  getCallActivity,
  getCallDuration,
  getNextCallGapSeconds,
  type AmbienceBed,
  type AmbienceCall,
  type AmbienceConditions,
  type AmbienceFeature,
  type AmbiencePoint,
  type CallKind,
  type CallScore,
  type ClanAmbience,
} from './ambience'
import { AMBIENT_BUS_TRIM, getAmbientEmitterDistanceGain, getAmbientZoomGain, getStereoPan, type ListenerView } from './audioMix'

const NOISE_SECONDS = 13
const NOISE_CROSSFADE_SECONDS = 1
/** Nothing in the beds sits above 8 kHz, so half rate halves the memory and the build time. */
const NOISE_SAMPLE_RATE = 22050
const UPDATE_INTERVAL_SECONDS = 0.25
const SILENT_GAIN = 0.0004
/** A bed that has been silent this long is stopped and released. */
const IDLE_RELEASE_SECONDS = 6

interface ActiveBed {
  sources: AudioBufferSourceNode[]
  filters: BiquadFilterNode[]
  gain: GainNode
  panner: StereoPannerNode
  nodes: AudioNode[]
  target: number
  silentSince: number | null
}

interface ActiveCall {
  stop: () => void
}

export interface AmbienceFrame {
  conditions: AmbienceConditions
  position: Vector3Like
  view: ListenerView
  /** False when the player cannot hear ambience at all (muted, slider at zero). */
  audible: boolean
}

export interface LoopBounds {
  readonly start: number
  readonly end: number
}

/** The part of a clip that loops, in seconds, once `foldLoopEnds` has prepared it. */
export function getLoopBounds(buffer: AudioBuffer, crossfadeSeconds: number, trimSeconds = 0, trimEndSeconds = trimSeconds): LoopBounds {
  const end = buffer.duration - trimEndSeconds - crossfadeSeconds
  return end - trimSeconds > crossfadeSeconds ? { start: trimSeconds, end } : { start: 0, end: buffer.duration }
}

/**
 * Folds the end of a clip into its start with an equal-power crossfade, in place, so looping
 * between `getLoopBounds` has no click or gap. `trimSeconds` skips the silent padding that MP3
 * decoding can leave at each end; `trimEndSeconds` overrides it for a clip with a longer dead tail.
 */
export function foldLoopEnds(buffer: AudioBuffer, crossfadeSeconds: number, trimSeconds = 0, trimEndSeconds = trimSeconds): void {
  const bounds = getLoopBounds(buffer, crossfadeSeconds, trimSeconds, trimEndSeconds)
  if (bounds.end === buffer.duration) {
    return
  }

  const start = Math.round(bounds.start * buffer.sampleRate)
  const end = Math.round(bounds.end * buffer.sampleRate)
  const fade = Math.floor(crossfadeSeconds * buffer.sampleRate)
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    const data = buffer.getChannelData(channel)
    for (let index = 0; index < fade && end + index < data.length; index += 1) {
      const angle = (index / fade) * Math.PI * 0.5
      data[start + index] = data[start + index] * Math.sin(angle) + data[end + index] * Math.cos(angle)
    }
  }
}

/** Pink noise: the raw material for wind, leaves, water and distant engines. */
function createNoise(context: BaseAudioContext, random: () => number): AudioBuffer {
  const buffer = context.createBuffer(1, (NOISE_SECONDS + NOISE_CROSSFADE_SECONDS) * NOISE_SAMPLE_RATE, NOISE_SAMPLE_RATE)
  const data = buffer.getChannelData(0)
  let low = 0
  let mid = 0
  let high = 0
  for (let index = 0; index < data.length; index += 1) {
    const white = random() * 2 - 1
    low = 0.99765 * low + white * 0.099046
    mid = 0.963 * mid + white * 0.2965164
    high = 0.57 * high + white * 1.0526913
    data[index] = (low + mid + high + white * 0.1848) * 0.18
  }
  foldLoopEnds(buffer, NOISE_CROSSFADE_SECONDS)
  return buffer
}

/**
 * Plays one territory's synthesised ambience into `output`. Owns every node it makes: `dispose`
 * stops and disconnects all of them. Works on any BaseAudioContext, so the same code can be
 * rendered offline and measured.
 */
export class AmbienceEngine {
  private readonly context: BaseAudioContext
  private readonly output: AudioNode
  private readonly ambience: ClanAmbience
  private readonly random: () => number
  private readonly beds = new Map<string, ActiveBed>()
  private readonly nextCallAt = new Map<string, number>()
  private readonly activeCalls = new Set<ActiveCall>()
  private readonly echoNodes: AudioNode[] = []
  private readonly playedCalls: Array<{ kind: CallKind; at: number }> = []
  private noise: AudioBuffer | null = null
  private echoInput: GainNode | null = null
  private gust = 0.4
  private nextGustAt = 0
  private nextUpdateAt = 0
  private lastCallAt = -Infinity
  private disposed = false

  public constructor(context: BaseAudioContext, output: AudioNode, ambience: ClanAmbience, random: () => number = Math.random) {
    this.context = context
    this.output = output
    this.ambience = ambience
    this.random = random
  }

  /** Safe to call every frame; it only does work a few times a second. */
  public update(frame: AmbienceFrame): void {
    const now = this.context.currentTime
    if (this.disposed || now < this.nextUpdateAt) {
      return
    }
    this.nextUpdateAt = now + UPDATE_INTERVAL_SECONDS

    if (now >= this.nextGustAt) {
      const [shortest, longest] = this.ambience.gustGapSeconds
      this.nextGustAt = now + shortest + (longest - shortest) * this.random()
      // Mostly gentle, now and then a proper gust.
      this.gust = Math.pow(this.random(), 1.5)
    }

    const mix = frame.audible ? this.ambience.level * AMBIENT_BUS_TRIM * getAmbientZoomGain(frame.view) : 0
    for (const bed of this.ambience.beds) {
      this.updateBed(bed, frame, mix, now)
    }
    for (const call of this.ambience.calls) {
      this.updateCall(call, frame, mix, now)
    }
  }

  public getDebugSnapshot(): { beds: Record<string, number>; activeCalls: number; played: ReadonlyArray<{ kind: CallKind; at: number }> } {
    return {
      beds: Object.fromEntries([...this.beds].map(([id, bed]) => [id, bed.target])),
      activeCalls: this.activeCalls.size,
      played: [...this.playedCalls],
    }
  }

  public dispose(): void {
    this.disposed = true
    for (const id of [...this.beds.keys()]) {
      this.releaseBed(id)
    }
    for (const call of [...this.activeCalls]) {
      call.stop()
    }
    for (const node of this.echoNodes) {
      node.disconnect()
    }
    this.echoNodes.length = 0
    this.echoInput = null
    this.noise = null
  }

  private updateBed(bed: AmbienceBed, frame: AmbienceFrame, mix: number, now: number): void {
    const place = bed.feature ? this.locateNearest(bed.feature, frame) : null
    const target = mix * getBedLevel(bed, frame.conditions, this.gust) * (place?.gain ?? 1)
    const existing = this.beds.get(bed.id)
    if (target < SILENT_GAIN) {
      if (!existing) {
        return
      }
      if (existing.silentSince === null) {
        existing.silentSince = now
        existing.target = 0
        existing.gain.gain.setTargetAtTime(0, now, 0.8)
      } else if (now - existing.silentSince > IDLE_RELEASE_SECONDS) {
        this.releaseBed(bed.id)
      }
      return
    }

    const active = existing ?? this.startBed(bed, now)
    active.silentSince = null
    if (place) {
      active.panner.pan.setTargetAtTime(place.pan * 0.6, now, 0.4)
    }
    if (Math.abs(target - active.target) <= active.target * 0.02) {
      return
    }

    active.target = target
    // Wind rises and falls over seconds, never as a step.
    active.gain.gain.setTargetAtTime(target, now, 1.3)
    bed.filters.forEach((filter, index) => {
      if (filter.gustSweep) {
        active.filters[index].frequency.setTargetAtTime(filter.frequency * (1 + filter.gustSweep * this.gust), now, 1.6)
      }
    })
  }

  private startBed(bed: AmbienceBed, now: number): ActiveBed {
    const filters = bed.filters.map((definition) => {
      const filter = this.context.createBiquadFilter()
      filter.type = definition.type
      filter.frequency.value = definition.frequency
      filter.Q.value = definition.q
      return filter
    })
    const gain = this.context.createGain()
    gain.gain.value = 0
    const panner = this.context.createStereoPanner()
    const nodes: AudioNode[] = [...filters, gain, panner]

    // Two copies of the noise at unrelated speeds: the pair does not repeat for many minutes.
    const sources = [0.83 + this.random() * 0.06, 1.03 + this.random() * 0.06].map((rate) => {
      const source = this.createNoiseSource()
      source.playbackRate.value = rate
      source.connect(filters[0])
      source.start(now, this.random() * source.loopEnd)
      return source
    })
    for (let index = 1; index < filters.length; index += 1) {
      filters[index - 1].connect(filters[index])
    }
    filters[filters.length - 1].connect(gain)
    gain.connect(panner)
    panner.connect(this.output)
    if (bed.echo) {
      nodes.push(this.sendToEcho(panner, bed.echo))
    }

    const active: ActiveBed = { sources, filters, gain, panner, nodes, target: 0, silentSince: null }
    this.beds.set(bed.id, active)
    return active
  }

  private releaseBed(id: string): void {
    const bed = this.beds.get(id)
    if (!bed) {
      return
    }
    this.beds.delete(id)
    for (const source of bed.sources) {
      source.stop()
      source.disconnect()
    }
    for (const node of bed.nodes) {
      node.disconnect()
    }
  }

  private updateCall(call: AmbienceCall, frame: AmbienceFrame, mix: number, now: number): void {
    const activity = mix > 0 ? getCallActivity(call, frame.conditions) : 0
    if (activity <= 0) {
      this.nextCallAt.delete(call.id)
      return
    }

    const dueAt = this.nextCallAt.get(call.id)
    if (dueAt === undefined) {
      // First wait is random too, so arriving in camp does not set every creature off at once.
      this.nextCallAt.set(call.id, now + getNextCallGapSeconds(call, activity, this.random) * (0.3 + this.random() * 0.7))
      return
    }
    if (now < dueAt) {
      return
    }
    if (now - this.lastCallAt < MIN_CALL_GAP_SECONDS || this.activeCalls.size >= MAX_CALL_VOICES) {
      this.nextCallAt.set(call.id, now + 2 + this.random() * 6)
      return
    }

    this.nextCallAt.set(call.id, now + getNextCallGapSeconds(call, activity, this.random))
    const place = call.feature ? this.locateAny(call.feature, frame) : { gain: 0.55 + this.random() * 0.45, pan: this.random() * 1.2 - 0.6 }
    const gain = mix * call.level * (place?.gain ?? 0)
    if (!place || gain < SILENT_GAIN) {
      return
    }

    this.lastCallAt = now
    this.playedCalls.push({ kind: call.kind, at: now })
    if (this.playedCalls.length > 64) {
      this.playedCalls.shift()
    }
    this.playCall(composeCall(call.kind, this.random), gain, place.pan, call.echo ?? 0, now + 0.05)
  }

  private playCall(score: CallScore, gain: number, pan: number, echo: number, startsAt: number): void {
    const endsAt = startsAt + getCallDuration(score) + 0.05
    const filter = this.context.createBiquadFilter()
    const envelope = this.context.createGain()
    envelope.gain.value = 0
    const panner = this.context.createStereoPanner()
    panner.pan.value = pan
    const nodes: AudioNode[] = [filter, envelope, panner]
    const sources: AudioScheduledSourceNode[] = []
    let source: AudioScheduledSourceNode

    if (score.voice === 'noise') {
      source = this.createNoiseSource()
      const peakAt = startsAt + score.peakAt
      filter.type = 'lowpass'
      filter.frequency.setValueAtTime(score.frequency, startsAt)
      filter.frequency.linearRampToValueAtTime(score.peakFrequency, peakAt)
      filter.frequency.linearRampToValueAtTime(score.frequency, startsAt + score.duration)
      // Squared swell: a long approach, a short pass, a long fade.
      const curve = Float32Array.from({ length: 33 }, (_, index) => {
        const time = (index / 32) * score.duration
        const rise = time < score.peakAt ? time / score.peakAt : (score.duration - time) / (score.duration - score.peakAt)
        return gain * rise * rise
      })
      envelope.gain.setValueCurveAtTime(curve, startsAt, score.duration)
      panner.pan.setValueAtTime(pan - 0.3, startsAt)
      panner.pan.linearRampToValueAtTime(pan + 0.3, startsAt + score.duration)
    } else {
      const oscillator = this.context.createOscillator()
      oscillator.type = score.wave
      source = oscillator
      filter.type = score.filter.type
      filter.frequency.value = score.filter.frequency
      filter.Q.value = score.filter.q
      for (const note of score.notes) {
        const at = startsAt + note.at
        const attack = Math.min(0.06, note.duration * 0.3)
        const release = Math.min(0.18, note.duration * 0.5)
        oscillator.frequency.setValueAtTime(note.from, at)
        oscillator.frequency.linearRampToValueAtTime(note.to, at + note.duration)
        envelope.gain.setValueAtTime(0, at)
        envelope.gain.linearRampToValueAtTime(gain * note.level, at + attack)
        envelope.gain.setValueAtTime(gain * note.level, at + note.duration - release)
        envelope.gain.linearRampToValueAtTime(0, at + note.duration)
      }
      if (score.waver) {
        const waver = this.context.createOscillator()
        waver.frequency.value = score.waver.rate
        const pitch = this.context.createGain()
        pitch.gain.value = score.waver.pitchHz
        const tremolo = this.context.createGain()
        const tremoloDepth = this.context.createGain()
        tremolo.gain.value = 1 - score.waver.level
        tremoloDepth.gain.value = score.waver.level
        waver.connect(pitch)
        pitch.connect(oscillator.frequency)
        waver.connect(tremoloDepth)
        tremoloDepth.connect(tremolo.gain)
        // The tremolo sits before the envelope, so the envelope still closes to true silence.
        filter.connect(tremolo)
        tremolo.connect(envelope)
        nodes.push(pitch, tremolo, tremoloDepth)
        sources.push(waver)
      }
    }

    source.connect(filter)
    if (score.voice === 'noise' || !score.waver) {
      filter.connect(envelope)
    }
    envelope.connect(panner)
    panner.connect(this.output)
    if (echo > 0) {
      nodes.push(this.sendToEcho(panner, echo))
    }
    sources.push(source)

    const release = (): void => {
      if (!this.activeCalls.delete(active)) {
        return
      }
      for (const node of [...sources, ...nodes]) {
        node.disconnect()
      }
    }
    const active: ActiveCall = {
      stop: () => {
        for (const node of sources) {
          node.stop()
        }
        release()
      },
    }
    this.activeCalls.add(active)
    source.addEventListener('ended', release)
    for (const node of sources) {
      node.start(startsAt)
      node.stop(endsAt)
    }
  }

  /** One shared slap-back between rock walls: a dark, short, quickly fading repeat. */
  private sendToEcho(from: AudioNode, amount: number): GainNode {
    if (!this.echoInput) {
      const input = this.context.createGain()
      const delay = this.context.createDelay(0.6)
      delay.delayTime.value = 0.31
      const dull = this.context.createBiquadFilter()
      dull.type = 'lowpass'
      dull.frequency.value = 1500
      const feedback = this.context.createGain()
      feedback.gain.value = 0.36
      input.connect(delay)
      delay.connect(dull)
      dull.connect(feedback)
      feedback.connect(delay)
      dull.connect(this.output)
      this.echoNodes.push(input, delay, dull, feedback)
      this.echoInput = input
    }

    const send = this.context.createGain()
    send.gain.value = amount
    from.connect(send)
    send.connect(this.echoInput)
    return send
  }

  private createNoiseSource(): AudioBufferSourceNode {
    this.noise ??= createNoise(this.context, this.random)
    const bounds = getLoopBounds(this.noise, NOISE_CROSSFADE_SECONDS)
    const source = this.context.createBufferSource()
    source.buffer = this.noise
    source.loop = true
    source.loopStart = bounds.start
    source.loopEnd = bounds.end
    return source
  }

  private locateNearest(feature: AmbienceFeature, frame: AmbienceFrame): { gain: number; pan: number } {
    const distanceTo = (point: AmbiencePoint): number => Math.hypot(point.x - frame.position.x, point.z - frame.position.z)
    const nearest = feature.points.reduce((best, point) => (distanceTo(point) < distanceTo(best) ? point : best))
    return this.placeSound(nearest, feature, frame)
  }

  /** A random spot of this kind within earshot, so frogs answer from different pools. */
  private locateAny(feature: AmbienceFeature, frame: AmbienceFrame): { gain: number; pan: number } | null {
    const audible = feature.points.map((point) => this.placeSound(point, feature, frame)).filter((place) => place.gain > 0.02)
    return audible.length > 0 ? audible[Math.floor(this.random() * audible.length)] : null
  }

  private placeSound(point: AmbiencePoint, feature: AmbienceFeature, frame: AmbienceFrame): { gain: number; pan: number } {
    const dx = point.x - frame.position.x
    return {
      gain: getAmbientEmitterDistanceGain(Math.hypot(dx, point.z - frame.position.z), feature.near, feature.far),
      pan: getStereoPan(dx, frame.view),
    }
  }
}
