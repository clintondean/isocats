import type { SimulationSnapshot, SoundCueKey, Vector3Like } from '../types'
import { CAMP_RADIUS } from '../world/campLayout'

const BASE_ASSET_URL = import.meta.env.BASE_URL

function resolvePublicAssetUrl(path: string): string {
  return `${BASE_ASSET_URL}${path}`
}

export interface SoundSourceAttribution {
  title: string
  creator: string
  sourcePage: string
  license: string
}

export interface SoundAssetDefinition {
  channel: 'ambient' | 'effect'
  url: string
  loop: boolean
  baseGain: number
  minDistance: number
  maxDistance: number
  cooldownMs: number
  attribution: SoundSourceAttribution
}

export interface AmbientEmitterDefinition {
  id: string
  key: Extract<SoundCueKey, 'ambient-river-base' | 'ambient-thunderstorm'>
  position?: Vector3Like
  followListener?: boolean
  gain: number
  playbackRate?: number
  startOffsetSeconds?: number
}

export const SOUND_LIBRARY: Record<SoundCueKey, SoundAssetDefinition> = {
  'ambient-river-base': {
    channel: 'ambient',
    url: resolvePublicAssetUrl('sounds/ambient/river-base.mp3'),
    loop: true,
    baseGain: 0.56,
    minDistance: 4,
    maxDistance: 64,
    cooldownMs: 0,
    attribution: {
      title: 'River',
      creator: 'OxidVideos',
      sourcePage: 'https://pixabay.com/sound-effects/nature-river-307903/',
      license: 'Pixabay Content License',
    },
  },
  'ambient-thunderstorm': {
    channel: 'ambient',
    url: resolvePublicAssetUrl('sounds/ambient/thunderstorm.mp3'),
    loop: true,
    baseGain: 0.78,
    minDistance: 0,
    maxDistance: 999,
    cooldownMs: 0,
    attribution: {
      title: 'Thunderstorm',
      creator: 'freesound_community',
      sourcePage: 'https://pixabay.com/sound-effects/nature-thunderstorm-14708/',
      license: 'Pixabay Content License',
    },
  },
  'fx-footsteps': {
    channel: 'effect',
    url: resolvePublicAssetUrl('sounds/effects/footsteps-dirt.mp3'),
    loop: false,
    baseGain: 0.72,
    minDistance: 1.25,
    maxDistance: 26,
    cooldownMs: 900,
    attribution: {
      title: 'Footsteps Dirt Gravel',
      creator: 'freesound_community',
      sourcePage: 'https://pixabay.com/sound-effects/film-special-effects-footsteps-dirt-gravel-6823/',
      license: 'Pixabay Content License',
    },
  },
  'fx-purr': {
    channel: 'effect',
    url: resolvePublicAssetUrl('sounds/effects/cat-purr.mp3'),
    loop: false,
    baseGain: 0.54,
    minDistance: 1,
    maxDistance: 18,
    cooldownMs: 1800,
    attribution: {
      title: 'Cat purr',
      creator: 'freesound_community',
      sourcePage: 'https://pixabay.com/sound-effects/nature-cat-purr-33835/',
      license: 'Pixabay Content License',
    },
  },
  'fx-drink': {
    channel: 'effect',
    url: resolvePublicAssetUrl('sounds/effects/cat-drink.mp3'),
    loop: false,
    baseGain: 0.66,
    minDistance: 1,
    maxDistance: 16,
    cooldownMs: 1400,
    attribution: {
      title: 'Cat drinks water',
      creator: 'spinopel',
      sourcePage: 'https://pixabay.com/sound-effects/nature-cat-drinks-water-321226/',
      license: 'Pixabay Content License',
    },
  },
  'fx-eat': {
    channel: 'effect',
    url: resolvePublicAssetUrl('sounds/effects/cat-eat.mp3'),
    loop: false,
    baseGain: 0.7,
    minDistance: 1,
    maxDistance: 15,
    cooldownMs: 1000,
    attribution: {
      title: 'Cat eating',
      creator: 'freesound_community',
      sourcePage: 'https://pixabay.com/sound-effects/nature-cat-eating-81278/',
      license: 'Pixabay Content License',
    },
  },
  'fx-paw-work': {
    channel: 'effect',
    url: resolvePublicAssetUrl('sounds/effects/paw-work.mp3'),
    loop: false,
    baseGain: 0.68,
    minDistance: 1.5,
    maxDistance: 20,
    cooldownMs: 1200,
    attribution: {
      title: 'Hand digging dirt, leaves crunch',
      creator: 'freesound_community',
      sourcePage: 'https://pixabay.com/sound-effects/nature-hand-digging-dirt-leaves-crunch-32630/',
      license: 'Pixabay Content License',
    },
  },
  'fx-splash': {
    channel: 'effect',
    url: resolvePublicAssetUrl('sounds/effects/water-splash.mp3'),
    loop: false,
    baseGain: 0.78,
    minDistance: 1.5,
    maxDistance: 30,
    cooldownMs: 900,
    attribution: {
      title: 'Water Splash Effect',
      creator: 'DRAGON-STUDIO',
      sourcePage: 'https://pixabay.com/sound-effects/nature-water-splash-effect-443133/',
      license: 'Pixabay Content License',
    },
  },
  'fx-hiss': {
    channel: 'effect',
    url: resolvePublicAssetUrl('sounds/effects/cat-hiss.mp3'),
    loop: false,
    baseGain: 0.76,
    minDistance: 1.25,
    maxDistance: 24,
    cooldownMs: 1600,
    attribution: {
      title: 'Cat Growl into Hiss',
      creator: 'freesound_community',
      sourcePage: 'https://pixabay.com/sound-effects/nature-cat-growl-into-hiss-99813/',
      license: 'Pixabay Content License',
    },
  },
}

const RIVER_EDGE_RADIUS = CAMP_RADIUS * 0.96

export const RIVERCLAN_AMBIENT_EMITTERS: AmbientEmitterDefinition[] = [
  {
    id: 'river-east-shore',
    key: 'ambient-river-base',
    position: { x: RIVER_EDGE_RADIUS, y: 0.6, z: CAMP_RADIUS * 0.14 },
    gain: 0.72,
    playbackRate: 1,
    startOffsetSeconds: 0,
  },
  {
    id: 'river-west-shore',
    key: 'ambient-river-base',
    position: { x: -RIVER_EDGE_RADIUS * 0.78, y: 0.6, z: -CAMP_RADIUS * 0.22 },
    gain: 0.46,
    playbackRate: 0.97,
    startOffsetSeconds: 21,
  },
  {
    id: 'storm-overhead',
    key: 'ambient-thunderstorm',
    followListener: true,
    gain: 1,
    playbackRate: 1,
    startOffsetSeconds: 4,
  },
]

export function getAmbientEmitterTargetGain(emitter: AmbientEmitterDefinition, snapshot: SimulationSnapshot): number {
  const thunderstorm = snapshot.activeWorldEvents.find((event) => event.kind === 'thunderstorm')
  const nightBlend = snapshot.timeOfDay >= 20 || snapshot.timeOfDay < 5 ? 0.84 : 1

  if (emitter.key === 'ambient-thunderstorm') {
    if (!thunderstorm) {
      return 0
    }

    const stormProgress = Math.min(1, thunderstorm.elapsedMs / Math.max(thunderstorm.durationMs * 0.22, 1))
    return emitter.gain * (0.52 + stormProgress * 0.48)
  }

  return emitter.gain * nightBlend * (thunderstorm ? 0.58 : 1)
}