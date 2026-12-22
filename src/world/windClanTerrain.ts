import type { Vector3Like } from '../types'
import type { TerrainCliffWallDescriptor, TerrainStripLandformDescriptor, TerrainWaterFeatureDescriptor } from './clanWorld'
import { LAND_SURFACE_Y, SHALLOW_WATER_Y, WORLD_LAYOUT_SCALE } from './layoutConstants'

// WindClan moorland terrain (first-arc canon): open, treeless rolling uplands
// of gorse and heather northeast of Fourtrees. World orientation matches the
// object copy: +x = east, +z = north. The gorge (with the river far below)
// falls away along the western boundary toward RiverClan, Fourtrees sits in
// the southwest corner, the Twoleg farm and the long rise toward Highstones
// hold the northern edge, and the camp is a sandy hollow ringed by gorse and
// heather in the open heart of the moor.
export const WINDCLAN_WORLD_SCALE = 1.35

const scale = (value: number): number => value * WORLD_LAYOUT_SCALE * WINDCLAN_WORLD_SCALE

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))

const smoothstep = (value: number): number => {
  const clamped = clamp01(value)
  return clamped * clamped * (3 - 2 * clamped)
}

const inverseSmoothstep = (value: number): number => 1 - smoothstep(value)

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value))

export const WINDCLAN_CAMP_RADIUS = scale(56)
export const WINDCLAN_TOP_RADIUS = scale(68)
export const WINDCLAN_BOTTOM_RADIUS = scale(76)
export const WINDCLAN_TOP_INSET = scale(2.0)
export const WINDCLAN_TOP_CAP_OFFSET = scale(1.0)

const WINDCLAN_HALF_WIDTH = scale(48)
const WINDCLAN_MIN_X = -WINDCLAN_HALF_WIDTH
const WINDCLAN_MAX_X = WINDCLAN_HALF_WIDTH
// +z = north (Highstones/farm side), -z = south (Fourtrees side).
const WINDCLAN_BASE_SOUTH_EDGE_Z = scale(-44)
const WINDCLAN_BASE_NORTH_EDGE_Z = scale(45)
const WINDCLAN_BOUNDARY_MARGIN = scale(0.9)

const WINDCLAN_HOLLOW_RADIUS_X = scale(15)
const WINDCLAN_HOLLOW_RADIUS_Z = scale(13)
const WINDCLAN_HOLLOW_WALL_WIDTH = 0.22
const WINDCLAN_INTERNAL_WATER_SURFACE_Y = LAND_SURFACE_Y - 0.34
const WINDCLAN_STREAM_HALF_WIDTH = scale(1.7)
const WINDCLAN_STREAM_BANK_BLEND = scale(4.6)
const WINDCLAN_STREAM_ACCESS_MARGIN = scale(0.96)
const WINDCLAN_POOL_ACCESS_MARGIN = scale(0.74)

// A narrow moorland stream trickles off the northern rise and slips southwest
// across the moor before spilling over the gorge rim at the western boundary.
const WINDCLAN_STREAM_POINTS = [
  { x: scale(10.0), z: scale(43.0) },
  { x: scale(5.0), z: scale(34.0) },
  { x: scale(-3.0), z: scale(27.0) },
  { x: scale(-12.0), z: scale(21.0) },
  { x: scale(-21.0), z: scale(16.0) },
  { x: scale(-30.0), z: scale(12.5) },
  { x: scale(-40.0), z: scale(10.0) },
  { x: scale(-47.5), z: scale(9.0) },
] as const

const WINDCLAN_POOL_FEATURES = [
  { id: 'moor-spring', center: { x: scale(28.0), z: scale(6.0) }, radiusX: scale(3.0), radiusZ: scale(2.5), depth: 0.24 },
  { id: 'rain-hollow', center: { x: scale(26.0), z: scale(-32.0) }, radiusX: scale(2.8), radiusZ: scale(2.3), depth: 0.2 },
  { id: 'peat-pool', center: { x: scale(-22.0), z: scale(-12.0) }, radiusX: scale(2.5), radiusZ: scale(2.1), depth: 0.2 },
] as const

