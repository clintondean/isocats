import type { Vector3Like } from '../types'
import type { TerrainPoolWaterFeatureDescriptor, TerrainStripLandformDescriptor } from './clanWorld'
import { LAND_SURFACE_Y, RIVERCLAN_WATER_SPAN_MULTIPLIER, SHALLOW_WATER_Y, WORLD_LAYOUT_SCALE } from './layoutConstants'

const BASE_ISLAND_AREA_MULTIPLIER = 8
const ISLAND_AREA_MULTIPLIER = BASE_ISLAND_AREA_MULTIPLIER * WORLD_LAYOUT_SCALE * WORLD_LAYOUT_SCALE
const ISLAND_RADIUS_SCALE = Math.sqrt(ISLAND_AREA_MULTIPLIER)
const BASE_ISLAND_TOP_RADIUS = 18.4
const BASE_ISLAND_BOTTOM_RADIUS = 21.1
const BASE_ISLAND_TOP_INSET = 1.3
const BASE_ISLAND_TOP_CAP_OFFSET = 0.75

export const ISLAND_TOP_RADIUS = BASE_ISLAND_TOP_RADIUS * ISLAND_RADIUS_SCALE
export const ISLAND_BOTTOM_RADIUS = BASE_ISLAND_BOTTOM_RADIUS * ISLAND_RADIUS_SCALE
export const ISLAND_TOP_INSET = BASE_ISLAND_TOP_INSET * ISLAND_RADIUS_SCALE
export const ISLAND_TOP_CAP_OFFSET = BASE_ISLAND_TOP_CAP_OFFSET * ISLAND_RADIUS_SCALE

// Where on the shore slope a cat stands to drink or fish (0 = meadow edge, 1 = riverbed). This is kept
// just above WATER_ENTRY_HEIGHT so a cat at the waterline has its paws at the water without counting as
// swimming; otherwise every drink would cost swim fatigue and an exhausted cat could drown mid-lap.
const WATER_EDGE_ACCESS_BLEND = 0.74
const WATER_ENTRY_HEIGHT = SHALLOW_WATER_Y + 0.22
const FISH_WATER_BAND_BLEND = 0.96
const FISH_WATER_HEIGHT = SHALLOW_WATER_Y + 0.04
const TAU = Math.PI * 2
const EDGE_PROFILE_SEGMENTS = 96
export const RIVERCLAN_MAIN_WATER_SPAN = Math.ceil(ISLAND_BOTTOM_RADIUS * RIVERCLAN_WATER_SPAN_MULTIPLIER)
export const RIVERCLAN_MAIN_WATER_HALF_SPAN = RIVERCLAN_MAIN_WATER_SPAN * 0.5
const NORTH_BANK_HALF_WIDTH = RIVERCLAN_MAIN_WATER_HALF_SPAN
const NORTH_BANK_BASE_SOUTH_Z = -RIVERCLAN_MAIN_WATER_HALF_SPAN + RIVERCLAN_MAIN_WATER_SPAN * 0.2
const NORTH_BANK_NORTH_EDGE_Z = -RIVERCLAN_MAIN_WATER_HALF_SPAN
const NORTH_BANK_EDGE_TRANSITION = 2 * WORLD_LAYOUT_SCALE
const NORTH_BANK_SHORE_INSET = 1.35 * WORLD_LAYOUT_SCALE
const NORTH_BANK_FISH_BAND_OFFSET = 3.2 * WORLD_LAYOUT_SCALE
const NORTH_BANK_SAND_SHOULDER_DEPTH = 11.5 * WORLD_LAYOUT_SCALE
const NORTH_BANK_LOW_SHOULDER_DEPTH = 19 * WORLD_LAYOUT_SCALE
const NORTH_BANK_SHORE_SINK = 0.64
const NORTH_BANK_INTERIOR_RISE = 0.22
const STEPPING_STONE_WALKABLE_CORE = 0.78
const STEPPING_STONE_EDGE_FADE = 0.22
const LAND_BRIDGE_CORRIDOR_HALF_WIDTH = 3.2 * WORLD_LAYOUT_SCALE
const LAND_BRIDGE_EDGE_FADE = 1.1 * WORLD_LAYOUT_SCALE
const LAND_BRIDGE_HEIGHT = LAND_SURFACE_Y - 0.28
const LAND_BRIDGE_RENDER_MARGIN = LAND_BRIDGE_CORRIDOR_HALF_WIDTH + 1.1 * WORLD_LAYOUT_SCALE
const LAND_BRIDGE_ISLAND_OVERLAP = 0.85 * WORLD_LAYOUT_SCALE
const LAND_BRIDGE_BANK_OVERLAP = 1.8 * WORLD_LAYOUT_SCALE

