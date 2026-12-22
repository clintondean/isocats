import type { CatState } from '../../types'
import { createDefaultFamilyState } from '../../sim/lifecycle'
import { LAND_SURFACE_Y, WORLD_LAYOUT_SCALE } from '../../world/layoutConstants'
import { SHADOWCLAN_WORLD_SCALE } from '../../world/shadowClanTerrain'
import { createCanonStartingCats, type CanonStartingSeed } from './canonStartingCatsHelpers'
import { createCanonRelationshipMap, shadowClanCanonProfiles } from '../canon/shadowclanEarlyArcCanon'

// Same layout units as src/world/shadowClanWorld.ts, so a seed at (-1, 4.5)
// really is beside the fresh-kill pile authored at (-1, 4.5).
const campPosition = (x: number, z: number) => ({
  x: x * WORLD_LAYOUT_SCALE * SHADOWCLAN_WORLD_SCALE,
  y: LAND_SURFACE_Y,
  z: z * WORLD_LAYOUT_SCALE * SHADOWCLAN_WORLD_SCALE,
})

// Roster for the chosen window (see CANON_SCOPE). Every cat is a book cat. Kin and
// mentor links are limited to those the reference sources give.
const startingSeeds: Record<string, CanonStartingSeed> = {
  nightstar: {
    sex: 'male',
    moonAge: 112,
    position: campPosition(0.5, 8.5),
    homeObjectId: 'leader-den',
    needOverrides: { stress: 26, boredom: 16, fatigue: 34 },
    recentThought: 'Watches the hollow from beside the Clanrock and counts who is in camp.',
  },
  cinderfur: {
    sex: 'male',
    moonAge: 96,
    position: campPosition(-3.5, 6.5),
    homeObjectId: 'warrior-nest-west',
    needOverrides: { boredom: 22, stress: 22 },
    recentThought: 'Works out which cats are fit for the dusk patrol.',
  },
  runningnose: {
    sex: 'male',
    moonAge: 34,
    position: campPosition(6.2, 3.4),
    homeObjectId: 'medicine-den',
    needOverrides: { boredom: 16, stress: 12 },
    recentThought: 'Sniffs through the herb store, checking for damp.',
  },
  stumpytail: {
    sex: 'male',
    moonAge: 40,
    position: campPosition(-8.5, 5.5),
    homeObjectId: 'warrior-nest-west',
    needOverrides: { boredom: 30, stress: 24 },
  },
  wetfoot: {
    sex: 'male',
    moonAge: 13,
    position: campPosition(-4.5, 2.5),
    homeObjectId: 'warrior-nest-south',
    family: createDefaultFamilyState({ littermateIds: ['littlecloud', 'brownpaw'] }),
    needOverrides: { boredom: 26, stress: 14 },
    recentThought: 'Thinks about where to take Oakpaw for tonight’s lesson.',
  },
  littlecloud: {
    sex: 'male',
    moonAge: 13,
    position: campPosition(5.4, 4.6),
    homeObjectId: 'warrior-nest-south',
    family: createDefaultFamilyState({ littermateIds: ['wetfoot', 'brownpaw'] }),
    needOverrides: { boredom: 24, stress: 10 },
    recentThought: 'Wonders what Runningnose is sorting in the medicine den.',
  },
  whitethroat: {
    sex: 'male',
    moonAge: 20,
    position: campPosition(-6.0, 9.6),
    homeObjectId: 'warrior-nest-east',
    needOverrides: { boredom: 26, stress: 18 },
    recentThought: 'Waits to see whether Littlecloud wants to hunt.',
  },
  tallpoppy: {
    sex: 'female',
    moonAge: 34,
    position: campPosition(-1.2, 13.4),
    homeObjectId: 'nursery-nest',
    needOverrides: { boredom: 22, stress: 12, hunger: 32 },
    recentThought: 'Turns over the nursery moss to find the dry side.',
  },
  darkflower: {
    sex: 'female',
    moonAge: 42,
    position: campPosition(-4.6, 12.4),
    homeObjectId: 'nursery-nest',
    needOverrides: { boredom: 24, stress: 18, hunger: 32 },
    recentThought: 'Watches the thorn tunnel from the nursery entrance.',
  },
  dawncloud: {
    sex: 'female',
    moonAge: 122,
    position: campPosition(5.2, 9.6),
    homeObjectId: 'elders-den',
    needOverrides: { boredom: 28, stress: 10 },
    recentThought: 'Looks for someone worth arguing with.',
  },
  ashfur: {
    sex: 'male',
    moonAge: 132,
    position: campPosition(4.0, 8.4),
    homeObjectId: 'elders-den',
    needOverrides: { boredom: 22, stress: 8, fatigue: 36 },
    recentThought: 'Tests the elders’ moss with one paw and sighs.',
  },
  brownpaw: {
    sex: 'male',
    moonAge: 11,
    position: campPosition(-9.5, 2.2),
    homeObjectId: 'apprentice-den',
    family: createDefaultFamilyState({ littermateIds: ['littlecloud', 'wetfoot'] }),
    needOverrides: { boredom: 40, social: 28 },
    recentThought: 'Goes over Stumpytail’s last lesson in his head.',
  },
  oakpaw: {
    sex: 'male',
    moonAge: 8,
    position: campPosition(-10.5, 3.6),
    homeObjectId: 'apprentice-den',
    needOverrides: { boredom: 42, social: 28 },
    recentThought: 'Hopes tonight’s training is somewhere muddy.',
  },
}

const mentorByApprenticeId: Record<string, string> = {
  brownpaw: 'stumpytail',
  oakpaw: 'wetfoot',
}

const apprenticeReadinessById: Record<string, number> = {
  brownpaw: 46,
  oakpaw: 18,
}

export function createShadowClanStartingCats(): CatState[] {
  const cats = createCanonStartingCats({
    profiles: shadowClanCanonProfiles,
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