// The river runs through the gorge just beyond the western edge of the moor. Both the river
// strip and the far wall are scenery: they lie outside the walkable ground, and a cat can
// only look down at them from the rim.
const WINDCLAN_GORGE_RIVER_X = -51.5
const WINDCLAN_GORGE_FAR_WALL_X = -54.2
const WINDCLAN_GORGE_Z = [-24, -15, -6, 3, 12, 21, 29] as const
const gorgeWander = (z: number): number => Math.sin(z * 0.21 + 0.6) * 0.7

export const WINDCLAN_GORGE_WALL: TerrainCliffWallDescriptor = {
  id: 'windclan-gorge-far-wall',
  points: WINDCLAN_GORGE_Z.map((z) => ({ x: scale(WINDCLAN_GORGE_FAR_WALL_X + gorgeWander(z)), z: scale(z) })),
  height: 2.6,
  topDepth: scale(5),
  raisedSide: 'right',
  material: 'grey-rock',
  topVegetation: 'grass',
}

export const WINDCLAN_WATER_FEATURES: readonly TerrainWaterFeatureDescriptor[] = [
  {
    id: 'windclan-moor-stream',
    kind: 'stream',
    points: WINDCLAN_STREAM_POINTS,
    halfWidth: WINDCLAN_STREAM_HALF_WIDTH,
    bankHalfWidth: WINDCLAN_STREAM_HALF_WIDTH + scale(1.5),
    waterY: WINDCLAN_INTERNAL_WATER_SURFACE_Y + 0.03,
  },
  {
    id: 'windclan-gorge-river',
    kind: 'stream',
    points: WINDCLAN_GORGE_Z.map((z) => ({ x: scale(WINDCLAN_GORGE_RIVER_X + gorgeWander(z) * 0.5), z: scale(z) })),
    halfWidth: scale(1.9),
    bankHalfWidth: scale(1.9),
    waterY: LAND_SURFACE_Y - 1.58,
  },
  ...WINDCLAN_POOL_FEATURES.map(({ id, center, radiusX, radiusZ }) => ({
    id,
    kind: 'pool' as const,
    center,
    radiusX,
    radiusZ,
    bankRadiusX: radiusX + scale(1.05),
    bankRadiusZ: radiusZ + scale(0.9),
    waterY: WINDCLAN_INTERNAL_WATER_SURFACE_Y + 0.03,
  })),
]

export const WINDCLAN_CAMP_CENTER: Vector3Like = { x: scale(6), y: LAND_SURFACE_Y, z: scale(-2) }
export const WINDCLAN_CAMP_ENTRANCE: Vector3Like = { x: scale(-5), y: LAND_SURFACE_Y, z: scale(-11.5) }
export const WINDCLAN_TALLROCK_POINT: Vector3Like = { x: scale(8), y: LAND_SURFACE_Y, z: scale(2) }
export const WINDCLAN_VISITOR_APPROACH_POINT: Vector3Like = { x: scale(-32), y: LAND_SURFACE_Y, z: scale(-28) }

export const WINDCLAN_LANDMARK_POINTS = {
  outlookRock: { x: scale(30), y: LAND_SURFACE_Y, z: scale(18) },
  fourtrees: { x: scale(-39), y: LAND_SURFACE_Y, z: scale(-34) },
  gorgeRim: { x: scale(-43), y: LAND_SURFACE_Y, z: scale(3) },
  badgerSet: { x: scale(-30), y: LAND_SURFACE_Y, z: scale(-15) },
  twolegFarm: { x: scale(-26), y: LAND_SURFACE_Y, z: scale(36) },
  highstonesRise: { x: scale(-6), y: LAND_SURFACE_Y, z: scale(42) },
} as const

export const WINDCLAN_PREDATOR_ENTRY_POINTS: readonly Vector3Like[] = [
  WINDCLAN_LANDMARK_POINTS.twolegFarm,
  WINDCLAN_LANDMARK_POINTS.fourtrees,
  { x: scale(42), y: LAND_SURFACE_Y, z: scale(-20) },
  { x: scale(-16), y: LAND_SURFACE_Y, z: scale(-40) },
]

