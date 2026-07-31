import type { Vector3Like } from '../types'
import type { TerrainStripLandformDescriptor, TerrainWaterFeatureDescriptor } from './clanWorld'
import { LAND_SURFACE_Y, SHALLOW_WATER_Y, WORLD_LAYOUT_SCALE } from './layoutConstants'

// SkyClan gorge terrain (Firestar's Quest canon): a deep river gorge cutting
// southwest-to-northeast through wooded upland. World orientation matches the
// object copy: +x = east, +z = north. The river runs along the gorge floor,
// the camp sits in a widened sandy basin on the east bank beneath the cliffs,
// Skyrock juts from the east rim above camp, and the abandoned Twolegplace
// (with its catmint garden) sits in the southeast corner of the territory.
export const SKYCLAN_WORLD_SCALE = 1.35

const scale = (value: number): number => value * WORLD_LAYOUT_SCALE * SKYCLAN_WORLD_SCALE

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))

const smoothstep = (value: number): number => {
  const clamped = clamp01(value)
  return clamped * clamped * (3 - 2 * clamped)
}

const inverseSmoothstep = (value: number): number => 1 - smoothstep(value)

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value))

export const SKYCLAN_CAMP_RADIUS = scale(56)
export const SKYCLAN_TOP_RADIUS = scale(68)
export const SKYCLAN_BOTTOM_RADIUS = scale(76)
export const SKYCLAN_TOP_INSET = scale(2.0)
export const SKYCLAN_TOP_CAP_OFFSET = scale(1.0)

const SKYCLAN_HALF_WIDTH = scale(48)
const SKYCLAN_MIN_X = -SKYCLAN_HALF_WIDTH
const SKYCLAN_MAX_X = SKYCLAN_HALF_WIDTH
// +z = north (upstream plateau), -z = south (gorge mouth / Twolegplace side).
const SKYCLAN_BASE_SOUTH_EDGE_Z = scale(-44)
const SKYCLAN_BASE_NORTH_EDGE_Z = scale(45)
const SKYCLAN_BOUNDARY_MARGIN = scale(0.9)

const SKYCLAN_RIVER_HALF_WIDTH = scale(2.5)
const SKYCLAN_RIVER_BANK_BLEND = scale(3.0)
const SKYCLAN_RIVER_ACCESS_MARGIN = scale(1.0)
const SKYCLAN_FLOOR_HALF_WIDTH = scale(7.5)
const SKYCLAN_WALL_BLEND = scale(5.0)
const SKYCLAN_PLATEAU_LIFT = 0.42
// Keep the gorge water surface close to the camp basin floor (LAND_SURFACE_Y - 1.05)
// so the creek reads as visibly wet from camp rather than a deep hidden slot.
const SKYCLAN_INTERNAL_WATER_SURFACE_Y = LAND_SURFACE_Y - 1.0

// The gorge river runs from the southwest mouth up through the territory to
// the northeast, with the camp basin widening off its east bank midway.
const SKYCLAN_RIVER_POINTS = [
  { x: scale(-40.0), z: scale(-38.0) },
  { x: scale(-30.0), z: scale(-26.0) },
  { x: scale(-20.0), z: scale(-16.0) },
  { x: scale(-12.0), z: scale(-6.0) },
  { x: scale(-6.0), z: scale(4.0) },
  { x: scale(-2.0), z: scale(14.0) },
  { x: scale(2.0), z: scale(24.0) },
  { x: scale(6.0), z: scale(34.0) },
  { x: scale(10.0), z: scale(44.0) },
] as const

export const SKYCLAN_WATER_FEATURES: readonly TerrainWaterFeatureDescriptor[] = [
  {
    id: 'skyclan-gorge-river',
    kind: 'stream',
    points: SKYCLAN_RIVER_POINTS,
    halfWidth: SKYCLAN_RIVER_HALF_WIDTH,
    bankHalfWidth: SKYCLAN_RIVER_HALF_WIDTH + scale(1.8),
    waterY: SKYCLAN_INTERNAL_WATER_SURFACE_Y + 0.03,
  },
]

// The camp basin: a widened sandy bowl of the gorge floor on the east bank.
const SKYCLAN_CAMP_BASIN_CENTER = { x: scale(3), z: scale(3) } as const
const SKYCLAN_CAMP_BASIN_RADIUS_X = scale(12)
const SKYCLAN_CAMP_BASIN_RADIUS_Z = scale(11)

