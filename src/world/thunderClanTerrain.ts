import type { Vector3Like } from '../types'
import type { TerrainCliffWallDescriptor, TerrainStripLandformDescriptor, TerrainWaterFeatureDescriptor } from './clanWorld'
import { LAND_SURFACE_Y, SHALLOW_WATER_Y, WORLD_LAYOUT_SCALE } from './layoutConstants'

export const THUNDERCLAN_WORLD_SCALE = 1.5
// The ravine camp sits on the world origin. Shared simulation and renderer code (patrol rings, night-return
// radius, camp wear patches, frog roaming) all measure from the origin, so the camp must not be offset from it.
export const THUNDERCLAN_CAMP_NORTH_SHIFT_UNITS = 0

const scale = (value: number): number => value * WORLD_LAYOUT_SCALE * THUNDERCLAN_WORLD_SCALE

// Authoring coordinates are written with +x toward the river (west on the forest map) and +z toward the
// Thunderpath (north). The renderer's compass has north at -z and east at +x, so every authored position is
// turned half a circle on its way into world space. Sizes and radii are unaffected.
export const THUNDERCLAN_AUTHORING_FLIP = -1
const at = (x: number, z: number): { x: number; z: number } => ({ x: scale(x) * THUNDERCLAN_AUTHORING_FLIP + 0, z: scale(z) * THUNDERCLAN_AUTHORING_FLIP + 0 })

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
const THUNDERCLAN_STREAM_HALF_WIDTH = scale(1.15)
const THUNDERCLAN_STREAM_BANK_BLEND = scale(3.6)
const THUNDERCLAN_STREAM_ACCESS_MARGIN = scale(0.95)
const THUNDERCLAN_POOL_ACCESS_MARGIN = scale(0.78)

// The forest stream comes down past Snakerocks, bends below Sunningrocks, then loops wide around the
// outside of the ravine (never through the camp hollow) before draining into the pond by the Twoleg fence.
const THUNDERCLAN_STREAM_POINTS = [
  at(43.0, 34.0),
  at(34.0, 28.2),
  at(25.2, 23.2),
  at(22.6, 12.0),
  at(23.4, 1.0),
  at(19.0, -12.5),
  at(8.0, -21.5),
  at(-8.0, -22.5),
  at(-22.0, -18.6),
  at(-34.8, -12.4),
] as const

const THUNDERCLAN_RAVINE_FLOOR_DROP = 1.04
const THUNDERCLAN_CAMP_POOL_WATER_Y = LAND_SURFACE_Y - THUNDERCLAN_RAVINE_FLOOR_DROP - 0.1

interface ThunderClanPoolFeature {
  readonly id: string
  readonly center: { readonly x: number; readonly z: number }
  readonly radiusX: number
  readonly radiusZ: number
  readonly depth: number
  readonly waterY: number
}

const THUNDERCLAN_POOL_FEATURES: readonly ThunderClanPoolFeature[] = [
  // A rain-fed seep at the foot of the ravine wall: the only water inside the camp hollow.
  { id: 'camp-drinking-pool', center: at(-5.2, -9.4), radiusX: scale(2.2), radiusZ: scale(1.8), depth: 0.3, waterY: THUNDERCLAN_CAMP_POOL_WATER_Y },
  { id: 'snakerocks-pool', center: at(24.6, 23.2), radiusX: scale(3.1), radiusZ: scale(2.5), depth: 0.26, waterY: THUNDERCLAN_INTERNAL_WATER_SURFACE_Y + 0.03 },
  { id: 'twoleg-runoff', center: at(-34.8, -12.4), radiusX: scale(3.2), radiusZ: scale(2.6), depth: 0.24, waterY: THUNDERCLAN_INTERNAL_WATER_SURFACE_Y + 0.03 },
]

