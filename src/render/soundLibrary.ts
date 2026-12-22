import type { SimulationSnapshot, SoundCueKey, Vector3Like } from '../types'
import { MathUtils } from 'three'
import { getStormStrength } from './ambience'
import type { ClanWorldProvider } from '../world/clanWorld'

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
  /** Looping clips: seconds of silence to skip at the end of the file. */
  silentTailSeconds?: number
  minDistance: number
  maxDistance: number
  /** Minimum gap between two plays of this clip from the same source. */
  cooldownMs: number
  /** Minimum gap between any two plays of this clip, whoever makes the sound. */
  minIntervalMs?: number
  /** Routine clips are cut (with a fade) after this long so one sound cannot hold a voice. */
  maxDurationSeconds?: number
  attribution: SoundSourceAttribution
}

export interface AmbientEmitterDefinition {
  id: string
  key: Extract<SoundCueKey, 'ambient-river-base' | 'ambient-thunderstorm'>
  position?: Vector3Like
  followListener?: boolean
  /** Optional polyline (a stream's course): distance is measured to the nearest point on it. */
  path?: ReadonlyArray<Pick<Vector3Like, 'x' | 'z'>>
  /** Positional emitters: full level inside nearDistance of the camera focus, silent by farDistance. */
  nearDistance?: number
  farDistance?: number
  gain: number
  playbackRate?: number
  startOffsetSeconds?: number
}

export const SOUND_LIBRARY: Record<SoundCueKey, SoundAssetDefinition> = {
  'ambient-river-base': {
    channel: 'ambient',
    url: resolvePublicAssetUrl('sounds/ambient/river-base.mp3'),
    loop: true,
    baseGain: 1.4,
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
    // The claps in this recording are held under the alerts by the ambience ceiling (AMBIENCE_CEILING_DB in audioMix.ts).
    baseGain: 0.25,
    silentTailSeconds: 30.2,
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
    cooldownMs: 2600,
    minIntervalMs: 420,
    maxDurationSeconds: 1.5,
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
    cooldownMs: 6000,
    minIntervalMs: 2600,
    maxDurationSeconds: 3.2,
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
    cooldownMs: 4000,
    minIntervalMs: 1800,
    maxDurationSeconds: 2.2,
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
    cooldownMs: 4000,
    minIntervalMs: 1800,
    maxDurationSeconds: 2.2,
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
    cooldownMs: 3200,
    minIntervalMs: 1400,
    maxDurationSeconds: 1.8,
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
    cooldownMs: 2400,
    minIntervalMs: 900,
    maxDurationSeconds: 1.5,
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
    cooldownMs: 3600,
    minIntervalMs: 1600,
    maxDurationSeconds: 1.7,
    attribution: {
      title: 'Cat Growl into Hiss',
      creator: 'freesound_community',
      sourcePage: 'https://pixabay.com/sound-effects/nature-cat-growl-into-hiss-99813/',
      license: 'Pixabay Content License',
    },
  },
}

const STORM_EMITTER: AmbientEmitterDefinition = {
  id: 'storm-overhead',
  key: 'ambient-thunderstorm',
  followListener: true,
  gain: 1,
  playbackRate: 1,
  startOffsetSeconds: 4,
}

const MAX_STREAM_EMITTERS = 3

/**
 * Builds the ambient bed for one clan world from that world's own water.
 *
 * These are the recorded water and storm beds only; wind, leaves, wildlife and roads are
 * synthesised per territory in `ambience.ts`.
 * - an island camp surrounded by the water plane (RiverClan) gets the river on both shores;
 * - a world with authored streams gets a quieter river loop anchored to each stream;
 * - a world with no running water (pools only, or dry moor/gorge) gets no river loop at all,
 *   which is better than a river that is not there.
 * The storm bed follows the listener in every world.
 */
export function createAmbientEmitters(world: ClanWorldProvider): AmbientEmitterDefinition[] {
  const emitters: AmbientEmitterDefinition[] = []
  const terrain = world.terrain

  if (terrain.renderWaterPlane !== false) {
    // An island camp: the river is always faintly there and swells toward either shore.
    const shoreRadius = terrain.topRadius * 0.96
    emitters.push(
      {
        id: 'river-surround',
        key: 'ambient-river-base',
        followListener: true,
        gain: 0.4,
        playbackRate: 0.94,
        startOffsetSeconds: 43,
      },
      {
        id: 'river-east-shore',
        key: 'ambient-river-base',
        position: { x: shoreRadius, y: 0.6, z: terrain.topRadius * 0.14 },
        nearDistance: terrain.topRadius * 0.3,
        farDistance: terrain.topRadius * 1.25,
        gain: 0.6,
        playbackRate: 1,
        startOffsetSeconds: 0,
      },
      {
        id: 'river-west-shore',
        key: 'ambient-river-base',
        position: { x: -shoreRadius * 0.78, y: 0.6, z: -terrain.topRadius * 0.22 },
        nearDistance: terrain.topRadius * 0.3,
        farDistance: terrain.topRadius * 1.25,
        gain: 0.42,
        playbackRate: 0.97,
        startOffsetSeconds: 21,
      },
    )
  }

  const streams = (terrain.waterFeatures ?? []).filter((feature) => feature.kind === 'stream' && feature.points.length > 0)
  streams.slice(0, MAX_STREAM_EMITTERS).forEach((stream, index) => {
    if (stream.kind !== 'stream') {
      return
    }

    const midpoint = stream.points[Math.floor(stream.points.length / 2)]
    emitters.push({
      id: `stream-${stream.id}`,
      key: 'ambient-river-base',
      position: { x: midpoint.x, y: stream.waterY, z: midpoint.z },
      // Heard only when the camera is actually over the water, never across a whole moor.
      nearDistance: 5,
      farDistance: 24,
      path: stream.points,
      // A forest or moorland stream is a trickle next to RiverClan's river.
      gain: MathUtils.clamp(0.16 + stream.halfWidth * 0.08, 0.18, 0.4),
      playbackRate: 1.04 + index * 0.03,
      startOffsetSeconds: 9 + index * 17,
    })
  })

  emitters.push(STORM_EMITTER)
  return emitters
}

export function getAmbientEmitterTargetGain(emitter: AmbientEmitterDefinition, snapshot: SimulationSnapshot): number {
  const thunderstorm = snapshot.activeWorldEvents.find((event) => event.kind === 'thunderstorm')
  const nightBlend = snapshot.timeOfDay >= 20 || snapshot.timeOfDay < 5 ? 0.84 : 1

  if (emitter.key === 'ambient-thunderstorm') {
    return emitter.gain * getStormStrength(snapshot)
  }

  return emitter.gain * nightBlend * (thunderstorm ? 0.58 : 1)
}