import type {
  ActionCategory,
  ActionInstance,
  ActionOption,
  ActionSource,
  CatAppendage,
  CatFeaturePlacement,
  CatState,
  EnvironmentKind,
  FeatureSide,
  FallenMarker,
  HerbKind,
  InjuryRecord,
  LandPreyMissOutcome,
  PreyKind,
  PreyState,
  PreyReactionState,
  SimulationSnapshot,
  SoundCueKey,
  TreatmentRemedy,
  Vector3Like,
  WorldObject,
  WorldTargetRef,
} from '../types'
import type { ClanId } from '../data/clans'
import type { LandPreyHuntProfile, PreyActionSpec } from '../data/clanContent/contract'
import { CLAN_CONTENT_REGISTRY, getClanContentProvider } from '../data/clanContent/registry'
import { HERB_METADATA, getTotalHerbBundles } from '../data/herbs'
import { applyNeedDelta, applyRelationshipDelta, averageRelationshipTension, clampMeter, getBirthPairEligibility } from './relationships'
import { PREGNANCY_DURATION_MOONS } from './lifecycle'
import { getClanWorldProvider } from '../world/clanWorldRegistry'
import { getObjectInteractionRadius, resolveMovablePoint } from '../world/spatial'

interface ActionContext {
  cat: CatState
  world: SimulationSnapshot
  targetCat?: CatState
  targetObject?: WorldObject
  targetPrey?: PreyState
  targetMarker?: FallenMarker
}

interface ActionDefinition {
  id: string
  label: string | ((context: ActionContext) => string)
  category: ActionCategory
  targetType: 'self' | 'object' | 'prey' | 'cat' | 'marker' | 'point'
  durationMs: number
  targetKinds?: Array<EnvironmentKind | PreyKind>
  summary: (context: ActionContext) => string
  reason: (context: ActionContext) => string
  isAvailable: (context: ActionContext) => boolean
  score: (context: ActionContext) => number
  cooldownMs: number
  onComplete: (context: ActionContext) => void
  nextAction?: (context: ActionContext) => ActionOption | null
}

interface RemedyPlan {
  preferredRemedy: TreatmentRemedy
  selectedRemedy: TreatmentRemedy
  preferredAvailable: boolean
  selectedAvailable: boolean
  fallbackDepth: number
  shortagePenalty: number
  constrained: boolean
}

type MedicineCaseFocus = 'diagnose' | 'treat' | 'stabilize'

interface MedicineCasePriority {
  total: number
  focus: MedicineCaseFocus
  needsDiagnosis: boolean
  needsTreatment: boolean
  needsStabilization: boolean
  needsComfort: boolean
  conditionPressure: number
  diagnosisPressure: number
  treatmentPressure: number
  stabilizationPressure: number
  remedyPlan: RemedyPlan
}

interface MedicineResourcePressure {
  activeCaseCount: number
  diagnosisBacklogCount: number
  treatmentBacklogCount: number
  quarantineCount: number
  respiratoryCaseCount: number
  remedyConstrainedCount: number
  herbBundles: number
  herbCoverage: number
  shortagePressure: number
  denPreparationPressure: number
  supportGatheringActive: boolean
  prioritizeGathering: boolean
}

type LandPreyActionId = string

export type AutonomousNeedId = 'fatigue' | 'hunger' | 'thirst' | 'dirt' | 'boredom' | 'social' | 'stress'

export type AutonomousNeedUrgency = 'consider' | 'queued' | 'critical'

export type CatStatusIndicatorKind = 'illness' | 'injury' | 'thirst' | 'hunger' | 'fatigue'

export type CatStatusIndicatorUrgency = 'warning' | 'critical'

export interface CatStatusIndicator {
  kind: CatStatusIndicatorKind
  severity: number
  urgency: CatStatusIndicatorUrgency
}

export interface TargetInteractionSummary {
  actionId: string
  label: string
  summary: string
}

export interface AutonomousNeedAction {
  needId: AutonomousNeedId
  urgency: AutonomousNeedUrgency
  needValue: number
  considerChance: number
  option: ActionOption
}

export interface ActionSoundProfile {
  key: SoundCueKey
  gain: number
  cooldownMs: number
}

const ACTION_SOUND_PROFILE_BY_ID: Record<string, ActionSoundProfile> = {
  'self-groom': { key: 'fx-purr', gain: 0.72, cooldownMs: 1800 },
  stretch: { key: 'fx-purr', gain: 0.44, cooldownMs: 1600 },
  doze: { key: 'fx-purr', gain: 0.42, cooldownMs: 2200 },
  'watch-camp': { key: 'fx-purr', gain: 0.34, cooldownMs: 2200 },
  pace: { key: 'fx-footsteps', gain: 0.84, cooldownMs: 1200 },
  'sleep-in-nest': { key: 'fx-purr', gain: 0.48, cooldownMs: 2600 },
  'tidy-nest': { key: 'fx-paw-work', gain: 0.76, cooldownMs: 1300 },
  'drink-water': { key: 'fx-drink', gain: 0.82, cooldownMs: 1400 },
  'make-dirt': { key: 'fx-paw-work', gain: 0.86, cooldownMs: 1200 },
  'fish-from-bank': { key: 'fx-splash', gain: 0.88, cooldownMs: 900 },
  'scratch-tree': { key: 'fx-paw-work', gain: 0.82, cooldownMs: 1300 },
  'relax-riverside': { key: 'fx-purr', gain: 0.36, cooldownMs: 2400 },
  'refresh-home-nest': { key: 'fx-paw-work', gain: 0.74, cooldownMs: 1300 },
  'gather-moss': { key: 'fx-paw-work', gain: 0.74, cooldownMs: 1300 },
  'gather-herb': { key: 'fx-paw-work', gain: 0.68, cooldownMs: 1200 },
  'ready-medicine-den': { key: 'fx-paw-work', gain: 0.72, cooldownMs: 1300 },
  'sort-herbs': { key: 'fx-paw-work', gain: 0.6, cooldownMs: 1200 },
  'practice-pounce': { key: 'fx-paw-work', gain: 0.8, cooldownMs: 1100 },
  'sun-on-stone': { key: 'fx-purr', gain: 0.34, cooldownMs: 2400 },
  'visit-fresh-kill': { key: 'fx-eat', gain: 0.84, cooldownMs: 1000 },
  'inspect-medicine-den': { key: 'fx-paw-work', gain: 0.52, cooldownMs: 1200 },
  'scent-mark': { key: 'fx-paw-work', gain: 0.78, cooldownMs: 1200 },
  'hunt-fish': { key: 'fx-splash', gain: 0.9, cooldownMs: 900 },
  'pounce-frog': { key: 'fx-paw-work', gain: 0.82, cooldownMs: 1000 },
  'pursue-vole': { key: 'fx-paw-work', gain: 0.82, cooldownMs: 1000 },
  'pay-respects': { key: 'fx-purr', gain: 0.28, cooldownMs: 2600 },
  'check-on-clanmate': { key: 'fx-purr', gain: 0.4, cooldownMs: 2000 },
  'friendly-groom': { key: 'fx-purr', gain: 0.74, cooldownMs: 1800 },
  'share-tongues': { key: 'fx-purr', gain: 0.7, cooldownMs: 1800 },
  'have-kits': { key: 'fx-purr', gain: 0.52, cooldownMs: 2600 },
  'rub-flanks': { key: 'fx-purr', gain: 0.7, cooldownMs: 1800 },
  'play-wrestle': { key: 'fx-paw-work', gain: 0.86, cooldownMs: 1200 },
  'diagnose-clanmate': { key: 'fx-purr', gain: 0.36, cooldownMs: 1800 },
  'treat-clanmate': { key: 'fx-paw-work', gain: 0.62, cooldownMs: 1200 },
  comfort: { key: 'fx-purr', gain: 0.68, cooldownMs: 1800 },
  'patrol-together': { key: 'fx-footsteps', gain: 0.88, cooldownMs: 1300 },
  hiss: { key: 'fx-hiss', gain: 0.9, cooldownMs: 1600 },
  spar: { key: 'fx-hiss', gain: 0.94, cooldownMs: 1600 },
}

const chance = (threshold: number): boolean => Math.random() < threshold

const projectPointToObjectAccessEdge = (
  object: WorldObject,
  cat: CatState,
  world: SimulationSnapshot,
): Vector3Like => {
  const terrain = getWorldProvider(world).terrain
  const fromX = cat.position.x - object.position.x
  const fromZ = cat.position.z - object.position.z
  const fromLength = Math.hypot(fromX, fromZ)
  const fallbackX = object.position.x >= 0 ? 1 : -1
  const directionX = fromLength > 0.0001 ? fromX / fromLength : fallbackX
  const directionZ = fromLength > 0.0001 ? fromZ / fromLength : 0
  const accessRadius = getObjectInteractionRadius(object)
  const rawX = object.position.x + directionX * accessRadius
  const rawZ = object.position.z + directionZ * accessRadius
  const clamped = terrain.clampPointToPlayableArea?.(rawX, rawZ) ?? { x: rawX, z: rawZ }

  return {
    x: clamped.x,
    y: terrain.getSurfaceHeight(clamped.x, clamped.z),
    z: clamped.z,
  }
}

export function getActionSoundProfile(actionId: string): ActionSoundProfile | null {
  const profile = ACTION_SOUND_PROFILE_BY_ID[actionId]
  return profile ? { ...profile } : null
}

export const chooseLitterSizeHint = (): number => {
  const roll = Math.random()
  if (roll < 0.2) {
    return 1
  }
  if (roll < 0.64) {
    return 2
  }
  if (roll < 0.9) {
    return 3
  }
  return 4
}

const clampProbability = (value: number, min = 0, max = 1): number => Math.min(max, Math.max(min, value))

interface ApplyInjuryOptions {
  type?: NonNullable<CatState['condition']['injuryType']>
  label?: string
  sourceActionId?: string
  location?: CatFeaturePlacement
  side?: FeatureSide
  appendage?: CatAppendage
  mayLeaveScar?: boolean
  permanentImpact?: Extract<InjuryRecord['type'], 'missing-limb' | 'missing-tail' | 'limp'>
}

const createInjuryRecordId = (): string => `injury-${Math.random().toString(36).slice(2, 9)}`

const randomPawAppendage = (): CatAppendage => {
  const paws: CatAppendage[] = ['front-left', 'front-right', 'rear-left', 'rear-right']
  return paws[Math.floor(Math.random() * paws.length)]
}

const sideFromAppendage = (appendage?: CatAppendage): FeatureSide => {
  if (appendage?.includes('right')) {
    return 'right'
  }
  if (appendage?.includes('left')) {
    return 'left'
  }
  return chance(0.5) ? 'left' : 'right'
}

const defaultInjuryType = (amount: number): NonNullable<CatState['condition']['injuryType']> => {
  if (amount >= 24) {
    return 'sprain'
  }
  if (amount >= 8) {
    return 'claw-nick'
  }
  return 'sore-paw'
}

const defaultInjuryLabel = (type: NonNullable<CatState['condition']['injuryType']>, permanentImpact?: ApplyInjuryOptions['permanentImpact']): string => {
  if (permanentImpact === 'missing-limb') {
    return 'lost limb'
  }
  if (permanentImpact === 'missing-tail') {
    return 'lost tail'
  }
  if (permanentImpact === 'limp') {
    return 'lasting limp'
  }
  switch (type) {
    case 'claw-nick':
      return 'fresh claw nick'
    case 'sprain':
      return 'sprain'
    case 'sore-paw':
    default:
      return 'sore paw'
  }
}

export function applyInjury(cat: CatState, amount: number, options: ApplyInjuryOptions = {}): void {
  const injuryType = options.type ?? defaultInjuryType(amount)
  const appendage = options.appendage ?? (injuryType === 'sore-paw' || options.permanentImpact === 'missing-limb' ? randomPawAppendage() : undefined)
  const side = options.side ?? sideFromAppendage(appendage)
  const location = options.location ?? appendage ?? (injuryType === 'claw-nick' ? 'shoulder' : injuryType === 'sprain' ? appendage ?? 'flank' : 'front-left')
  const permanent = Boolean(options.permanentImpact)
  const label = options.label ?? defaultInjuryLabel(injuryType, options.permanentImpact)

  cat.condition.injury = clampMeter(cat.condition.injury + amount)
  cat.condition.injuryType = injuryType

  const visualFeature =
    options.permanentImpact === 'missing-limb'
      ? { type: 'missing-limb' as const, label, appendage, placement: appendage, side, severity: amount, permanent: true }
      : options.permanentImpact === 'missing-tail'
        ? { type: 'missing-tail' as const, label, appendage: 'tail' as const, placement: 'tail' as const, side: 'center' as const, severity: amount, permanent: true }
        : injuryType === 'claw-nick' || options.mayLeaveScar
          ? { type: 'scar' as const, label, placement: location, side, severity: amount, length: amount >= 12 ? 0.22 : 0.16, permanent: false, healed: false }
          : undefined

  const record: InjuryRecord = {
    id: createInjuryRecordId(),
    type: options.permanentImpact ?? injuryType,
    label,
    location,
    side,
    appendage,
    severity: amount,
    permanent,
    healed: false,
    visualFeature,
  }

  cat.condition.injuryRecords = [...cat.condition.injuryRecords, record].slice(-6)
}

export const NEST_MAX_USES = 5
export const NEST_DEGRADATION_PER_USE = 1 / NEST_MAX_USES
const NEST_REST_FATIGUE_RECOVERY = 90
const NEST_TIDY_RESTORE_AMOUNT = 1

const clampNestDegradation = (value: number): number => clampProbability(value, 0, 1)

export const getNestDegradation = (nest?: WorldObject): number =>
  nest?.kind === 'nest' ? clampNestDegradation(nest.nestDegradation ?? 0) : 0

export const getNestEffectiveness = (nest?: WorldObject): number => 1 - getNestDegradation(nest)

const wearNest = (nest: WorldObject | undefined, amount = NEST_DEGRADATION_PER_USE): number => {
  if (nest?.kind !== 'nest') {
    return 0
  }

  const degradation = clampNestDegradation(getNestDegradation(nest) + amount)
  nest.nestDegradation = degradation
  return degradation
}

const restoreNest = (nest: WorldObject | undefined, amount = NEST_TIDY_RESTORE_AMOUNT): number => {
  if (nest?.kind !== 'nest') {
    return 0
  }

  const degradation = clampNestDegradation(getNestDegradation(nest) - amount)
  nest.nestDegradation = degradation
  return degradation
}

const clampPointToCampRadius = (x: number, z: number, maxRadius: number): { x: number; z: number } => {
  const distance = Math.hypot(x, z)
  if (distance < 0.0001 || distance <= maxRadius) {
    return { x, z }
  }

  return {
    x: (x / distance) * maxRadius,
    z: (z / distance) * maxRadius,
  }
}

const FROG_CAMP_ROAM_RADIUS_RATIO = 0.94

const getWorldProvider = (world: SimulationSnapshot) => getClanWorldProvider(world.clanId)
const getContentProvider = (world: SimulationSnapshot) => getClanContentProvider(world.clanId)
const getActionText = (world: SimulationSnapshot) => getContentProvider(world).actionText

const getFrogCampRoamRadius = (world: SimulationSnapshot): number => getWorldProvider(world).layout.campRadius * FROG_CAMP_ROAM_RADIUS_RATIO

const findObject = (world: SimulationSnapshot, id: string): WorldObject | undefined =>
  world.objects.find((object) => object.id === id)

const findHomeNest = (cat: CatState, world: SimulationSnapshot): WorldObject | undefined =>
  cat.homeObjectId ? findObject(world, cat.homeObjectId) : undefined

const findPrey = (world: SimulationSnapshot, id: string): PreyState | undefined =>
  world.prey.find((prey) => prey.id === id)

const findCat = (world: SimulationSnapshot, id: string): CatState | undefined => world.cats.find((cat) => cat.id === id)

const findMarker = (world: SimulationSnapshot, id: string): FallenMarker | undefined =>
  world.fallenMarkers.find((marker) => marker.id === id)

export const LAND_PREY_CHASE_LIMIT_MS = 10_000
const LAND_PREY_HUNT_PROFILES: Record<LandPreyActionId, LandPreyHuntProfile> = Object.fromEntries(
  Object.values(CLAN_CONTENT_REGISTRY).flatMap((provider) => Object.entries(provider.prey.landHuntProfiles)),
)

export const isLandPreyHuntAction = (actionId: string): actionId is LandPreyActionId => actionId in LAND_PREY_HUNT_PROFILES

export const getLandPreyHuntProfile = (actionId: string): LandPreyHuntProfile | null =>
  (isLandPreyHuntAction(actionId) ? LAND_PREY_HUNT_PROFILES[actionId] : null)

export const createLandPreyHuntState = (actionId: string): ActionInstance['huntState'] | null => {
  if (!isLandPreyHuntAction(actionId)) {
    return null
  }

  return {
    stage: 'approach',
    stageElapsedMs: 0,
    chaseElapsedMs: 0,
    giveUpAfterMs: LAND_PREY_CHASE_LIMIT_MS,
    missOutcome: null,
  }
}

export const setPreyReaction = (
  prey: PreyState,
  state: PreyReactionState,
  sourceCatId?: string,
  missOutcome: LandPreyMissOutcome = null,
): void => {
  prey.reaction.state = state
  prey.reaction.elapsedMs = 0
  prey.reaction.missOutcome = missOutcome

  if (sourceCatId) {
    prey.reaction.sourceCatId = sourceCatId
  } else {
    delete prey.reaction.sourceCatId
  }
}