export const THUNDERCLAN_WATER_FEATURES: readonly TerrainWaterFeatureDescriptor[] = [
  {
    id: 'thunderclan-main-stream',
    kind: 'stream',
    points: THUNDERCLAN_STREAM_POINTS,
    halfWidth: THUNDERCLAN_STREAM_HALF_WIDTH,
    bankHalfWidth: THUNDERCLAN_STREAM_HALF_WIDTH + scale(1.1),
    waterY: THUNDERCLAN_INTERNAL_WATER_SURFACE_Y + 0.03,
  },
  ...THUNDERCLAN_POOL_FEATURES.map(({ id, center, radiusX, radiusZ, waterY }) => ({
    id,
    kind: 'pool' as const,
    center,
    radiusX,
    radiusZ,
    bankRadiusX: radiusX + scale(0.9),
    bankRadiusZ: radiusZ + scale(0.8),
    waterY,
  })),
]

export const THUNDERCLAN_CAMP_CENTER: Vector3Like = { ...at(0, 0), y: LAND_SURFACE_Y }
export const THUNDERCLAN_CAMP_ENTRANCE: Vector3Like = { ...at(0, -16.2), y: LAND_SURFACE_Y }
export const THUNDERCLAN_HIGHROCK_POINT: Vector3Like = { ...at(3.6, -6.4), y: LAND_SURFACE_Y }
export const THUNDERCLAN_VISITOR_APPROACH_POINT: Vector3Like = { ...at(-2.5, -19), y: LAND_SURFACE_Y }

