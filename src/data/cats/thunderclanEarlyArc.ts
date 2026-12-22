import type { CatState } from '../../types'
import { createDefaultFamilyState } from '../../sim/lifecycle'
import { LAND_SURFACE_Y, WORLD_LAYOUT_SCALE } from '../../world/layoutConstants'
import { THUNDERCLAN_AUTHORING_FLIP, THUNDERCLAN_CAMP_NORTH_SHIFT_UNITS, THUNDERCLAN_WORLD_SCALE } from '../../world/thunderClanTerrain'
import { createCanonStartingCats, type CanonStartingSeed } from './canonStartingCatsHelpers'
import { createCanonRelationshipMap, thunderClanCanonProfiles } from '../canon/thunderclanEarlyArcCanon'

const scaleLayoutDistance = (value: number): number => value * WORLD_LAYOUT_SCALE * THUNDERCLAN_WORLD_SCALE

const campPosition = (x: number, z: number) => ({
  x: scaleLayoutDistance(x) * THUNDERCLAN_AUTHORING_FLIP + 0,
  y: LAND_SURFACE_Y,
  z: scaleLayoutDistance(z + THUNDERCLAN_CAMP_NORTH_SHIFT_UNITS) * THUNDERCLAN_AUTHORING_FLIP + 0,
})

const startingSeeds: Record<string, CanonStartingSeed> = {
  bluestar: {
    sex: 'female',
    moonAge: 92,
    position: campPosition(5.6, -3.6),
    homeObjectId: 'leader-den',
    needOverrides: { stress: 22, boredom: 18 },
  },
  tigerclaw: {
    sex: 'male',
    moonAge: 70,
    position: campPosition(-4.2, -3.4),
    homeObjectId: 'warrior-den-west',
    needOverrides: { boredom: 26, stress: 22 },
  },
  fireheart: {
    sex: 'male',
    moonAge: 20,
    position: campPosition(1.6, 1.8),
    homeObjectId: 'warrior-den-east',
    needOverrides: { social: 34, boredom: 38 },
  },
  graystripe: {
    sex: 'male',
    moonAge: 20,
    position: campPosition(-0.6, 3.6),
    homeObjectId: 'warrior-den-east',
    needOverrides: { social: 40, boredom: 42 },
  },
  sandstorm: {
    sex: 'female',
    moonAge: 18,
    position: campPosition(3.0, 3.2),
    homeObjectId: 'warrior-den-east',
    needOverrides: { boredom: 36, stress: 18 },
  },
  dustpelt: {
    sex: 'male',
    moonAge: 18,
    position: campPosition(-3.6, 1.4),
    homeObjectId: 'warrior-den-west',
    needOverrides: { boredom: 32, stress: 20 },
  },
  yellowfang: {
    sex: 'female',
    moonAge: 104,
    position: campPosition(9.2, -3.6),
    homeObjectId: 'medicine-den',
    needOverrides: { boredom: 14, stress: 18 },
    recentThought: 'Mutters over a bundle of dried leaves.',
  },
  cinderpaw: {
    sex: 'female',
    moonAge: 10,
    position: campPosition(8.6, -0.8),
    homeObjectId: 'medicine-den',
    family: createDefaultFamilyState({ littermateIds: ['brackenpaw'] }),
    needOverrides: { boredom: 26, social: 30 },
    recentThought: 'Recites the uses of marigold under her breath.',
  },
  whitestorm: {
    sex: 'male',
    moonAge: 66,
    position: campPosition(-3.8, -4.8),
    homeObjectId: 'warrior-den-west',
    family: createDefaultFamilyState({ mateIds: ['brindleface'], offspringIds: ['fernkit'] }),
    needOverrides: { boredom: 22, stress: 12 },
    recentThought: 'Watches who comes and goes through the gorse tunnel.',
  },
  longtail: {
    sex: 'male',
    moonAge: 30,
    position: campPosition(-4.6, 5.6),
    homeObjectId: 'warrior-den-west',
    needOverrides: { boredom: 32, stress: 20 },
    recentThought: 'Wonders which patrol Tigerclaw will send him on.',
  },
  brackenpaw: {
    sex: 'male',
    moonAge: 10,
    position: campPosition(-7.6, -1.2),
    homeObjectId: 'apprentice-den',
    family: createDefaultFamilyState({ littermateIds: ['cinderpaw'] }),
    needOverrides: { boredom: 38, social: 26 },
    recentThought: 'Looks around the clearing for Graystripe.',
  },
  swiftpaw: {
    sex: 'male',
    moonAge: 9,
    position: campPosition(-6.6, -4.4),
    homeObjectId: 'apprentice-den',
    needOverrides: { boredom: 48, social: 30 },
    recentThought: 'Wants to be on the next patrol out of camp.',
  },
  brindleface: {
    sex: 'female',
    moonAge: 52,
    position: campPosition(1.6, 6.8),
    homeObjectId: 'nursery-nest',
    family: createDefaultFamilyState({ mateIds: ['whitestorm'], offspringIds: ['sandstorm', 'fernkit'] }),
    needOverrides: { boredom: 20, stress: 14, hunger: 34 },
    recentThought: 'Keeps one ear on the kits while she washes.',
  },
  cloudkit: {
    sex: 'male',
    moonAge: 4,
    position: campPosition(0.4, 5.6),
    homeObjectId: 'nursery-nest',
    needOverrides: { boredom: 50, social: 36, fatigue: 18 },
    recentThought: 'Creeps up on a beetle with enormous care.',
  },
  fernkit: {
    sex: 'female',
    moonAge: 2,
    position: campPosition(2.4, 8.2),
    homeObjectId: 'nursery-nest',
    family: createDefaultFamilyState({ motherId: 'brindleface', fatherId: 'whitestorm' }),
    needOverrides: { boredom: 34, social: 38, fatigue: 22 },
    recentThought: 'Watches Cloudkit from behind a paw.',
  },
  halftail: {
    sex: 'male',
    moonAge: 118,
    position: campPosition(7.4, 5.8),
    homeObjectId: 'elders-den',
    family: createDefaultFamilyState({ mateIds: ['one-eye'] }),
    needOverrides: { boredom: 28, fatigue: 34 },
    recentThought: 'Looks for somebody to tell a story to.',
  },
  'one-eye': {
    sex: 'female',
    moonAge: 132,
    position: campPosition(8.2, 10.4),
    homeObjectId: 'elders-den',
    family: createDefaultFamilyState({ mateIds: ['halftail'] }),
    needOverrides: { boredom: 18, fatigue: 38 },
    recentThought: 'Turns her good eye toward the sun.',
  },
}

startingSeeds.sandstorm.family = createDefaultFamilyState({ motherId: 'brindleface' })

const mentorByApprenticeId: Record<string, string> = {
  cinderpaw: 'yellowfang',
  brackenpaw: 'graystripe',
  swiftpaw: 'longtail',
}

const apprenticeReadinessById: Record<string, number> = {
  cinderpaw: 30,
  brackenpaw: 72,
  swiftpaw: 44,
}

export function createThunderClanStartingCats(): CatState[] {
  const cats = createCanonStartingCats({
    profiles: thunderClanCanonProfiles,
    relationshipFactory: createCanonRelationshipMap,
    seeds: startingSeeds,
  })

  for (const cat of cats) {
    const mentorId = mentorByApprenticeId[cat.id]
    if (mentorId) {
      cat.lifecycle.mentorId = mentorId
      cat.lifecycle.apprenticeReadiness = apprenticeReadinessById[cat.id] ?? 0
    }
  }

  return cats
}
