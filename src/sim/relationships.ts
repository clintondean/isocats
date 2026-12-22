import type { CatState, NeedState, RelationshipState } from '../types'

export interface BirthPairEligibility {
  ok: boolean
  reason: string
  female: CatState | null
  male: CatState | null
  bondScore: number
}

const BIRTH_AFFECTION_THRESHOLD = 60
const BIRTH_TRUST_THRESHOLD = 55
const BIRTH_RESPECT_THRESHOLD = 48
const BIRTH_MAX_TENSION = 32

export const isFullClanMember = (cat: CatState): boolean => cat.lifecycle.clanMembership === 'clanborn' || cat.lifecycle.clanMembership === 'full-member'

export const isAdultParentCandidate = (cat: CatState): boolean =>
  cat.lifeState === 'living' && cat.lifecycle.lifeStage === 'adult' && cat.role !== 'medicine-cat' && cat.role !== 'elder' && isFullClanMember(cat)

export const hasActivePostpartumRecovery = (cat: CatState): boolean =>
  cat.sex === 'female' && cat.lifecycle.postpartumUntilMoon !== null && cat.lifecycle.postpartumUntilMoon > cat.lifecycle.moonAge

export const hasDirectFamilyLink = (cat: CatState, otherId: string): boolean =>
  cat.family.motherId === otherId ||
  cat.family.fatherId === otherId ||
  cat.family.littermateIds.includes(otherId) ||
  cat.family.offspringIds.includes(otherId)

export function getBirthPairEligibility(first: CatState, second: CatState): BirthPairEligibility {
  if (first.id === second.id) {
    return { ok: false, reason: 'A cat cannot choose themselves as a mate.', female: null, male: null, bondScore: 0 }
  }

  if (first.lifeState !== 'living' || second.lifeState !== 'living') {
    return { ok: false, reason: 'Only living cats can choose to have kits.', female: null, male: null, bondScore: 0 }
  }

  if (first.sex === second.sex) {
    return { ok: false, reason: 'This first pass only supports one adult she-cat and one adult tom.', female: null, male: null, bondScore: 0 }
  }

  const female = first.sex === 'female' ? first : second
  const male = first.sex === 'male' ? first : second

  if (!isAdultParentCandidate(female) || !isAdultParentCandidate(male)) {
    return {
      ok: false,
      reason: 'Only adult full Clan members who are not medicine cats can have kits in this first pass.',
      female,
      male,
      bondScore: 0,
    }
  }

  if (female.lifecycle.pregnancy) {
    return { ok: false, reason: `${female.name} is already expecting kits.`, female, male, bondScore: 0 }
  }

  if (hasActivePostpartumRecovery(female)) {
    return { ok: false, reason: `${female.name} is still recovering from a recent litter.`, female, male, bondScore: 0 }
  }

  const firstRelationship = first.relationships[second.id]
  const secondRelationship = second.relationships[first.id]
  if (!firstRelationship || !secondRelationship) {
    return { ok: false, reason: 'These cats do not know each other well enough yet.', female, male, bondScore: 0 }
  }

  if (
    firstRelationship.tags.includes('kin') ||
    secondRelationship.tags.includes('kin') ||
    hasDirectFamilyLink(first, second.id) ||
    hasDirectFamilyLink(second, first.id)
  ) {
    return { ok: false, reason: 'Kin cannot choose to have kits together.', female, male, bondScore: 0 }
  }

  const affection = Math.min(firstRelationship.affection, secondRelationship.affection)
  const trust = Math.min(firstRelationship.trust, secondRelationship.trust)
  const respect = Math.min(firstRelationship.respect, secondRelationship.respect)
  const tension = Math.max(firstRelationship.tension, secondRelationship.tension)
  const bondScore = affection * 0.42 + trust * 0.34 + respect * 0.24 - tension * 0.2

  if (
    affection < BIRTH_AFFECTION_THRESHOLD ||
    trust < BIRTH_TRUST_THRESHOLD ||
    respect < BIRTH_RESPECT_THRESHOLD ||
    tension > BIRTH_MAX_TENSION
  ) {
    return {
      ok: false,
      reason: 'They are not close enough yet. Affection, trust, and respect must all be high, and tension must stay low.',
      female,
      male,
      bondScore,
    }
  }

  return {
    ok: true,
    reason: `${female.name} and ${male.name} trust each other deeply enough to choose a litter together.`,
    female,
    male,
    bondScore,
  }
}