export const clearPreyReaction = (prey: PreyState): void => {
  setPreyReaction(prey, 'calm')
}

const isHerbRemedy = (remedy: TreatmentRemedy): remedy is HerbKind => Boolean(remedy && remedy !== 'moss' && remedy !== 'rest')

const getPatchHerbType = (object?: WorldObject): HerbKind | null => {
  if (!object || object.kind !== 'herb-patch') {
    return null
  }
  return object.herbType ?? null
}

const getHerbPatchRegrowthMs = (patch?: WorldObject): number =>
  patch?.kind === 'herb-patch' ? Math.max(0, patch.herbRegrowthMs ?? 0) : 0

const isHerbPatchReady = (patch?: WorldObject): boolean => getHerbPatchRegrowthMs(patch) <= 0

const startHerbPatchRegrowth = (patch?: WorldObject): void => {
  if (patch?.kind !== 'herb-patch' || !patch.herbType) {
    return
  }

  patch.herbRegrowthMs = HERB_METADATA[patch.herbType].regrowTimeMs
}

export const getHerbPatchGrowthProgress = (patch?: WorldObject): number => {
  if (patch?.kind !== 'herb-patch' || !patch.herbType) {
    return 1
  }

  const regrowthMs = getHerbPatchRegrowthMs(patch)
  if (regrowthMs <= 0) {
    return 1
  }

  return clampProbability(1 - regrowthMs / HERB_METADATA[patch.herbType].regrowTimeMs, 0, 1)
}

const syncHerbStores = (world: SimulationSnapshot): void => {
  world.resources.herbs = getTotalHerbBundles(world.resources.herbStores)
}

const getHerbSupply = (world: SimulationSnapshot, herb: HerbKind): number => world.resources.herbStores[herb]

const addHerbSupply = (world: SimulationSnapshot, herb: HerbKind, amount: number): number => {
  const current = getHerbSupply(world, herb)
  const next = Math.min(HERB_METADATA[herb].storageLimit, current + amount)
  const gained = next - current
  world.resources.herbStores[herb] = next
  syncHerbStores(world)
  return gained
}

const spendHerbSupply = (world: SimulationSnapshot, herb: HerbKind, amount = 1): boolean => {
  const current = getHerbSupply(world, herb)
  if (current < amount) {
    return false
  }

  world.resources.herbStores[herb] = current - amount
  syncHerbStores(world)
  return true
}

const getRemedySupplyCount = (world: SimulationSnapshot, remedy: TreatmentRemedy): number => {
  if (remedy === null) {
    return 0
  }

  if (remedy === 'rest') {
    return Number.POSITIVE_INFINITY
  }

  if (remedy === 'moss') {
    return world.resources.moss
  }

  return getHerbSupply(world, remedy)
}

const isRespiratoryIllness = (illnessType: CatState['condition']['illnessType']): boolean => illnessType === 'whitecough' || illnessType === 'greencough'

const isMedicineCase = (cat: CatState): boolean => hasCondition(cat) || cat.condition.diagnosed || cat.condition.quarantined

const needsDiagnosisNow = (cat: CatState): boolean => isMedicineCase(cat) && !cat.condition.diagnosed

const needsStabilizationNow = (cat: CatState): boolean =>
  cat.condition.quarantined ||
  cat.condition.exposure >= 60 ||
  cat.condition.illnessType === 'greencough' ||
  (cat.condition.illnessType === 'whitecough' && cat.condition.illness >= 32)

const needsTreatmentNow = (cat: CatState): boolean =>
  isMedicineCase(cat) &&
  (cat.condition.diagnosed || cat.condition.illnessType !== null || cat.condition.injuryType !== null || cat.condition.exposure >= 50 || cat.condition.treatment < 20)

const getRemedyPlan = (cat: CatState, world: SimulationSnapshot): RemedyPlan => {
  const preferences = preferredRemediesFor(cat)
  if (preferences.length === 0) {
    return {
      preferredRemedy: null,
      selectedRemedy: null,
      preferredAvailable: false,
      selectedAvailable: false,
      fallbackDepth: 0,
      shortagePenalty: 0,
      constrained: false,
    }
  }

  const preferredRemedy = preferences[0]
  const selectedRemedy = preferences.find((remedy) => getRemedySupplyCount(world, remedy) > 0) ?? preferences[preferences.length - 1]
  const preferredAvailable = getRemedySupplyCount(world, preferredRemedy) > 0
  const selectedAvailable = selectedRemedy !== null && getRemedySupplyCount(world, selectedRemedy) > 0
  const fallbackDepth = Math.max(0, preferences.indexOf(selectedRemedy))

  let shortagePenalty = 0
  if (!preferredAvailable) {
    shortagePenalty += 12
  }
  shortagePenalty += fallbackDepth * 6
  if (!selectedAvailable) {
    shortagePenalty += 16
  }
  if (selectedRemedy === 'rest' && (cat.condition.illness >= 22 || cat.condition.injury >= 18 || cat.condition.exposure >= 52)) {
    shortagePenalty += 12
  }
  if (selectedRemedy === 'moss' && isRespiratoryIllness(cat.condition.illnessType)) {
    shortagePenalty += 8
  }
  if (selectedRemedy === 'tansy' && cat.condition.illnessType === 'greencough' && !preferredAvailable) {
    shortagePenalty += 6
  }

  return {
    preferredRemedy,
    selectedRemedy,
    preferredAvailable,
    selectedAvailable,
    fallbackDepth,
    shortagePenalty,
    constrained: shortagePenalty > 0 || !preferredAvailable || fallbackDepth > 0,
  }
}

const getConditionPressure = (cat: CatState): number => cat.condition.illness * 1.22 + cat.condition.injury * 0.94 + cat.condition.exposure * 0.72

const getRespiratoryPressure = (cat: CatState): number => {
  switch (cat.condition.illnessType) {
    case 'greencough':
      return 38 + cat.condition.illness * 0.34
    case 'whitecough':
      return 20 + cat.condition.illness * 0.24
    case 'fever':
      return 14 + cat.condition.illness * 0.18
    default:
      return 0
  }
}

export const getMedicineCarePriority = (cat: CatState, world: SimulationSnapshot): MedicineCasePriority => {
  const needsDiagnosis = needsDiagnosisNow(cat)
  const needsTreatment = needsTreatmentNow(cat)
  const needsStabilization = needsStabilizationNow(cat)
  const needsComfort = !isMedicineCase(cat) && cat.needs.stress >= AUTONOMY_NEED_THRESHOLDS.medicineCatStress
  const conditionPressure = getConditionPressure(cat)
  const respiratoryPressure = getRespiratoryPressure(cat)
  const remedyPlan = getRemedyPlan(cat, world)

  const diagnosisPressure = needsDiagnosis ? 22 + conditionPressure * 0.34 + respiratoryPressure * 0.58 + (cat.condition.quarantined ? 6 : 0) : 0
  const treatmentPressure =
    needsTreatment
      ? 12 + conditionPressure * 0.28 + respiratoryPressure * 0.42 + Math.max(0, 28 - cat.condition.treatment) * 0.92 + remedyPlan.shortagePenalty * 0.58
      : 0
  const stabilizationPressure =
    (needsStabilization ? 16 : 0) +
    cat.condition.exposure * 0.36 +
    (cat.condition.quarantined ? 12 : 0) +
    (cat.condition.illnessType === 'greencough' ? 14 : 0) +
    Math.max(0, cat.needs.stress - 48) * 0.35
  const comfortPressure = needsComfort ? Math.max(0, cat.needs.stress - AUTONOMY_NEED_THRESHOLDS.medicineCatStress) * 0.9 : 0

  let focus: MedicineCaseFocus = 'treat'
  if (needsStabilization && stabilizationPressure >= diagnosisPressure * 0.92 && stabilizationPressure >= treatmentPressure * 0.92) {
    focus = 'stabilize'
  } else if (needsDiagnosis && diagnosisPressure >= treatmentPressure * 0.9) {
    focus = 'diagnose'
  }

  return {
    total: conditionPressure + Math.max(diagnosisPressure, treatmentPressure, stabilizationPressure, comfortPressure) + remedyPlan.shortagePenalty * 0.35,
    focus,
    needsDiagnosis,
    needsTreatment,
    needsStabilization,
    needsComfort,
    conditionPressure,
    diagnosisPressure,
    treatmentPressure,
    stabilizationPressure,
    remedyPlan,
  }
}

export const getMedicineSelfRecoveryNeed = (cat: CatState, world: SimulationSnapshot): number => {
  const priority = getMedicineCarePriority(cat, world)
  const fatiguePressure = Math.max(0, cat.needs.fatigue - 68) * 0.95
  const stressPressure = Math.max(0, cat.needs.stress - 46) * 0.82
  const total = priority.conditionPressure + priority.stabilizationPressure + priority.treatmentPressure * 0.25 + fatiguePressure + stressPressure
  return total >= 44 ? total : Number.NEGATIVE_INFINITY
}

export const getMedicineResourcePressure = (world: SimulationSnapshot): MedicineResourcePressure => {
  const activeCases = world.cats.filter((cat) => cat.lifeState === 'living' && isMedicineCase(cat))
  const diagnosisBacklogCount = activeCases.filter((cat) => needsDiagnosisNow(cat)).length
  const treatmentBacklogCount = activeCases.filter((cat) => !needsDiagnosisNow(cat) && needsTreatmentNow(cat)).length
  const quarantineCount = activeCases.filter((cat) => cat.condition.quarantined).length
  const respiratoryCaseCount = activeCases.filter((cat) => isRespiratoryIllness(cat.condition.illnessType)).length
  const remedyConstrainedCount = activeCases.filter((cat) => getRemedyPlan(cat, world).constrained).length
  const herbBundles = getTotalHerbBundles(world.resources.herbStores)
  const herbCoverage = activeCases.length > 0 ? herbBundles / activeCases.length : herbBundles
  const greencoughCount = activeCases.filter((cat) => cat.condition.illnessType === 'greencough').length
  const shortagePenaltyFromCases = activeCases.reduce((sum, cat) => {
    const remedyPlan = getRemedyPlan(cat, world)
    return sum + remedyPlan.shortagePenalty + cat.condition.illness * 0.16 + cat.condition.injury * 0.1 + cat.condition.exposure * 0.08
  }, 0)
  const outbreakPressure = respiratoryCaseCount * 12 + quarantineCount * 8 + greencoughCount * 14
  const coveragePenalty = activeCases.length === 0 ? 0 : Math.max(0, activeCases.length * 1.5 - herbBundles) * 5.5
  const shortagePressure = shortagePenaltyFromCases + coveragePenalty + diagnosisBacklogCount * 6 + treatmentBacklogCount * 4 + outbreakPressure * 0.4

  return {
    activeCaseCount: activeCases.length,
    diagnosisBacklogCount,
    treatmentBacklogCount,
    quarantineCount,
    respiratoryCaseCount,
    remedyConstrainedCount,
    herbBundles,
    herbCoverage,
    shortagePressure,
    denPreparationPressure: outbreakPressure * 0.62 + diagnosisBacklogCount * 5 + treatmentBacklogCount * 3.5 + Math.max(0, 12 - herbBundles) * 1.8,
    supportGatheringActive: shortagePressure >= 46 || herbCoverage < 1.45 || (outbreakPressure >= 28 && herbCoverage < 2.35),
    prioritizeGathering: shortagePressure >= 34 && diagnosisBacklogCount + treatmentBacklogCount > 0,
  }
}

const canSupportMedicineWork = (cat: CatState, world: SimulationSnapshot): boolean => {
  if (cat.role === 'medicine-cat') {
    return true
  }

  if (cat.lifecycle.lifeStage !== 'adult') {
    return false
  }

  const resourcePressure = getMedicineResourcePressure(world)
  return resourcePressure.supportGatheringActive && (cat.traits.dutifulness > 62 || (cat.traits.dutifulness > 56 && cat.traits.patience > 54))
}

const getHerbGatherUrgency = (world: SimulationSnapshot, herb: HerbKind): number => {
  const shortage = Math.max(0, HERB_METADATA[herb].storageLimit - getHerbSupply(world, herb))
  const resourcePressure = getMedicineResourcePressure(world)
  const herbSupply = getHerbSupply(world, herb)
  let clinicalNeed = 0

  for (const clanCat of world.cats) {
    if (clanCat.lifeState !== 'living') {
      continue
    }

    const preferences = preferredRemediesFor(clanCat)
    const preferenceIndex = preferences.indexOf(herb)
    if (preferenceIndex === -1) {
      continue
    }

    const carePriority = getMedicineCarePriority(clanCat, world)
    const preferenceWeight = preferenceIndex === 0 ? 1.35 : preferenceIndex === 1 ? 1.05 : 0.72
    const scarcityWeight = herbSupply === 0 ? 1.28 : herbSupply === 1 ? 1.12 : 1
    clinicalNeed += carePriority.total * 0.16 * preferenceWeight * scarcityWeight
  }

  const zeroSupplyBonus = herbSupply === 0 ? 10 : herbSupply === 1 ? 4 : 0
  return shortage * 5.2 + clinicalNeed + resourcePressure.shortagePressure * 0.12 + zeroSupplyBonus
}

const findNearestAvailableFish = (world: SimulationSnapshot, x: number, z: number, maxDistance = 5.5): PreyState | undefined => {
  let nearest: PreyState | undefined
  let nearestDistance = maxDistance

  for (const prey of world.prey) {
    if (prey.kind !== 'fish' || !prey.available) {
      continue
    }

    const distance = Math.hypot(prey.position.x - x, prey.position.z - z)
    if (distance <= nearestDistance) {
      nearest = prey
      nearestDistance = distance
    }
  }

  return nearest
}

const relationshipWith = (cat: CatState, targetId: string) => cat.relationships[targetId]

const QUARANTINE_SAFE_SOCIAL_ACTIONS = new Set(['comfort', 'diagnose-clanmate', 'treat-clanmate'])
const QUARANTINE_SAFE_AUTONOMY_ACTIONS = new Set([
  'self-groom',
  'stretch',
  'doze',
  'watch-camp',
  'sleep-in-nest',
  'tidy-nest',
  'inspect-medicine-den',
  // Isolation never means going without water, prey, or the dirtplace.
  'drink-water',
  'visit-fresh-kill',
  'make-dirt',
])

const hasCondition = (cat: CatState): boolean =>
  cat.condition.illness > 0 || cat.condition.injury > 0 || cat.condition.exposure > 45

const preferredRemediesFor = (cat: CatState): TreatmentRemedy[] => {
  if (cat.condition.illnessType === 'greencough') {
    return ['catmint', 'tansy', 'rest']
  }
  if (cat.condition.illnessType === 'whitecough') {
    return ['coltsfoot', 'tansy', 'rest']
  }
  if (cat.condition.illnessType === 'fever') {
    return ['burdock-root', 'marigold', 'tansy', 'rest']
  }
  if (cat.condition.injuryType === 'claw-nick') {
    return ['cobweb', 'marigold', 'burdock-root', 'moss']
  }
  if (cat.condition.injuryType === 'sprain') {
    return ['comfrey', 'horsetail', 'nettle', 'moss']
  }
  if (cat.condition.injuryType === 'sore-paw') {
    return ['dock', 'marigold', 'horsetail', 'moss']
  }
  if (cat.condition.injury > 22) {
    return ['cobweb', 'marigold', 'horsetail', 'moss']
  }
  if (cat.condition.injury > 0) {
    return ['marigold', 'horsetail', 'moss']
  }
  if (cat.condition.exposure > 36 || cat.condition.illness > 0) {
    return ['moss', 'rest']
  }
  return []
}

export const selectRemedy = (cat: CatState, world?: SimulationSnapshot): TreatmentRemedy => {
  const preferences = preferredRemediesFor(cat)
  if (preferences.length === 0) {
    return null
  }

  if (!world) {
    return preferences[0]
  }

  return getRemedyPlan(cat, world).selectedRemedy
}

const describeRemedy = (remedy: TreatmentRemedy): string => {
  switch (remedy) {
    case 'catmint':
      return 'catmint and strict rest'
    case 'coltsfoot':
      return 'coltsfoot and quiet rest'
    case 'tansy':
      return 'tansy and warm rest'
    case 'cobweb':
      return 'cobweb binding and rest'
    case 'marigold':
      return 'marigold poultice and rest'
    case 'horsetail':
      return 'horsetail dressing and rest'
    case 'dock':
      return 'dock leaves for sore pads'
    case 'burdock-root':
      return 'burdock root for torn or fouled wounds'
    case 'nettle':
      return 'nettle for swelling and stiffness'
    case 'comfrey':
      return 'comfrey wrap for sprains and swelling'
    case 'moss':
      return 'fresh moss bedding'
    case 'rest':
      return 'rest and dry shelter'
    default:
      return 'rest'
  }
}

const spendRemedySupply = (world: SimulationSnapshot, remedy: TreatmentRemedy): boolean => {
  if (remedy === 'moss') {
    if (world.resources.moss <= 0) {
      return false
    }
    world.resources.moss -= 1
    return true
  }

  if (isHerbRemedy(remedy)) {
    return spendHerbSupply(world, remedy)
  }

  return false
}

const setCarePlan = (cat: CatState, remedy: TreatmentRemedy): void => {
  cat.condition.diagnosed = true
  cat.condition.remedy = remedy
  cat.condition.quarantined =
    cat.condition.illnessType === 'greencough' || (cat.condition.illnessType !== 'fever' && cat.condition.illness > 52) || cat.condition.exposure > 70
}