const NORTH_BANK_MOUND_CENTERS = [
  { x: -RIVERCLAN_MAIN_WATER_HALF_SPAN * 0.56, z: -RIVERCLAN_MAIN_WATER_HALF_SPAN * 0.82, radiusX: 22, radiusZ: 10, height: 0.16 },
  { x: -RIVERCLAN_MAIN_WATER_HALF_SPAN * 0.06, z: -RIVERCLAN_MAIN_WATER_HALF_SPAN * 0.88, radiusX: 26, radiusZ: 12, height: 0.24 },
  { x: RIVERCLAN_MAIN_WATER_HALF_SPAN * 0.54, z: -RIVERCLAN_MAIN_WATER_HALF_SPAN * 0.79, radiusX: 24, radiusZ: 11, height: 0.18 },
] as const

const STEPPING_STONE_LAYOUT = [
  { id: 'north-footbridge-1', x: 0.5, z: -64.2, radiusX: 2.7, radiusZ: 3.1 },
  { id: 'north-footbridge-2', x: -0.1, z: -70.4, radiusX: 2.76, radiusZ: 3.2 },
  { id: 'north-footbridge-3', x: 0.55, z: -76.4, radiusX: 2.82, radiusZ: 3.26 },
  { id: 'north-footbridge-4', x: 0.02, z: -82.2, radiusX: 2.88, radiusZ: 3.34 },
  { id: 'north-footbridge-5', x: 0.48, z: -87.8, radiusX: 2.94, radiusZ: 3.38 },
  { id: 'north-footbridge-6', x: -0.08, z: -93.2, radiusX: 2.98, radiusZ: 3.42 },
  { id: 'north-footbridge-7', x: 0.4, z: -98.4, radiusX: 2.9, radiusZ: 3.3 },
  { id: 'north-footbridge-8', x: 0.06, z: -103.2, radiusX: 2.78, radiusZ: 3.16 },
] as const

/**
 * Still pools that sit on dry ground (island meadow or north bank) rather than on the river shoreline.
 * This is the single source of truth for them: the layout turns each entry into a drinkable `water`
 * object, the renderer draws each one as a pool feature, and water-edge projection sends cats to the
 * pool rim instead of marching them off to the river shore.
 */
export interface RiverClanInlandPoolDescriptor {
  readonly id: string
  readonly x: number
  readonly z: number
  /** Authored object radius; the visible water is roughly half of this. */
  readonly radius: number
}

const inlandPool = (id: string, x: number, z: number, radius: number): RiverClanInlandPoolDescriptor => ({
  id,
  x: x * WORLD_LAYOUT_SCALE,
  z: z * WORLD_LAYOUT_SCALE,
  radius: radius * WORLD_LAYOUT_SCALE,
})

export const RIVERCLAN_INLAND_POOLS: readonly RiverClanInlandPoolDescriptor[] = [
  inlandPool('camp-reed-pool', 15.8, -4.2, 3.1),
  inlandPool('north-island-west-pool', -18.6, -27.8, 2.5),
  inlandPool('north-island-east-pool', 18.8, -29.4, 2.35),
  inlandPool('south-sedge-pool', -8.4, 31.6, 2.7),
  inlandPool('west-alder-pool', -34.2, 6.8, 2.7),
  inlandPool('north-marsh-pond', -34, -148, 3.1),
  inlandPool('east-silt-pond', 46, -146, 3.1),
]

const INLAND_POOL_WATER_RADIUS_SCALE = 0.62
const INLAND_POOL_BANK_RADIUS_SCALE = 0.82
const INLAND_POOL_DRINK_RADIUS_SCALE = 0.8
// The island meadow is drawn as a flat cap whose top sits a little above LAND_SURFACE_Y, so pool
// water has to ride just over it to stay visible. The far bank is drawn straight from surface height.
const INLAND_POOL_ISLAND_WATER_LIFT = 0.125
const INLAND_POOL_BANK_WATER_LIFT = 0.04

export interface TerrainFootprintDescriptor {
  id: string
  x: number
  z: number
  radiusX: number
  radiusZ: number
}

type RiverClanSurfaceRegion = 'island' | 'north-bank' | 'bridge' | 'water'

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))

const smoothstep = (value: number): number => {
  const clamped = clamp01(value)
  return clamped * clamped * (3 - 2 * clamped)
}

const inverseSmoothstep = (value: number): number => 1 - smoothstep(value)

const seededNoise = (seed: number): number => {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453123
  return value - Math.floor(value)
}

