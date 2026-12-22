import type { Vector3Like } from '../types'
import type { TerrainCliffWallDescriptor, TerrainStripLandformDescriptor, TerrainWaterFeatureDescriptor } from './clanWorld'
import { LAND_SURFACE_Y, SHALLOW_WATER_Y, WORLD_LAYOUT_SCALE } from './layoutConstants'

// SkyClan gorge terrain: a sandstone gorge cut through wooded upland.
//
// Coordinates: everything in this file down to the "Engine-space exports"
// section is written in authoring space, where +x = east and +z = north, so
// the numbers read like a map. The engine (camera, compass, the other clans)
// treats -z as north, so the exports at the bottom of the file mirror z on the
// way in and out. skyClanWorld.ts and skyclanEarlyArc.ts author in the same
// +z = north layout units and flip z in their own small helpers.
// The river rises
// from under the Rockpile at the head of the gorge and runs southwest along
// the gorge floor; the camp sits in a widened sandy basin beneath the east cliffs,
// Skyrock juts from the east rim above camp, and the edge of Twolegplace (with
// the rats' old barn and a catmint garden) sits in the southeast corner.
// The cliffs are real ground, several cats high, and too steep to walk: cats go
// up and down by the authored cliff trails, or along the gorge floor.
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

const SKYCLAN_RIVER_HALF_WIDTH = scale(2.3)
const SKYCLAN_RIVER_BANK_BLEND = scale(0.9)
const SKYCLAN_RIVER_ACCESS_MARGIN = scale(1.0)
// SkyClan cats do not swim. The river (plus a whisker of wet bank) is closed to
// walking everywhere except the authored crossings below.
const SKYCLAN_RIVER_BLOCK_RADIUS = SKYCLAN_RIVER_HALF_WIDTH + scale(0.35)
const SKYCLAN_FLOOR_HALF_WIDTH = scale(7.5)
// Width of the cliff face on the ground plane. Nothing walks here except on a trail.
const SKYCLAN_CLIFF_WIDTH = scale(2.6)
const SKYCLAN_PLATEAU_LIFT = 3.1
const SKYCLAN_GORGE_FLOOR_Y = LAND_SURFACE_Y - 1.05
// The water sits a little below the sandy floor so the banks read as banks.
const SKYCLAN_INTERNAL_WATER_SURFACE_Y = LAND_SURFACE_Y - 1.24
const SKYCLAN_CROSSING_SURFACE_Y = SKYCLAN_INTERNAL_WATER_SURFACE_Y + 0.12

// The river comes out from under the cliff at the head of the gorge, passes between
// the stones of the Rockpile and runs
// southwest along the gorge floor until it leaves the territory. Points are
// ordered source -> mouth; the last point lies beyond the border on purpose so
// the water always reaches the edge of the map.
const SKYCLAN_RIVER_POINTS = [
  { x: scale(-4.0), z: scale(16.6) },
  { x: scale(-4.0), z: scale(9.0) },
  { x: scale(-6.0), z: scale(4.0) },
  { x: scale(-12.0), z: scale(-6.0) },
  { x: scale(-20.0), z: scale(-16.0) },
  { x: scale(-30.0), z: scale(-26.0) },
  { x: scale(-40.0), z: scale(-38.0) },
  { x: scale(-48.0), z: scale(-48.0) },
] as const

// The camp basin: a widened sandy bowl of the gorge floor on the east bank.
const SKYCLAN_CAMP_BASIN_CENTER = { x: scale(3), z: scale(3) } as const
const SKYCLAN_CAMP_BASIN_RADIUS_X = scale(12)
const SKYCLAN_CAMP_BASIN_RADIUS_Z = scale(11)

// The renderer paints a sand-coloured apron around every water feature, which
// is also how the gorge gets its sandy floor: the river's apron is as wide as
// the flat floor, the round spring pool hides the square end of the river mesh
// under the Rockpile, and a dry "pool" (its water sunk out of sight) lays sand
// across the camp basin.
const SKYCLAN_WATER_FEATURESAuthored: readonly TerrainWaterFeatureDescriptor[] = [
  {
    id: 'skyclan-camp-sand',
    kind: 'pool',
    center: SKYCLAN_CAMP_BASIN_CENTER,
    radiusX: 0.05,
    radiusZ: 0.05,
    bankRadiusX: SKYCLAN_CAMP_BASIN_RADIUS_X * 0.9,
    bankRadiusZ: SKYCLAN_CAMP_BASIN_RADIUS_Z * 0.9,
    waterY: LAND_SURFACE_Y - 3,
  },
  {
    id: 'skyclan-gorge-river',
    kind: 'stream',
    points: SKYCLAN_RIVER_POINTS,
    halfWidth: SKYCLAN_RIVER_HALF_WIDTH,
    bankHalfWidth: SKYCLAN_FLOOR_HALF_WIDTH * 0.92,
    waterY: SKYCLAN_INTERNAL_WATER_SURFACE_Y,
  },
  {
    id: 'skyclan-spring',
    kind: 'pool',
    center: SKYCLAN_RIVER_POINTS[1],
    radiusX: SKYCLAN_RIVER_HALF_WIDTH,
    radiusZ: SKYCLAN_RIVER_HALF_WIDTH,
    bankRadiusX: SKYCLAN_FLOOR_HALF_WIDTH * 0.92,
    bankRadiusZ: SKYCLAN_FLOOR_HALF_WIDTH * 0.92,
    waterY: SKYCLAN_INTERNAL_WATER_SURFACE_Y,
  },
]

// Dry crossings. Each is a short walkable bar across the river: the Rockpile
// over the spring at the head of the gorge, and two lines of stepping stones
// farther down. `east`/`west` are the dry landing points on either bank.
export interface SkyClanRiverCrossing {
  readonly id: string
  readonly east: Pick<Vector3Like, 'x' | 'z'>
  readonly west: Pick<Vector3Like, 'x' | 'z'>
  readonly halfWidth: number
}

// Trails cut into the cliffs: `foot` stands on the gorge floor, `top` on the cliff top.
interface SkyClanCliffTrail {
  readonly id: string
  readonly foot: Pick<Vector3Like, 'x' | 'z'>
  readonly top: Pick<Vector3Like, 'x' | 'z'>
}

