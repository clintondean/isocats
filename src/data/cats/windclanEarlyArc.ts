import type { CatState } from '../../types'
import { createDefaultFamilyState } from '../../sim/lifecycle'
import { LAND_SURFACE_Y, WORLD_LAYOUT_SCALE } from '../../world/layoutConstants'
import { WINDCLAN_WORLD_SCALE } from '../../world/windClanTerrain'
import { createCanonStartingCats, type CanonStartingSeed } from './canonStartingCatsHelpers'
import { createCanonRelationshipMap, windClanCanonProfiles } from '../canon/windclanEarlyArcCanon'

const scaleLayoutDistance = (value: number): number => value * WORLD_LAYOUT_SCALE * WINDCLAN_WORLD_SCALE

// Camp positions use the same layout units as windClanWorld.ts, where the sandy
// hollow is centred on (6, -2) with the Tallrock at (8, 2).
const campPosition = (x: number, z: number) => ({
  x: scaleLayoutDistance(x),
  y: LAND_SURFACE_Y,
  z: scaleLayoutDistance(z),
})

const startingSeeds: Record<string, CanonStartingSeed> = {
  tallstar: {
    sex: 'male',
    moonAge: 96,
    position: campPosition(9.5, -0.5),
    homeObjectId: 'leader-den',
    needOverrides: { stress: 18, boredom: 16 },
    recentThought: 'Tallstar studies the horizon from beside the Tallrock.',
  },
  deadfoot: {
    sex: 'male',
    moonAge: 76,
    position: campPosition(4.5, 1.5),
    homeObjectId: 'warrior-nest-west',
    family: createDefaultFamilyState({ mateIds: ['ashfoot'] }),
    needOverrides: { stress: 16, boredom: 22 },
    recentThought: 'Deadfoot is working out who goes on the dawn patrol.',
  },
  barkface: {
    sex: 'male',
    moonAge: 96,
    position: campPosition(12.5, -7),
    homeObjectId: 'medicine-den',
    needOverrides: { boredom: 14, stress: 10 },
    recentThought: 'Barkface is counting what is left in the herb store.',
  },
  mudclaw: {
    sex: 'male',
    moonAge: 72,
    position: campPosition(-1, -7.5),
    homeObjectId: 'warrior-nest-south',
    family: createDefaultFamilyState({ littermateIds: ['tornear'] }),
    needOverrides: { boredom: 34, stress: 26 },
    recentThought: 'Mudclaw watches the heather tunnel as though expecting an invasion.',
  },
  tornear: {
    sex: 'male',
    moonAge: 72,
    position: campPosition(10.5, -6),
    homeObjectId: 'warrior-nest-east',
    family: createDefaultFamilyState({ littermateIds: ['mudclaw'] }),
    needOverrides: { boredom: 24, stress: 18 },
  },
  onewhisker: {
    sex: 'male',
    moonAge: 40,
    position: campPosition(1.5, -6.5),
    homeObjectId: 'warrior-nest-south',
    family: createDefaultFamilyState({ mateIds: ['whitetail'], offspringIds: ['emberkit', 'willowkit'], littermateIds: ['ashfoot', 'morningflower'] }),
    needOverrides: { social: 28, boredom: 38 },
    recentThought: 'Onewhisker is planning where to take Gorsepaw hunting.',
  },
  webfoot: {
    sex: 'male',
    moonAge: 18,
    position: campPosition(1, 3),
    homeObjectId: 'warrior-nest-west',
    needOverrides: { boredom: 26, stress: 14 },
  },
  runningbrook: {
    sex: 'female',
    moonAge: 18,
    position: campPosition(10.6, -3.6),
    homeObjectId: 'warrior-nest-east',
    needOverrides: { boredom: 36, social: 20 },
  },
  ashfoot: {
    sex: 'female',
    moonAge: 40,
    position: campPosition(5, 5),
    homeObjectId: 'nursery-nest',
    family: createDefaultFamilyState({ mateIds: ['deadfoot'], littermateIds: ['onewhisker', 'morningflower'] }),
    needOverrides: { social: 18, boredom: 20, fatigue: 30 },
    recentThought: 'Ashfoot keeps half an eye on the kits and half on the tunnel.',
  },
  morningflower: {
    sex: 'female',
    moonAge: 40,
    position: campPosition(0.5, 6),
    homeObjectId: 'nursery-nest',
    family: createDefaultFamilyState({ offspringIds: ['gorsepaw'], littermateIds: ['onewhisker', 'ashfoot'] }),
    needOverrides: { social: 30, boredom: 24 },
  },
  whitetail: {
    sex: 'female',
    moonAge: 18,
    position: campPosition(7, 6),
    homeObjectId: 'nursery-nest',
    family: createDefaultFamilyState({ mateIds: ['onewhisker'], offspringIds: ['emberkit', 'willowkit'] }),
    needOverrides: { social: 26, boredom: 30, fatigue: 30 },
    recentThought: 'Whitetail has counted her kits, and one of them has moved already.',
  },
  crowfur: {
    sex: 'male',
    moonAge: 124,
    position: campPosition(14, 2),
    homeObjectId: 'elders-den',
    needOverrides: { fatigue: 34, boredom: 20, social: 30 },
    recentThought: 'Crowfur has found the one patch of camp the wind does not reach.',
  },
  gorsepaw: {
    sex: 'male',
    moonAge: 9,
    position: campPosition(-1.5, -2.5),
    homeObjectId: 'apprentice-den',
    family: createDefaultFamilyState({ motherId: 'morningflower' }),
    needOverrides: { boredom: 46, social: 34, fatigue: 18 },
    recentThought: 'Gorsepaw is hoping today is a hunting day and not a bedding day.',
  },
  emberkit: {
    sex: 'male',
    moonAge: 2,
    position: campPosition(6, 4),
    homeObjectId: 'nursery-nest',
    family: createDefaultFamilyState({ motherId: 'whitetail', fatherId: 'onewhisker', littermateIds: ['willowkit'] }),
    needOverrides: { hunger: 16, thirst: 10, boredom: 40, fatigue: 22 },
    recentThought: 'Emberkit is stalking a beetle that has not noticed.',
  },
  willowkit: {
    sex: 'female',
    moonAge: 2,
    position: campPosition(8.4, 5),
    homeObjectId: 'nursery-nest',
    family: createDefaultFamilyState({ motherId: 'whitetail', fatherId: 'onewhisker', littermateIds: ['emberkit'] }),
    needOverrides: { hunger: 16, thirst: 10, boredom: 40, fatigue: 22 },
    recentThought: 'Willowkit is watching the tunnel for the hunting patrol.',
  },
}

const mentorByApprenticeId: Record<string, string> = {
  gorsepaw: 'onewhisker',
}

export function createWindClanStartingCats(): CatState[] {
  const cats = createCanonStartingCats({
    profiles: windClanCanonProfiles,
    relationshipFactory: createCanonRelationshipMap,
    seeds: startingSeeds,
  })

  for (const cat of cats) {
    const mentorId = mentorByApprenticeId[cat.id]
    if (mentorId) {
      // Gorsepaw is roughly a third of the way through his training.
      cat.lifecycle.mentorId = mentorId
      cat.lifecycle.apprenticeReadiness = 30
    }

    if (cat.id === 'whitetail') {
      // Still nursing: no new litter until these kits are nearly ready to leave the nursery.
      cat.lifecycle.postpartumUntilMoon = cat.lifecycle.moonAge + 3
    }

    if (cat.role === 'kit') {
      cat.skills.hunting = 0
    } else if (cat.role === 'apprentice') {
      cat.skills.hunting = Math.min(cat.skills.hunting, 30)
    }
  }

  return cats
}