export const SKYCLAN_CAMP_CENTER: Vector3Like = { x: scale(3), y: LAND_SURFACE_Y, z: scale(3) }
export const SKYCLAN_CAMP_ENTRANCE: Vector3Like = { x: scale(-5), y: LAND_SURFACE_Y, z: scale(-4) }
export const SKYCLAN_ROCKPILE_POINT: Vector3Like = { x: scale(-2), y: LAND_SURFACE_Y, z: scale(5) }
export const SKYCLAN_VISITOR_APPROACH_POINT: Vector3Like = { x: scale(30), y: LAND_SURFACE_Y, z: scale(-36) }

export const SKYCLAN_LANDMARK_POINTS = {
  skyrock: { x: scale(16), y: LAND_SURFACE_Y, z: scale(8) },
  twolegplace: { x: scale(33), y: LAND_SURFACE_Y, z: scale(-30) },
  gorgeMouth: { x: scale(-34), y: LAND_SURFACE_Y, z: scale(-38) },
  upstreamBend: { x: scale(6), y: LAND_SURFACE_Y, z: scale(34) },
} as const

export const SKYCLAN_PREDATOR_ENTRY_POINTS: readonly Vector3Like[] = [
  SKYCLAN_LANDMARK_POINTS.twolegplace,
  { x: scale(-28), y: LAND_SURFACE_Y, z: scale(-40) },
  { x: scale(20), y: LAND_SURFACE_Y, z: scale(40) },
  { x: scale(42), y: LAND_SURFACE_Y, z: scale(0) },
]

const getSkyClanSouthEdgeZ = (x: number): number => {
  const normalizedX = x / Math.max(SKYCLAN_HALF_WIDTH, 0.0001)
  return (
    SKYCLAN_BASE_SOUTH_EDGE_Z +
    Math.cos(normalizedX * Math.PI * 0.82 - 0.28) * scale(3.0) +
    Math.sin(normalizedX * Math.PI * 2.05 + 0.44) * scale(1.6) +
    Math.cos(normalizedX * Math.PI * 4.4 - 0.62) * scale(0.6)
  )
}

const getSkyClanNorthEdgeZ = (x: number): number => {
  const normalizedX = x / Math.max(SKYCLAN_HALF_WIDTH, 0.0001)
  return (
    SKYCLAN_BASE_NORTH_EDGE_Z -
    Math.cos(normalizedX * Math.PI * 0.76 + 0.36) * scale(3.6) +
    Math.sin(normalizedX * Math.PI * 2.1 - 0.58) * scale(1.6) +
    Math.sin(normalizedX * Math.PI * 4.5 + 0.52) * scale(0.7)
  )
}

const isInsideSkyClanTerritory = (x: number, z: number): boolean => {
  if (x < SKYCLAN_MIN_X || x > SKYCLAN_MAX_X) {
    return false
  }

  return z >= getSkyClanSouthEdgeZ(x) && z <= getSkyClanNorthEdgeZ(x)
}

