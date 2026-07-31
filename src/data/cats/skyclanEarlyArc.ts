import { LAND_SURFACE_Y, WORLD_LAYOUT_SCALE } from '../../world/layoutConstants'
import { createCanonStartingCats, type CanonStartingSeed } from './canonStartingCatsHelpers'
import { createCanonRelationshipMap, skyClanCanonProfiles } from '../canon/skyclanEarlyArcCanon'

const scaleLayoutDistance = (value: number): number => value * WORLD_LAYOUT_SCALE

const startingSeeds: Record<string, CanonStartingSeed> = {
  leafstar: { sex: 'female', moonAge: 52, position: { x: 0, y: LAND_SURFACE_Y, z: scaleLayoutDistance(-4.8) }, homeObjectId: 'leader-rock', needOverrides: { stress: 18, boredom: 18 } },
  sharpclaw: { sex: 'male', moonAge: 42, position: { x: scaleLayoutDistance(-2.8), y: LAND_SURFACE_Y, z: scaleLayoutDistance(-1.4) }, homeObjectId: 'warrior-nest-west', needOverrides: { boredom: 22, stress: 20 } },
  echosong: { sex: 'female', moonAge: 34, position: { x: scaleLayoutDistance(6), y: LAND_SURFACE_Y, z: scaleLayoutDistance(-0.8) }, homeObjectId: 'medicine-den', needOverrides: { boredom: 16, stress: 10 } },
  cherrytail: { sex: 'female', moonAge: 18, position: { x: scaleLayoutDistance(2.4), y: LAND_SURFACE_Y, z: scaleLayoutDistance(3.1) }, homeObjectId: 'warrior-nest-east', needOverrides: { social: 34, boredom: 40 } },
  sparrowpelt: { sex: 'male', moonAge: 26, position: { x: scaleLayoutDistance(-1.4), y: LAND_SURFACE_Y, z: scaleLayoutDistance(3.6) }, homeObjectId: 'warrior-nest-east', needOverrides: { boredom: 22, stress: 12 } },
  ebonyclaw: { sex: 'female', moonAge: 30, position: { x: scaleLayoutDistance(-4.2), y: LAND_SURFACE_Y, z: scaleLayoutDistance(3.2) }, homeObjectId: 'warrior-nest-west', needOverrides: { boredom: 24, stress: 16 } },
  petalfall: { sex: 'female', moonAge: 18, position: { x: scaleLayoutDistance(4.4), y: LAND_SURFACE_Y, z: scaleLayoutDistance(3.3) }, homeObjectId: 'warrior-nest-south', needOverrides: { social: 30, boredom: 36 } },
}

export function createSkyClanStartingCats() {
  return createCanonStartingCats({
    profiles: skyClanCanonProfiles,
    relationshipFactory: createCanonRelationshipMap,
    seeds: startingSeeds,
  })
}