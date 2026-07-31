import type { Vector3Like } from '../types'
import type { TerrainStripLandformDescriptor, TerrainWaterFeatureDescriptor } from './clanWorld'
import { LAND_SURFACE_Y, SHALLOW_WATER_Y, WORLD_LAYOUT_SCALE } from './layoutConstants'

// ShadowClan forest-territory terrain (first-arc canon): dark pine forest and
// marshland north of the Thunderpath. World orientation matches the object
// copy: +x = east, +z = north. The Thunderpath runs along the southern (-z)
// boundary toward ThunderClan, Carrionplace rises in the northeast, and the
// camp sits in a concealed brambled hollow near the heart of the territory.
export const SHADOWCLAN_WORLD_SCALE = 1.35

const scale = (value: number): number => value * WORLD_LAYOUT_SCALE * SHADOWCLAN_WORLD_SCALE

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))

const smoothstep = (value: number): number => {
  const clamped = clamp01(value)
  return clamped * clamped * (3 - 2 * clamped)
}

const inverseSmoothstep = (value: number): number => 1 - smoothstep(value)

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value))

export const SHADOWCLAN_CAMP_RADIUS = scale(56)
export const SHADOWCLAN_TOP_RADIUS = scale(68)
export const SHADOWCLAN_BOTTOM_RADIUS = scale(76)
export const SHADOWCLAN_TOP_INSET = scale(2.0)
export const SHADOWCLAN_TOP_CAP_OFFSET = scale(1.0)

const SHADOWCLAN_HALF_WIDTH = scale(48)
const SHADOWCLAN_MIN_X = -SHADOWCLAN_HALF_WIDTH
const SHADOWCLAN_MAX_X = SHADOWCLAN_HALF_WIDTH
// +z = north (Carrionplace side), -z = south (Thunderpath side).
const SHADOWCLAN_BASE_SOUTH_EDGE_Z = scale(-44)
const SHADOWCLAN_BASE_NORTH_EDGE_Z = scale(45)
const SHADOWCLAN_BOUNDARY_MARGIN = scale(0.9)

const SHADOWCLAN_HOLLOW_RADIUS_X = scale(15)
const SHADOWCLAN_HOLLOW_RADIUS_Z = scale(12.5)
const SHADOWCLAN_HOLLOW_WALL_WIDTH = 0.23
const SHADOWCLAN_INTERNAL_WATER_SURFACE_Y = LAND_SURFACE_Y - 0.44
const SHADOWCLAN_STREAM_HALF_WIDTH = scale(2.2)
const SHADOWCLAN_STREAM_BANK_BLEND = scale(5.4)
const SHADOWCLAN_STREAM_ACCESS_MARGIN = scale(1.02)
const SHADOWCLAN_POOL_ACCESS_MARGIN = scale(0.76)

// The dark marsh stream drains west-to-east across the territory and slips
// away below Carrionplace in the northeast.
const SHADOWCLAN_STREAM_POINTS = [
  { x: scale(-46.0), z: scale(18.0) },
  { x: scale(-34.0), z: scale(15.0) },
  { x: scale(-22.0), z: scale(18.0) },
  { x: scale(-10.0), z: scale(23.0) },
  { x: scale(4.0), z: scale(26.0) },
  { x: scale(16.0), z: scale(28.0) },
  { x: scale(26.0), z: scale(31.0) },
  { x: scale(36.0), z: scale(35.0) },
  { x: scale(46.0), z: scale(40.0) },
] as const

const SHADOWCLAN_POOL_FEATURES = [
  { id: 'camp-drinking-pool', center: { x: scale(9.5), z: scale(-1.5) }, radiusX: scale(3.2), radiusZ: scale(2.6), depth: 0.3 },
  { id: 'mire-pool', center: { x: scale(-24.0), z: scale(11.0) }, radiusX: scale(3.4), radiusZ: scale(2.8), depth: 0.26 },
  { id: 'blackwater-pool', center: { x: scale(-14.0), z: scale(-20.0) }, radiusX: scale(3.0), radiusZ: scale(2.5), depth: 0.26 },
  { id: 'carrionplace-runoff', center: { x: scale(30.0), z: scale(23.0) }, radiusX: scale(3.0), radiusZ: scale(2.4), depth: 0.22 },
] as const