const edgeProfile = Array.from({ length: EDGE_PROFILE_SEGMENTS }, (_, index) => {
  const coarse = seededNoise(index * 17.13 + 0.4) - 0.5
  const medium = seededNoise(index * 37.41 + 3.7) - 0.5
  const fine = seededNoise(index * 73.09 + 9.1) - 0.5
  return 1 + coarse * 0.16 + medium * 0.08 + fine * 0.04
})

const islandEdgeScale = (angle: number): number => {
  const normalizedAngle = ((angle % TAU) + TAU) % TAU
  const profileIndex = (normalizedAngle / TAU) * EDGE_PROFILE_SEGMENTS
  const lowerIndex = Math.floor(profileIndex) % EDGE_PROFILE_SEGMENTS
  const upperIndex = (lowerIndex + 1) % EDGE_PROFILE_SEGMENTS
  const blend = smoothstep(profileIndex - Math.floor(profileIndex))
  const interpolated = edgeProfile[lowerIndex] + (edgeProfile[upperIndex] - edgeProfile[lowerIndex]) * blend
  const broadWave = 1 + Math.sin(angle * 1.7 + 0.6) * 0.04 + Math.cos(angle * 3.3 - 0.8) * 0.03
  return Math.min(1.22, Math.max(0.8, interpolated * broadWave))
}

export const islandEdgeRadius = (angle: number, radius: number): number => radius * islandEdgeScale(angle)

const getNorthBankMeander = (x: number): number => {
  const normalizedX = x / Math.max(NORTH_BANK_HALF_WIDTH, 0.0001)
  const broad = Math.sin(normalizedX * Math.PI * 1.08 - 0.2) * (4.8 * WORLD_LAYOUT_SCALE)
  const medium = Math.cos(normalizedX * Math.PI * 2.7 + 0.34) * (2.4 * WORLD_LAYOUT_SCALE)
  const fine = Math.sin(normalizedX * Math.PI * 6.2 - 0.12) * (0.92 * WORLD_LAYOUT_SCALE)
  return broad + medium + fine
}

export const getRiverClanNorthBankSouthEdgeZ = (x: number): number => {
  const normalizedX = x / Math.max(NORTH_BANK_HALF_WIDTH, 0.0001)
  const bankCurve = Math.cos(normalizedX * Math.PI) * (1.8 * WORLD_LAYOUT_SCALE)
  return NORTH_BANK_BASE_SOUTH_Z + bankCurve + getNorthBankMeander(x)
}

export const getRiverClanNorthBankNorthEdgeZ = (x: number): number => {
  void x
  return NORTH_BANK_NORTH_EDGE_Z
}

const getNorthBankEndDistance = (x: number): number => NORTH_BANK_HALF_WIDTH - Math.abs(x)

const getNorthBankCoreDistance = (x: number, z: number): number => {
  const southEdge = getRiverClanNorthBankSouthEdgeZ(x)
  const northEdge = getRiverClanNorthBankNorthEdgeZ(x)
  return Math.min(southEdge - z, z - northEdge, getNorthBankEndDistance(x))
}

const getNorthBankLandBlend = (x: number, z: number): number => {
  const edgeDistance = getNorthBankCoreDistance(x, z)
  if (edgeDistance <= 0) {
    return 0
  }

  return smoothstep(edgeDistance / Math.max(NORTH_BANK_EDGE_TRANSITION, 0.0001))
}

const getEllipticalFootprintDistance = (x: number, z: number, footprint: TerrainFootprintDescriptor): number => {
  const dx = (x - footprint.x) / Math.max(footprint.radiusX, 0.0001)
  const dz = (z - footprint.z) / Math.max(footprint.radiusZ, 0.0001)
  return Math.hypot(dx, dz)
}

const getSteppingStoneLandBlend = (x: number, z: number): number => {
  let strongest = 0
  const fadeStart = STEPPING_STONE_WALKABLE_CORE
  const fadeEnd = STEPPING_STONE_WALKABLE_CORE + STEPPING_STONE_EDGE_FADE

  for (const footprint of RIVERCLAN_STEPPING_STONES) {
    const normalizedDistance = getEllipticalFootprintDistance(x, z, footprint)
    if (normalizedDistance >= fadeEnd) {
      continue
    }

    const blend =
      normalizedDistance <= fadeStart
        ? 1
        : inverseSmoothstep(
            Math.max(0, normalizedDistance - fadeStart) / Math.max(fadeEnd - fadeStart, 0.0001),
          )
    strongest = Math.max(strongest, blend)
  }

  return strongest
}