const isQuarantineRestricted = (actionId: string, cat: CatState, targetCat: CatState): boolean => {
  if (!cat.condition.quarantined && !targetCat.condition.quarantined) {
    return false
  }
  return !QUARANTINE_SAFE_SOCIAL_ACTIONS.has(actionId)
}

const applyTreatment = (cat: CatState, amount: number, remedy: TreatmentRemedy = selectRemedy(cat)): void => {
  if (remedy !== null) {
    setCarePlan(cat, remedy)
  }
  cat.condition.treatment = clampMeter(cat.condition.treatment + amount)
  cat.condition.exposure = clampMeter(cat.condition.exposure - amount * 0.22)
  cat.condition.illness = clampMeter(cat.condition.illness - amount * 0.34)
  cat.condition.injury = clampMeter(cat.condition.injury - amount * 0.3)
  if (cat.condition.illness < 10 && cat.condition.exposure < 14 && cat.condition.treatment < 18) {
    cat.condition.quarantined = false
  }
}

const roleBias = (cat: CatState): number => {
  switch (cat.role) {
    case 'leader':
      return 10
    case 'deputy':
      return 8
    case 'medicine-cat':
      return -4
    default:
      return 0
  }
}

const nestUpkeepRoleBias = (cat: CatState): number => {
  switch (cat.role) {
    case 'deputy':
      return 14
    case 'leader':
      return 8
    case 'medicine-cat':
      return -10
    default:
      return 4
  }
}

const nestUpkeepPersonalityBias = (cat: CatState): number =>
  cat.traits.dutifulness * 0.34 +
  cat.traits.patience * 0.14 +
  cat.traits.ambition * 0.08 +
  cat.traits.playfulness * -0.1 +
  cat.traits.aggression * -0.06

const nestUpkeepBias = (cat: CatState): number => nestUpkeepRoleBias(cat) + nestUpkeepPersonalityBias(cat)

const AUTONOMY_NEED_THRESHOLDS = Object.freeze({
  ignoreBelow: 10,
  queueAt: 80,
  criticalAt: 90,
  medicineCatStress: 40,
})

const CONDITION_STATUS_THRESHOLDS = Object.freeze({
  illnessWarningAt: 18,
  illnessCriticalAt: 54,
  injuryWarningAt: 16,
  injuryCriticalAt: 42,
})

const STATUS_INDICATOR_PRIORITY: Record<CatStatusIndicatorKind, number> = {
  illness: 5,
  injury: 4,
  thirst: 3,
  hunger: 2,
  fatigue: 1,
}

const AUTONOMOUS_NEED_ORDER: readonly AutonomousNeedId[] = ['thirst', 'hunger', 'fatigue', 'dirt', 'stress', 'social', 'boredom']

const REST_AUTONOMY_ACTIONS = new Set(['sleep-in-nest', 'inspect-medicine-den', 'doze', 'sun-on-stone', 'relax-riverside'])
const EAT_AUTONOMY_ACTIONS = new Set(['visit-fresh-kill'])
const HUNT_AUTONOMY_ACTIONS = new Set([
  'fish-from-bank',
  ...Object.values(CLAN_CONTENT_REGISTRY).flatMap((provider) => provider.prey.actions.map((action) => action.id)),
])
const THIRST_AUTONOMY_ACTIONS = new Set(['drink-water'])
const DIRT_AUTONOMY_ACTIONS = new Set(['make-dirt'])
const PLAY_AUTONOMY_ACTIONS = new Set(['practice-pounce', 'play-wrestle', 'scratch-tree'])
const PLAYER_ONLY_ACTIONS = new Set(['have-kits'])
const KIT_ALLOWED_ACTIONS = new Set([
  'self-groom',
  'stretch',
  'doze',
  'watch-camp',
  'sleep-in-nest',
  'visit-fresh-kill',
  'drink-water',
  'friendly-groom',
  'share-tongues',
  'rub-flanks',
  'play-wrestle',
  'comfort',
  'check-on-clanmate',
])
const APPRENTICE_BLOCKED_ACTIONS = new Set(['have-kits'])
const ELDER_BLOCKED_ACTIONS = new Set(['have-kits', 'fish-from-bank', 'patrol-together', 'patrol-sweep-leg', 'spar', 'play-wrestle', 'practice-pounce', 'scent-mark'])
const QUEEN_BLOCKED_ACTIONS = new Set(['fish-from-bank', 'patrol-together', 'patrol-sweep-leg', 'spar', 'scent-mark'])
const SOCIAL_CONNECTION_AUTONOMY_ACTIONS = new Set([
  'friendly-groom',
  'share-tongues',
  'rub-flanks',
  'play-wrestle',
  'patrol-together',
  'check-on-clanmate',
  'comfort',
])
const STRESS_RELIEF_AUTONOMY_ACTIONS = new Set([
  'comfort',
  'share-tongues',
  'friendly-groom',
  'self-groom',
  'relax-riverside',
  'sun-on-stone',
  'doze',
  'watch-camp',
])
const MEDICINE_CARE_AUTONOMY_ACTIONS = new Set(['check-on-clanmate', 'diagnose-clanmate', 'treat-clanmate', 'comfort'])

const socialUrgency = (cat: CatState): number => cat.needs.social

const isLifeStageActionAllowed = (cat: CatState, actionId: string): boolean => {
  if (cat.role === 'kit' || cat.lifecycle.lifeStage === 'kit') {
    return KIT_ALLOWED_ACTIONS.has(actionId)
  }

  if (cat.role === 'apprentice' || cat.lifecycle.lifeStage === 'apprentice') {
    return !APPRENTICE_BLOCKED_ACTIONS.has(actionId)
  }

  // Elders have retired from warrior duties: no hunting, patrols, or fighting practice.
  // The Clan feeds them, and they keep to camp life.
  if (cat.role === 'elder') {
    return !ELDER_BLOCKED_ACTIONS.has(actionId) && getActionDefinition(actionId)?.category !== 'prey'
  }

  // Queens stay with the nursery: the Clan hunts for them while they raise kits.
  if (cat.role === 'queen') {
    return !QUEEN_BLOCKED_ACTIONS.has(actionId) && getActionDefinition(actionId)?.category !== 'prey'
  }

  return true
}

const playDrive = (cat: CatState): number => cat.needs.boredom

const getNeedValue = (cat: CatState, needId: AutonomousNeedId): number => cat.needs[needId]

const classifyNeedUrgency = (
  needValue: number,
): { urgency: AutonomousNeedUrgency; considerChance: number } | null => {
  if (needValue < AUTONOMY_NEED_THRESHOLDS.ignoreBelow) {
    return null
  }

  if (needValue >= AUTONOMY_NEED_THRESHOLDS.criticalAt) {
    return { urgency: 'critical', considerChance: 1 }
  }

  if (needValue >= AUTONOMY_NEED_THRESHOLDS.queueAt) {
    return { urgency: 'queued', considerChance: 1 }
  }

  const progress =
    (needValue - AUTONOMY_NEED_THRESHOLDS.ignoreBelow) /
    (AUTONOMY_NEED_THRESHOLDS.queueAt - AUTONOMY_NEED_THRESHOLDS.ignoreBelow)

  return {
    urgency: 'consider',
    considerChance: Math.pow(clampProbability(progress), 1.5),
  }
}

const getConditionStatusIndicator = (
  kind: Extract<CatStatusIndicatorKind, 'illness' | 'injury'>,
  value: number,
  typedCondition: boolean,
): CatStatusIndicator | null => {
  const warningAt = kind === 'illness' ? CONDITION_STATUS_THRESHOLDS.illnessWarningAt : CONDITION_STATUS_THRESHOLDS.injuryWarningAt
  const criticalAt = kind === 'illness' ? CONDITION_STATUS_THRESHOLDS.illnessCriticalAt : CONDITION_STATUS_THRESHOLDS.injuryCriticalAt
  if (!typedCondition && value < warningAt) {
    return null
  }

  const seededValue = typedCondition ? Math.max(value, warningAt + 8) : value
  return {
    kind,
    severity: clampProbability((seededValue - warningAt) / (100 - warningAt)),
    urgency: seededValue >= criticalAt ? 'critical' : 'warning',
  }
}

export function getCatStatusIndicators(cat: CatState, limit = Number.POSITIVE_INFINITY): CatStatusIndicator[] {
  if (cat.lifeState !== 'living') {
    return []
  }

  const indicators: CatStatusIndicator[] = []

  const illness = getConditionStatusIndicator('illness', cat.condition.illness, cat.condition.illnessType !== null)
  if (illness) {
    indicators.push(illness)
  }

  const injury = getConditionStatusIndicator('injury', cat.condition.injury, cat.condition.injuryType !== null)
  if (injury) {
    indicators.push(injury)
  }

  for (const needId of ['thirst', 'hunger', 'fatigue'] as const) {
    const urgency = classifyNeedUrgency(cat.needs[needId])
    if (urgency?.urgency !== 'critical') {
      continue
    }

    indicators.push({
      kind: needId,
      severity: clampProbability(cat.needs[needId] / 100),
      urgency: 'critical',
    })
  }

  indicators.sort((left, right) => {
    const urgencyDelta = Number(right.urgency === 'critical') - Number(left.urgency === 'critical')
    if (urgencyDelta !== 0) {
      return urgencyDelta
    }

    const severityDelta = right.severity - left.severity
    if (Math.abs(severityDelta) > 0.0001) {
      return severityDelta
    }

    return STATUS_INDICATOR_PRIORITY[right.kind] - STATUS_INDICATOR_PRIORITY[left.kind]
  })

  return indicators.slice(0, limit)
}

const needsMedicineCatAttention = (cat: CatState): boolean => isMedicineCase(cat) || cat.needs.stress >= AUTONOMY_NEED_THRESHOLDS.medicineCatStress

const NIGHT_START_HOUR = 19.4
const NIGHT_END_HOUR = 5.8
const NIGHT_RETURN_CAMP_RADIUS = 20
const NIGHT_RETURN_OUTER_RADIUS = 28
const preyActionsByClan = Object.fromEntries(
  Object.entries(CLAN_CONTENT_REGISTRY).map(([clanId, provider]) => [clanId, provider.prey.actions.map(buildPreyActionDefinition)]),
) as Record<ClanId, ActionDefinition[]>
const allPreyActions = Object.values(preyActionsByClan).flat()
const NOCTURNAL_FIELDWORK_ACTIONS = new Set([...allPreyActions.map((action) => action.id), 'fish-from-bank', 'patrol-together'])
const PATROL_ROUTE_ACTION_ID = 'patrol-sweep-leg'
const PATROL_ROUTE_DURATION_MS = 2200

function buildPreyActionDefinition(spec: PreyActionSpec): ActionDefinition {
  return {
    id: spec.id,
    label: spec.label,
    category: 'prey',
    targetType: 'prey',
    targetKinds: [spec.preyKind],
    durationMs: spec.durationMs,
    summary: () => spec.summary,
    reason: (context) => spec.reason(context.cat),
    isAvailable: (context) => Boolean(context.targetPrey?.available) && context.cat.needs.fatigue < spec.fatigueLimit,
    score: (context) => {
      const traitScore = spec.traitWeights?.reduce((sum, weight) => sum + context.cat.traits[weight.trait] * weight.weight, 0) ?? 0
      return context.cat.needs.hunger * spec.hungerWeight + hunterBias(context.cat) * spec.hunterBiasWeight + traitScore + spec.scoreBonus
    },
    cooldownMs: spec.cooldownMs,
    onComplete: (context) => {
      if (spec.huntType === 'fish') {
        resolveFishCatch(context.cat, context.targetPrey, context.world)
        return
      }

      resolveLandPreyHuntAttempt(context.cat, context.targetPrey, spec.id, context.world, 'strike')
    },
  }
}

const getPreyActions = (world: SimulationSnapshot): ActionDefinition[] => preyActionsByClan[world.clanId]

// Only clans whose authored prey list includes a fishing hunt work the water for food.
// Forest, moor, marsh and gorge clans drink from their streams but do not fish them.
const fishingClanIds = new Set(
  Object.entries(CLAN_CONTENT_REGISTRY)
    .filter(([, provider]) => provider.prey.actions.some((action) => action.huntType === 'fish'))
    .map(([clanId]) => clanId),
)
function clanFishesByTradition(world: SimulationSnapshot): boolean {
  return fishingClanIds.has(world.clanId)
}

const createQueuedActionId = (): string => Math.random().toString(36).slice(2, 10)

const buildSequencedAction = (
  actionId: string,
  cat: CatState,
  world: SimulationSnapshot,
  target: { targetCat?: CatState; targetObject?: WorldObject; targetPrey?: PreyState; targetMarker?: FallenMarker },
): ActionOption | null => {
  const definition = getActionDefinition(actionId)
  if (!definition) {
    return null
  }

  const context: ActionContext = { cat, world, ...target }
  if ((target.targetCat && isQuarantineRestricted(actionId, cat, target.targetCat)) || !definition.isAvailable(context)) {
    return null
  }

  return buildActionOption(definition, context, Math.max(24, definition.score(context)))
}

const createActionInstance = (option: ActionOption, source: ActionSource): ActionInstance => ({
  id: createQueuedActionId(),
  actionId: option.actionId,
  label: option.label,
  summary: option.summary,
  category: option.category,
  source,
  targetType: option.targetType,
  targetId: option.targetId,
  targetLabel: option.targetLabel,
  targetPosition: option.targetPosition,
  durationMs: option.durationMs,
  elapsedMs: 0,
  phase: option.targetType === 'self' ? 'acting' : 'moving',
  reason: option.reason,
})

const createPatrolWaypoint = (angle: number, radiusScale: number, world: SimulationSnapshot): Vector3Like => {
  const terrain = getWorldProvider(world).terrain
  const radius = terrain.getEdgeRadius(angle, terrain.topRadius * radiusScale)
  // Keep the waypoint somewhere a cat can actually stand: inside the playable
  // area and clear of solid camp objects.
  const { x, z } = resolveMovablePoint(Math.cos(angle) * radius, Math.sin(angle) * radius, terrain, world.objects)
  return {
    x,
    y: terrain.getSurfaceHeight(x, z),
    z,
  }
}

const createPatrolRouteOptions = (cat: CatState, world: SimulationSnapshot, partner?: CatState): ActionOption[] => {
  const patrolRouteLabels = getActionText(world).patrolRouteLabels
  const anchorX = partner ? (cat.position.x + partner.position.x) * 0.5 : cat.position.x
  const anchorZ = partner ? (cat.position.z + partner.position.z) * 0.5 : cat.position.z
  const anchorAngle = Math.atan2(anchorZ, anchorX)
  const sweepDirection = Math.sin(cat.position.x * 0.08 + cat.position.z * 0.05 + (partner?.position.x ?? 0) * 0.04) >= 0 ? 1 : -1
  const angleOffsets = [0.45, 1.1, 1.8, 2.35].map((offset) => offset * sweepDirection)
  const radiusScales = [0.6, 0.78, 0.86, 0.68]

  return angleOffsets.map((offset, index) => ({
    actionId: PATROL_ROUTE_ACTION_ID,
    label: 'Patrol Sweep',
    summary: `ranges farther along the ${patrolRouteLabels[index]}`,
    category: 'social',
    targetType: 'point',
    targetId: partner?.id,
    targetLabel: patrolRouteLabels[index],
    targetPosition: createPatrolWaypoint(anchorAngle + offset, radiusScales[index], world),
    durationMs: PATROL_ROUTE_DURATION_MS + index * 220,
    score: 28 - index,
    reason: partner
      ? `${cat.name} sweeps a wider patrol line with ${partner.name}.`
      : `${cat.name} ranges farther out along the patrol line.`,
  }))
}

// The invited cat answers with a mirrored Patrol Together that ends on the same tick as the
// leader's. So when the leader sets off, the partner is either still finishing that answer or
// has, an instant earlier, turned to some new whim of its own. Both count as free to come along.
const canJoinPatrolSweep = (cat: CatState, leader: CatState): boolean => {
  if (cat.lifeState !== 'living' || cat.queue.length > 0 || !isLifeStageActionAllowed(cat, PATROL_ROUTE_ACTION_ID)) {
    return false
  }

  const current = cat.currentAction
  if (current === null) {
    return cat.autonomyMode === 'autonomous'
  }

  if (current.source === 'social-response') {
    return current.actionId === 'patrol-together' && current.targetId === leader.id
  }

  return (
    current.source === 'ai' &&
    cat.lastActionId === 'patrol-together' &&
    current.elapsedMs === 0 &&
    current.category !== 'prey' &&
    Math.max(cat.needs.hunger, cat.needs.thirst, cat.needs.fatigue) < AUTONOMY_NEED_THRESHOLDS.queueAt
  )
}

const FULL_MEAL_HUNGER_DELTA = -92
const FULL_MEAL_DIRT_DELTA = 22
export const HUNT_CHASE_EXHAUSTION_THRESHOLD = 92

function isNightHours(hours: number): boolean {
  return hours >= NIGHT_START_HOUR || hours <= NIGHT_END_HOUR
}