export const SHADOWCLAN_WATER_FEATURES: readonly TerrainWaterFeatureDescriptor[] = [
  {
    id: 'shadowclan-marsh-stream',
    kind: 'stream',
    points: SHADOWCLAN_STREAM_POINTS,
    halfWidth: SHADOWCLAN_STREAM_HALF_WIDTH,
    bankHalfWidth: SHADOWCLAN_STREAM_HALF_WIDTH + scale(1.7),
    waterY: SHADOWCLAN_INTERNAL_WATER_SURFACE_Y + 0.03,
  },
  ...SHADOWCLAN_POOL_FEATURES.map(({ id, center, radiusX, radiusZ }) => ({
    id,
    kind: 'pool' as const,
    center,
    radiusX,
    radiusZ,
    bankRadiusX: radiusX + scale(1.1),
    bankRadiusZ: radiusZ + scale(0.95),
    waterY: SHADOWCLAN_INTERNAL_WATER_SURFACE_Y + 0.03,
  })),
]

export const SHADOWCLAN_CAMP_CENTER: Vector3Like = { x: scale(-4), y: LAND_SURFACE_Y, z: scale(6) }
export const SHADOWCLAN_CAMP_ENTRANCE: Vector3Like = { x: scale(-4), y: LAND_SURFACE_Y, z: scale(-7) }
export const SHADOWCLAN_CLANROCK_POINT: Vector3Like = { x: scale(-2), y: LAND_SURFACE_Y, z: scale(10) }
export const SHADOWCLAN_VISITOR_APPROACH_POINT: Vector3Like = { x: scale(-30), y: LAND_SURFACE_Y, z: scale(-24) }

export const SHADOWCLAN_LANDMARK_POINTS = {
  carrionplace: { x: scale(33), y: LAND_SURFACE_Y, z: scale(36) },
  burntSycamore: { x: scale(16), y: LAND_SURFACE_Y, z: scale(-28) },
  trainingClearing: { x: scale(22), y: LAND_SURFACE_Y, z: scale(-23) },
  thunderpathTunnel: { x: scale(0), y: LAND_SURFACE_Y, z: scale(-40) },
  fourtreesPath: { x: scale(-40), y: LAND_SURFACE_Y, z: scale(-32) },
  westMarsh: { x: scale(-24), y: LAND_SURFACE_Y, z: scale(2) },
} as const

export const SHADOWCLAN_PREDATOR_ENTRY_POINTS: readonly Vector3Like[] = [
  SHADOWCLAN_LANDMARK_POINTS.carrionplace,
  SHADOWCLAN_LANDMARK_POINTS.thunderpathTunnel,
  SHADOWCLAN_LANDMARK_POINTS.fourtreesPath,
  { x: scale(-40), y: LAND_SURFACE_Y, z: scale(10) },
]

const getShadowClanSouthEdgeZ = (x: number): number => {
  const normalizedX = x / Math.max(SHADOWCLAN_HALF_WIDTH, 0.0001)
  return (
    SHADOWCLAN_BASE_SOUTH_EDGE_Z +
    Math.cos(normalizedX * Math.PI * 0.82 + 0.22) * scale(3.4) +
    Math.sin(normalizedX * Math.PI * 2.3 - 0.44) * scale(1.6) +
    Math.cos(normalizedX * Math.PI * 4.9 + 0.62) * scale(0.66)
  )
}

const getShadowClanNorthEdgeZ = (x: number): number => {
  const normalizedX = x / Math.max(SHADOWCLAN_HALF_WIDTH, 0.0001)
  return (
    SHADOWCLAN_BASE_NORTH_EDGE_Z -
    Math.cos(normalizedX * Math.PI * 0.76 - 0.18) * scale(4.2) +
    Math.sin(normalizedX * Math.PI * 2.05 + 0.58) * scale(1.9) +
    Math.sin(normalizedX * Math.PI * 4.4 - 0.72) * scale(0.78)
  )
}

const isInsideShadowClanTerritory = (x: number, z: number): boolean => {
  if (x < SHADOWCLAN_MIN_X || x > SHADOWCLAN_MAX_X) {
    return false
  }

  return z >= getShadowClanSouthEdgeZ(x) && z <= getShadowClanNorthEdgeZ(x)
}