const getDistanceToSegment = (
  pointX: number,
  pointZ: number,
  start: Pick<Vector3Like, 'x' | 'z'>,
  end: Pick<Vector3Like, 'x' | 'z'>,
): number => {
  const segmentX = end.x - start.x
  const segmentZ = end.z - start.z
  const segmentLengthSquared = segmentX * segmentX + segmentZ * segmentZ
  if (segmentLengthSquared <= 0.0001) {
    return Math.hypot(pointX - start.x, pointZ - start.z)
  }

  const projection = ((pointX - start.x) * segmentX + (pointZ - start.z) * segmentZ) / segmentLengthSquared
  const clampedProjection = clamp01(projection)
  const closestX = start.x + segmentX * clampedProjection
  const closestZ = start.z + segmentZ * clampedProjection
  return Math.hypot(pointX - closestX, pointZ - closestZ)
}

export const RIVERCLAN_NORTH_BANK_LANDFORM: TerrainStripLandformDescriptor = {
  id: 'riverclan-north-bank',
  minX: -NORTH_BANK_HALF_WIDTH,
  maxX: NORTH_BANK_HALF_WIDTH,
  getSouthEdgeZ: getRiverClanNorthBankSouthEdgeZ,
  getNorthEdgeZ: getRiverClanNorthBankNorthEdgeZ,
}

export const RIVERCLAN_STEPPING_STONES: readonly TerrainFootprintDescriptor[] = STEPPING_STONE_LAYOUT.map((footprint) => ({
  id: footprint.id,
  x: footprint.x * WORLD_LAYOUT_SCALE,
  z: footprint.z * WORLD_LAYOUT_SCALE,
  radiusX: footprint.radiusX * WORLD_LAYOUT_SCALE,
  radiusZ: footprint.radiusZ * WORLD_LAYOUT_SCALE,
}))

const RIVERCLAN_STEPPING_STONES_SOUTH_TO_NORTH = [...RIVERCLAN_STEPPING_STONES].sort((left, right) => right.z - left.z)
const RIVERCLAN_LAND_BRIDGE_MIN_X =
  Math.min(...RIVERCLAN_STEPPING_STONES_SOUTH_TO_NORTH.map((stone) => stone.x)) - LAND_BRIDGE_RENDER_MARGIN
const RIVERCLAN_LAND_BRIDGE_MAX_X =
  Math.max(...RIVERCLAN_STEPPING_STONES_SOUTH_TO_NORTH.map((stone) => stone.x)) + LAND_BRIDGE_RENDER_MARGIN

const getRiverClanLandBridgeSouthEdgeZ = (x: number): number => {
  const clampedX = Math.max(-ISLAND_BOTTOM_RADIUS + 0.2, Math.min(ISLAND_BOTTOM_RADIUS - 0.2, x))
  const bridgeRadius = Math.max(0.4, ISLAND_BOTTOM_RADIUS - LAND_BRIDGE_ISLAND_OVERLAP)
  return -Math.sqrt(Math.max(bridgeRadius * bridgeRadius - clampedX * clampedX, 0)) + LAND_BRIDGE_ISLAND_OVERLAP
}

const getRiverClanLandBridgeNorthEdgeZ = (x: number): number => getRiverClanNorthBankSouthEdgeZ(x) - LAND_BRIDGE_BANK_OVERLAP

export const RIVERCLAN_LAND_BRIDGE_LANDFORM: TerrainStripLandformDescriptor = {
  id: 'riverclan-land-bridge',
  // Wet shingle just under the current, so the crossing reads as stones in the river, not a grassy causeway.
  surfaceColor: 0x6d7a80,
  minX: RIVERCLAN_LAND_BRIDGE_MIN_X,
  maxX: RIVERCLAN_LAND_BRIDGE_MAX_X,
  getSouthEdgeZ: getRiverClanLandBridgeSouthEdgeZ,
  // Drawn only as far as the bank's shore. The walkable crossing runs on under the bank (see the
  // north landing below), where the bank's own ground and sand draw it; drawing both there left
  // grey shards of shingle cutting through the sand.
  getNorthEdgeZ: getRiverClanNorthBankSouthEdgeZ,
}

const getRiverClanLandBridgeBlend = (x: number, z: number): number => {
  const southmostStone = RIVERCLAN_STEPPING_STONES_SOUTH_TO_NORTH[0]
  const northmostStone = RIVERCLAN_STEPPING_STONES_SOUTH_TO_NORTH[RIVERCLAN_STEPPING_STONES_SOUTH_TO_NORTH.length - 1]
  const southLanding = {
    x: southmostStone.x,
    z: southmostStone.z + southmostStone.radiusZ * 1.14,
  }
  const northLanding = {
    x: northmostStone.x,
    z: getRiverClanLandBridgeNorthEdgeZ(northmostStone.x),
  }
  const bridgeNodes: Array<Pick<Vector3Like, 'x' | 'z'>> = [
    southLanding,
    ...RIVERCLAN_STEPPING_STONES_SOUTH_TO_NORTH,
    northLanding,
  ]

  let bestDistance = Number.POSITIVE_INFINITY
  for (let index = 0; index < bridgeNodes.length - 1; index += 1) {
    bestDistance = Math.min(bestDistance, getDistanceToSegment(x, z, bridgeNodes[index], bridgeNodes[index + 1]))
  }

  if (bestDistance >= LAND_BRIDGE_CORRIDOR_HALF_WIDTH + LAND_BRIDGE_EDGE_FADE) {
    return 0
  }

  if (bestDistance <= LAND_BRIDGE_CORRIDOR_HALF_WIDTH) {
    return 1
  }

  return inverseSmoothstep(
    (bestDistance - LAND_BRIDGE_CORRIDOR_HALF_WIDTH) / Math.max(LAND_BRIDGE_EDGE_FADE, 0.0001),
  )
}