function getNightReturnBias(candidate: ActionOption, cat: CatState, world: SimulationSnapshot): number {
  if (!isNightHours(world.timeOfDay) || NOCTURNAL_FIELDWORK_ACTIONS.has(candidate.actionId)) {
    return 0
  }

  const catDistanceFromCamp = Math.hypot(cat.position.x, cat.position.z)
  const targetPosition = resolveActionDestination(candidate, cat, world)
  const targetDistanceFromCamp = Math.hypot(targetPosition.x, targetPosition.z)
  const outsideCamp = catDistanceFromCamp > NIGHT_RETURN_CAMP_RADIUS
  const returnUrgency = Math.max(0, catDistanceFromCamp - NIGHT_RETURN_CAMP_RADIUS)
  const homeNestBoost = candidate.targetType === 'object' && candidate.targetId === cat.homeObjectId ? 16 : 0
  const restBoost = candidate.actionId === 'sleep-in-nest' ? 12 : candidate.actionId === 'tidy-nest' ? 5 : 0

  if (candidate.targetType === 'self') {
    return outsideCamp ? -(18 + returnUrgency * 1.5) : 3
  }

  if (targetDistanceFromCamp > NIGHT_RETURN_OUTER_RADIUS) {
    return -(16 + (targetDistanceFromCamp - NIGHT_RETURN_OUTER_RADIUS) * 0.85)
  }

  if (targetDistanceFromCamp > NIGHT_RETURN_CAMP_RADIUS) {
    return -(7 + (targetDistanceFromCamp - NIGHT_RETURN_CAMP_RADIUS) * 0.45)
  }

  return 10 + returnUrgency * 0.5 + homeNestBoost + restBoost
}

const clampChance = (value: number): number => Math.min(0.97, Math.max(0.03, value))

export const getHuntingAbility = (cat: CatState): number => cat.skills.hunting

const hunterBias = (cat: CatState): number =>
  Math.max(
    0,
    getHuntingAbility(cat) * 0.42 +
      cat.traits.patience * 0.2 +
      cat.traits.boldness * 0.14 +
      cat.traits.aggression * 0.1 +
      cat.traits.playfulness * 0.08 +
      (cat.role === 'medicine-cat' ? -16 : 0),
  )

export const improveHuntingAbility = (cat: CatState, amount: number): number => {
  const growthRoom = Math.max(8, 100 - cat.skills.hunting)
  const gain = amount * (0.35 + growthRoom / 100)
  const nextValue = clampMeter(cat.skills.hunting + gain)
  const appliedGain = nextValue - cat.skills.hunting
  cat.skills.hunting = nextValue
  return appliedGain
}

const getPermanentHuntPenalty = (cat: CatState): number =>
  cat.condition.injuryRecords.reduce((penalty, record) => {
    if (!record.permanent) {
      return penalty
    }
    if (record.type === 'missing-limb') {
      return penalty + 0.12
    }
    if (record.type === 'limp') {
      return penalty + 0.08
    }
    if (record.type === 'missing-tail') {
      return penalty + 0.035
    }
    return penalty
  }, 0)

export const getPreyAlertRadius = (cat: CatState, baseRadius: number): number => {
  const skillFactor = 1.22 - getHuntingAbility(cat) * 0.006
  const fatigueFactor = 1 + Math.max(0, cat.needs.fatigue - 30) * 0.0034
  const injuryFactor = 1 + cat.condition.injury * 0.0026 + getPermanentHuntPenalty(cat)
  return baseRadius * Math.min(1.45, Math.max(0.58, skillFactor * fatigueFactor * injuryFactor))
}

const getPreyCatchDistance = (cat: CatState, prey: PreyState): number =>
  Math.hypot(prey.position.x - cat.position.x, prey.position.z - cat.position.z)

const getHuntTraitBonus = (cat: CatState, preyKind: PreyKind): number => {
  switch (preyKind) {
    case 'fish':
      return cat.traits.patience * 0.0014 + cat.traits.boldness * 0.0006
    case 'frog':
      return cat.traits.playfulness * 0.0011 + cat.traits.patience * 0.0008
    case 'water-vole':
      return cat.traits.boldness * 0.0012 + cat.traits.aggression * 0.001
    default:
      return cat.traits.boldness * 0.001 + cat.traits.patience * 0.0007
  }
}

export const getHuntSuccessChance = (cat: CatState, prey: PreyState, mode: 'strike' | 'chase' = 'strike'): number => {
  const strikeDistance = getPreyCatchDistance(cat, prey)
  let baseChance = 0.07
  let skillWeight = 0.0089
  let fatigueWeight = 0.0032
  let injuryWeight = 0.0018
  let distancePenalty = Math.max(0, strikeDistance - 1.9) * 0.12

  if (prey.kind === 'frog') {
    baseChance = 0.08
    skillWeight = 0.0102
    fatigueWeight = 0.0024
    injuryWeight = 0.0014
    distancePenalty = Math.max(0, strikeDistance - (mode === 'chase' ? 0.92 : 0.84)) * 0.22
  } else if (prey.kind === 'water-vole') {
    baseChance = 0.06
    skillWeight = 0.0096
    fatigueWeight = 0.0026
    injuryWeight = 0.0015
    distancePenalty = Math.max(0, strikeDistance - (mode === 'chase' ? 1.02 : 0.96)) * 0.2
  }

  return clampChance(
    baseChance +
      getHuntingAbility(cat) * skillWeight +
      (mode === 'chase' && prey.kind !== 'fish' ? 0.05 : 0) +
      getHuntTraitBonus(cat, prey.kind) -
      cat.needs.fatigue * fatigueWeight -
      cat.condition.injury * injuryWeight -
      getPermanentHuntPenalty(cat) * 0.18 -
      distancePenalty,
  )
}

const getLandPreyMissOutcome = (cat: CatState, prey: PreyState, actionId: LandPreyActionId, mode: 'strike' | 'chase'): LandPreyMissOutcome => {
  const profile = LAND_PREY_HUNT_PROFILES[actionId]
  const strikeDistance = getPreyCatchDistance(cat, prey)
  const skillGap = Math.max(0, 58 - getHuntingAbility(cat))
  const distanceOver = Math.max(0, strikeDistance - (mode === 'chase' ? profile.chaseCatchDistance : profile.coilDistance))
  const startledChance = clampProbability((mode === 'chase' ? 0.18 : 0.3) + skillGap * 0.005 + distanceOver * 0.46, 0.14, 0.8)
  return chance(startledChance) ? 'startled-prey' : 'missed-pounce'
}

const spookPrey = (prey: PreyState, cat: CatState, surgeDistance: number, world: SimulationSnapshot): void => {
  const offsetX = prey.position.x - cat.position.x
  const offsetZ = prey.position.z - cat.position.z
  const distance = Math.max(0.0001, Math.hypot(offsetX, offsetZ))
  const awayX = offsetX / distance
  const awayZ = offsetZ / distance
  const tangentWave = Math.sin(performance.now() * 0.003 + prey.motionSeed * 1.7)
  const tangentX = -awayZ * tangentWave * 0.45
  const tangentZ = awayX * tangentWave * 0.45
  const nextX = prey.position.x + (awayX + tangentX) * surgeDistance
  const nextZ = prey.position.z + (awayZ + tangentZ) * surgeDistance
  const maxRadius = prey.kind === 'fish' ? 2.2 : prey.kind === 'frog' ? 3.1 : 3.5

  if (prey.kind === 'frog') {
    const clamped = clampPointToCampRadius(nextX, nextZ, getFrogCampRoamRadius(world))
    prey.position.x = clamped.x
    prey.position.z = clamped.z
    return
  }

  const homeDx = nextX - prey.home.x
  const homeDz = nextZ - prey.home.z
  const homeDistance = Math.hypot(homeDx, homeDz)

  if (homeDistance > maxRadius) {
    prey.position.x = prey.home.x + (homeDx / homeDistance) * maxRadius
    prey.position.z = prey.home.z + (homeDz / homeDistance) * maxRadius
  } else {
    prey.position.x = nextX
    prey.position.z = nextZ
  }

  // A startled fish darts, but never onto the bank.
  if (prey.kind === 'fish') {
    const terrain = getWorldProvider(world).terrain
    if (!terrain.isPointInFishWater(prey.position.x, prey.position.z)) {
      const projected = terrain.projectPointToFishWaterBand(prey.position.x, prey.position.z)
      prey.position.x = projected.x
      prey.position.z = projected.z
    }
  }
}

const resolveFishCatch = (cat: CatState, targetFish: PreyState | undefined, world: SimulationSnapshot): void => {
  if (!targetFish || !targetFish.available) {
    applyNeedDelta(cat.needs, { stress: 3, boredom: -2 })
    cat.recentThought = `${cat.name} watches the ripples but finds no clean strike.`
    return
  }

  const successChance = getHuntSuccessChance(cat, targetFish)
  if (chance(successChance)) {
    improveHuntingAbility(cat, 1.2)
    targetFish.available = false
    targetFish.respawnMs = 36000
    if (cat.needs.hunger > 60) {
      applyNeedDelta(cat.needs, { hunger: FULL_MEAL_HUNGER_DELTA, dirt: FULL_MEAL_DIRT_DELTA, fatigue: 10, boredom: -12, stress: -4 })
    } else {
      cat.carryingPrey = 'fish'
      applyNeedDelta(cat.needs, { fatigue: 8, boredom: -12, stress: -2 })
    }
    cat.recentThought = `${cat.name} lands a fish cleanly.`
    return
  }

  improveHuntingAbility(cat, 0.45)
  spookPrey(targetFish, cat, 1.3, world)
  applyNeedDelta(cat.needs, { fatigue: 10, stress: 7, boredom: -5 })
  cat.recentThought = `${cat.name} misses the fish and lashes the shallows.`
}

export const resolveLandPreyHuntAttempt = (
  cat: CatState,
  targetPrey: PreyState | undefined,
  actionId: LandPreyActionId,
  world: SimulationSnapshot,
  mode: 'strike' | 'chase' = 'strike',
): { caught: boolean; missOutcome: LandPreyMissOutcome } => {
  if (!targetPrey || !targetPrey.available) {
    return { caught: false, missOutcome: null }
  }

  const profile = LAND_PREY_HUNT_PROFILES[actionId]
  const successChance = getHuntSuccessChance(cat, targetPrey, mode)
  if (chance(successChance)) {
    improveHuntingAbility(cat, mode === 'chase' ? profile.successSkillGain * 0.85 : profile.successSkillGain)
    targetPrey.available = false
    targetPrey.respawnMs = profile.respawnMs
    clearPreyReaction(targetPrey)
    if (cat.needs.hunger > 60) {
      applyNeedDelta(cat.needs, { ...profile.successHungryDelta, dirt: FULL_MEAL_DIRT_DELTA })
    } else {
      cat.carryingPrey = profile.preyKind
      applyNeedDelta(cat.needs, profile.successCarryDelta)
    }
    cat.recentThought = `${cat.name} ${mode === 'chase' ? profile.chaseSuccessThought : profile.successThought}`
    return { caught: true, missOutcome: null }
  }

  const missOutcome = getLandPreyMissOutcome(cat, targetPrey, actionId, mode)
  improveHuntingAbility(cat, mode === 'chase' ? profile.failureSkillGain * 0.85 : profile.failureSkillGain)
  setPreyReaction(targetPrey, missOutcome === 'startled-prey' ? 'startled' : 'escaping', cat.id, missOutcome)
  spookPrey(targetPrey, cat, missOutcome === 'startled-prey' ? profile.startleSpookDistance : profile.missSpookDistance, world)
  applyNeedDelta(cat.needs, { fatigue: mode === 'chase' ? 8 : 10, stress: missOutcome === 'startled-prey' ? 8 : 5, boredom: -4 })
  cat.recentThought = `${cat.name} ${missOutcome === 'startled-prey' ? profile.startledThought : profile.missedThought}`
  return { caught: false, missOutcome }
}

const selfActions: ActionDefinition[] = [
  {
    id: 'self-groom',
    label: 'Self Groom',
    category: 'self',
    targetType: 'self',
    durationMs: 3200,
    summary: (context) => getActionText(context.world).selfGroomSummary,
    reason: (context) => `${context.cat.name} wants to settle their coat and nerves.`,
    isAvailable: (context) => context.cat.needs.fatigue < 90,
    score: (context) => context.cat.needs.stress * 0.42 + context.cat.needs.boredom * 0.28 + context.cat.traits.patience * 0.18,
    cooldownMs: 6000,
    onComplete: (context) => {
      applyNeedDelta(context.cat.needs, { stress: -14, boredom: -6 })
    },
  },
  {
    id: 'stretch',
    label: 'Stretch Out',
    category: 'self',
    targetType: 'self',
    durationMs: 2200,
    summary: () => 'arches, flexes, and loosens stiff muscles',
    reason: (context) => `${context.cat.name} needs to work the stiffness out of their limbs.`,
    isAvailable: () => true,
    score: (context) => (context.cat.flags.justSlept ? 40 : 0) + context.cat.needs.fatigue * 0.18 + context.cat.needs.stress * 0.1,
    cooldownMs: 5000,
    onComplete: (context) => {
      context.cat.flags.justSlept = false
      applyNeedDelta(context.cat.needs, { stress: -4, boredom: -3, fatigue: -4 })
    },
  },
  {
    id: 'doze',
    label: 'Doze',
    category: 'self',
    targetType: 'self',
    durationMs: 4800,
    summary: () => 'dozes in place with one ear still on the camp',
    reason: (context) => `${context.cat.name} can feel sleep tugging at them.`,
    isAvailable: (context) => context.cat.needs.fatigue > 35,
    score: (context) => context.cat.needs.fatigue * 0.7 + context.cat.needs.stress * 0.16,
    cooldownMs: 9000,
    onComplete: (context) => {
      context.cat.flags.justSlept = true
      applyNeedDelta(context.cat.needs, { fatigue: -38, stress: -10, boredom: 2 })
    },
  },
  {
    id: 'watch-camp',
    label: 'Watch Camp',
    category: 'self',
    targetType: 'self',
    durationMs: 3600,
    summary: (context) => getActionText(context.world).watchCampSummary,
    reason: (context) => `${context.cat.name} is in a watchful mood.`,
    isAvailable: () => true,
    score: (context) => context.cat.traits.dutifulness * 0.3 + context.cat.needs.boredom * 0.16 + roleBias(context.cat),
    cooldownMs: 5000,
    onComplete: (context) => {
      applyNeedDelta(context.cat.needs, { boredom: -10, stress: -5 })
    },
  },
  {
    id: 'pace',
    label: 'Pace the Camp',
    category: 'self',
    targetType: 'self',
    durationMs: 3000,
    summary: (context) => getActionText(context.world).paceSummary,
    reason: (context) => `${context.cat.name} is too keyed up to stay still.`,
    isAvailable: (context) => context.cat.needs.stress > 18 || averageRelationshipTension(context.cat) > 24,
    score: (context) => context.cat.needs.stress * 0.54 + averageRelationshipTension(context.cat) * 0.22 + context.cat.traits.ambition * 0.1,
    cooldownMs: 7000,
    onComplete: (context) => {
      applyNeedDelta(context.cat.needs, { stress: -6, boredom: -4, fatigue: 8 })
    },
  },
]