const getShadowClanBoundaryDistance = (x: number, z: number): number => {
  const southEdge = getShadowClanSouthEdgeZ(x)
  const northEdge = getShadowClanNorthEdgeZ(x)
  return Math.min(x - SHADOWCLAN_MIN_X, SHADOWCLAN_MAX_X - x, z - southEdge, northEdge - z)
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

const getShadowClanClosestStreamProjection = (
  x: number,
  z: number,
): { point: Pick<Vector3Like, 'x' | 'z'>; start: Pick<Vector3Like, 'x' | 'z'>; end: Pick<Vector3Like, 'x' | 'z'>; distance: number } => {
  let bestPoint = SHADOWCLAN_STREAM_POINTS[0]
  let bestStart = SHADOWCLAN_STREAM_POINTS[0]
  let bestEnd = SHADOWCLAN_STREAM_POINTS[1]
  let bestDistance = Number.POSITIVE_INFINITY

  for (let index = 0; index < SHADOWCLAN_STREAM_POINTS.length - 1; index += 1) {
    const start = SHADOWCLAN_STREAM_POINTS[index]
    const end = SHADOWCLAN_STREAM_POINTS[index + 1]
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

const getShadowClanPoolInfluence = (x: number, z: number, radiusX: number, radiusZ: number, blendScale = 1): number => {
  const dx = x / Math.max(radiusX * blendScale, 0.0001)
  const dz = z / Math.max(radiusZ * blendScale, 0.0001)
  const distance = Math.hypot(dx, dz)
  if (distance >= 1) {
    return 0
  }

  return inverseSmoothstep(distance)
}

const isPointInShadowClanInternalPool = (x: number, z: number): boolean =>
  SHADOWCLAN_POOL_FEATURES.some(({ center, radiusX, radiusZ }) => {
    const dx = (x - center.x) / Math.max(radiusX, 0.0001)
    const dz = (z - center.z) / Math.max(radiusZ, 0.0001)
    return Math.hypot(dx, dz) <= 1
  })

const isPointInShadowClanInternalStream = (x: number, z: number): boolean =>
  getShadowClanClosestStreamProjection(x, z).distance <= SHADOWCLAN_STREAM_HALF_WIDTH

const isPointInShadowClanInternalWater = (x: number, z: number): boolean =>
  isPointInShadowClanInternalStream(x, z) || isPointInShadowClanInternalPool(x, z)

const getNearestShadowClanPool = (
  x: number,
  z: number,
): { center: Pick<Vector3Like, 'x' | 'z'>; radiusX: number; radiusZ: number; depth: number; distance: number } => {
  let bestPool: (typeof SHADOWCLAN_POOL_FEATURES)[number] = SHADOWCLAN_POOL_FEATURES[0]
  let bestDistance = Number.POSITIVE_INFINITY

  for (const pool of SHADOWCLAN_POOL_FEATURES) {
    const distance = Math.hypot(x - pool.center.x, z - pool.center.z)
    if (distance < bestDistance) {
      bestDistance = distance
      bestPool = pool
    }
  }

  return { ...bestPool, distance: bestDistance }
}

const getNearestShadowClanWaterSurfacePoint = (
  x: number,
  z: number,
):
  | { kind: 'stream'; point: Pick<Vector3Like, 'x' | 'z'>; start: Pick<Vector3Like, 'x' | 'z'>; end: Pick<Vector3Like, 'x' | 'z'>; distance: number }
  | { kind: 'pool'; center: Pick<Vector3Like, 'x' | 'z'>; radiusX: number; radiusZ: number; depth: number; distance: number } => {
  const stream = getShadowClanClosestStreamProjection(x, z)
  const pool = getNearestShadowClanPool(x, z)
  return stream.distance <= pool.distance
    ? { kind: 'stream', point: stream.point, start: stream.start, end: stream.end, distance: stream.distance }
    : { kind: 'pool', center: pool.center, radiusX: pool.radiusX, radiusZ: pool.radiusZ, depth: pool.depth, distance: pool.distance }
}

const getShadowClanEllipseRadiusAlongDirection = (directionX: number, directionZ: number, radiusX: number, radiusZ: number): number => {
  const denominator = Math.hypot(directionX / Math.max(radiusX, 0.0001), directionZ / Math.max(radiusZ, 0.0001))
  if (denominator <= 0.0001) {
    return Math.min(radiusX, radiusZ)
  }

  return 1 / denominator
}

const getHollowDistance = (x: number, z: number): number => {
  const dx = (x - SHADOWCLAN_CAMP_CENTER.x) / Math.max(SHADOWCLAN_HOLLOW_RADIUS_X, 0.0001)
  const dz = (z - SHADOWCLAN_CAMP_CENTER.z) / Math.max(SHADOWCLAN_HOLLOW_RADIUS_Z, 0.0001)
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

const getShadowClanMarshUndulation = (x: number, z: number): number => {
  const broad = Math.sin(x * 0.06 - 0.62) * 0.11 + Math.cos(z * 0.066 + 0.34) * 0.09
  const hummocks = Math.sin((x + z) * 0.13 - 0.28) * 0.06 + Math.cos((x - z) * 0.115 + 0.52) * 0.05
  return broad + hummocks
}

const getShadowClanStreamCut = (x: number, z: number): number => {
  const streamDistance = getShadowClanClosestStreamProjection(x, z).distance
  const streamBlend = inverseSmoothstep((streamDistance - SHADOWCLAN_STREAM_HALF_WIDTH) / Math.max(SHADOWCLAN_STREAM_BANK_BLEND, 0.0001))
  return -0.18 * streamBlend
}

const getShadowClanPoolCut = (x: number, z: number): number => {
  let deepestCut = 0

  for (const { center, radiusX, radiusZ, depth } of SHADOWCLAN_POOL_FEATURES) {
    const influence = getShadowClanPoolInfluence(x - center.x, z - center.z, radiusX, radiusZ, 1.5)
    deepestCut = Math.min(deepestCut, -depth * influence)
  }

  return deepestCut
}

const getShadowClanHollowWallRise = (x: number, z: number): number => {
  const hollowDistance = getHollowDistance(x, z)
  const wallBlend = Math.exp(-((hollowDistance - 1.03) * (hollowDistance - 1.03)) / (2 * SHADOWCLAN_HOLLOW_WALL_WIDTH * SHADOWCLAN_HOLLOW_WALL_WIDTH))
  const entranceDistance = getDistanceToSegment(x, z, SHADOWCLAN_CAMP_ENTRANCE, SHADOWCLAN_CAMP_CENTER)
  const entranceCut = inverseSmoothstep((entranceDistance - scale(3.0)) / Math.max(scale(2.4), 0.0001))
  return wallBlend * (0.56 - entranceCut * 0.44)
}

const getShadowClanLandmarkRelief = (x: number, z: number): number => {
  const carrionplaceMound =
    getEllipticalInfluence(x, z, SHADOWCLAN_LANDMARK_POINTS.carrionplace, scale(8.2), scale(6.2)) * 0.52 +
    getEllipticalInfluence(x, z, { x: scale(28), z: scale(33) }, scale(4.4), scale(3.4)) * 0.24
  const burntSycamoreRise = getEllipticalInfluence(x, z, SHADOWCLAN_LANDMARK_POINTS.burntSycamore, scale(5.0), scale(4.4)) * 0.3
  const trainingClearingCut = getEllipticalInfluence(x, z, SHADOWCLAN_LANDMARK_POINTS.trainingClearing, scale(6.2), scale(4.8)) * -0.34
  const clanrockRise = getEllipticalInfluence(x, z, SHADOWCLAN_CLANROCK_POINT, scale(4.4), scale(3.4)) * 0.62
  const thunderpathVergeWest = getEllipticalInfluence(x, z, { x: scale(-14), z: scale(-40) }, scale(16), scale(5.2)) * 0.24
  const thunderpathVergeEast = getEllipticalInfluence(x, z, { x: scale(18), z: scale(-41) }, scale(15), scale(5.0)) * 0.24
  const fourtreesRise = getEllipticalInfluence(x, z, SHADOWCLAN_LANDMARK_POINTS.fourtreesPath, scale(7.0), scale(5.0)) * 0.18
  const westMarshBogCut = getEllipticalInfluence(x, z, SHADOWCLAN_LANDMARK_POINTS.westMarsh, scale(16), scale(13)) * -0.16
  return (
    carrionplaceMound +
    burntSycamoreRise +
    trainingClearingCut +
    clanrockRise +
    thunderpathVergeWest +
    thunderpathVergeEast +
    fourtreesRise +
    westMarshBogCut
  )
}

const getShadowClanHollowFloorHeight = (x: number, z: number): number => {
  const peatNoise = Math.sin(x * 0.21 + z * 0.14) * 0.04 + Math.cos(z * 0.24 - x * 0.09) * 0.035
  return LAND_SURFACE_Y - 0.62 + peatNoise
}

export const getShadowClanSurfaceHeight = (x: number, z: number): number => {
  if (!isInsideShadowClanTerritory(x, z)) {
    return SHALLOW_WATER_Y
  }

  const inInternalWater = isPointInShadowClanInternalWater(x, z)
  const hollowDistance = getHollowDistance(x, z)
  const hollowCore = inverseSmoothstep((hollowDistance - 0.06) / Math.max(0.98, 0.0001))
  let surface =
    LAND_SURFACE_Y + getShadowClanMarshUndulation(x, z) + getShadowClanLandmarkRelief(x, z) + getShadowClanStreamCut(x, z) + getShadowClanPoolCut(x, z)

  surface = surface * (1 - hollowCore) + getShadowClanHollowFloorHeight(x, z) * hollowCore
  surface += getShadowClanHollowWallRise(x, z)

  const edgeFade = smoothstep(getShadowClanBoundaryDistance(x, z) / Math.max(scale(6.5), 0.0001))
  surface = LAND_SURFACE_Y + (surface - LAND_SURFACE_Y) * edgeFade

  if (inInternalWater) {
    surface = Math.min(surface, SHADOWCLAN_INTERNAL_WATER_SURFACE_Y)
  }

  return clamp(surface, LAND_SURFACE_Y - 1.0, LAND_SURFACE_Y + 1.3)
}

export const isPointInShadowClanWater = (x: number, z: number): boolean => !isInsideShadowClanTerritory(x, z) || isPointInShadowClanInternalWater(x, z)

export const isPointInShadowClanFishWater = (x: number, z: number): boolean =>
  !isInsideShadowClanTerritory(x, z) || isPointInShadowClanInternalWater(x, z)

export const projectPointToShadowClanWaterEdge = (x: number, z: number): Vector3Like => {
  const feature = getNearestShadowClanWaterSurfacePoint(x, z)

  if (feature.kind === 'pool') {
    const campDirectionX = SHADOWCLAN_CAMP_CENTER.x - feature.center.x
    const campDirectionZ = SHADOWCLAN_CAMP_CENTER.z - feature.center.z
    const directionLength = Math.hypot(campDirectionX, campDirectionZ)
    const directionX = directionLength > 0.0001 ? campDirectionX / directionLength : -1
    const directionZ = directionLength > 0.0001 ? campDirectionZ / directionLength : 0
    const radius = getShadowClanEllipseRadiusAlongDirection(directionX, directionZ, feature.radiusX, feature.radiusZ)
    const accessPoint = clampShadowClanPointToPlayableArea(
      feature.center.x + directionX * (radius + SHADOWCLAN_POOL_ACCESS_MARGIN),
      feature.center.z + directionZ * (radius + SHADOWCLAN_POOL_ACCESS_MARGIN),
    )
    return {
      x: accessPoint.x,
      y: getShadowClanSurfaceHeight(accessPoint.x, accessPoint.z),
      z: accessPoint.z,
    }
  }

  const segmentX = feature.end.x - feature.start.x
  const segmentZ = feature.end.z - feature.start.z
  const segmentLength = Math.hypot(segmentX, segmentZ)
  const normalX = segmentLength > 0.0001 ? -segmentZ / segmentLength : -1
  const normalZ = segmentLength > 0.0001 ? segmentX / segmentLength : 0
  const campDirectionX = SHADOWCLAN_CAMP_CENTER.x - feature.point.x
  const campDirectionZ = SHADOWCLAN_CAMP_CENTER.z - feature.point.z
  const side = normalX * campDirectionX + normalZ * campDirectionZ >= 0 ? 1 : -1
  const accessPoint = clampShadowClanPointToPlayableArea(
    feature.point.x + normalX * side * (SHADOWCLAN_STREAM_HALF_WIDTH + SHADOWCLAN_STREAM_ACCESS_MARGIN),
    feature.point.z + normalZ * side * (SHADOWCLAN_STREAM_HALF_WIDTH + SHADOWCLAN_STREAM_ACCESS_MARGIN),
  )
  return {
    x: accessPoint.x,
    y: getShadowClanSurfaceHeight(accessPoint.x, accessPoint.z),
    z: accessPoint.z,
  }
}

export const projectPointToShadowClanFishWaterBand = (x: number, z: number): Vector3Like => {
  const feature = getNearestShadowClanWaterSurfacePoint(x, z)
  if (feature.kind === 'pool') {
    return {
      x: feature.center.x,
      y: SHADOWCLAN_INTERNAL_WATER_SURFACE_Y,
      z: feature.center.z,
    }
  }

  return {
    x: feature.point.x,
    y: SHADOWCLAN_INTERNAL_WATER_SURFACE_Y,
    z: feature.point.z,
  }
}

export const clampShadowClanPointToPlayableArea = (x: number, z: number): { x: number; z: number } => {
  const clampedX = clamp(x, SHADOWCLAN_MIN_X + SHADOWCLAN_BOUNDARY_MARGIN, SHADOWCLAN_MAX_X - SHADOWCLAN_BOUNDARY_MARGIN)
  const southEdge = getShadowClanSouthEdgeZ(clampedX) + SHADOWCLAN_BOUNDARY_MARGIN
  const northEdge = getShadowClanNorthEdgeZ(clampedX) - SHADOWCLAN_BOUNDARY_MARGIN
  return {
    x: clampedX,
    z: clamp(z, southEdge, northEdge),
  }
}

export const getShadowClanTraversalWaypoint = (from: Vector3Like, to: Vector3Like): Vector3Like | null => {
  const fromInsideHollow = getHollowDistance(from.x, from.z) <= 1
  const toInsideHollow = getHollowDistance(to.x, to.z) <= 1
  if (fromInsideHollow === toInsideHollow) {
    return null
  }

  if (Math.hypot(from.x - SHADOWCLAN_CAMP_ENTRANCE.x, from.z - SHADOWCLAN_CAMP_ENTRANCE.z) <= scale(5.2)) {
    return null
  }

  if (Math.hypot(to.x - SHADOWCLAN_CAMP_ENTRANCE.x, to.z - SHADOWCLAN_CAMP_ENTRANCE.z) <= scale(5.2)) {
    return null
  }

  // Only detour through the thorn-tunnel entrance when it actually leads toward
  // the destination. If the target sits behind the hollow (the entrance is no
  // closer to it than the cat already is), routing to the entrance would push
  // the cat away from its goal and it would oscillate forever between the
  // entrance and the hollow rim, so let it path directly over the rim instead.
  const fromToTarget = Math.hypot(from.x - to.x, from.z - to.z)
  const entranceToTarget = Math.hypot(SHADOWCLAN_CAMP_ENTRANCE.x - to.x, SHADOWCLAN_CAMP_ENTRANCE.z - to.z)
  if (entranceToTarget >= fromToTarget) {
    return null
  }

  return {
    x: SHADOWCLAN_CAMP_ENTRANCE.x,
    y: getShadowClanSurfaceHeight(SHADOWCLAN_CAMP_ENTRANCE.x, SHADOWCLAN_CAMP_ENTRANCE.z),
    z: SHADOWCLAN_CAMP_ENTRANCE.z,
  }
}

export const shadowClanEdgeRadius = (angle: number, radius: number): number => {
  const modifier = 1 + Math.sin(angle * 2.3 - 0.42) * 0.05 + Math.cos(angle * 3.1 + 0.66) * 0.04 + Math.sin(angle * 5.8 - 0.94) * 0.02
  return radius * clamp(modifier, 0.9, 1.12)
}

export const SHADOWCLAN_TERRAIN_LANDFORM: TerrainStripLandformDescriptor = {
  id: 'shadowclan-marsh-terrain',
  minX: SHADOWCLAN_MIN_X,
  maxX: SHADOWCLAN_MAX_X,
  renderSouthShoreline: false,
  // The descriptor's "north" edge is the lower-z boundary (Thunderpath side)
  // and its "south" edge is the higher-z boundary (Carrionplace side).
  getSouthEdgeZ: getShadowClanNorthEdgeZ,
  getNorthEdgeZ: getShadowClanSouthEdgeZ,
}