export function createNeutralRelationshipState(lastEvent = 'Watching the camp settle into its usual rhythm.'): RelationshipState {
  return {
    affection: 0,
    trust: 0,
    respect: 0,
    tension: 0,
    tags: [],
    lastEvent,
  }
}

export function clampMeter(value: number): number {
  return Math.max(0, Math.min(100, value))
}

export function clampRelation(value: number): number {
  return Math.max(-100, Math.min(100, value))
}

export function applyNeedDelta(needs: NeedState, delta: Partial<NeedState>): void {
  needs.hunger = clampMeter(needs.hunger + (delta.hunger ?? 0))
  needs.thirst = clampMeter(needs.thirst + (delta.thirst ?? 0))
  needs.dirt = clampMeter(needs.dirt + (delta.dirt ?? 0))
  needs.fatigue = clampMeter(needs.fatigue + (delta.fatigue ?? 0))
  needs.boredom = clampMeter(needs.boredom + (delta.boredom ?? 0))
  needs.social = clampMeter(needs.social + (delta.social ?? 0))
  needs.stress = clampMeter(needs.stress + (delta.stress ?? 0))
}

export function applyRelationshipDelta(
  relationship: RelationshipState,
  delta: Partial<Pick<RelationshipState, 'affection' | 'trust' | 'respect' | 'tension'>>,
  lastEvent: string,
): void {
  relationship.affection = clampRelation(relationship.affection + (delta.affection ?? 0))
  relationship.trust = clampRelation(relationship.trust + (delta.trust ?? 0))
  relationship.respect = clampRelation(relationship.respect + (delta.respect ?? 0))
  relationship.tension = clampMeter(relationship.tension + (delta.tension ?? 0))
  relationship.lastEvent = lastEvent
}

export function decayRelationships(cat: CatState, deltaMs: number): void {
  const tensionDecay = deltaMs * 0.0012

  // Runs for every cat on every step; for-in visits the same entries without building a list first.
  const relationships = cat.relationships
  for (const otherId in relationships) {
    const relationship = relationships[otherId]
    relationship.tension = clampMeter(relationship.tension - tensionDecay)
  }
}

export function describeRelationship(relationship: RelationshipState): string {
  if (relationship.tags.includes('kin') && relationship.affection > 55) {
    return 'Close kin bond'
  }
  if (relationship.trust > 60 && relationship.affection > 25) {
    return 'Trusted ally'
  }
  if (relationship.respect > 65 && relationship.affection < 20) {
    return 'Strong respect, guarded warmth'
  }
  if (relationship.tension > 50) {
    return 'Open friction'
  }
  if (relationship.affection < -10 || relationship.trust < -10) {
    return 'Cold and wary'
  }
  return 'Steady clanmate bond'
}

export function deriveMood(cat: CatState): string {
  if (cat.lifeState !== 'living') {
    return 'Walks with StarClan'
  }

  const burden =
    cat.needs.hunger * 0.18 +
    cat.needs.thirst * 0.16 +
    cat.needs.dirt * 0.14 +
    cat.needs.fatigue * 0.22 +
    cat.needs.boredom * 0.12 +
    cat.needs.social * 0.12 +
    cat.needs.stress * 0.2 +
    cat.condition.illness * 0.1 +
    cat.condition.injury * 0.1

  if (burden < 28) {
    return 'Steady'
  }
  if (burden < 42) {
    return 'Settled'
  }
  if (burden < 58) {
    return 'Restless'
  }
  if (burden < 74) {
    return 'Strained'
  }
  return 'Overwhelmed'
}

export function averageRelationshipTension(cat: CatState): number {
  const relationships = cat.relationships
  let sum = 0
  let count = 0
  for (const otherId in relationships) {
    sum += relationships[otherId].tension
    count += 1
  }
  return count === 0 ? 0 : sum / count
}

export function relationshipSortValue(relationship: RelationshipState): number {
  return relationship.affection * 0.6 + relationship.trust * 0.5 + relationship.respect * 0.3 - relationship.tension * 0.4
}