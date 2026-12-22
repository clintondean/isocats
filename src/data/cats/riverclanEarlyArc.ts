import { createCanonRelationshipMap, riverClanCanonProfiles } from '../canon/riverclanEarlyArcCanon'
import type { CatState, Vector3Like } from '../../types'
import { createDefaultFamilyState } from '../../sim/lifecycle'
import { LAND_SURFACE_Y, WORLD_LAYOUT_SCALE } from '../../world/layoutConstants'
import { createCanonStartingCats, type CanonStartingSeed } from './canonStartingCatsHelpers'

const campPosition = (x: number, z: number): Vector3Like => ({
  x: x * WORLD_LAYOUT_SCALE,
  y: LAND_SURFACE_Y,
  z: z * WORLD_LAYOUT_SCALE,
})

// Roster for the chosen window (see CANON_SCOPE): Crookedstar leads, Leopardfur is deputy, Mudfur is
// medicine cat, Mistyfoot is nursing four kits and Graypool is the elder. Home ids refer to the reed dens authored in src/world/campLayout.ts.
const startingSeeds: Record<string, CanonStartingSeed> = {
  crookedstar: {
    sex: 'male',
    moonAge: 118,
    position: campPosition(0, -3.4),
    homeObjectId: 'leader-den',
    family: createDefaultFamilyState({ offspringIds: ['silverstream'] }),
    needOverrides: { stress: 20, boredom: 22 },
    recentThought: 'Crookedstar watches the river slide past the reeds and counts his Clan home.',
  },
  leopardfur: {
    sex: 'female',
    moonAge: 50,
    position: campPosition(-2.6, -1.4),
    homeObjectId: 'warrior-nest-west',
    family: createDefaultFamilyState({ fatherId: 'mudfur' }),
    needOverrides: { boredom: 28, stress: 22 },
    recentThought: 'Leopardfur is already sorting the day’s patrols in her head.',
  },
  mudfur: {
    sex: 'male',
    moonAge: 110,
    position: campPosition(7.2, 1.6),
    homeObjectId: 'medicine-den',
    family: createDefaultFamilyState({ offspringIds: ['leopardfur'] }),
    needOverrides: { boredom: 18, fatigue: 22, stress: 12 },
    recentThought: 'Mudfur checks which herbs the damp has spoiled.',
  },
  blackclaw: {
    sex: 'male',
    moonAge: 50,
    position: campPosition(4.4, 3.2),
    homeObjectId: 'warrior-nest-west',
    family: createDefaultFamilyState({ mateIds: ['mistyfoot'], offspringIds: ['reedkit', 'primrosekit', 'pikekit', 'perchkit'] }),
    needOverrides: { boredom: 40, stress: 26, thirst: 22 },
    recentThought: 'Blackclaw flexes his claws and looks for his apprentice.',
  },
  stonefur: {
    sex: 'male',
    moonAge: 38,
    position: campPosition(-2.4, 2.4),
    homeObjectId: 'warrior-nest-east',
    family: createDefaultFamilyState({ littermateIds: ['mistyfoot'] }),
    recentThought: 'Stonefur shakes river water from his thick pelt.',
  },
  loudbelly: {
    sex: 'male',
    moonAge: 50,
    position: campPosition(4.6, -1.8),
    homeObjectId: 'warrior-nest-west',
    needOverrides: { hunger: 36, boredom: 26 },
    recentThought: 'Loudbelly eyes the fresh-kill pile and wonders who caught the biggest fish.',
  },
  mistyfoot: {
    sex: 'female',
    moonAge: 38,
    position: campPosition(3.8, 7.2),
    homeObjectId: 'nursery-nest',
    family: createDefaultFamilyState({
      littermateIds: ['stonefur'],
      mateIds: ['blackclaw'],
      offspringIds: ['reedkit', 'primrosekit', 'pikekit', 'perchkit'],
    }),
    recentThought: 'Mistyfoot counts her kits, loses one behind the sedge, and counts again.',
  },
  silverstream: {
    sex: 'female',
    moonAge: 18,
    position: campPosition(-3.2, -0.6),
    homeObjectId: 'warrior-nest-east',
    family: createDefaultFamilyState({ fatherId: 'crookedstar' }),
    needOverrides: { social: 34, boredom: 40, fatigue: 20 },
    recentThought: 'Silverstream looks upstream and wonders who will notice if she slips away.',
  },
  shadepaw: {
    sex: 'female',
    moonAge: 8,
    position: campPosition(-3.8, 5.2),
    homeObjectId: 'apprentice-nest',
    family: createDefaultFamilyState({ littermateIds: ['heavypaw'] }),
    needOverrides: { boredom: 38, social: 30 },
    recentThought: 'Shadepaw runs through the fishing scoop in her head.',
  },
  heavypaw: {
    sex: 'male',
    moonAge: 8,
    position: campPosition(2.4, 5.4),
    homeObjectId: 'apprentice-nest',
    family: createDefaultFamilyState({ littermateIds: ['shadepaw'] }),
    needOverrides: { hunger: 34, boredom: 40 },
    recentThought: 'Heavypaw hopes training ends near the fresh-kill pile today.',
  },
  graypool: {
    sex: 'female',
    moonAge: 128,
    position: campPosition(8.6, 9.8),
    homeObjectId: 'elders-nest',
    needOverrides: { fatigue: 34, boredom: 16 },
    recentThought: 'Graypool blinks at the sun on the water and tries to remember what she came out for.',
  },
  reedkit: {
    sex: 'male',
    moonAge: 2.5,
    position: campPosition(2.6, 6.4),
    homeObjectId: 'nursery-nest',
    family: createDefaultFamilyState({ motherId: 'mistyfoot', fatherId: 'blackclaw', littermateIds: ['primrosekit', 'pikekit', 'perchkit'] }),
    needOverrides: { boredom: 44, social: 20 },
    recentThought: 'Reedkit is sure the river would hold him up if he ran fast enough.',
  },
  primrosekit: {
    sex: 'female',
    moonAge: 2.5,
    position: campPosition(3.4, 8.6),
    homeObjectId: 'nursery-nest',
    family: createDefaultFamilyState({ motherId: 'mistyfoot', fatherId: 'blackclaw', littermateIds: ['reedkit', 'pikekit', 'perchkit'] }),
    needOverrides: { boredom: 44, social: 20 },
    recentThought: 'Primrosekit is trying to groom like her mother does.',
  },
  pikekit: {
    sex: 'male',
    moonAge: 2.5,
    position: campPosition(-2.2, 7.4),
    homeObjectId: 'nursery-nest',
    family: createDefaultFamilyState({ motherId: 'mistyfoot', fatherId: 'blackclaw', littermateIds: ['reedkit', 'primrosekit', 'perchkit'] }),
    needOverrides: { boredom: 44, social: 20 },
    recentThought: 'Pikekit pounces on a drifting feather and declares it dead.',
  },
  perchkit: {
    sex: 'male',
    moonAge: 2.5,
    position: campPosition(-2.8, 8.6),
    homeObjectId: 'nursery-nest',
    family: createDefaultFamilyState({ motherId: 'mistyfoot', fatherId: 'blackclaw', littermateIds: ['reedkit', 'primrosekit', 'pikekit'] }),
    needOverrides: { boredom: 44, social: 20 },
    recentThought: 'Perchkit has lost Reedkit again and is not worried at all.',
  },
}

// Apprentice id -> mentor id, matching the allegiances for this window.
const mentorByApprenticeId: Record<string, string> = {
  shadepaw: 'stonefur',
  heavypaw: 'blackclaw',
}

export function createInitialCats(): CatState[] {
  const cats = createCanonStartingCats({
    profiles: riverClanCanonProfiles,
    relationshipFactory: createCanonRelationshipMap,
    seeds: startingSeeds,
  })

  for (const cat of cats) {
    const mentorId = mentorByApprenticeId[cat.id]
    if (!mentorId) {
      continue
    }

    cat.lifecycle.mentorId = mentorId
    // Recently apprenticed: a little training behind them, most of it still ahead.
    cat.lifecycle.apprenticeReadiness = 20
    // Apprentices are still learning to fish, so they start well behind the warriors.
    cat.skills.hunting = Math.max(30, Math.round(cat.skills.hunting * 0.85))
  }

  return cats
}