const getWindClanSouthEdgeZ = (x: number): number => {
  const normalizedX = x / Math.max(WINDCLAN_HALF_WIDTH, 0.0001)
  return (
    WINDCLAN_BASE_SOUTH_EDGE_Z +
    Math.cos(normalizedX * Math.PI * 0.78 + 0.34) * scale(3.2) +
    Math.sin(normalizedX * Math.PI * 2.15 - 0.52) * scale(1.5) +
    Math.cos(normalizedX * Math.PI * 4.6 + 0.72) * scale(0.6)
  )
}

const getWindClanNorthEdgeZ = (x: number): number => {
  const normalizedX = x / Math.max(WINDCLAN_HALF_WIDTH, 0.0001)
  return (
    WINDCLAN_BASE_NORTH_EDGE_Z -
    Math.cos(normalizedX * Math.PI * 0.72 - 0.24) * scale(3.8) +
    Math.sin(normalizedX * Math.PI * 1.95 + 0.62) * scale(1.7) +
    Math.sin(normalizedX * Math.PI * 4.2 - 0.66) * scale(0.7)
  )
}

const isInsideWindClanTerritory = (x: number, z: number): boolean => {
  if (x < WINDCLAN_MIN_X || x > WINDCLAN_MAX_X) {
    return false
  }

  return z >= getWindClanSouthEdgeZ(x) && z <= getWindClanNorthEdgeZ(x)
}

const getWindClanBoundaryDistance = (x: number, z: number): number => {
  const southEdge = getWindClanSouthEdgeZ(x)
  const northEdge = getWindClanNorthEdgeZ(x)
  return Math.min(x - WINDCLAN_MIN_X, WINDCLAN_MAX_X - x, z - southEdge, northEdge - z)
}

const getDistanceToSegment = (pointX: number, pointZ: number, start: Pick<Vector3Like, 'x' | 'z'>, end: Pick<Vector3Like, 'x' | 'z'>): number => {
  const dx = end.x - start.x
  const dz = end.z - start.z
  const lengthSquared = dx * dx + dz * dz
  if (lengthSquared <= 0.0001) {
    return Math.hypot(pointX - start.x, pointZ - start.z)
  }

  const projection = ((pointX - start.x) * dx + (pointZ - start.z) * dz) / lengthSquared
  const clampedProjection = clamp01(projection)
  const closestX = start.x + dx * clampedProjection
  const closestZ = start.z + dz * clampedProjection
  return Math.hypot(pointX - closestX, pointZ - closestZ)
}

const projectPointToSegment = (
  pointX: number,
  pointZ: number,
  start: Pick<Vector3Like, 'x' | 'z'>,
  end: Pick<Vector3Like, 'x' | 'z'>,
): Pick<Vector3Like, 'x' | 'z'> => {
  const dx = end.x - start.x
  const dz = end.z - start.z
  const lengthSquared = dx * dx + dz * dz
  if (lengthSquared <= 0.0001) {
    return { x: start.x, z: start.z }
  }

  const projection = ((pointX - start.x) * dx + (pointZ - start.z) * dz) / lengthSquared
  const clampedProjection = clamp01(projection)
  return {
    x: start.x + dx * clampedProjection,
    z: start.z + dz * clampedProjection,
  }
}

const getWindClanClosestStreamProjection = (
  x: number,
  z: number,
): { point: Pick<Vector3Like, 'x' | 'z'>; start: Pick<Vector3Like, 'x' | 'z'>; end: Pick<Vector3Like, 'x' | 'z'>; distance: number } => {
  let bestPoint = WINDCLAN_STREAM_POINTS[0]
  let bestStart = WINDCLAN_STREAM_POINTS[0]
  let bestEnd = WINDCLAN_STREAM_POINTS[1]
  let bestDistance = Number.POSITIVE_INFINITY

  for (let index = 0; index < WINDCLAN_STREAM_POINTS.length - 1; index += 1) {
    const start = WINDCLAN_STREAM_POINTS[index]
    const end = WINDCLAN_STREAM_POINTS[index + 1]
    const projected = projectPointToSegment(x, z, start, end)
    const distance = Math.hypot(x - projected.x, z - projected.z)
    if (distance < bestDistance) {
      bestDistance = distance
      bestPoint = projected
      bestStart = start
      bestEnd = end
    }
  }

  return {
    point: bestPoint,
    start: bestStart,
    end: bestEnd,
    distance: bestDistance,
  }
}