export const THUNDERCLAN_LANDMARK_POINTS = {
  tallpines: { ...at(-30, -28), y: LAND_SURFACE_Y },
  greatSycamore: { ...at(0, 18), y: LAND_SURFACE_Y },
  owlTree: { ...at(14, 26), y: LAND_SURFACE_Y },
  sunningrocks: { ...at(30, 8), y: LAND_SURFACE_Y },
  snakerocks: { ...at(24, 27), y: LAND_SURFACE_Y },
  sandyHollow: { ...at(-8, -30), y: LAND_SURFACE_Y },
  twolegplaceEdge: { ...at(-40, -16), y: LAND_SURFACE_Y },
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

const getThunderClanPoolAt = (x: number, z: number): ThunderClanPoolFeature | undefined =>
  THUNDERCLAN_POOL_FEATURES.find(({ center, radiusX, radiusZ }) => {
    const dx = (x - center.x) / Math.max(radiusX, 0.0001)
    const dz = (z - center.z) / Math.max(radiusZ, 0.0001)
    return Math.hypot(dx, dz) <= 1
  })

const isPointInThunderClanInternalStream = (x: number, z: number): boolean => getThunderClanClosestStreamProjection(x, z).distance <= THUNDERCLAN_STREAM_HALF_WIDTH

const isPointInThunderClanInternalWater = (x: number, z: number): boolean => isPointInThunderClanInternalStream(x, z) || isPointInThunderClanInternalPool(x, z)

const getNearestThunderClanPool = (
  x: number,
  z: number,
): ThunderClanPoolFeature & { distance: number } => {
  let bestPool: ThunderClanPoolFeature = THUNDERCLAN_POOL_FEATURES[0]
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
  | { kind: 'pool'; center: Pick<Vector3Like, 'x' | 'z'>; radiusX: number; radiusZ: number; depth: number; waterY: number; distance: number } => {
  const stream = getThunderClanClosestStreamProjection(x, z)
  const pool = getNearestThunderClanPool(x, z)
  const poolEdgeDistance = Math.max(0, pool.distance - Math.max(pool.radiusX, pool.radiusZ))
  return stream.distance < poolEdgeDistance
    ? { kind: 'stream', point: stream.point, start: stream.start, end: stream.end, distance: stream.distance }
    : { kind: 'pool', center: pool.center, radiusX: pool.radiusX, radiusZ: pool.radiusZ, depth: pool.depth, waterY: pool.waterY, distance: pool.distance }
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

// The ravine sides are too steep to walk. They form a ring around the camp hollow (measured in ravine radii, so 1 is
// the edge of the hollow floor) that cats can only pass at two places: the gorse tunnel and one steep path.
const RAVINE_WALL_INNER = 1.06
const RAVINE_WALL_OUTER = 1.24
const RAVINE_WALL_MIDDLE = (RAVINE_WALL_INNER + RAVINE_WALL_OUTER) / 2
const RAVINE_INNER_GATE = 0.9
const RAVINE_OUTER_GATE = 1.42
const RAVINE_SKIRT_STEP_RADIANS = 0.45

interface RavineOpening {
  /** Direction from the camp centre, in world space. */
  readonly directionX: number
  readonly directionZ: number
  readonly halfWidth: number
}

const createRavineOpening = (target: { x: number; z: number }, halfWidth: number): RavineOpening => {
  const length = Math.hypot(target.x, target.z)
  return { directionX: target.x / length, directionZ: target.z / length, halfWidth }
}

const RAVINE_OPENINGS: readonly RavineOpening[] = [
  createRavineOpening(at(0, -16.2), scale(2.7)),
  createRavineOpening(at(-7.9, 11.4), scale(2.1)),
]

/** Sideways distance from an opening's centre line, or infinity for points on the far side of camp. */
const getOpeningOffset = (opening: RavineOpening, x: number, z: number): number =>
  x * opening.directionX + z * opening.directionZ > 0 ? Math.abs(x * opening.directionZ - z * opening.directionX) : Number.POSITIVE_INFINITY

const getOpeningPoint = (opening: RavineOpening, ravineDistance: number): { x: number; z: number } => {
  const reach = ravineDistance / getRavineDistance(opening.directionX, opening.directionZ)
  return { x: opening.directionX * reach, z: opening.directionZ * reach }
}

/** Moves a point that has ended up on the ravine wall to the nearest ground beside it. */
const pushOffRavineWall = (x: number, z: number): { x: number; z: number } => {
  const distance = getRavineDistance(x, z)
  if (distance <= RAVINE_WALL_INNER || distance >= RAVINE_WALL_OUTER) {
    return { x, z }
  }

  const candidates = [RAVINE_WALL_INNER, RAVINE_WALL_OUTER].map((edge) => ({ x: (x * edge) / distance, z: (z * edge) / distance }))
  for (const opening of RAVINE_OPENINGS) {
    const offset = getOpeningOffset(opening, x, z)
    if (offset <= opening.halfWidth) {
      return { x, z }
    }
    if (Number.isFinite(offset)) {
      const side = Math.sign(x * opening.directionZ - z * opening.directionX)
      const shift = (offset - opening.halfWidth) * side
      candidates.push({ x: x - opening.directionZ * shift, z: z + opening.directionX * shift })
    }
  }

  return candidates.reduce((best, candidate) =>
    Math.hypot(candidate.x - x, candidate.z - z) < Math.hypot(best.x - x, best.z - z) ? candidate : best,
  )
}

const doesPathCrossRavine = (from: Pick<Vector3Like, 'x' | 'z'>, to: Pick<Vector3Like, 'x' | 'z'>): boolean => {
  // Work in ravine radii, where the wall is a circle.
  const start = { x: from.x / THUNDERCLAN_RAVINE_RADIUS_X, z: from.z / THUNDERCLAN_RAVINE_RADIUS_Z }
  const end = { x: to.x / THUNDERCLAN_RAVINE_RADIUS_X, z: to.z / THUNDERCLAN_RAVINE_RADIUS_Z }
  return getDistanceToSegment(0, 0, start, end) < RAVINE_WALL_OUTER
}

/** From outside the ravine, the next point to walk to on the way to another outside point. */
const skirtRavine = (from: Pick<Vector3Like, 'x' | 'z'>, to: Pick<Vector3Like, 'x' | 'z'>): { x: number; z: number } | null => {
  if (!doesPathCrossRavine(from, to)) {
    return null
  }

  const fromAngle = Math.atan2(from.z / THUNDERCLAN_RAVINE_RADIUS_Z, from.x / THUNDERCLAN_RAVINE_RADIUS_X)
  const toAngle = Math.atan2(to.z / THUNDERCLAN_RAVINE_RADIUS_Z, to.x / THUNDERCLAN_RAVINE_RADIUS_X)
  const turn = Math.atan2(Math.sin(toAngle - fromAngle), Math.cos(toAngle - fromAngle))
  if (Math.abs(turn) <= RAVINE_SKIRT_STEP_RADIANS) {
    return null
  }

  // A cat pressed against the wall backs off first, so it cannot wedge behind the gorse.
  const isHuggingWall = getRavineDistance(from.x, from.z) < RAVINE_WALL_OUTER + 0.06
  const angle = isHuggingWall ? fromAngle : fromAngle + Math.sign(turn) * RAVINE_SKIRT_STEP_RADIANS
  return {
    x: Math.cos(angle) * THUNDERCLAN_RAVINE_RADIUS_X * RAVINE_OUTER_GATE,
    z: Math.sin(angle) * THUNDERCLAN_RAVINE_RADIUS_Z * RAVINE_OUTER_GATE,
  }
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
  const entranceDistance = Math.min(
    ...RAVINE_OPENINGS.map((opening) => getDistanceToSegment(x, z, getOpeningPoint(opening, RAVINE_WALL_OUTER), THUNDERCLAN_CAMP_CENTER)),
  )
  const entranceCut = inverseSmoothstep((entranceDistance - scale(3.3)) / Math.max(scale(2.6), 0.0001))
  return wallBlend * (0.78 - entranceCut * 0.58)
}

const getThunderClanLandmarkRelief = (x: number, z: number): number => {
  const highrockRise = getEllipticalInfluence(x, z, THUNDERCLAN_HIGHROCK_POINT, scale(4.6), scale(3.6)) * 0.7
  const medicineShelfRise = getEllipticalInfluence(x, z, at(11.4, -1.4), scale(3.8), scale(3.4)) * 0.3
  const eldersShelfRise = getEllipticalInfluence(x, z, at(9.6, 7.6), scale(4.2), scale(3.4)) * 0.22
  const sunningrocksRise =
    getEllipticalInfluence(x, z, THUNDERCLAN_LANDMARK_POINTS.sunningrocks, scale(6.2), scale(4.6)) * 0.52 +
    getEllipticalInfluence(x, z, at(34, 9), scale(4.5), scale(3.1)) * 0.34
  const snakerocksRise =
    getEllipticalInfluence(x, z, THUNDERCLAN_LANDMARK_POINTS.snakerocks, scale(5.8), scale(4.2)) * 0.42 +
    getEllipticalInfluence(x, z, at(20, 31), scale(3.7), scale(2.9)) * 0.28
  const tallpinesRidge = getEllipticalInfluence(x, z, THUNDERCLAN_LANDMARK_POINTS.tallpines, scale(7.5), scale(5.2)) * 0.26
  const sycamoreRise = getEllipticalInfluence(x, z, THUNDERCLAN_LANDMARK_POINTS.greatSycamore, scale(5.4), scale(5.1)) * 0.32
  const sandyHollowCut = getEllipticalInfluence(x, z, THUNDERCLAN_LANDMARK_POINTS.sandyHollow, scale(7.6), scale(5.7)) * -0.46
  const twolegEdgeShelf = getEllipticalInfluence(x, z, THUNDERCLAN_LANDMARK_POINTS.twolegplaceEdge, scale(7.2), scale(4.4)) * 0.16
  return highrockRise + medicineShelfRise + eldersShelfRise + sunningrocksRise + snakerocksRise + tallpinesRidge + sycamoreRise + sandyHollowCut + twolegEdgeShelf
}

const getThunderClanRavineFloorHeight = (x: number, z: number): number => {
  const sandyNoise = Math.sin(x * 0.19 + z * 0.13) * 0.05 + Math.cos(z * 0.23 - x * 0.08) * 0.04
  return LAND_SURFACE_Y - THUNDERCLAN_RAVINE_FLOOR_DROP + sandyNoise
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
    const pool = getThunderClanPoolAt(x, z)
    surface = Math.min(surface, pool ? pool.waterY - 0.12 : THUNDERCLAN_INTERNAL_WATER_SURFACE_Y)
  }

  return clamp(surface, LAND_SURFACE_Y - 1.4, LAND_SURFACE_Y + 1.48)
}

// Only the two forest ponds are deep enough to swim in. The stream and the camp rain pool are paw-deep: cats
// splash straight through them, so they must not count as swimming water (a tired cat would otherwise "drown"
// while wading a stream it can step across).
const THUNDERCLAN_WADEABLE_POOL_IDS = new Set(['camp-drinking-pool'])

const isPointInThunderClanDeepWater = (x: number, z: number): boolean => {
  const pool = getThunderClanPoolAt(x, z)
  return pool !== undefined && !THUNDERCLAN_WADEABLE_POOL_IDS.has(pool.id)
}

export const isPointInThunderClanWater = (x: number, z: number): boolean => !isInsideThunderClanTerritory(x, z) || isPointInThunderClanDeepWater(x, z)

/** True for any standing or running water, including the wadeable stream. Used for authoring checks. */
export const isPointInThunderClanSurfaceWater = (x: number, z: number): boolean => isPointInThunderClanInternalWater(x, z)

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
      y: feature.waterY,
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
  return pushOffRavineWall(clampedX, clamp(z, northEdge, southEdge))
}

const toWaypoint = (point: { x: number; z: number } | null): Vector3Like | null =>
  point ? { x: point.x, y: getThunderClanSurfaceHeight(point.x, point.z), z: point.z } : null

// The next point a cat should walk to on the way to its target, or null when it can go straight there.
export const getThunderClanTraversalWaypoint = (from: Vector3Like, to: Vector3Like): Vector3Like | null => {
  if (Math.hypot(from.x - to.x, from.z - to.z) <= scale(1.6)) {
    return null
  }

  const fromDistance = getRavineDistance(from.x, from.z)
  const fromInside = fromDistance < RAVINE_WALL_MIDDLE
  const toInside = getRavineDistance(to.x, to.z) < RAVINE_WALL_MIDDLE
  const passage = RAVINE_OPENINGS.find((opening) => getOpeningOffset(opening, from.x, from.z) <= opening.halfWidth * 0.8)

  // Straight on when the target itself stands in the opening the cat is already lined up with.
  if (passage && getOpeningOffset(passage, to.x, to.z) <= passage.halfWidth && getRavineDistance(to.x, to.z) < RAVINE_OUTER_GATE && fromDistance > RAVINE_INNER_GATE - 0.06 && fromDistance < RAVINE_OUTER_GATE + 0.06) {
    return null
  }

  if (fromInside === toInside) {
    // A cat still between the walls steps clear of them before turning toward its target.
    if (passage && fromDistance > 1 && fromDistance < RAVINE_WALL_OUTER + 0.04) {
      return toWaypoint(getOpeningPoint(passage, fromInside ? RAVINE_INNER_GATE : RAVINE_OUTER_GATE))
    }
    return fromInside ? null : toWaypoint(skirtRavine(from, to))
  }

  if (passage && fromDistance > RAVINE_INNER_GATE - 0.06 && fromDistance < RAVINE_OUTER_GATE + 0.06) {
    return toWaypoint(getOpeningPoint(passage, fromInside ? RAVINE_OUTER_GATE : RAVINE_INNER_GATE))
  }

  const outsidePoint = fromInside ? to : from
  const insidePoint = fromInside ? from : to
  const outsideAngle = Math.atan2(outsidePoint.z, outsidePoint.x)
  const routeLength = (opening: RavineOpening): number => {
    const inner = getOpeningPoint(opening, RAVINE_INNER_GATE)
    const outer = getOpeningPoint(opening, RAVINE_OUTER_GATE)
    const turn = outsideAngle - Math.atan2(outer.z, outer.x)
    const detour = doesPathCrossRavine(outer, outsidePoint) ? Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) * THUNDERCLAN_RAVINE_RADIUS_Z * 0.4 : 0
    return Math.hypot(inner.x - insidePoint.x, inner.z - insidePoint.z) + Math.hypot(outer.x - outsidePoint.x, outer.z - outsidePoint.z) + detour
  }
  const opening = RAVINE_OPENINGS.reduce((best, candidate) => (routeLength(candidate) < routeLength(best) ? candidate : best))
  if (fromInside) {
    return toWaypoint(getOpeningPoint(opening, RAVINE_INNER_GATE))
  }

  const gate = getOpeningPoint(opening, RAVINE_OUTER_GATE)
  return toWaypoint(skirtRavine(from, gate) ?? gate)
}

