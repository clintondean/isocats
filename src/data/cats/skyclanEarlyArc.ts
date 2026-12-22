import type { CatState } from '../../types'
import { createDefaultFamilyState } from '../../sim/lifecycle'
import { LAND_SURFACE_Y, WORLD_LAYOUT_SCALE } from '../../world/layoutConstants'
import { SKYCLAN_WORLD_SCALE } from '../../world/skyClanTerrain'
import { createCanonStartingCats, type CanonStartingSeed } from './canonStartingCatsHelpers'
import { createCanonRelationshipMap, skyClanCanonProfiles } from '../canon/skyclanEarlyArcCanon'

// Positions use the same layout units as src/world/skyClanWorld.ts: +x = east,
// +z = north, flipped here because the engine treats -z as north.
const at = (x: number, z: number) => ({
  x: x * WORLD_LAYOUT_SCALE * SKYCLAN_WORLD_SCALE,
  y: LAND_SURFACE_Y,
  z: -z * WORLD_LAYOUT_SCALE * SKYCLAN_WORLD_SCALE,
})

const CLOVERTAIL_LITTER = ['rockshade', 'bouncefire', 'tinycloud']
const PETALNOSE_LITTER = ['sagepaw', 'mintpaw']
const FALLOWFERN_LITTER = ['nettlekit', 'plumkit', 'rabbitkit', 'creekkit']
const littermatesOf = (litter: string[], id: string): string[] => litter.filter((otherId) => otherId !== id)