const SKYCLAN_TRAIL_HALF_WIDTH = scale(1.5)
const SKYCLAN_CLIFF_TRAILS: readonly SkyClanCliffTrail[] = [
  // Between the elders' den and the warriors' cave, up toward Skyrock and Twolegplace.
  { id: 'elders-trail', foot: { x: scale(11.4), z: scale(-5.2) }, top: { x: scale(17.4), z: scale(-11.8) } },
  // Beside the leader's den, up to the woods north of camp.
  { id: 'north-trail', foot: { x: scale(0.7), z: scale(14.0) }, top: { x: scale(3.2), z: scale(22.6) } },
  // Down the far wall, opposite the camp.
  { id: 'west-trail', foot: { x: scale(-14.6), z: scale(2.3) }, top: { x: scale(-22.4), z: scale(6.9) } },
  // From the training strip up to the south rim.
  { id: 'training-trail', foot: { x: scale(-12.9), z: scale(-19.4) }, top: { x: scale(-6.6), z: scale(-25.7) } },
]

export const SKYCLAN_ROCKPILE_LAYOUT_POINT = { x: -3.2, z: 11.0 } as const

const SKYCLAN_RIVER_CROSSINGSAuthored: readonly SkyClanRiverCrossing[] = [
  { id: 'rockpile', east: { x: scale(0.2), z: scale(9.6) }, west: { x: scale(-6.6), z: scale(12.4) }, halfWidth: scale(1.8) },
  { id: 'training-stones', east: { x: scale(-12.6), z: scale(-13.7) }, west: { x: scale(-19.4), z: scale(-8.3) }, halfWidth: scale(1.25) },
  { id: 'lower-stones', east: { x: scale(-31.6), z: scale(-34.8) }, west: { x: scale(-38.4), z: scale(-29.2) }, halfWidth: scale(1.25) },
]

const SKYCLAN_CAMP_CENTERAuthored: Vector3Like = { x: scale(3), y: LAND_SURFACE_Y, z: scale(3) }
const SKYCLAN_CAMP_ENTRANCEAuthored: Vector3Like = { x: scale(-5), y: LAND_SURFACE_Y, z: scale(-4) }
const SKYCLAN_ROCKPILE_POINTAuthored: Vector3Like = { x: scale(SKYCLAN_ROCKPILE_LAYOUT_POINT.x), y: LAND_SURFACE_Y, z: scale(SKYCLAN_ROCKPILE_LAYOUT_POINT.z) }
const SKYCLAN_VISITOR_APPROACH_POINTAuthored: Vector3Like = { x: scale(24), y: LAND_SURFACE_Y, z: scale(-33) }

const SKYCLAN_LANDMARK_POINTSAuthored = {
  skyrock: { x: scale(19), y: LAND_SURFACE_Y, z: scale(9) },
  twolegplace: { x: scale(33), y: LAND_SURFACE_Y, z: scale(-30) },
  gorgeMouth: { x: scale(-34), y: LAND_SURFACE_Y, z: scale(-38) },
  upstreamBend: { x: scale(6), y: LAND_SURFACE_Y, z: scale(36) },
} as const

