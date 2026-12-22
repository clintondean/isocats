import type { CatCanonProfile, CatSex, CatState, NeedState, RelationshipState, Vector3Like } from '../../types'
import { createDefaultFamilyState, createLifecycleState, inferNameProfile } from '../../sim/lifecycle'

export interface CanonStartingSeed {
  sex: CatSex
  moonAge: number
  position: Vector3Like
  homeObjectId?: string
  family?: ReturnType<typeof createDefaultFamilyState>
  needOverrides?: Partial<NeedState>
  recentThought?: string
}

const clampSkill = (value: number): number => Math.max(12, Math.min(96, value))

export const baseNeeds = (overrides: Partial<NeedState> = {}): NeedState => ({
  hunger: 28,
  thirst: 18,
  dirt: 20,
  fatigue: 26,
  boredom: 32,
  social: 24,
  stress: 16,
  ...overrides,
})

export const deriveInitialFacing = (position: Vector3Like): number => Math.sin(position.x * 0.6 + position.z * 0.4) * 0.28

export const deriveInitialHuntingSkill = (profile: CatCanonProfile): number => {
  const roleBonus =
    profile.role === 'leader'
      ? 12
      : profile.role === 'warrior' || profile.role === 'queen'
        ? 8
        : profile.role === 'medicine-cat'
          ? -10
          : 0

  return clampSkill(
    8 +
      profile.traits.patience * 0.34 +
      profile.traits.boldness * 0.18 +
      profile.traits.aggression * 0.14 +
      profile.traits.playfulness * 0.1 +
      roleBonus,
  )
}

interface CreateCanonStartingCatsOptions {
  profiles: CatCanonProfile[]
  relationshipFactory: (catIds: string[]) => Record<string, Record<string, RelationshipState>>
  seeds: Record<string, CanonStartingSeed>
}

export function createCanonStartingCats(options: CreateCanonStartingCatsOptions): CatState[] {
  const ids = options.profiles.map((profile) => profile.id)
  const relationships = options.relationshipFactory(ids)

  return options.profiles.map((profile) => {
    const seed = options.seeds[profile.id]
    if (!seed) {
      throw new Error(`Missing starting seed for canon cat "${profile.id}".`)
    }

    const position = { ...seed.position }

    return {
      ...profile,
      sex: seed.sex,
      family: seed.family ?? createDefaultFamilyState(),
      lifecycle: createLifecycleState({
        moonAge: seed.moonAge,
        clanMembership: 'clanborn',
        name: inferNameProfile(profile.name),
      }),
      position,
      facing: deriveInitialFacing(position),
      homeObjectId: seed.homeObjectId,
      queue: [],
      currentAction: null,
      lifeState: 'living',
      deathCause: null,
      afterlife: null,
      autonomyMode: 'autonomous',
      skills: {
        hunting: deriveInitialHuntingSkill(profile),
      },
      needs: baseNeeds(seed.needOverrides),
      condition: {
        illness: 0,
        injury: 0,
        illnessType: null,
        injuryType: null,
        injuryRecords: [],
        treatment: 0,
        exposure: 0,
        coatCondition: 'sleek',
        moltIntensity: 0,
        diagnosed: false,
        quarantined: false,
        remedy: null,
      },
      relationships: relationships[profile.id],
      carryingPrey: null,
      recentThought: seed.recentThought ?? 'Settles into the camp rhythm and watches Clanmates closely.',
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
  })
}