const getSkyClanBoundaryDistance = (x: number, z: number): number => {
  const southEdge = getSkyClanSouthEdgeZ(x)
  const northEdge = getSkyClanNorthEdgeZ(x)
  return Math.min(x - SKYCLAN_MIN_X, SKYCLAN_MAX_X - x, z - southEdge, northEdge - z)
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

const getSkyClanClosestRiverProjection = (
  x: number,
  z: number,
): { point: Pick<Vector3Like, 'x' | 'z'>; start: Pick<Vector3Like, 'x' | 'z'>; end: Pick<Vector3Like, 'x' | 'z'>; distance: number } => {
  let bestPoint = SKYCLAN_RIVER_POINTS[0]
  let bestStart = SKYCLAN_RIVER_POINTS[0]
  let bestEnd = SKYCLAN_RIVER_POINTS[1]
  let bestDistance = Number.POSITIVE_INFINITY

  for (let index = 0; index < SKYCLAN_RIVER_POINTS.length - 1; index += 1) {
    const start = SKYCLAN_RIVER_POINTS[index]
    const end = SKYCLAN_RIVER_POINTS[index + 1]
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

const isPointInSkyClanInternalWater = (x: number, z: number): boolean =>
  getSkyClanClosestRiverProjection(x, z).distance <= SKYCLAN_RIVER_HALF_WIDTH

const getCampBasinDistance = (x: number, z: number): number => {
  const dx = (x - SKYCLAN_CAMP_BASIN_CENTER.x) / Math.max(SKYCLAN_CAMP_BASIN_RADIUS_X, 0.0001)
  const dz = (z - SKYCLAN_CAMP_BASIN_CENTER.z) / Math.max(SKYCLAN_CAMP_BASIN_RADIUS_Z, 0.0001)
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

const getSkyClanPlateauUndulation = (x: number, z: number): number => {
  const broad = Math.sin(x * 0.055 + 0.38) * 0.12 + Math.cos(z * 0.06 - 0.46) * 0.1
  const rises = Math.sin((x + z) * 0.1 + 0.52) * 0.05 + Math.cos((x - z) * 0.092 - 0.4) * 0.045
  return broad + rises
}

const getSkyClanPlateauRelief = (x: number, z: number): number => {
  const skyrockRise =
    getEllipticalInfluence(x, z, SKYCLAN_LANDMARK_POINTS.skyrock, scale(4.6), scale(3.8)) * 0.75 +
    getEllipticalInfluence(x, z, { x: scale(18.5), z: scale(10.5) }, scale(2.6), scale(2.2)) * 0.24
  const twolegFlat = getEllipticalInfluence(x, z, { x: scale(33), z: scale(-30) }, scale(9.0), scale(7.0)) * -0.18
  const northShoulder = smoothstep((z - scale(34)) / Math.max(scale(12), 0.0001)) * 0.22
  return skyrockRise + twolegFlat + northShoulder
}

const getSkyClanGorgeFloorHeight = (x: number, z: number): number => {
  const sandNoise = Math.sin(x * 0.23 + z * 0.17) * 0.03 + Math.cos(z * 0.26 - x * 0.12) * 0.026
  const riverDistance = getSkyClanClosestRiverProjection(x, z).distance
  const riverCut =
    inverseSmoothstep((riverDistance - SKYCLAN_RIVER_HALF_WIDTH) / Math.max(SKYCLAN_RIVER_BANK_BLEND, 0.0001)) * -0.3
  const rockpileRise = getEllipticalInfluence(x, z, SKYCLAN_ROCKPILE_POINT, scale(2.6), scale(2.2)) * 0.32
  return LAND_SURFACE_Y - 1.05 + sandNoise + riverCut + rockpileRise
}

export const getSkyClanSurfaceHeight = (x: number, z: number): number => {
  if (!isInsideSkyClanTerritory(x, z)) {
    return SHALLOW_WATER_Y
  }

  const inInternalWater = isPointInSkyClanInternalWater(x, z)
  const riverDistance = getSkyClanClosestRiverProjection(x, z).distance
  const corridorBlend = inverseSmoothstep((riverDistance - SKYCLAN_FLOOR_HALF_WIDTH) / Math.max(SKYCLAN_WALL_BLEND, 0.0001))
  const basinBlend = inverseSmoothstep((getCampBasinDistance(x, z) - 0.9) / 0.35)
  const gorgeBlend = Math.max(corridorBlend, basinBlend)

  const plateau = LAND_SURFACE_Y + SKYCLAN_PLATEAU_LIFT + getSkyClanPlateauUndulation(x, z) + getSkyClanPlateauRelief(x, z)
  const floor = getSkyClanGorgeFloorHeight(x, z)
  let surface = plateau * (1 - gorgeBlend) + floor * gorgeBlend

  const edgeFade = smoothstep(getSkyClanBoundaryDistance(x, z) / Math.max(scale(6.5), 0.0001))
  surface = LAND_SURFACE_Y + (surface - LAND_SURFACE_Y) * edgeFade

  if (inInternalWater) {
    surface = Math.min(surface, SKYCLAN_INTERNAL_WATER_SURFACE_Y)
  }

  return clamp(surface, LAND_SURFACE_Y - 1.5, LAND_SURFACE_Y + 1.45)
}

export const isPointInSkyClanWater = (x: number, z: number): boolean => !isInsideSkyClanTerritory(x, z) || isPointInSkyClanInternalWater(x, z)

export const isPointInSkyClanFishWater = (x: number, z: number): boolean =>
  !isInsideSkyClanTerritory(x, z) || isPointInSkyClanInternalWater(x, z)

export const projectPointToSkyClanWaterEdge = (x: number, z: number): Vector3Like => {
  const river = getSkyClanClosestRiverProjection(x, z)
  const segmentX = river.end.x - river.start.x
  const segmentZ = river.end.z - river.start.z
  const segmentLength = Math.hypot(segmentX, segmentZ)
  const normalX = segmentLength > 0.0001 ? -segmentZ / segmentLength : -1
  const normalZ = segmentLength > 0.0001 ? segmentX / segmentLength : 0
  const campDirectionX = SKYCLAN_CAMP_CENTER.x - river.point.x
  const campDirectionZ = SKYCLAN_CAMP_CENTER.z - river.point.z
  const side = normalX * campDirectionX + normalZ * campDirectionZ >= 0 ? 1 : -1
  const accessPoint = clampSkyClanPointToPlayableArea(
    river.point.x + normalX * side * (SKYCLAN_RIVER_HALF_WIDTH + SKYCLAN_RIVER_ACCESS_MARGIN),
    river.point.z + normalZ * side * (SKYCLAN_RIVER_HALF_WIDTH + SKYCLAN_RIVER_ACCESS_MARGIN),
  )
  return {
    x: accessPoint.x,
    y: getSkyClanSurfaceHeight(accessPoint.x, accessPoint.z),
    z: accessPoint.z,
  }
}

export const projectPointToSkyClanFishWaterBand = (x: number, z: number): Vector3Like => {
  const river = getSkyClanClosestRiverProjection(x, z)
  return {
    x: river.point.x,
    y: SKYCLAN_INTERNAL_WATER_SURFACE_Y,
    z: river.point.z,
  }
}

export const clampSkyClanPointToPlayableArea = (x: number, z: number): { x: number; z: number } => {
  const clampedX = clamp(x, SKYCLAN_MIN_X + SKYCLAN_BOUNDARY_MARGIN, SKYCLAN_MAX_X - SKYCLAN_BOUNDARY_MARGIN)
  const southEdge = getSkyClanSouthEdgeZ(clampedX) + SKYCLAN_BOUNDARY_MARGIN
  const northEdge = getSkyClanNorthEdgeZ(clampedX) - SKYCLAN_BOUNDARY_MARGIN
  return {
    x: clampedX,
    z: clamp(z, southEdge, northEdge),
  }
}

export const getSkyClanTraversalWaypoint = (from: Vector3Like, to: Vector3Like): Vector3Like | null => {
  const fromInsideBasin = getCampBasinDistance(from.x, from.z) <= 1
  const toInsideBasin = getCampBasinDistance(to.x, to.z) <= 1
  if (fromInsideBasin === toInsideBasin) {
    return null
  }

  if (Math.hypot(from.x - SKYCLAN_CAMP_ENTRANCE.x, from.z - SKYCLAN_CAMP_ENTRANCE.z) <= scale(5.0)) {
    return null
  }

  if (Math.hypot(to.x - SKYCLAN_CAMP_ENTRANCE.x, to.z - SKYCLAN_CAMP_ENTRANCE.z) <= scale(5.0)) {
    return null
  }

  // Only detour through the basin entrance when it actually leads toward the
  // destination. If the target sits behind the basin (the entrance is no closer
  // to it than the cat already is), routing to the entrance would push the cat
  // away from its goal and it would oscillate forever between the entrance and
  // the basin rim, so let it path directly over the rim instead.
  const fromToTarget = Math.hypot(from.x - to.x, from.z - to.z)
  const entranceToTarget = Math.hypot(SKYCLAN_CAMP_ENTRANCE.x - to.x, SKYCLAN_CAMP_ENTRANCE.z - to.z)
  if (entranceToTarget >= fromToTarget) {
    return null
  }

  return {
    x: SKYCLAN_CAMP_ENTRANCE.x,
    y: getSkyClanSurfaceHeight(SKYCLAN_CAMP_ENTRANCE.x, SKYCLAN_CAMP_ENTRANCE.z),
    z: SKYCLAN_CAMP_ENTRANCE.z,
  }
}

export const skyClanEdgeRadius = (angle: number, radius: number): number => {
  const modifier = 1 + Math.sin(angle * 2.3 + 0.42) * 0.05 + Math.cos(angle * 3.1 - 0.66) * 0.04 + Math.sin(angle * 5.2 + 0.92) * 0.02
  return radius * clamp(modifier, 0.9, 1.12)
}

export const SKYCLAN_TERRAIN_LANDFORM: TerrainStripLandformDescriptor = {
  id: 'skyclan-gorge-terrain',
  minX: SKYCLAN_MIN_X,
  maxX: SKYCLAN_MAX_X,
  renderSouthShoreline: false,
  // The descriptor's "north" edge is the lower-z boundary (gorge mouth side)
  // and its "south" edge is the higher-z boundary (upstream plateau side).
  getSouthEdgeZ: getSkyClanNorthEdgeZ,
  getNorthEdgeZ: getSkyClanSouthEdgeZ,
}
