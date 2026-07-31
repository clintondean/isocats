import { LAND_SURFACE_Y, WORLD_LAYOUT_SCALE } from '../../world/layoutConstants'
import { createCanonStartingCats, type CanonStartingSeed } from './canonStartingCatsHelpers'
import { createCanonRelationshipMap, shadowClanCanonProfiles } from '../canon/shadowclanEarlyArcCanon'

const scaleLayoutDistance = (value: number): number => value * WORLD_LAYOUT_SCALE

const startingSeeds: Record<string, CanonStartingSeed> = {
  nightstar: {
    sex: 'male',
    moonAge: 78,
    position: { x: 0, y: LAND_SURFACE_Y, z: scaleLayoutDistance(-4.6) },
    homeObjectId: 'leader-rock',
    needOverrides: { stress: 26, boredom: 16 },
  },
  blackfoot: {
    sex: 'male',
    moonAge: 44,
    position: { x: scaleLayoutDistance(-2.6), y: LAND_SURFACE_Y, z: scaleLayoutDistance(-1.2) },
    homeObjectId: 'warrior-nest-west',
    needOverrides: { boredom: 22, stress: 24 },
  },
  runningnose: {
    sex: 'male',
    moonAge: 28,
    position: { x: scaleLayoutDistance(5.8), y: LAND_SURFACE_Y, z: scaleLayoutDistance(-0.8) },
    homeObjectId: 'medicine-den',
    needOverrides: { boredom: 16, stress: 12 },
  },
  cinderfur: {
    sex: 'male',
    moonAge: 38,
    position: { x: scaleLayoutDistance(2.2), y: LAND_SURFACE_Y, z: scaleLayoutDistance(2.9) },
    homeObjectId: 'warrior-nest-east',
    needOverrides: { boredom: 28, stress: 20 },
  },
  stumpytail: {
    sex: 'male',
    moonAge: 40,
    position: { x: scaleLayoutDistance(-4.1), y: LAND_SURFACE_Y, z: scaleLayoutDistance(3.1) },
    homeObjectId: 'warrior-nest-west',
    needOverrides: { boredom: 30, stress: 24 },
  },
  tangleburr: {
    sex: 'female',
    moonAge: 46,
    position: { x: scaleLayoutDistance(4.4), y: LAND_SURFACE_Y, z: scaleLayoutDistance(3.3) },
    homeObjectId: 'warrior-nest-south',
    needOverrides: { boredom: 24, stress: 20 },
  },
  wetfoot: {
    sex: 'male',
    moonAge: 30,
    position: { x: scaleLayoutDistance(-0.8), y: LAND_SURFACE_Y, z: scaleLayoutDistance(4.1) },
    homeObjectId: 'warrior-nest-east',
    needOverrides: { boredom: 26, stress: 14 },
  },
}

export function createShadowClanStartingCats() {
  return createCanonStartingCats({
    profiles: shadowClanCanonProfiles,
    relationshipFactory: createCanonRelationshipMap,
    seeds: startingSeeds,
  })
}