const environmentActions: ActionDefinition[] = [
  {
    id: 'sleep-in-nest',
    label: 'Sleep in Nest',
    category: 'environment',
    targetType: 'object',
    targetKinds: ['nest'],
    durationMs: 6800,
    summary: (context) => `curls into ${context.targetObject?.label ?? 'the nest'} and sleeps`,
    reason: (context) => `${context.cat.name} needs the shelter of a nest.`,
    isAvailable: (context) => Boolean(context.targetObject) && context.cat.needs.fatigue > 20,
    score: (context) => {
      const nestEffectiveness = getNestEffectiveness(context.targetObject)
      const nestDegradation = getNestDegradation(context.targetObject)

      return (
        context.cat.needs.fatigue * (0.28 + nestEffectiveness * 0.62) +
        (context.cat.homeObjectId === context.targetObject?.id ? 12 : 0) +
        (context.cat.condition.quarantined ? 16 : 0) +
        context.cat.traits.patience * 0.1 -
        nestDegradation * 14
      )
    },
    cooldownMs: 14000,
    onComplete: (context) => {
      const nestEffectiveness = getNestEffectiveness(context.targetObject)

      wearNest(context.targetObject)
      context.cat.flags.justSlept = true
      context.cat.condition.exposure = clampMeter(context.cat.condition.exposure - 14)
      context.cat.condition.treatment = clampMeter(context.cat.condition.treatment + 6)
      applyNeedDelta(context.cat.needs, { fatigue: -NEST_REST_FATIGUE_RECOVERY * nestEffectiveness, stress: -14, social: 2 })
    },
  },
  {
    id: 'tidy-nest',
    label: 'Tidy Nest',
    category: 'environment',
    targetType: 'object',
    targetKinds: ['nest'],
    durationMs: 3600,
    summary: (context) => `reshapes ${context.targetObject?.label ?? 'the nest'} with moss and paws`,
    reason: (context) => `${context.cat.name} wants their sleeping space set right.`,
    isAvailable: (context) =>
      Boolean(context.targetObject) && context.world.resources.moss > 0 && getNestDegradation(context.targetObject) > 0.15,
    score: (context) => {
      const nestDegradation = getNestDegradation(context.targetObject)

      return (
        nestDegradation * 58 +
        nestUpkeepBias(context.cat) +
        context.cat.needs.stress * 0.16 +
        context.cat.needs.boredom * 0.08 +
        (context.cat.homeObjectId === context.targetObject?.id ? 10 : 0) +
        (context.world.resources.moss > 0 ? 8 : 0)
      )
    },
    cooldownMs: 12000,
    onComplete: (context) => {
      if (context.targetObject?.kind === 'nest' && context.world.resources.moss > 0) {
        context.world.resources.moss -= 1
        restoreNest(context.targetObject)
        applyNeedDelta(context.cat.needs, { stress: -10, boredom: -4 })
        return
      }

      applyNeedDelta(context.cat.needs, { stress: -7, boredom: -3 })
    },
  },
  {
    id: 'drink-water',
    label: 'Drink Water',
    category: 'environment',
    targetType: 'object',
    targetKinds: ['water'],
    durationMs: 2600,
    summary: (context) => getActionText(context.world).drinkWaterSummary,
    reason: (context) => getActionText(context.world).drinkWaterReason(context.cat),
    isAvailable: (context) => Boolean(context.targetObject),
    score: (context) => context.cat.needs.thirst * 0.96 + context.cat.needs.stress * 0.06,
    cooldownMs: 5000,
    onComplete: (context) => {
      applyNeedDelta(context.cat.needs, { thirst: -32, stress: -3 })
    },
  },
  {
    id: 'make-dirt',
    label: 'Make Dirt',
    category: 'environment',
    targetType: 'object',
    targetKinds: ['dirtplace'],
    durationMs: 2600,
    summary: () => 'slips into the dirtplace, scratches a hollow, and covers it after',
    reason: (context) => `${context.cat.name} needs the dirtplace and wants to keep the camp clean.`,
    isAvailable: (context) => Boolean(context.targetObject) && context.cat.needs.dirt > 16,
    score: (context) =>
      context.cat.needs.dirt * 1.08 +
      context.cat.needs.stress * 0.08 +
      (context.cat.needs.dirt > 72 ? 18 : 0) +
      context.cat.traits.dutifulness * 0.08,
    cooldownMs: 6000,
    onComplete: (context) => {
      applyNeedDelta(context.cat.needs, { dirt: -94, stress: -6, boredom: -2 })
      context.cat.recentThought = `${context.cat.name} uses the dirtplace and covers it neatly.`
    },
  },
  {
    id: 'fish-from-bank',
    label: 'Fish From Bank',
    category: 'environment',
    targetType: 'object',
    targetKinds: ['water'],
    durationMs: 4200,
    summary: (context) => getActionText(context.world).fishFromBankSummary,
    reason: (context) => getActionText(context.world).fishFromBankReason(context.cat),
    isAvailable: (context) =>
      Boolean(context.targetObject) &&
      clanFishesByTradition(context.world) &&
      context.cat.needs.fatigue < 85 &&
      findNearestAvailableFish(context.world, context.targetObject!.position.x, context.targetObject!.position.z) !== undefined,
    score: (context) => {
      if (!context.targetObject) {
        return 0
      }

      const nearbyFish = findNearestAvailableFish(context.world, context.targetObject.position.x, context.targetObject.position.z)
      return nearbyFish ? context.cat.needs.hunger * 0.72 + hunterBias(context.cat) * 0.28 + 14 : 0
    },
    cooldownMs: 9500,
    onComplete: (context) => {
      const targetFish = context.targetObject
        ? findNearestAvailableFish(context.world, context.targetObject.position.x, context.targetObject.position.z)
        : undefined
      resolveFishCatch(context.cat, targetFish, context.world)
    },
  },
  {
    id: 'scratch-tree',
    label: 'Scratch Bark',
    category: 'environment',
    targetType: 'object',
    targetKinds: ['tree', 'log'],
    durationMs: 3400,
    summary: (context) => `rakes claws down ${context.targetObject?.label ?? 'the bark'} and leaves scent`,
    reason: (context) => `${context.cat.name} wants to work energy out through their claws.`,
    isAvailable: (context) => Boolean(context.targetObject),
    score: (context) =>
      playDrive(context.cat) * 0.54 +
      context.cat.traits.playfulness * 0.16 +
      context.cat.traits.aggression * 0.14 +
      context.cat.traits.boldness * 0.1,
    cooldownMs: 8000,
    onComplete: (context) => {
      applyNeedDelta(context.cat.needs, { boredom: -16, stress: -6, fatigue: 4 })
    },
  },
  {
    id: 'relax-riverside',
    label: (context) => getActionText(context.world).relaxLabel,
    category: 'environment',
    targetType: 'object',
    targetKinds: ['log', 'lookout-rock', 'water'],
    durationMs: 4200,
    summary: (context) => getActionText(context.world).relaxSummary(context.targetObject?.label),
    reason: (context) => getActionText(context.world).relaxReason(context.cat),
    // A rubbish heap shares the rock kind but is no place to rest.
    isAvailable: (context) => Boolean(context.targetObject) && context.targetObject?.rockVariant !== 'rubbish-heap',
    score: (context) => context.cat.needs.boredom * 0.28 + context.cat.needs.fatigue * 0.34 + context.cat.traits.patience * 0.16,
    cooldownMs: 7000,
    onComplete: (context) => {
      applyNeedDelta(context.cat.needs, { boredom: -8, stress: -8, fatigue: -12 })
    },
  },
  {
    id: 'refresh-home-nest',
    label: 'Refresh Home Nest',
    category: 'environment',
    targetType: 'object',
    targetKinds: ['moss-pile'],
    durationMs: 3600,
    summary: (context) => getActionText(context.world).refreshHomeNestSummary,
    reason: (context) => getActionText(context.world).refreshHomeNestReason(context.cat),
    isAvailable: (context) => {
      const homeNest = findHomeNest(context.cat, context.world)
      return Boolean(context.targetObject) && Boolean(homeNest) && getNestDegradation(homeNest) > 0.1
    },
    score: (context) => {
      const homeNest = findHomeNest(context.cat, context.world)
      const nestDegradation = getNestDegradation(homeNest)
      const mossShortage = context.world.resources.moss === 0 ? 24 : context.world.resources.moss < 2 ? 10 : -6

      return (
        nestDegradation * 54 +
        nestUpkeepBias(context.cat) +
        context.cat.needs.stress * 0.18 +
        context.cat.needs.fatigue * 0.08 +
        mossShortage
      )
    },
    cooldownMs: 14000,
    onComplete: (context) => {
      context.world.resources.moss = Math.min(20, context.world.resources.moss + 2)
      applyNeedDelta(context.cat.needs, { boredom: -8, stress: -3, fatigue: 4 })
    },
    nextAction: (context) => {
      const homeNest = findHomeNest(context.cat, context.world)
      if (!homeNest) {
        return null
      }

      return buildSequencedAction('tidy-nest', context.cat, context.world, { targetObject: homeNest })
    },
  },
  {
    id: 'gather-moss',
    label: 'Gather Moss',
    category: 'environment',
    targetType: 'object',
    targetKinds: ['moss-pile'],
    durationMs: 3400,
    summary: (context) => getActionText(context.world).gatherMossSummary,
    reason: (context) => getActionText(context.world).gatherMossReason(context.cat),
    isAvailable: (context) => Boolean(context.targetObject) && context.world.resources.moss < 18,
    score: (context) =>
      (18 - context.world.resources.moss) * 2.8 +
      context.cat.traits.dutifulness * 0.24 +
      context.cat.needs.boredom * 0.14,
    cooldownMs: 9000,
    onComplete: (context) => {
      context.world.resources.moss = Math.min(20, context.world.resources.moss + 3)
      applyNeedDelta(context.cat.needs, { boredom: -9, stress: -4, fatigue: 5 })
    },
  },
  {
    id: 'gather-herb',
    label: 'Gather Herb',
    category: 'environment',
    targetType: 'object',
    targetKinds: ['herb-patch'],
    durationMs: 4200,
    summary: (context) => {
      const herb = getPatchHerbType(context.targetObject)
      return herb
        ? `collects ${HERB_METADATA[herb].label.toLowerCase()} from ${context.targetObject?.label ?? 'the patch'} for the medicine den`
        : 'checks the herb patch'
    },
    reason: (context) => {
      const herb = getPatchHerbType(context.targetObject)
      return getActionText(context.world).gatherHerbReason(context.cat, herb ? HERB_METADATA[herb].label.toLowerCase() : null)
    },
    isAvailable: (context) => {
      const herb = getPatchHerbType(context.targetObject)
      if (!herb) {
        return false
      }

      const herbUrgency = getHerbGatherUrgency(context.world, herb)
      const supportAvailable = canSupportMedicineWork(context.cat, context.world)

      return (
        context.cat.needs.fatigue < 84 &&
        isHerbPatchReady(context.targetObject) &&
        getHerbSupply(context.world, herb) < HERB_METADATA[herb].storageLimit &&
        (context.cat.role === 'medicine-cat' || (supportAvailable && herbUrgency > 48))
      )
    },
    score: (context) => {
      const herb = getPatchHerbType(context.targetObject)
      if (!herb) {
        return 0
      }

      const herbUrgency = getHerbGatherUrgency(context.world, herb)
      const resourcePressure = getMedicineResourcePressure(context.world)
      return (
        herbUrgency +
        (context.cat.role === 'medicine-cat' ? 24 : resourcePressure.supportGatheringActive ? 10 : 0) +
        context.cat.traits.dutifulness * 0.16 +
        context.cat.traits.patience * 0.08
      )
    },
    cooldownMs: 14000,
    onComplete: (context) => {
      const herb = getPatchHerbType(context.targetObject)
      if (!herb) {
        return
      }

      if (!isHerbPatchReady(context.targetObject)) {
        context.cat.recentThought = getActionText(context.world).patchRegrowingThought(context.cat, HERB_METADATA[herb].label.toLowerCase())
        return
      }

      const gathered = addHerbSupply(context.world, herb, HERB_METADATA[herb].gatherAmount)
      applyNeedDelta(context.cat.needs, { boredom: -8, stress: -4, fatigue: 6 })
      if (gathered > 0) {
        startHerbPatchRegrowth(context.targetObject)
        context.cat.recentThought = getActionText(context.world).gatheredHerbThought(context.cat, HERB_METADATA[herb].label.toLowerCase())
        return
      }

      context.cat.recentThought = getActionText(context.world).missedHerbGatherThought(context.cat, HERB_METADATA[herb].label.toLowerCase())
    },
  },
  {
    id: 'ready-medicine-den',
    label: 'Ready Medicine Den',
    category: 'environment',
    targetType: 'object',
    targetKinds: ['herb-cache'],
    durationMs: 3800,
    summary: () => 'sorts usable herbs and carries that order back toward the medicine den',
    reason: (context) => `${context.cat.name} wants the herb stores and den ready before the next sick cat needs them.`,
    isAvailable: (context) => context.targetObject?.id === 'herb-cache' && canSupportMedicineWork(context.cat, context.world),
    score: (context) => {
      const resourcePressure = getMedicineResourcePressure(context.world)
      return resourcePressure.denPreparationPressure + (context.cat.role === 'medicine-cat' ? 26 : 8) + context.cat.traits.dutifulness * 0.1
    },
    cooldownMs: 15000,
    onComplete: (context) => {
      applyNeedDelta(context.cat.needs, { boredom: -8, stress: -5 })
      context.cat.condition.treatment = clampMeter(context.cat.condition.treatment + 2)
    },
    nextAction: (context) => {
      const medicineDen = findObject(context.world, 'medicine-den')
      if (!medicineDen) {
        return null
      }

      return buildSequencedAction('inspect-medicine-den', context.cat, context.world, { targetObject: medicineDen })
    },
  },
  {
    id: 'sort-herbs',
    label: 'Sort Herbs',
    category: 'environment',
    targetType: 'object',
    targetKinds: ['herb-cache'],
    durationMs: 3600,
    summary: () => 'checks herb bundles, dries what can be saved, and straightens the cache',
    reason: (context) => `${context.cat.name} turns to the herb stores to keep the den prepared.`,
    isAvailable: (context) => context.targetObject?.id === 'herb-cache' && canSupportMedicineWork(context.cat, context.world),
    score: (context) => {
      const resourcePressure = getMedicineResourcePressure(context.world)
      return resourcePressure.denPreparationPressure * 0.88 + (context.cat.role === 'medicine-cat' ? 28 : 7) + context.cat.traits.dutifulness * 0.12
    },
    cooldownMs: 12000,
    onComplete: (context) => {
      applyNeedDelta(context.cat.needs, { boredom: -7, stress: -6 })
      context.cat.condition.treatment = clampMeter(context.cat.condition.treatment + 1)
    },
  },
  {
    id: 'practice-pounce',
    label: 'Practice Pounce',
    category: 'environment',
    targetType: 'object',
    targetKinds: ['training-hollow'],
    durationMs: 4200,
    summary: (context) => getActionText(context.world).practicePounceSummary,
    reason: (context) => `${context.cat.name} wants to work restless energy into sharper movement.`,
    isAvailable: (context) => Boolean(context.targetObject) && context.cat.needs.fatigue < 82,
    score: (context) =>
      playDrive(context.cat) * 0.46 +
      hunterBias(context.cat) * 0.18 +
      (100 - context.cat.skills.hunting) * 0.14 +
      context.cat.traits.playfulness * 0.18 +
      context.cat.traits.boldness * 0.12,
    cooldownMs: 11000,
    onComplete: (context) => {
      applyNeedDelta(context.cat.needs, { boredom: -18, fatigue: 12, stress: -3 })
      const gain = improveHuntingAbility(context.cat, 2.4)
      context.cat.recentThought =
        gain >= 1.4
          ? `${context.cat.name} sharpens their stalking and pounce timing in the hollow.`
          : `${context.cat.name} works through another neat pounce sequence.`
      if (chance(0.08)) {
        applyInjury(context.cat, 5, {
          type: 'sore-paw',
          label: 'sore paw from an awkward landing',
          sourceActionId: 'practice-pounce',
        })
        context.cat.recentThought = `${context.cat.name} lands awkwardly and comes away with a sore paw.`
      }
    },
  },
  {
    id: 'sun-on-stone',
    label: 'Warm on Stone',
    category: 'environment',
    targetType: 'object',
    targetKinds: ['sunning-stone'],
    durationMs: 4000,
    summary: (context) => getActionText(context.world).sunOnStoneSummary,
    reason: (context) => getActionText(context.world).sunOnStoneReason(context.cat),
    isAvailable: (context) => Boolean(context.targetObject),
    score: (context) =>
      context.cat.needs.fatigue * 0.24 +
      context.cat.needs.stress * 0.32 +
      (context.cat.condition.illnessType === 'whitecough' ? 16 : context.cat.condition.illnessType === 'fever' ? 10 : 0) +
      context.cat.needs.boredom * 0.16 +
      context.cat.traits.patience * 0.18,
    cooldownMs: 9000,
    onComplete: (context) => {
      context.cat.condition.exposure = clampMeter(context.cat.condition.exposure - 18)
      context.cat.condition.treatment = clampMeter(context.cat.condition.treatment + 4)
      applyNeedDelta(context.cat.needs, { fatigue: -16, stress: -12, boredom: -4 })
    },
  },
  {
    id: 'visit-fresh-kill',
    label: 'Visit Fresh-kill Pile',
    category: 'environment',
    targetType: 'object',
    targetKinds: ['fresh-kill-pile'],
    durationMs: 3200,
    summary: (context) =>
      context.cat.carryingPrey
        ? `lays a ${context.cat.carryingPrey.replace('-', ' ')} on the fresh-kill pile`
        : 'eats from the fresh-kill pile',
    reason: (context) =>
      context.cat.carryingPrey
        ? `${context.cat.name} wants to return prey to camp.`
        : `${context.cat.name} heads for shared prey.`,
    isAvailable: (context) => Boolean(context.targetObject) && (context.cat.carryingPrey !== null || context.world.resources.freshKill > 0),
    score: (context) =>
      context.cat.carryingPrey !== null
        ? 120
        : context.world.resources.freshKill > 0
          ? context.cat.needs.hunger * 0.82 + 8
          : 0,
    cooldownMs: 5000,
    onComplete: (context) => {
      if (context.cat.carryingPrey) {
        context.world.resources.freshKill += 1
        context.cat.carryingPrey = null
        applyNeedDelta(context.cat.needs, { stress: -3, boredom: -4 })
        return
      }

      if (context.world.resources.freshKill > 0) {
        context.world.resources.freshKill -= 1
        applyNeedDelta(context.cat.needs, { hunger: FULL_MEAL_HUNGER_DELTA, dirt: FULL_MEAL_DIRT_DELTA, stress: -6, boredom: -2 })
      }
    },
  },
  {
    id: 'inspect-medicine-den',
    label: 'Seek Medicine Den',
    category: 'environment',
    targetType: 'object',
    targetKinds: ['medicine-den'],
    durationMs: 3600,
    summary: () => 'slips toward the medicine den for rest and treatment',
    reason: (context) => `${context.cat.name} needs quieter ground and treatment.`,
    isAvailable: (context) =>
      Boolean(context.targetObject) &&
      (context.cat.condition.illness > 18 ||
        context.cat.condition.injury > 18 ||
        context.cat.condition.quarantined ||
        context.cat.condition.diagnosed ||
        context.cat.needs.stress > 42),
    score: (context) =>
      context.cat.condition.illness * 0.38 +
      context.cat.condition.injury * 0.42 +
      (context.cat.condition.quarantined ? 8 : 0) +
      (context.cat.condition.diagnosed ? 5 : 0) +
      context.cat.needs.stress * 0.12,
    cooldownMs: 10000,
    onComplete: (context) => {
      const remedy = selectRemedy(context.cat, context.world) ?? 'rest'
      setCarePlan(context.cat, remedy)
      const supplyBoost = spendRemedySupply(context.world, remedy) ? (remedy === 'moss' ? 6 : 8) : 0

      applyTreatment(context.cat, 12 + supplyBoost, remedy)
      applyNeedDelta(context.cat.needs, { stress: -10, fatigue: -12 })
      context.cat.recentThought = `${context.cat.name} settles into the medicine den for ${describeRemedy(remedy)}.`
    },
  },
  {
    id: 'scent-mark',
    label: (context) => getActionText(context.world).scentMarkLabel,
    category: 'environment',
    targetType: 'object',
    targetKinds: ['reed-marker'],
    durationMs: 3000,
    summary: (context) => getActionText(context.world).scentMarkSummary,
    reason: (context) => getActionText(context.world).scentMarkReason(context.cat),
    isAvailable: (context) => Boolean(context.targetObject),
    score: (context) => context.cat.traits.dutifulness * 0.28 + context.cat.traits.aggression * 0.14 + averageRelationshipTension(context.cat) * 0.16,
    cooldownMs: 9000,
    onComplete: (context) => {
      applyNeedDelta(context.cat.needs, { boredom: -7, stress: -4, fatigue: 3 })
    },
  },
]