const getRiverClanBridgeBlend = (x: number, z: number): number => Math.max(getSteppingStoneLandBlend(x, z), getRiverClanLandBridgeBlend(x, z))

export function isPointOnRiverClanNorthBank(x: number, z: number): boolean {
  return getNorthBankLandBlend(x, z) >= 0.5
}

export function isPointOnRiverClanSteppingStones(x: number, z: number): boolean {
  return getRiverClanBridgeBlend(x, z) >= 0.5
}

export function getRiverClanSurfaceRegion(x: number, z: number): RiverClanSurfaceRegion {
  if (isPointOnRiverClanSteppingStones(x, z)) {
    return 'bridge'
  }

  if (isPointOnRiverClanNorthBank(x, z)) {
    return 'north-bank'
  }

  if (getIslandSurfaceHeight(x, z) > WATER_ENTRY_HEIGHT) {
    return 'island'
  }

  return 'water'
}

function getNorthBankSurfaceHeight(x: number, z: number): number {
  const landBlend = getNorthBankLandBlend(x, z)
  if (landBlend <= 0) {
    return SHALLOW_WATER_Y
  }

  const southEdge = getRiverClanNorthBankSouthEdgeZ(x)
  const northEdge = getRiverClanNorthBankNorthEdgeZ(x)
  const bankDepth = Math.max(southEdge - northEdge, 0.0001)
  const southDistance = Math.max(0, southEdge - z)
  const shoulderBlend = smoothstep(southDistance / Math.max(NORTH_BANK_SAND_SHOULDER_DEPTH, 0.0001))
  const lowShoulderBlend = smoothstep(southDistance / Math.max(NORTH_BANK_LOW_SHOULDER_DEPTH, 0.0001))
  const inlandBlend = smoothstep(southDistance / bankDepth)
  const broadUndulation = Math.sin(x * 0.034 - z * 0.03) * 0.13 + Math.cos(x * 0.056 + z * 0.022) * 0.09
  const fineUndulation = Math.sin(x * 0.11 + z * 0.08) * 0.05
  const moundLift = NORTH_BANK_MOUND_CENTERS.reduce((total, mound) => {
    const dx = (x - mound.x) / mound.radiusX
    const dz = (z - mound.z) / mound.radiusZ
    return total + Math.exp(-(dx * dx + dz * dz) * 2.2) * mound.height
  }, 0)
  const targetHeight =
    LAND_SURFACE_Y -
    NORTH_BANK_SHORE_SINK * (1 - shoulderBlend) -
    0.12 * (1 - lowShoulderBlend) +
    NORTH_BANK_INTERIOR_RISE * inlandBlend +
    broadUndulation +
    fineUndulation +
    moundLift

  return SHALLOW_WATER_Y + (targetHeight - SHALLOW_WATER_Y) * landBlend
}

function getSteppingStoneSurfaceHeight(x: number, z: number): number {
  const bridgeBlend = getRiverClanBridgeBlend(x, z)
  if (bridgeBlend <= 0) {
    return SHALLOW_WATER_Y
  }

  const stoneBlend = getSteppingStoneLandBlend(x, z)
  const bridgeUndulation = Math.sin(z * 0.08 + x * 0.035) * 0.04 + Math.cos(z * 0.05 - x * 0.028) * 0.03
  const targetHeight = LAND_BRIDGE_HEIGHT + bridgeUndulation + stoneBlend * 0.24
  return SHALLOW_WATER_Y + (targetHeight - SHALLOW_WATER_Y) * bridgeBlend
}