const getWindClanPoolInfluence = (x: number, z: number, radiusX: number, radiusZ: number, blendScale = 1): number => {
  const dx = x / Math.max(radiusX * blendScale, 0.0001)
  const dz = z / Math.max(radiusZ * blendScale, 0.0001)
  const distance = Math.hypot(dx, dz)
  if (distance >= 1) {
    return 0
  }

  return inverseSmoothstep(distance)
}

const isPointInWindClanInternalPool = (x: number, z: number): boolean =>
  WINDCLAN_POOL_FEATURES.some(({ center, radiusX, radiusZ }) => {
    const dx = (x - center.x) / Math.max(radiusX, 0.0001)
    const dz = (z - center.z) / Math.max(radiusZ, 0.0001)
    return Math.hypot(dx, dz) <= 1
  })

const isPointInWindClanInternalStream = (x: number, z: number): boolean =>
  getWindClanClosestStreamProjection(x, z).distance <= WINDCLAN_STREAM_HALF_WIDTH

const isPointInWindClanInternalWater = (x: number, z: number): boolean =>
  isPointInWindClanInternalStream(x, z) || isPointInWindClanInternalPool(x, z)

const getNearestWindClanPool = (
  x: number,
  z: number,
): { center: Pick<Vector3Like, 'x' | 'z'>; radiusX: number; radiusZ: number; depth: number; distance: number } => {
  let bestPool: (typeof WINDCLAN_POOL_FEATURES)[number] = WINDCLAN_POOL_FEATURES[0]
  let bestDistance = Number.POSITIVE_INFINITY

  for (const pool of WINDCLAN_POOL_FEATURES) {
    const distance = Math.hypot(x - pool.center.x, z - pool.center.z)
    if (distance < bestDistance) {
      bestDistance = distance
      bestPool = pool
    }
  }

  return { ...bestPool, distance: bestDistance }
}

const getNearestWindClanWaterSurfacePoint = (
  x: number,
  z: number,
):
  | { kind: 'stream'; point: Pick<Vector3Like, 'x' | 'z'>; start: Pick<Vector3Like, 'x' | 'z'>; end: Pick<Vector3Like, 'x' | 'z'>; distance: number }
  | { kind: 'pool'; center: Pick<Vector3Like, 'x' | 'z'>; radiusX: number; radiusZ: number; depth: number; distance: number } => {
  const stream = getWindClanClosestStreamProjection(x, z)
  const pool = getNearestWindClanPool(x, z)
  return stream.distance <= pool.distance
    ? { kind: 'stream', point: stream.point, start: stream.start, end: stream.end, distance: stream.distance }
    : { kind: 'pool', center: pool.center, radiusX: pool.radiusX, radiusZ: pool.radiusZ, depth: pool.depth, distance: pool.distance }
}

const getWindClanEllipseRadiusAlongDirection = (directionX: number, directionZ: number, radiusX: number, radiusZ: number): number => {
  const denominator = Math.hypot(directionX / Math.max(radiusX, 0.0001), directionZ / Math.max(radiusZ, 0.0001))
  if (denominator <= 0.0001) {
    return Math.min(radiusX, radiusZ)
  }

  return 1 / denominator
}

const getHollowDistance = (x: number, z: number): number => {
  const dx = (x - WINDCLAN_CAMP_CENTER.x) / Math.max(WINDCLAN_HOLLOW_RADIUS_X, 0.0001)
  const dz = (z - WINDCLAN_CAMP_CENTER.z) / Math.max(WINDCLAN_HOLLOW_RADIUS_Z, 0.0001)
  return Math.hypot(dx, dz)
}

const getEllipticalInfluence = (x: number, z: number, center: Pick<Vector3Like, 'x' | 'z'>, radiusX: number, radiusZ: number): number => {
  const dx = (x - center.x) / Math.max(radiusX, 0.0001)
  const dz = (z - center.z) / Math.max(radiusZ, 0.0001)
  const distance = Math.hypot(dx, dz)
  if (distance >= 1) {
    return 0
  }

  return inverseSmoothstep(distance)
}