const createRavineWall = (
  id: string,
  startDegrees: number,
  endDegrees: number,
  height: number,
  topVegetation: TerrainCliffWallDescriptor['topVegetation'],
): TerrainCliffWallDescriptor => {
  const steps = Math.max(2, Math.ceil((endDegrees - startDegrees) / 8))
  const foot = RAVINE_WALL_INNER + 0.03
  return {
    id,
    // Increasing angles run clockwise seen from above, which keeps the raised ground on the left.
    points: Array.from({ length: steps + 1 }, (_, index) => {
      const degrees = startDegrees + ((endDegrees - startDegrees) * index) / steps
      const angle = (degrees * Math.PI) / 180
      const roughness = index === 0 || index === steps ? 0 : Math.sin(degrees * 0.41) * 0.012
      return {
        x: Math.cos(angle) * THUNDERCLAN_RAVINE_RADIUS_X * (foot + roughness),
        z: Math.sin(angle) * THUNDERCLAN_RAVINE_RADIUS_Z * (foot + roughness),
      }
    }),
    height,
    topDepth: scale(1.7),
    raisedSide: 'left',
    material: 'earth',
    faceColor: 0xa98f62,
    topColor: 0x6b7a45,
    topVegetation,
  }
}

// World angles in degrees: 90 is the gorse tunnel and 300 the steep path, so the walls stop short of both.
export const THUNDERCLAN_CLIFF_WALLS: readonly TerrainCliffWallDescriptor[] = [
  createRavineWall('ravine-side-west-low', 103, 150, 2.1, 'scrub'),
  createRavineWall('ravine-side-west', 150, 205, 2.7, 'trees'),
  createRavineWall('ravine-side-north-west', 205, 250, 3, 'scrub'),
  createRavineWall('ravine-side-north', 250, 289, 2.8, 'trees'),
  createRavineWall('ravine-side-north-east', 311, 345, 2.6, 'scrub'),
  createRavineWall('ravine-side-east', 345, 392, 2.6, 'trees'),
  createRavineWall('ravine-side-east-low', 392, 437, 2.1, 'scrub'),
]