export function getIslandSurfaceHeight(x: number, z: number): number {
  const radial = Math.hypot(x, z)
  if (radial < 0.0001) {
    return LAND_SURFACE_Y
  }

  const angle = Math.atan2(z, x)
  const topRadius = islandEdgeRadius(angle, ISLAND_TOP_RADIUS)
  const bottomRadius = islandEdgeRadius(angle, ISLAND_BOTTOM_RADIUS)

  if (radial <= topRadius) {
    return LAND_SURFACE_Y
  }

  if (radial >= bottomRadius) {
    return SHALLOW_WATER_Y
  }

  const blend = smoothstep((radial - topRadius) / Math.max(bottomRadius - topRadius, 0.0001))
  return LAND_SURFACE_Y + (SHALLOW_WATER_Y - LAND_SURFACE_Y) * blend
}

export function getRiverClanSurfaceHeight(x: number, z: number): number {
  return Math.max(getIslandSurfaceHeight(x, z), getNorthBankSurfaceHeight(x, z), getSteppingStoneSurfaceHeight(x, z))
}

const getNearestSteppingStoneIndex = (position: Pick<Vector3Like, 'x' | 'z'>): number => {
  let bestIndex = 0
  let bestDistance = Number.POSITIVE_INFINITY

  for (let index = 0; index < RIVERCLAN_STEPPING_STONES_SOUTH_TO_NORTH.length; index += 1) {
    const candidate = RIVERCLAN_STEPPING_STONES_SOUTH_TO_NORTH[index]
    const distance = Math.hypot(candidate.x - position.x, candidate.z - position.z)
    if (distance < bestDistance) {
      bestDistance = distance
      bestIndex = index
    }
  }

  return bestIndex
}

const toSteppingStoneWaypoint = (stone: TerrainFootprintDescriptor): Vector3Like => ({
  x: stone.x,
  y: getRiverClanSurfaceHeight(stone.x, stone.z),
  z: stone.z,
})

const SHORE_WADING_MARGIN = 2.4 * WORLD_LAYOUT_SCALE

/**
 * Region used for route planning. Cats drink and fish while standing in the shallows, which the plain
 * surface test reports as open water; for crossing purposes those cats are still "on" the island or
 * the north bank and should take the stepping stones rather than strike out across the main channel.
 */
const getRiverClanTraversalRegion = (x: number, z: number): RiverClanSurfaceRegion => {
  const region = getRiverClanSurfaceRegion(x, z)
  if (region !== 'water') {
    return region
  }

  const radial = Math.hypot(x, z)
  if (radial <= islandEdgeRadius(Math.atan2(z, x), ISLAND_BOTTOM_RADIUS) + SHORE_WADING_MARGIN) {
    return 'island'
  }

  if (Math.abs(x) <= NORTH_BANK_HALF_WIDTH && z <= getRiverClanNorthBankSouthEdgeZ(x) + SHORE_WADING_MARGIN) {
    return 'north-bank'
  }

  return 'water'
}

export function getRiverClanTraversalWaypoint(from: Vector3Like, to: Vector3Like): Vector3Like | null {
  const fromRegion = getRiverClanTraversalRegion(from.x, from.z)
  const toRegion = getRiverClanTraversalRegion(to.x, to.z)

  if (fromRegion === 'water' || toRegion === 'water') {
    return null
  }

  if (fromRegion === toRegion && fromRegion !== 'bridge') {
    return null
  }

  let destinationIndex: number | null = null
  if (toRegion === 'north-bank') {
    destinationIndex = RIVERCLAN_STEPPING_STONES_SOUTH_TO_NORTH.length - 1
  } else if (toRegion === 'island') {
    destinationIndex = 0
  } else if (toRegion === 'bridge') {
    destinationIndex = getNearestSteppingStoneIndex(to)
  }

  if (destinationIndex === null) {
    return null
  }

  if (fromRegion === 'island') {
    return toSteppingStoneWaypoint(RIVERCLAN_STEPPING_STONES_SOUTH_TO_NORTH[0])
  }

  if (fromRegion === 'north-bank') {
    return toSteppingStoneWaypoint(RIVERCLAN_STEPPING_STONES_SOUTH_TO_NORTH[RIVERCLAN_STEPPING_STONES_SOUTH_TO_NORTH.length - 1])
  }

  if (fromRegion !== 'bridge') {
    return null
  }

  const currentIndex = getNearestSteppingStoneIndex(from)

  if (destinationIndex > currentIndex) {
    return toSteppingStoneWaypoint(RIVERCLAN_STEPPING_STONES_SOUTH_TO_NORTH[currentIndex + 1])
  }

  if (destinationIndex < currentIndex) {
    return toSteppingStoneWaypoint(RIVERCLAN_STEPPING_STONES_SOUTH_TO_NORTH[currentIndex - 1])
  }

  return toRegion === 'bridge' ? { x: to.x, y: getRiverClanSurfaceHeight(to.x, to.z), z: to.z } : null
}

export function isPointInWater(x: number, z: number): boolean {
  return getIslandSurfaceHeight(x, z) <= WATER_ENTRY_HEIGHT
}