const getWindClanMoorUndulation = (x: number, z: number): number => {
  const broad = Math.sin(x * 0.052 - 0.44) * 0.16 + Math.cos(z * 0.058 + 0.52) * 0.13
  const rises = Math.sin((x + z) * 0.105 - 0.36) * 0.07 + Math.cos((x - z) * 0.095 + 0.62) * 0.06
  return broad + rises
}

const getWindClanStreamCut = (x: number, z: number): number => {
  const streamDistance = getWindClanClosestStreamProjection(x, z).distance
  const streamBlend = inverseSmoothstep((streamDistance - WINDCLAN_STREAM_HALF_WIDTH) / Math.max(WINDCLAN_STREAM_BANK_BLEND, 0.0001))
  return -0.16 * streamBlend
}

const getWindClanPoolCut = (x: number, z: number): number => {
  let deepestCut = 0

  for (const { center, radiusX, radiusZ, depth } of WINDCLAN_POOL_FEATURES) {
    const influence = getWindClanPoolInfluence(x - center.x, z - center.z, radiusX, radiusZ, 1.5)
    deepestCut = Math.min(deepestCut, -depth * influence)
  }

  return deepestCut
}

const getWindClanHollowWallRise = (x: number, z: number): number => {
  const hollowDistance = getHollowDistance(x, z)
  const wallBlend = Math.exp(-((hollowDistance - 1.03) * (hollowDistance - 1.03)) / (2 * WINDCLAN_HOLLOW_WALL_WIDTH * WINDCLAN_HOLLOW_WALL_WIDTH))
  const entranceDistance = getDistanceToSegment(x, z, WINDCLAN_CAMP_ENTRANCE, WINDCLAN_CAMP_CENTER)
  const entranceCut = inverseSmoothstep((entranceDistance - scale(2.8)) / Math.max(scale(2.3), 0.0001))
  return wallBlend * (0.42 - entranceCut * 0.34)
}

const getWindClanLandmarkRelief = (x: number, z: number): number => {
  const outlookRockRise =
    getEllipticalInfluence(x, z, WINDCLAN_LANDMARK_POINTS.outlookRock, scale(6.4), scale(5.2)) * 0.68 +
    getEllipticalInfluence(x, z, { x: scale(33), z: scale(16) }, scale(3.4), scale(2.8)) * 0.22
  const fourtreesHollowCut = getEllipticalInfluence(x, z, WINDCLAN_LANDMARK_POINTS.fourtrees, scale(9.0), scale(7.0)) * -0.26
  const badgerSetMound = getEllipticalInfluence(x, z, WINDCLAN_LANDMARK_POINTS.badgerSet, scale(5.2), scale(4.2)) * 0.24
  const tallrockRise = getEllipticalInfluence(x, z, WINDCLAN_TALLROCK_POINT, scale(4.0), scale(3.2)) * 0.58
  const gorgeCut = getEllipticalInfluence(x, z, { x: scale(-48), z: scale(9) }, scale(8.5), scale(17) ) * -0.85
  const northRise = smoothstep((z - scale(28)) / Math.max(scale(16), 0.0001)) * 0.62
  const highstonesShoulder = getEllipticalInfluence(x, z, { x: scale(-8), z: scale(46) }, scale(20), scale(9)) * 0.3
  const farmFlat = getEllipticalInfluence(x, z, WINDCLAN_LANDMARK_POINTS.twolegFarm, scale(9.5), scale(6.5)) * -0.22
  return outlookRockRise + fourtreesHollowCut + badgerSetMound + tallrockRise + gorgeCut + northRise + highstonesShoulder + farmFlat
}

const getWindClanHollowFloorHeight = (x: number, z: number): number => {
  const sandNoise = Math.sin(x * 0.24 + z * 0.16) * 0.03 + Math.cos(z * 0.27 - x * 0.11) * 0.028
  return LAND_SURFACE_Y - 0.4 + sandNoise
}

