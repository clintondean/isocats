import type { EnvironmentKind, WorldObject, WorldObjectPhysicalBehavior, WorldObjectPhysics } from '../types'
import type { ClanWorldTerrainProvider } from './clanWorld'

export interface ResolvedWorldObjectPhysics {
  readonly behavior: WorldObjectPhysicalBehavior
  readonly placementYOffset: number
  readonly visualRadius: number
  readonly solidRadius: number
  readonly interactionRadius: number
  readonly walkableSurfaceOffset: number
  readonly walkableRadius: number
}

export interface WalkableSurface {
  readonly objectId: string
  readonly surfaceY: number
  readonly radius: number
}

const DEFAULT_OBJECT_PHYSICS: Record<EnvironmentKind, WorldObjectPhysics> = {
  tree: { behavior: 'blocking', visualRadiusScale: 0.9, solidRadiusScale: 0.54, interactionRadiusScale: 0.76, interactionPadding: 0.44 },
  nest: { behavior: 'blocking', visualRadiusScale: 0.9, solidRadiusScale: 0.6, interactionRadiusScale: 0.78, interactionPadding: 0.45 },
  water: { behavior: 'water', placementYOffset: -0.06, visualRadiusScale: 0.58, solidRadiusScale: 0, interactionRadiusScale: 0.82, interactionPadding: 0.34 },
  dirtplace: { behavior: 'decoration', visualRadiusScale: 0.82, solidRadiusScale: 0.18, interactionRadiusScale: 0.72, interactionPadding: 0.32 },
  'fresh-kill-pile': { behavior: 'blocking', visualRadiusScale: 0.8, solidRadiusScale: 0.44, interactionRadiusScale: 0.74, interactionPadding: 0.42 },
  'medicine-den': { behavior: 'blocking', visualRadiusScale: 0.95, solidRadiusScale: 0.62, interactionRadiusScale: 0.8, interactionPadding: 0.5 },
  log: { behavior: 'walkable', visualRadiusScale: 0.84, solidRadiusScale: 0.3, interactionRadiusScale: 0.72, interactionPadding: 0.34, walkableSurfaceOffset: 0.92, walkableRadiusScale: 0.72 },
  'reed-marker': { behavior: 'blocking', visualRadiusScale: 0.72, solidRadiusScale: 0.44, interactionRadiusScale: 0.7, interactionPadding: 0.36 },
  'lookout-rock': { behavior: 'walkable', visualRadiusScale: 0.88, solidRadiusScale: 0.42, interactionRadiusScale: 0.78, interactionPadding: 0.46, walkableSurfaceOffset: 1.38, walkableRadiusScale: 0.7 },
  'moss-pile': { behavior: 'blocking', visualRadiusScale: 0.72, solidRadiusScale: 0.42, interactionRadiusScale: 0.7, interactionPadding: 0.32 },
  'herb-cache': { behavior: 'blocking', visualRadiusScale: 0.68, solidRadiusScale: 0.42, interactionRadiusScale: 0.7, interactionPadding: 0.34 },
  'herb-patch': { behavior: 'decoration', visualRadiusScale: 0.72, solidRadiusScale: 0.12, interactionRadiusScale: 0.7, interactionPadding: 0.3 },
  'training-hollow': { behavior: 'decoration', visualRadiusScale: 0.9, solidRadiusScale: 0.12, interactionRadiusScale: 0.78, interactionPadding: 0.44 },
  'sunning-stone': { behavior: 'walkable', visualRadiusScale: 0.86, solidRadiusScale: 0.34, interactionRadiusScale: 0.76, interactionPadding: 0.38, walkableSurfaceOffset: 0.4, walkableRadiusScale: 0.82 },
  'stepping-stone': { behavior: 'walkable', visualRadiusScale: 0.84, solidRadiusScale: 0.24, interactionRadiusScale: 0.76, interactionPadding: 0.3, walkableSurfaceOffset: 0.22, walkableRadiusScale: 0.82 },
}

const mergePhysics = (base: WorldObjectPhysics, override?: WorldObjectPhysics): WorldObjectPhysics => ({ ...base, ...override })

interface CachedObjectPhysics {
  kind: EnvironmentKind
  radius: number
  physics: WorldObjectPhysics | undefined
  resolved: ResolvedWorldObjectPhysics
}

interface CachedWalkableSurface {
  x: number
  z: number
  terrain: ClanWorldTerrainProvider
  resolved: ResolvedWorldObjectPhysics
  surface: WalkableSurface | null
}

// Movement asks for these for every object on every step of every cat, and an object's kind,
// size and place almost never change. Each entry remembers what it was worked out from, so a
// changed object is simply worked out again.
const physicsCache = new WeakMap<WorldObject, CachedObjectPhysics>()
const walkableSurfaceCache = new WeakMap<WorldObject, CachedWalkableSurface>()