export function isPointInRiverClanWater(x: number, z: number): boolean {
  return getRiverClanSurfaceHeight(x, z) <= WATER_ENTRY_HEIGHT
}

export function isPointInFishWater(x: number, z: number): boolean {
  return getIslandSurfaceHeight(x, z) <= FISH_WATER_HEIGHT
}

export function isPointInRiverClanFishWater(x: number, z: number): boolean {
  return getRiverClanSurfaceHeight(x, z) <= FISH_WATER_HEIGHT
}

const sampleNorthBankNorthmostZ = (): number => {
  let northmost = Number.POSITIVE_INFINITY
  const samples = 72
  for (let index = 0; index <= samples; index += 1) {
    const blend = index / samples
    const x = -NORTH_BANK_HALF_WIDTH + NORTH_BANK_HALF_WIDTH * 2 * blend
    northmost = Math.min(northmost, getRiverClanNorthBankNorthEdgeZ(x))
  }
  return northmost
}

const RIVERCLAN_PLAYABLE_MIN_X = -NORTH_BANK_HALF_WIDTH + 2.6 * WORLD_LAYOUT_SCALE
const RIVERCLAN_PLAYABLE_MAX_X = NORTH_BANK_HALF_WIDTH - 2.6 * WORLD_LAYOUT_SCALE
const RIVERCLAN_PLAYABLE_MIN_Z = sampleNorthBankNorthmostZ() + 2.2 * WORLD_LAYOUT_SCALE
const RIVERCLAN_PLAYABLE_MAX_Z = ISLAND_BOTTOM_RADIUS - 2.4 * WORLD_LAYOUT_SCALE

export function clampRiverClanPointToPlayableArea(x: number, z: number): { x: number; z: number } {
  return {
    x: Math.max(RIVERCLAN_PLAYABLE_MIN_X, Math.min(RIVERCLAN_PLAYABLE_MAX_X, x)),
    z: Math.max(RIVERCLAN_PLAYABLE_MIN_Z, Math.min(RIVERCLAN_PLAYABLE_MAX_Z, z)),
  }
}

const projectPointToIslandBand = (angle: number, radialBlend: number, y: number | null = null): Vector3Like => {
  const bandRadius = islandEdgeRadius(angle, ISLAND_TOP_RADIUS + (ISLAND_BOTTOM_RADIUS - ISLAND_TOP_RADIUS) * radialBlend)
  const bandX = Math.cos(angle) * bandRadius
  const bandZ = Math.sin(angle) * bandRadius

  return {
    x: bandX,
    y: y ?? getIslandSurfaceHeight(bandX, bandZ),
    z: bandZ,
  }
}

export function projectPointToFishWaterBand(x: number, z: number): Vector3Like {
  const radial = Math.hypot(x, z)
  const angle = radial < 0.0001 ? 0 : Math.atan2(z, x)
  return projectPointToIslandBand(angle, FISH_WATER_BAND_BLEND, SHALLOW_WATER_Y)
}

const projectPointToNorthBankEdge = (x: number, z: number, inset: number, fishBand = false): Vector3Like => {
  const clampedX = Math.max(-NORTH_BANK_HALF_WIDTH, Math.min(NORTH_BANK_HALF_WIDTH, x))
  const southEdge = getRiverClanNorthBankSouthEdgeZ(clampedX)
  const northEdge = getRiverClanNorthBankNorthEdgeZ(clampedX)
  const southCandidateZ = fishBand ? southEdge + inset : southEdge - inset
  const northCandidateZ = fishBand ? northEdge - inset : northEdge + inset
  const eastCandidateX = fishBand ? NORTH_BANK_HALF_WIDTH + inset : NORTH_BANK_HALF_WIDTH - inset
  const westCandidateX = fishBand ? -NORTH_BANK_HALF_WIDTH - inset : -NORTH_BANK_HALF_WIDTH + inset
  const clampedZ = Math.max(northEdge, Math.min(southEdge, z))

  const candidates: Vector3Like[] = [
    { x: clampedX, y: SHALLOW_WATER_Y, z: southCandidateZ },
    { x: clampedX, y: SHALLOW_WATER_Y, z: northCandidateZ },
    { x: eastCandidateX, y: SHALLOW_WATER_Y, z: clampedZ },
    { x: westCandidateX, y: SHALLOW_WATER_Y, z: clampedZ },
  ]

  let best = candidates[0]
  let bestDistance = Number.POSITIVE_INFINITY
  for (const candidate of candidates) {
    const distance = Math.hypot(candidate.x - x, candidate.z - z)
    if (distance < bestDistance) {
      best = candidate
      bestDistance = distance
    }
  }

  if (fishBand) {
    return best
  }

  return {
    x: best.x,
    y: getRiverClanSurfaceHeight(best.x, best.z),
    z: best.z,
  }
}

