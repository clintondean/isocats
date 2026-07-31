import { createCanonRelationshipMap, riverClanCanonProfiles } from '../canon/riverclanEarlyArcCanon'
import type { CatSex, CatState, NeedState, Vector3Like } from '../../types'
import { createDefaultFamilyState, createLifecycleState, inferNameProfile } from '../../sim/lifecycle'
import { LAND_SURFACE_Y, WORLD_LAYOUT_SCALE } from '../../world/campLayout'

const scaleLayoutDistance = (value: number): number => value * WORLD_LAYOUT_SCALE

const baseNeeds = (overrides: Partial<NeedState>): NeedState => ({
  hunger: 28,
  thirst: 18,
  dirt: 20,
  fatigue: 26,
  boredom: 32,
  social: 24,
  stress: 16,
  ...overrides,
})

const startingPositions: Record<string, Vector3Like> = {
  crookedstar: { x: 0, y: LAND_SURFACE_Y, z: scaleLayoutDistance(-4.2) },
  leopardfur: { x: scaleLayoutDistance(-2.1), y: LAND_SURFACE_Y, z: scaleLayoutDistance(-1.2) },
  mudfur: { x: scaleLayoutDistance(5.8), y: LAND_SURFACE_Y, z: scaleLayoutDistance(-0.5) },
  mistyfoot: { x: scaleLayoutDistance(-4.8), y: LAND_SURFACE_Y, z: scaleLayoutDistance(2.8) },
  stonefur: { x: scaleLayoutDistance(-1.6), y: LAND_SURFACE_Y, z: scaleLayoutDistance(3.6) },
  silverstream: { x: scaleLayoutDistance(2.4), y: LAND_SURFACE_Y, z: scaleLayoutDistance(2.7) },
  blackclaw: { x: scaleLayoutDistance(4.2), y: LAND_SURFACE_Y, z: scaleLayoutDistance(3.8) },
}

const homeObjectIds: Record<string, string> = {
  crookedstar: 'leader-rock',
  leopardfur: 'warrior-nest-east',
  mudfur: 'medicine-den',
  mistyfoot: 'warrior-nest-west',
  stonefur: 'warrior-nest-west',
  silverstream: 'warrior-nest-east',
  blackclaw: 'warrior-nest-east',
}

const canonLifecycleSeeds: Record<string, { sex: CatSex; moonAge: number }> = {
  crookedstar: { sex: 'male', moonAge: 96 },
  leopardfur: { sex: 'female', moonAge: 60 },
  mudfur: { sex: 'male', moonAge: 72 },
  mistyfoot: { sex: 'female', moonAge: 28 },
  stonefur: { sex: 'male', moonAge: 28 },
  silverstream: { sex: 'female', moonAge: 17 },
  blackclaw: { sex: 'male', moonAge: 40 },
}

const canonFamilySeeds: Record<string, ReturnType<typeof createDefaultFamilyState>> = {
  crookedstar: createDefaultFamilyState({ offspringIds: ['silverstream'] }),
  leopardfur: createDefaultFamilyState(),
  mudfur: createDefaultFamilyState(),
  mistyfoot: createDefaultFamilyState({ littermateIds: ['stonefur'] }),
  stonefur: createDefaultFamilyState({ littermateIds: ['mistyfoot'] }),
  silverstream: createDefaultFamilyState({ fatherId: 'crookedstar' }),
  blackclaw: createDefaultFamilyState(),
}

const clampSkill = (value: number): number => Math.max(12, Math.min(96, value))

const deriveInitialFacing = (position: Vector3Like): number => Math.sin(position.x * 0.6 + position.z * 0.4) * 0.28

const deriveInitialHuntingSkill = (profile: (typeof riverClanCanonProfiles)[number]): number => {
  const roleBonus =
    profile.role === 'leader'
      ? 12
      : profile.role === 'warrior'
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

export function createInitialCats(): CatState[] {
  const ids = riverClanCanonProfiles.map((profile) => profile.id)
  const relationships = createCanonRelationshipMap(ids)

  return riverClanCanonProfiles.map((profile) => {
    const position = { ...startingPositions[profile.id] }
    const lifecycleSeed = canonLifecycleSeeds[profile.id]

    return {
      ...profile,
      sex: lifecycleSeed.sex,
      family: canonFamilySeeds[profile.id],
      lifecycle: createLifecycleState({
        moonAge: lifecycleSeed.moonAge,
        clanMembership: 'clanborn',
        name: inferNameProfile(profile.name),
      }),
      position,
      facing: deriveInitialFacing(position),
      homeObjectId: homeObjectIds[profile.id],
      queue: [],
      currentAction: null,
      lifeState: 'living',
      deathCause: null,
      afterlife: null,
      autonomyMode: 'autonomous',
      skills: {
        hunting: deriveInitialHuntingSkill(profile),
      },
      needs:
        profile.id === 'silverstream'
          ? baseNeeds({ social: 34, boredom: 40, fatigue: 20 })
          : profile.id === 'blackclaw'
            ? baseNeeds({ boredom: 42, stress: 28, thirst: 24 })
            : profile.id === 'mudfur'
              ? baseNeeds({ boredom: 18, fatigue: 22, stress: 12 })
              : baseNeeds({}),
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
      recentThought: 'Settling into the rhythm of the camp.',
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