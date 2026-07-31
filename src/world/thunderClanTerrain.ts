import type { Vector3Like } from '../types'
import type { TerrainStripLandformDescriptor, TerrainWaterFeatureDescriptor } from './clanWorld'
import { LAND_SURFACE_Y, SHALLOW_WATER_Y, WORLD_LAYOUT_SCALE } from './layoutConstants'

export const THUNDERCLAN_WORLD_SCALE = 1.5
export const THUNDERCLAN_CAMP_NORTH_SHIFT_UNITS = -22

const scale = (value: number): number => value * WORLD_LAYOUT_SCALE * THUNDERCLAN_WORLD_SCALE
const campZ = (value: number): number => scale(value + THUNDERCLAN_CAMP_NORTH_SHIFT_UNITS)

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))

const smoothstep = (value: number): number => {
  const clamped = clamp01(value)
  return clamped * clamped * (3 - 2 * clamped)
}

const inverseSmoothstep = (value: number): number => 1 - smoothstep(value)

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value))

export const THUNDERCLAN_CAMP_RADIUS = scale(60)
export const THUNDERCLAN_TOP_RADIUS = scale(74)
export const THUNDERCLAN_BOTTOM_RADIUS = scale(82)
export const THUNDERCLAN_TOP_INSET = scale(2.1)
export const THUNDERCLAN_TOP_CAP_OFFSET = scale(1.08)

const THUNDERCLAN_HALF_WIDTH = scale(50)
const THUNDERCLAN_MIN_X = -THUNDERCLAN_HALF_WIDTH
const THUNDERCLAN_MAX_X = THUNDERCLAN_HALF_WIDTH
const THUNDERCLAN_BASE_NORTH_EDGE_Z = scale(-48)
const THUNDERCLAN_BASE_SOUTH_EDGE_Z = scale(47)
const THUNDERCLAN_BOUNDARY_MARGIN = scale(0.9)

const THUNDERCLAN_RAVINE_RADIUS_X = scale(15.8)
const THUNDERCLAN_RAVINE_RADIUS_Z = scale(13.2)
const THUNDERCLAN_RAVINE_WALL_WIDTH = 0.23
const THUNDERCLAN_INTERNAL_WATER_SURFACE_Y = LAND_SURFACE_Y - 0.5
const THUNDERCLAN_STREAM_HALF_WIDTH = scale(2.7)
const THUNDERCLAN_STREAM_BANK_BLEND = scale(6.2)
const THUNDERCLAN_STREAM_ACCESS_MARGIN = scale(1.08)
const THUNDERCLAN_POOL_ACCESS_MARGIN = scale(0.78)

const THUNDERCLAN_STREAM_POINTS = [
  { x: scale(43.0), z: scale(34.0) },
  { x: scale(34.0), z: scale(28.2) },
  { x: scale(25.2), z: scale(23.2) },
  { x: scale(22.0), z: scale(12.0) },
  { x: scale(15.2), z: scale(4.2) },
  { x: scale(4.0), z: scale(-2.2) },
  { x: scale(-8.8), z: scale(1.2) },
  { x: scale(-22.8), z: scale(7.8) },
  { x: scale(-43.0), z: scale(11.4) },
] as const

const THUNDERCLAN_POOL_FEATURES = [
  { id: 'camp-drinking-pool', center: { x: scale(10.8), z: scale(-2.0) }, radiusX: scale(3.5), radiusZ: scale(2.9), depth: 0.34 },
  { id: 'ravine-pool', center: { x: scale(14.2), z: scale(6.8) }, radiusX: scale(3.2), radiusZ: scale(2.6), depth: 0.28 },
  { id: 'snakerocks-pool', center: { x: scale(24.6), z: scale(23.2) }, radiusX: scale(3.1), radiusZ: scale(2.5), depth: 0.26 },
  { id: 'twoleg-runoff', center: { x: scale(-34.8), z: scale(-12.4) }, radiusX: scale(3.2), radiusZ: scale(2.6), depth: 0.24 },
] as const