export const getWindClanSurfaceHeight = (x: number, z: number): number => {
  if (!isInsideWindClanTerritory(x, z)) {
    return SHALLOW_WATER_Y
  }

  const inInternalWater = isPointInWindClanInternalWater(x, z)
  const hollowDistance = getHollowDistance(x, z)
  const hollowCore = inverseSmoothstep((hollowDistance - 0.06) / Math.max(0.98, 0.0001))
  let surface =
    LAND_SURFACE_Y + getWindClanMoorUndulation(x, z) + getWindClanLandmarkRelief(x, z) + getWindClanStreamCut(x, z) + getWindClanPoolCut(x, z)

  surface = surface * (1 - hollowCore) + getWindClanHollowFloorHeight(x, z) * hollowCore
  surface += getWindClanHollowWallRise(x, z)

  const edgeFade = smoothstep(getWindClanBoundaryDistance(x, z) / Math.max(scale(6.5), 0.0001))
  surface = LAND_SURFACE_Y + (surface - LAND_SURFACE_Y) * edgeFade

  if (inInternalWater) {
    surface = Math.min(surface, WINDCLAN_INTERNAL_WATER_SURFACE_Y)
  }

  return clamp(surface, LAND_SURFACE_Y - 1.0, LAND_SURFACE_Y + 1.35)
}

export const isPointInWindClanWater = (x: number, z: number): boolean => !isInsideWindClanTerritory(x, z) || isPointInWindClanInternalWater(x, z)

export const isPointInWindClanFishWater = (x: number, z: number): boolean =>
  !isInsideWindClanTerritory(x, z) || isPointInWindClanInternalWater(x, z)

export const projectPointToWindClanWaterEdge = (x: number, z: number): Vector3Like => {
  const feature = getNearestWindClanWaterSurfacePoint(x, z)

  if (feature.kind === 'pool') {
    const campDirectionX = WINDCLAN_CAMP_CENTER.x - feature.center.x
    const campDirectionZ = WINDCLAN_CAMP_CENTER.z - feature.center.z
    const directionLength = Math.hypot(campDirectionX, campDirectionZ)
    const directionX = directionLength > 0.0001 ? campDirectionX / directionLength : -1
    const directionZ = directionLength > 0.0001 ? campDirectionZ / directionLength : 0
    const radius = getWindClanEllipseRadiusAlongDirection(directionX, directionZ, feature.radiusX, feature.radiusZ)
    const accessPoint = clampWindClanPointToPlayableArea(
      feature.center.x + directionX * (radius + WINDCLAN_POOL_ACCESS_MARGIN),
      feature.center.z + directionZ * (radius + WINDCLAN_POOL_ACCESS_MARGIN),
    )
    return {
      x: accessPoint.x,
      y: getWindClanSurfaceHeight(accessPoint.x, accessPoint.z),
      z: accessPoint.z,
    }
  }

  const segmentX = feature.end.x - feature.start.x
  const segmentZ = feature.end.z - feature.start.z
  const segmentLength = Math.hypot(segmentX, segmentZ)
  const normalX = segmentLength > 0.0001 ? -segmentZ / segmentLength : -1
  const normalZ = segmentLength > 0.0001 ? segmentX / segmentLength : 0
  const campDirectionX = WINDCLAN_CAMP_CENTER.x - feature.point.x
  const campDirectionZ = WINDCLAN_CAMP_CENTER.z - feature.point.z
  const side = normalX * campDirectionX + normalZ * campDirectionZ >= 0 ? 1 : -1
  const accessPoint = clampWindClanPointToPlayableArea(
    feature.point.x + normalX * side * (WINDCLAN_STREAM_HALF_WIDTH + WINDCLAN_STREAM_ACCESS_MARGIN),
    feature.point.z + normalZ * side * (WINDCLAN_STREAM_HALF_WIDTH + WINDCLAN_STREAM_ACCESS_MARGIN),
  )
  return {
    x: accessPoint.x,
    y: getWindClanSurfaceHeight(accessPoint.x, accessPoint.z),
    z: accessPoint.z,
  }
}

export const projectPointToWindClanFishWaterBand = (x: number, z: number): Vector3Like => {
  const feature = getNearestWindClanWaterSurfacePoint(x, z)
  if (feature.kind === 'pool') {
    return {
      x: feature.center.x,
      y: WINDCLAN_INTERNAL_WATER_SURFACE_Y,
      z: feature.center.z,
    }
  }

  return {
    x: feature.point.x,
    y: WINDCLAN_INTERNAL_WATER_SURFACE_Y,
    z: feature.point.z,
  }
}