export function projectPointToRiverClanFishWaterBand(x: number, z: number): Vector3Like {
  const islandCandidate = projectPointToFishWaterBand(x, z)
  const bankCandidate = projectPointToNorthBankEdge(x, z, NORTH_BANK_FISH_BAND_OFFSET, true)

  const islandDistance = Math.hypot(islandCandidate.x - x, islandCandidate.z - z)
  const bankDistance = Math.hypot(bankCandidate.x - x, bankCandidate.z - z)

  return bankDistance < islandDistance ? bankCandidate : islandCandidate
}

export function projectPointToIslandWaterEdge(x: number, z: number): Vector3Like {
  const radial = Math.hypot(x, z)
  if (radial < 0.0001) {
    return { x: 0, y: LAND_SURFACE_Y, z: 0 }
  }

  const angle = Math.atan2(z, x)
  return projectPointToIslandBand(angle, WATER_EDGE_ACCESS_BLEND)
}

const findRiverClanInlandPool = (x: number, z: number): RiverClanInlandPoolDescriptor | null => {
  for (const pool of RIVERCLAN_INLAND_POOLS) {
    if (Math.hypot(x - pool.x, z - pool.z) <= pool.radius) {
      return pool
    }
  }

  return null
}

/** Where a cat stands to drink from an inland pool: on the rim, on the side facing the heart of camp. */
const projectPointToInlandPoolRim = (pool: RiverClanInlandPoolDescriptor): Vector3Like => {
  const distanceToCamp = Math.hypot(pool.x, pool.z)
  const towardCampX = distanceToCamp > 0.0001 ? -pool.x / distanceToCamp : 0
  const towardCampZ = distanceToCamp > 0.0001 ? -pool.z / distanceToCamp : 1
  const rimX = pool.x + towardCampX * pool.radius * INLAND_POOL_DRINK_RADIUS_SCALE
  const rimZ = pool.z + towardCampZ * pool.radius * INLAND_POOL_DRINK_RADIUS_SCALE

  return { x: rimX, y: getRiverClanSurfaceHeight(rimX, rimZ), z: rimZ }
}

const sampleInlandPoolWaterY = (pool: RiverClanInlandPoolDescriptor): number => {
  const waterRadius = pool.radius * INLAND_POOL_WATER_RADIUS_SCALE
  let highest = getRiverClanSurfaceHeight(pool.x, pool.z)
  for (let index = 0; index < 16; index += 1) {
    const angle = (index / 16) * TAU
    highest = Math.max(highest, getRiverClanSurfaceHeight(pool.x + Math.cos(angle) * waterRadius, pool.z + Math.sin(angle) * waterRadius))
  }

  const onIsland = Math.hypot(pool.x, pool.z) < ISLAND_TOP_RADIUS
  return highest + (onIsland ? INLAND_POOL_ISLAND_WATER_LIFT : INLAND_POOL_BANK_WATER_LIFT)
}

export const RIVERCLAN_INLAND_POOL_WATER_FEATURES: readonly TerrainPoolWaterFeatureDescriptor[] = RIVERCLAN_INLAND_POOLS.map((pool, index) => {
  const stretch = 1 + (seededNoise(index * 5.3 + 1.1) - 0.5) * 0.24
  return {
    id: pool.id,
    kind: 'pool',
    center: { x: pool.x, z: pool.z },
    radiusX: pool.radius * INLAND_POOL_WATER_RADIUS_SCALE * stretch,
    radiusZ: (pool.radius * INLAND_POOL_WATER_RADIUS_SCALE) / stretch,
    bankRadiusX: pool.radius * INLAND_POOL_BANK_RADIUS_SCALE * stretch,
    bankRadiusZ: (pool.radius * INLAND_POOL_BANK_RADIUS_SCALE) / stretch,
    waterY: sampleInlandPoolWaterY(pool),
  }
})

export function projectPointToRiverClanWaterEdge(x: number, z: number): Vector3Like {
  const inlandPool = findRiverClanInlandPool(x, z)
  if (inlandPool) {
    return projectPointToInlandPoolRim(inlandPool)
  }

  const islandCandidate = projectPointToIslandWaterEdge(x, z)
  const bankCandidate = projectPointToNorthBankEdge(x, z, NORTH_BANK_SHORE_INSET)

  const islandDistance = Math.hypot(islandCandidate.x - x, islandCandidate.z - z)
  const bankDistance = Math.hypot(bankCandidate.x - x, bankCandidate.z - z)

  return bankDistance < islandDistance ? bankCandidate : islandCandidate
}