import type { DenStyle, HerbKind, MarkerVariant, PreyKind, PreyState, TreeVariant, Vector3Like, WorldObject } from '../types'
import type { ClanWorldSpawnProvider, ClanWorldTerrainProvider } from './clanWorld'
import { LAND_SURFACE_Y, SHALLOW_WATER_Y, WORLD_LAYOUT_SCALE } from './layoutConstants'

export { LAND_SURFACE_Y, SHALLOW_WATER_Y, WORLD_LAYOUT_SCALE } from './layoutConstants'

export const scaleLayoutDistance = (value: number): number => value * WORLD_LAYOUT_SCALE

interface LandObjectOptions {
  treeVariant?: TreeVariant
  markerVariant?: MarkerVariant
}

export function createLandObject(
  id: string,
  kind: WorldObject['kind'],
  label: string,
  x: number,
  z: number,
  radius: number,
  description: string,
  options: LandObjectOptions = {},
): WorldObject {
  return {
    id,
    kind,
    label,
    description,
    position: { x: scaleLayoutDistance(x), y: LAND_SURFACE_Y, z: scaleLayoutDistance(z) },
    radius: scaleLayoutDistance(radius),
    ...(kind === 'tree' && options.treeVariant ? { treeVariant: options.treeVariant } : {}),
    ...(kind === 'reed-marker' && options.markerVariant ? { markerVariant: options.markerVariant } : {}),
    ...(kind === 'nest' ? { nestDegradation: 0 } : {}),
  }
}

export function createWaterObject(id: string, label: string, x: number, z: number, radius: number, description: string): WorldObject {
  return {
    id,
    kind: 'water',
    label,
    description,
    position: { x: scaleLayoutDistance(x), y: LAND_SURFACE_Y, z: scaleLayoutDistance(z) },
    radius: scaleLayoutDistance(radius),
  }
}

export function createHerbPatch(
  id: string,
  label: string,
  x: number,
  z: number,
  radius: number,
  herbType: HerbKind,
  description: string,
): WorldObject {
  return {
    ...createLandObject(id, 'herb-patch', label, x, z, radius, description),
    herbType,
    herbRegrowthMs: 0,
  }
}

const getPreyRadius = (kind: PreyKind): number => {
  switch (kind) {
    case 'fish':
      return 0.5
    case 'frog':
      return 0.45
    case 'water-vole':
      return 0.4
    case 'rabbit':
      return 0.56
    case 'hare':
      return 0.62
    case 'bird':
      return 0.42
    default:
      return 0.4
  }
}

const getPreyHeight = (kind: PreyKind): number => (kind === 'fish' ? SHALLOW_WATER_Y : LAND_SURFACE_Y)

export function createLandPrey(id: string, kind: PreyKind, label: string, x: number, z: number, motionSeed: number): PreyState {
  const scaledX = scaleLayoutDistance(x)
  const scaledZ = scaleLayoutDistance(z)
  const y = getPreyHeight(kind)

  return {
    id,
    kind,
    label,
    position: { x: scaledX, y, z: scaledZ },
    home: { x: scaledX, y, z: scaledZ },
    radius: getPreyRadius(kind),
    available: true,
    respawnMs: 0,
    motionSeed,
    reaction: {
      state: 'calm',
      elapsedMs: 0,
      missOutcome: null,
    },
  }
}

interface AuthoredTerrainWave {
  amplitude: number
  frequency: number
  phase: number
  kind?: 'sin' | 'cos'
}

interface AuthoredTerrainConfig {
  topRadius: number
  bottomRadius: number
  topInset: number
  topCapOffset: number
  edgeMinScale?: number
  edgeMaxScale?: number
  waves?: readonly AuthoredTerrainWave[]
  waterEdgeAccessBlend?: number
  fishWaterBandBlend?: number
  waterEntryHeight?: number
  fishWaterHeight?: number
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))

const smoothstep = (value: number): number => {
  const clamped = clamp01(value)
  return clamped * clamped * (3 - 2 * clamped)
}

function createEdgeRadiusResolver(config: AuthoredTerrainConfig) {
  const minScale = config.edgeMinScale ?? 0.84
  const maxScale = config.edgeMaxScale ?? 1.2
  const waves = config.waves ?? []

  return (angle: number, radius: number): number => {
    const modifier = waves.reduce((total, wave) => {
      const value = wave.kind === 'cos' ? Math.cos(angle * wave.frequency + wave.phase) : Math.sin(angle * wave.frequency + wave.phase)
      return total + value * wave.amplitude
    }, 1)

    return radius * Math.min(maxScale, Math.max(minScale, modifier))
  }
}