const markerActions: ActionDefinition[] = [
  {
    id: 'pay-respects',
    label: 'Pay Respects',
    category: 'social',
    targetType: 'marker',
    durationMs: 4200,
    summary: (context) => `sits beside ${context.targetMarker?.catName ?? 'the monument'} in quiet respect`,
    reason: (context) => `${context.cat.name} pauses at ${context.targetMarker?.catName ?? 'the monument'} to pay their respects.`,
    isAvailable: (context) => Boolean(context.targetMarker) && context.targetMarker?.catId !== context.cat.id,
    score: (context) => {
      if (!context.targetMarker) {
        return 0
      }

      const relationship = relationshipWith(context.cat, context.targetMarker.catId)
      const affection = relationship ? Math.max(0, relationship.affection) : 0
      const respect = relationship ? Math.max(0, relationship.respect) : 0
      return Math.max(10, affection * 0.18 + respect * 0.24 + context.cat.needs.stress * 0.14 + context.cat.needs.social * 0.08 - context.cat.needs.fatigue * 0.05)
    },
    cooldownMs: 36000,
    onComplete: (context) => {
      if (!context.targetMarker) {
        return
      }

      applyNeedDelta(context.cat.needs, { stress: -9, social: -6, boredom: -4, fatigue: 2 })
      const relationship = relationshipWith(context.cat, context.targetMarker.catId)
      if (relationship) {
        applyRelationshipDelta(relationship, { affection: 2, respect: 4, tension: -2 }, `${context.cat.name} paid respects at their monument.`)
      }
      context.cat.recentThought = `sits quietly at ${context.targetMarker.catName}'s monument.`
    },
  },
]

const socialActions: ActionDefinition[] = [
  {
    id: 'check-on-clanmate',
    label: 'Check On Clanmate',
    category: 'social',
    targetType: 'cat',
    durationMs: 3000,
    summary: (context) => `pads close to ${context.targetCat?.name ?? 'a Clanmate'} and takes stock before deciding what they need`,
    reason: (context) => `${context.cat.name} wants to judge whether a Clanmate needs comfort, treatment, or just company.`,
    isAvailable: (context) => {
      if (!context.targetCat) {
        return false
      }

      const relationship = relationshipWith(context.cat, context.targetCat.id)
      return relationship.trust > 4 && (context.targetCat.needs.stress > 28 || hasCondition(context.targetCat) || relationship.affection > 20)
    },
    score: (context) => {
      if (!context.targetCat) {
        return 0
      }

      const relationship = relationshipWith(context.cat, context.targetCat.id)
      const careNeed = getMedicineCarePriority(context.targetCat, context.world)
      return (
        careNeed.total * 0.52 +
        relationship.trust * 0.18 +
        context.cat.traits.compassion * 0.18 +
        socialUrgency(context.cat) * 0.08 +
        (context.cat.role === 'medicine-cat' ? 18 : 0)
      )
    },
    cooldownMs: 11000,
    onComplete: (context) => {
      if (!context.targetCat) {
        return
      }

      applyNeedDelta(context.cat.needs, { social: -6, stress: -3 })
      applyNeedDelta(context.targetCat.needs, { stress: -5, social: -4 })
      applyRelationshipDelta(relationshipWith(context.cat, context.targetCat.id), { trust: 3, affection: 2, tension: -2 }, `${context.cat.name} checked on them.`)
      applyRelationshipDelta(relationshipWith(context.targetCat, context.cat.id), { trust: 4, affection: 3, tension: -2 }, `${context.cat.name} checked on them.`)
    },
    nextAction: (context) => {
      if (!context.targetCat) {
        return null
      }

      if (hasCondition(context.targetCat)) {
        if (context.cat.role === 'medicine-cat' && !context.targetCat.condition.diagnosed) {
          return buildSequencedAction('diagnose-clanmate', context.cat, context.world, { targetCat: context.targetCat })
        }

        return buildSequencedAction('treat-clanmate', context.cat, context.world, { targetCat: context.targetCat })
      }

      if (context.targetCat.needs.stress > 40) {
        return buildSequencedAction('comfort', context.cat, context.world, { targetCat: context.targetCat })
      }

      if (relationshipWith(context.cat, context.targetCat.id).affection > 26) {
        return buildSequencedAction('share-tongues', context.cat, context.world, { targetCat: context.targetCat })
      }

      return null
    },
  },
  {
    id: 'friendly-groom',
    label: 'Friendly Groom',
    category: 'social',
    targetType: 'cat',
    durationMs: 3600,
    summary: (context) => `grooms ${context.targetCat?.name ?? 'a Clanmate'} in a calm, familiar rhythm`,
    reason: (context) => `${context.cat.name} wants a steadier, kinder exchange.`,
    isAvailable: (context) => {
      if (!context.targetCat) {
        return false
      }
      const relationship = relationshipWith(context.cat, context.targetCat.id)
      return relationship.affection > 10 && relationship.tension < 60
    },
    score: (context) => {
      if (!context.targetCat) {
        return 0
      }
      const relationship = relationshipWith(context.cat, context.targetCat.id)
      return (
        socialUrgency(context.cat) * 0.68 +
        relationship.affection * 0.3 +
        relationship.trust * 0.16 +
        context.cat.traits.compassion * 0.1 +
        context.cat.traits.sociability * 0.12
      )
    },
    cooldownMs: 7000,
    onComplete: (context) => {
      if (!context.targetCat) {
        return
      }
      applyNeedDelta(context.cat.needs, { social: -18, stress: -5, boredom: -5 })
      applyNeedDelta(context.targetCat.needs, { social: -12, stress: -4 })
      applyRelationshipDelta(relationshipWith(context.cat, context.targetCat.id), { affection: 8, trust: 6, tension: -5 }, `${context.cat.name} groomed them.`)
      applyRelationshipDelta(relationshipWith(context.targetCat, context.cat.id), { affection: 6, trust: 5, tension: -4 }, `${context.cat.name} groomed them.`)
    },
  },
  {
    id: 'share-tongues',
    label: 'Share Tongues',
    category: 'social',
    targetType: 'cat',
    durationMs: 4200,
    summary: (context) => `settles beside ${context.targetCat?.name ?? 'a Clanmate'} for quiet talk`,
    reason: (context) => `${context.cat.name} wants a private, close exchange.`,
    isAvailable: (context) => {
      if (!context.targetCat) {
        return false
      }
      const relationship = relationshipWith(context.cat, context.targetCat.id)
      return relationship.affection > 30 && relationship.trust > 15 && relationship.tension < 45
    },
    score: (context) => {
      if (!context.targetCat) {
        return 0
      }
      const relationship = relationshipWith(context.cat, context.targetCat.id)
      return socialUrgency(context.cat) * 0.72 + relationship.affection * 0.34 + context.cat.traits.sociability * 0.18 + relationship.trust * 0.1
    },
    cooldownMs: 9000,
    onComplete: (context) => {
      if (!context.targetCat) {
        return
      }
      applyNeedDelta(context.cat.needs, { social: -20, boredom: -4, stress: -6 })
      applyNeedDelta(context.targetCat.needs, { social: -14, stress: -5 })
      applyRelationshipDelta(relationshipWith(context.cat, context.targetCat.id), { affection: 6, trust: 8, respect: 2, tension: -4 }, `${context.cat.name} shared tongues with them.`)
      applyRelationshipDelta(relationshipWith(context.targetCat, context.cat.id), { affection: 5, trust: 7, respect: 2, tension: -3 }, `${context.cat.name} shared tongues with them.`)
    },
  },
  {
    id: 'have-kits',
    label: 'Have Kits',
    category: 'social',
    targetType: 'cat',
    durationMs: 4800,
    summary: (context) => `chooses a private, committed moment with ${context.targetCat?.name ?? 'a Clanmate'} in hopes of starting a litter`,
    reason: (context) => `${context.cat.name} and ${context.targetCat?.name ?? 'their Clanmate'} are close enough to choose kits together.`,
    isAvailable: (context) => {
      if (!context.targetCat) {
        return false
      }

      return getBirthPairEligibility(context.cat, context.targetCat).ok
    },
    score: (context) => {
      if (!context.targetCat) {
        return 0
      }

      const eligibility = getBirthPairEligibility(context.cat, context.targetCat)
      if (!eligibility.ok) {
        return 0
      }

      const strainPenalty =
        context.cat.needs.hunger * 0.18 +
        context.cat.needs.thirst * 0.16 +
        context.cat.needs.fatigue * 0.2 +
        context.cat.needs.stress * 0.22 +
        context.targetCat.needs.stress * 0.12

      return Math.max(18, eligibility.bondScore * 0.24 + context.cat.traits.compassion * 0.12 + context.cat.traits.sociability * 0.08 - strainPenalty)
    },
    cooldownMs: 45000,
    onComplete: (context) => {
      if (!context.targetCat) {
        return
      }

      const eligibility = getBirthPairEligibility(context.cat, context.targetCat)
      if (!eligibility.ok || !eligibility.female || !eligibility.male) {
        return
      }

      const { female, male } = eligibility
      female.lifecycle.pregnancy = {
        mateId: male.id,
        conceivedMoon: female.lifecycle.moonAge,
        dueMoon: female.lifecycle.moonAge + PREGNANCY_DURATION_MOONS,
        litterSizeHint: chooseLitterSizeHint(),
      }

      female.family.mateIds = Array.from(new Set([...female.family.mateIds, male.id]))
      male.family.mateIds = Array.from(new Set([...male.family.mateIds, female.id]))

      const femaleRelationship = relationshipWith(female, male.id)
      const maleRelationship = relationshipWith(male, female.id)
      if (!femaleRelationship.tags.includes('mate')) {
        femaleRelationship.tags.push('mate')
      }
      if (!maleRelationship.tags.includes('mate')) {
        maleRelationship.tags.push('mate')
      }

      applyNeedDelta(female.needs, { social: -18, stress: -8, fatigue: 4 })
      applyNeedDelta(male.needs, { social: -14, stress: -6, fatigue: 3 })
      applyRelationshipDelta(femaleRelationship, { affection: 10, trust: 8, respect: 4, tension: -4 }, `${female.name} chose kits with ${male.name}.`)
      applyRelationshipDelta(maleRelationship, { affection: 10, trust: 8, respect: 4, tension: -4 }, `${male.name} chose kits with ${female.name}.`)
      female.recentThought = `${female.name} is keeping the thought of kits close to her chest.`
      male.recentThought = `${male.name} is thinking about the family he may be starting with ${female.name}.`
    },
  },
  {
    id: 'rub-flanks',
    label: 'Rub Flanks',
    category: 'social',
    targetType: 'cat',
    durationMs: 2400,
    summary: (context) => `presses flank to ${context.targetCat?.name ?? 'a Clanmate'} in passing`,
    reason: (context) => `${context.cat.name} wants a quick sign of familiarity.`,
    isAvailable: (context) => {
      if (!context.targetCat) {
        return false
      }
      const relationship = relationshipWith(context.cat, context.targetCat.id)
      return relationship.affection > 18 && relationship.tension < 50
    },
    score: (context) => {
      if (!context.targetCat) {
        return 0
      }
      const relationship = relationshipWith(context.cat, context.targetCat.id)
      return socialUrgency(context.cat) * 0.5 + relationship.affection * 0.28 + context.cat.traits.boldness * 0.1 + context.cat.traits.sociability * 0.12
    },
    cooldownMs: 5000,
    onComplete: (context) => {
      if (!context.targetCat) {
        return
      }
      applyNeedDelta(context.cat.needs, { social: -10, stress: -4 })
      applyNeedDelta(context.targetCat.needs, { social: -6 })
      applyRelationshipDelta(relationshipWith(context.cat, context.targetCat.id), { affection: 5, trust: 3, tension: -2 }, `${context.cat.name} brushed flanks with them.`)
      applyRelationshipDelta(relationshipWith(context.targetCat, context.cat.id), { affection: 4, trust: 3, tension: -2 }, `${context.cat.name} brushed flanks with them.`)
    },
  },
  {
    id: 'play-wrestle',
    label: 'Play Wrestle',
    category: 'social',
    targetType: 'cat',
    durationMs: 4200,
    summary: (context) => `batters playfully at ${context.targetCat?.name ?? 'a Clanmate'} in a loose spar`,
    reason: (context) => `${context.cat.name} wants movement, play, and company all at once.`,
    isAvailable: (context) => {
      if (!context.targetCat) {
        return false
      }
      const relationship = relationshipWith(context.cat, context.targetCat.id)
      return context.cat.traits.playfulness > 45 && context.cat.needs.fatigue < 70 && relationship.affection > 8 && relationship.tension < 56
    },
    score: (context) => {
      if (!context.targetCat) {
        return 0
      }
      const relationship = relationshipWith(context.cat, context.targetCat.id)
      return playDrive(context.cat) * 0.46 + socialUrgency(context.cat) * 0.22 + context.cat.traits.playfulness * 0.26 + relationship.affection * 0.12
    },
    cooldownMs: 9000,
    onComplete: (context) => {
      if (!context.targetCat) {
        return
      }
      applyNeedDelta(context.cat.needs, { boredom: -16, social: -12, fatigue: 14, stress: -4 })
      applyNeedDelta(context.targetCat.needs, { boredom: -10, social: -10, fatigue: 12 })
      applyRelationshipDelta(relationshipWith(context.cat, context.targetCat.id), { affection: 4, trust: 2, tension: 2 }, `${context.cat.name} wrestled them in play.`)
      applyRelationshipDelta(relationshipWith(context.targetCat, context.cat.id), { affection: 4, trust: 2, tension: 2 }, `${context.cat.name} wrestled them in play.`)
    },
  },
  {
    id: 'diagnose-clanmate',
    label: 'Diagnose Clanmate',
    category: 'social',
    targetType: 'cat',
    durationMs: 3400,
    summary: (context) => `checks ${context.targetCat?.name ?? 'a Clanmate'} for cough, fever, strain, or chill`,
    reason: (context) => `${context.cat.name} wants a clearer read on a Clanmate's condition before treating them.`,
    isAvailable: (context) => {
      if (!context.targetCat) {
        return false
      }

      return context.cat.role === 'medicine-cat' && hasCondition(context.targetCat)
    },
    score: (context) => {
      if (!context.targetCat) {
        return 0
      }

      const relationship = relationshipWith(context.cat, context.targetCat.id)
      const carePriority = getMedicineCarePriority(context.targetCat, context.world)
      return carePriority.diagnosisPressure * 0.86 + carePriority.stabilizationPressure * 0.18 + relationship.trust * 0.12 + 10 + context.cat.traits.compassion * 0.14
    },
    cooldownMs: 9000,
    onComplete: (context) => {
      if (!context.targetCat) {
        return
      }

      const remedy = selectRemedy(context.targetCat, context.world) ?? 'rest'
      setCarePlan(context.targetCat, remedy)
      context.targetCat.condition.treatment = clampMeter(context.targetCat.condition.treatment + 3)
      applyNeedDelta(context.cat.needs, { stress: -4, boredom: -2 })
      applyNeedDelta(context.targetCat.needs, { stress: -8, social: -3 })
      applyRelationshipDelta(relationshipWith(context.cat, context.targetCat.id), { trust: 5, respect: 4, tension: -3 }, `${context.cat.name} examined them carefully.`)
      applyRelationshipDelta(relationshipWith(context.targetCat, context.cat.id), { trust: 8, respect: 4, tension: -4 }, `${context.cat.name} examined them and prescribed ${describeRemedy(remedy)}.`)
      context.targetCat.recentThought = `${context.cat.name} prescribes ${describeRemedy(remedy)}.`
    },
  },
  {
    id: 'treat-clanmate',
    label: 'Treat Clanmate',
    category: 'social',
    targetType: 'cat',
    durationMs: 4200,
    summary: (context) => `checks ${context.targetCat?.name ?? 'a Clanmate'} over and settles them for treatment`,
    reason: (context) => `${context.cat.name} turns toward care instead of patrol or quarrel.`,
    isAvailable: (context) => {
      if (!context.targetCat) {
        return false
      }

      return (
        hasCondition(context.targetCat) &&
        (context.cat.role === 'medicine-cat' || (context.cat.traits.compassion > 74 && context.targetCat.condition.illness < 18)) &&
        (context.targetCat.condition.diagnosed || context.cat.role === 'medicine-cat')
      )
    },
    score: (context) => {
      if (!context.targetCat) {
        return 0
      }

      const relationship = relationshipWith(context.cat, context.targetCat.id)
      const carePriority = getMedicineCarePriority(context.targetCat, context.world)
      return carePriority.treatmentPressure * 0.82 + carePriority.stabilizationPressure * 0.24 + relationship.trust * 0.14 + (context.cat.role === 'medicine-cat' ? 16 : 0) + context.cat.traits.compassion * 0.18
    },
    cooldownMs: 10000,
    onComplete: (context) => {
      if (!context.targetCat) {
        return
      }

      const remedy = context.targetCat.condition.remedy ?? selectRemedy(context.targetCat, context.world) ?? 'rest'
      setCarePlan(context.targetCat, remedy)
      const supplyBoost = spendRemedySupply(context.world, remedy) ? (remedy === 'moss' ? 8 : 10) : 0

      applyTreatment(context.targetCat, 10 + supplyBoost + (context.cat.role === 'medicine-cat' ? 4 : 0), remedy)
      applyNeedDelta(context.cat.needs, { social: -8, stress: -4, boredom: -3 })
      applyNeedDelta(context.targetCat.needs, { stress: -12, social: -10 })
      applyRelationshipDelta(relationshipWith(context.cat, context.targetCat.id), { affection: 4, trust: 8, respect: 5, tension: -5 }, `${context.cat.name} treated them.`)
      applyRelationshipDelta(relationshipWith(context.targetCat, context.cat.id), { affection: 6, trust: 10, respect: 4, tension: -6 }, `${context.cat.name} treated them.`)
      context.targetCat.recentThought = `${context.cat.name} treats them with ${describeRemedy(remedy)}.`
    },
  },
  {
    id: 'comfort',
    label: 'Comfort',
    category: 'social',
    targetType: 'cat',
    durationMs: 3200,
    summary: (context) => `settles beside ${context.targetCat?.name ?? 'a Clanmate'} to steady them`,
    reason: (context) => `${context.cat.name} notices another cat is frayed and wants to help.`,
    isAvailable: (context) => {
      if (!context.targetCat) {
        return false
      }
      const relationship = relationshipWith(context.cat, context.targetCat.id)
      return context.cat.traits.compassion > 55 && relationship.trust > 5 && (context.targetCat.needs.stress > 40 || context.targetCat.condition.illness > 15 || context.targetCat.condition.injury > 15)
    },
    score: (context) => {
      if (!context.targetCat) {
        return 0
      }
      const relationship = relationshipWith(context.cat, context.targetCat.id)
      const careNeed = getMedicineCarePriority(context.targetCat, context.world)
      return careNeed.total * 0.34 + (careNeed.needsComfort ? 12 : 0) + context.cat.traits.compassion * 0.3 + relationship.affection * 0.16 + (context.cat.role === 'medicine-cat' ? 12 : 0)
    },
    cooldownMs: 9000,
    onComplete: (context) => {
      if (!context.targetCat) {
        return
      }
      applyNeedDelta(context.cat.needs, { social: -8, stress: -2 })
      applyNeedDelta(context.targetCat.needs, { stress: -10, social: -8 })
      applyRelationshipDelta(relationshipWith(context.cat, context.targetCat.id), { affection: 5, trust: 7, tension: -4 }, `${context.cat.name} stayed with them while they settled.`)
      applyRelationshipDelta(relationshipWith(context.targetCat, context.cat.id), { affection: 7, trust: 8, tension: -5 }, `${context.cat.name} comforted them.`)
    },
  },
  {
    id: 'patrol-together',
    label: 'Patrol Together',
    category: 'social',
    targetType: 'cat',
    durationMs: 4200,
    summary: (context) => `paces the camp edge beside ${context.targetCat?.name ?? 'a Clanmate'}`,
    reason: (context) => `${context.cat.name} wants duty and company at once.`,
    isAvailable: (context) => {
      if (!context.targetCat) {
        return false
      }
      const relationship = relationshipWith(context.cat, context.targetCat.id)
      return context.cat.role !== 'medicine-cat' && context.cat.needs.fatigue < 72 && relationship.respect > 10
    },
    score: (context) => {
      if (!context.targetCat) {
        return 0
      }
      const relationship = relationshipWith(context.cat, context.targetCat.id)
      return (
        context.cat.traits.dutifulness * 0.3 +
        relationship.respect * 0.22 +
        socialUrgency(context.cat) * 0.14 +
        context.cat.needs.boredom * 0.08 +
        roleBias(context.cat)
      )
    },
    cooldownMs: 11000,
    onComplete: (context) => {
      if (!context.targetCat) {
        return
      }
      applyNeedDelta(context.cat.needs, { boredom: -12, social: -10, fatigue: 12, stress: -4 })
      applyNeedDelta(context.targetCat.needs, { boredom: -8, social: -6, fatigue: 10 })
      applyRelationshipDelta(relationshipWith(context.cat, context.targetCat.id), { trust: 5, respect: 5, tension: -3 }, `${context.cat.name} patrolled beside them.`)
      applyRelationshipDelta(relationshipWith(context.targetCat, context.cat.id), { trust: 4, respect: 4, tension: -3 }, `${context.cat.name} patrolled beside them.`)
    },
    nextAction: (context) => {
      const route = createPatrolRouteOptions(context.cat, context.world, context.targetCat)
      if (route.length === 0) {
        return null
      }

      const source: ActionSource = context.cat.autonomyMode === 'guided' ? 'player' : 'ai'
      // Greetings other cats have lined up for this one do not cut the route short; only real errands do.
      if (route.length > 1 && context.cat.queue.every((queued) => queued.source === 'social-response')) {
        context.cat.queue.push(...route.slice(1).map((option) => createActionInstance(option, source)))
      }

      if (context.targetCat && canJoinPatrolSweep(context.targetCat, context.cat)) {
        if (context.targetCat.currentAction?.source === 'ai') {
          context.targetCat.currentAction = null
        }
        const partnerRoute = createPatrolRouteOptions(context.targetCat, context.world, context.cat)
        context.targetCat.queue.push(...partnerRoute.map((option) => createActionInstance(option, 'ai')))
        context.targetCat.recentThought = `${context.cat.name} draws them into a broader patrol arc.`
      }

      return route[0]
    },
  },
  {
    id: 'hiss',
    label: 'Hiss',
    category: 'social',
    targetType: 'cat',
    durationMs: 1800,
    summary: (context) => `lashes a warning hiss at ${context.targetCat?.name ?? 'a Clanmate'}`,
    reason: (context) => `${context.cat.name} is too keyed up for a softer answer.`,
    isAvailable: (context) => {
      if (!context.targetCat) {
        return false
      }
      const relationship = relationshipWith(context.cat, context.targetCat.id)
      return relationship.tension > 26 || context.cat.traits.aggression > 70 || context.cat.needs.stress > 55
    },
    score: (context) => {
      if (!context.targetCat) {
        return 0
      }
      const relationship = relationshipWith(context.cat, context.targetCat.id)
      return relationship.tension * 0.46 + context.cat.traits.aggression * 0.28 + context.cat.needs.stress * 0.22
    },
    cooldownMs: 7000,
    onComplete: (context) => {
      if (!context.targetCat) {
        return
      }
      applyNeedDelta(context.cat.needs, { stress: -4, fatigue: 1 })
      applyNeedDelta(context.targetCat.needs, { stress: 8, social: 6 })
      applyRelationshipDelta(relationshipWith(context.cat, context.targetCat.id), { affection: -6, trust: -5, tension: 10 }, `${context.cat.name} hissed at them.`)
      applyRelationshipDelta(relationshipWith(context.targetCat, context.cat.id), { affection: -4, trust: -7, tension: 10 }, `${context.cat.name} hissed at them.`)
    },
  },
  {
    id: 'spar',
    label: 'Spar',
    category: 'social',
    targetType: 'cat',
    durationMs: 4600,
    summary: (context) => `tests strength and temper against ${context.targetCat?.name ?? 'a Clanmate'}`,
    reason: (context) => `${context.cat.name} wants to turn tension into action.`,
    isAvailable: (context) => {
      if (!context.targetCat) {
        return false
      }
      const relationship = relationshipWith(context.cat, context.targetCat.id)
      return context.cat.needs.fatigue < 70 && (relationship.tension > 40 || context.cat.traits.aggression > 76)
    },
    score: (context) => {
      if (!context.targetCat) {
        return 0
      }
      const relationship = relationshipWith(context.cat, context.targetCat.id)
      return relationship.tension * 0.42 + context.cat.traits.aggression * 0.32 + context.cat.needs.boredom * 0.14
    },
    cooldownMs: 14000,
    onComplete: (context) => {
      if (!context.targetCat) {
        return
      }
      applyNeedDelta(context.cat.needs, { boredom: -12, fatigue: 16, stress: -2 })
      applyNeedDelta(context.targetCat.needs, { boredom: -8, fatigue: 16, stress: 4 })
      applyRelationshipDelta(relationshipWith(context.cat, context.targetCat.id), { respect: 4, tension: 4, affection: -4 }, `${context.cat.name} sparred with them.`)
      applyRelationshipDelta(relationshipWith(context.targetCat, context.cat.id), { respect: 2, tension: 6, affection: -5 }, `${context.cat.name} sparred with them.`)

      if (chance(0.12)) {
        applyInjury(context.targetCat, 10, {
          type: 'claw-nick',
          label: 'sparring claw nick',
          location: 'shoulder',
          side: chance(0.5) ? 'left' : 'right',
          sourceActionId: 'spar',
          mayLeaveScar: true,
        })
        context.targetCat.recentThought = `${context.targetCat.name} comes away with a fresh ache from sparring.`
      }
    },
  },
]