export const THUNDERCLAN_WATER_FEATURES: readonly TerrainWaterFeatureDescriptor[] = [
  {
    id: 'thunderclan-main-stream',
    kind: 'stream',
    points: THUNDERCLAN_STREAM_POINTS,
    halfWidth: THUNDERCLAN_STREAM_HALF_WIDTH,
    bankHalfWidth: THUNDERCLAN_STREAM_HALF_WIDTH + scale(1.9),
    waterY: THUNDERCLAN_INTERNAL_WATER_SURFACE_Y + 0.03,
  },
  ...THUNDERCLAN_POOL_FEATURES.map(({ id, center, radiusX, radiusZ }) => ({
    id,
    kind: 'pool' as const,
    center,
    radiusX,
    radiusZ,
    bankRadiusX: radiusX + scale(1.2),
    bankRadiusZ: radiusZ + scale(1.0),
    waterY: THUNDERCLAN_INTERNAL_WATER_SURFACE_Y + 0.03,
  })),
]

export const THUNDERCLAN_CAMP_CENTER: Vector3Like = { x: scale(-2), y: LAND_SURFACE_Y, z: campZ(6.5) }
export const THUNDERCLAN_CAMP_ENTRANCE: Vector3Like = { x: scale(-1.5), y: LAND_SURFACE_Y, z: campZ(-11.4) }
export const THUNDERCLAN_HIGHROCK_POINT: Vector3Like = { x: scale(4.4), y: LAND_SURFACE_Y, z: campZ(-2.4) }
export const THUNDERCLAN_VISITOR_APPROACH_POINT: Vector3Like = { x: scale(-34), y: LAND_SURFACE_Y, z: campZ(2.4) }

export const THUNDERCLAN_LANDMARK_POINTS = {
  tallpines: { x: scale(-30), y: LAND_SURFACE_Y, z: scale(-28) },
  greatSycamore: { x: scale(0), y: LAND_SURFACE_Y, z: scale(18) },
  owlTree: { x: scale(14), y: LAND_SURFACE_Y, z: scale(26) },
  sunningrocks: { x: scale(30), y: LAND_SURFACE_Y, z: scale(8) },
  snakerocks: { x: scale(24), y: LAND_SURFACE_Y, z: scale(27) },
  sandyHollow: { x: scale(-8), y: LAND_SURFACE_Y, z: scale(-30) },
  twolegplaceEdge: { x: scale(-40), y: LAND_SURFACE_Y, z: scale(-16) },
} as const

export const THUNDERCLAN_PREDATOR_ENTRY_POINTS: readonly Vector3Like[] = [
  THUNDERCLAN_LANDMARK_POINTS.snakerocks,
  THUNDERCLAN_LANDMARK_POINTS.sunningrocks,
  THUNDERCLAN_LANDMARK_POINTS.tallpines,
  THUNDERCLAN_LANDMARK_POINTS.owlTree,
]

const getThunderClanNorthEdgeZ = (x: number): number => {
  const normalizedX = x / Math.max(THUNDERCLAN_HALF_WIDTH, 0.0001)
  return (
    THUNDERCLAN_BASE_NORTH_EDGE_Z +
    Math.cos(normalizedX * Math.PI * 0.88) * scale(4.4) +
    Math.sin(normalizedX * Math.PI * 2.45 + 0.38) * scale(1.9) +
    Math.cos(normalizedX * Math.PI * 5.1 - 0.24) * scale(0.72)
  )
}

const getThunderClanSouthEdgeZ = (x: number): number => {
  const normalizedX = x / Math.max(THUNDERCLAN_HALF_WIDTH, 0.0001)
  return (
    THUNDERCLAN_BASE_SOUTH_EDGE_Z -
    Math.cos(normalizedX * Math.PI * 0.72 + 0.16) * scale(4.9) +
    Math.sin(normalizedX * Math.PI * 2.18 - 0.52) * scale(2.1) +
    Math.sin(normalizedX * Math.PI * 4.7 + 0.86) * scale(0.88)
  )
}

const isInsideThunderClanTerritory = (x: number, z: number): boolean => {
  if (x < THUNDERCLAN_MIN_X || x > THUNDERCLAN_MAX_X) {
    return false
  }

  return z >= getThunderClanNorthEdgeZ(x) && z <= getThunderClanSouthEdgeZ(x)
}

