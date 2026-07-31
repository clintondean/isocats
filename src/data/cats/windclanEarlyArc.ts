import { LAND_SURFACE_Y, WORLD_LAYOUT_SCALE } from '../../world/layoutConstants'
import { createCanonStartingCats, type CanonStartingSeed } from './canonStartingCatsHelpers'
import { createCanonRelationshipMap, windClanCanonProfiles } from '../canon/windclanEarlyArcCanon'

const scaleLayoutDistance = (value: number): number => value * WORLD_LAYOUT_SCALE

const startingSeeds: Record<string, CanonStartingSeed> = {
  tallstar: { sex: 'male', moonAge: 84, position: { x: 0, y: LAND_SURFACE_Y, z: scaleLayoutDistance(-4.6) }, homeObjectId: 'leader-rock', needOverrides: { stress: 18, boredom: 16 } },
  deadfoot: { sex: 'male', moonAge: 46, position: { x: scaleLayoutDistance(-2.6), y: LAND_SURFACE_Y, z: scaleLayoutDistance(-1.2) }, homeObjectId: 'warrior-nest-west', needOverrides: { stress: 16, boredom: 22 } },
  barkface: { sex: 'male', moonAge: 68, position: { x: scaleLayoutDistance(5.8), y: LAND_SURFACE_Y, z: scaleLayoutDistance(-0.8) }, homeObjectId: 'medicine-den', needOverrides: { boredom: 14, stress: 10 } },
  morningflower: { sex: 'female', moonAge: 38, position: { x: scaleLayoutDistance(2.4), y: LAND_SURFACE_Y, z: scaleLayoutDistance(2.8) }, homeObjectId: 'warrior-nest-east', needOverrides: { social: 30, boredom: 24 } },
  onewhisker: { sex: 'male', moonAge: 22, position: { x: scaleLayoutDistance(-1.6), y: LAND_SURFACE_Y, z: scaleLayoutDistance(3.5) }, homeObjectId: 'warrior-nest-east', needOverrides: { social: 28, boredom: 38 } },
  webfoot: { sex: 'male', moonAge: 28, position: { x: scaleLayoutDistance(4.2), y: LAND_SURFACE_Y, z: scaleLayoutDistance(3.2) }, homeObjectId: 'warrior-nest-south', needOverrides: { boredom: 22, stress: 14 } },
  tornear: { sex: 'male', moonAge: 36, position: { x: scaleLayoutDistance(-4.1), y: LAND_SURFACE_Y, z: scaleLayoutDistance(3.1) }, homeObjectId: 'warrior-nest-west', needOverrides: { boredom: 24, stress: 18 } },
}

export function createWindClanStartingCats() {
  return createCanonStartingCats({
    profiles: windClanCanonProfiles,
    relationshipFactory: createCanonRelationshipMap,
    seeds: startingSeeds,
  })
}