export const resolveWorldObjectPhysics = (object: WorldObject): ResolvedWorldObjectPhysics => {
  const cached = physicsCache.get(object)
  if (cached && cached.kind === object.kind && cached.radius === object.radius && cached.physics === object.physics) {
    return cached.resolved
  }

  const resolved = computeWorldObjectPhysics(object)
  physicsCache.set(object, { kind: object.kind, radius: object.radius, physics: object.physics, resolved })
  return resolved
}

const computeWorldObjectPhysics = (object: WorldObject): ResolvedWorldObjectPhysics => {
  const physics = mergePhysics(DEFAULT_OBJECT_PHYSICS[object.kind], object.physics)
  const interactionPadding = physics.interactionPadding ?? 0.36

  return Object.freeze({
    behavior: physics.behavior ?? 'blocking',
    placementYOffset: physics.placementYOffset ?? 0,
    visualRadius: Math.max(0, object.radius * (physics.visualRadiusScale ?? 0.8)),
    solidRadius: Math.max(0, object.radius * (physics.solidRadiusScale ?? 0.5)),
    interactionRadius: Math.max(0.55, object.radius * (physics.interactionRadiusScale ?? 0.72) + interactionPadding),
    walkableSurfaceOffset: physics.walkableSurfaceOffset ?? 0,
    walkableRadius: Math.max(0, object.radius * (physics.walkableRadiusScale ?? physics.solidRadiusScale ?? 0.5)),
  })
}

export const getObjectPlacementY = (object: WorldObject, terrain: ClanWorldTerrainProvider): number => {
  const physics = resolveWorldObjectPhysics(object)
  const terrainY = terrain.getSurfaceHeight(object.position.x, object.position.z)
  return terrainY + physics.placementYOffset
}

export const getObjectInteractionRadius = (object: WorldObject): number => resolveWorldObjectPhysics(object).interactionRadius

export const getObjectWalkableSurface = (object: WorldObject, terrain: ClanWorldTerrainProvider): WalkableSurface | null => {
  const physics = resolveWorldObjectPhysics(object)
  if (physics.behavior !== 'walkable' || physics.walkableRadius <= 0) {
    return null
  }

  const cached = walkableSurfaceCache.get(object)
  if (cached && cached.resolved === physics && cached.terrain === terrain && cached.x === object.position.x && cached.z === object.position.z) {
    return cached.surface
  }

  const surface: WalkableSurface = Object.freeze({
    objectId: object.id,
    surfaceY: getObjectPlacementY(object, terrain) + physics.walkableSurfaceOffset,
    radius: Math.max(0.8, physics.walkableRadius),
  })
  walkableSurfaceCache.set(object, { x: object.position.x, z: object.position.z, terrain, resolved: physics, surface })
  return surface
}

export const getStandableSurfaceHeight = (
  x: number,
  z: number,
  terrain: ClanWorldTerrainProvider,
  objects: readonly WorldObject[],
): number => {
  let surfaceY = terrain.getSurfaceHeight(x, z)

  for (const object of objects) {
    const surface = getObjectWalkableSurface(object, terrain)
    if (!surface) {
      continue
    }

    if (Math.hypot(x - object.position.x, z - object.position.z) <= surface.radius) {
      surfaceY = Math.max(surfaceY, surface.surfaceY)
    }
  }

  return surfaceY
}

export const resolvePointOutsideSolidObjects = (
  x: number,
  z: number,
  objects: readonly WorldObject[],
  actorRadius = 0.34,
): { x: number; z: number } => {
  let resolvedX = x
  let resolvedZ = z

  // Runs for every object on every step of every cat, and almost never finds an overlap, so the
  // common case is kept to a few multiplications.
  for (let index = 0; index < objects.length; index += 1) {
    const object = objects[index]
    const physics = resolveWorldObjectPhysics(object)
    if (physics.behavior !== 'blocking' || physics.solidRadius <= 0) {
      continue
    }

    const minDistance = physics.solidRadius + actorRadius
    const dx = resolvedX - object.position.x
    const dz = resolvedZ - object.position.z
    if (dx * dx + dz * dz >= minDistance * minDistance) {
      continue
    }
    const distance = Math.hypot(dx, dz)
    if (distance >= minDistance) {
      continue
    }

    const normalX = distance > 0.0001 ? dx / distance : 1
    const normalZ = distance > 0.0001 ? dz / distance : 0
    resolvedX = object.position.x + normalX * minDistance
    resolvedZ = object.position.z + normalZ * minDistance
  }

  return { x: resolvedX, z: resolvedZ }
}

export const resolveMovablePoint = (
  x: number,
  z: number,
  terrain: ClanWorldTerrainProvider,
  objects: readonly WorldObject[],
  actorRadius = 0.34,
): { x: number; z: number } => {
  const unclipped = resolvePointOutsideSolidObjects(x, z, objects, actorRadius)
  const clamped = terrain.clampPointToPlayableArea?.(unclipped.x, unclipped.z) ?? unclipped
  return resolvePointOutsideSolidObjects(clamped.x, clamped.z, objects, actorRadius)
}