const startingSeeds: Record<string, CanonStartingSeed> = {
  leafstar: {
    sex: 'female',
    moonAge: 40,
    position: at(2.0, 9.5),
    homeObjectId: 'leader-den',
    needOverrides: { stress: 20, boredom: 18 },
    recentThought: 'Leafstar looks down the gorge from beside the Rockpile and counts the patrols out.',
  },
  sharpclaw: {
    sex: 'male',
    moonAge: 44,
    position: at(3.0, -1.5),
    homeObjectId: 'warrior-nest-east',
    needOverrides: { boredom: 24, stress: 22 },
    recentThought: 'Sharpclaw is deciding who hunts the rim and who drills on the training strip.',
  },
  echosong: {
    sex: 'female',
    moonAge: 30,
    position: at(8.0, 7.5),
    homeObjectId: 'medicine-den',
    needOverrides: { boredom: 16, stress: 12 },
    recentThought: 'Echosong is checking which herb cracks are running low.',
  },
  patchfoot: {
    sex: 'male',
    moonAge: 46,
    position: at(11.0, 1.0),
    homeObjectId: 'warrior-nest-east',
    family: createDefaultFamilyState({ mateIds: ['clovertail'] }),
    needOverrides: { boredom: 26 },
  },
  petalnose: {
    sex: 'female',
    moonAge: 38,
    position: at(1.5, -4.0),
    homeObjectId: 'warrior-nest-south',
    family: createDefaultFamilyState({ offspringIds: [...PETALNOSE_LITTER] }),
    needOverrides: { stress: 12 },
  },
  sparrowpelt: {
    sex: 'male',
    moonAge: 22,
    position: at(6.5, -3.5),
    homeObjectId: 'warrior-nest-east',
    family: createDefaultFamilyState({ littermateIds: ['cherrytail'] }),
    needOverrides: { boredom: 24, stress: 14 },
  },
  cherrytail: {
    sex: 'female',
    moonAge: 22,
    position: at(7.0, 1.5),
    homeObjectId: 'warrior-nest-south',
    family: createDefaultFamilyState({ littermateIds: ['sparrowpelt'] }),
    needOverrides: { social: 34, boredom: 40 },
  },
  waspwhisker: {
    sex: 'male',
    moonAge: 28,
    position: at(-1.0, -2.5),
    homeObjectId: 'warrior-nest-south',
    family: createDefaultFamilyState({ offspringIds: [...FALLOWFERN_LITTER], mateIds: ['fallowfern'] }),
    needOverrides: { boredom: 28 },
  },
  clovertail: {
    sex: 'female',
    moonAge: 42,
    position: at(11.5, 3.5),
    homeObjectId: 'nursery-nest',
    family: createDefaultFamilyState({ offspringIds: [...CLOVERTAIL_LITTER], mateIds: ['patchfoot'] }),
    needOverrides: { social: 30, stress: 10 },
    recentThought: 'Clovertail is airing the nursery moss in the sun.',
  },
  ebonyclaw: {
    sex: 'female',
    moonAge: 30,
    position: at(-1.5, 3.0),
    homeObjectId: 'warrior-nest-west',
    needOverrides: { hunger: 14, boredom: 28 },
    recentThought: 'Ebonyclaw has just come up from the Twoleg fence, ready for the day\u2019s patrols.',
  },
  billystorm: {
    sex: 'male',
    moonAge: 32,
    position: at(2.0, 4.0),
    homeObjectId: 'warrior-nest-west',
    needOverrides: { hunger: 14, boredom: 26 },
    recentThought: 'Billystorm shakes the Twolegplace dust from his fur and looks for the deputy.',
  },
  rockshade: {
    sex: 'male',
    moonAge: 14,
    position: at(6.0, -9.5),
    homeObjectId: 'warrior-nest-east',
    family: createDefaultFamilyState({ motherId: 'clovertail', littermateIds: littermatesOf(CLOVERTAIL_LITTER, 'rockshade') }),
    needOverrides: { boredom: 38, stress: 18 },
  },
  bouncefire: {
    sex: 'male',
    moonAge: 14,
    position: at(0.5, -8.5),
    homeObjectId: 'warrior-nest-south',
    family: createDefaultFamilyState({ motherId: 'clovertail', littermateIds: littermatesOf(CLOVERTAIL_LITTER, 'bouncefire') }),
    needOverrides: { boredom: 44, social: 30 },
  },
  tinycloud: {
    sex: 'female',
    moonAge: 14,
    position: at(10.5, -2.0),
    homeObjectId: 'warrior-nest-south',
    family: createDefaultFamilyState({ motherId: 'clovertail', littermateIds: littermatesOf(CLOVERTAIL_LITTER, 'tinycloud') }),
    needOverrides: { boredom: 36, social: 32 },
  },
  sagepaw: {
    sex: 'male',
    moonAge: 9,
    position: at(-4.5, -3.0),
    homeObjectId: 'apprentice-den',
    family: createDefaultFamilyState({ motherId: 'petalnose', littermateIds: littermatesOf(PETALNOSE_LITTER, 'sagepaw') }),
    needOverrides: { boredom: 46, social: 30 },
    recentThought: 'Sagepaw is itching to get back to the training strip.',
  },
  mintpaw: {
    sex: 'female',
    moonAge: 9,
    position: at(-4.0, -7.0),
    homeObjectId: 'apprentice-den',
    family: createDefaultFamilyState({ motherId: 'petalnose', littermateIds: littermatesOf(PETALNOSE_LITTER, 'mintpaw') }),
    needOverrides: { boredom: 40, social: 30 },
    recentThought: 'Mintpaw is waiting for Waspwhisker by the gorge trail.',
  },
  fallowfern: {
    sex: 'female',
    moonAge: 30,
    position: at(11.0, 4.6),
    homeObjectId: 'nursery-nest',
    family: createDefaultFamilyState({ offspringIds: [...FALLOWFERN_LITTER], mateIds: ['waspwhisker'] }),
    needOverrides: { fatigue: 34, social: 18 },
    recentThought: 'Fallowfern is counting kits, and has got as far as three.',
  },
  lichenfur: {
    sex: 'female',
    moonAge: 124,
    position: at(10.4, -3.2),
    homeObjectId: 'elders-den',
    needOverrides: { boredom: 30, fatigue: 32 },
    recentThought: 'Lichenfur has found the warm end of the ledge and does not intend to move.',
  },
  nettlekit: {
    sex: 'male',
    moonAge: 2,
    position: at(11.2, 1.2),
    homeObjectId: 'nursery-nest',
    family: createDefaultFamilyState({ motherId: 'fallowfern', fatherId: 'waspwhisker', littermateIds: littermatesOf(FALLOWFERN_LITTER, 'nettlekit') }),
    needOverrides: { hunger: 16, thirst: 10, boredom: 42, fatigue: 20 },
    recentThought: 'Nettlekit is working out how far the cliff trail is if nobody is looking.',
  },
  plumkit: {
    sex: 'female',
    moonAge: 2,
    position: at(12.6, 5.4),
    homeObjectId: 'nursery-nest',
    family: createDefaultFamilyState({ motherId: 'fallowfern', fatherId: 'waspwhisker', littermateIds: littermatesOf(FALLOWFERN_LITTER, 'plumkit') }),
    needOverrides: { hunger: 16, thirst: 10, boredom: 42, fatigue: 20 },
    recentThought: 'Plumkit is waiting for somebody to start a story.',
  },
  rabbitkit: {
    sex: 'male',
    moonAge: 2,
    position: at(10.4, 2.6),
    homeObjectId: 'nursery-nest',
    family: createDefaultFamilyState({ motherId: 'fallowfern', fatherId: 'waspwhisker', littermateIds: littermatesOf(FALLOWFERN_LITTER, 'rabbitkit') }),
    needOverrides: { hunger: 16, thirst: 10, boredom: 42, fatigue: 20 },
    recentThought: 'Rabbitkit is jumping on and off the same stone.',
  },
  creekkit: {
    sex: 'male',
    moonAge: 2,
    position: at(11.8, 5.0),
    homeObjectId: 'nursery-nest',
    family: createDefaultFamilyState({ motherId: 'fallowfern', fatherId: 'waspwhisker', littermateIds: littermatesOf(FALLOWFERN_LITTER, 'creekkit') }),
    needOverrides: { hunger: 16, thirst: 10, boredom: 42, fatigue: 20 },
    recentThought: 'Creekkit has found a very good hiding place and would like to be looked for.',
  },
}

// Apprentice id -> mentor id.
const MENTORS: Record<string, string> = {
  sagepaw: 'petalnose',
  mintpaw: 'waspwhisker',
}

export function createSkyClanStartingCats(): CatState[] {
  const cats = createCanonStartingCats({
    profiles: skyClanCanonProfiles,
    relationshipFactory: createCanonRelationshipMap,
    seeds: startingSeeds,
  })

  for (const cat of cats) {
    // The rebuilt Clan was gathered from kittypets, loners and rogues; only the kits were born into it.
    if (cat.role !== 'kit') {
      cat.lifecycle.clanMembership = 'full-member'
    }
    const mentorId = MENTORS[cat.id]
    if (mentorId && cats.some((candidate) => candidate.id === mentorId)) {
      cat.lifecycle.mentorId = mentorId
      // Part-way through training rather than fresh out of the nursery.
      cat.lifecycle.apprenticeReadiness = 35
    }
  }

  // Clovertail is expecting Patchfoot's kits when the story opens.
  const clovertail = cats.find((cat) => cat.id === 'clovertail')
  if (clovertail) {
    clovertail.lifecycle.pregnancy = {
      mateId: 'patchfoot',
      conceivedMoon: clovertail.lifecycle.moonAge - 1,
      dueMoon: clovertail.lifecycle.moonAge + 1.4,
      litterSizeHint: 3,
    }
  }

  return cats
}