const routeActions: ActionDefinition[] = [
  {
    id: PATROL_ROUTE_ACTION_ID,
    label: 'Patrol Sweep',
    category: 'social',
    targetType: 'point',
    durationMs: PATROL_ROUTE_DURATION_MS,
    summary: () => 'ranges farther out along the patrol route',
    reason: (context) => `${context.cat.name} keeps the patrol moving across the territory.`,
    isAvailable: () => false,
    score: () => 0,
    cooldownMs: 0,
    onComplete: (context) => {
      applyNeedDelta(context.cat.needs, { boredom: -4, fatigue: 7, stress: -2 })
      if (!context.targetCat) {
        return
      }

      applyNeedDelta(context.targetCat.needs, { boredom: -2, fatigue: 4 })
      applyRelationshipDelta(relationshipWith(context.cat, context.targetCat.id), { trust: 1, respect: 2, tension: -1 }, `${context.cat.name} swept the territory with them.`)
    },
  },
]

const allActions = [...selfActions, ...environmentActions, ...allPreyActions, ...markerActions, ...socialActions, ...routeActions]

const buildInteractionContext = (target: WorldTargetRef, world: SimulationSnapshot): ActionContext | null => {
  const cat = world.cats.find((candidate) => candidate.lifeState === 'living') ?? world.cats[0]
  if (!cat) {
    return null
  }

  switch (target.type) {
    case 'cat': {
      const targetCat = findCat(world, target.id)
      return targetCat ? { cat, world, targetCat } : null
    }
    case 'object': {
      const targetObject = findObject(world, target.id)
      return targetObject ? { cat, world, targetObject } : null
    }
    case 'prey': {
      const targetPrey = findPrey(world, target.id)
      return targetPrey ? { cat, world, targetPrey } : null
    }
    case 'marker': {
      const targetMarker = findMarker(world, target.id)
      return targetMarker ? { cat, world, targetMarker } : null
    }
  }
}

const listInteractionDefinitions = (target: WorldTargetRef, world: SimulationSnapshot): ActionDefinition[] => {
  switch (target.type) {
    case 'cat': {
      const targetCat = findCat(world, target.id)
      if (!targetCat) {
        return []
      }

      return socialActions
    }
    case 'object': {
      const targetObject = findObject(world, target.id)
      if (!targetObject) {
        return []
      }

      return environmentActions.filter(
        (definition) => definition.targetKinds?.includes(targetObject.kind) && !(definition.id === 'relax-riverside' && targetObject.rockVariant === 'rubbish-heap'),
      )
    }
    case 'prey': {
      const targetPrey = findPrey(world, target.id)
      if (!targetPrey) {
        return []
      }

      return getPreyActions(world).filter((definition) => definition.targetKinds?.includes(targetPrey.kind))
    }
    case 'marker': {
      const targetMarker = findMarker(world, target.id)
      if (!targetMarker) {
        return []
      }

      return markerActions
    }
  }
}

const describeInteractionSummary = (definition: ActionDefinition, context: ActionContext): string => {
  switch (definition.id) {
    case 'visit-fresh-kill':
      return 'eat from the shared prey pile or add freshly caught prey to it.'
    default:
      return definition.summary(context)
  }
}

const resolveActionLabel = (definition: ActionDefinition, context: ActionContext): string =>
  typeof definition.label === 'function' ? definition.label(context) : definition.label

const buildActionOption = (definition: ActionDefinition, context: ActionContext, score: number): ActionOption => ({
  actionId: definition.id,
  label: resolveActionLabel(definition, context),
  summary: definition.summary(context),
  category: definition.category,
  targetType: definition.targetType,
  targetId: context.targetCat?.id ?? context.targetObject?.id ?? context.targetPrey?.id ?? context.targetMarker?.id,
  targetLabel:
    context.targetCat?.name ??
    context.targetObject?.label ??
    context.targetPrey?.label ??
    (context.targetMarker ? `${context.targetMarker.catName}'s monument` : undefined),
  durationMs: definition.durationMs,
  score,
  reason: definition.reason(context),
})

export function getActionDefinition(actionId: string): ActionDefinition | undefined {
  return allActions.find((action) => action.id === actionId)
}

export function listTargetInteractionSummaries(target: WorldTargetRef, world: SimulationSnapshot): TargetInteractionSummary[] {
  const context = buildInteractionContext(target, world)
  if (!context) {
    return []
  }

  return listInteractionDefinitions(target, world).map((definition) => ({
    actionId: definition.id,
    label: resolveActionLabel(definition, context),
    summary: describeInteractionSummary(definition, context),
  }))
}

export function createMirroredSocialAction(actionId: string, cat: CatState, targetCat: CatState, world: SimulationSnapshot): ActionOption | null {
  const definition = getActionDefinition(actionId)
  if (!definition || definition.category !== 'social' || definition.targetType !== 'cat') {
    return null
  }

  const context: ActionContext = { cat, world, targetCat }
  return buildActionOption(definition, context, Math.max(24, definition.score(context)))
}

export function listSelfActions(cat: CatState, world: SimulationSnapshot): ActionOption[] {
  if (cat.lifeState !== 'living') {
    return []
  }

  return selfActions
    .map((definition) => {
      const context: ActionContext = { cat, world }
      if (!isLifeStageActionAllowed(cat, definition.id) || !definition.isAvailable(context) || (cat.cooldowns[definition.id] ?? 0) > 0) {
        return null
      }
      const score = definition.score(context)
      return score > 0 ? buildActionOption(definition, context, score) : null
    })
    .filter((option): option is ActionOption => option !== null)
    .sort((left, right) => right.score - left.score)
}

export function listTargetActions(cat: CatState, target: WorldTargetRef, world: SimulationSnapshot): ActionOption[] {
  switch (target.type) {
    case 'cat': {
      const targetCat = findCat(world, target.id)
      if (!targetCat || targetCat.id === cat.id || cat.lifeState !== 'living' || targetCat.lifeState !== 'living') {
        return []
      }

      return socialActions
        .map((definition) => {
          const context: ActionContext = { cat, world, targetCat }
          if (
            !isLifeStageActionAllowed(cat, definition.id) ||
            isQuarantineRestricted(definition.id, cat, targetCat) ||
            !definition.isAvailable(context) ||
            (cat.cooldowns[definition.id] ?? 0) > 0
          ) {
            return null
          }
          const score = definition.score(context)
          return score > 0 ? buildActionOption(definition, context, score) : null
        })
        .filter((option): option is ActionOption => option !== null)
        .sort((left, right) => right.score - left.score)
    }
    case 'object': {
      const targetObject = findObject(world, target.id)
      if (!targetObject || cat.lifeState !== 'living') {
        return []
      }

      return environmentActions
        .filter((definition) => definition.targetKinds?.includes(targetObject.kind))
        .map((definition) => {
          const context: ActionContext = { cat, world, targetObject }
          if (!isLifeStageActionAllowed(cat, definition.id) || !definition.isAvailable(context) || (cat.cooldowns[definition.id] ?? 0) > 0) {
            return null
          }
          const score = definition.score(context)
          return score > 0 ? buildActionOption(definition, context, score) : null
        })
        .filter((option): option is ActionOption => option !== null)
        .sort((left, right) => right.score - left.score)
    }
    case 'prey': {
      const targetPrey = findPrey(world, target.id)
      if (!targetPrey || !targetPrey.available || cat.lifeState !== 'living') {
        return []
      }

      return getPreyActions(world)
        .filter((definition) => definition.targetKinds?.includes(targetPrey.kind))
        .map((definition) => {
          const context: ActionContext = { cat, world, targetPrey }
          if (!isLifeStageActionAllowed(cat, definition.id) || !definition.isAvailable(context) || (cat.cooldowns[definition.id] ?? 0) > 0) {
            return null
          }
          const score = definition.score(context)
          return score > 0 ? buildActionOption(definition, context, score) : null
        })
        .filter((option): option is ActionOption => option !== null)
        .sort((left, right) => right.score - left.score)
    }
    case 'marker': {
      const targetMarker = findMarker(world, target.id)
      if (!targetMarker || cat.lifeState !== 'living') {
        return []
      }

      return markerActions
        .map((definition) => {
          const context: ActionContext = { cat, world, targetMarker }
          if (!isLifeStageActionAllowed(cat, definition.id) || !definition.isAvailable(context) || (cat.cooldowns[definition.id] ?? 0) > 0) {
            return null
          }
          const score = definition.score(context)
          return score > 0 ? buildActionOption(definition, context, score) : null
        })
        .filter((option): option is ActionOption => option !== null)
        .sort((left, right) => right.score - left.score)
    }
  }
}