export const clampWindClanPointToPlayableArea = (x: number, z: number): { x: number; z: number } => {
  const clampedX = clamp(x, WINDCLAN_MIN_X + WINDCLAN_BOUNDARY_MARGIN, WINDCLAN_MAX_X - WINDCLAN_BOUNDARY_MARGIN)
  const southEdge = getWindClanSouthEdgeZ(clampedX) + WINDCLAN_BOUNDARY_MARGIN
  const northEdge = getWindClanNorthEdgeZ(clampedX) - WINDCLAN_BOUNDARY_MARGIN
  return {
    x: clampedX,
    z: clamp(z, southEdge, northEdge),
  }
}

export const getWindClanTraversalWaypoint = (from: Vector3Like, to: Vector3Like): Vector3Like | null => {
  const fromInsideHollow = getHollowDistance(from.x, from.z) <= 1
  const toInsideHollow = getHollowDistance(to.x, to.z) <= 1
  if (fromInsideHollow === toInsideHollow) {
    return null
  }

  if (Math.hypot(from.x - WINDCLAN_CAMP_ENTRANCE.x, from.z - WINDCLAN_CAMP_ENTRANCE.z) <= scale(5.0)) {
    return null
  }

  if (Math.hypot(to.x - WINDCLAN_CAMP_ENTRANCE.x, to.z - WINDCLAN_CAMP_ENTRANCE.z) <= scale(5.0)) {
    return null
  }

  // Only detour through the heather-tunnel entrance when it actually leads toward
  // the destination. If the target sits behind the hollow (the entrance is no
  // closer to it than the cat already is), routing to the entrance would push
  // the cat away from its goal and it would oscillate forever between the
  // entrance and the hollow rim, so let it path directly over the rim instead.
  const fromToTarget = Math.hypot(from.x - to.x, from.z - to.z)
  const entranceToTarget = Math.hypot(WINDCLAN_CAMP_ENTRANCE.x - to.x, WINDCLAN_CAMP_ENTRANCE.z - to.z)
  if (entranceToTarget >= fromToTarget) {
    return null
  }

  return {
    x: WINDCLAN_CAMP_ENTRANCE.x,
    y: getWindClanSurfaceHeight(WINDCLAN_CAMP_ENTRANCE.x, WINDCLAN_CAMP_ENTRANCE.z),
    z: WINDCLAN_CAMP_ENTRANCE.z,
  }
}

// The moor is a strip landform, not a round island, so a purely radial edge
// would hand shared callers (patrol waypoints, camera focus clamps) points that
// sit far outside the walkable strip. Pull the radial edge back onto the
// playable moor so every point derived from it can actually be reached.
const WINDCLAN_EDGE_INSET = scale(2.4)

export const windClanEdgeRadius = (angle: number, radius: number): number => {
  const modifier = 1 + Math.sin(angle * 2.1 - 0.36) * 0.05 + Math.cos(angle * 3.3 + 0.58) * 0.04 + Math.sin(angle * 5.4 - 0.88) * 0.02
  const wanted = radius * clamp(modifier, 0.9, 1.12)
  const directionX = Math.cos(angle)
  const directionZ = Math.sin(angle)
  const fits = (candidate: number): boolean => {
    const x = directionX * candidate
    const z = directionZ * candidate
    return isInsideWindClanTerritory(x, z) && getWindClanBoundaryDistance(x, z) >= WINDCLAN_EDGE_INSET
  }

  if (fits(wanted)) {
    return wanted
  }

  let low = 0
  let high = wanted
  for (let iteration = 0; iteration < 14; iteration += 1) {
    const middle = (low + high) * 0.5
    if (fits(middle)) {
      low = middle
    } else {
      high = middle
    }
  }

  return low
}

export const WINDCLAN_TERRAIN_LANDFORM: TerrainStripLandformDescriptor = {
  id: 'windclan-moor-terrain',
  minX: WINDCLAN_MIN_X,
  maxX: WINDCLAN_MAX_X,
  renderSouthShoreline: false,
  surfaceColor: 0x9c9a5c,
  // The descriptor's "north" edge is the lower-z boundary (Fourtrees side)
  // and its "south" edge is the higher-z boundary (Highstones side).
  getSouthEdgeZ: getWindClanNorthEdgeZ,
  getNorthEdgeZ: getWindClanSouthEdgeZ,
}
