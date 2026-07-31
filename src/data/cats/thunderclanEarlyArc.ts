import { createDefaultFamilyState } from '../../sim/lifecycle'
import { LAND_SURFACE_Y, WORLD_LAYOUT_SCALE } from '../../world/layoutConstants'
import { THUNDERCLAN_CAMP_NORTH_SHIFT_UNITS, THUNDERCLAN_WORLD_SCALE } from '../../world/thunderClanTerrain'
import { createCanonStartingCats, type CanonStartingSeed } from './canonStartingCatsHelpers'
import { createCanonRelationshipMap, thunderClanCanonProfiles } from '../canon/thunderclanEarlyArcCanon'

const scaleLayoutDistance = (value: number): number => value * WORLD_LAYOUT_SCALE * THUNDERCLAN_WORLD_SCALE

const campPosition = (x: number, z: number) => ({
  x: scaleLayoutDistance(x),
  y: LAND_SURFACE_Y,
  z: scaleLayoutDistance(z + THUNDERCLAN_CAMP_NORTH_SHIFT_UNITS),
})

const startingSeeds: Record<string, CanonStartingSeed> = {
  bluestar: {
    sex: 'female',
    moonAge: 88,
    position: campPosition(0, -4.8),
    homeObjectId: 'leader-den',
    needOverrides: { stress: 22, boredom: 18 },
  },
  tigerclaw: {
    sex: 'male',
    moonAge: 54,
    position: campPosition(-2.8, -0.8),
    homeObjectId: 'warrior-den-west',
    needOverrides: { boredom: 26, stress: 22 },
  },
  spottedleaf: {
    sex: 'female',
    moonAge: 34,
    position: campPosition(6.2, -1.2),
    homeObjectId: 'medicine-den',
    needOverrides: { boredom: 18, stress: 10 },
  },
  fireheart: {
    sex: 'male',
    moonAge: 18,
    position: campPosition(1.8, 2.8),
    homeObjectId: 'warrior-den-east',
    needOverrides: { social: 34, boredom: 38 },
  },
  graystripe: {
    sex: 'male',
    moonAge: 18,
    position: campPosition(-1.6, 3.4),
    homeObjectId: 'warrior-den-east',
    needOverrides: { social: 40, boredom: 42 },
  },
  sandstorm: {
    sex: 'female',
    moonAge: 17,
    position: campPosition(4.2, 3.5),
    homeObjectId: 'warrior-den-east',
    needOverrides: { boredom: 36, stress: 18 },
  },
  dustpelt: {
    sex: 'male',
    moonAge: 17,
    position: campPosition(-4.4, 3.2),
    homeObjectId: 'warrior-den-west',
    needOverrides: { boredom: 32, stress: 20 },
  },
}

startingSeeds.fireheart.family = createDefaultFamilyState()
startingSeeds.graystripe.family = createDefaultFamilyState()
startingSeeds.sandstorm.family = createDefaultFamilyState()
startingSeeds.dustpelt.family = createDefaultFamilyState()

export function createThunderClanStartingCats() {
  return createCanonStartingCats({
    profiles: thunderClanCanonProfiles,
    relationshipFactory: createCanonRelationshipMap,
    seeds: startingSeeds,
  })
}