const pickFromTopCandidates = (candidates: ActionOption[]): ActionOption | null => {
  if (candidates.length === 0) {
    return null
  }

  const sortedCandidates = [...candidates].sort((left, right) => right.score - left.score)
  const topSlice = sortedCandidates.slice(0, Math.min(4, sortedCandidates.length))
  const weighted = topSlice.map((candidate, index) => ({
    candidate,
    value: candidate.score - index * 4 + Math.random() * 6,
  }))

  weighted.sort((left, right) => right.value - left.value)
  return weighted[0]?.candidate ?? null
}

/**
 * Chooses a target for each action first, then an action. Otherwise one action with many
 * targets (twenty fish) fills every top slot and slightly lower-scoring actions never happen.
 */
const pickWeightedAutonomyCandidate = (candidates: ActionOption[]): ActionOption | null => {
  const candidatesByAction = new Map<string, ActionOption[]>()
  for (const candidate of candidates) {
    const group = candidatesByAction.get(candidate.actionId)
    if (group) {
      group.push(candidate)
    } else {
      candidatesByAction.set(candidate.actionId, [candidate])
    }
  }

  return pickFromTopCandidates(
    [...candidatesByAction.values()].map(pickFromTopCandidates).filter((candidate): candidate is ActionOption => candidate !== null),
  )
}

const pickPriorityAutonomyCandidate = (candidates: ActionOption[], preferredActionIds: readonly string[] = []): ActionOption | null => {
  for (const actionId of preferredActionIds) {
    const preferredChoice = pickWeightedAutonomyCandidate(candidates.filter((candidate) => candidate.actionId === actionId))
    if (preferredChoice) {
      return preferredChoice
    }
  }

  return pickWeightedAutonomyCandidate(candidates)
}

const getCandidateTargetCat = (candidate: ActionOption, world: SimulationSnapshot): CatState | undefined =>
  candidate.targetType === 'cat' && candidate.targetId ? findCat(world, candidate.targetId) : undefined

// Between otherwise equal errands (two pools, two moss beds) a cat prefers the
// nearer one instead of whichever happens to be listed first. The same goes for prey.
const getTravelCost = (candidate: ActionOption, cat: CatState, world: SimulationSnapshot): number => {
  if ((candidate.targetType !== 'object' && candidate.targetType !== 'prey') || !candidate.targetId) {
    return 0
  }

  const object =
    candidate.targetType === 'object' ? findObject(world, candidate.targetId) : world.prey.find((prey) => prey.id === candidate.targetId)
  if (!object) {
    return 0
  }

  return Math.min(10, Math.hypot(object.position.x - cat.position.x, object.position.z - cat.position.z) * 0.12)
}

const collectAutonomyCandidates = (cat: CatState, world: SimulationSnapshot): ActionOption[] => {
  const candidates: ActionOption[] = [...listSelfActions(cat, world)]

  for (const object of world.objects) {
    candidates.push(...listTargetActions(cat, { type: 'object', id: object.id }, world))
  }

  for (const prey of world.prey.filter((entry) => entry.available)) {
    candidates.push(...listTargetActions(cat, { type: 'prey', id: prey.id }, world))
  }

  for (const marker of world.fallenMarkers) {
    candidates.push(...listTargetActions(cat, { type: 'marker', id: marker.id }, world))
  }

  for (const otherCat of world.cats) {
    if (otherCat.id === cat.id || otherCat.lifeState !== 'living') {
      continue
    }
    candidates.push(...listTargetActions(cat, { type: 'cat', id: otherCat.id }, world))
  }

  const autonomyScopedCandidates = cat.condition.quarantined
    ? candidates.filter((candidate) => !PLAYER_ONLY_ACTIONS.has(candidate.actionId) && QUARANTINE_SAFE_AUTONOMY_ACTIONS.has(candidate.actionId))
    : candidates.filter((candidate) => !PLAYER_ONLY_ACTIONS.has(candidate.actionId))

  return autonomyScopedCandidates
    .map((candidate) => ({
      ...candidate,
      score: candidate.score + getNightReturnBias(candidate, cat, world) - getTravelCost(candidate, cat, world),
    }))
    .filter((candidate) => candidate.score > 12)
}

const pickAutonomousNeedCandidate = (
  needId: AutonomousNeedId,
  candidates: ActionOption[],
  cat: CatState,
  world: SimulationSnapshot,
): ActionOption | null => {
  switch (needId) {
    case 'fatigue':
      return pickPriorityAutonomyCandidate(
        candidates.filter((candidate) => REST_AUTONOMY_ACTIONS.has(candidate.actionId)),
        ['sleep-in-nest', 'inspect-medicine-den', 'doze', 'sun-on-stone', 'relax-riverside'],
      )
    case 'hunger': {
      const mealCandidate = pickPriorityAutonomyCandidate(
        candidates.filter(
          (candidate) =>
            EAT_AUTONOMY_ACTIONS.has(candidate.actionId) &&
            (candidate.actionId !== 'visit-fresh-kill' || world.resources.freshKill > 0 || cat.carryingPrey !== null),
        ),
        ['visit-fresh-kill'],
      )
      if (mealCandidate) {
        return mealCandidate
      }

      return pickWeightedAutonomyCandidate(candidates.filter((candidate) => HUNT_AUTONOMY_ACTIONS.has(candidate.actionId)))
    }
    case 'thirst':
      return pickPriorityAutonomyCandidate(candidates.filter((candidate) => THIRST_AUTONOMY_ACTIONS.has(candidate.actionId)), ['drink-water'])
    case 'dirt':
      return pickPriorityAutonomyCandidate(candidates.filter((candidate) => DIRT_AUTONOMY_ACTIONS.has(candidate.actionId)), ['make-dirt'])
    case 'boredom':
      return pickWeightedAutonomyCandidate(candidates.filter((candidate) => PLAY_AUTONOMY_ACTIONS.has(candidate.actionId)))
    case 'social':
      return pickWeightedAutonomyCandidate(candidates.filter((candidate) => SOCIAL_CONNECTION_AUTONOMY_ACTIONS.has(candidate.actionId)))
    case 'stress':
      return pickPriorityAutonomyCandidate(
        candidates.filter((candidate) => STRESS_RELIEF_AUTONOMY_ACTIONS.has(candidate.actionId)),
        ['comfort', 'share-tongues', 'friendly-groom', 'self-groom', 'relax-riverside', 'sun-on-stone', 'doze', 'watch-camp'],
      )
  }
}

export function isActionAddressingAutonomousNeed(actionId: string, needId: AutonomousNeedId): boolean {
  switch (needId) {
    case 'fatigue':
      return REST_AUTONOMY_ACTIONS.has(actionId)
    case 'hunger':
      return EAT_AUTONOMY_ACTIONS.has(actionId) || HUNT_AUTONOMY_ACTIONS.has(actionId)
    case 'thirst':
      return THIRST_AUTONOMY_ACTIONS.has(actionId)
    case 'dirt':
      return DIRT_AUTONOMY_ACTIONS.has(actionId)
    case 'boredom':
      return PLAY_AUTONOMY_ACTIONS.has(actionId)
    case 'social':
      return SOCIAL_CONNECTION_AUTONOMY_ACTIONS.has(actionId)
    case 'stress':
      return STRESS_RELIEF_AUTONOMY_ACTIONS.has(actionId)
  }
}

const getHighestPriorityAutonomousNeedActionFromCandidates = (
  cat: CatState,
  world: SimulationSnapshot,
  candidates: ActionOption[],
): AutonomousNeedAction | null => {
  const rankedNeeds = AUTONOMOUS_NEED_ORDER.map((needId, index) => {
    const needValue = getNeedValue(cat, needId)
    const urgency = classifyNeedUrgency(needValue)
    if (!urgency) {
      return null
    }

    const option = pickAutonomousNeedCandidate(needId, candidates, cat, world)
    if (!option) {
      return null
    }

    const urgencyRank = urgency.urgency === 'critical' ? 300 : urgency.urgency === 'queued' ? 200 : 100

    return {
      rank: urgencyRank + needValue * 2 + option.score * 0.1 - index * 0.01,
      resolution: {
        needId,
        urgency: urgency.urgency,
        needValue,
        considerChance: urgency.considerChance,
        option,
      } satisfies AutonomousNeedAction,
    }
  }).filter((entry): entry is { rank: number; resolution: AutonomousNeedAction } => entry !== null)

  rankedNeeds.sort((left, right) => right.rank - left.rank)
  return rankedNeeds[0]?.resolution ?? null
}

/** Cheap test run every tick: is any need high enough to queue or interrupt an errand? */
export function hasPressingAutonomousNeed(cat: CatState): boolean {
  return AUTONOMOUS_NEED_ORDER.some((needId) => cat.needs[needId] >= AUTONOMY_NEED_THRESHOLDS.queueAt)
}

export function getHighestPriorityAutonomousNeedAction(cat: CatState, world: SimulationSnapshot): AutonomousNeedAction | null {
  if (cat.lifeState !== 'living') {
    return null
  }

  return getHighestPriorityAutonomousNeedActionFromCandidates(cat, world, collectAutonomyCandidates(cat, world))
}

export function chooseAutonomousAction(cat: CatState, world: SimulationSnapshot): ActionOption | null {
  if (cat.lifeState !== 'living') {
    return null
  }

  const filtered = collectAutonomyCandidates(cat, world)
  if (filtered.length === 0) {
    return null
  }

  const needAction = getHighestPriorityAutonomousNeedActionFromCandidates(cat, world, filtered)
  if (needAction && (needAction.urgency !== 'consider' || chance(needAction.considerChance))) {
    return needAction.option
  }

  if (cat.role === 'medicine-cat') {
    const resourcePressure = getMedicineResourcePressure(world)
    const selfCarePriority = getMedicineCarePriority(cat, world)
    const selfHasActiveCase = selfCarePriority.needsDiagnosis || selfCarePriority.needsTreatment || selfCarePriority.needsStabilization
    const selfCareCandidate = pickPriorityAutonomyCandidate(filtered.filter((candidate) => candidate.actionId === 'inspect-medicine-den'), [
      'inspect-medicine-den',
    ])
    const selfCareNeed = selfCareCandidate ? getMedicineSelfRecoveryNeed(cat, world) : Number.NEGATIVE_INFINITY

    const clanmateCareTargets = new Map<string, { carePriority: MedicineCasePriority; candidates: ActionOption[] }>()
    for (const candidate of filtered) {
      if (!MEDICINE_CARE_AUTONOMY_ACTIONS.has(candidate.actionId)) {
        continue
      }

      const targetCat = getCandidateTargetCat(candidate, world)
      if (!targetCat || !needsMedicineCatAttention(targetCat)) {
        continue
      }

      const carePriority = getMedicineCarePriority(targetCat, world)
      if (!carePriority.needsDiagnosis && !carePriority.needsTreatment && !carePriority.needsStabilization && !carePriority.needsComfort) {
        continue
      }

      const existingEntry = clanmateCareTargets.get(targetCat.id)
      if (existingEntry) {
        existingEntry.candidates.push(candidate)
        continue
      }

      clanmateCareTargets.set(targetCat.id, {
        carePriority,
        candidates: [candidate],
      })
    }

    const mostSevereClanmateCare = [...clanmateCareTargets.values()].sort((left, right) => right.carePriority.total - left.carePriority.total)[0]
    const careActionPreference = mostSevereClanmateCare
      ? mostSevereClanmateCare.carePriority.focus === 'diagnose'
        ? ['diagnose-clanmate', 'treat-clanmate', 'comfort', 'check-on-clanmate']
        : mostSevereClanmateCare.carePriority.focus === 'stabilize'
          ? ['treat-clanmate', 'comfort', 'diagnose-clanmate', 'check-on-clanmate']
          : ['treat-clanmate', 'diagnose-clanmate', 'comfort', 'check-on-clanmate']
      : []
    const clanmateCareCandidate = mostSevereClanmateCare
      ? pickPriorityAutonomyCandidate(mostSevereClanmateCare.candidates, careActionPreference)
      : null
    const logisticsCandidates = filtered.filter(
      (candidate) => candidate.actionId === 'gather-herb' || candidate.actionId === 'ready-medicine-den' || candidate.actionId === 'sort-herbs',
    )
    const logisticsCandidate =
      logisticsCandidates.length > 0
        ? pickPriorityAutonomyCandidate(
            logisticsCandidates,
            resourcePressure.prioritizeGathering ? ['gather-herb', 'ready-medicine-den', 'sort-herbs'] : ['ready-medicine-den', 'sort-herbs', 'gather-herb'],
          )
        : null
    const clanmateCareNeed = mostSevereClanmateCare?.carePriority.total ?? Number.NEGATIVE_INFINITY
    const logisticsNeed = logisticsCandidate
      ? Math.max(resourcePressure.denPreparationPressure, resourcePressure.prioritizeGathering ? resourcePressure.shortagePressure + 8 : resourcePressure.denPreparationPressure * 0.88)
      : Number.NEGATIVE_INFINITY
    const logisticsShouldLead =
      logisticsCandidate !== null &&
      resourcePressure.prioritizeGathering &&
      mostSevereClanmateCare !== undefined &&
      !mostSevereClanmateCare.carePriority.needsDiagnosis &&
      !mostSevereClanmateCare.carePriority.needsStabilization &&
      logisticsNeed >= clanmateCareNeed * 0.9

    if (selfCareCandidate && selfHasActiveCase && selfCareNeed >= Math.max(logisticsNeed, clanmateCareNeed * 0.75)) {
      return selfCareCandidate
    }

    if (selfCareCandidate && selfCareNeed >= Math.max(logisticsNeed, clanmateCareNeed * 0.88)) {
      return selfCareCandidate
    }

    if (logisticsShouldLead && logisticsCandidate) {
      return logisticsCandidate
    }

    if (clanmateCareCandidate && clanmateCareNeed >= logisticsNeed * 0.92) {
      return clanmateCareCandidate
    }

    if (logisticsCandidate) {
      return logisticsCandidate
    }

    if (clanmateCareCandidate) {
      return clanmateCareCandidate
    }

    if (selfCareCandidate) {
      return selfCareCandidate
    }
  }

  return pickWeightedAutonomyCandidate(filtered)
}

export function isQuarantineSafeAutonomousAction(actionId: string): boolean {
  return QUARANTINE_SAFE_AUTONOMY_ACTIONS.has(actionId)
}

export function completeAction(option: ActionOption, cat: CatState, world: SimulationSnapshot): ActionOption | null {
  const definition = getActionDefinition(option.actionId)
  if (!definition) {
    return null
  }

  const context: ActionContext = {
    cat,
    world,
    targetCat: option.targetId ? findCat(world, option.targetId) : undefined,
    targetObject: option.targetId && option.targetType === 'object' ? findObject(world, option.targetId) : undefined,
    targetPrey: option.targetId && option.targetType === 'prey' ? findPrey(world, option.targetId) : undefined,
    targetMarker: option.targetId && option.targetType === 'marker' ? findMarker(world, option.targetId) : undefined,
  }

  definition.onComplete(context)
  return definition.nextAction ? definition.nextAction(context) : null
}

export function previewActionSequence(option: ActionOption, catId: string, world: SimulationSnapshot, maxDepth = 3): ActionOption[] {
  const previewWorld = structuredClone(world) as SimulationSnapshot
  const previewCat = previewWorld.cats.find((cat) => cat.id === catId)
  if (!previewCat) {
    return []
  }

  const previewSteps: ActionOption[] = []
  let currentOption: ActionOption | null = structuredClone(option) as ActionOption

  for (let depth = 0; depth < maxDepth; depth += 1) {
    if (!currentOption) {
      break
    }

    const next = completeAction(currentOption, previewCat, previewWorld)
    if (!next) {
      break
    }

    previewSteps.push(next)
    previewCat.lastActionId = currentOption.actionId
    previewCat.cooldowns[currentOption.actionId] = getActionCooldown(currentOption.actionId)
    currentOption = next
  }

  return previewSteps
}

export function resolveActionDestination(option: ActionOption, cat: CatState, world: SimulationSnapshot) {
  const terrain = getWorldProvider(world).terrain

  if (option.targetType === 'point' && option.targetPosition) {
    return option.targetPosition
  }

  if (option.targetType === 'self' || !option.targetId) {
    return cat.position
  }

  if (option.targetType === 'object') {
    const object = findObject(world, option.targetId)
    if (object?.kind === 'water') {
      return terrain.projectPointToWaterEdge(object.position.x, object.position.z)
    }

    return object ? projectPointToObjectAccessEdge(object, cat, world) : cat.position
  }

  if (option.targetType === 'prey') {
    const prey = findPrey(world, option.targetId)
    if (prey?.kind === 'fish') {
      return terrain.projectPointToWaterEdge(prey.position.x, prey.position.z)
    }

    return prey?.position ?? cat.position
  }

  if (option.targetType === 'marker') {
    return findMarker(world, option.targetId)?.position ?? cat.position
  }

  return findCat(world, option.targetId)?.position ?? cat.position
}

export function resolveActionMovementTarget(option: ActionOption, cat: CatState, world: SimulationSnapshot) {
  const targetPosition = resolveActionDestination(option, cat, world)
  const terrain = getWorldProvider(world).terrain
  return terrain.getTraversalWaypoint?.(cat.position, targetPosition) ?? targetPosition
}

export function getActionCooldown(actionId: string): number {
  return getActionDefinition(actionId)?.cooldownMs ?? 6000
}