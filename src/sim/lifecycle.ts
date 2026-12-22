import type { CatCeremonyKind, CatFamilyState, CatLifeStage, CatLifecycleState, CatNameProfile, CatState, ClanMembershipState } from '../types'

export const APPRENTICE_AGE_MOONS = 6
export const WARRIOR_AGE_MOONS = 12
export const GAMEPLAY_MOON_DURATION_MS = 180_000
export const NEWCOMER_SETTLEMENT_MOONS = 2
export const PREGNANCY_DURATION_MOONS = 2
export const POSTPARTUM_RECOVERY_MOONS = 2

const KNOWN_CLAN_SUFFIXES = [
  'kit',
  'paw',
  'whisker',
  'stream',
  'current',
  'splash',
  'shadow',
  'feather',
  'flower',
  'heart',
  'breeze',
  'watch',
  'shine',
  'frost',
  'storm',
  'pelt',
  'tail',
  'nose',
  'step',
  'song',
  'claw',
  'foot',
  'leap',
  'rush',
  'reed',
  'pool',
  'drift',
  'fang',
  'fall',
  'fur',
  'runner',
  'stride',
  'wing',
  'flight',
  'spring',
  'leaf',
  'thorn',
  'cloud',
  'eye',
  'ear',
  'face',
  'light',
  'fern',
  'briar',
  'blaze',
  'strike',
  'star',
] as const

interface CreateLifecycleStateOptions {
  moonAge: number
  clanMembership: ClanMembershipState
  name: CatNameProfile
  formerNames?: string[]
  settlementProgressMoons?: number | null
  pregnancy?: CatLifecycleState['pregnancy']
  postpartumUntilMoon?: number | null
  mentorId?: string | null
  apprenticeReadiness?: number
  pendingCeremony?: CatCeremonyKind | null
}

export function deriveLifeStage(moonAge: number): CatLifeStage {
  if (moonAge < APPRENTICE_AGE_MOONS) {
    return 'kit'
  }

  if (moonAge < WARRIOR_AGE_MOONS) {
    return 'apprentice'
  }

  return 'adult'
}

export function createClanNameProfile(prefix: string, suffix: string): CatNameProfile {
  return {
    prefix,
    suffix,
    style: 'clan',
  }
}

export function createSingleNameProfile(name: string): CatNameProfile {
  return {
    prefix: name,
    suffix: null,
    style: 'single',
  }
}

export function inferNameProfile(name: string): CatNameProfile {
  const loweredName = name.toLowerCase()
  const matchedSuffix = KNOWN_CLAN_SUFFIXES.find((suffix) => loweredName.endsWith(suffix) && name.length > suffix.length)

  if (!matchedSuffix) {
    return createSingleNameProfile(name)
  }

  return createClanNameProfile(name.slice(0, name.length - matchedSuffix.length), name.slice(name.length - matchedSuffix.length))
}

export function formatCatName(name: CatNameProfile): string {
  if (name.style === 'clan' && name.suffix) {
    return `${name.prefix}${name.suffix}`
  }

  return name.prefix
}

export function createDefaultFamilyState(overrides: Partial<CatFamilyState> = {}): CatFamilyState {
  return {
    motherId: null,
    fatherId: null,
    littermateIds: [],
    offspringIds: [],
    mateIds: [],
    ...overrides,
  }
}

export function createLifecycleState(options: CreateLifecycleStateOptions): CatLifecycleState {
  return {
    moonAge: options.moonAge,
    lifeStage: deriveLifeStage(options.moonAge),
    clanMembership: options.clanMembership,
    settlementProgressMoons: options.settlementProgressMoons ?? null,
    name: { ...options.name },
    formerNames: [...(options.formerNames ?? [])],
    pregnancy: options.pregnancy ?? null,
    postpartumUntilMoon: options.postpartumUntilMoon ?? null,
    mentorId: options.mentorId ?? null,
    apprenticeReadiness: options.apprenticeReadiness ?? 0,
    pendingCeremony: options.pendingCeremony ?? null,
  }
}

export function setCatNameProfile(cat: Pick<CatState, 'name' | 'lifecycle'>, nextName: CatNameProfile): void {
  const previousName = formatCatName(cat.lifecycle.name)
  const nextDisplayName = formatCatName(nextName)

  const placeholderName = previousName.startsWith('Unnamed')
  if (previousName !== nextDisplayName && previousName.length > 0 && !placeholderName) {
    cat.lifecycle.formerNames = [...cat.lifecycle.formerNames, previousName]
  }

  cat.lifecycle.name = { ...nextName }
  cat.name = nextDisplayName
}