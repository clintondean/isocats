import type { AppearanceDescriptor, CatSex, CatState, TraitProfile, Vector3Like } from '../../types'
import type { ClanContentProvider, GeneratedOrigin } from '../clanContent/contract'
import { createNeutralRelationshipState } from '../../sim/relationships'
import { createDefaultFamilyState, createLifecycleState, inferNameProfile } from '../../sim/lifecycle'
import { createGeneratedNarrative, getGeneratedName } from './generatedNewcomerContent'

const GENERATED_COATS: Array<Omit<AppearanceDescriptor, 'summary' | 'distinctiveFeatures'>> = [
  {
    furColor: 'dark tabby',
    markings: 'broken dark stripes',
    eyeColor: 'green',
    meshColor: 0x5f5344,
    accentColor: 0x2f2a24,
    patternType: 'spotted-tabby',
    patternColor: 0x2f2a24,
    chestColor: 0xa58c6f,
    pawColor: 0x8c785f,
    muzzleColor: 0xa58c6f,
    tailProfile: 'sleek',
    build: 'steady',
  },
  {
    furColor: 'soft gray',
    markings: 'pale muzzle and paws',
    eyeColor: 'blue',
    meshColor: 0x8a8f91,
    accentColor: 0xc7c9c5,
    patternType: 'solid',
    chestColor: 0xd7d4c8,
    pawColor: 0xd7d4c8,
    muzzleColor: 0xd7d4c8,
    tailProfile: 'plumed',
    build: 'light',
  },
  {
    furColor: 'brown-and-white mottled',
    markings: 'white chest with uneven brown patches',
    eyeColor: 'amber',
    meshColor: 0x775a43,
    accentColor: 0xe1d6c2,
    patternType: 'mottled',
    patternColor: 0x9b7856,
    chestColor: 0xe1d6c2,
    pawColor: 0xe1d6c2,
    muzzleColor: 0xe1d6c2,
    tailProfile: 'bushy',
    build: 'steady',
  },
  {
    furColor: 'smoky black',
    markings: 'silver guard hairs along the shoulders',
    eyeColor: 'yellow',
    meshColor: 0x2f302f,
    accentColor: 0x7c807b,
    patternType: 'smoky',
    patternColor: 0x676b68,
    chestColor: 0x555856,
    pawColor: 0x3f4140,
    muzzleColor: 0x626563,
    tailProfile: 'sleek',
    build: 'broad',
  },
]

const generatedTraits = (origin: GeneratedOrigin): TraitProfile =>
  origin === 'kittypet'
    ? {
        compassion: 62,
        boldness: 26,
        patience: 34,
        playfulness: 68,
        ambition: 24,
        aggression: 12,
        sociability: 76,
        dutifulness: 26,
      }
    : {
        compassion: 48,
        boldness: 60,
        patience: 54,
        playfulness: 42,
        ambition: 52,
        aggression: 36,
        sociability: 44,
        dutifulness: 50,
      }

const generatedSex = (index: number): CatSex => (index % 2 === 0 ? 'female' : 'male')

const generatedMoonAge = (origin: GeneratedOrigin, index: number): number => {
  if (origin === 'kittypet') {
    return 16 + (index % 5) * 2
  }

  return 20 + (index % 6) * 4
}

export function createGeneratedCat(
  origin: GeneratedOrigin,
  index: number,
  position: Vector3Like,
  content: ClanContentProvider,
  homeObjectId?: string,
): CatState {
  const name = getGeneratedName(origin, index, content.naming.generatedNarrativeData)
  const coat = GENERATED_COATS[index % GENERATED_COATS.length]
  const traits = generatedTraits(origin)
  const note = content.naming.createGeneratedEventCanonNote(origin)
  const narrative = createGeneratedNarrative(origin, name, index, content.naming.generatedNarrativeData)
  const id = `${origin}-${name.toLowerCase()}-${index}`
  const appearance: AppearanceDescriptor = {
    ...coat,
    summary: `${name} is a ${coat.furColor} ${origin === 'kittypet' ? 'kittypet newcomer' : 'outsider'} with ${coat.markings}.`,
    distinctiveFeatures: [],
  }

  return {
    id,
    name,
    role: 'warrior',
    ageLabel: narrative.ageLabel,
    appearance,
    story: narrative.story,
    backstory: narrative.backstory,
    tendencies: narrative.tendencies,
    traits,
    canonNotes: [note],
    canonAudit: {
      appearance: [note],
      behavior: [note],
      relationships: [note],
      inferenceWarnings: ['Generated event cats are gameplay additions and are not book-canon characters.'],
    },
    origin,
    sex: generatedSex(index),
    family: createDefaultFamilyState(),
    lifecycle: createLifecycleState({
      moonAge: generatedMoonAge(origin, index),
      clanMembership: 'visitor',
      settlementProgressMoons: 0,
      name: inferNameProfile(name),
    }),
    position: { ...position },
    facing: Math.atan2(-position.x, -position.z),
    homeObjectId,
    queue: [],
    currentAction: null,
    lifeState: 'living',
    deathCause: null,
    afterlife: null,
    autonomyMode: 'autonomous',
    skills: {
      hunting: origin === 'kittypet' ? 10 : 52,
    },
    needs: {
      hunger: origin === 'kittypet' ? 12 : 42,
      thirst: 24,
      dirt: origin === 'kittypet' ? 8 : 34,
      fatigue: origin === 'kittypet' ? 24 : 30,
      boredom: origin === 'kittypet' ? 46 : 34,
      social: origin === 'kittypet' ? 48 : 28,
      stress: origin === 'kittypet' ? 58 : 36,
    },
    condition: {
      illness: 0,
      injury: 0,
      illnessType: null,
      injuryType: null,
      injuryRecords: [],
      treatment: 0,
      exposure: origin === 'kittypet' ? 4 : 18,
      coatCondition: origin === 'kittypet' ? 'sleek' : 'loose',
      moltIntensity: 0,
      diagnosed: false,
      quarantined: false,
      remedy: null,
    },
    relationships: {},
    carryingPrey: null,
    recentThought: narrative.recentThought,
    cooldowns: {},
    flags: {
      justSlept: false,
      maxFatigueInWaterMs: 0,
      maxHungerMs: 0,
      maxThirstMs: 0,
      criticalHungerAlertShown: false,
      criticalThirstAlertShown: false,
    },
  }
}

export function linkGeneratedCatRelationships(cat: CatState, clanCats: CatState[], origin: GeneratedOrigin): void {
  for (const clanCat of clanCats) {
    if (clanCat.id === cat.id) {
      continue
    }

    cat.relationships[clanCat.id] = createNeutralRelationshipState(
      origin === 'kittypet' ? `${cat.name} is learning how to greet ${clanCat.name}.` : `${cat.name} watches ${clanCat.name} carefully from the edge of camp.`,
    )
    clanCat.relationships[cat.id] = createNeutralRelationshipState(
      origin === 'kittypet' ? `${clanCat.name} is deciding how to introduce ${cat.name} to camp life.` : `${clanCat.name} is taking in ${cat.name}'s unfamiliar scent and posture.`,
    )
  }
}