const getThunderClanBoundaryDistance = (x: number, z: number): number => {
  const northEdge = getThunderClanNorthEdgeZ(x)
  const southEdge = getThunderClanSouthEdgeZ(x)
  return Math.min(x - THUNDERCLAN_MIN_X, THUNDERCLAN_MAX_X - x, z - northEdge, southEdge - z)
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

const getThunderClanClosestStreamProjection = (
  x: number,
  z: number,
): { point: Pick<Vector3Like, 'x' | 'z'>; start: Pick<Vector3Like, 'x' | 'z'>; end: Pick<Vector3Like, 'x' | 'z'>; distance: number } => {
  let bestPoint = THUNDERCLAN_STREAM_POINTS[0]
  let bestStart = THUNDERCLAN_STREAM_POINTS[0]
  let bestEnd = THUNDERCLAN_STREAM_POINTS[1]
  let bestDistance = Number.POSITIVE_INFINITY

  for (let index = 0; index < THUNDERCLAN_STREAM_POINTS.length - 1; index += 1) {
    const start = THUNDERCLAN_STREAM_POINTS[index]
    const end = THUNDERCLAN_STREAM_POINTS[index + 1]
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

const getThunderClanPoolInfluence = (x: number, z: number, radiusX: number, radiusZ: number, blendScale = 1): number => {
  const dx = x / Math.max(radiusX * blendScale, 0.0001)
  const dz = z / Math.max(radiusZ * blendScale, 0.0001)
  const distance = Math.hypot(dx, dz)
  if (distance >= 1) {
    return 0
  }

  return inverseSmoothstep(distance)
}

const isPointInThunderClanInternalPool = (x: number, z: number): boolean =>
  THUNDERCLAN_POOL_FEATURES.some(({ center, radiusX, radiusZ }) => {
    const dx = (x - center.x) / Math.max(radiusX, 0.0001)
    const dz = (z - center.z) / Math.max(radiusZ, 0.0001)
    return Math.hypot(dx, dz) <= 1
  })

const isPointInThunderClanInternalStream = (x: number, z: number): boolean => getThunderClanClosestStreamProjection(x, z).distance <= THUNDERCLAN_STREAM_HALF_WIDTH

const isPointInThunderClanInternalWater = (x: number, z: number): boolean => isPointInThunderClanInternalStream(x, z) || isPointInThunderClanInternalPool(x, z)

const getNearestThunderClanPool = (
  x: number,
  z: number,
): { center: Pick<Vector3Like, 'x' | 'z'>; radiusX: number; radiusZ: number; depth: number; distance: number } => {
  let bestPool: (typeof THUNDERCLAN_POOL_FEATURES)[number] = THUNDERCLAN_POOL_FEATURES[0]
  let bestDistance = Number.POSITIVE_INFINITY

  for (const pool of THUNDERCLAN_POOL_FEATURES) {
    const distance = Math.hypot(x - pool.center.x, z - pool.center.z)
    if (distance < bestDistance) {
      bestDistance = distance
      bestPool = pool
    }
  }

  return { ...bestPool, distance: bestDistance }
}

const getNearestThunderClanWaterSurfacePoint = (
  x: number,
  z: number,
):
  | { kind: 'stream'; point: Pick<Vector3Like, 'x' | 'z'>; start: Pick<Vector3Like, 'x' | 'z'>; end: Pick<Vector3Like, 'x' | 'z'>; distance: number }
  | { kind: 'pool'; center: Pick<Vector3Like, 'x' | 'z'>; radiusX: number; radiusZ: number; depth: number; distance: number } => {
  const stream = getThunderClanClosestStreamProjection(x, z)
  const pool = getNearestThunderClanPool(x, z)
  return stream.distance <= pool.distance
    ? { kind: 'stream', point: stream.point, start: stream.start, end: stream.end, distance: stream.distance }
    : { kind: 'pool', center: pool.center, radiusX: pool.radiusX, radiusZ: pool.radiusZ, depth: pool.depth, distance: pool.distance }
}

const getThunderClanEllipseRadiusAlongDirection = (directionX: number, directionZ: number, radiusX: number, radiusZ: number): number => {
  const denominator = Math.hypot(directionX / Math.max(radiusX, 0.0001), directionZ / Math.max(radiusZ, 0.0001))
  if (denominator <= 0.0001) {
    return Math.min(radiusX, radiusZ)
  }

  return 1 / denominator
}

const getRavineDistance = (x: number, z: number): number => {
  const dx = (x - THUNDERCLAN_CAMP_CENTER.x) / Math.max(THUNDERCLAN_RAVINE_RADIUS_X, 0.0001)
  const dz = (z - THUNDERCLAN_CAMP_CENTER.z) / Math.max(THUNDERCLAN_RAVINE_RADIUS_Z, 0.0001)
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

const getThunderClanForestUndulation = (x: number, z: number): number => {
  const broad = Math.sin(x * 0.068 + 0.84) * 0.15 + Math.cos(z * 0.074 - 0.42) * 0.12
  const medium = Math.sin((x + z) * 0.11 + 0.7) * 0.08 + Math.cos((x - z) * 0.095 - 0.18) * 0.06
  return broad + medium
}

const getThunderClanStreamCut = (x: number, z: number): number => {
  const streamDistance = getThunderClanClosestStreamProjection(x, z).distance
  const streamBlend = inverseSmoothstep((streamDistance - THUNDERCLAN_STREAM_HALF_WIDTH) / Math.max(THUNDERCLAN_STREAM_BANK_BLEND, 0.0001))
  return -0.22 * streamBlend
}

const getThunderClanPoolCut = (x: number, z: number): number => {
  let deepestCut = 0

  for (const { center, radiusX, radiusZ, depth } of THUNDERCLAN_POOL_FEATURES) {
    const influence = getThunderClanPoolInfluence(x - center.x, z - center.z, radiusX, radiusZ, 1.52)
    deepestCut = Math.min(deepestCut, -depth * influence)
  }

  return deepestCut
}

const getThunderClanRavineWallRise = (x: number, z: number): number => {
  const ravineDistance = getRavineDistance(x, z)
  const wallBlend = Math.exp(-((ravineDistance - 1.03) * (ravineDistance - 1.03)) / (2 * THUNDERCLAN_RAVINE_WALL_WIDTH * THUNDERCLAN_RAVINE_WALL_WIDTH))
  const entranceDistance = getDistanceToSegment(x, z, THUNDERCLAN_CAMP_ENTRANCE, THUNDERCLAN_CAMP_CENTER)
  const entranceCut = inverseSmoothstep((entranceDistance - scale(3.3)) / Math.max(scale(2.6), 0.0001))
  return wallBlend * (0.78 - entranceCut * 0.58)
}

const getThunderClanLandmarkRelief = (x: number, z: number): number => {
  const highrockRise = getEllipticalInfluence(x, z, THUNDERCLAN_HIGHROCK_POINT, scale(5.2), scale(3.8)) * 1.08
  const medicineShelfRise = getEllipticalInfluence(x, z, { x: scale(12.5), z: campZ(1.5) }, scale(4.2), scale(3.8)) * 0.34
  const eldersShelfRise = getEllipticalInfluence(x, z, { x: scale(11.5), z: campZ(11.5) }, scale(4.8), scale(3.6)) * 0.3
  const sunningrocksRise =
    getEllipticalInfluence(x, z, THUNDERCLAN_LANDMARK_POINTS.sunningrocks, scale(6.2), scale(4.6)) * 0.52 +
    getEllipticalInfluence(x, z, { x: scale(34), z: scale(9) }, scale(4.5), scale(3.1)) * 0.34
  const snakerocksRise =
    getEllipticalInfluence(x, z, THUNDERCLAN_LANDMARK_POINTS.snakerocks, scale(5.8), scale(4.2)) * 0.42 +
    getEllipticalInfluence(x, z, { x: scale(20), z: scale(31) }, scale(3.7), scale(2.9)) * 0.28
  const tallpinesRidge = getEllipticalInfluence(x, z, THUNDERCLAN_LANDMARK_POINTS.tallpines, scale(7.5), scale(5.2)) * 0.26
  const sycamoreRise = getEllipticalInfluence(x, z, THUNDERCLAN_LANDMARK_POINTS.greatSycamore, scale(5.4), scale(5.1)) * 0.32
  const sandyHollowCut = getEllipticalInfluence(x, z, THUNDERCLAN_LANDMARK_POINTS.sandyHollow, scale(7.6), scale(5.7)) * -0.46
  const twolegEdgeShelf = getEllipticalInfluence(x, z, THUNDERCLAN_LANDMARK_POINTS.twolegplaceEdge, scale(7.2), scale(4.4)) * 0.16
  return highrockRise + medicineShelfRise + eldersShelfRise + sunningrocksRise + snakerocksRise + tallpinesRidge + sycamoreRise + sandyHollowCut + twolegEdgeShelf
}

const getThunderClanRavineFloorHeight = (x: number, z: number): number => {
  const sandyNoise = Math.sin(x * 0.19 + z * 0.13) * 0.05 + Math.cos(z * 0.23 - x * 0.08) * 0.04
  return LAND_SURFACE_Y - 1.04 + sandyNoise
}

export const getThunderClanSurfaceHeight = (x: number, z: number): number => {
  if (!isInsideThunderClanTerritory(x, z)) {
    return SHALLOW_WATER_Y
  }

  const inInternalWater = isPointInThunderClanInternalWater(x, z)
  const ravineDistance = getRavineDistance(x, z)
  const ravineCore = inverseSmoothstep((ravineDistance - 0.06) / Math.max(0.98, 0.0001))
  let surface = LAND_SURFACE_Y + getThunderClanForestUndulation(x, z) + getThunderClanLandmarkRelief(x, z) + getThunderClanStreamCut(x, z) + getThunderClanPoolCut(x, z)

  surface = surface * (1 - ravineCore) + getThunderClanRavineFloorHeight(x, z) * ravineCore
  surface += getThunderClanRavineWallRise(x, z)

  const edgeFade = smoothstep(getThunderClanBoundaryDistance(x, z) / Math.max(scale(6.5), 0.0001))
  surface = LAND_SURFACE_Y + (surface - LAND_SURFACE_Y) * edgeFade

  if (inInternalWater) {
    surface = Math.min(surface, THUNDERCLAN_INTERNAL_WATER_SURFACE_Y)
  }

  return clamp(surface, LAND_SURFACE_Y - 1.12, LAND_SURFACE_Y + 1.48)
}

export const isPointInThunderClanWater = (x: number, z: number): boolean => !isInsideThunderClanTerritory(x, z) || isPointInThunderClanInternalWater(x, z)

export const isPointInThunderClanFishWater = (x: number, z: number): boolean => !isInsideThunderClanTerritory(x, z) || isPointInThunderClanInternalWater(x, z)

export const projectPointToThunderClanWaterEdge = (x: number, z: number): Vector3Like => {
  const feature = getNearestThunderClanWaterSurfacePoint(x, z)

  if (feature.kind === 'pool') {
    const campDirectionX = THUNDERCLAN_CAMP_CENTER.x - feature.center.x
    const campDirectionZ = THUNDERCLAN_CAMP_CENTER.z - feature.center.z
    const directionLength = Math.hypot(campDirectionX, campDirectionZ)
    const directionX = directionLength > 0.0001 ? campDirectionX / directionLength : -1
    const directionZ = directionLength > 0.0001 ? campDirectionZ / directionLength : 0
    const radius = getThunderClanEllipseRadiusAlongDirection(directionX, directionZ, feature.radiusX, feature.radiusZ)
    const accessPoint = clampThunderClanPointToPlayableArea(
      feature.center.x + directionX * (radius + THUNDERCLAN_POOL_ACCESS_MARGIN),
      feature.center.z + directionZ * (radius + THUNDERCLAN_POOL_ACCESS_MARGIN),
    )
    return {
      x: accessPoint.x,
      y: getThunderClanSurfaceHeight(accessPoint.x, accessPoint.z),
      z: accessPoint.z,
    }
  }

  const segmentX = feature.end.x - feature.start.x
  const segmentZ = feature.end.z - feature.start.z
  const segmentLength = Math.hypot(segmentX, segmentZ)
  const normalX = segmentLength > 0.0001 ? -segmentZ / segmentLength : -1
  const normalZ = segmentLength > 0.0001 ? segmentX / segmentLength : 0
  const campDirectionX = THUNDERCLAN_CAMP_CENTER.x - feature.point.x
  const campDirectionZ = THUNDERCLAN_CAMP_CENTER.z - feature.point.z
  const side = normalX * campDirectionX + normalZ * campDirectionZ >= 0 ? 1 : -1
  const accessPoint = clampThunderClanPointToPlayableArea(
    feature.point.x + normalX * side * (THUNDERCLAN_STREAM_HALF_WIDTH + THUNDERCLAN_STREAM_ACCESS_MARGIN),
    feature.point.z + normalZ * side * (THUNDERCLAN_STREAM_HALF_WIDTH + THUNDERCLAN_STREAM_ACCESS_MARGIN),
  )
  return {
    x: accessPoint.x,
    y: getThunderClanSurfaceHeight(accessPoint.x, accessPoint.z),
    z: accessPoint.z,
  }
}

export const projectPointToThunderClanFishWaterBand = (x: number, z: number): Vector3Like => {
  const feature = getNearestThunderClanWaterSurfacePoint(x, z)
  if (feature.kind === 'pool') {
    return {
      x: feature.center.x,
      y: THUNDERCLAN_INTERNAL_WATER_SURFACE_Y,
      z: feature.center.z,
    }
  }

  return {
    x: feature.point.x,
    y: THUNDERCLAN_INTERNAL_WATER_SURFACE_Y,
    z: feature.point.z,
  }
}

export const clampThunderClanPointToPlayableArea = (x: number, z: number): { x: number; z: number } => {
  const clampedX = clamp(x, THUNDERCLAN_MIN_X + THUNDERCLAN_BOUNDARY_MARGIN, THUNDERCLAN_MAX_X - THUNDERCLAN_BOUNDARY_MARGIN)
  const northEdge = getThunderClanNorthEdgeZ(clampedX) + THUNDERCLAN_BOUNDARY_MARGIN
  const southEdge = getThunderClanSouthEdgeZ(clampedX) - THUNDERCLAN_BOUNDARY_MARGIN
  return {
    x: clampedX,
    z: clamp(z, northEdge, southEdge),
  }
}

export const getThunderClanTraversalWaypoint = (from: Vector3Like, to: Vector3Like): Vector3Like | null => {
  const fromInsideRavine = getRavineDistance(from.x, from.z) <= 1
  const toInsideRavine = getRavineDistance(to.x, to.z) <= 1
  if (fromInsideRavine === toInsideRavine) {
    return null
  }

  if (Math.hypot(from.x - THUNDERCLAN_CAMP_ENTRANCE.x, from.z - THUNDERCLAN_CAMP_ENTRANCE.z) <= scale(5.5)) {
    return null
  }

  if (Math.hypot(to.x - THUNDERCLAN_CAMP_ENTRANCE.x, to.z - THUNDERCLAN_CAMP_ENTRANCE.z) <= scale(5.5)) {
    return null
  }

  // Only detour through the gorse-tunnel entrance when it actually leads toward
  // the destination. If the target sits behind the ravine (the entrance is no
  // closer to it than the cat already is), routing to the entrance would push
  // the cat away from its goal and it would oscillate forever between the
  // entrance and the ravine rim, so let it path directly over the rim instead.
  const fromToTarget = Math.hypot(from.x - to.x, from.z - to.z)
  const entranceToTarget = Math.hypot(THUNDERCLAN_CAMP_ENTRANCE.x - to.x, THUNDERCLAN_CAMP_ENTRANCE.z - to.z)
  if (entranceToTarget >= fromToTarget) {
    return null
  }

  return {
    x: THUNDERCLAN_CAMP_ENTRANCE.x,
    y: getThunderClanSurfaceHeight(THUNDERCLAN_CAMP_ENTRANCE.x, THUNDERCLAN_CAMP_ENTRANCE.z),
    z: THUNDERCLAN_CAMP_ENTRANCE.z,
  }
}

export const thunderClanEdgeRadius = (angle: number, radius: number): number => {
  const modifier = 1 + Math.sin(angle * 2.1 + 0.3) * 0.05 + Math.cos(angle * 3.4 - 0.78) * 0.04 + Math.sin(angle * 6.2 + 1.12) * 0.02
  return radius * clamp(modifier, 0.9, 1.12)
}

export const THUNDERCLAN_TERRAIN_LANDFORM: TerrainStripLandformDescriptor = {
  id: 'thunderclan-forest-terrain',
  minX: THUNDERCLAN_MIN_X,
  maxX: THUNDERCLAN_MAX_X,
  renderSouthShoreline: false,
  getSouthEdgeZ: getThunderClanSouthEdgeZ,
  getNorthEdgeZ: getThunderClanNorthEdgeZ,
}