const THUNDERCLAN_EDGE_RADIUS_INSET = scale(3.2)

// ThunderClan's territory is a strip, not a disc. Shared code asks for "the edge radius at this angle" to place
// patrol waypoints and to clamp the camera, so the answer must never leave the strip: walk the ray out from the
// camp and stop a few steps inside the border.
export const thunderClanEdgeRadius = (angle: number, radius: number): number => {
  const directionX = Math.cos(angle)
  const directionZ = Math.sin(angle)
  const isInside = (distance: number): boolean =>
    isInsideThunderClanTerritory(directionX * distance, directionZ * distance) &&
    getThunderClanBoundaryDistance(directionX * distance, directionZ * distance) >= THUNDERCLAN_EDGE_RADIUS_INSET

  if (radius <= 0 || isInside(radius)) {
    return Math.max(0, radius)
  }

  let inside = 0
  let outside = radius
  for (let iteration = 0; iteration < 20; iteration += 1) {
    const middle = (inside + outside) * 0.5
    if (isInside(middle)) {
      inside = middle
    } else {
      outside = middle
    }
  }

  return inside
}

export const THUNDERCLAN_TERRAIN_LANDFORM: TerrainStripLandformDescriptor = {
  id: 'thunderclan-forest-terrain',
  minX: THUNDERCLAN_MIN_X,
  maxX: THUNDERCLAN_MAX_X,
  renderSouthShoreline: false,
  getSouthEdgeZ: getThunderClanSouthEdgeZ,
  getNorthEdgeZ: getThunderClanNorthEdgeZ,
}