// Raiders that do not come down a trail come up the gorge floor from the mouth.
const SKYCLAN_PREDATOR_ENTRY_POINTSAuthored: readonly Vector3Like[] = [
  { x: scale(-15), y: LAND_SURFACE_Y, z: scale(-18) },
  { x: scale(-13), y: LAND_SURFACE_Y, z: scale(-16) },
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

// Distance only, without building the projection: this runs for every step of every
// route and for every point of the terrain mesh.
const RIVER_SEGMENTS = SKYCLAN_RIVER_POINTS.slice(0, -1).map((start, index) => {
  const end = SKYCLAN_RIVER_POINTS[index + 1]
  const dx = end.x - start.x
  const dz = end.z - start.z
  return { x: start.x, z: start.z, dx, dz, lengthSquared: dx * dx + dz * dz }
})
// The gorge itself ends where the river leaves the rock, so its width ignores the first, hidden stretch.
const GORGE_SEGMENTS = RIVER_SEGMENTS.slice(1)
const getRiverDistance = (x: number, z: number, segments = RIVER_SEGMENTS): number => {
  let best = Number.POSITIVE_INFINITY
  for (const segment of segments) {
    const offsetX = x - segment.x
    const offsetZ = z - segment.z
    const along = clamp01((offsetX * segment.dx + offsetZ * segment.dz) / segment.lengthSquared)
    const gapX = offsetX - segment.dx * along
    const gapZ = offsetZ - segment.dz * along
    best = Math.min(best, gapX * gapX + gapZ * gapZ)
  }

  return Math.sqrt(best)
}

const getCrossingDistance = (x: number, z: number, crossing: SkyClanRiverCrossing): number => {
  const projected = projectPointToSegment(x, z, crossing.east, crossing.west)
  return Math.sqrt((x - projected.x) ** 2 + (z - projected.z) ** 2)
}

const findCrossingAt = (x: number, z: number, padding = 0): SkyClanRiverCrossing | null => {
  for (const crossing of SKYCLAN_RIVER_CROSSINGSAuthored) {
    if (getCrossingDistance(x, z, crossing) <= crossing.halfWidth + padding) {
      return crossing
    }
  }

  return null
}

const isPointInSkyClanInternalWater = (x: number, z: number): boolean =>
  getRiverDistance(x, z) <= SKYCLAN_RIVER_HALF_WIDTH && findCrossingAt(x, z) === null

const isPointInSkyClanBlockedRiverAuthored = (x: number, z: number): boolean =>
  getRiverDistance(x, z) < SKYCLAN_RIVER_BLOCK_RADIUS && findCrossingAt(x, z) === null

const getCampBasinDistance = (x: number, z: number): number => {
  const dx = (x - SKYCLAN_CAMP_BASIN_CENTER.x) / Math.max(SKYCLAN_CAMP_BASIN_RADIUS_X, 0.0001)
  const dz = (z - SKYCLAN_CAMP_BASIN_CENTER.z) / Math.max(SKYCLAN_CAMP_BASIN_RADIUS_Z, 0.0001)
  return Math.sqrt(dx * dx + dz * dz)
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
    getEllipticalInfluence(x, z, SKYCLAN_LANDMARK_POINTSAuthored.skyrock, scale(4.6), scale(3.8)) * 0.75 +
    getEllipticalInfluence(x, z, { x: scale(21.5), z: scale(11.5) }, scale(2.6), scale(2.2)) * 0.24
  const twolegFlat = getEllipticalInfluence(x, z, { x: scale(33), z: scale(-30) }, scale(9.0), scale(7.0)) * -0.18
  const northShoulder = smoothstep((z - scale(34)) / Math.max(scale(12), 0.0001)) * 0.22
  return skyrockRise + twolegFlat + northShoulder
}

const SKYCLAN_CROSSING_REACH = SKYCLAN_RIVER_HALF_WIDTH + scale(4.2)

const getSkyClanGorgeFloorHeight = (x: number, z: number, riverDistance: number): number => {
  const sandNoise = Math.sin(x * 0.23 + z * 0.17) * 0.03 + Math.cos(z * 0.26 - x * 0.12) * 0.026
  const riverCut =
    inverseSmoothstep((riverDistance - SKYCLAN_RIVER_HALF_WIDTH * 0.7) / Math.max(SKYCLAN_RIVER_BANK_BLEND, 0.0001)) * -0.42
  const rockpileRise = getEllipticalInfluence(x, z, SKYCLAN_ROCKPILE_POINTAuthored, scale(3.4), scale(3.0)) * 0.3
  let floor = SKYCLAN_GORGE_FLOOR_Y + sandNoise + riverCut + rockpileRise

  // Crossings stand proud of the water as a bar of stones.
  if (riverDistance > SKYCLAN_CROSSING_REACH) {
    return floor
  }

  for (const crossing of SKYCLAN_RIVER_CROSSINGSAuthored) {
    const crossingBlend = inverseSmoothstep((getCrossingDistance(x, z, crossing) - crossing.halfWidth * 0.7) / Math.max(crossing.halfWidth * 0.5, 0.0001))
    if (crossingBlend > 0) {
      floor = Math.max(floor, floor + (SKYCLAN_CROSSING_SURFACE_Y - floor) * crossingBlend)
    }
  }

  return floor
}

// How far a point lies beyond the foot of the cliffs: zero or less on the gorge
// floor, 0..SKYCLAN_CLIFF_WIDTH on the cliff face, more on the cliff top.
const SKYCLAN_CAMP_BASIN_FOOT = 1.1
const getCliffDistance = (x: number, z: number): number =>
  Math.min(
    getRiverDistance(x, z, GORGE_SEGMENTS) - SKYCLAN_FLOOR_HALF_WIDTH,
    (getCampBasinDistance(x, z) - SKYCLAN_CAMP_BASIN_FOOT) * SKYCLAN_CAMP_BASIN_RADIUS_Z,
  )

const getTrailPosition = (x: number, z: number, trail: SkyClanCliffTrail): { along: number; across: number; point: Pick<Vector3Like, 'x' | 'z'> } => {
  const point = projectPointToSegment(x, z, trail.foot, trail.top)
  const length = Math.hypot(trail.top.x - trail.foot.x, trail.top.z - trail.foot.z)
  return {
    along: Math.hypot(point.x - trail.foot.x, point.z - trail.foot.z) / length,
    across: Math.hypot(x - point.x, z - point.z),
    point,
  }
}

const isOnCliffTrail = (x: number, z: number): boolean =>
  SKYCLAN_CLIFF_TRAILS.some((trail) => getTrailPosition(x, z, trail).across <= SKYCLAN_TRAIL_HALF_WIDTH)

const isOnCliffFace = (x: number, z: number): boolean => {
  const cliffDistance = getCliffDistance(x, z)
  return cliffDistance > 0 && cliffDistance < SKYCLAN_CLIFF_WIDTH && !isOnCliffTrail(x, z)
}

const getSkyClanSurfaceHeightAuthored = (x: number, z: number): number => {
  if (!isInsideSkyClanTerritory(x, z)) {
    return SHALLOW_WATER_Y
  }

  const riverDistance = getRiverDistance(x, z)
  const cliffDistance = getCliffDistance(x, z)
  const gorgeBlend = inverseSmoothstep(cliffDistance / SKYCLAN_CLIFF_WIDTH)

  const plateau = LAND_SURFACE_Y + SKYCLAN_PLATEAU_LIFT + getSkyClanPlateauUndulation(x, z) + getSkyClanPlateauRelief(x, z)
  const floor = getSkyClanGorgeFloorHeight(x, z, riverDistance)
  let surface = plateau * (1 - gorgeBlend) + floor * gorgeBlend

  // Trails climb at an even slope, cut into the cliff and the ground behind its rim.
  for (const trail of SKYCLAN_CLIFF_TRAILS) {
    const position = getTrailPosition(x, z, trail)
    const trailBlend = inverseSmoothstep((position.across - SKYCLAN_TRAIL_HALF_WIDTH) / scale(1.0))
    if (trailBlend > 0) {
      const trailHeight = floor + (plateau - floor) * position.along
      surface += (trailHeight - surface) * trailBlend
    }
  }

  const edgeFade = smoothstep(getSkyClanBoundaryDistance(x, z) / Math.max(scale(2.4), 0.0001))
  surface = LAND_SURFACE_Y + (surface - LAND_SURFACE_Y) * edgeFade

  if (riverDistance <= SKYCLAN_RIVER_HALF_WIDTH && findCrossingAt(x, z) === null) {
    surface = Math.min(surface, SKYCLAN_INTERNAL_WATER_SURFACE_Y - 0.12)
  }

  return clamp(surface, LAND_SURFACE_Y - 1.5, LAND_SURFACE_Y + 4.6)
}

const isPointInSkyClanWaterAuthored = (x: number, z: number): boolean => !isInsideSkyClanTerritory(x, z) || isPointInSkyClanInternalWater(x, z)

const isPointInSkyClanFishWaterAuthored = (x: number, z: number): boolean =>
  !isInsideSkyClanTerritory(x, z) || isPointInSkyClanInternalWater(x, z)

const projectPointToSkyClanWaterEdgeAuthored = (x: number, z: number): Vector3Like => {
  const river = getSkyClanClosestRiverProjection(x, z)
  const segmentX = river.end.x - river.start.x
  const segmentZ = river.end.z - river.start.z
  const segmentLength = Math.hypot(segmentX, segmentZ)
  const normalX = segmentLength > 0.0001 ? -segmentZ / segmentLength : -1
  const normalZ = segmentLength > 0.0001 ? segmentX / segmentLength : 0
  const campDirectionX = SKYCLAN_CAMP_CENTERAuthored.x - river.point.x
  const campDirectionZ = SKYCLAN_CAMP_CENTERAuthored.z - river.point.z
  const side = normalX * campDirectionX + normalZ * campDirectionZ >= 0 ? 1 : -1
  const accessPoint = clampSkyClanPointToPlayableAreaAuthored(
    river.point.x + normalX * side * (SKYCLAN_RIVER_HALF_WIDTH + SKYCLAN_RIVER_ACCESS_MARGIN),
    river.point.z + normalZ * side * (SKYCLAN_RIVER_HALF_WIDTH + SKYCLAN_RIVER_ACCESS_MARGIN),
  )
  return {
    x: accessPoint.x,
    y: getSkyClanSurfaceHeightAuthored(accessPoint.x, accessPoint.z),
    z: accessPoint.z,
  }
}

const projectPointToSkyClanFishWaterBandAuthored = (x: number, z: number): Vector3Like => {
  const river = getSkyClanClosestRiverProjection(x, z)
  return {
    x: river.point.x,
    y: SKYCLAN_INTERNAL_WATER_SURFACE_Y,
    z: river.point.z,
  }
}

const clampToSkyClanBoundary = (x: number, z: number): { x: number; z: number } => {
  const clampedX = clamp(x, SKYCLAN_MIN_X + SKYCLAN_BOUNDARY_MARGIN, SKYCLAN_MAX_X - SKYCLAN_BOUNDARY_MARGIN)
  const southEdge = getSkyClanSouthEdgeZ(clampedX) + SKYCLAN_BOUNDARY_MARGIN
  const northEdge = getSkyClanNorthEdgeZ(clampedX) - SKYCLAN_BOUNDARY_MARGIN
  return {
    x: clampedX,
    z: clamp(z, southEdge, northEdge),
  }
}

const pushPointOutOfRiver = (x: number, z: number): { x: number; z: number } => {
  const river = getSkyClanClosestRiverProjection(x, z)
  if (river.distance >= SKYCLAN_RIVER_BLOCK_RADIUS || findCrossingAt(x, z) !== null) {
    return { x, z }
  }

  // Option one: step back onto the nearer bank.
  let awayX = x - river.point.x
  let awayZ = z - river.point.z
  let awayLength = Math.hypot(awayX, awayZ)
  if (awayLength < 0.0001) {
    const segmentX = river.end.x - river.start.x
    const segmentZ = river.end.z - river.start.z
    const segmentLength = Math.max(Math.hypot(segmentX, segmentZ), 0.0001)
    awayX = -segmentZ / segmentLength
    awayZ = segmentX / segmentLength
    awayLength = 1
  }
  const bankDistance = SKYCLAN_RIVER_BLOCK_RADIUS + 0.02
  let best = { x: river.point.x + (awayX / awayLength) * bankDistance, z: river.point.z + (awayZ / awayLength) * bankDistance }
  let bestMove = bankDistance - river.distance

  // Option two: step back onto a crossing the cat has just drifted off.
  for (const crossing of SKYCLAN_RIVER_CROSSINGSAuthored) {
    const projected = projectPointToSegment(x, z, crossing.east, crossing.west)
    const offsetX = x - projected.x
    const offsetZ = z - projected.z
    const offset = Math.hypot(offsetX, offsetZ)
    const move = offset - (crossing.halfWidth - 0.02)
    if (offset > 0.0001 && move < bestMove) {
      const keep = (crossing.halfWidth - 0.02) / offset
      best = { x: projected.x + offsetX * keep, z: projected.z + offsetZ * keep }
      bestMove = move
    }
  }

  return best
}

// The cliff face is closed to walking. A point on it slides to the nearest trail, or
// to the foot of the cliff, or (from close under the rim) back onto the cliff top.
const pushPointOffCliff = (x: number, z: number): { x: number; z: number } => {
  if (!isOnCliffFace(x, z)) {
    return { x, z }
  }

  const cliffDistance = getCliffDistance(x, z)
  const target = cliffDistance > SKYCLAN_CLIFF_WIDTH * 0.75 ? SKYCLAN_CLIFF_WIDTH + 0.02 : -0.02
  let pointX = x
  let pointZ = z
  const probe = 0.05
  for (let iteration = 0; iteration < 6; iteration += 1) {
    const here = getCliffDistance(pointX, pointZ)
    if (Math.abs(here - target) < 0.015) {
      break
    }
    const slopeX = (getCliffDistance(pointX + probe, pointZ) - getCliffDistance(pointX - probe, pointZ)) / (probe * 2)
    const slopeZ = (getCliffDistance(pointX, pointZ + probe) - getCliffDistance(pointX, pointZ - probe)) / (probe * 2)
    const slopeSquared = Math.max(slopeX * slopeX + slopeZ * slopeZ, 0.2)
    pointX += (slopeX * (target - here)) / slopeSquared
    pointZ += (slopeZ * (target - here)) / slopeSquared
  }
  let best = { x: pointX, z: pointZ }
  let bestMove = Math.hypot(pointX - x, pointZ - z)

  for (const trail of SKYCLAN_CLIFF_TRAILS) {
    const position = getTrailPosition(x, z, trail)
    const move = position.across - (SKYCLAN_TRAIL_HALF_WIDTH - 0.02)
    if (move < bestMove && position.across > 0.0001) {
      const keep = (SKYCLAN_TRAIL_HALF_WIDTH - 0.02) / position.across
      best = { x: position.point.x + (x - position.point.x) * keep, z: position.point.z + (z - position.point.z) * keep }
      bestMove = move
    }
  }

  return best
}

const clampSkyClanPointToPlayableAreaAuthored = (x: number, z: number): { x: number; z: number } => {
  const bounded = clampToSkyClanBoundary(x, z)
  const offCliff = pushPointOffCliff(bounded.x, bounded.z)
  const dry = pushPointOutOfRiver(offCliff.x, offCliff.z)
  return dry.x === bounded.x && dry.z === bounded.z ? bounded : clampToSkyClanBoundary(dry.x, dry.z)
}

const groundedPoint = (point: Pick<Vector3Like, 'x' | 'z'>): Vector3Like => ({
  x: point.x,
  y: getSkyClanSurfaceHeightAuthored(point.x, point.z),
  z: point.z,
})

// ---------------------------------------------------------------------------
// Routing. Cats walk in straight lines, so any trip the cliffs or the river
// interrupt is handed back one leg at a time. Each destination gets a grid of walking
// distances; a cat heads for the farthest point it can see along the downhill path.
// Distances always fall along that path, so a route can never double back on itself.
// ---------------------------------------------------------------------------

type GroundPoint = Pick<Vector3Like, 'x' | 'z'>

const ROUTE_CLEARANCE = 0.3
const ROUTE_CELL = 0.4
const ROUTE_CACHE_LIMIT = 24_000
const ROUTE_FIELD_LIMIT = 160

// Closed ground is sampled into a grid once; 0 = open, 1 = within a whisker of a wall or
// the water, 2 = closed.
const RASTER_STEP = 0.25
const RASTER_SPAN_X = Math.ceil((SKYCLAN_MAX_X - SKYCLAN_MIN_X) / RASTER_STEP) + 1
const RASTER_MIN_Z = SKYCLAN_BASE_SOUTH_EDGE_Z - scale(6)
const RASTER_SPAN_Z = Math.ceil((SKYCLAN_BASE_NORTH_EDGE_Z + scale(6) - RASTER_MIN_Z) / RASTER_STEP) + 1
let groundRaster: Uint8Array | null = null
const getGroundRaster = (): Uint8Array => {
  if (groundRaster) {
    return groundRaster
  }

  const raster = new Uint8Array(RASTER_SPAN_X * RASTER_SPAN_Z)
  for (let column = 0; column < RASTER_SPAN_X; column += 1) {
    for (let row = 0; row < RASTER_SPAN_Z; row += 1) {
      const x = SKYCLAN_MIN_X + column * RASTER_STEP
      const z = RASTER_MIN_Z + row * RASTER_STEP
      if (getSkyClanBoundaryDistance(x, z) < SKYCLAN_BOUNDARY_MARGIN || isPointInSkyClanBlockedRiverAuthored(x, z) || isOnCliffFace(x, z)) {
        raster[column * RASTER_SPAN_Z + row] = 2
      }
    }
  }
  const reach = Math.ceil(ROUTE_CLEARANCE / RASTER_STEP)
  for (let column = reach; column < RASTER_SPAN_X - reach; column += 1) {
    for (let row = reach; row < RASTER_SPAN_Z - reach; row += 1) {
      const cell = column * RASTER_SPAN_Z + row
      if (raster[cell] === 0 && (raster[cell - reach] === 2 || raster[cell + reach] === 2 || raster[cell - reach * RASTER_SPAN_Z] === 2 || raster[cell + reach * RASTER_SPAN_Z] === 2)) {
        raster[cell] = 1
      }
    }
  }

  groundRaster = raster
  return raster
}

const getGroundState = (x: number, z: number): number =>
  getGroundRaster()[Math.round((x - SKYCLAN_MIN_X) / RASTER_STEP) * RASTER_SPAN_Z + Math.round((z - RASTER_MIN_Z) / RASTER_STEP)] ?? 2

const isTightGround = (x: number, z: number): boolean => getGroundState(x, z) !== 0

/** Dens, trees and rocks that routes must go round. `radius` already includes the width of a cat. */
export interface SkyClanRouteObstacle {
  readonly x: number
  readonly z: number
  readonly radius: number
}

let routeObstacles: readonly SkyClanRouteObstacle[] = []

const isBlockedByObstacle = (from: GroundPoint, to: GroundPoint): boolean => {
  const dx = to.x - from.x
  const dz = to.z - from.z
  const lengthSquared = Math.max(dx * dx + dz * dz, 0.0001)
  for (const obstacle of routeObstacles) {
    const offsetX = obstacle.x - from.x
    const offsetZ = obstacle.z - from.z
    const along = (offsetX * dx + offsetZ * dz) / lengthSquared
    // Behind the walker, or beyond where the walk ends (it stops at the obstacle's edge).
    if (along <= 0 || along >= 1) {
      continue
    }
    if (Math.hypot(offsetX - dx * along, offsetZ - dz * along) < obstacle.radius - 0.03 && Math.hypot(to.x - obstacle.x, to.z - obstacle.z) > obstacle.radius - 0.1) {
      return true
    }
  }

  return false
}

// The ends of a walk may hug a wall or a bank; the middle keeps a little clear of both.
const canWalkStraight = (from: GroundPoint, to: GroundPoint): boolean => {
  if (isBlockedByObstacle(from, to)) {
    return false
  }

  const length = Math.hypot(to.x - from.x, to.z - from.z)
  const steps = Math.ceil(length / 0.35)
  for (let step = 1; step < steps; step += 1) {
    const travelled = (step / steps) * length
    const x = from.x + ((to.x - from.x) * step) / steps
    const z = from.z + ((to.z - from.z) * step) / steps
    // Cats hug walls and banks, and the grid is coarse there, so the first and last paw-steps are exact.
    const atAnEnd = travelled <= 0.8 || length - travelled <= 0.8
    if (atAnEnd ? isPointInSkyClanBlockedRiverAuthored(x, z) || isOnCliffFace(x, z) : isTightGround(x, z)) {
      return false
    }
  }

  return true
}

const FIELD_STEP = 0.5
const FIELD_SPAN_X = Math.ceil((SKYCLAN_MAX_X - SKYCLAN_MIN_X) / FIELD_STEP) + 1
const FIELD_SPAN_Z = Math.ceil((SKYCLAN_BASE_NORTH_EDGE_Z + scale(6) - RASTER_MIN_Z) / FIELD_STEP) + 1
const FIELD_UNREACHED = 0xffff
/** Column step, row step, cost. Straight and diagonal steps cost 5 and 7. */
const FIELD_NEIGHBOURS = [
  [1, 0, 5],
  [-1, 0, 5],
  [0, 1, 5],
  [0, -1, 5],
  [1, 1, 7],
  [1, -1, 7],
  [-1, 1, 7],
  [-1, -1, 7],
] as const

const FIELD_NEIGHBOUR_OFFSETS = FIELD_NEIGHBOURS.map(([columnStep, rowStep]) => columnStep * FIELD_SPAN_Z + rowStep)
const FIELD_NEIGHBOUR_COLUMN_OFFSETS = FIELD_NEIGHBOURS.map(([columnStep]) => columnStep * FIELD_SPAN_Z)
const FIELD_NEIGHBOUR_ROW_OFFSETS = FIELD_NEIGHBOURS.map(([, rowStep]) => rowStep)
const FIELD_NEIGHBOUR_LENGTHS = FIELD_NEIGHBOURS.map(([, , length]) => length)

const fieldPoint = (cell: number): GroundPoint => ({
  x: SKYCLAN_MIN_X + Math.floor(cell / FIELD_SPAN_Z) * FIELD_STEP,
  z: RASTER_MIN_Z + (cell % FIELD_SPAN_Z) * FIELD_STEP,
})

// Cost multiplier of each cell: 0 = closed, 1 = open, 2 = beside something solid.
let fieldCosts: Uint8Array | null = null
const getFieldCosts = (): Uint8Array => {
  if (fieldCosts) {
    return fieldCosts
  }

  const costs = new Uint8Array(FIELD_SPAN_X * FIELD_SPAN_Z)
  // The outermost cells stay closed, so neighbours never need a bounds check.
  for (let column = 1; column < FIELD_SPAN_X - 1; column += 1) {
    for (let row = 1; row < FIELD_SPAN_Z - 1; row += 1) {
      const cell = column * FIELD_SPAN_Z + row
      const { x, z } = fieldPoint(cell)
      const ground = getGroundState(x, z)
      if (ground === 2) {
        continue
      }
      let gap = Number.POSITIVE_INFINITY
      for (const obstacle of routeObstacles) {
        gap = Math.min(gap, Math.hypot(x - obstacle.x, z - obstacle.z) - obstacle.radius)
      }
      costs[cell] = gap < 0 ? 0 : ground === 1 || gap < 0.3 ? 2 : 1
    }
  }

  fieldCosts = costs
  return costs
}

/** Open cells nearest a point: usually its own cell, or a small ring when it hugs something solid. */
const findOpenCells = (point: GroundPoint): number[] => {
  const costs = getFieldCosts()
  const column = Math.round((point.x - SKYCLAN_MIN_X) / FIELD_STEP)
  const row = Math.round((point.z - RASTER_MIN_Z) / FIELD_STEP)
  const own = column * FIELD_SPAN_Z + row
  if (costs[own]) {
    return [own]
  }

  const found: Array<{ cell: number; distance: number }> = []
  for (let columnStep = -8; columnStep <= 8; columnStep += 1) {
    for (let rowStep = -8; rowStep <= 8; rowStep += 1) {
      const nextColumn = column + columnStep
      const nextRow = row + rowStep
      if (nextColumn < 0 || nextRow < 0 || nextColumn >= FIELD_SPAN_X || nextRow >= FIELD_SPAN_Z) {
        continue
      }
      const cell = nextColumn * FIELD_SPAN_Z + nextRow
      if (costs[cell]) {
        const at = fieldPoint(cell)
        found.push({ cell, distance: Math.hypot(at.x - point.x, at.z - point.z) })
      }
    }
  }
  const nearest = found.reduce((best, entry) => Math.min(best, entry.distance), Number.POSITIVE_INFINITY)
  return found
    .filter((entry) => entry.distance <= nearest + FIELD_STEP * 0.7)
    .sort((left, right) => left.distance - right.distance)
    .map((entry) => entry.cell)
}

/**
 * Walking distances to one destination, worked out only as far as they have been asked for.
 *
 * A full map of distances takes a couple of milliseconds, and a new one is needed whenever a cat
 * heads somewhere new. Most trips are short, so the map is grown outward from the destination
 * and stopped once it reaches the walker; a later, longer trip to the same place carries on
 * from where it stopped. Every distance up to `settled` is final, which is all a route reads.
 */
interface RouteField {
  readonly distances: Uint16Array
  /** Steps cost at most 14, so fifteen rotating buckets stand in for a priority queue. */
  readonly buckets: number[][]
  /** Cells queued and not yet dealt with. Zero means the whole map is done. */
  waiting: number
  /** The next distance to deal with; every cell closer than this is final. */
  next: number
}

const fieldsByDestination = new Map<string, RouteField>()
const getFieldTo = (destination: GroundPoint): RouteField => {
  const seeds = findOpenCells(destination)
  const key = seeds.join()
  const known = fieldsByDestination.get(key)
  if (known) {
    // Kept in order of last use, so the fields dropped first are the ones nobody walks to any more.
    fieldsByDestination.delete(key)
    fieldsByDestination.set(key, known)
    return known
  }

  const field: RouteField = {
    distances: new Uint16Array(getFieldCosts().length).fill(FIELD_UNREACHED),
    buckets: Array.from({ length: 15 }, () => []),
    waiting: seeds.length,
    next: 0,
  }
  for (const seed of seeds) {
    field.distances[seed] = 0
    field.buckets[0].push(seed)
  }

  if (fieldsByDestination.size >= ROUTE_FIELD_LIMIT) {
    fieldsByDestination.delete(fieldsByDestination.keys().next().value!)
  }
  fieldsByDestination.set(key, field)
  return field
}

/** Grows a field until the nearest of `cells` has its final distance, and returns that cell (-1 if none can be reached). */
const settleFieldAt = (field: RouteField, cells: readonly number[]): number => {
  const costs = getFieldCosts()
  const distances = field.distances
  for (;;) {
    let nearest = -1
    for (const cell of cells) {
      if (distances[cell] < FIELD_UNREACHED && (nearest < 0 || distances[cell] < distances[nearest])) {
        nearest = cell
      }
    }
    if (field.waiting <= 0 || (nearest >= 0 && distances[nearest] < field.next)) {
      return nearest
    }

    const distance = field.next
    const bucket = field.buckets[distance % 15]
    for (let index = 0; index < bucket.length; index += 1) {
      const cell = bucket[index]
      if (distances[cell] !== distance) {
        continue
      }
      // Plain indexed loop over flat tables: this is the innermost loop of all route-finding.
      for (let neighbour = 0; neighbour < 8; neighbour += 1) {
        const next = cell + FIELD_NEIGHBOUR_OFFSETS[neighbour]
        const length = FIELD_NEIGHBOUR_LENGTHS[neighbour]
        if (!costs[next] || (length === 7 && (!costs[cell + FIELD_NEIGHBOUR_COLUMN_OFFSETS[neighbour]] || !costs[cell + FIELD_NEIGHBOUR_ROW_OFFSETS[neighbour]]))) {
          continue
        }
        const total = distance + length * costs[next]
        if (total < distances[next]) {
          distances[next] = total
          field.buckets[total % 15].push(next)
          field.waiting += 1
        }
      }
    }
    field.waiting -= bucket.length
    bucket.length = 0
    field.next = distance + 1
  }
}

const findRouteLeg = (from: GroundPoint, to: GroundPoint): GroundPoint | null => {
  const costs = getFieldCosts()
  const route = getFieldTo(to)
  let cell = settleFieldAt(route, findOpenCells(from))
  if (cell < 0) {
    return null
  }
  // Everything the walk downhill reads is closer than the start, so it is final.
  const field = route.distances

  let leg = fieldPoint(cell)
  let hidden = 0
  for (let step = 0; step < 90 && field[cell] > 0 && hidden < 6; step += 1) {
    let best = cell
    for (let neighbour = 0; neighbour < 8; neighbour += 1) {
      const next = cell + FIELD_NEIGHBOUR_OFFSETS[neighbour]
      if (
        field[next] < field[best] &&
        (FIELD_NEIGHBOUR_LENGTHS[neighbour] === 5 || (costs[cell + FIELD_NEIGHBOUR_COLUMN_OFFSETS[neighbour]] && costs[cell + FIELD_NEIGHBOUR_ROW_OFFSETS[neighbour]]))
      ) {
        best = next
      }
    }
    if (best === cell) {
      break
    }
    cell = best
    const point = fieldPoint(cell)
    // The first cells are next door and always walkable, even squeezed against a wall.
    if (step < 2 && Math.hypot(leg.x - from.x, leg.z - from.z) < 0.5) {
      leg = point
    } else if (canWalkStraight(from, point)) {
      leg = point
      hidden = 0
    } else {
      hidden += 1
    }
  }

  return leg
}

const routeCellKey = (point: GroundPoint): number => Math.round(point.x / ROUTE_CELL + 400) * 1000 + Math.round(point.z / ROUTE_CELL + 400)
const legCache = new Map<number, GroundPoint | null>()

/** Engine-space obstacles, set once by the world file when the camp objects are built. */
export const setSkyClanRouteObstacles = (obstacles: readonly SkyClanRouteObstacle[]): void => {
  routeObstacles = obstacles.map((obstacle) => ({ ...obstacle, z: -obstacle.z }))
  fieldCosts = null
  fieldsByDestination.clear()
  legCache.clear()
}

const getSkyClanTraversalWaypointAuthored = (from: Vector3Like, to: Vector3Like): Vector3Like | null => {
  if (Math.hypot(to.x - from.x, to.z - from.z) < 0.5) {
    return null
  }

  const key = routeCellKey(from) * 1_000_000 + routeCellKey(to)
  let leg = legCache.get(key)
  if (leg === undefined) {
    leg = canWalkStraight(from, to) ? null : findRouteLeg(from, to)
    if (legCache.size > ROUTE_CACHE_LIMIT) {
      legCache.clear()
    }
    // Close to a corner the answer changes within a single cell, so only open walking is remembered.
    if (leg && Math.hypot(leg.x - from.x, leg.z - from.z) > 1.4) {
      legCache.set(key, leg)
    }
  }

  return leg ? groundedPoint(leg) : null
}

// Distance from the origin to the territory border along a bearing.
const getSkyClanBorderDistance = (angle: number): number => {
  const directionX = Math.cos(angle)
  const directionZ = Math.sin(angle)
  let low = 0
  let high = SKYCLAN_TOP_RADIUS * 1.2
  for (let iteration = 0; iteration < 18; iteration += 1) {
    const middle = (low + high) * 0.5
    if (isInsideSkyClanTerritory(directionX * middle, directionZ * middle)) {
      low = middle
    } else {
      high = middle
    }
  }

  return low
}

// The territory is a rough rectangle, not a disc, so "edge radius" follows the
// real border: a request for the nominal top radius lands on the border along
// that bearing, and smaller radii scale inward. Shared systems that sample
// points from this (patrol routes, camera limits) therefore stay on the map.
// Interior samples are also nudged off the river and the cliff faces so no route
// point is ever placed somewhere SkyClan cats cannot stand.
const skyClanEdgeRadiusAuthored = (angle: number, radius: number): number => {
  const borderDistance = getSkyClanBorderDistance(angle)
  const scaled = (radius / SKYCLAN_TOP_RADIUS) * borderDistance
  if (radius >= SKYCLAN_TOP_RADIUS * 0.92) {
    return scaled
  }

  const directionX = Math.cos(angle)
  const directionZ = Math.sin(angle)
  const safeRadius = Math.min(scaled, borderDistance - SKYCLAN_BOUNDARY_MARGIN * 2)
  const maxRadius = borderDistance - SKYCLAN_BOUNDARY_MARGIN * 2
  const clearance = SKYCLAN_RIVER_BLOCK_RADIUS + 1.2
  const isDry = (candidate: number): boolean => {
    const x = directionX * candidate
    const z = directionZ * candidate
    const cliffDistance = getCliffDistance(x, z)
    return (
      getRiverDistance(x, z) >= clearance && (cliffDistance < -0.6 || cliffDistance > SKYCLAN_CLIFF_WIDTH + 0.6)
    )
  }
  if (isDry(safeRadius)) {
    return safeRadius
  }

  // Some bearings run along the river for a long way, so look outward and
  // inward along the whole ray for the nearest dry spot.
  for (let offset = 1; offset < maxRadius; offset += 1) {
    if (safeRadius - offset >= 0 && isDry(safeRadius - offset)) {
      return safeRadius - offset
    }
    if (safeRadius + offset <= maxRadius && isDry(safeRadius + offset)) {
      return safeRadius + offset
    }
  }

  return safeRadius
}

// ---------------------------------------------------------------------------
// Engine-space exports (-z = north). Everything above is authoring space.
// ---------------------------------------------------------------------------

const mirrorPoint = <T extends Pick<Vector3Like, 'x' | 'z'>>(point: T): T => ({ ...point, z: -point.z })

export const SKYCLAN_WATER_FEATURES: readonly TerrainWaterFeatureDescriptor[] = SKYCLAN_WATER_FEATURESAuthored.map((feature) =>
  feature.kind === 'stream' ? { ...feature, points: feature.points.map(mirrorPoint) } : { ...feature, center: mirrorPoint(feature.center) },
)

export const SKYCLAN_RIVER_CROSSINGS: readonly SkyClanRiverCrossing[] = SKYCLAN_RIVER_CROSSINGSAuthored.map((crossing) => ({
  ...crossing,
  east: mirrorPoint(crossing.east),
  west: mirrorPoint(crossing.west),
}))

export const SKYCLAN_CAMP_CENTER: Vector3Like = mirrorPoint(SKYCLAN_CAMP_CENTERAuthored)
export const SKYCLAN_CAMP_ENTRANCE: Vector3Like = mirrorPoint(SKYCLAN_CAMP_ENTRANCEAuthored)
export const SKYCLAN_ROCKPILE_POINT: Vector3Like = mirrorPoint(SKYCLAN_ROCKPILE_POINTAuthored)
export const SKYCLAN_VISITOR_APPROACH_POINT: Vector3Like = mirrorPoint(SKYCLAN_VISITOR_APPROACH_POINTAuthored)
export const SKYCLAN_PREDATOR_ENTRY_POINTS: readonly Vector3Like[] = SKYCLAN_PREDATOR_ENTRY_POINTSAuthored.map(mirrorPoint)
export const SKYCLAN_CLIFF_TRAIL_POINTS: ReadonlyArray<{ id: string; foot: GroundPoint; top: GroundPoint }> = SKYCLAN_CLIFF_TRAILS.map((trail) => ({
  id: trail.id,
  foot: mirrorPoint(trail.foot),
  top: mirrorPoint(trail.top),
}))

// Follows the foot of the cliffs all the way round, from the gorge mouth on the camp
// side, past the head of the gorge, and back down the far side, breaking at each trail.
const traceSkyClanCliffWalls = (): TerrainCliffWallDescriptor[] => {
  const slopeAt = (x: number, z: number): GroundPoint => {
    const probe = 0.1
    const slopeX = getCliffDistance(x + probe, z) - getCliffDistance(x - probe, z)
    const slopeZ = getCliffDistance(x, z + probe) - getCliffDistance(x, z - probe)
    const length = Math.max(Math.hypot(slopeX, slopeZ), 0.0001)
    return { x: slopeX / length, z: slopeZ / length }
  }

  // Start just inside the border, on the camp side of the river mouth.
  let point = { x: scale(-32), z: scale(-41) }
  while (getSkyClanBoundaryDistance(point.x, point.z) < scale(1.2) && point.z < 0) {
    point = { x: point.x + scale(0.25), z: point.z + scale(0.25) }
  }

  const runs: GroundPoint[][] = [[]]
  const stride = scale(1.1)
  for (let step = 0; step < 260; step += 1) {
    for (let correction = 0; correction < 6; correction += 1) {
      const slope = slopeAt(point.x, point.z)
      const error = 0.2 - getCliffDistance(point.x, point.z)
      point = { x: point.x + slope.x * error, z: point.z + slope.z * error }
    }
    if (step > 4 && getSkyClanBoundaryDistance(point.x, point.z) < scale(1.2)) {
      break
    }

    const run = runs[runs.length - 1]
    const inTrail = SKYCLAN_CLIFF_TRAILS.some((trail) => getTrailPosition(point.x, point.z, trail).across < SKYCLAN_TRAIL_HALF_WIDTH + scale(0.7))
    if (!inTrail) {
      run.push(point)
    } else if (run.length > 0) {
      runs.push([])
    }

    // Keep the high ground on the right while walking up the camp side.
    const slope = slopeAt(point.x, point.z)
    point = { x: point.x - slope.z * stride, z: point.z + slope.x * stride }
  }

  return runs
    .filter((run) => run.length > 1)
    .map((run, index) => ({
      id: `skyclan-cliff-${index + 1}`,
      points: run.map(mirrorPoint),
      height: SKYCLAN_PLATEAU_LIFT + 1.05,
      topDepth: SKYCLAN_CLIFF_WIDTH,
      raisedSide: 'right' as const,
      material: 'sandstone' as const,
      faceColor: 0xb06f4c,
      topColor: 0xa58c5c,
      topVegetation: 'scrub' as const,
    }))
}

export const SKYCLAN_CLIFF_WALLS: readonly TerrainCliffWallDescriptor[] = traceSkyClanCliffWalls()

export const SKYCLAN_LANDMARK_POINTS = {
  skyrock: mirrorPoint(SKYCLAN_LANDMARK_POINTSAuthored.skyrock),
  twolegplace: mirrorPoint(SKYCLAN_LANDMARK_POINTSAuthored.twolegplace),
  gorgeMouth: mirrorPoint(SKYCLAN_LANDMARK_POINTSAuthored.gorgeMouth),
  upstreamBend: mirrorPoint(SKYCLAN_LANDMARK_POINTSAuthored.upstreamBend),
} as const

export const getSkyClanSurfaceHeight = (x: number, z: number): number => getSkyClanSurfaceHeightAuthored(x, -z)

export const isPointInSkyClanWater = (x: number, z: number): boolean => isPointInSkyClanWaterAuthored(x, -z)

export const isPointInSkyClanFishWater = (x: number, z: number): boolean => isPointInSkyClanFishWaterAuthored(x, -z)

export const isPointInSkyClanBlockedRiver = (x: number, z: number): boolean => isPointInSkyClanBlockedRiverAuthored(x, -z)

export const projectPointToSkyClanWaterEdge = (x: number, z: number): Vector3Like => mirrorPoint(projectPointToSkyClanWaterEdgeAuthored(x, -z))

export const projectPointToSkyClanFishWaterBand = (x: number, z: number): Vector3Like =>
  mirrorPoint(projectPointToSkyClanFishWaterBandAuthored(x, -z))

export const clampSkyClanPointToPlayableArea = (x: number, z: number): { x: number; z: number } =>
  mirrorPoint(clampSkyClanPointToPlayableAreaAuthored(x, -z))

export const getSkyClanTraversalWaypoint = (from: Vector3Like, to: Vector3Like): Vector3Like | null => {
  const waypoint = getSkyClanTraversalWaypointAuthored(mirrorPoint(from), mirrorPoint(to))
  return waypoint ? mirrorPoint(waypoint) : null
}

export const skyClanEdgeRadius = (angle: number, radius: number): number => skyClanEdgeRadiusAuthored(-angle, radius)

export const SKYCLAN_TERRAIN_LANDFORM: TerrainStripLandformDescriptor = {
  id: 'skyclan-gorge-terrain',
  minX: SKYCLAN_MIN_X,
  maxX: SKYCLAN_MAX_X,
  renderSouthShoreline: false,
  surfaceColor: 0xb89a6a,
  // The renderer's "south" edge is the higher engine-z boundary and its "north"
  // edge the lower one, which after mirroring are the authored south and north edges.
  getSouthEdgeZ: (x) => -getSkyClanSouthEdgeZ(x),
  getNorthEdgeZ: (x) => -getSkyClanNorthEdgeZ(x),
}

/** Whether nothing but open ground, trail or water lies on the straight line between two points. */
export const isSkyClanLineOpen = (from: GroundPoint, to: GroundPoint): boolean => {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.35)
  for (let step = 0; step <= steps; step += 1) {
    const x = from.x + ((to.x - from.x) * step) / Math.max(steps, 1)
    const z = -(from.z + ((to.z - from.z) * step) / Math.max(steps, 1))
    if (!isInsideSkyClanTerritory(x, z) || isOnCliffFace(x, z)) {
      return false
    }
  }

  return true
}