export function createAuthoredTerrainProvider(config: AuthoredTerrainConfig): ClanWorldTerrainProvider {
  const getEdgeRadius = createEdgeRadiusResolver(config)
  const waterEntryHeight = config.waterEntryHeight ?? SHALLOW_WATER_Y + 0.22
  const fishWaterHeight = config.fishWaterHeight ?? SHALLOW_WATER_Y + 0.04
  const waterEdgeAccessBlend = config.waterEdgeAccessBlend ?? 0.9
  const fishWaterBandBlend = config.fishWaterBandBlend ?? 0.96

  const getSurfaceHeight = (x: number, z: number): number => {
    const radial = Math.hypot(x, z)
    if (radial < 0.0001) {
      return LAND_SURFACE_Y
    }

    const angle = Math.atan2(z, x)
    const topRadius = getEdgeRadius(angle, config.topRadius)
    const bottomRadius = getEdgeRadius(angle, config.bottomRadius)

    if (radial <= topRadius) {
      return LAND_SURFACE_Y
    }

    if (radial >= bottomRadius) {
      return SHALLOW_WATER_Y
    }

    const blend = smoothstep((radial - topRadius) / Math.max(bottomRadius - topRadius, 0.0001))
    return LAND_SURFACE_Y + (SHALLOW_WATER_Y - LAND_SURFACE_Y) * blend
  }

  const projectPointToBand = (x: number, z: number, radialBlend: number, y: number | null = null): Vector3Like => {
    const radial = Math.hypot(x, z)
    const angle = radial < 0.0001 ? 0 : Math.atan2(z, x)
    const bandRadius = getEdgeRadius(angle, config.topRadius + (config.bottomRadius - config.topRadius) * radialBlend)
    const bandX = Math.cos(angle) * bandRadius
    const bandZ = Math.sin(angle) * bandRadius

    return {
      x: bandX,
      y: y ?? getSurfaceHeight(bandX, bandZ),
      z: bandZ,
    }
  }

  return {
    topRadius: config.topRadius,
    bottomRadius: config.bottomRadius,
    topInset: config.topInset,
    topCapOffset: config.topCapOffset,
    getEdgeRadius,
    getSurfaceHeight,
    isPointInWater: (x, z) => getSurfaceHeight(x, z) <= waterEntryHeight,
    isPointInFishWater: (x, z) => getSurfaceHeight(x, z) <= fishWaterHeight,
    projectPointToWaterEdge: (x, z) => projectPointToBand(x, z, waterEdgeAccessBlend),
    projectPointToFishWaterBand: (x, z) => projectPointToBand(x, z, fishWaterBandBlend, SHALLOW_WATER_Y),
  }
}

interface AuthoredSpawnConfig {
  terrain: ClanWorldTerrainProvider
  campRadius: number
  visitorAngle: number
  visitorRadiusScale: number
  predatorJitter?: number
  predatorOuterMarginScale?: number
  predatorInnerFloorScale?: number
}

export function createAuthoredSpawnProvider(config: AuthoredSpawnConfig): ClanWorldSpawnProvider {
  const predatorJitter = config.predatorJitter ?? Math.PI * 0.38
  const predatorOuterMarginScale = config.predatorOuterMarginScale ?? 1.6
  const predatorInnerFloorScale = config.predatorInnerFloorScale ?? 0.18

  return {
    createPredatorEventTargetPosition(ringRadius: number) {
      const angle = Math.random() * Math.PI * 2
      const edgeMargin = Math.max(ringRadius * predatorOuterMarginScale, config.campRadius * 0.16)
      const maxRadius = Math.max(
        config.campRadius * predatorInnerFloorScale,
        config.terrain.getEdgeRadius(angle, config.terrain.topRadius) - edgeMargin,
      )
      const radius = Math.sqrt(Math.random()) * maxRadius
      const x = Math.cos(angle) * radius
      const z = Math.sin(angle) * radius

      return {
        x,
        y: config.terrain.getSurfaceHeight(x, z),
        z,
      }
    },
    createVisitorEventTargetPosition() {
      const radius = config.campRadius * config.visitorRadiusScale
      const x = Math.cos(config.visitorAngle) * radius
      const z = Math.sin(config.visitorAngle) * radius

      return {
        x,
        y: config.terrain.getSurfaceHeight(x, z),
        z,
      }
    },
    createPredatorEntryPosition(targetPosition: Vector3Like) {
      const targetAngle = Math.atan2(targetPosition.z, targetPosition.x)
      const entryAngle = targetAngle + (Math.random() - 0.5) * predatorJitter
      const anchor = config.terrain.projectPointToWaterEdge(Math.cos(entryAngle), Math.sin(entryAngle))

      return {
        x: anchor.x,
        y: config.terrain.getSurfaceHeight(anchor.x, anchor.z),
        z: anchor.z,
      }
    },
  }
}
/** Sets den styles on already-built camp objects. Throws on an id that is not in the layout. */
export function applyDenStyles(objects: WorldObject[], stylesByObjectId: Readonly<Record<string, DenStyle>>): WorldObject[] {
  for (const [objectId, denStyle] of Object.entries(stylesByObjectId)) {
    const object = objects.find((candidate) => candidate.id === objectId)
    if (!object) {
      throw new Error(`Den style set for unknown camp object "${objectId}".`)
    }
    object.denStyle = denStyle
  }
  return objects
}
