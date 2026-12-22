import { createClanStartingCats } from '../data/cats/clanStartingCats'
import { createApprenticeNameProfile, createAutoKitNameProfile, createCanonWarriorNameProfile, createLeaderNameProfile, createWarriorNameProfile, normalizeKitNameInput } from '../data/cats/clanNameLifecycle'
import { getCatStrain, getIllnessDeathChancePerSecond, getRaidDeathChance } from './mortalityRisk'
import { createGeneratedCat, linkGeneratedCatRelationships } from '../data/cats/generatedCats'
import { createClanWarriorName } from '../data/cats/generatedNewcomerContent'
import type { ClanContentProvider, NewcomerAdmissionRecord, WorldEventDefinition, WorldEventNotification } from '../data/clanContent/contract'
import { CLAN_CONTENT_REGISTRY, getClanContentProvider } from '../data/clanContent/registry'
import { HERB_DISPLAY_ORDER, HERB_METADATA, getTotalHerbBundles } from '../data/herbs'
import {
  clearPreyReaction,
  chooseLitterSizeHint,
  completeAction,
  createLandPreyHuntState,
  createMirroredSocialAction,
  chooseAutonomousAction,
  getHighestPriorityAutonomousNeedAction,
  hasPressingAutonomousNeed,
  getLandPreyHuntProfile,
  getActionCooldown,
  getActionSoundProfile,
  getMedicineCarePriority,
  getMedicineResourcePressure,
  getMedicineSelfRecoveryNeed,
  getPreyAlertRadius,
  HUNT_CHASE_EXHAUSTION_THRESHOLD,
  isActionAddressingAutonomousNeed,
  isLandPreyHuntAction,
  isQuarantineSafeAutonomousAction,
  listSelfActions,
  listTargetActions,
  resolveLandPreyHuntAttempt,
  resolveActionDestination,
  resolveActionMovementTarget,
  selectRemedy,
  setPreyReaction,
} from './actions'
import {
  GAMEPLAY_MOON_DURATION_MS,
  NEWCOMER_SETTLEMENT_MOONS,
  POSTPARTUM_RECOVERY_MOONS,
  createDefaultFamilyState,
  createLifecycleState,
  createSingleNameProfile,
  deriveLifeStage,
  inferNameProfile,
  setCatNameProfile,
} from './lifecycle'
import { SHALLOW_WATER_Y } from '../world/layoutConstants'
import type { ClanWorldProvider } from '../world/clanWorld'
import { getClanWorldProvider } from '../world/clanWorldRegistry'
import { getStandableSurfaceHeight, resolveMovablePoint } from '../world/spatial'
import type {
  ActionInstance,
  ActionOption,
  ActionSource,
  ActiveWorldEvent,
  AppearanceDescriptor,
  BirthNamingPrompt,
  CatCeremonyKind,
  CatState,
  CareQueueEntrySummary,
  ClanAuthoritySummary,
  ClanConditionSummary,
  FallenMarker,
  HerbInventorySummaryEntry,
  PredatorRaidFormation,
  PredatorRaidParticipantState,
  PredatorRaidState,
  MajorEvent,
  MajorEventKind,
  MajorEventTone,
  MedicineAuthorityFocus,
  MedicineAuthoritySummary,
  NewcomerJoinDecision,
  NotificationHistoryEntry,
  PreyKind,
  PreyState,
  QueueResult,
  SeasonalRiskSummary,
  SeasonName,
  SoundCue,
  SimulationSnapshot,
  SimulationSpeedMultiplier,
  TraitProfile,
  Vector3Like,
  WorldEventKind,
  WorldObject,
  WorldTargetRef,
} from '../types'
import { clampMeter, createNeutralRelationshipState, decayRelationships, hasActivePostpartumRecovery, hasDirectFamilyLink, isAdultParentCandidate } from './relationships'

const MAX_QUEUED_ACTIONS = 3
const MAX_NOTIFICATION_HISTORY = 150
const PLAYER_OVERRIDE_COOLDOWN_MS = 1400
const DEFAULT_SIMULATION_SPEED_MULTIPLIER: SimulationSpeedMultiplier = 1
const EXPOSURE_RELIEF_ACTIONS = new Set(['sleep-in-nest', 'sun-on-stone', 'inspect-medicine-den'])
const CONTAGIOUS_CONTACT_ACTIONS = new Set(['friendly-groom', 'share-tongues', 'comfort', 'treat-clanmate'])
const RESTFUL_ACTIONS = new Set([
  'sleep-in-nest',
  'doze',
  'self-groom',
  'watch-camp',
  'relax-riverside',
  'sun-on-stone',
  'inspect-medicine-den',
  'share-tongues',
  'friendly-groom',
  'comfort',
  'diagnose-clanmate',
  'treat-clanmate',
])
const ALL_CLAN_PREY_ACTION_IDS = Object.values(CLAN_CONTENT_REGISTRY).flatMap((provider) => provider.prey.actions.map((action) => action.id))
const LAND_PREY_ACTION_IDS = Object.values(CLAN_CONTENT_REGISTRY).flatMap((provider) =>
  provider.prey.actions.filter((action) => action.huntType === 'land').map((action) => action.id),
)
const AQUATIC_PREY_ACTION_IDS = Object.values(CLAN_CONTENT_REGISTRY).flatMap((provider) =>
  provider.prey.actions.filter((action) => action.huntType === 'fish').map((action) => action.id),
)
const PHYSICAL_ACTIONS = new Set([
  'pace',
  'scratch-tree',
  'refresh-home-nest',
  'gather-moss',
  'fish-from-bank',
  ...ALL_CLAN_PREY_ACTION_IDS,
  'patrol-sweep-leg',
  'practice-pounce',
  'play-wrestle',
  'patrol-together',
  'spar',
  'scent-mark',
  'defend-camp',
])
const HUNTING_PREY_ACTIONS = new Set(ALL_CLAN_PREY_ACTION_IDS)
const CHASING_LAND_PREY_ACTIONS = new Set(LAND_PREY_ACTION_IDS)
const CAT_COLLISION_RADIUS = 0.95
const CAT_SOLID_OBJECT_RADIUS = 0.36
const CAT_AVOIDANCE_RADIUS = 2.2
const MAX_CROWD_AVOIDANCE_WEIGHT = 0.8
const DEFAULT_ARRIVAL_DISTANCE = 0.7
const CAT_TARGET_ARRIVAL_DISTANCE = CAT_COLLISION_RADIUS + 0.18
const SURFACE_TRANSITION_SPEED = 9
// Long enough that an exhausted cat wading a narrow stream reaches the far bank;
// only a cat stranded in open water at full exhaustion goes under.
const DROWNING_FATIGUE_WINDOW_MS = 12_000
const STARVATION_WINDOW_MS = 9000
const DEHYDRATION_WINDOW_MS = 7000
const CRITICAL_NEED_THRESHOLD = 92
const CRITICAL_NEED_RECOVERY_THRESHOLD = 84
const CRITICAL_AUTONOMOUS_NEED_THRESHOLD = 90
const SOCIAL_RESPONSE_NEED_CUTOFF = 68
const CAT_TURN_SPEED = 10.5
const CAT_SWIM_TURN_SPEED = 7.4
const CAT_ACTION_TURN_SPEED = 8.2
const WALK_ALIGNMENT_ANGLE = Math.PI / 14
const FROG_POOL_ORBIT_SCALE = 0.52
const FROG_POOL_WANDER_BIAS_MIN = 0.05
const AUTONOMOUS_NEED_IDS = ['fatigue', 'hunger', 'thirst', 'dirt', 'boredom', 'social', 'stress'] as const
const FROG_POOL_WANDER_BIAS_SWAY = 0.1
const FROG_POOL_RETURN_BAND_SCALE = 0.88
const FROG_CAMP_ROAM_RADIUS_RATIO = 0.94
const SEASON_ORDER: SeasonName[] = ['newleaf', 'greenleaf', 'leaffall', 'leafbare']
// Each season lasts three moons, so a full turn of the seasons is twelve moons.
const VISUAL_SEASON_DURATION_MS = 540_000
const WORLD_EVENT_INITIAL_DELAY_MS = 35_000
const WORLD_EVENT_MIN_DELAY_MS = 85_000
const WORLD_EVENT_RANDOM_DELAY_MS = 70_000
const WORLD_EVENT_RECENT_COOLDOWN_MS = 6 * 60_000
const LEGACY_NOTIFICATION_HISTORY_STORAGE_KEY = 'iso-cats:notification-history:v1'
const NOTIFICATION_HISTORY_STORAGE_KEY_PREFIX = 'iso-cats:notification-history:v2:'
const NEWCOMER_JOIN_DECISION_DURATION_MS = 60_000
// Kits are not counted. Clans that start large may still take in a few strangers.
const MIN_NEWCOMER_POPULATION_CAP = 16
const NEWCOMER_ROOM_ABOVE_STARTING_ROSTER = 4
const ELDER_RETIREMENT_AGE_MOONS = 120
const OLD_AGE_ONSET_MOONS = 150
const HARDSHIP_WARNING_COOLDOWN_MS = 8 * 60_000
const RAT_BITE_INFECTION_CHANCE = 0.45
const BIRTH_NAMING_DURATION_MS = 120_000
const APPRENTICE_READINESS_THRESHOLD = 100
const MAX_CAT_DECISION_DEBUG_ENTRIES = 320
const CAT_MOVEMENT_STALL_THRESHOLD_MS = 1_800
const CAT_MOVEMENT_PROGRESS_EPSILON = 0.035
const CAT_TRAVEL_ANCHOR_RADIUS = 0.75
const CAT_TRAVEL_STUCK_ABANDON_MS = 7_000
const CAT_TRAVEL_MAX_DURATION_MS = 120_000
const CAT_TRAVEL_ABANDON_COOLDOWN_MS = 30_000

const APPRENTICE_READINESS_ACTIONS = new Map<string, number>([
  ['practice-pounce', 9],
  ['patrol-together', 8],
  ['fish-from-bank', 8],
  ...Object.values(CLAN_CONTENT_REGISTRY).flatMap((provider) =>
    provider.prey.actions.map((action) => [action.id, action.preyKind === 'fish' || action.preyKind === 'rabbit' || action.preyKind === 'hare' ? 10 : 9] as const),
  ),
  ['scent-mark', 5],
  ['check-on-clanmate', 4],
  ['comfort', 3],
])

type PredatorEventKind = Extract<WorldEventKind, 'fox-raid' | 'badger-raid' | 'dog-raid' | 'rat-attack'>
type SicknessEventKind = Extract<WorldEventKind, 'whitecough-outbreak' | 'greencough-wave' | 'infected-wound-fever'>
type RespiratorySicknessEventKind = Extract<WorldEventKind, 'whitecough-outbreak' | 'greencough-wave'>
type PredatorAttackStyle = 'snap' | 'maul' | 'shake-throw'
type SimulationClanId = import('../data/clans').ClanId

interface PredatorRaidProfile {
  entryDurationMs: number
  circleDurationMs: number
  ringRadius: number
  orbitSpeed: number
  attackBeatMs: number
  pounceDurationMs: number
  catRecoverDurationMs: number
  swayRadius: number
  pounceRadius: number
  recoverRadius: number
  pouncerCount: number
  lungeDurationMs: number
  lungeDistance: number
  predatorRecoverDurationMs: number
  attackStyle: PredatorAttackStyle
  catchRadius: number
  shakeDurationMs: number
  throwDurationMs: number
  throwDistance: number
}

interface PredatorRaidFormationRules {
  enteringFormation: PredatorRaidFormation
  circlingFormation: PredatorRaidFormation
  fightingFormation: PredatorRaidFormation
  lowDefenderFormation: PredatorRaidFormation
  lowDefenderThreshold: number
  collapseMinDefenders: number
  screenArcFraction: number
  screenRadiusScale: number
  surroundRadiusScale: number
  collapseRadiusScale: number
}

const createPredatorRaidProfiles = (campRadius: number): Record<PredatorEventKind, PredatorRaidProfile> => ({
  'fox-raid': {
    entryDurationMs: 3_900,
    circleDurationMs: 3_200,
    ringRadius: campRadius * 0.16,
    orbitSpeed: 0.94,
    attackBeatMs: 760,
    pounceDurationMs: 260,
    catRecoverDurationMs: 260,
    swayRadius: campRadius * 0.014,
    pounceRadius: campRadius * 0.05,
    recoverRadius: campRadius * 0.11,
    pouncerCount: 2,
    lungeDurationMs: 220,
    lungeDistance: campRadius * 0.05,
    predatorRecoverDurationMs: 220,
    attackStyle: 'snap',
    catchRadius: 0,
    shakeDurationMs: 0,
    throwDurationMs: 0,
    throwDistance: 0,
  },
  'badger-raid': {
    entryDurationMs: 3_600,
    circleDurationMs: 2_600,
    ringRadius: campRadius * 0.17,
    orbitSpeed: 0.76,
    attackBeatMs: 900,
    pounceDurationMs: 280,
    catRecoverDurationMs: 340,
    swayRadius: campRadius * 0.01,
    pounceRadius: campRadius * 0.045,
    recoverRadius: campRadius * 0.13,
    pouncerCount: 1,
    lungeDurationMs: 260,
    lungeDistance: campRadius * 0.06,
    predatorRecoverDurationMs: 320,
    attackStyle: 'maul',
    catchRadius: 0,
    shakeDurationMs: 0,
    throwDurationMs: 0,
    throwDistance: 0,
  },
  'dog-raid': {
    entryDurationMs: 3_200,
    circleDurationMs: 1_900,
    ringRadius: campRadius * 0.145,
    orbitSpeed: 1.08,
    attackBeatMs: 860,
    pounceDurationMs: 240,
    catRecoverDurationMs: 320,
    swayRadius: campRadius * 0.012,
    pounceRadius: campRadius * 0.04,
    recoverRadius: campRadius * 0.13,
    pouncerCount: 3,
    lungeDurationMs: 180,
    lungeDistance: campRadius * 0.078,
    predatorRecoverDurationMs: 180,
    attackStyle: 'shake-throw',
    catchRadius: campRadius * 0.09,
    shakeDurationMs: 3_520,
    throwDurationMs: 120,
    throwDistance: campRadius * 2.88,
  },
  // The "predator" is the centre of a whole pack: quick nips from many mouths, no throwing.
  'rat-attack': {
    entryDurationMs: 3_400,
    circleDurationMs: 1_700,
    ringRadius: campRadius * 0.17,
    orbitSpeed: 0.7,
    attackBeatMs: 620,
    pounceDurationMs: 230,
    catRecoverDurationMs: 240,
    swayRadius: campRadius * 0.02,
    pounceRadius: campRadius * 0.06,
    recoverRadius: campRadius * 0.13,
    pouncerCount: 4,
    lungeDurationMs: 200,
    lungeDistance: campRadius * 0.05,
    predatorRecoverDurationMs: 200,
    attackStyle: 'snap',
    catchRadius: 0,
    shakeDurationMs: 0,
    throwDurationMs: 0,
    throwDistance: 0,
  },
})

const PREDATOR_RAID_FORMATION_RULES: Record<PredatorEventKind, PredatorRaidFormationRules> = {
  'fox-raid': {
    enteringFormation: 'screen',
    circlingFormation: 'surround',
    fightingFormation: 'collapse',
    lowDefenderFormation: 'screen',
    lowDefenderThreshold: 3,
    collapseMinDefenders: 4,
    screenArcFraction: 0.54,
    screenRadiusScale: 0.94,
    surroundRadiusScale: 1,
    collapseRadiusScale: 0.78,
  },
  'badger-raid': {
    enteringFormation: 'screen',
    circlingFormation: 'screen',
    fightingFormation: 'surround',
    lowDefenderFormation: 'screen',
    lowDefenderThreshold: 3,
    collapseMinDefenders: 5,
    screenArcFraction: 0.46,
    screenRadiusScale: 1.02,
    surroundRadiusScale: 1.06,
    collapseRadiusScale: 0.84,
  },
  'dog-raid': {
    enteringFormation: 'screen',
    circlingFormation: 'surround',
    fightingFormation: 'collapse',
    lowDefenderFormation: 'screen',
    lowDefenderThreshold: 4,
    collapseMinDefenders: 5,
    screenArcFraction: 0.58,
    screenRadiusScale: 0.96,
    surroundRadiusScale: 1,
    collapseRadiusScale: 0.72,
  },
  'rat-attack': {
    enteringFormation: 'screen',
    circlingFormation: 'screen',
    fightingFormation: 'surround',
    lowDefenderFormation: 'screen',
    lowDefenderThreshold: 4,
    collapseMinDefenders: 6,
    screenArcFraction: 0.62,
    screenRadiusScale: 1,
    surroundRadiusScale: 1,
    collapseRadiusScale: 0.8,
  },
}

const createId = (): string => Math.random().toString(36).slice(2, 10)

// Names already carried by authored cats in any clan. Newcomers who earn a warrior
// name must never be handed one of these, whichever clan is being played.
let reservedCanonCatNames: ReadonlySet<string> | null = null
const getReservedCanonCatNames = (): ReadonlySet<string> => {
  if (!reservedCanonCatNames) {
    const names = new Set<string>()
    for (const clanId of Object.keys(CLAN_CONTENT_REGISTRY) as SimulationClanId[]) {
      try {
        for (const cat of createClanStartingCats(clanId)) {
          names.add(cat.name)
        }
      } catch {
        // A clan without an authored roster simply reserves nothing.
      }
    }
    reservedCanonCatNames = names
  }
  return reservedCanonCatNames
}

const randomWorldEventDelay = (): number => WORLD_EVENT_MIN_DELAY_MS + Math.random() * WORLD_EVENT_RANDOM_DELAY_MS

const isSicknessEvent = (kind: WorldEventKind): kind is SicknessEventKind =>
  kind === 'whitecough-outbreak' || kind === 'greencough-wave' || kind === 'infected-wound-fever'

const isRespiratorySicknessEvent = (kind: WorldEventKind): kind is RespiratorySicknessEventKind =>
  kind === 'whitecough-outbreak' || kind === 'greencough-wave'

const isRespiratoryIllnessType = (illnessType: CatState['condition']['illnessType']): illnessType is 'whitecough' | 'greencough' =>
  illnessType === 'whitecough' || illnessType === 'greencough'

const isWoundFeverIllnessType = (illnessType: CatState['condition']['illnessType']): illnessType is 'fever' => illnessType === 'fever'

const isPredatorEvent = (kind: WorldEventKind): kind is PredatorEventKind =>
  kind === 'badger-raid' || kind === 'dog-raid' || kind === 'fox-raid' || kind === 'rat-attack'

const isNewcomerEvent = (kind: WorldEventKind): boolean => kind === 'outsider-visit' || kind === 'kittypet-join'

const getPredatorRaidProfile = (
  profiles: Readonly<Record<PredatorEventKind, PredatorRaidProfile>>,
  kind: PredatorEventKind,
): PredatorRaidProfile => profiles[kind]

const getPredatorRaidFormationRules = (kind: PredatorEventKind): PredatorRaidFormationRules => PREDATOR_RAID_FORMATION_RULES[kind]

const getPredatorRaidFormationRadiusScale = (rules: PredatorRaidFormationRules, formation: PredatorRaidFormation): number => {
  switch (formation) {
    case 'screen':
      return rules.screenRadiusScale
    case 'collapse':
      return rules.collapseRadiusScale
    case 'surround':
      return rules.surroundRadiusScale
  }
}

const getPredatorRaidNoun = (kind: PredatorEventKind): 'fox' | 'badger' | 'dog' | 'rat pack' =>
  kind === 'fox-raid' ? 'fox' : kind === 'badger-raid' ? 'badger' : kind === 'rat-attack' ? 'rat pack' : 'dog'

/** How cats talk about an attacker mid-sentence. Event labels are titles ("Fox in the Gorge") and read badly there. */
const getRaidAttackerPhrase = (kind: WorldEventKind): string =>
  kind === 'fox-raid' ? 'the fox' : kind === 'badger-raid' ? 'the badger' : kind === 'dog-raid' ? 'the dog' : 'the rats'

const chooseWeightedWorldEvent = (definitions: WorldEventDefinition[]): WorldEventDefinition | null => {
  const totalWeight = definitions.reduce((sum, definition) => sum + definition.weight, 0)
  if (totalWeight <= 0) {
    return null
  }

  let roll = Math.random() * totalWeight
  for (const definition of definitions) {
    roll -= definition.weight
    if (roll <= 0) {
      return definition
    }
  }

  return definitions[definitions.length - 1] ?? null
}

function wrapAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle))
}

function stepTowardAngle(current: number, target: number, maxStep: number): number {
  const delta = wrapAngle(target - current)
  if (Math.abs(delta) <= maxStep) {
    return target
  }

  return current + Math.sign(delta) * maxStep
}

function smoothstep01(value: number): number {
  const clamped = Math.max(0, Math.min(1, value))
  return clamped * clamped * (3 - 2 * clamped)
}

function lerpPoint(start: Vector3Like, end: Vector3Like, t: number): Vector3Like {
  return {
    x: start.x + (end.x - start.x) * t,
    y: start.y + (end.y - start.y) * t,
    z: start.z + (end.z - start.z) * t,
  }
}

function clampPointToCampRadius(x: number, z: number, maxRadius: number): { x: number; z: number } {
  const distance = Math.hypot(x, z)
  if (distance < 0.0001 || distance <= maxRadius) {
    return { x, z }
  }

  return {
    x: (x / distance) * maxRadius,
    z: (z / distance) * maxRadius,
  }
}

function getNearestWaterObject(x: number, z: number, objects: WorldObject[]): WorldObject | null {
  let nearest: WorldObject | null = null
  let nearestDistance = Number.POSITIVE_INFINITY

  for (const object of objects) {
    if (object.kind !== 'water') {
      continue
    }

    const distance = Math.hypot(object.position.x - x, object.position.z - z)
    if (distance < nearestDistance) {
      nearest = object
      nearestDistance = distance
    }
  }

  return nearest
}

function getFacingVector(facing: number): { x: number; z: number } {
  return {
    x: Math.sin(facing),
    z: Math.cos(facing),
  }
}

function getFrogHopDrive(timeSeconds: number, motionSeed: number, fleeing: boolean): number {
  const cycle = ((timeSeconds * (fleeing ? 2.4 : 1.7) + motionSeed * 0.37) % 1 + 1) % 1
  if (cycle < 0.18) {
    return 0
  }
  if (cycle < 0.58) {
    return 0.45 + Math.sin(((cycle - 0.18) / 0.4) * Math.PI) * (fleeing ? 1.55 : 1.05)
  }
  if (cycle < 0.82) {
    return 0.18
  }

  return 0
}

const VALID_MAJOR_EVENT_KINDS = new Set<MajorEventKind>(['birth', 'death', 'illness', 'survival', 'weather', 'predator', 'visitor', 'joining', 'succession'])
const VALID_MAJOR_EVENT_TONES = new Set<MajorEventTone>(['story', 'warning', 'critical'])
const VALID_WORLD_EVENT_KINDS = new Set<WorldEventKind>([
  'thunderstorm',
  'badger-raid',
  'dog-raid',
  'fox-raid',
  'rat-attack',
  'outsider-visit',
  'kittypet-join',
  'whitecough-outbreak',
  'greencough-wave',
  'infected-wound-fever',
])
const VALID_WORLD_EVENT_SEVERITIES = new Set<ActiveWorldEvent['severity']>(['minor', 'moderate', 'severe'])
const VALID_CAT_CEREMONY_KINDS = new Set<CatCeremonyKind>(['apprentice', 'warrior', 'leader-succession', 'deputy-succession'])
const VALID_NEWCOMER_EVENT_PHASES = new Set<NonNullable<ActiveWorldEvent['newcomerPhase']>>(['arrival', 'join-decision'])
const VALID_NEWCOMER_JOIN_DECISIONS = new Set<NewcomerJoinDecision>(['accept', 'deny'])
const VALID_PREDATOR_RAID_FORMATIONS = new Set<PredatorRaidFormation>(['screen', 'surround', 'collapse'])
const VALID_PREDATOR_RAID_PHASES = new Set<PredatorRaidState['phase']>(['entering', 'circling', 'fighting'])
const VALID_PREDATOR_RAID_CAT_PHASES = new Set<PredatorRaidParticipantState['phase']>(['closing', 'circling', 'pouncing', 'recovering', 'caught', 'thrown'])
const VALID_PREDATOR_RAID_ATTACK_PHASES = new Set<PredatorRaidState['predatorAttackPhase']>(['circling', 'lunging', 'shaking', 'throwing', 'recovering'])
const SAVE_STATE_STORAGE_KEY_PREFIX = 'iso-cats:clan-save:v1:'

export type PersistedClanSaveStatus = 'missing' | 'available' | 'invalid'

interface PersistedSimulationState {
  snapshot: SimulationSnapshot
  seasonElapsedMs: number
  nextWorldEventMs: number
  generatedCatIndex: number
  recentWorldEventCooldowns: Array<[WorldEventKind, number]>
}

interface PersistedClanSaveEnvelope {
  version: 1
  clanId: SimulationClanId
  savedAt: number
  currentMoon: number
  currentSeason: SeasonName
  timeOfDay: number
  state: PersistedSimulationState
}

export interface PersistedClanSaveSummary {
  clanId: SimulationClanId
  savedAt: number
  currentMoon: number
  currentSeason: SeasonName
  timeOfDay: number
}

export interface PersistedClanSaveInfo {
  status: PersistedClanSaveStatus
  summary: PersistedClanSaveSummary | null
}

function canUseSaveStateStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
}

function getClanSaveStorageKey(clanId: SimulationClanId): string {
  return `${SAVE_STATE_STORAGE_KEY_PREFIX}${clanId}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object'
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string')
}

function isVector3Like(value: unknown): value is Vector3Like {
  return isRecord(value) && isFiniteNumber(value.x) && isFiniteNumber(value.y) && isFiniteNumber(value.z)
}

function isCatCeremonyKind(value: unknown): value is CatCeremonyKind {
  return VALID_CAT_CEREMONY_KINDS.has(value as CatCeremonyKind)
}

function isPredatorRaidFormation(value: unknown): value is PredatorRaidFormation {
  return VALID_PREDATOR_RAID_FORMATIONS.has(value as PredatorRaidFormation)
}

function isPredatorRaidPhase(value: unknown): value is PredatorRaidState['phase'] {
  return VALID_PREDATOR_RAID_PHASES.has(value as PredatorRaidState['phase'])
}

function isPredatorRaidParticipantPhase(value: unknown): value is PredatorRaidParticipantState['phase'] {
  return VALID_PREDATOR_RAID_CAT_PHASES.has(value as PredatorRaidParticipantState['phase'])
}

function isPredatorRaidAttackPhase(value: unknown): value is PredatorRaidState['predatorAttackPhase'] {
  return VALID_PREDATOR_RAID_ATTACK_PHASES.has(value as PredatorRaidState['predatorAttackPhase'])
}

function isPersistedPredatorRaidParticipantState(value: unknown): value is PredatorRaidParticipantState {
  if (!isRecord(value)) {
    return false
  }

  return (
    typeof value.catId === 'string' &&
    isFiniteNumber(value.slotIndex) &&
    isFiniteNumber(value.orbitAngle) &&
    isFiniteNumber(value.orbitRadius) &&
    isPredatorRaidParticipantPhase(value.phase) &&
    isFiniteNumber(value.phaseElapsedMs) &&
    isVector3Like(value.targetPosition)
  )
}

function isPersistedPredatorRaidState(value: unknown): value is PredatorRaidState {
  if (!isRecord(value)) {
    return false
  }

  return (
    isPredatorRaidPhase(value.phase) &&
    isFiniteNumber(value.phaseElapsedMs) &&
    isPredatorRaidFormation(value.chosenFormation) &&
    (typeof value.formationOverride === 'undefined' || value.formationOverride === null || isPredatorRaidFormation(value.formationOverride)) &&
    isFiniteNumber(value.attackBeatIndex) &&
    isFiniteNumber(value.attackBeatElapsedMs) &&
    isFiniteNumber(value.attackBeatDurationMs) &&
    typeof value.attackBeatCatchesTarget === 'boolean' &&
    isVector3Like(value.predatorPosition) &&
    isFiniteNumber(value.predatorFacing) &&
    isVector3Like(value.entryStartPosition) &&
    isFiniteNumber(value.ringRadius) &&
    Array.isArray(value.participantStates) &&
    value.participantStates.every((participant) => isPersistedPredatorRaidParticipantState(participant)) &&
    isStringArray(value.pouncingCatIds) &&
    (typeof value.predatorTargetCatId === 'undefined' || typeof value.predatorTargetCatId === 'string') &&
    typeof value.predatorTargetCaught === 'boolean' &&
    isPredatorRaidAttackPhase(value.predatorAttackPhase) &&
    isFiniteNumber(value.predatorAttackPhaseElapsedMs) &&
    (typeof value.predatorAttackTargetPosition === 'undefined' || isVector3Like(value.predatorAttackTargetPosition)) &&
    (typeof value.predatorThrowTargetPosition === 'undefined' || isVector3Like(value.predatorThrowTargetPosition))
  )
}

function isPersistedActiveWorldEvent(value: unknown): value is ActiveWorldEvent {
  if (!isRecord(value)) {
    return false
  }

  if (typeof value.kind !== 'string' || !VALID_WORLD_EVENT_KINDS.has(value.kind as WorldEventKind)) {
    return false
  }

  const kind = value.kind as WorldEventKind
  return (
    typeof value.id === 'string' &&
    typeof value.label === 'string' &&
    VALID_WORLD_EVENT_SEVERITIES.has(value.severity as ActiveWorldEvent['severity']) &&
    isFiniteNumber(value.elapsedMs) &&
    isFiniteNumber(value.durationMs) &&
    isStringArray(value.participantIds) &&
    isStringArray(value.affectedCatIds) &&
    (typeof value.visitorCatId === 'undefined' || typeof value.visitorCatId === 'string') &&
    (typeof value.targetPosition === 'undefined' || isVector3Like(value.targetPosition)) &&
    (!isPredatorEvent(kind) ? typeof value.predatorRaid === 'undefined' : isPersistedPredatorRaidState(value.predatorRaid)) &&
    (typeof value.newcomerPhase === 'undefined' || VALID_NEWCOMER_EVENT_PHASES.has(value.newcomerPhase as NonNullable<ActiveWorldEvent['newcomerPhase']>)) &&
    (typeof value.joinDecision === 'undefined' || value.joinDecision === null || VALID_NEWCOMER_JOIN_DECISIONS.has(value.joinDecision as NewcomerJoinDecision)) &&
    (typeof value.joinDecisionElapsedMs === 'undefined' || isFiniteNumber(value.joinDecisionElapsedMs)) &&
    (typeof value.joinDecisionDurationMs === 'undefined' || isFiniteNumber(value.joinDecisionDurationMs)) &&
    (typeof value.joinDecisionAutoResolved === 'undefined' || typeof value.joinDecisionAutoResolved === 'boolean') &&
    (typeof value.joinRequestEmitted === 'undefined' || typeof value.joinRequestEmitted === 'boolean') &&
    typeof value.resolutionEmitted === 'boolean'
  )
}

function isPersistedSimulationState(value: unknown): value is PersistedSimulationState {
  if (!isRecord(value)) {
    return false
  }

  const snapshot = value.snapshot
  return (
    isRecord(snapshot) &&
    Array.isArray(snapshot.cats) &&
    Array.isArray(snapshot.objects) &&
    Array.isArray(snapshot.prey) &&
    isRecord(snapshot.resources) &&
    Array.isArray(snapshot.fallenMarkers) &&
    Array.isArray(snapshot.birthNamingPrompts) &&
    typeof snapshot.currentMoon === 'number' &&
    typeof snapshot.timeOfDay === 'number' &&
    typeof snapshot.currentSeason === 'string' &&
    Array.isArray(snapshot.activeWorldEvents) &&
    snapshot.activeWorldEvents.every((event) => isPersistedActiveWorldEvent(event)) &&
    Array.isArray(snapshot.notificationHistory) &&
    typeof snapshot.simulationSpeedMultiplier === 'number' &&
    typeof value.seasonElapsedMs === 'number' &&
    typeof value.nextWorldEventMs === 'number' &&
    typeof value.generatedCatIndex === 'number' &&
    Array.isArray(value.recentWorldEventCooldowns)
  )
}

function isPersistedClanSaveEnvelope(value: unknown): value is PersistedClanSaveEnvelope {
  if (!isRecord(value)) {
    return false
  }

  return (
    value.version === 1 &&
    typeof value.clanId === 'string' &&
    typeof value.savedAt === 'number' &&
    typeof value.currentMoon === 'number' &&
    typeof value.currentSeason === 'string' &&
    typeof value.timeOfDay === 'number' &&
    isPersistedSimulationState(value.state)
  )
}

function inspectPersistedClanSave(clanId: SimulationClanId): {
  status: PersistedClanSaveStatus
  save: PersistedClanSaveEnvelope | null
} {
  if (!canUseSaveStateStorage()) {
    return { status: 'missing', save: null }
  }

  try {
    const serialized = window.localStorage.getItem(getClanSaveStorageKey(clanId))
    if (!serialized) {
      return { status: 'missing', save: null }
    }

    const parsed = JSON.parse(serialized)
    if (!isPersistedClanSaveEnvelope(parsed) || parsed.clanId !== clanId) {
      return { status: 'invalid', save: null }
    }

    return { status: 'available', save: parsed }
  } catch {
    return { status: 'invalid', save: null }
  }
}

function loadPersistedClanSave(clanId: SimulationClanId): PersistedClanSaveEnvelope | null {
  return inspectPersistedClanSave(clanId).save
}

function toPersistedClanSaveSummary(save: PersistedClanSaveEnvelope): PersistedClanSaveSummary {
  return {
    clanId: save.clanId,
    savedAt: save.savedAt,
    currentMoon: save.currentMoon,
    currentSeason: save.currentSeason,
    timeOfDay: save.timeOfDay,
  }
}

function persistClanSave(clanId: SimulationClanId, save: PersistedClanSaveEnvelope | null): boolean {
  if (!canUseSaveStateStorage()) {
    return false
  }

  try {
    const storageKey = getClanSaveStorageKey(clanId)
    if (!save) {
      window.localStorage.removeItem(storageKey)
      return true
    }

    window.localStorage.setItem(storageKey, JSON.stringify(save))
    return true
  } catch {
    // Storage failures should not interrupt simulation updates.
    return false
  }
}

function canUseNotificationHistoryStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
}

function isPersistedNotificationHistoryEntry(value: unknown): value is NotificationHistoryEntry {
  if (!value || typeof value !== 'object') {
    return false
  }

  const entry = value as Partial<NotificationHistoryEntry>
  return (
    typeof entry.id === 'string' &&
    VALID_MAJOR_EVENT_KINDS.has(entry.kind as MajorEventKind) &&
    VALID_MAJOR_EVENT_TONES.has(entry.tone as MajorEventTone) &&
    typeof entry.title === 'string' &&
    typeof entry.message === 'string' &&
    (typeof entry.catId === 'undefined' || typeof entry.catId === 'string') &&
    typeof entry.recordedSeason === 'string' &&
    typeof entry.recordedTimeOfDay === 'number'
  )
}

function getNotificationHistoryStorageKey(clanId: SimulationClanId): string {
  return `${NOTIFICATION_HISTORY_STORAGE_KEY_PREFIX}${clanId}`
}

function parsePersistedNotificationHistory(serialized: string | null): NotificationHistoryEntry[] {
  if (!serialized) {
    return []
  }

  try {
    const parsed = JSON.parse(serialized)
    if (!Array.isArray(parsed)) {
      return []
    }

    return parsed.filter(isPersistedNotificationHistoryEntry).slice(-MAX_NOTIFICATION_HISTORY)
  } catch {
    return []
  }
}

function loadPersistedNotificationHistory(clanId: SimulationClanId): NotificationHistoryEntry[] {
  if (!canUseNotificationHistoryStorage()) {
    return []
  }

  const scopedHistory = parsePersistedNotificationHistory(window.localStorage.getItem(getNotificationHistoryStorageKey(clanId)))
  if (scopedHistory.length > 0 || clanId !== 'river') {
    return scopedHistory
  }

  return parsePersistedNotificationHistory(window.localStorage.getItem(LEGACY_NOTIFICATION_HISTORY_STORAGE_KEY))
}

function persistNotificationHistory(clanId: SimulationClanId, history: NotificationHistoryEntry[]): void {
  if (!canUseNotificationHistoryStorage()) {
    return
  }

  try {
    const storageKey = getNotificationHistoryStorageKey(clanId)
    if (history.length === 0) {
      window.localStorage.removeItem(storageKey)
      if (clanId === 'river') {
        window.localStorage.removeItem(LEGACY_NOTIFICATION_HISTORY_STORAGE_KEY)
      }
      return
    }

    window.localStorage.setItem(storageKey, JSON.stringify(history.slice(-MAX_NOTIFICATION_HISTORY)))
    if (clanId === 'river') {
      window.localStorage.removeItem(LEGACY_NOTIFICATION_HISTORY_STORAGE_KEY)
    }
  } catch {
    // Storage failures should not interrupt simulation updates.
  }
}

type CatDecisionDebugEvent =
  | 'selected-autonomy-action'
  | 'started-action'
  | 'queued-action'
  | 'cancelled-action'
  | 'completed-action'
  | 'movement-stalled'
  | 'movement-recovered'

interface CatDecisionDebugEntry {
  sequence: number
  event: CatDecisionDebugEvent
  catId: string
  catName: string
  actionId: string | null
  phase: ActionInstance['phase'] | null
  source: ActionSource | 'system'
  targetType: ActionInstance['targetType'] | null
  targetId: string | null
  targetLabel: string | null
  note: string
  queueLength: number
  currentMoon: number
  timeOfDay: number
  position: Vector3Like
  destination?: Vector3Like
  movementTarget?: Vector3Like
  distanceToDestination?: number
  distanceToMovementTarget?: number
  progress?: number
}

interface CatMovementDebugState {
  actionKey: string | null
  noProgressMs: number
  stalled: boolean
}

export class Simulation {
  private readonly world: ClanWorldProvider
  private readonly clanId: SimulationClanId
  private readonly content: ClanContentProvider
  private readonly campRadius: number
  private readonly newcomerPopulationCap: number
  private readonly frogCampRoamRadius: number
  private readonly predatorRaidProfiles: Record<PredatorEventKind, PredatorRaidProfile>
  private readonly fallenMarkerAnchors: Vector3Like[]
  private readonly cats: CatState[]
  private readonly objects: WorldObject[]
  private readonly prey: PreyState[]
  private readonly fallenMarkers: FallenMarker[] = []
  private readonly resources: SimulationSnapshot['resources']
  private currentMoon = 0
  private timeOfDay = 6.5
  private currentSeason: SeasonName = 'newleaf'
  private seasonElapsedMs = 0
  private lastPlayerCommandAt = new Map<string, number>()
  private majorEvents: MajorEvent[] = []
  private soundCues: SoundCue[] = []
  private pendingBirthNamingPrompts: BirthNamingPrompt[] = []
  private readonly notificationHistory: NotificationHistoryEntry[] = []
  private activeWorldEvents: ActiveWorldEvent[] = []
  private recentWorldEventCooldowns = new Map<WorldEventKind, number>()
  private readonly catDecisionDebugLog: CatDecisionDebugEntry[] = []
  private readonly catMovementDebugState = new Map<string, CatMovementDebugState>()
  private catDecisionDebugSequence = 0
  private readonly catTravelWatch = new Map<string, { actionInstanceId: string; anchorX: number; anchorZ: number; anchoredMs: number; totalMs: number }>()
  private nextWorldEventMs = WORLD_EVENT_INITIAL_DELAY_MS
  private generatedCatIndex = 0
  private simulationSpeedMultiplier: SimulationSpeedMultiplier = DEFAULT_SIMULATION_SPEED_MULTIPLIER
  private herbLowWarningActive = false
  private mossLowWarningActive = false
  private msUntilNextHerbWarning = 0
  private msUntilNextMossWarning = 0

  public constructor(clanId: SimulationClanId, initialState?: PersistedSimulationState | null) {
    this.world = getClanWorldProvider(clanId)
    this.clanId = clanId
    this.content = getClanContentProvider(clanId)
    this.campRadius = this.world.layout.campRadius
    this.newcomerPopulationCap = Math.max(
      MIN_NEWCOMER_POPULATION_CAP,
      createClanStartingCats(clanId).filter((cat) => cat.role !== 'kit').length + NEWCOMER_ROOM_ABOVE_STARTING_ROSTER,
    )
    this.frogCampRoamRadius = this.campRadius * FROG_CAMP_ROAM_RADIUS_RATIO
    this.predatorRaidProfiles = createPredatorRaidProfiles(this.campRadius)
    this.fallenMarkerAnchors = this.world.layout.createFallenMarkerAnchors()

    if (initialState) {
      const snapshot = structuredClone(initialState.snapshot)
      this.resources = snapshot.resources
      this.cats = snapshot.cats
      this.objects = snapshot.objects
      // Den looks come from the current layout, so older saves pick up newer artwork.
      const authoredObjects = new Map(this.world.layout.createCampObjects().map((object) => [object.id, object]))
      for (const object of this.objects) {
        object.denStyle = authoredObjects.get(object.id)?.denStyle
        object.rockVariant = authoredObjects.get(object.id)?.rockVariant
      }
      this.prey = snapshot.prey
      this.fallenMarkers.push(...snapshot.fallenMarkers)
      this.pendingBirthNamingPrompts = snapshot.birthNamingPrompts
      this.currentMoon = snapshot.currentMoon
      this.timeOfDay = snapshot.timeOfDay
      this.currentSeason = snapshot.currentSeason
      this.seasonElapsedMs = Math.max(0, initialState.seasonElapsedMs)
      this.notificationHistory.push(...snapshot.notificationHistory)
      this.activeWorldEvents = snapshot.activeWorldEvents
      this.normalizeLoadedCats()
      this.normalizeCatPositions()
      this.normalizeLoadedActiveWorldEvents()
      this.normalizePreyHeights()
      this.recentWorldEventCooldowns = new Map(
        initialState.recentWorldEventCooldowns.filter(
          (entry): entry is [WorldEventKind, number] =>
            Array.isArray(entry) && entry.length === 2 && typeof entry[0] === 'string' && typeof entry[1] === 'number',
        ),
      )
      this.nextWorldEventMs = Math.max(0, initialState.nextWorldEventMs)
      this.generatedCatIndex = Math.max(0, Math.floor(initialState.generatedCatIndex))
      this.simulationSpeedMultiplier = snapshot.simulationSpeedMultiplier
      return
    }

    const herbStores = structuredClone(this.content.herbs.initialStores)
    this.resources = {
      freshKill: 10,
      herbs: getTotalHerbBundles(herbStores),
      moss: 22,
      herbStores,
    }
    this.cats = createClanStartingCats(clanId)
    this.objects = this.world.layout.createCampObjects()
    this.normalizeCatPositions()
    this.prey = this.createInitialPrey(this.world.layout.createInitialPrey())
    this.normalizePreyHeights()
    this.notificationHistory.push(...loadPersistedNotificationHistory(this.clanId))
  }

  public static getSavedClanStateInfo(clanId: SimulationClanId): PersistedClanSaveInfo {
    const inspected = inspectPersistedClanSave(clanId)
    return {
      status: inspected.status,
      summary: inspected.save ? toPersistedClanSaveSummary(inspected.save) : null,
    }
  }

  public static hasSavedClanState(clanId: SimulationClanId): boolean {
    return inspectPersistedClanSave(clanId).status === 'available'
  }

  public static createForLaunch(clanId: SimulationClanId, mode: 'new' | 'continue' = 'new'): Simulation {
    if (mode === 'continue') {
      const savedState = loadPersistedClanSave(clanId)
      if (savedState) {
        return new Simulation(clanId, savedState.state)
      }
    }

    return new Simulation(clanId)
  }

  public static clearSavedClanState(clanId: SimulationClanId, clearNotificationHistory = false): void {
    persistClanSave(clanId, null)
    if (clearNotificationHistory) {
      persistNotificationHistory(clanId, [])
    }
  }

  private normalizeLoadedCats(): void {
    for (const cat of this.cats) {
      const pendingCeremony = cat.lifecycle.pendingCeremony
      if (!isCatCeremonyKind(pendingCeremony)) {
        cat.lifecycle.pendingCeremony = null
        continue
      }

      if (cat.lifeState !== 'living') {
        cat.lifecycle.pendingCeremony = null
        continue
      }

      if (pendingCeremony === 'apprentice' && cat.role !== 'kit') {
        cat.lifecycle.pendingCeremony = null
        continue
      }

      if (pendingCeremony === 'warrior' && cat.role !== 'apprentice') {
        cat.lifecycle.pendingCeremony = null
        continue
      }

      if (pendingCeremony === 'leader-succession' && cat.role !== 'leader') {
        cat.lifecycle.pendingCeremony = null
        continue
      }

      if (pendingCeremony === 'deputy-succession' && cat.role !== 'deputy') {
        cat.lifecycle.pendingCeremony = null
      }
    }
  }

  private normalizeLoadedActiveWorldEvents(): void {
    this.activeWorldEvents = this.activeWorldEvents.filter((event) => {
      event.elapsedMs = Math.max(0, event.elapsedMs)
      event.durationMs = Math.max(0, event.durationMs)

      if (!isPredatorEvent(event.kind)) {
        return true
      }

      return this.normalizeLoadedPredatorRaidEvent(event)
    })
  }

  private normalizeLoadedPredatorRaidEvent(event: ActiveWorldEvent): boolean {
    if (!event.predatorRaid || !isPredatorEvent(event.kind)) {
      return false
    }

    event.targetPosition ??= this.createEventTargetPosition(event.kind)

    const foxRaid = event.predatorRaid
    const livingCatIds = new Set(this.cats.filter((cat) => cat.lifeState === 'living').map((cat) => cat.id))
    foxRaid.phaseElapsedMs = Math.max(0, foxRaid.phaseElapsedMs)
    foxRaid.attackBeatIndex = Math.max(0, Math.floor(foxRaid.attackBeatIndex))
    foxRaid.attackBeatElapsedMs = Math.max(0, foxRaid.attackBeatElapsedMs)
    foxRaid.attackBeatDurationMs = Math.max(0, foxRaid.attackBeatDurationMs)
    foxRaid.formationOverride = foxRaid.formationOverride && isPredatorRaidFormation(foxRaid.formationOverride) ? foxRaid.formationOverride : null
    foxRaid.predatorFacing = wrapAngle(foxRaid.predatorFacing)
    foxRaid.predatorPosition.y = this.getSurfaceHeight(foxRaid.predatorPosition.x, foxRaid.predatorPosition.z)
    foxRaid.entryStartPosition.y = this.getSurfaceHeight(foxRaid.entryStartPosition.x, foxRaid.entryStartPosition.z)

    if (foxRaid.predatorAttackTargetPosition) {
      foxRaid.predatorAttackTargetPosition.y = this.getSurfaceHeight(foxRaid.predatorAttackTargetPosition.x, foxRaid.predatorAttackTargetPosition.z)
    } else {
      foxRaid.predatorAttackTargetPosition = { ...event.targetPosition }
    }

    if (foxRaid.predatorThrowTargetPosition) {
      foxRaid.predatorThrowTargetPosition.y = this.getSurfaceHeight(foxRaid.predatorThrowTargetPosition.x, foxRaid.predatorThrowTargetPosition.z)
    }

    foxRaid.participantStates = foxRaid.participantStates
      .filter((participant) => livingCatIds.has(participant.catId))
      .map((participant) => ({
        ...participant,
        slotIndex: Math.max(0, Math.floor(participant.slotIndex)),
        phaseElapsedMs: Math.max(0, participant.phaseElapsedMs),
        targetPosition: {
          ...participant.targetPosition,
          y: this.getSurfaceHeight(participant.targetPosition.x, participant.targetPosition.z),
        },
      }))

    foxRaid.pouncingCatIds = [...new Set(foxRaid.pouncingCatIds.filter((catId) => livingCatIds.has(catId)))]
    if (!foxRaid.predatorTargetCatId || !livingCatIds.has(foxRaid.predatorTargetCatId)) {
      foxRaid.predatorTargetCatId = undefined
      foxRaid.predatorTargetCaught = false
    }

    this.syncPredatorRaidParticipants(event)
    if (foxRaid.predatorTargetCatId && !foxRaid.participantStates.some((participant) => participant.catId === foxRaid.predatorTargetCatId)) {
      foxRaid.predatorTargetCatId = undefined
      foxRaid.predatorTargetCaught = false
    }

    return true
  }

  private getWorldEventDefinition(kind: WorldEventKind): WorldEventDefinition | null {
    return this.content.events.definitions.find((definition) => definition.kind === kind) ?? null
  }

  private getPreyBehavior(kind: PreyKind) {
    return (
      this.content.prey.behaviorByKind[kind] ??
      ({ idleSpeed: 0.86, fleeSpeed: 3.05, alertRadius: 5, idleRadius: 0.54, maxRadius: 3.4, zigZag: 0.42 } as const)
    )
  }

  private getSurfaceHeight(x: number, z: number): number {
    return this.world.terrain.getSurfaceHeight(x, z)
  }

  private isPointInWater(x: number, z: number): boolean {
    return this.world.terrain.isPointInWater(x, z)
  }

  private isPointInFishWater(x: number, z: number): boolean {
    return this.world.terrain.isPointInFishWater(x, z)
  }

  private projectPointToFishWaterBand(x: number, z: number): Vector3Like {
    return this.world.terrain.projectPointToFishWaterBand(x, z)
  }

  private isCatSwimming(cat: CatState): boolean {
    return cat.lifeState === 'living' && this.isPointInWater(cat.position.x, cat.position.z)
  }

  public getSnapshot(): SimulationSnapshot {
    return {
      clanId: this.clanId,
      cats: this.cats,
      objects: this.objects,
      prey: this.prey,
      resources: this.resources,
      fallenMarkers: this.fallenMarkers,
      birthNamingPrompts: this.pendingBirthNamingPrompts,
      currentMoon: this.currentMoon,
      timeOfDay: this.timeOfDay,
      currentSeason: this.currentSeason,
      activeWorldEvents: this.activeWorldEvents,
      notificationHistory: this.notificationHistory,
      simulationSpeedMultiplier: this.simulationSpeedMultiplier,
    }
  }

  public getCatDecisionDebugLog(catId?: string, limit = 80): CatDecisionDebugEntry[] {
    const normalizedLimit = Math.max(1, Math.floor(limit))
    const filteredEntries = catId ? this.catDecisionDebugLog.filter((entry) => entry.catId === catId) : this.catDecisionDebugLog
    return structuredClone(filteredEntries.slice(Math.max(0, filteredEntries.length - normalizedLimit)))
  }

  public clearCatDecisionDebugLog(catId?: string): void {
    if (!catId) {
      this.catDecisionDebugLog.length = 0
      this.catMovementDebugState.clear()
      return
    }

    const keptEntries = this.catDecisionDebugLog.filter((entry) => entry.catId !== catId)
    this.catDecisionDebugLog.length = 0
    this.catDecisionDebugLog.push(...keptEntries)
    this.catMovementDebugState.delete(catId)
  }

  private recordCatDecisionDebug(
    cat: CatState,
    event: CatDecisionDebugEvent,
    note: string,
    details: Partial<
      Pick<
        CatDecisionDebugEntry,
        | 'actionId'
        | 'phase'
        | 'source'
        | 'targetType'
        | 'targetId'
        | 'targetLabel'
        | 'destination'
        | 'movementTarget'
        | 'distanceToDestination'
        | 'distanceToMovementTarget'
        | 'progress'
      >
    > = {},
  ): void {
    const entry: CatDecisionDebugEntry = {
      sequence: ++this.catDecisionDebugSequence,
      event,
      catId: cat.id,
      catName: cat.name,
      actionId: details.actionId ?? cat.currentAction?.actionId ?? null,
      phase: details.phase ?? cat.currentAction?.phase ?? null,
      source: details.source ?? cat.currentAction?.source ?? 'system',
      targetType: details.targetType ?? cat.currentAction?.targetType ?? null,
      targetId: details.targetId ?? cat.currentAction?.targetId ?? null,
      targetLabel: details.targetLabel ?? cat.currentAction?.targetLabel ?? null,
      note,
      queueLength: cat.queue.length,
      currentMoon: this.currentMoon,
      timeOfDay: Math.round(this.timeOfDay * 100) / 100,
      position: { ...cat.position },
      ...(details.destination ? { destination: { ...details.destination } } : {}),
      ...(details.movementTarget ? { movementTarget: { ...details.movementTarget } } : {}),
      ...(details.distanceToDestination !== undefined ? { distanceToDestination: details.distanceToDestination } : {}),
      ...(details.distanceToMovementTarget !== undefined ? { distanceToMovementTarget: details.distanceToMovementTarget } : {}),
      ...(details.progress !== undefined ? { progress: details.progress } : {}),
    }

    this.catDecisionDebugLog.push(entry)
    if (this.catDecisionDebugLog.length > MAX_CAT_DECISION_DEBUG_ENTRIES) {
      this.catDecisionDebugLog.splice(0, this.catDecisionDebugLog.length - MAX_CAT_DECISION_DEBUG_ENTRIES)
    }
  }

  private getCatMovementDebugActionKey(action: Pick<ActionInstance, 'actionId' | 'phase' | 'targetId' | 'targetLabel' | 'targetPosition'>): string {
    const targetKey =
      action.targetId ??
      action.targetLabel ??
      (action.targetPosition ? `${Math.round(action.targetPosition.x * 10)}:${Math.round(action.targetPosition.z * 10)}` : 'self')
    return `${action.actionId}:${action.phase}:${targetKey}`
  }

  /**
   * Travel watchdog. A cat that stays in the moving phase without leaving a small
   * anchor circle (or that travels for an implausibly long time) has an unreachable
   * target. Returns true when the action was abandoned so the cat can re-plan
   * instead of pacing against terrain until it starves or dehydrates.
   */
  private abandonActionIfTravelStuck(cat: CatState, action: ActionInstance, deltaMs: number): boolean {
    const watch = this.catTravelWatch.get(cat.id)
    if (!watch || watch.actionInstanceId !== action.id) {
      this.catTravelWatch.set(cat.id, {
        actionInstanceId: action.id,
        anchorX: cat.position.x,
        anchorZ: cat.position.z,
        anchoredMs: 0,
        totalMs: 0,
      })
      return false
    }

    watch.totalMs += deltaMs
    if (Math.hypot(cat.position.x - watch.anchorX, cat.position.z - watch.anchorZ) > CAT_TRAVEL_ANCHOR_RADIUS) {
      watch.anchorX = cat.position.x
      watch.anchorZ = cat.position.z
      watch.anchoredMs = 0
    } else {
      watch.anchoredMs += deltaMs
    }

    if (watch.anchoredMs < CAT_TRAVEL_STUCK_ABANDON_MS && watch.totalMs < CAT_TRAVEL_MAX_DURATION_MS) {
      return false
    }

    const destinationLabel = action.targetLabel ?? action.label
    const thought = `${cat.name} cannot find a way to ${destinationLabel} and gives up for now.`
    this.recordCatDecisionDebug(cat, 'cancelled-action', thought, {
      actionId: action.actionId,
      phase: action.phase,
      source: action.source,
      targetType: action.targetType,
      targetId: action.targetId ?? null,
      targetLabel: action.targetLabel ?? null,
    })
    if (action.targetType === 'prey' && action.targetId) {
      const prey = this.prey.find((entry) => entry.id === action.targetId)
      if (prey && prey.reaction.sourceCatId === cat.id) {
        clearPreyReaction(prey)
      }
    }
    cat.lastActionId = action.actionId
    cat.cooldowns[action.actionId] = Math.max(getActionCooldown(action.actionId), CAT_TRAVEL_ABANDON_COOLDOWN_MS)
    cat.currentAction = null
    cat.recentThought = thought
    this.catTravelWatch.delete(cat.id)
    this.resetCatMovementDebugState(cat.id)
    if (cat.queue.length === 0) {
      cat.autonomyMode = 'autonomous'
    }
    return true
  }

  private resetCatMovementDebugState(catId: string): void {
    this.catMovementDebugState.delete(catId)
  }

  private trackCatMovementDebug(
    cat: CatState,
    action: Pick<ActionInstance, 'actionId' | 'phase' | 'source' | 'targetType' | 'targetId' | 'targetLabel' | 'targetPosition'>,
    deltaMs: number,
    destination: Vector3Like,
    movementTarget: Vector3Like,
    distanceToDestination: number,
    distanceToMovementTarget: number,
    progress: number,
    stallNote: string,
    recoveryNote: string,
  ): void {
    const actionKey = this.getCatMovementDebugActionKey(action)
    const existingState = this.catMovementDebugState.get(cat.id)
    const state = existingState && existingState.actionKey === actionKey ? existingState : { actionKey, noProgressMs: 0, stalled: false }
    if (state !== existingState) {
      this.catMovementDebugState.set(cat.id, state)
    }

    if (progress > CAT_MOVEMENT_PROGRESS_EPSILON) {
      if (state.stalled) {
        this.recordCatDecisionDebug(cat, 'movement-recovered', recoveryNote, {
          actionId: action.actionId,
          phase: action.phase,
          source: action.source,
          targetType: action.targetType,
          targetId: action.targetId ?? null,
          targetLabel: action.targetLabel ?? null,
          destination,
          movementTarget,
          distanceToDestination,
          distanceToMovementTarget,
          progress,
        })
      }
      state.noProgressMs = 0
      state.stalled = false
      return
    }

    state.noProgressMs += deltaMs
    if (!state.stalled && state.noProgressMs >= CAT_MOVEMENT_STALL_THRESHOLD_MS) {
      state.stalled = true
      this.recordCatDecisionDebug(cat, 'movement-stalled', stallNote, {
        actionId: action.actionId,
        phase: action.phase,
        source: action.source,
        targetType: action.targetType,
        targetId: action.targetId ?? null,
        targetLabel: action.targetLabel ?? null,
        destination,
        movementTarget,
        distanceToDestination,
        distanceToMovementTarget,
        progress,
      })
    }
  }

  public getAuthoritySummary(): ClanAuthoritySummary {
    const leader = this.cats.find((cat) => cat.lifeState === 'living' && cat.role === 'leader') ?? null
    const deputy = this.cats.find((cat) => cat.lifeState === 'living' && cat.role === 'deputy') ?? null
    const medicineCats = this.cats.filter((cat) => cat.lifeState === 'living' && cat.role === 'medicine-cat')
    const pendingLeader = this.cats.find((cat) => cat.lifeState === 'living' && cat.lifecycle.pendingCeremony === 'leader-succession') ?? null
    const pendingDeputy = this.cats.find((cat) => cat.lifeState === 'living' && cat.lifecycle.pendingCeremony === 'deputy-succession') ?? null

    return {
      leaderName: leader?.name ?? null,
      deputyName: deputy?.name ?? null,
      medicineCatNames: medicineCats.map((cat) => cat.name),
      leaderVacant: !leader,
      deputyVacant: !deputy,
      medicineCatVacant: medicineCats.length === 0,
      pendingLeaderName: pendingLeader?.name ?? null,
      pendingDeputyName: pendingDeputy?.name ?? null,
    }
  }

  public getConditionSummary(): ClanConditionSummary {
    const livingCats = this.cats.filter((cat) => cat.lifeState === 'living')
    const sickCount = livingCats.filter((cat) => cat.condition.illness >= 18 || cat.condition.illnessType !== null).length
    const severelyIllCount = livingCats.filter((cat) => cat.condition.illness >= 54 || cat.condition.illnessType === 'greencough').length
    const injuredCount = livingCats.filter((cat) => cat.condition.injury >= 16 || cat.condition.injuryType !== null).length
    const quarantinedCount = livingCats.filter((cat) => cat.condition.quarantined).length
    const untreatedCount = livingCats.filter(
      (cat) => (cat.condition.illness >= 18 || cat.condition.injury >= 16 || cat.condition.exposure >= 44) && !cat.condition.diagnosed,
    ).length

    return {
      totalLiving: livingCats.length,
      sickCount,
      severelyIllCount,
      injuredCount,
      quarantinedCount,
      untreatedCount,
      herbLow: this.resources.herbs <= 4,
      mossLow: this.resources.moss <= 3,
    }
  }

  public getHerbInventorySummary(): HerbInventorySummaryEntry[] {
    return HERB_DISPLAY_ORDER.map((herb) => ({
      herb,
      label: HERB_METADATA[herb].label,
      available: this.resources.herbStores[herb],
      storageLimit: HERB_METADATA[herb].storageLimit,
      low: this.resources.herbStores[herb] <= Math.max(1, Math.floor(HERB_METADATA[herb].storageLimit / 3)),
    }))
  }

  public getSeasonalRiskSummary(): SeasonalRiskSummary {
    const respiratoryRiskMultiplier = this.currentSeason === 'leafbare' ? 1.7 : this.currentSeason === 'leaffall' ? 1.32 : 1
    const summary =
      this.currentSeason === 'leafbare'
        ? 'Leafbare sharply worsens cough and contagion risk.'
        : this.currentSeason === 'leaffall'
          ? 'Leaffall keeps damp-chill pressure on the clan.'
          : this.currentSeason === 'greenleaf'
            ? 'Greenleaf keeps illness pressure lighter unless camp strain rises.'
            : 'Newleaf is manageable, but exposure and stress can still tip cats into sickness.'

    return {
      season: this.currentSeason,
      respiratoryRiskMultiplier,
      summary,
    }
  }

  public getUrgentCareQueue(limit = 3): CareQueueEntrySummary[] {
    const snapshot = this.getSnapshot()

    return this.cats
      .filter((cat) => cat.lifeState === 'living')
      .map((cat) => {
        const carePriority = getMedicineCarePriority(cat, snapshot)
        const diagnosisPressure = carePriority.needsDiagnosis ? carePriority.diagnosisPressure + 18 : 0
        const treatmentPressure = carePriority.needsTreatment ? carePriority.treatmentPressure + (carePriority.needsDiagnosis ? 0 : 12) : 0
        const stabilizationPressure = carePriority.needsStabilization ? carePriority.stabilizationPressure + 22 : 0
        const contagionPressure =
          (cat.condition.quarantined ? 12 : 0) +
          (cat.condition.illnessType === 'greencough' ? 18 : cat.condition.illnessType === 'whitecough' ? 9 : 0)
        const herbConstraintPressure = carePriority.remedyPlan.constrained ? 10 + carePriority.remedyPlan.shortagePenalty * 0.55 : 0
        const followUpPressure = carePriority.needsComfort ? Math.max(0, cat.needs.stress - 48) * 0.3 + cat.condition.exposure * 0.18 : 0
        const severity =
          carePriority.conditionPressure +
          diagnosisPressure +
          treatmentPressure +
          stabilizationPressure +
          contagionPressure +
          herbConstraintPressure +
          followUpPressure
        const priorityBand = carePriority.needsStabilization ? 3 : carePriority.needsDiagnosis ? 2 : carePriority.needsTreatment ? 1 : 0

        return {
          entry: {
            catId: cat.id,
            catName: cat.name,
            severity,
            reason: this.content.text.describeUrgentCareReason(cat),
            remedy: selectRemedy(cat, snapshot),
          },
          severity,
          priorityBand,
          contagionPressure,
          herbConstraintPressure,
          carePriority,
        }
      })
      .filter(
        ({ carePriority, severity }) => severity >= 28 || carePriority.needsDiagnosis || carePriority.needsTreatment || carePriority.needsStabilization,
      )
      .sort((left, right) => {
        const severityDelta = right.severity - left.severity
        if (Math.abs(severityDelta) > 0.0001) {
          return severityDelta
        }

        const priorityBandDelta = right.priorityBand - left.priorityBand
        if (priorityBandDelta !== 0) {
          return priorityBandDelta
        }

        const contagionDelta = right.contagionPressure - left.contagionPressure
        if (Math.abs(contagionDelta) > 0.0001) {
          return contagionDelta
        }

        return right.herbConstraintPressure - left.herbConstraintPressure
      })
      .slice(0, limit)
      .map(({ entry }) => entry)
  }

  public getMedicineAuthoritySummary(): MedicineAuthoritySummary {
    const snapshot = this.getSnapshot()
    const resourcePressure = getMedicineResourcePressure(snapshot)
    const medicineCats = this.cats.filter((cat) => cat.lifeState === 'living' && cat.role === 'medicine-cat')
    const activeCases = this.cats
      .filter((cat) => cat.lifeState === 'living')
      .map((cat) => ({ cat, carePriority: getMedicineCarePriority(cat, snapshot) }))
      .filter(({ carePriority }) => carePriority.needsDiagnosis || carePriority.needsTreatment || carePriority.needsStabilization)

    const leadCase = activeCases.reduce<{ cat: CatState; carePriority: ReturnType<typeof getMedicineCarePriority> } | null>(
      (bestCase, currentCase) => {
        if (!bestCase || currentCase.carePriority.total > bestCase.carePriority.total) {
          return currentCase
        }
        return bestCase
      },
      null,
    )

    const medicineCatRecoveryPressure = medicineCats.reduce(
      (highestPressure, cat) => Math.max(highestPressure, getMedicineSelfRecoveryNeed(cat, snapshot)),
      Number.NEGATIVE_INFINITY,
    )
    const normalizedRecoveryPressure = Number.isFinite(medicineCatRecoveryPressure) ? medicineCatRecoveryPressure : 0
    const leadCasePressure = leadCase?.carePriority.total ?? 0
    const shortageFocusPressure = resourcePressure.prioritizeGathering
      ? resourcePressure.shortagePressure + resourcePressure.denPreparationPressure * 0.28
      : resourcePressure.denPreparationPressure

    let recommendedFocus: MedicineAuthorityFocus = 'treat'
    if (normalizedRecoveryPressure > Math.max(leadCasePressure, shortageFocusPressure) + 8) {
      recommendedFocus = 'recover'
    } else if (leadCase?.carePriority.focus === 'stabilize' && leadCase.carePriority.stabilizationPressure >= shortageFocusPressure * 0.92) {
      recommendedFocus = 'stabilize'
    } else if (resourcePressure.prioritizeGathering && shortageFocusPressure >= leadCasePressure * 0.94 && resourcePressure.activeCaseCount > 0) {
      recommendedFocus = 'gather'
    } else if (leadCase?.carePriority.focus === 'diagnose') {
      recommendedFocus = 'diagnose'
    } else if (leadCase) {
      recommendedFocus = 'treat'
    } else if (resourcePressure.supportGatheringActive || resourcePressure.denPreparationPressure >= 20) {
      recommendedFocus = 'gather'
    } else if (normalizedRecoveryPressure >= 42) {
      recommendedFocus = 'recover'
    }

    return {
      activeCaseCount: resourcePressure.activeCaseCount,
      diagnosisBacklogCount: resourcePressure.diagnosisBacklogCount,
      treatmentBacklogCount: resourcePressure.treatmentBacklogCount,
      quarantineCount: resourcePressure.quarantineCount,
      respiratoryCaseCount: resourcePressure.respiratoryCaseCount,
      remedyConstrainedCount: resourcePressure.remedyConstrainedCount,
      herbBundles: resourcePressure.herbBundles,
      herbCoverage: resourcePressure.herbCoverage,
      shortagePressure: resourcePressure.shortagePressure,
      denPreparationPressure: resourcePressure.denPreparationPressure,
      medicineCatRecoveryPressure: normalizedRecoveryPressure,
      supportGatheringActive: resourcePressure.supportGatheringActive,
      recommendedFocus,
    }
  }

  private tickCampHardshipWarnings(deltaMs: number): void {
    this.msUntilNextHerbWarning = Math.max(0, this.msUntilNextHerbWarning - deltaMs)
    this.msUntilNextMossWarning = Math.max(0, this.msUntilNextMossWarning - deltaMs)

    // Hysteresis: once warned, stores must recover clearly before the warning can
    // fire again, otherwise a pile hovering at the threshold alerts every few seconds.
    const herbLow = this.resources.herbs <= (this.herbLowWarningActive ? 8 : 4)
    const mossLow = this.resources.moss <= (this.mossLowWarningActive ? 8 : 3)

    if (herbLow && !this.herbLowWarningActive && this.msUntilNextHerbWarning === 0) {
      this.msUntilNextHerbWarning = HARDSHIP_WARNING_COOLDOWN_MS
      const notification = this.content.events.createHerbLowAlert(this.resources.herbs)
      this.emitMajorEvent(notification.tone, {
        kind: notification.kind,
        title: notification.title,
        message: notification.message,
      })
    }
    if (mossLow && !this.mossLowWarningActive && this.msUntilNextMossWarning === 0) {
      this.msUntilNextMossWarning = HARDSHIP_WARNING_COOLDOWN_MS
      const notification = this.content.events.createMossLowAlert(this.resources.moss)
      this.emitMajorEvent(notification.tone, {
        kind: notification.kind,
        title: notification.title,
        message: notification.message,
      })
    }

    this.herbLowWarningActive = herbLow
    this.mossLowWarningActive = mossLow
  }

  public saveClanState(): QueueResult {
    if (!canUseSaveStateStorage()) {
      return { ok: false, message: `${this.content.clanName} could not be saved in this browser.` }
    }

    const snapshot = structuredClone(this.getSnapshot())
    const save: PersistedClanSaveEnvelope = {
      version: 1,
      clanId: this.clanId,
      savedAt: Date.now(),
      currentMoon: snapshot.currentMoon,
      currentSeason: snapshot.currentSeason,
      timeOfDay: snapshot.timeOfDay,
      state: {
        snapshot,
        seasonElapsedMs: this.seasonElapsedMs,
        nextWorldEventMs: this.nextWorldEventMs,
        generatedCatIndex: this.generatedCatIndex,
        recentWorldEventCooldowns: Array.from(this.recentWorldEventCooldowns.entries()),
      },
    }

    if (!persistClanSave(this.clanId, save)) {
      return { ok: false, message: `${this.content.clanName} could not be saved: browser storage is full or blocked.` }
    }
    persistNotificationHistory(this.clanId, this.notificationHistory)
    return { ok: true, message: `${this.content.clanName} was saved.` }
  }

  public setSpeedMultiplier(multiplier: SimulationSpeedMultiplier): void {
    this.simulationSpeedMultiplier = multiplier
  }

  public triggerWorldEvent(kind: WorldEventKind): boolean {
    if (this.activeWorldEvents.length > 0) {
      return false
    }

    const definition = this.getWorldEventDefinition(kind)
    return definition ? this.startWorldEvent(definition) : false
  }

  public debugAdvanceMoons(moons = 1): QueueResult {
    const wholeMoons = Math.max(1, Math.min(12, Math.floor(moons)))
    const catCountBefore = this.cats.length
    const promptCountBefore = this.pendingBirthNamingPrompts.length
    const roleById = new Map(this.cats.map((cat) => [cat.id, cat.role]))

    for (let step = 0; step < wholeMoons; step += 1) {
      this.tickLifecycle(GAMEPLAY_MOON_DURATION_MS)
    }
    this.seasonElapsedMs += wholeMoons * GAMEPLAY_MOON_DURATION_MS
    this.currentSeason = SEASON_ORDER[Math.floor(this.seasonElapsedMs / VISUAL_SEASON_DURATION_MS) % SEASON_ORDER.length]

    const newKits = Math.max(0, this.cats.length - catCountBefore)
    const newPrompts = Math.max(0, this.pendingBirthNamingPrompts.length - promptCountBefore)
    const ceremoniesResolved = this.cats.reduce((total, cat) => total + (roleById.get(cat.id) && roleById.get(cat.id) !== cat.role ? 1 : 0), 0)

    let message = wholeMoons === 1 ? `Advanced ${this.content.clanName} by one moon.` : `Advanced ${this.content.clanName} by ${wholeMoons} moons.`
    if (newKits > 0) {
      message += ` ${newKits === 1 ? 'One kit was born.' : `${newKits} kits were born.`}`
    }
    if (newPrompts > 0) {
      message += ` ${newPrompts === 1 ? 'A naming prompt is waiting.' : `${newPrompts} naming prompts are waiting.`}`
    }
    if (ceremoniesResolved > 0) {
      message += ` ${ceremoniesResolved === 1 ? 'One ceremony resolved.' : `${ceremoniesResolved} ceremonies resolved.`}`
    }

    return { ok: true, message }
  }

  public debugTriggerBirth(catId?: string): QueueResult {
    const anchor = catId ? this.getCat(catId) : undefined
    if (catId && !anchor) {
      return { ok: false, message: 'That cat is no longer in camp.' }
    }

    const dueMother = this.findDebugPregnantMother(anchor)
    if (dueMother) {
      const father = dueMother.lifecycle.pregnancy?.mateId ? this.getCat(dueMother.lifecycle.pregnancy.mateId) : undefined
      this.deliverPregnancy(dueMother)
      return { ok: true, message: `Test mode triggered ${dueMother.name}'s litter${father ? ` with ${father.name}` : ''}.` }
    }

    const pair = this.findDebugBirthPair(anchor)
    if (!pair) {
      return {
        ok: false,
        message: anchor
          ? `Select a living adult full ${this.content.clanName} cat with an available opposite-sex clanmate for a test litter.`
          : `Select a living adult ${this.content.clanName} cat first to target the test litter.`,
      }
    }

    const { female, male } = pair
    female.lifecycle.pregnancy = {
      mateId: male.id,
      conceivedMoon: female.lifecycle.moonAge,
      dueMoon: female.lifecycle.moonAge,
      litterSizeHint: chooseLitterSizeHint(),
    }
    female.lifecycle.postpartumUntilMoon = null
    female.family.mateIds = Array.from(new Set([...female.family.mateIds, male.id]))
    male.family.mateIds = Array.from(new Set([...male.family.mateIds, female.id]))

    const femaleRelationship = this.ensureRelationship(female, male, `${female.name} is preparing for a test litter with ${male.name}.`)
    const maleRelationship = this.ensureRelationship(male, female, `${male.name} is preparing for a test litter with ${female.name}.`)
    femaleRelationship.affection = Math.max(femaleRelationship.affection, 62)
    femaleRelationship.trust = Math.max(femaleRelationship.trust, 58)
    femaleRelationship.respect = Math.max(femaleRelationship.respect, 52)
    femaleRelationship.tension = Math.min(femaleRelationship.tension, 18)
    maleRelationship.affection = Math.max(maleRelationship.affection, 62)
    maleRelationship.trust = Math.max(maleRelationship.trust, 58)
    maleRelationship.respect = Math.max(maleRelationship.respect, 52)
    maleRelationship.tension = Math.min(maleRelationship.tension, 18)
    femaleRelationship.tags = Array.from(new Set([...femaleRelationship.tags, 'mate']))
    maleRelationship.tags = Array.from(new Set([...maleRelationship.tags, 'mate']))
    this.settleExpectingQueens()
    female.recentThought = `${female.name} is hurrying to the nursery for a test litter.`
    male.recentThought = `${male.name} keeps glancing toward the nursery while test mode forces a litter.`

    this.deliverPregnancy(female)
    return { ok: true, message: `Test mode triggered ${female.name}'s litter with ${male.name}.` }
  }

  public decideNewcomerJoin(eventId: string, decision: NewcomerJoinDecision): boolean {
    const event = this.activeWorldEvents.find(
      (activeEvent) =>
        activeEvent.id === eventId &&
        isNewcomerEvent(activeEvent.kind) &&
        activeEvent.newcomerPhase === 'join-decision' &&
        !activeEvent.joinDecision,
    )
    if (!event) {
      return false
    }

    this.resolveNewcomerJoinDecision(event, decision, false)
    this.activeWorldEvents = this.activeWorldEvents.filter((activeEvent) => activeEvent.id !== event.id)
    return true
  }

  public setPredatorRaidFormation(eventId: string, formation: PredatorRaidFormation | null): QueueResult {
    const event = this.activeWorldEvents.find((activeEvent) => activeEvent.id === eventId && isPredatorEvent(activeEvent.kind) && Boolean(activeEvent.predatorRaid))
    if (!event?.predatorRaid) {
      return { ok: false, message: 'That predator raid is no longer active.' }
    }

    const currentOverride = event.predatorRaid.formationOverride
    if (currentOverride === formation) {
      return formation
        ? { ok: true, message: `${this.formatPredatorRaidFormationLabel(formation)} is already ordered.` }
        : { ok: true, message: 'Predator tactics are already set to Auto.' }
    }

    event.predatorRaid.formationOverride = formation
    this.updatePredatorRaidFormation(event)

    const appliedFormation = event.predatorRaid.chosenFormation
    if (!formation) {
      return { ok: true, message: `Predator tactics return to Auto. ${this.formatPredatorRaidFormationLabel(appliedFormation)} is now active.` }
    }

    if (appliedFormation === formation) {
      return { ok: true, message: `${this.formatPredatorRaidFormationLabel(formation)} order issued.` }
    }

    return {
      ok: true,
      message: `${this.formatPredatorRaidFormationLabel(formation)} is ordered, but ${this.formatPredatorRaidFormationLabel(appliedFormation)} is holding for the current danger.`,
    }
  }

  private findDebugPregnantMother(anchor?: CatState): CatState | null {
    if (!anchor) {
      return this.cats.find((cat) => cat.lifeState === 'living' && cat.sex === 'female' && Boolean(cat.lifecycle.pregnancy)) ?? null
    }

    if (anchor.sex === 'female' && anchor.lifeState === 'living' && anchor.lifecycle.pregnancy) {
      return anchor
    }

    if (anchor.sex === 'male' && anchor.lifeState === 'living') {
      return (
        this.cats.find(
          (cat) => cat.lifeState === 'living' && cat.sex === 'female' && cat.lifecycle.pregnancy?.mateId === anchor.id,
        ) ?? null
      )
    }

    return null
  }

  private findDebugBirthPair(anchor?: CatState): { female: CatState; male: CatState } | null {
    if (anchor) {
      if (anchor.lifeState !== 'living' || !isAdultParentCandidate(anchor)) {
        return null
      }

      const mate = this.findDebugBirthMate(anchor)
      if (!mate) {
        return null
      }

      return anchor.sex === 'female' ? { female: anchor, male: mate } : { female: mate, male: anchor }
    }

    for (const cat of this.cats) {
      if (!isAdultParentCandidate(cat)) {
        continue
      }

      const mate = this.findDebugBirthMate(cat)
      if (!mate) {
        continue
      }

      return cat.sex === 'female' ? { female: cat, male: mate } : { female: mate, male: cat }
    }

    return null
  }

  private findDebugBirthMate(anchor: CatState): CatState | null {
    const candidates = this.cats
      .filter((candidate) => {
        if (candidate.id === anchor.id || !isAdultParentCandidate(candidate) || candidate.sex === anchor.sex) {
          return false
        }

        const anchorRelationship = anchor.relationships[candidate.id]
        const candidateRelationship = candidate.relationships[anchor.id]
        if (anchorRelationship?.tags.includes('kin') || candidateRelationship?.tags.includes('kin')) {
          return false
        }

        if (hasDirectFamilyLink(anchor, candidate.id) || hasDirectFamilyLink(candidate, anchor.id)) {
          return false
        }

        if (candidate.sex === 'female' && candidate.lifecycle.pregnancy) {
          return false
        }

        return true
      })
      .sort((left, right) => this.getDebugBirthMateScore(anchor, right) - this.getDebugBirthMateScore(anchor, left))

    const preferred = candidates.find((candidate) => candidate.sex !== 'female' || !hasActivePostpartumRecovery(candidate))
    return preferred ?? candidates[0] ?? null
  }

  private getDebugBirthMateScore(anchor: CatState, candidate: CatState): number {
    const anchorRelationship = anchor.relationships[candidate.id]
    const candidateRelationship = candidate.relationships[anchor.id]
    const mutualBond =
      (anchorRelationship?.affection ?? 0) +
      (anchorRelationship?.trust ?? 0) +
      (anchorRelationship?.respect ?? 0) +
      (candidateRelationship?.affection ?? 0) +
      (candidateRelationship?.trust ?? 0) +
      (candidateRelationship?.respect ?? 0)
    const mutualTension = (anchorRelationship?.tension ?? 0) + (candidateRelationship?.tension ?? 0)
    const mateBonus = anchor.family.mateIds.includes(candidate.id) || candidate.family.mateIds.includes(anchor.id) ? 80 : 0
    return mutualBond - mutualTension * 2 + mateBonus
  }

  public namePendingBirthKit(promptId: string, kitId: string, proposedName: string): QueueResult {
    const prompt = this.pendingBirthNamingPrompts.find((candidate) => candidate.id === promptId)
    if (!prompt || !prompt.kitIds.includes(kitId)) {
      return { ok: false, message: 'That naming prompt is no longer active.' }
    }

    const kit = this.getCat(kitId)
    if (!kit || kit.lifeState !== 'living') {
      prompt.kitIds = prompt.kitIds.filter((candidateId) => candidateId !== kitId)
      this.pendingBirthNamingPrompts = this.pendingBirthNamingPrompts.filter((candidate) => candidate.kitIds.length > 0)
      return { ok: false, message: 'That kit can no longer be named here.' }
    }

    const normalizedName = normalizeKitNameInput(proposedName)
    if (!normalizedName) {
      return { ok: false, message: `Enter a ${this.content.clanName}-style prefix. The game will add kit automatically.` }
    }

    const fullName = `${normalizedName.prefix}${normalizedName.suffix ?? ''}`
    if (this.cats.some((candidate) => candidate.id !== kit.id && candidate.name === fullName)) {
      return { ok: false, message: `${fullName} is already in use. Choose a different prefix.` }
    }

    this.applyKitName(kit, normalizedName, 'manual')
    prompt.kitIds = prompt.kitIds.filter((candidateId) => candidateId !== kitId)
    if (prompt.kitIds.length === 0) {
      this.finishBirthNamingPrompt(prompt, 'manual')
    }

    return { ok: true, message: `${kit.name} receives their name.` }
  }

  public clearNotificationHistory(): void {
    this.notificationHistory.length = 0
    persistNotificationHistory(this.clanId, this.notificationHistory)
  }

  public drainMajorEvents(): MajorEvent[] {
    if (this.majorEvents.length === 0) {
      return []
    }

    const events = [...this.majorEvents]
    this.majorEvents = []
    return events
  }

  public drainSoundCues(): SoundCue[] {
    if (this.soundCues.length === 0) {
      return []
    }

    const cues = [...this.soundCues]
    this.soundCues = []
    return cues
  }

  private createInitialPrey(prey: PreyState[]): PreyState[] {
    const waterPools = this.objects.filter((object) => object.kind === 'water')

    for (const entry of prey) {
      if (entry.kind === 'fish') {
        const waterHome = this.projectFishIntoWater(entry.home.x, entry.home.z)
        entry.home = { ...waterHome }
        entry.position = { ...waterHome }
        continue
      }

      if (entry.kind === 'frog' && waterPools.length > 0) {
        const nearestPool = getNearestWaterObject(entry.home.x, entry.home.z, waterPools) ?? waterPools[0]
        const habitatAngle = Math.atan2(entry.home.z - nearestPool.position.z, entry.home.x - nearestPool.position.x) + Math.sin(entry.motionSeed * 1.7) * 0.35
        const habitatRadius = Math.max(0.45, Math.min(nearestPool.radius * 0.58, 1.45))
        const habitat = {
          x: nearestPool.position.x + Math.cos(habitatAngle) * habitatRadius,
          y: this.getSurfaceHeight(nearestPool.position.x + Math.cos(habitatAngle) * habitatRadius, nearestPool.position.z + Math.sin(habitatAngle) * habitatRadius),
          z: nearestPool.position.z + Math.sin(habitatAngle) * habitatRadius,
        }
        entry.home = { ...habitat }
        entry.position = { ...habitat }
      }

      entry.home.y = this.getSurfaceHeight(entry.home.x, entry.home.z)
      entry.position.y = this.getSurfaceHeight(entry.position.x, entry.position.z)
    }

    return prey
  }

  private normalizePreyHeights(): void {
    for (const prey of this.prey) {
      if (prey.kind === 'fish') {
        prey.home = this.projectFishIntoWater(prey.home.x, prey.home.z)
        prey.position = this.projectFishIntoWater(prey.position.x, prey.position.z)
        continue
      }

      prey.home.y = this.getSurfaceHeight(prey.home.x, prey.home.z)
      prey.position.y = this.getSurfaceHeight(prey.position.x, prey.position.z)
    }
  }

  private clampPointToPlayableArea(x: number, z: number): { x: number; z: number } {
    return this.world.terrain.clampPointToPlayableArea?.(x, z) ?? { x, z }
  }

  private clampCatToPlayableArea(cat: CatState): void {
    const resolved = resolveMovablePoint(cat.position.x, cat.position.z, this.world.terrain, this.objects, CAT_SOLID_OBJECT_RADIUS)
    const clamped = this.clampPointToPlayableArea(resolved.x, resolved.z)
    cat.position.x = clamped.x
    cat.position.z = clamped.z
  }

  private normalizeCatPositions(): void {
    for (const cat of this.cats) {
      this.clampCatToPlayableArea(cat)
      cat.position.y = getStandableSurfaceHeight(cat.position.x, cat.position.z, this.world.terrain, this.objects)
    }
  }

  public debugTriggerPreyScare(kind: 'bird' | 'rabbit'): { success: boolean; message: string } {
    const prey = [...this.prey]
      .filter((entry) => entry.kind === kind)
      .sort((left, right) => left.id.localeCompare(right.id))[0]

    if (!prey) {
      return {
        success: false,
        message: `No ${kind} prey is available in ${this.clanId}Clan.`,
      }
    }

    const anchor = this.objects.find((object) => object.id === 'fresh-kill-pile')?.position ?? this.cats[0]?.position ?? prey.home
    const rawDebugPosition = {
      x: anchor.x + (kind === 'bird' ? this.campRadius * 0.16 : this.campRadius * 0.18),
      z: anchor.z + (kind === 'bird' ? -this.campRadius * 0.08 : this.campRadius * 0.12),
    }
    const clampedDebugPosition = this.clampPointToPlayableArea(rawDebugPosition.x, rawDebugPosition.z)
    const y = this.getSurfaceHeight(clampedDebugPosition.x, clampedDebugPosition.z)

    prey.available = true
    prey.respawnMs = 0
    prey.position = {
      x: clampedDebugPosition.x,
      y,
      z: clampedDebugPosition.z,
    }

    clearPreyReaction(prey)
    setPreyReaction(prey, 'startled', this.cats[0]?.id)

    return {
      success: true,
      message: `${kind === 'bird' ? 'Bird' : 'Rabbit'} scare test triggered at a fixed camp-side position.`,
    }
  }

  private emitMajorEvent(tone: MajorEventTone, event: Omit<MajorEvent, 'id' | 'tone'>): void {
    const emittedEvent: MajorEvent = {
      id: createId(),
      tone,
      ...event,
    }

    this.majorEvents.push(emittedEvent)
    this.notificationHistory.push({
      ...emittedEvent,
      recordedSeason: this.currentSeason,
      recordedTimeOfDay: this.timeOfDay,
    })

    if (this.notificationHistory.length > MAX_NOTIFICATION_HISTORY) {
      this.notificationHistory.splice(0, this.notificationHistory.length - MAX_NOTIFICATION_HISTORY)
    }

    persistNotificationHistory(this.clanId, this.notificationHistory)
  }

  private emitSoundCue(cue: Omit<SoundCue, 'id'>): void {
    this.soundCues.push({
      id: createId(),
      ...cue,
    })
  }

  private emitNotification(notification: WorldEventNotification, extras: Partial<Pick<MajorEvent, 'catId' | 'relatedCatIds'>> = {}): void {
    this.emitMajorEvent(notification.tone, {
      kind: notification.kind,
      title: notification.title,
      message: notification.message,
      ...extras,
    })
  }

  private emitActionSoundCue(cat: CatState, action: ActionInstance): void {
    const profile = getActionSoundProfile(action.actionId)
    if (!profile) {
      return
    }

    const gainScale = action.source === 'social-response' ? 0.76 : action.source === 'ai' ? 0.9 : 1
    this.emitSoundCue({
      key: profile.key,
      sourceId: cat.id,
      sourcePosition: { x: cat.position.x, y: cat.position.y, z: cat.position.z },
      gain: profile.gain * gainScale,
      cooldownMs: profile.cooldownMs,
    })
  }

  private createEventTargetPosition(kind: WorldEventKind) {
    if (isPredatorEvent(kind)) {
      const profile = getPredatorRaidProfile(this.predatorRaidProfiles, kind)
      return this.world.spawn.createPredatorEventTargetPosition(profile.ringRadius)
    }

    return this.world.spawn.createVisitorEventTargetPosition()
  }

  private createPredatorRaidState(kind: PredatorEventKind, participantIds: string[], targetPosition: Vector3Like): PredatorRaidState {
    const profile = getPredatorRaidProfile(this.predatorRaidProfiles, kind)
    const formationRules = getPredatorRaidFormationRules(kind)
    const entryStartPosition = this.world.spawn.createPredatorEntryPosition(targetPosition)

    const foxRaid: PredatorRaidState = {
      phase: 'entering',
      phaseElapsedMs: 0,
      chosenFormation: formationRules.enteringFormation,
      formationOverride: null,
      attackBeatIndex: 0,
      attackBeatElapsedMs: 0,
      attackBeatDurationMs: profile.attackBeatMs,
      attackBeatCatchesTarget: false,
      predatorPosition: { ...entryStartPosition },
      predatorFacing: Math.atan2(targetPosition.x - entryStartPosition.x, targetPosition.z - entryStartPosition.z),
      entryStartPosition,
      ringRadius: profile.ringRadius * getPredatorRaidFormationRadiusScale(formationRules, formationRules.enteringFormation),
      participantStates: [],
      pouncingCatIds: [],
      predatorTargetCaught: false,
      predatorAttackPhase: 'circling',
      predatorAttackPhaseElapsedMs: 0,
      predatorAttackTargetPosition: { ...targetPosition },
    }

    foxRaid.participantStates = participantIds.map((catId, slotIndex) => {
      const orbit = this.getPredatorRaidBaseOrbitTarget(
        kind,
        { targetPosition, elapsedMs: 0 },
        foxRaid,
        slotIndex,
        participantIds.length,
      )
      return {
        catId,
        slotIndex,
        orbitAngle: orbit.orbitAngle,
        orbitRadius: orbit.orbitRadius,
        phase: 'closing',
        phaseElapsedMs: 0,
        targetPosition: orbit.targetPosition,
      }
    })

    return foxRaid
  }

  private choosePredatorRaidFormation(event: ActiveWorldEvent, participantCountOverride?: number): PredatorRaidFormation {
    if (!event.predatorRaid || !isPredatorEvent(event.kind)) {
      return 'surround'
    }

    const rules = getPredatorRaidFormationRules(event.kind)
    const participantCount = participantCountOverride ?? event.predatorRaid.participantStates.length
    const requestedFormation = event.predatorRaid.formationOverride

    if (participantCount <= rules.lowDefenderThreshold) {
      return rules.lowDefenderFormation
    }

    if (
      event.kind === 'dog-raid' &&
      (event.predatorRaid.predatorTargetCaught || event.predatorRaid.predatorAttackPhase === 'shaking' || event.predatorRaid.predatorAttackPhase === 'throwing')
    ) {
      return 'screen'
    }

    if (requestedFormation) {
      if (requestedFormation === 'collapse' && participantCount < rules.collapseMinDefenders) {
        return rules.lowDefenderFormation
      }

      return requestedFormation
    }

    if (event.predatorRaid.phase === 'fighting') {
      return participantCount >= rules.collapseMinDefenders ? rules.fightingFormation : rules.lowDefenderFormation
    }

    return event.predatorRaid.phase === 'circling' ? rules.circlingFormation : rules.enteringFormation
  }

  private updatePredatorRaidFormation(event: ActiveWorldEvent, participantCountOverride?: number): void {
    if (!event.predatorRaid || !isPredatorEvent(event.kind)) {
      return
    }

    const nextFormation = this.choosePredatorRaidFormation(event, participantCountOverride)
    const profile = getPredatorRaidProfile(this.predatorRaidProfiles, event.kind)
    const rules = getPredatorRaidFormationRules(event.kind)
    event.predatorRaid.chosenFormation = nextFormation
    event.predatorRaid.ringRadius = profile.ringRadius * getPredatorRaidFormationRadiusScale(rules, nextFormation)
  }

  private formatPredatorRaidFormationLabel(formation: PredatorRaidFormation): string {
    switch (formation) {
      case 'screen':
        return 'Screen'
      case 'surround':
        return 'Surround'
      case 'collapse':
        return 'Collapse'
    }
  }

  private getPredatorRaidFormationAnchorAngle(event: Pick<ActiveWorldEvent, 'targetPosition'>, foxRaid: PredatorRaidState): number {
    const targetPosition = event.targetPosition ?? foxRaid.predatorPosition
    const dx = targetPosition.x - foxRaid.predatorPosition.x
    const dz = targetPosition.z - foxRaid.predatorPosition.z
    if (Math.hypot(dx, dz) > 0.35) {
      return Math.atan2(dz, dx)
    }

    const predatorForward = getFacingVector(foxRaid.predatorFacing)
    return Math.atan2(predatorForward.z, predatorForward.x)
  }

  private createPredatorRaidOrbitTargetPosition(foxRaid: PredatorRaidState, orbitAngle: number, orbitRadius: number): Vector3Like {
    const targetPosition = {
      x: foxRaid.predatorPosition.x + Math.cos(orbitAngle) * orbitRadius,
      y: 0,
      z: foxRaid.predatorPosition.z + Math.sin(orbitAngle) * orbitRadius,
    }
    targetPosition.y = this.getSurfaceHeight(targetPosition.x, targetPosition.z)
    return targetPosition
  }

  private getPredatorRaidBaseOrbitTarget(
    kind: PredatorEventKind,
    event: Pick<ActiveWorldEvent, 'targetPosition' | 'elapsedMs'>,
    foxRaid: PredatorRaidState,
    slotIndex: number,
    participantCount: number,
  ): { orbitAngle: number; orbitRadius: number; targetPosition: Vector3Like } {
    const profile = getPredatorRaidProfile(this.predatorRaidProfiles, kind)
    const rules = getPredatorRaidFormationRules(kind)
    const normalizedCount = Math.max(1, participantCount)
    const formation = foxRaid.chosenFormation
    const orbitRadius = foxRaid.ringRadius
    let orbitAngle: number

    switch (formation) {
      case 'screen': {
        const centerAngle = this.getPredatorRaidFormationAnchorAngle(event, foxRaid)
        const arcSpan = Math.PI * rules.screenArcFraction
        const slotProgress = normalizedCount === 1 ? 0.5 : slotIndex / Math.max(1, normalizedCount - 1)
        orbitAngle = centerAngle - arcSpan * 0.5 + slotProgress * arcSpan
        break
      }
      case 'collapse':
        orbitAngle = event.elapsedMs * 0.001 * profile.orbitSpeed * 1.18 + ((slotIndex + 0.5) / normalizedCount) * Math.PI * 2
        break
      case 'surround':
        orbitAngle = event.elapsedMs * 0.001 * profile.orbitSpeed + (slotIndex / normalizedCount) * Math.PI * 2
        break
    }

    return {
      orbitAngle,
      orbitRadius,
      targetPosition: this.createPredatorRaidOrbitTargetPosition(foxRaid, orbitAngle, orbitRadius),
    }
  }

  private findDefaultNestId(): string | undefined {
    return this.objects.find((object) => object.kind === 'nest')?.id
  }

  private findNurseryNestId(): string | undefined {
    return this.objects.find((object) => object.id === 'nursery-nest')?.id ?? this.findDefaultNestId()
  }

  private addGeneratedEventCat(origin: 'outsider' | 'kittypet', position = this.createEventTargetPosition(origin === 'kittypet' ? 'kittypet-join' : 'outsider-visit')): CatState {
    const cat = createGeneratedCat(
      origin,
      this.generatedCatIndex,
      position,
      this.content,
      origin === 'kittypet' ? this.findDefaultNestId() : undefined,
    )
    this.generatedCatIndex += 1
    linkGeneratedCatRelationships(cat, this.cats, origin)
    this.cats.push(cat)
    return cat
  }

  private createNewbornTraits(mother: CatState, father: CatState | undefined): TraitProfile {
    const fallbackParent = father ?? mother
    return {
      compassion: clampMeter((mother.traits.compassion + fallbackParent.traits.compassion) * 0.5 + (Math.random() - 0.5) * 18),
      boldness: clampMeter((mother.traits.boldness + fallbackParent.traits.boldness) * 0.5 + (Math.random() - 0.5) * 18),
      patience: clampMeter((mother.traits.patience + fallbackParent.traits.patience) * 0.5 + (Math.random() - 0.5) * 18),
      playfulness: clampMeter((mother.traits.playfulness + fallbackParent.traits.playfulness) * 0.5 + 10 + (Math.random() - 0.5) * 18),
      ambition: clampMeter((mother.traits.ambition + fallbackParent.traits.ambition) * 0.5 + (Math.random() - 0.5) * 18),
      aggression: clampMeter((mother.traits.aggression + fallbackParent.traits.aggression) * 0.5 + (Math.random() - 0.5) * 18),
      sociability: clampMeter((mother.traits.sociability + fallbackParent.traits.sociability) * 0.5 + 6 + (Math.random() - 0.5) * 18),
      dutifulness: clampMeter((mother.traits.dutifulness + fallbackParent.traits.dutifulness) * 0.5 + (Math.random() - 0.5) * 18),
    }
  }

  private createNewbornAppearance(mother: CatState, father: CatState | undefined, litterIndex: number): AppearanceDescriptor {
    const primaryParent = father && litterIndex % 2 === 1 ? father : mother
    const secondaryParent = primaryParent === mother ? father ?? mother : mother
    const appearance = structuredClone(primaryParent.appearance)

    appearance.distinctiveFeatures = []
    appearance.summary = this.content.narrative.createNewbornAppearanceSummary(primaryParent.appearance.furColor, secondaryParent.appearance.markings)

    return appearance
  }

  private createNewbornPosition(anchor: Vector3Like, litterIndex: number, litterSize: number): Vector3Like {
    const angle = -Math.PI * 0.4 + (litterIndex / Math.max(1, litterSize)) * Math.PI * 1.2
    const radius = 0.24 + (litterIndex % 2) * 0.1
    const x = anchor.x + Math.cos(angle) * radius
    const z = anchor.z + Math.sin(angle) * radius
    return {
      x,
      y: this.getSurfaceHeight(x, z),
      z,
    }
  }

  private createNewbornKit(mother: CatState, father: CatState | undefined, litterIndex: number, litterSize: number): CatState {
    const nursery = this.findNurseryNestId()
    const anchorObject = nursery ? this.objects.find((object) => object.id === nursery) : undefined
    const anchor = anchorObject?.position ?? mother.position
    const position = this.createNewbornPosition(anchor, litterIndex, litterSize)
    const id = `kit-${mother.id}-${Math.floor(this.currentMoon * 1000)}-${litterIndex}-${createId().slice(0, 4)}`

    const generatedBirthCanonNote = this.content.naming.generatedBirthCanonNote

    return {
      id,
      name: 'Unnamed kit',
      role: 'kit',
      ageLabel: 'newborn kit',
      appearance: this.createNewbornAppearance(mother, father, litterIndex),
      story: this.content.narrative.createNewbornStory(mother.name, father?.name),
      backstory: this.content.narrative.createNewbornBackstory(mother.name, father?.name),
      tendencies: ['mews for warmth', 'stays tucked close to the nursery', 'turns toward familiar scents'],
      traits: this.createNewbornTraits(mother, father),
      canonNotes: [generatedBirthCanonNote],
      canonAudit: {
        appearance: [generatedBirthCanonNote],
        behavior: [generatedBirthCanonNote],
        relationships: [generatedBirthCanonNote],
        inferenceWarnings: ['Generated kits are simulation-born characters rather than locked book-canon profiles.'],
      },
      sex: Math.random() < 0.5 ? 'female' : 'male',
      family: createDefaultFamilyState({
        motherId: mother.id,
        fatherId: father?.id ?? null,
      }),
      lifecycle: createLifecycleState({
        moonAge: 0,
        clanMembership: 'clanborn',
        name: createSingleNameProfile('Unnamed kit'),
      }),
      position,
      facing: Math.atan2(anchor.x - position.x, anchor.z - position.z),
      homeObjectId: nursery ?? mother.homeObjectId,
      queue: [],
      currentAction: null,
      lifeState: 'living',
      deathCause: null,
      afterlife: null,
      autonomyMode: 'autonomous',
      skills: {
        hunting: 0,
      },
      needs: {
        hunger: 8,
        thirst: 6,
        dirt: 2,
        fatigue: 18,
        boredom: 8,
        social: 4,
        stress: 6,
      },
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
      relationships: {},
      carryingPrey: null,
      recentThought: 'Mewls softly and searches for warmth.',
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

  private ensureRelationship(cat: CatState, other: CatState, lastEvent: string) {
    cat.relationships[other.id] ??= createNeutralRelationshipState(lastEvent)
    return cat.relationships[other.id]
  }

  private refreshKitNarrative(kit: CatState): void {
    const mother = kit.family.motherId ? this.getCat(kit.family.motherId) : undefined
    const father = kit.family.fatherId ? this.getCat(kit.family.fatherId) : undefined
    const relationLine = father ? ` to ${mother?.name ?? 'their queen'} and ${father.name}` : ` to ${mother?.name ?? 'their queen'}`
    const lifecycleText = this.content.narrative.createKitLifecycleText(kit.name, relationLine, kit.role, kit.lifecycle.moonAge)
    kit.story = lifecycleText.story
    kit.backstory = lifecycleText.backstory
    kit.ageLabel = lifecycleText.ageLabel
  }

  private applyKitName(kit: CatState, nameProfile: ReturnType<typeof normalizeKitNameInput> extends infer T ? Exclude<T, null> : never, source: 'manual' | 'auto'): void {
    setCatNameProfile(kit, nameProfile)
    kit.appearance.summary = this.content.narrative.createKitAppearanceSummary(kit.name, kit.appearance.furColor, kit.appearance.markings)
    kit.recentThought = this.content.narrative.createKitNamingThought(kit.name, source)
    this.refreshKitNarrative(kit)
  }

  private finishBirthNamingPrompt(prompt: BirthNamingPrompt, source: 'manual' | 'auto'): void {
    this.pendingBirthNamingPrompts = this.pendingBirthNamingPrompts.filter((candidate) => candidate.id !== prompt.id)

    const namedKits = this.cats
      .filter((cat) => cat.family.motherId === prompt.motherId && cat.lifecycle.moonAge < 1.5)
      .sort((left, right) => left.name.localeCompare(right.name))

    const mother = this.getCat(prompt.motherId)
    if (mother && namedKits.length > 0) {
      this.emitMajorEvent('story', {
        kind: 'birth',
        title: `${mother.name}'s litter is named`,
        message:
          source === 'manual'
            ? `${mother.name}'s kits are now known as ${namedKits.map((kit) => kit.name).join(', ')}.`
            : `The nursery names settle into camp on their own: ${namedKits.map((kit) => kit.name).join(', ')}.`,
        catId: mother.id,
        relatedCatIds: namedKits.map((kit) => kit.id),
      })
    }
  }

  private autoNameBirthPrompt(prompt: BirthNamingPrompt): void {
    const takenNames = new Set(this.cats.filter((cat) => !cat.name.startsWith('Unnamed')).map((cat) => cat.name))

    for (const kitId of [...prompt.kitIds]) {
      const kit = this.getCat(kitId)
      if (!kit || kit.lifeState !== 'living') {
        continue
      }

      const generatedName = createAutoKitNameProfile(kit, new Set([...takenNames, ...getReservedCanonCatNames()]), this.content.naming.warriorNames)
      this.applyKitName(kit, generatedName, 'auto')
      takenNames.add(kit.name)
    }

    prompt.kitIds = []
    this.finishBirthNamingPrompt(prompt, 'auto')
  }

  private tickBirthNamingPrompts(deltaMs: number): void {
    if (this.pendingBirthNamingPrompts.length === 0) {
      return
    }

    for (const prompt of this.pendingBirthNamingPrompts) {
      prompt.kitIds = prompt.kitIds.filter((kitId) => {
        const kit = this.getCat(kitId)
        return Boolean(kit && kit.lifeState === 'living')
      })
      if (prompt.kitIds.length === 0) {
        continue
      }

      prompt.elapsedRealMs = Math.min(prompt.durationMs, prompt.elapsedRealMs + deltaMs)
      if (prompt.elapsedRealMs >= prompt.durationMs) {
        this.autoNameBirthPrompt(prompt)
      }
    }

    this.pendingBirthNamingPrompts = this.pendingBirthNamingPrompts.filter((prompt) => prompt.kitIds.length > 0)
  }

  private chooseApprenticeMentor(apprentice: CatState): CatState | null {
    const currentApprenticeCounts = new Map<string, number>()
    for (const cat of this.cats) {
      const mentorId = cat.lifecycle.mentorId
      if (cat.id !== apprentice.id && cat.lifeState === 'living' && cat.role === 'apprentice' && mentorId) {
        currentApprenticeCounts.set(mentorId, (currentApprenticeCounts.get(mentorId) ?? 0) + 1)
      }
    }

    const mentorCandidates = this.cats
      .filter(
        (cat) =>
          cat.id !== apprentice.id &&
          cat.lifeState === 'living' &&
          cat.lifecycle.lifeStage === 'adult' &&
          (cat.role === 'warrior' || cat.role === 'deputy' || cat.role === 'leader') &&
          cat.id !== apprentice.family.motherId &&
          cat.id !== apprentice.family.fatherId,
      )
      .sort((left, right) => {
        // A mentor takes one apprentice at a time; littermates are shared out across
        // the Clan, and only doubled up when there are more apprentices than mentors.
        const scoreMentor = (candidate: CatState): number =>
          (candidate.role === 'leader' ? 12 : candidate.role === 'deputy' ? 18 : 16) +
          candidate.traits.dutifulness * 0.1 +
          candidate.skills.hunting * 0.08 -
          (currentApprenticeCounts.get(candidate.id) ?? 0) * 100
        return scoreMentor(right) - scoreMentor(left)
      })

    return mentorCandidates[0] ?? null
  }

  private findCeremonyLeader(): CatState | null {
    return this.cats.find((cat) => cat.lifeState === 'living' && cat.role === 'leader') ?? null
  }

  private findLivingDeputy(): CatState | null {
    return this.cats.find((cat) => cat.lifeState === 'living' && cat.role === 'deputy') ?? null
  }

  private chooseDeputySuccessor(excludedCatIds: string[] = []): CatState | null {
    // A queen raising kits is only asked to lead when no warrior is left to do it.
    return this.findDeputySuccessor(excludedCatIds, false) ?? this.findDeputySuccessor(excludedCatIds, true)
  }

  private findDeputySuccessor(excludedCatIds: string[], includeQueens: boolean): CatState | null {
    const excluded = new Set(excludedCatIds)

    const candidates = this.cats
      .filter(
        (cat) =>
          cat.lifeState === 'living' &&
          cat.lifecycle.lifeStage === 'adult' &&
          cat.role !== 'leader' &&
          cat.role !== 'deputy' &&
          cat.role !== 'medicine-cat' &&
          cat.role !== 'elder' &&
          (includeQueens || cat.role !== 'queen') &&
          !excluded.has(cat.id),
      )
      .sort((left, right) => {
        const leftScore = left.traits.dutifulness * 0.42 + left.traits.ambition * 0.24 + left.traits.boldness * 0.18 + left.skills.hunting * 0.16
        const rightScore = right.traits.dutifulness * 0.42 + right.traits.ambition * 0.24 + right.traits.boldness * 0.18 + right.skills.hunting * 0.16
        return rightScore - leftScore
      })

    return candidates[0] ?? null
  }

  private queueLeaderSuccession(cat: CatState, previousLeaderName: string): void {
    cat.role = 'leader'
    cat.lifecycle.pendingCeremony = 'leader-succession'
    cat.recentThought = this.content.narrative.createLeaderSuccessionQueuedThought(cat.name, previousLeaderName)

    const notification = this.content.events.createLeaderSuccessionQueuedAlert(cat.name, previousLeaderName)
    this.emitMajorEvent(notification.tone, {
      kind: notification.kind,
      title: notification.title,
      message: notification.message,
      catId: cat.id,
    })
  }

  private queueDeputySuccession(cat: CatState, leaderName: string): void {
    cat.role = 'deputy'
    cat.lifecycle.pendingCeremony = 'deputy-succession'
    cat.recentThought = this.content.narrative.createDeputySuccessionQueuedThought(cat.name, leaderName)

    const notification = this.content.events.createDeputySuccessionQueuedAlert(cat.name, leaderName)
    this.emitMajorEvent(notification.tone, {
      kind: notification.kind,
      title: notification.title,
      message: notification.message,
      catId: cat.id,
    })
  }

  private emitAuthorityVacancy(role: 'leader' | 'deputy' | 'medicine-cat'): void {
    const notification = this.content.events.createAuthorityVacancyAlert(role)
    this.emitMajorEvent(notification.tone, {
      kind: notification.kind,
      title: notification.title,
      message: notification.message,
    })
  }

  private resolveRoleVacancy(fallenCat: CatState): void {
    if (fallenCat.role === 'leader') {
      const deputy = this.findLivingDeputy()
      if (!deputy) {
        const chosenLeader = this.chooseDeputySuccessor([fallenCat.id])
        if (!chosenLeader) {
          this.emitAuthorityVacancy('leader')
          return
        }

        this.queueLeaderSuccession(chosenLeader, fallenCat.name)

        const chosenDeputy = this.chooseDeputySuccessor([fallenCat.id, chosenLeader.id])
        if (chosenDeputy) {
          this.queueDeputySuccession(chosenDeputy, chosenLeader.name)
        } else {
          this.emitAuthorityVacancy('deputy')
        }
        return
      }

      this.queueLeaderSuccession(deputy, fallenCat.name)
      const chosenDeputy = this.chooseDeputySuccessor([fallenCat.id, deputy.id])
      if (chosenDeputy) {
        this.queueDeputySuccession(chosenDeputy, deputy.name)
      } else {
        this.emitAuthorityVacancy('deputy')
      }
      return
    }

    if (fallenCat.role === 'deputy') {
      const leader = this.findCeremonyLeader()
      const chosenDeputy = this.chooseDeputySuccessor([fallenCat.id])
      if (!chosenDeputy) {
        this.emitAuthorityVacancy('deputy')
        return
      }

      this.queueDeputySuccession(chosenDeputy, leader?.name ?? this.content.clanName)
      return
    }

    if (fallenCat.role === 'medicine-cat') {
      this.emitAuthorityVacancy('medicine-cat')
    }
  }

  /** An expecting warrior moves into the nursery and is a queen until her kits are apprenticed. */
  private settleExpectingQueens(): void {
    for (const cat of this.cats) {
      if (cat.lifeState !== 'living' || cat.role !== 'warrior' || !cat.lifecycle.pregnancy) {
        continue
      }
      this.makeQueen(cat, `${cat.name} is expecting kits and moves into the nursery. The Clan will hunt for her until they are apprenticed.`)
    }
  }

  private isNursingOrExpecting(cat: CatState): boolean {
    return (
      Boolean(cat.lifecycle.pregnancy) ||
      this.cats.some((kit) => kit.lifeState === 'living' && kit.role === 'kit' && kit.family.motherId === cat.id)
    )
  }

  private makeQueen(cat: CatState, message: string): void {
    cat.role = 'queen'
    cat.ageLabel = 'queen'
    cat.homeObjectId = this.findNurseryNestId() ?? cat.homeObjectId
    cat.queue = cat.queue.filter((action) => action.category !== 'prey')
    this.emitMajorEvent('story', { kind: 'birth', title: `${cat.name} becomes a queen`, message, catId: cat.id })
  }

  /**
   * Called when a kit leaves the nursery (apprenticed or lost). Its mother goes back to
   * warrior duties once no kit of hers is left there. Queens who never had kits in this
   * camp are never passed in here, so they stay on in the nursery for good.
   */
  private returnQueenToDuties(kit: CatState): void {
    const mother = kit.family.motherId ? this.getCat(kit.family.motherId) : undefined
    if (!mother || mother.lifeState !== 'living' || mother.role !== 'queen' || mother.lifecycle.pregnancy) {
      return
    }

    const stillNursing = this.cats.some(
      (cat) => cat.id !== kit.id && cat.lifeState === 'living' && cat.role === 'kit' && cat.family.motherId === mother.id,
    )
    if (stillNursing) {
      return
    }

    mother.role = 'warrior'
    mother.ageLabel = 'warrior'
    mother.homeObjectId =
      this.cats.find((cat) => cat.lifeState === 'living' && cat.role === 'warrior' && cat.id !== mother.id && cat.homeObjectId)?.homeObjectId ??
      mother.homeObjectId
    mother.recentThought = `${mother.name} is ready to hunt for the Clan again.`
    this.emitMajorEvent('story', {
      kind: 'succession',
      title: `${mother.name} returns to warrior duties`,
      message: `With no kits left to nurse, ${mother.name} leaves the nursery and rejoins the patrols.`,
      catId: mother.id,
    })
  }

  private performApprenticeCeremony(cat: CatState): boolean {
    const leader = this.findCeremonyLeader()
    const mentor = this.chooseApprenticeMentor(cat)
    if (!leader || !mentor) {
      return false
    }

    // A kit must have a name before the leader can give it an apprentice name.
    if (cat.name.startsWith('Unnamed')) {
      const pendingPrompt = this.pendingBirthNamingPrompts.find((prompt) => prompt.kitIds.includes(cat.id))
      if (pendingPrompt) {
        this.autoNameBirthPrompt(pendingPrompt)
        this.pendingBirthNamingPrompts = this.pendingBirthNamingPrompts.filter((prompt) => prompt.kitIds.length > 0)
      }
      if (cat.name.startsWith('Unnamed')) {
        const takenNames = new Set([...this.cats.map((clanmate) => clanmate.name), ...getReservedCanonCatNames()])
        this.applyKitName(cat, createAutoKitNameProfile(cat, takenNames, this.content.naming.warriorNames), 'auto')
      }
    }

    setCatNameProfile(cat, createApprenticeNameProfile(cat))
    cat.role = 'apprentice'
    cat.lifecycle.mentorId = mentor.id
    cat.lifecycle.pendingCeremony = null
    cat.lifecycle.apprenticeReadiness = 0
    this.refreshKitNarrative(cat)

    const catToMentor = this.ensureRelationship(cat, mentor, `${leader.name} names ${cat.name} and assigns ${mentor.name} as mentor.`)
    const mentorToCat = this.ensureRelationship(mentor, cat, `${leader.name} entrusts ${mentor.name} with ${cat.name}'s training.`)
    catToMentor.tags = Array.from(new Set([...catToMentor.tags, 'mentor']))
    mentorToCat.tags = Array.from(new Set([...mentorToCat.tags, 'apprentice']))
    cat.recentThought = `${leader.name} has named ${cat.name} and placed them under ${mentor.name}'s care.`
    mentor.recentThought = `${mentor.name} has been named mentor to ${cat.name}.`

    this.emitMajorEvent('story', {
      kind: 'joining',
      title: `${cat.name} becomes an apprentice`,
      message: `${leader.name} gives ${cat.name} their apprentice name and names ${mentor.name} as mentor.`,
      catId: cat.id,
      relatedCatIds: [mentor.id, leader.id],
    })
    this.returnQueenToDuties(cat)

    return true
  }

  private performWarriorCeremony(cat: CatState): boolean {
    const leader = this.findCeremonyLeader()
    if (!leader || cat.lifecycle.apprenticeReadiness < APPRENTICE_READINESS_THRESHOLD) {
      return false
    }

    const existingNames = [
      ...this.cats.filter((candidate) => candidate.id !== cat.id).map((candidate) => candidate.name),
      ...getReservedCanonCatNames(),
    ]
    // Book apprentices grow into their book names; everyone else gets a generated one.
    const canonName = this.content.naming.canonWarriorNames?.[cat.name]
    const canonNameIsFree = canonName !== undefined && !this.cats.some((candidate) => candidate.id !== cat.id && candidate.name === canonName)
    const generatedProfile = createWarriorNameProfile(
      cat,
      existingNames,
      this.content.naming.warriorNames,
      this.cats.filter((candidate) => candidate.id !== cat.id && candidate.lifeState === 'living').map((candidate) => candidate.name),
    )
    const trainedInMedicine = this.isMedicineSupportCat(cat)
    setCatNameProfile(cat, canonNameIsFree ? createCanonWarriorNameProfile(cat, canonName) : generatedProfile)
    cat.lifecycle.pendingCeremony = null
    if (trainedInMedicine) {
      cat.role = 'medicine-cat'
      this.refreshKitNarrative(cat)
      cat.ageLabel = 'medicine cat'
      cat.recentThought = `${cat.name} is a full medicine cat now, and knows every shelf of the herb store.`
      this.emitMajorEvent('story', {
        kind: 'joining',
        title: `${cat.name} becomes a medicine cat`,
        message: `Their training done, ${cat.name} receives a full name and will care for ${this.content.clanName}'s sick and wounded.`,
        catId: cat.id,
        relatedCatIds: cat.lifecycle.mentorId ? [cat.lifecycle.mentorId] : [],
      })
      return true
    }

    cat.role = 'warrior'
    this.refreshKitNarrative(cat)
    cat.recentThought = this.content.narrative.createWarriorCeremonyThought(leader.name, cat.name)

    this.emitMajorEvent('story', {
      kind: 'joining',
      title: `${cat.name} earns a warrior name`,
      message: this.content.narrative.createWarriorCeremonyMessage(leader.name, cat.name),
      catId: cat.id,
      relatedCatIds: cat.lifecycle.mentorId ? [cat.lifecycle.mentorId, leader.id] : [leader.id],
    })

    return true
  }

  private performLeaderSuccessionCeremony(cat: CatState): boolean {
    if (cat.role !== 'leader') {
      return false
    }

    setCatNameProfile(cat, createLeaderNameProfile(cat))
    cat.lifecycle.pendingCeremony = null
    cat.recentThought = this.content.narrative.createLeaderSuccessionCeremonyThought(cat.name)

    const notification = this.content.events.createLeaderSuccessionCeremonyAlert(cat.name)
    this.emitMajorEvent(notification.tone, {
      kind: notification.kind,
      title: notification.title,
      message: notification.message,
      catId: cat.id,
    })

    return true
  }

  private performDeputySuccessionCeremony(cat: CatState): boolean {
    const leader = this.findCeremonyLeader()
    if (!leader || cat.role !== 'deputy') {
      return false
    }

    cat.lifecycle.pendingCeremony = null
    cat.recentThought = this.content.narrative.createDeputySuccessionCeremonyThought(cat.name, leader.name)

    const notification = this.content.events.createDeputySuccessionCeremonyAlert(cat.name, leader.name)
    this.emitMajorEvent(notification.tone, {
      kind: notification.kind,
      title: notification.title,
      message: notification.message,
      catId: cat.id,
      relatedCatIds: [leader.id],
    })

    return true
  }

  private recordApprenticeProgress(cat: CatState, actionId: string): void {
    if (cat.role !== 'apprentice' || cat.lifeState !== 'living') {
      return
    }

    const bonus = APPRENTICE_READINESS_ACTIONS.get(actionId)
    if (!bonus) {
      return
    }

    cat.lifecycle.apprenticeReadiness = Math.min(APPRENTICE_READINESS_THRESHOLD, cat.lifecycle.apprenticeReadiness + bonus)
  }

  private resolvePendingCeremonies(): void {
    for (const cat of this.cats) {
      if (cat.lifeState !== 'living' || cat.lifecycle.pendingCeremony === null) {
        continue
      }

      if (cat.lifecycle.pendingCeremony === 'apprentice' && cat.role === 'kit' && cat.lifecycle.lifeStage === 'apprentice') {
        this.performApprenticeCeremony(cat)
        continue
      }

      if (cat.lifecycle.pendingCeremony === 'warrior' && cat.role === 'apprentice' && cat.lifecycle.lifeStage === 'adult') {
        this.performWarriorCeremony(cat)
        continue
      }

      if (cat.lifecycle.pendingCeremony === 'leader-succession' && cat.role === 'leader') {
        this.performLeaderSuccessionCeremony(cat)
        continue
      }

      if (cat.lifecycle.pendingCeremony === 'deputy-succession' && cat.role === 'deputy') {
        this.performDeputySuccessionCeremony(cat)
      }
    }
  }

  private deliverPregnancy(mother: CatState): void {
    const pregnancy = mother.lifecycle.pregnancy
    if (!pregnancy) {
      return
    }

    const father = pregnancy.mateId ? this.getCat(pregnancy.mateId) : undefined
    const litterSize = pregnancy.litterSizeHint ?? 1
    const kits = Array.from({ length: litterSize }, (_, litterIndex) => this.createNewbornKit(mother, father, litterIndex, litterSize))

    for (const kit of kits) {
      this.cats.push(kit)
    }

    for (const kit of kits) {
      for (const clanmate of this.cats) {
        if (clanmate.id === kit.id) {
          continue
        }

        const kitRelation = this.ensureRelationship(kit, clanmate, `${kit.name} knows ${clanmate.name} by scent and warmth.`)
        const clanmateRelation = this.ensureRelationship(clanmate, kit, `${clanmate.name} notices a new ${this.content.clanName} kit in the nursery.`)

        if (clanmate.id === mother.id || clanmate.id === father?.id) {
          kitRelation.affection = 86
          kitRelation.trust = 90
          kitRelation.respect = 28
          kitRelation.tension = 0
          kitRelation.tags = Array.from(new Set([...kitRelation.tags, 'kin', 'parent']))

          clanmateRelation.affection = 94
          clanmateRelation.trust = 88
          clanmateRelation.respect = 52
          clanmateRelation.tension = 0
          clanmateRelation.tags = Array.from(new Set([...clanmateRelation.tags, 'kin', 'offspring']))
        }
      }
    }

    for (const kit of kits) {
      kit.family.littermateIds = kits.filter((candidate) => candidate.id !== kit.id).map((candidate) => candidate.id)
      for (const littermateId of kit.family.littermateIds) {
        const littermate = this.getCat(littermateId)
        if (!littermate) {
          continue
        }

        const kitToSibling = this.ensureRelationship(kit, littermate, `${kit.name} curls close beside ${littermate.name} in the nursery.`)
        const siblingToKit = this.ensureRelationship(littermate, kit, `${littermate.name} sleeps beside ${kit.name} in the nursery.`)
        kitToSibling.affection = 72
        kitToSibling.trust = 70
        kitToSibling.respect = 18
        kitToSibling.tension = 0
        kitToSibling.tags = Array.from(new Set([...kitToSibling.tags, 'kin', 'littermate']))
        siblingToKit.affection = 72
        siblingToKit.trust = 70
        siblingToKit.respect = 18
        siblingToKit.tension = 0
        siblingToKit.tags = Array.from(new Set([...siblingToKit.tags, 'kin', 'littermate']))
      }
    }

    mother.family.offspringIds = Array.from(new Set([...mother.family.offspringIds, ...kits.map((kit) => kit.id)]))
    mother.lifecycle.pregnancy = null
    mother.lifecycle.postpartumUntilMoon = mother.lifecycle.moonAge + POSTPARTUM_RECOVERY_MOONS
    mother.homeObjectId = this.findNurseryNestId() ?? mother.homeObjectId
    mother.recentThought = `${mother.name} is keeping close to the nursery after giving birth.`

    if (father) {
      father.family.offspringIds = Array.from(new Set([...father.family.offspringIds, ...kits.map((kit) => kit.id)]))
      father.recentThought = `${father.name} keeps glancing toward the nursery where the new kits sleep.`
    }

    const prompt: BirthNamingPrompt = {
      id: createId(),
      motherId: mother.id,
      fatherId: father?.id ?? null,
      kitIds: kits.map((kit) => kit.id),
      elapsedRealMs: 0,
      durationMs: BIRTH_NAMING_DURATION_MS,
    }
    this.pendingBirthNamingPrompts.push(prompt)

    this.emitMajorEvent('story', {
      kind: 'birth',
      title: `${mother.name}'s litter is born`,
      message: `${mother.name} gives birth in the nursery. The new kits need names before long.`,
      catId: mother.id,
      relatedCatIds: kits.map((kit) => kit.id),
    })
  }

  private resolveDuePregnancies(): void {
    const dueMothers = this.cats.filter(
      (cat) => cat.lifeState === 'living' && cat.sex === 'female' && cat.lifecycle.pregnancy && cat.lifecycle.moonAge >= cat.lifecycle.pregnancy.dueMoon,
    )

    for (const mother of dueMothers) {
      this.deliverPregnancy(mother)
    }
  }

  private removeTemporaryNewcomer(catId: string): void {
    const index = this.cats.findIndex((cat) => cat.id === catId && (cat.origin === 'outsider' || cat.origin === 'kittypet'))
    if (index < 0) {
      return
    }

    this.cats.splice(index, 1)
    for (const cat of this.cats) {
      delete cat.relationships[catId]
    }
  }

  private findNewcomerCeremonySpeaker(origin: 'outsider' | 'kittypet'): CatState | undefined {
    const preferredIds = origin === 'kittypet' ? ['crookedstar', 'leopardfur'] : ['leopardfur', 'crookedstar']

    for (const id of preferredIds) {
      const speaker = this.cats.find((cat) => cat.id === id && cat.lifeState === 'living')
      if (speaker) {
        return speaker
      }
    }

    return undefined
  }

  private noteNewcomerNamingInRelationships(newcomer: CatState, formerName: string, speaker: CatState | undefined): void {
    const speakerLabel = speaker?.name ?? this.content.clanName

    for (const clanmate of this.cats) {
      if (clanmate.id === newcomer.id) {
        continue
      }

      const newcomerRelationship = newcomer.relationships[clanmate.id]
      if (newcomerRelationship) {
        newcomerRelationship.lastEvent = this.content.narrative.formatNewcomerRelationshipWelcome(speakerLabel, formerName, newcomer.name, clanmate.name)
      }

      const clanmateRelationship = clanmate.relationships[newcomer.id]
      if (clanmateRelationship) {
        clanmateRelationship.lastEvent = this.content.narrative.formatNewcomerRelationshipWitness(clanmate.name, formerName, newcomer.name)
      }
    }
  }

  private admitNewcomerToClan(cat: CatState): NewcomerAdmissionRecord {
    const oldName = cat.name
    const origin = cat.origin === 'kittypet' ? 'kittypet' : 'outsider'
    const newName = createClanWarriorName(
      cat,
      [...this.cats.filter((clanmate) => clanmate.id !== cat.id).map((clanmate) => clanmate.name), ...getReservedCanonCatNames()],
      this.content.naming.warriorNames,
    )
    const ceremonySpeaker = this.findNewcomerCeremonySpeaker(origin)
    const ceremonyLine = this.content.narrative.createNewcomerCeremonyLine(ceremonySpeaker, origin, newName)
    const admittedText = this.content.narrative.describeAdmittedNewcomer(cat, oldName, newName)

    setCatNameProfile(cat, inferNameProfile(newName))
    cat.lifecycle.clanMembership = 'settling'
    cat.lifecycle.settlementProgressMoons = 0
    cat.lifecycle.postpartumUntilMoon = Math.max(cat.lifecycle.postpartumUntilMoon ?? 0, NEWCOMER_SETTLEMENT_MOONS)
    cat.homeObjectId ??= this.findDefaultNestId()
    cat.ageLabel = admittedText.ageLabel
    cat.appearance.summary = admittedText.appearanceSummary
    cat.story = admittedText.story
    cat.backstory = `${cat.backstory ? `${cat.backstory} ` : ''}${admittedText.backstoryAddition}`
    cat.recentThought = admittedText.recentThought

    this.noteNewcomerNamingInRelationships(cat, oldName, ceremonySpeaker)

    return {
      formerName: oldName,
      newName,
      ceremonyLine,
    }
  }

  private beginNewcomerJoinDecision(event: ActiveWorldEvent): void {
    if (!isNewcomerEvent(event.kind) || event.newcomerPhase === 'join-decision') {
      return
    }

    const newcomer = event.visitorCatId ? this.getCat(event.visitorCatId) : undefined
    const overflowMs = Math.max(0, event.elapsedMs - event.durationMs)
    event.newcomerPhase = 'join-decision'
    event.joinDecision = null
    event.joinDecisionElapsedMs = Math.min(NEWCOMER_JOIN_DECISION_DURATION_MS, overflowMs)
    event.joinDecisionDurationMs = NEWCOMER_JOIN_DECISION_DURATION_MS
    event.joinDecisionAutoResolved = false

    if (!event.joinRequestEmitted) {
      event.joinRequestEmitted = true
      const joinKind = event.kind === 'kittypet-join' ? 'kittypet-join' : 'outsider-visit'
      this.emitNotification(this.content.events.createJoinDecisionAlert(joinKind, newcomer?.name), { catId: newcomer?.id })
    }

    if (newcomer) {
      newcomer.recentThought = `${newcomer.name} waits tensely to hear whether ${this.content.clanName} will let them stay.`
    }
  }

  private tickLifecycle(deltaMs: number): void {
    const deltaMoons = deltaMs / GAMEPLAY_MOON_DURATION_MS
    if (deltaMoons <= 0) {
      return
    }

    this.currentMoon += deltaMoons

    for (const cat of this.cats) {
      if (cat.lifeState !== 'living') {
        continue
      }

      cat.lifecycle.moonAge += deltaMoons
      const nextLifeStage = deriveLifeStage(cat.lifecycle.moonAge)
      if (nextLifeStage !== cat.lifecycle.lifeStage) {
        cat.lifecycle.lifeStage = nextLifeStage
        if (nextLifeStage === 'apprentice' && cat.lifecycle.pendingCeremony === null) {
          cat.lifecycle.pendingCeremony = 'apprentice'
        } else if (nextLifeStage === 'adult' && cat.lifecycle.pendingCeremony === null && cat.role === 'apprentice') {
          cat.lifecycle.pendingCeremony = 'warrior'
        }
      }

      if (cat.lifecycle.clanMembership === 'settling') {
        cat.lifecycle.settlementProgressMoons = (cat.lifecycle.settlementProgressMoons ?? 0) + deltaMoons
        if ((cat.lifecycle.settlementProgressMoons ?? 0) >= NEWCOMER_SETTLEMENT_MOONS) {
          cat.lifecycle.clanMembership = 'full-member'
          cat.lifecycle.settlementProgressMoons = NEWCOMER_SETTLEMENT_MOONS
          cat.recentThought = this.content.narrative.createSettledInThought(cat.name)
          this.emitNotification(this.content.narrative.createSettledInAlert(cat.name), { catId: cat.id })
        }
      }

      if ((cat.role === 'warrior' || (cat.role === 'queen' && !this.isNursingOrExpecting(cat))) && cat.lifecycle.moonAge >= ELDER_RETIREMENT_AGE_MOONS) {
        cat.role = 'elder'
        cat.ageLabel = 'elder'
        cat.queue = []
        cat.recentThought = `${cat.name} has earned a place in the elders' den.`
        this.emitMajorEvent('story', {
          kind: 'succession',
          title: `${cat.name} joins the elders`,
          message: `After many seasons of service, ${cat.name} retires from warrior duties. ${this.content.clanName} will hunt for them now.`,
          catId: cat.id,
        })
      }

      // Very old cats eventually die peacefully; the chance climbs moon by moon.
      if (cat.lifecycle.moonAge >= OLD_AGE_ONSET_MOONS) {
        const chancePerMoon = 0.03 + (cat.lifecycle.moonAge - OLD_AGE_ONSET_MOONS) * 0.004
        if (Math.random() < Math.min(0.9, chancePerMoon * deltaMoons)) {
          this.markCatAsFallen(cat, 'old-age', `${cat.name} dies peacefully in their nest after a long life.`)
          continue
        }
      }

      if (cat.role === 'kit') {
        this.refreshKitNarrative(cat)
      } else if (cat.role === 'apprentice') {
        cat.lifecycle.apprenticeReadiness = Math.min(
          APPRENTICE_READINESS_THRESHOLD,
          cat.lifecycle.apprenticeReadiness + deltaMoons * (6 + cat.skills.hunting * 0.12 + cat.traits.dutifulness * 0.06 + cat.traits.boldness * 0.04),
        )
        this.refreshKitNarrative(cat)
      }
    }

    this.settleExpectingQueens()
    this.resolveDuePregnancies()
    this.resolvePendingCeremonies()
  }

  private tickNewcomerJoinDecision(event: ActiveWorldEvent, deltaMs: number): void {
    if (event.newcomerPhase !== 'join-decision' || event.joinDecision) {
      return
    }

    const duration = event.joinDecisionDurationMs ?? NEWCOMER_JOIN_DECISION_DURATION_MS
    event.joinDecisionDurationMs = duration
    event.joinDecisionElapsedMs = Math.min(duration, (event.joinDecisionElapsedMs ?? 0) + deltaMs)

    if (event.joinDecisionElapsedMs >= duration) {
      this.resolveNewcomerJoinDecision(event, this.determineTimedOutNewcomerJoinDecision(event), true)
    }
  }

  private determineTimedOutNewcomerJoinDecision(event: ActiveWorldEvent): NewcomerJoinDecision {
    const newcomer = event.visitorCatId ? this.getCat(event.visitorCatId) : undefined
    if (!newcomer) {
      return 'deny'
    }

    const livingClanCats = this.cats.filter((cat) => cat.lifeState === 'living' && cat.lifecycle.clanMembership !== 'visitor')
    const clanCount = Math.max(1, livingClanCats.length)
    const careLoad = livingClanCats.filter(
      (cat) => cat.condition.illness > 0 || cat.condition.injury > 0 || cat.condition.quarantined || cat.condition.diagnosed,
    ).length
    const freshKillPerCat = this.resources.freshKill / clanCount
    const herbPressure = careLoad > 0 ? getTotalHerbBundles(this.resources.herbStores) / careLoad : getTotalHerbBundles(this.resources.herbStores)
    const relationshipSignals = Object.values(newcomer.relationships)

    let score = event.kind === 'outsider-visit' ? 7 : -7
    score += (newcomer.skills.hunting - 30) * 0.35
    score += (48 - newcomer.needs.stress) * 0.16
    score += (34 - newcomer.condition.exposure) * 0.14
    score -= newcomer.condition.illness * 0.22
    score -= newcomer.condition.injury * 0.26
    score -= newcomer.condition.quarantined ? 14 : 0

    if (freshKillPerCat < 1.1) {
      score += (1.1 - freshKillPerCat) * Math.max(0, newcomer.skills.hunting - 20) * 0.9
    } else if (freshKillPerCat > 2.4) {
      score += Math.min(4, (freshKillPerCat - 2.4) * 1.8)
    }

    if (careLoad > 0) {
      score -= careLoad * 1.6
      score -= herbPressure < 1.3 ? (1.3 - herbPressure) * 5.2 : 0
    }

    if (relationshipSignals.length > 0) {
      const totalRelationshipSignal = relationshipSignals.reduce(
        (sum, relationship) => sum + relationship.affection * 0.18 + relationship.trust * 0.32 + relationship.respect * 0.2 - relationship.tension * 0.42,
        0,
      )
      score += totalRelationshipSignal / relationshipSignals.length
    }

    return score >= 0 ? 'accept' : 'deny'
  }

  private resolveNewcomerJoinDecision(event: ActiveWorldEvent, decision: NewcomerJoinDecision, autoResolved: boolean): void {
    if (!isNewcomerEvent(event.kind) || event.joinDecision) {
      return
    }

    const newcomer = event.visitorCatId ? this.getCat(event.visitorCatId) : undefined
    let admissionRecord: NewcomerAdmissionRecord | undefined
    event.joinDecision = decision
    event.joinDecisionAutoResolved = autoResolved
    event.joinDecisionElapsedMs = event.joinDecisionDurationMs ?? NEWCOMER_JOIN_DECISION_DURATION_MS

    if (decision === 'accept') {
      if (newcomer) {
        admissionRecord = this.admitNewcomerToClan(newcomer)
      }
    } else if (newcomer) {
      this.removeTemporaryNewcomer(newcomer.id)
    }

    this.emitWorldEventResolutionAlert(event, newcomer, admissionRecord)
  }

  private isWorldEventResolved(event: ActiveWorldEvent): boolean {
    if (isNewcomerEvent(event.kind)) {
      return event.newcomerPhase === 'join-decision' && event.joinDecision !== null
    }

    return event.elapsedMs >= event.durationMs
  }

  private selectSicknessEventTargets(kind: SicknessEventKind): CatState[] {
    const livingCats = this.cats.filter((cat) => cat.lifeState === 'living')
    if (livingCats.length === 0) {
      return []
    }

    const scoreCat = (cat: CatState): number => {
      if (kind === 'whitecough-outbreak') {
        return (
          cat.condition.exposure * 0.82 +
          cat.needs.stress * 0.34 +
          cat.needs.fatigue * 0.18 +
          cat.needs.thirst * 0.14 +
          (cat.condition.illnessType === 'whitecough' ? 18 : 0) +
          (cat.condition.illnessType === 'greencough' ? 10 : 0) -
          cat.condition.treatment * 0.26 -
          (cat.condition.illnessType === 'fever' ? 18 : 0)
        )
      }

      if (kind === 'greencough-wave') {
        return (
          cat.condition.illness * 1.18 +
          cat.condition.exposure * 0.66 +
          cat.needs.stress * 0.26 +
          (cat.condition.illnessType === 'whitecough' ? 32 : 0) +
          (cat.condition.illnessType === 'greencough' ? 24 : 0) -
          cat.condition.treatment * 0.22 -
          (cat.condition.illnessType === 'fever' ? 20 : 0)
        )
      }

      const actionId = cat.currentAction?.actionId
      return (
        cat.condition.injury * 1.2 +
        cat.needs.dirt * 0.42 +
        cat.needs.stress * 0.24 +
        (cat.condition.injuryType === 'claw-nick' ? 10 : 0) +
        (cat.condition.injuryType === 'sprain' ? 6 : 0) +
        (actionId && PHYSICAL_ACTIONS.has(actionId) ? 6 : 0)
      )
    }

    const scored = livingCats
      .map((cat) => ({ cat, score: scoreCat(cat) }))
      .filter(
        ({ cat, score }) =>
          kind !== 'infected-wound-fever' || cat.condition.illnessType === 'fever' || (cat.condition.injury > 0 && score > 18),
      )
      .sort((left, right) => right.score - left.score)

    const targetCount =
      kind === 'greencough-wave'
        ? Math.min(3, Math.max(1, Math.ceil(livingCats.length / 7)))
        : Math.min(4, Math.max(2, Math.ceil(livingCats.length / 6)))

    return scored.slice(0, targetCount).map(({ cat }) => cat)
  }

  private seedSicknessEvent(kind: SicknessEventKind, cats: CatState[]): void {
    for (const [index, cat] of cats.entries()) {
      if (kind === 'whitecough-outbreak') {
        cat.condition.exposure = clampMeter(Math.max(cat.condition.exposure, 56 + index * 6))
        cat.condition.illness = clampMeter(Math.max(cat.condition.illness, 18 + index * 7))
        cat.condition.illnessType = cat.condition.illnessType === 'greencough' ? 'greencough' : 'whitecough'
        cat.condition.diagnosed = false
        cat.condition.treatment = Math.min(cat.condition.treatment, 18)
        cat.recentThought = `${cat.name} cannot shake a damp rasp in their chest.`
        continue
      }

      if (kind === 'greencough-wave') {
        cat.condition.exposure = clampMeter(Math.max(cat.condition.exposure, 72 + index * 5))
        cat.condition.illness = clampMeter(Math.max(cat.condition.illness, index === 0 ? 68 : 54 + index * 6))
        cat.condition.illnessType = index === 0 || cat.condition.illness > 60 ? 'greencough' : 'whitecough'
        cat.condition.diagnosed = false
        cat.condition.treatment = Math.min(cat.condition.treatment, 12)
        cat.recentThought = `${cat.name}'s coughing has turned deep and painful.`
        continue
      }

      cat.condition.injury = clampMeter(Math.max(cat.condition.injury, 24 + index * 8))
      cat.condition.illness = clampMeter(Math.max(cat.condition.illness, 22 + index * 7))
      cat.condition.illnessType = 'fever'
      cat.condition.diagnosed = false
      cat.condition.treatment = Math.min(cat.condition.treatment, 14)
      cat.condition.injuryType = cat.condition.injuryType ?? (index === 0 ? 'claw-nick' : 'sprain')
      cat.needs.stress = clampMeter(cat.needs.stress + 10 + index * 4)
      cat.recentThought = `${cat.name}'s wounds burn hot and refuse to settle.`
    }
  }

  private startWorldEvent(definition: WorldEventDefinition): boolean {
    const targetPosition = this.createEventTargetPosition(definition.kind)
    const livingCatIds = this.cats.filter((cat) => cat.lifeState === 'living').map((cat) => cat.id)
    const predatorDefenderCatIds = this.getPredatorDefenseCatIds()
    const affectedCats = isSicknessEvent(definition.kind) ? this.selectSicknessEventTargets(definition.kind) : []
    let visitorCatId: string | undefined
    let foxRaid: PredatorRaidState | undefined

    if (isSicknessEvent(definition.kind) && affectedCats.length === 0 && definition.kind === 'infected-wound-fever') {
      return false
    }

    if (definition.kind === 'outsider-visit') {
      visitorCatId = this.addGeneratedEventCat('outsider', targetPosition).id
    } else if (definition.kind === 'kittypet-join') {
      visitorCatId = this.addGeneratedEventCat('kittypet', targetPosition).id
    } else if (isPredatorEvent(definition.kind)) {
      foxRaid = this.createPredatorRaidState(definition.kind, predatorDefenderCatIds, targetPosition)
    } else if (isSicknessEvent(definition.kind)) {
      this.seedSicknessEvent(definition.kind, affectedCats)
    }

    const event: ActiveWorldEvent = {
      id: createId(),
      kind: definition.kind,
      label: definition.label,
      severity: definition.severity,
      elapsedMs: 0,
      durationMs: definition.durationMs,
      participantIds: isPredatorEvent(definition.kind) ? predatorDefenderCatIds : visitorCatId ? [visitorCatId] : [],
      affectedCatIds: isSicknessEvent(definition.kind) ? affectedCats.map((cat) => cat.id) : livingCatIds,
      visitorCatId,
      targetPosition,
      predatorRaid: foxRaid,
      newcomerPhase: isNewcomerEvent(definition.kind) ? 'arrival' : undefined,
      joinDecision: isNewcomerEvent(definition.kind) ? null : undefined,
      joinRequestEmitted: isNewcomerEvent(definition.kind) ? false : undefined,
      resolutionEmitted: false,
    }

    this.activeWorldEvents.push(event)
    this.recentWorldEventCooldowns.set(definition.kind, WORLD_EVENT_RECENT_COOLDOWN_MS)
    this.nextWorldEventMs = randomWorldEventDelay()
    this.emitWorldEventStartAlert(event)

    if (isPredatorEvent(event.kind)) {
      this.enforcePredatorDefense(event)
    }

    return true
  }

  private emitWorldEventStartAlert(event: ActiveWorldEvent): void {
    const visitor = event.visitorCatId ? this.getCat(event.visitorCatId) : undefined
    this.emitNotification(this.content.events.createStartAlert(event, visitor), { catId: visitor?.id })
  }

  private emitWorldEventResolutionAlert(event: ActiveWorldEvent, resolvedVisitor?: CatState, admissionRecord?: NewcomerAdmissionRecord): void {
    if (event.resolutionEmitted) {
      return
    }

    event.resolutionEmitted = true

    switch (event.kind) {
      case 'badger-raid':
      case 'dog-raid':
      case 'fox-raid':
      case 'rat-attack':
        this.resolvePredatorRaid(event)
        this.clearPredatorDefenseActions(event)
        return
      default: {
        const visitor = resolvedVisitor ?? (event.visitorCatId ? this.getCat(event.visitorCatId) : undefined)
        this.emitNotification(this.content.events.createResolutionAlert(event, visitor, admissionRecord), { catId: visitor?.id })
      }
    }
  }

  private getAvailableWorldEventDefinitions(): WorldEventDefinition[] {
    return this.content.events.definitions.filter((definition) => {
      if (this.recentWorldEventCooldowns.has(definition.kind)) {
        return false
      }

      if (definition.isAvailableInSeason && !definition.isAvailableInSeason(this.currentSeason)) {
        return false
      }

      if (isSicknessEvent(definition.kind)) {
        if (definition.kind === 'infected-wound-fever') {
          return this.selectSicknessEventTargets(definition.kind).length > 0
        }

        return true
      }

      if (isNewcomerEvent(definition.kind)) {
        // A camp only has so many nests and so much prey: strangers stop being
        // considered once the clan is already crowded.
        const livingCount = this.cats.filter((cat) => cat.lifeState === 'living' && cat.role !== 'kit').length
        if (livingCount >= this.newcomerPopulationCap) {
          return false
        }
      }

      if (definition.kind === 'kittypet-join') {
        return this.cats.filter((cat) => cat.origin === 'kittypet' && cat.lifeState === 'living').length < 3
      }

      return true
    })
  }

  private tickWorldEvents(deltaMs: number): void {
    for (const [kind, remaining] of [...this.recentWorldEventCooldowns.entries()]) {
      const next = remaining - deltaMs
      if (next <= 0) {
        this.recentWorldEventCooldowns.delete(kind)
      } else {
        this.recentWorldEventCooldowns.set(kind, next)
      }
    }

    for (const event of this.activeWorldEvents) {
      event.elapsedMs += deltaMs
      this.applyWorldEventEffects(event, deltaMs)

      if (isNewcomerEvent(event.kind) && event.newcomerPhase === 'arrival' && event.elapsedMs >= event.durationMs) {
        this.beginNewcomerJoinDecision(event)
        this.tickNewcomerJoinDecision(event, 0)
        continue
      }

      if (event.newcomerPhase === 'join-decision') {
        this.tickNewcomerJoinDecision(event, deltaMs)
      }
    }

    const resolved = this.activeWorldEvents.filter((event) => this.isWorldEventResolved(event))
    if (resolved.length > 0) {
      for (const event of resolved) {
        if (!isNewcomerEvent(event.kind)) {
          this.emitWorldEventResolutionAlert(event)
        }
      }
      this.activeWorldEvents = this.activeWorldEvents.filter((event) => !this.isWorldEventResolved(event))
    }

    if (this.activeWorldEvents.length > 0) {
      return
    }

    this.nextWorldEventMs -= deltaMs
    if (this.nextWorldEventMs > 0) {
      return
    }

    const selected = chooseWeightedWorldEvent(this.getAvailableWorldEventDefinitions())
    if (!selected || !this.startWorldEvent(selected)) {
      this.nextWorldEventMs = randomWorldEventDelay()
    }
  }

  private applyWorldEventEffects(event: ActiveWorldEvent, deltaMs: number): void {
    if (event.kind === 'thunderstorm') {
      this.applyThunderstormEffects(deltaMs)
      return
    }

    if (isSicknessEvent(event.kind)) {
      this.applySicknessEventEffects(event, deltaMs)
      return
    }

    if (isPredatorEvent(event.kind) && event.predatorRaid) {
      this.enforcePredatorDefense(event)
      this.applyPredatorRaidPressure(event, deltaMs)
      this.updatePredatorRaid(event, deltaMs)
      return
    }

    if (isPredatorEvent(event.kind)) {
      this.enforcePredatorDefense(event)
      this.applyPredatorRaidPressure(event, deltaMs)
      return
    }

    if (isNewcomerEvent(event.kind) && event.visitorCatId) {
      const newcomer = this.getCat(event.visitorCatId)
      if (!newcomer) {
        return
      }

      if (event.newcomerPhase === 'join-decision') {
        newcomer.recentThought = `${newcomer.name} waits tensely to hear whether ${this.content.clanName} will let them stay.`
        return
      }

      newcomer.recentThought =
        event.kind === 'outsider-visit'
          ? `${newcomer.name} waits at ${this.content.clanName}'s edge, reading the camp's mood.`
          : `${newcomer.name} prowls the camp edge, wondering whether ${this.content.clanName} could ever feel like home.`
    }
  }

  private applySicknessEventEffects(event: ActiveWorldEvent, deltaMs: number): void {
    if (event.kind === 'infected-wound-fever') {
      this.applyInfectedWoundFeverEffects(event, deltaMs)
      return
    }

    this.applyRespiratorySicknessEffects(event, deltaMs)
  }

  private applyRespiratorySicknessEffects(event: ActiveWorldEvent, deltaMs: number): void {
    const scale = deltaMs / 1000
    const affectedCatIds = new Set(event.affectedCatIds)
    const seasonMultiplier = this.currentSeason === 'leafbare' ? 1.18 : 1.05
    const unshelteredExposure = event.kind === 'greencough-wave' ? 0.11 : 0.082
    const shelteredExposure = event.kind === 'greencough-wave' ? 0.05 : 0.035
    const unshelteredStress = event.kind === 'greencough-wave' ? 0.068 : 0.05
    const shelteredStress = event.kind === 'greencough-wave' ? 0.032 : 0.024

    for (const cat of this.cats) {
      if (cat.lifeState !== 'living') {
        continue
      }

      const currentActionId = cat.currentAction?.actionId
      const sheltered = currentActionId ? EXPOSURE_RELIEF_ACTIONS.has(currentActionId) || RESTFUL_ACTIONS.has(currentActionId) : false
      const remedyRelief = getRemedyRelief(cat)
      const targeted = affectedCatIds.has(cat.id)
      const treatmentShield = Math.max(0.34, 1 - cat.condition.treatment * 0.007 - remedyRelief * 0.22)
      const exposurePressure =
        (sheltered ? shelteredExposure : unshelteredExposure) * seasonMultiplier * treatmentShield * (targeted ? 1.25 : 1) +
        Math.max(0, cat.condition.exposure - 24) * 0.0016 +
        Math.max(0, cat.needs.stress - 48) * 0.0012 +
        (cat.condition.illnessType === 'greencough' ? 0.05 : cat.condition.illnessType === 'whitecough' ? 0.02 : 0)

      cat.condition.exposure = clampMeter(cat.condition.exposure + scale * exposurePressure)
      cat.needs.stress = clampMeter(
        cat.needs.stress + scale * (sheltered ? shelteredStress : unshelteredStress) * seasonMultiplier * (targeted ? 1.18 : 1) + (cat.condition.illnessType ? scale * 0.02 : 0),
      )

      if (event.kind === 'greencough-wave' && targeted && cat.condition.illnessType === 'whitecough' && cat.condition.treatment < 28) {
        cat.condition.illness = clampMeter(cat.condition.illness + scale * 0.22)
      }

      if (cat.role === 'medicine-cat') {
        cat.needs.stress = clampMeter(cat.needs.stress + scale * (event.kind === 'greencough-wave' ? 0.055 : 0.04))
        cat.recentThought = `${cat.name} listens for each fresh cough and keeps the herbs close.`
      }
    }
  }

  private applyInfectedWoundFeverEffects(event: ActiveWorldEvent, deltaMs: number): void {
    const scale = deltaMs / 1000
    const affectedCatIds = new Set(event.affectedCatIds)

    for (const cat of this.cats) {
      if (cat.lifeState !== 'living') {
        continue
      }

      if (affectedCatIds.has(cat.id)) {
        const remedyRelief = getRemedyRelief(cat)
        const injuryPressure = 0.09 + Math.max(0, cat.needs.dirt - 40) * 0.0014 + Math.max(0, cat.needs.stress - 45) * 0.0009
        cat.condition.injury = clampMeter(cat.condition.injury + scale * injuryPressure * Math.max(0.4, 1 - cat.condition.treatment * 0.008 - remedyRelief * 0.16))
        cat.condition.illness = clampMeter(cat.condition.illness + scale * (0.11 + Math.max(0, cat.condition.injury - 20) * 0.0026))
        cat.needs.stress = clampMeter(cat.needs.stress + scale * 0.06)
        cat.condition.treatment = clampMeter(cat.condition.treatment - scale * 0.18)
      }

      if (cat.role === 'medicine-cat') {
        cat.needs.stress = clampMeter(cat.needs.stress + scale * 0.03)
        cat.recentThought = `${cat.name} keeps cleaning and binding the worst wounds before the heat spreads.`
      }
    }
  }

  private applyThunderstormEffects(deltaMs: number): void {
    const scale = deltaMs / 1000
    for (const cat of this.cats) {
      if (cat.lifeState !== 'living') {
        continue
      }

      const sheltered = cat.currentAction ? EXPOSURE_RELIEF_ACTIONS.has(cat.currentAction.actionId) || RESTFUL_ACTIONS.has(cat.currentAction.actionId) : false
      cat.needs.stress = clampMeter(cat.needs.stress + scale * (sheltered ? 0.035 : 0.12))
      cat.condition.exposure = clampMeter(cat.condition.exposure + scale * (sheltered ? 0.025 : 0.11))
      if (!sheltered && Math.random() < 0.0035) {
        cat.recentThought = this.content.text.thunderstormThought(cat.name)
      }
    }
  }

  private createDefenseAction(cat: CatState, event: ActiveWorldEvent): ActionInstance {
    return {
      id: createId(),
      actionId: 'defend-camp',
      label: 'Defend Camp',
      summary: `${cat.name} rushes to defend ${this.content.clanName} from ${getRaidAttackerPhrase(event.kind)}`,
      category: 'environment',
      source: 'ai',
      targetType: 'point',
      targetLabel: event.label,
      targetPosition: event.targetPosition ?? this.createEventTargetPosition(event.kind),
      durationMs: 2200,
      elapsedMs: 0,
      phase: 'moving',
      reason: `${cat.name} hears the alarm and attacks with the rest of the Clan.`,
    }
  }

  private createMedicineSupportRetreatAction(cat: CatState, event: ActiveWorldEvent): ActionInstance {
    const medicineDen = this.objects.find((object) => object.id === 'medicine-den')
    if (medicineDen) {
      return {
        id: createId(),
        actionId: 'inspect-medicine-den',
        label: 'Seek Medicine Den',
        summary: `${cat.name} hangs back near the medicine den while the others face ${getRaidAttackerPhrase(event.kind)}.`,
        category: 'environment',
        source: 'ai',
        targetType: 'object',
        targetId: medicineDen.id,
        targetLabel: medicineDen.label,
        durationMs: 2200,
        elapsedMs: 0,
        phase: 'moving',
        reason: `${cat.name} hangs back near the medicine den to avoid the fight and prepare treatment.`,
      }
    }

    return {
      id: createId(),
      actionId: 'watch-camp',
      label: 'Hang Back',
      summary: `${cat.name} hangs back from ${getRaidAttackerPhrase(event.kind)} and watches for injured Clanmates.`,
      category: 'environment',
      source: 'ai',
      targetType: 'point',
      targetLabel: event.label,
      targetPosition: { ...cat.position },
      durationMs: 2200,
      elapsedMs: 0,
      phase: 'acting',
      reason: `${cat.name} stays back from the fight and watches for Clanmates who need treatment.`,
    }
  }

  private isMedicineSupportCat(cat: CatState): boolean {
    if (cat.role === 'medicine-cat') {
      return true
    }

    if (cat.role !== 'apprentice') {
      return false
    }

    if (cat.homeObjectId === 'medicine-den') {
      return true
    }

    const mentor = cat.lifecycle.mentorId ? this.getCat(cat.lifecycle.mentorId) : null
    return mentor?.role === 'medicine-cat'
  }

  private getPredatorDefenseCatIds(): string[] {
    return this.cats
      .filter(
        (cat) =>
          cat.lifeState === 'living' &&
          !this.isMedicineSupportCat(cat) &&
          // Kits, apprentices, queens and elders are kept back from predators, and a cat on the
          // edge of collapse from thirst or hunger is in no state to fight.
          cat.role !== 'kit' &&
          cat.role !== 'apprentice' &&
          cat.role !== 'elder' &&
          cat.role !== 'queen' &&
          cat.needs.thirst < CRITICAL_AUTONOMOUS_NEED_THRESHOLD &&
          cat.needs.hunger < CRITICAL_AUTONOMOUS_NEED_THRESHOLD,
      )
      .map((cat) => cat.id)
  }

  private syncPredatorRaidParticipants(event: ActiveWorldEvent): void {
    if (!event.predatorRaid || !event.targetPosition || !isPredatorEvent(event.kind)) {
      return
    }

    const predatorKind = event.kind
    const livingCatIds = this.cats.filter((cat) => cat.lifeState === 'living').map((cat) => cat.id)
    const defenderCatIds = this.getPredatorDefenseCatIds()
    event.participantIds = defenderCatIds
    event.affectedCatIds = livingCatIds
    this.updatePredatorRaidFormation(event, defenderCatIds.length)

    const existingStates = new Map(event.predatorRaid.participantStates.map((state) => [state.catId, state]))
    event.predatorRaid.participantStates = defenderCatIds.map((catId, slotIndex) => {
      const existing = existingStates.get(catId)
      const orbit = this.getPredatorRaidBaseOrbitTarget(predatorKind, event, event.predatorRaid!, slotIndex, defenderCatIds.length)
      return {
        catId,
        slotIndex,
        orbitAngle: existing?.orbitAngle ?? orbit.orbitAngle,
        orbitRadius: existing?.orbitRadius ?? orbit.orbitRadius,
        phase: existing?.phase ?? 'closing',
        phaseElapsedMs: existing?.phaseElapsedMs ?? 0,
        targetPosition: existing?.targetPosition ?? orbit.targetPosition,
      }
    })
  }

  private moveCatTowardPoint(
    cat: CatState,
    snapshot: SimulationSnapshot,
    targetPosition: Vector3Like,
    deltaMs: number,
    speedScale: number,
    arrivalDistance: number,
    alignmentAngle = WALK_ALIGNMENT_ANGLE,
  ): boolean {
    const clampedTarget = this.clampPointToPlayableArea(targetPosition.x, targetPosition.z)
    if (Math.hypot(clampedTarget.x - cat.position.x, clampedTarget.z - cat.position.z) < arrivalDistance) {
      return true
    }

    // Defenders outside camp come back through its entrances, not through its walls.
    const steerTarget = this.world.terrain.getTraversalWaypoint?.(cat.position, { x: clampedTarget.x, y: 0, z: clampedTarget.z }) ?? clampedTarget
    const dx = steerTarget.x - cat.position.x
    const dz = steerTarget.z - cat.position.z
    const distance = Math.max(0.0001, Math.hypot(dx, dz))

    const swimming = this.isCatSwimming(cat)
    const baseSpeed = Math.max(1.2, 2.8 - cat.needs.fatigue * 0.015 - cat.condition.injury * 0.01) * getPermanentMobilityScale(cat)
    const speed = (swimming ? Math.max(0.75, baseSpeed * 0.58) : baseSpeed) * speedScale
    const direction = this.computeMovementDirection(
      cat,
      {
        actionId: 'defend-camp',
        label: 'Defend Camp',
        summary: 'Defend Camp',
        category: 'environment',
        targetType: 'point',
        targetPosition: {
          x: steerTarget.x,
          y: this.getSurfaceHeight(steerTarget.x, steerTarget.z),
          z: steerTarget.z,
        },
        durationMs: 0,
        score: 0,
        reason: '',
      },
      snapshot,
      dx / distance,
      dz / distance,
    )
    const desiredFacing = Math.atan2(direction.x, direction.z)
    const turnDelta = this.turnCatToward(cat, desiredFacing, deltaMs, swimming ? CAT_SWIM_TURN_SPEED : CAT_TURN_SPEED)

    if (Math.abs(turnDelta) > alignmentAngle) {
      return false
    }

    const step = Math.min(distance, (deltaMs / 1000) * speed)
    const forward = getFacingVector(cat.facing)
    const resolved = resolveMovablePoint(
      cat.position.x + forward.x * step,
      cat.position.z + forward.z * step,
      this.world.terrain,
      this.objects,
      CAT_SOLID_OBJECT_RADIUS,
    )
    cat.position.x = resolved.x
    cat.position.z = resolved.z
    this.clampCatToPlayableArea(cat)
    return Math.hypot(clampedTarget.x - cat.position.x, clampedTarget.z - cat.position.z) < arrivalDistance
  }

  private updatePredatorRaidParticipant(
    event: ActiveWorldEvent,
    foxRaid: PredatorRaidState,
    participant: PredatorRaidParticipantState,
    snapshot: SimulationSnapshot,
    deltaMs: number,
  ): void {
    if (!isPredatorEvent(event.kind)) {
      return
    }

    const profile = getPredatorRaidProfile(this.predatorRaidProfiles, event.kind)
    const predatorNoun = getPredatorRaidNoun(event.kind)
    const cat = this.getCat(participant.catId)
    if (!cat || cat.lifeState !== 'living') {
      return
    }

    const participantCount = Math.max(1, foxRaid.participantStates.length)
    const baseOrbit = this.getPredatorRaidBaseOrbitTarget(event.kind, event, foxRaid, participant.slotIndex, participantCount)
    const distanceToRing = Math.hypot(participant.targetPosition.x - cat.position.x, participant.targetPosition.z - cat.position.z)

    let orbitAngle = baseOrbit.orbitAngle
    let orbitRadius = baseOrbit.orbitRadius
    let nextPhase: PredatorRaidParticipantState['phase'] = foxRaid.phase === 'entering' ? 'closing' : distanceToRing > 1.2 ? 'closing' : 'circling'
    const selectedPouncer = foxRaid.pouncingCatIds.includes(participant.catId)
    const targetedByPredator = foxRaid.predatorTargetCatId === participant.catId
    const caughtByPredator = targetedByPredator && foxRaid.predatorTargetCaught && (foxRaid.predatorAttackPhase === 'shaking' || foxRaid.predatorAttackPhase === 'throwing')
    const thrownByPredator =
      targetedByPredator &&
      Boolean(foxRaid.predatorThrowTargetPosition) &&
      (foxRaid.predatorAttackPhase === 'throwing' || foxRaid.predatorAttackPhase === 'recovering')

    if (foxRaid.phase === 'circling') {
      const circlingSway = foxRaid.chosenFormation === 'screen' ? 0.04 : foxRaid.chosenFormation === 'collapse' ? 0.06 : 0.09
      orbitAngle += Math.sin(event.elapsedMs * 0.0012 + participant.slotIndex * 0.8) * circlingSway
    }

    if (foxRaid.phase === 'fighting') {
      if (caughtByPredator) {
        nextPhase = 'caught'
      } else if (thrownByPredator) {
        orbitRadius = profile.recoverRadius * 1.12
        nextPhase = 'thrown'
      } else if (selectedPouncer && distanceToRing < 1.7) {
        if (foxRaid.attackBeatElapsedMs < profile.pounceDurationMs) {
          orbitRadius = profile.pounceRadius
          orbitAngle += participant.slotIndex % 2 === 0 ? -0.06 : 0.06
          nextPhase = 'pouncing'
        } else if (foxRaid.attackBeatElapsedMs < profile.pounceDurationMs + profile.catRecoverDurationMs) {
          orbitRadius = profile.recoverRadius
          orbitAngle += participant.slotIndex % 2 === 0 ? 0.28 : -0.28
          nextPhase = 'recovering'
        }
      } else if (targetedByPredator && (foxRaid.predatorAttackPhase === 'lunging' || foxRaid.predatorAttackPhase === 'recovering')) {
        orbitRadius = profile.recoverRadius
        orbitAngle += participant.slotIndex % 2 === 0 ? 0.24 : -0.24
        nextPhase = 'recovering'
      }
    }

    const predatorForward = getFacingVector(foxRaid.predatorFacing)
    let targetPosition: Vector3Like
    if (nextPhase === 'caught') {
      targetPosition = {
        x: foxRaid.predatorPosition.x + predatorForward.x * this.campRadius * 0.024,
        y: 0,
        z: foxRaid.predatorPosition.z + predatorForward.z * this.campRadius * 0.024,
      }
    } else if (nextPhase === 'thrown' && foxRaid.predatorThrowTargetPosition) {
      targetPosition = { ...foxRaid.predatorThrowTargetPosition }
    } else {
      targetPosition = this.createPredatorRaidOrbitTargetPosition(foxRaid, orbitAngle, orbitRadius)
    }

    participant.phaseElapsedMs = participant.phase === nextPhase ? participant.phaseElapsedMs + deltaMs : 0
    participant.phase = nextPhase
    participant.orbitAngle = orbitAngle
    participant.orbitRadius = orbitRadius
    participant.targetPosition = targetPosition

    if (nextPhase === 'caught') {
      const holdPosition = lerpPoint(cat.position, targetPosition, Math.min(1, deltaMs / 90))
      cat.position.x = holdPosition.x
      cat.position.y = holdPosition.y
      cat.position.z = holdPosition.z
      cat.facing = foxRaid.predatorFacing + Math.PI
    } else if (nextPhase === 'thrown' && foxRaid.predatorThrowTargetPosition) {
      if (foxRaid.predatorAttackPhase === 'throwing') {
        const throwStartPosition = {
          x: foxRaid.predatorPosition.x + predatorForward.x * this.campRadius * 0.028,
          y: 0,
          z: foxRaid.predatorPosition.z + predatorForward.z * this.campRadius * 0.028,
        }
        throwStartPosition.y = this.getSurfaceHeight(throwStartPosition.x, throwStartPosition.z)
        const throwProgress = smoothstep01(foxRaid.predatorAttackPhaseElapsedMs / Math.max(1, profile.throwDurationMs))
        const thrownPosition = lerpPoint(throwStartPosition, foxRaid.predatorThrowTargetPosition, throwProgress)
        cat.position.x = thrownPosition.x
        cat.position.y = thrownPosition.y
        cat.position.z = thrownPosition.z
      } else {
        this.moveCatTowardPoint(cat, snapshot, targetPosition, deltaMs, 3.1, 0.4, WALK_ALIGNMENT_ANGLE)
      }
    } else {
      const speedScale =
        nextPhase === 'pouncing'
          ? 2.55
          : nextPhase === 'recovering'
            ? 1.82
            : nextPhase === 'closing'
              ? 1.86
              : 1.22
      const arrivalDistance = nextPhase === 'pouncing' ? 0.08 : nextPhase === 'circling' ? 0.28 : 0.42
      this.moveCatTowardPoint(cat, snapshot, targetPosition, deltaMs, speedScale, arrivalDistance, nextPhase === 'pouncing' ? Math.PI / 3.6 : WALK_ALIGNMENT_ANGLE)
    }

    if (cat.currentAction?.actionId === 'defend-camp') {
      cat.currentAction.phase = 'acting'
      cat.currentAction.elapsedMs = 0
      cat.currentAction.targetPosition = { ...foxRaid.predatorPosition }
    }

    cat.recentThought =
      nextPhase === 'caught'
        ? `${cat.name} is caught in the ${predatorNoun}'s jaws.`
        : nextPhase === 'thrown'
          ? `${cat.name} hits the ground hard after the ${predatorNoun}'s throw.`
          : nextPhase === 'pouncing'
            ? targetedByPredator && foxRaid.predatorAttackPhase === 'lunging'
              ? `${cat.name} pounces even as the ${predatorNoun} snaps at them.`
              : `${cat.name} pounces at the ${predatorNoun}.`
            : nextPhase === 'recovering'
              ? targetedByPredator && foxRaid.predatorAttackPhase === 'lunging'
                ? `${cat.name} throws themself clear of the ${predatorNoun}'s lunge.`
                : `${cat.name} wheels back to avoid the ${predatorNoun}.`
              : nextPhase === 'closing'
                ? `${cat.name} races to hem the ${predatorNoun} in.`
                : `${cat.name} circles the ${predatorNoun} with ${this.content.clanName}.`
  }

  private updatePredatorRaid(event: ActiveWorldEvent, deltaMs: number): void {
    if (!event.predatorRaid || !event.targetPosition || !isPredatorEvent(event.kind)) {
      return
    }

    this.syncPredatorRaidParticipants(event)
    const foxRaid = event.predatorRaid
    const profile = getPredatorRaidProfile(this.predatorRaidProfiles, event.kind)
  this.updatePredatorRaidFormation(event)
    foxRaid.phaseElapsedMs += deltaMs

    if (foxRaid.phase === 'entering') {
      foxRaid.attackBeatIndex = 0
      foxRaid.attackBeatElapsedMs = 0
      foxRaid.attackBeatDurationMs = profile.attackBeatMs
      foxRaid.attackBeatCatchesTarget = false
      foxRaid.pouncingCatIds = []
      foxRaid.predatorTargetCatId = undefined
      foxRaid.predatorTargetCaught = false
      foxRaid.predatorAttackPhase = 'circling'
      foxRaid.predatorAttackPhaseElapsedMs = 0
      foxRaid.predatorAttackTargetPosition = { ...event.targetPosition }
      foxRaid.predatorThrowTargetPosition = undefined
      const progress = smoothstep01(foxRaid.phaseElapsedMs / profile.entryDurationMs)
      foxRaid.predatorPosition = lerpPoint(foxRaid.entryStartPosition, event.targetPosition, progress)
      foxRaid.predatorPosition.y = this.getSurfaceHeight(foxRaid.predatorPosition.x, foxRaid.predatorPosition.z)
      foxRaid.predatorFacing = Math.atan2(event.targetPosition.x - foxRaid.predatorPosition.x, event.targetPosition.z - foxRaid.predatorPosition.z)
      if (progress >= 1) {
        foxRaid.phase = 'circling'
        foxRaid.phaseElapsedMs = 0
      }
    } else {
      const swayAngle = event.elapsedMs * 0.0012
      const swayScale = foxRaid.phase === 'fighting' ? 1 : 0.6
      let predatorPosition = {
        x: event.targetPosition.x + Math.cos(swayAngle) * profile.swayRadius * swayScale,
        y: 0,
        z: event.targetPosition.z + Math.sin(swayAngle * 0.8) * profile.swayRadius * 0.74 * swayScale,
      }

      if (foxRaid.phase === 'circling' && foxRaid.phaseElapsedMs >= profile.circleDurationMs) {
        foxRaid.phase = 'fighting'
        foxRaid.phaseElapsedMs = 0
        foxRaid.attackBeatIndex = 0
        foxRaid.attackBeatElapsedMs = 0
        foxRaid.attackBeatDurationMs = 0
        foxRaid.attackBeatCatchesTarget = false
      }

      if (foxRaid.phase === 'fighting' && foxRaid.participantStates.length > 0) {
        const participantCount = foxRaid.participantStates.length
        foxRaid.attackBeatElapsedMs += deltaMs

        let configureBeat = foxRaid.attackBeatDurationMs <= 0
        while (foxRaid.attackBeatDurationMs > 0 && foxRaid.attackBeatElapsedMs >= foxRaid.attackBeatDurationMs) {
          foxRaid.attackBeatElapsedMs -= foxRaid.attackBeatDurationMs
          foxRaid.attackBeatIndex += 1
          foxRaid.attackBeatDurationMs = 0
          foxRaid.attackBeatCatchesTarget = false
          configureBeat = true
        }

        const beatIndex = foxRaid.attackBeatIndex

        const primaryIndex = beatIndex % participantCount
        const pouncerIndices = Array.from({ length: Math.max(1, Math.min(profile.pouncerCount, participantCount)) }, (_, index) =>
          (primaryIndex + Math.floor((index * participantCount) / Math.max(1, profile.pouncerCount))) % participantCount,
        )
        foxRaid.pouncingCatIds = [...new Set(pouncerIndices.map((index) => foxRaid.participantStates[index]?.catId).filter((catId): catId is string => Boolean(catId)))]
        foxRaid.predatorTargetCatId = foxRaid.pouncingCatIds.length > 0 ? foxRaid.pouncingCatIds[beatIndex % foxRaid.pouncingCatIds.length] : undefined

        const predatorTargetCat = foxRaid.predatorTargetCatId ? this.getCat(foxRaid.predatorTargetCatId) : undefined
        foxRaid.predatorAttackTargetPosition = predatorTargetCat
          ? { ...predatorTargetCat.position }
          : foxRaid.participantStates[primaryIndex]?.targetPosition ?? { ...event.targetPosition }
        foxRaid.predatorTargetCaught = false
        foxRaid.predatorThrowTargetPosition = undefined

        const targetDx = foxRaid.predatorAttackTargetPosition.x - predatorPosition.x
        const targetDz = foxRaid.predatorAttackTargetPosition.z - predatorPosition.z
        const targetDistance = Math.hypot(targetDx, targetDz)
        const canCatchTarget = profile.attackStyle === 'shake-throw' && Boolean(predatorTargetCat) && targetDistance <= profile.lungeDistance + profile.catchRadius
        if (configureBeat) {
          foxRaid.attackBeatCatchesTarget = canCatchTarget && beatIndex % 2 === 0
          foxRaid.attackBeatDurationMs = foxRaid.attackBeatCatchesTarget
            ? profile.lungeDurationMs + profile.shakeDurationMs + profile.throwDurationMs + profile.predatorRecoverDurationMs
            : profile.attackBeatMs
        }
        const shouldCatchTarget = foxRaid.attackBeatCatchesTarget

        if (shouldCatchTarget) {
          const shakeEndMs = profile.lungeDurationMs + profile.shakeDurationMs
          const throwEndMs = shakeEndMs + profile.throwDurationMs
          const recoverEndMs = throwEndMs + profile.predatorRecoverDurationMs

          if (foxRaid.attackBeatElapsedMs < profile.lungeDurationMs) {
            foxRaid.predatorAttackPhase = 'lunging'
            foxRaid.predatorAttackPhaseElapsedMs = foxRaid.attackBeatElapsedMs
          } else if (foxRaid.attackBeatElapsedMs < shakeEndMs) {
            foxRaid.predatorAttackPhase = 'shaking'
            foxRaid.predatorAttackPhaseElapsedMs = foxRaid.attackBeatElapsedMs - profile.lungeDurationMs
            foxRaid.predatorTargetCaught = true
          } else if (foxRaid.attackBeatElapsedMs < throwEndMs) {
            foxRaid.predatorAttackPhase = 'throwing'
            foxRaid.predatorAttackPhaseElapsedMs = foxRaid.attackBeatElapsedMs - shakeEndMs
            foxRaid.predatorTargetCaught = true
          } else if (foxRaid.attackBeatElapsedMs < recoverEndMs) {
            foxRaid.predatorAttackPhase = 'recovering'
            foxRaid.predatorAttackPhaseElapsedMs = foxRaid.attackBeatElapsedMs - throwEndMs
          } else {
            foxRaid.predatorAttackPhase = 'circling'
            foxRaid.predatorAttackPhaseElapsedMs = foxRaid.attackBeatElapsedMs - recoverEndMs
          }

          const throwDirectionX = predatorTargetCat ? predatorTargetCat.position.x - event.targetPosition.x : Math.sin(beatIndex * 1.7)
          const throwDirectionZ = predatorTargetCat ? predatorTargetCat.position.z - event.targetPosition.z : Math.cos(beatIndex * 1.7)
          const throwDirectionLength = Math.hypot(throwDirectionX, throwDirectionZ)
          const normalizedThrowX = throwDirectionLength > 0.001 ? throwDirectionX / throwDirectionLength : Math.sin(beatIndex * 1.7)
          const normalizedThrowZ = throwDirectionLength > 0.001 ? throwDirectionZ / throwDirectionLength : Math.cos(beatIndex * 1.7)
          foxRaid.predatorThrowTargetPosition = {
            x: predatorPosition.x + normalizedThrowX * profile.throwDistance,
            y: 0,
            z: predatorPosition.z + normalizedThrowZ * profile.throwDistance,
          }
          foxRaid.predatorThrowTargetPosition.y = this.getSurfaceHeight(foxRaid.predatorThrowTargetPosition.x, foxRaid.predatorThrowTargetPosition.z)
        } else {
          if (foxRaid.attackBeatElapsedMs < profile.lungeDurationMs) {
            foxRaid.predatorAttackPhase = 'lunging'
            foxRaid.predatorAttackPhaseElapsedMs = foxRaid.attackBeatElapsedMs
          } else if (foxRaid.attackBeatElapsedMs < profile.lungeDurationMs + profile.predatorRecoverDurationMs) {
            foxRaid.predatorAttackPhase = 'recovering'
            foxRaid.predatorAttackPhaseElapsedMs = foxRaid.attackBeatElapsedMs - profile.lungeDurationMs
          } else {
            foxRaid.predatorAttackPhase = 'circling'
            foxRaid.predatorAttackPhaseElapsedMs = foxRaid.attackBeatElapsedMs - profile.lungeDurationMs - profile.predatorRecoverDurationMs
          }
        }

        const targetPosition =
          foxRaid.predatorAttackPhase === 'throwing' && foxRaid.predatorThrowTargetPosition
            ? foxRaid.predatorThrowTargetPosition
            : foxRaid.predatorAttackTargetPosition ?? event.targetPosition
        const dx = targetPosition.x - predatorPosition.x
        const dz = targetPosition.z - predatorPosition.z
        const distance = Math.hypot(dx, dz)
        if (distance > 0.001) {
          let lungeScale = 0
          if (foxRaid.predatorAttackPhase === 'lunging') {
            lungeScale = smoothstep01(foxRaid.predatorAttackPhaseElapsedMs / Math.max(1, profile.lungeDurationMs))
          } else if (foxRaid.predatorAttackPhase === 'shaking') {
            lungeScale = 1
          } else if (foxRaid.predatorAttackPhase === 'throwing') {
            lungeScale = 0.92
          } else if (foxRaid.predatorAttackPhase === 'recovering') {
            lungeScale = 1 - smoothstep01(foxRaid.predatorAttackPhaseElapsedMs / Math.max(1, profile.predatorRecoverDurationMs))
          }

          const lungeDistance = Math.min(profile.lungeDistance, distance * 0.55)
          predatorPosition = {
            x: predatorPosition.x + (dx / distance) * lungeDistance * lungeScale,
            y: 0,
            z: predatorPosition.z + (dz / distance) * lungeDistance * lungeScale,
          }
          foxRaid.predatorFacing = Math.atan2(dx, dz)
        } else {
          foxRaid.predatorFacing = Math.atan2(event.targetPosition.x - predatorPosition.x, event.targetPosition.z - predatorPosition.z)
        }
      } else {
        foxRaid.attackBeatIndex = 0
        foxRaid.attackBeatElapsedMs = 0
        foxRaid.attackBeatDurationMs = profile.attackBeatMs
        foxRaid.attackBeatCatchesTarget = false
        foxRaid.pouncingCatIds = []
        foxRaid.predatorTargetCatId = undefined
        foxRaid.predatorTargetCaught = false
        foxRaid.predatorAttackPhase = 'circling'
        foxRaid.predatorAttackPhaseElapsedMs = 0
        foxRaid.predatorAttackTargetPosition = { ...event.targetPosition }
        foxRaid.predatorThrowTargetPosition = undefined
        foxRaid.predatorFacing = Math.atan2(event.targetPosition.x - predatorPosition.x, event.targetPosition.z - predatorPosition.z)
      }

      predatorPosition.y = this.getSurfaceHeight(predatorPosition.x, predatorPosition.z)
      foxRaid.predatorPosition = predatorPosition
    }

    this.updatePredatorRaidFormation(event)

    const snapshot = this.getSnapshot()
    for (const participant of foxRaid.participantStates) {
      this.updatePredatorRaidParticipant(event, foxRaid, participant, snapshot, deltaMs)
    }
  }

  private enforcePredatorDefense(event: ActiveWorldEvent): void {
    const defenderCatIds = new Set(this.getPredatorDefenseCatIds())
    event.participantIds = [...defenderCatIds]

    for (const cat of this.cats) {
      if (cat.lifeState !== 'living') {
        continue
      }

      if (!defenderCatIds.has(cat.id)) {
        if (cat.currentAction?.actionId === 'inspect-medicine-den' || this.isProtectedCriticalNeedAction(cat, cat.currentAction)) {
          continue
        }

        cat.queue = []
        this.startAction(cat, this.createMedicineSupportRetreatAction(cat, event))
        continue
      }

      if (cat.currentAction?.actionId === 'defend-camp') {
        continue
      }

      cat.queue = []
      this.startAction(cat, this.createDefenseAction(cat, event))
    }
  }

  private applyPredatorRaidPressure(event: ActiveWorldEvent, deltaMs: number): void {
    const scale = deltaMs / 1000
    for (const catId of event.participantIds) {
      const cat = this.getCat(catId)
      if (!cat || cat.lifeState !== 'living') {
        continue
      }

      cat.needs.stress = clampMeter(cat.needs.stress + scale * (event.severity === 'severe' ? 0.2 : 0.13))
      cat.needs.fatigue = clampMeter(cat.needs.fatigue + scale * (event.severity === 'severe' ? 0.24 : 0.17))
      cat.recentThought = `${cat.name} fights to drive off ${getRaidAttackerPhrase(event.kind)}.`
    }
  }

  private resolvePredatorRaid(event: ActiveWorldEvent): void {
    let injuredCount = 0
    let fallenCount = 0
    if (!isPredatorEvent(event.kind)) {
      return
    }

    const raidKind = event.kind
    const isRatAttack = raidKind === 'rat-attack'
    const baseInjuryChance = raidKind === 'fox-raid' ? 0.22 : isRatAttack ? 0.34 : raidKind === 'dog-raid' ? 0.38 : 0.42

    for (const catId of event.participantIds) {
      const cat = this.getCat(catId)
      if (!cat || cat.lifeState !== 'living') {
        continue
      }

      // Read before this raid's wounds land: what matters is the shape the cat was in when it fought.
      const strain = getCatStrain(cat)
      const courageRisk = (cat.traits.boldness + cat.traits.aggression) * 0.0011
      const skillProtection = cat.skills.hunting * 0.0015 + cat.traits.patience * 0.0006
      const vulnerability = cat.needs.fatigue * 0.0012 + cat.condition.injury * 0.002 + cat.condition.illness * 0.0014
      const injuryChance = Math.max(0.04, Math.min(0.72, baseInjuryChance + courageRisk + vulnerability - skillProtection))

      if (Math.random() < injuryChance) {
        injuredCount += 1
        const injuryGain = raidKind === 'fox-raid' || isRatAttack ? 16 + Math.random() * 18 : 24 + Math.random() * 30
        cat.condition.injury = clampMeter(cat.condition.injury + injuryGain)
        cat.condition.injuryType = injuryGain > 28 ? 'sprain' : 'claw-nick'
        cat.condition.diagnosed = false
        cat.needs.stress = clampMeter(cat.needs.stress + 14)
        cat.recentThought = this.content.events.predatorRaidInjuryThought(cat.name, getRaidAttackerPhrase(event.kind))
        // Rat bites fester: a bitten cat may run a wound fever unless it is treated.
        if (isRatAttack && cat.condition.illnessType === null && Math.random() < RAT_BITE_INFECTION_CHANCE) {
          cat.condition.illnessType = 'fever'
          cat.condition.illness = clampMeter(Math.max(cat.condition.illness, 18 + Math.random() * 10))
        }
      } else {
        cat.needs.stress = clampMeter(cat.needs.stress + 6)
        cat.recentThought = this.content.events.predatorRaidDefenseThought(cat.name, getRaidAttackerPhrase(event.kind))
      }

      if (Math.random() < getRaidDeathChance(raidKind, strain)) {
        fallenCount += 1
        this.markCatAsFallen(cat, 'injury', this.content.events.predatorRaidDeathThought(cat.name, getRaidAttackerPhrase(event.kind)))
      }
    }

    this.emitMajorEvent(fallenCount > 0 ? 'critical' : injuredCount > 0 ? 'warning' : 'story', {
      kind: 'predator',
      title: this.content.events.predatorRaidResolutionTitle(event.label),
      message: this.content.events.predatorRaidResolutionMessage(fallenCount, injuredCount),
    })
  }

  private clearPredatorDefenseActions(event: ActiveWorldEvent): void {
    for (const catId of event.participantIds) {
      const cat = this.getCat(catId)
      if (!cat || cat.currentAction?.actionId !== 'defend-camp') {
        continue
      }

      cat.currentAction = null
      if (cat.queue.length === 0) {
        cat.autonomyMode = 'autonomous'
      }
    }
  }

  private createFallenMarker(cat: CatState): void {
    if (this.fallenMarkers.some((marker) => marker.catId === cat.id)) {
      return
    }

    const anchor = this.fallenMarkerAnchors[this.fallenMarkers.length % this.fallenMarkerAnchors.length]
    this.fallenMarkers.push({
      id: `fallen-${cat.id}`,
      catId: cat.id,
      catName: cat.name,
      position: { ...anchor },
      cause: cat.deathCause ?? 'drowned',
    })
  }

  private markCatAsFallen(cat: CatState, cause: CatState['deathCause'], message: string): void {
    if (cat.lifeState !== 'living') {
      return
    }

    const fallenRole = cat.role
    cat.lifeState = 'fallen'
    cat.deathCause = cause
    cat.afterlife = 'starclan'
    cat.currentAction = null
    cat.queue = []
    cat.carryingPrey = null
    cat.recentThought = message
    for (const prompt of this.pendingBirthNamingPrompts) {
      prompt.kitIds = prompt.kitIds.filter((kitId) => kitId !== cat.id)
    }
    this.pendingBirthNamingPrompts = this.pendingBirthNamingPrompts.filter((prompt) => prompt.kitIds.length > 0)
    this.createFallenMarker(cat)
    this.emitMajorEvent('critical', {
      kind: 'death',
      title: `${cat.name} has died`,
      message: `${cat.name} is carried in memory to StarClan. A vigil marker now stands in camp.`,
      catId: cat.id,
    })

    if (fallenRole === 'kit') {
      this.returnQueenToDuties(cat)
    }

    if (fallenRole === 'leader' || fallenRole === 'deputy' || fallenRole === 'medicine-cat') {
      this.resolveRoleVacancy({ ...cat, role: fallenRole })
    }
  }

  private emitCriticalNeedAlert(cat: CatState, need: 'hunger' | 'thirst'): void {
    if (need === 'hunger') {
      this.emitMajorEvent('critical', {
        kind: 'survival',
        title: `${cat.name}'s hunger is critical`,
        message: `${cat.name} is close to starving and needs food immediately.`,
        catId: cat.id,
      })
      cat.flags.criticalHungerAlertShown = true
      return
    }

    this.emitMajorEvent('critical', {
      kind: 'survival',
      title: `${cat.name}'s thirst is critical`,
      message: `${cat.name} is close to dehydration and needs water immediately.`,
      catId: cat.id,
    })
    cat.flags.criticalThirstAlertShown = true
  }

  private tickSurvivalRisk(cat: CatState, deltaMs: number): void {
    if (cat.role === 'kit') {
      cat.flags.maxHungerMs = 0
      cat.flags.maxThirstMs = 0
      cat.flags.criticalHungerAlertShown = false
      cat.flags.criticalThirstAlertShown = false
      return
    }

    if (cat.needs.hunger >= CRITICAL_NEED_THRESHOLD && !cat.flags.criticalHungerAlertShown) {
      this.emitCriticalNeedAlert(cat, 'hunger')
    } else if (cat.needs.hunger < CRITICAL_NEED_RECOVERY_THRESHOLD) {
      cat.flags.criticalHungerAlertShown = false
    }

    if (cat.needs.thirst >= CRITICAL_NEED_THRESHOLD && !cat.flags.criticalThirstAlertShown) {
      this.emitCriticalNeedAlert(cat, 'thirst')
    } else if (cat.needs.thirst < CRITICAL_NEED_RECOVERY_THRESHOLD) {
      cat.flags.criticalThirstAlertShown = false
    }

    if (cat.needs.hunger >= 100) {
      cat.flags.maxHungerMs += deltaMs
      if (cat.flags.maxHungerMs >= STARVATION_WINDOW_MS) {
        this.markCatAsFallen(cat, 'starvation', this.content.events.starvationDeathThought(cat.name))
        return
      }
    } else {
      cat.flags.maxHungerMs = 0
    }

    if (cat.needs.thirst >= 100) {
      cat.flags.maxThirstMs += deltaMs
      if (cat.flags.maxThirstMs >= DEHYDRATION_WINDOW_MS) {
        this.markCatAsFallen(cat, 'dehydration', this.content.events.dehydrationDeathThought(cat.name))
      }
    } else {
      cat.flags.maxThirstMs = 0
    }
  }

  public update(deltaMs: number): void {
    const effectiveDeltaMs = deltaMs * this.simulationSpeedMultiplier
    this.tickLifecycle(effectiveDeltaMs)
    this.tickBirthNamingPrompts(deltaMs)
    this.timeOfDay = (this.timeOfDay + effectiveDeltaMs * 0.00004) % 24
    this.seasonElapsedMs += effectiveDeltaMs
    this.currentSeason = SEASON_ORDER[Math.floor(this.seasonElapsedMs / VISUAL_SEASON_DURATION_MS) % SEASON_ORDER.length]
    this.updateHerbPatches(effectiveDeltaMs)
    this.updatePrey(effectiveDeltaMs)
    this.tickWorldEvents(effectiveDeltaMs)

    const snapshot = this.getSnapshot()
    for (const cat of this.cats) {
      if (cat.lifeState !== 'living') {
        cat.currentAction = null
        cat.queue = []
        continue
      }

      this.tickCooldowns(cat, effectiveDeltaMs)
      this.tickNeeds(cat, effectiveDeltaMs)
      this.tickSurvivalRisk(cat, effectiveDeltaMs)
      if (cat.lifeState !== 'living') {
        continue
      }
      this.tickCondition(cat, effectiveDeltaMs)
      this.tickWaterRisk(cat, effectiveDeltaMs)
      if (cat.lifeState !== 'living') {
        continue
      }
      decayRelationships(cat, effectiveDeltaMs)

      const autonomySnapshot = this.getSnapshot()

      if (
        cat.condition.quarantined &&
        cat.currentAction?.source === 'ai' &&
        !isQuarantineSafeAutonomousAction(cat.currentAction.actionId)
      ) {
        const cancelledAction = cat.currentAction
        if (cat.currentAction.targetType === 'prey' && isLandPreyHuntAction(cat.currentAction.actionId)) {
          const prey = autonomySnapshot.prey.find((entry) => entry.id === cat.currentAction?.targetId)
          if (prey && prey.reaction.sourceCatId === cat.id) {
            clearPreyReaction(prey)
          }
        }
        this.recordCatDecisionDebug(cat, 'cancelled-action', `${cat.name} drops ${cancelledAction.label} because quarantine rules changed their priorities.`, {
          actionId: cancelledAction.actionId,
          phase: cancelledAction.phase,
          source: cancelledAction.source,
          targetType: cancelledAction.targetType,
          targetId: cancelledAction.targetId ?? null,
          targetLabel: cancelledAction.targetLabel ?? null,
        })
        cat.currentAction = null
        this.resetCatMovementDebugState(cat.id)
      }

      this.applyAutonomousNeedUrgency(cat, autonomySnapshot)

      if (cat.currentAction) {
        this.advanceAction(cat, effectiveDeltaMs, snapshot)
      }

      if (!cat.currentAction && cat.queue.length > 0) {
        this.startAction(cat, cat.queue.shift()!)
      }

      if (!cat.currentAction && cat.queue.length === 0 && this.canResumeAutonomy(cat)) {
        const next = chooseAutonomousAction(cat, this.getSnapshot())
        if (next) {
          this.recordCatDecisionDebug(cat, 'selected-autonomy-action', `${cat.name} selects ${next.label}. ${next.reason}`, {
            actionId: next.actionId,
            phase: next.targetType === 'self' ? 'acting' : 'moving',
            source: 'ai',
            targetType: next.targetType,
            targetId: next.targetId ?? null,
            targetLabel: next.targetLabel ?? next.label,
            destination: resolveActionDestination(next, cat, this.getSnapshot()),
          })
          this.commitActionOption(cat, next, 'ai')
        }
      }
    }

    this.tickContagion(deltaMs)
    this.tickCampHardshipWarnings(effectiveDeltaMs)
    this.resolveCatSpacing()

    for (const cat of this.cats) {
      this.updateCatSurfaceHeight(cat, deltaMs)
    }
  }

  public getCat(catId: string): CatState | undefined {
    return this.cats.find((cat) => cat.id === catId)
  }

  public getAvailableSelfActions(catId: string): ActionOption[] {
    const cat = this.getCat(catId)
    if (!cat) {
      return []
    }

    if (cat.lifeState !== 'living') {
      return []
    }

    return listSelfActions(cat, this.getSnapshot())
  }

  public getAvailableTargetActions(catId: string, target: WorldTargetRef): ActionOption[] {
    const cat = this.getCat(catId)
    if (!cat) {
      return []
    }

    if (cat.lifeState !== 'living') {
      return []
    }

    return listTargetActions(cat, target, this.getSnapshot())
  }

  public queuePlayerAction(catId: string, option: ActionOption): QueueResult {
    const cat = this.getCat(catId)
    if (!cat) {
      return { ok: false, message: 'That cat is no longer in view.' }
    }

    if (cat.lifeState !== 'living') {
      return { ok: false, message: `${cat.name} cannot respond.` }
    }

    // Only the player's own orders count: errands a cat lined up for itself give way below.
    if (cat.queue.filter((action) => action.source === 'player').length >= MAX_QUEUED_ACTIONS) {
      return { ok: false, message: `${cat.name}'s queue is full.` }
    }

    if (option.targetType === 'object' && !this.objects.some((object) => object.id === option.targetId)) {
      return { ok: false, message: 'That object is no longer available.' }
    }

    if (option.targetType === 'prey') {
      const prey = this.prey.find((entry) => entry.id === option.targetId)
      if (!prey || !prey.available) {
        return { ok: false, message: 'That prey has already slipped away.' }
      }
    }

    if (option.targetType === 'cat') {
      const targetCat = this.getCat(option.targetId ?? '')
      if (!targetCat) {
        return { ok: false, message: 'That cat is no longer available.' }
      }
    }

    if (option.targetType === 'marker') {
      const targetMarker = this.fallenMarkers.find((marker) => marker.id === option.targetId)
      if (!targetMarker) {
        return { ok: false, message: 'That monument is no longer available.' }
      }
    }

    cat.queue = cat.queue.filter((action) => action.source === 'player')
    cat.autonomyMode = 'guided'
    this.lastPlayerCommandAt.set(cat.id, performance.now())

    const cancelledAutonomousAction = this.enqueuePlayerAction(cat, option)
    return {
      ok: true,
      message: cancelledAutonomousAction
        ? `${cat.name} drops their autonomous task. ${option.label} was added to the queue.`
        : `${option.label} added to ${cat.name}'s queue.`,
    }
  }

  public clearQueuedActions(catId: string): QueueResult {
    const cat = this.getCat(catId)
    if (!cat) {
      return { ok: false, message: 'That cat is no longer in view.' }
    }

    cat.queue = []
    if (!cat.currentAction || cat.currentAction.source === 'ai') {
      cat.autonomyMode = 'autonomous'
    }
    return { ok: true, message: `${cat.name}'s queued actions were cleared.` }
  }

  public removeQueuedAction(catId: string, actionId: string): QueueResult {
    const cat = this.getCat(catId)
    if (!cat) {
      return { ok: false, message: 'That cat is no longer in view.' }
    }

    const nextQueue = cat.queue.filter((action) => action.id !== actionId)
    if (nextQueue.length === cat.queue.length) {
      return { ok: false, message: 'That queued action has already finished.' }
    }
    cat.queue = nextQueue
    return { ok: true, message: 'Queued action removed.' }
  }

  private isPlayerDirected(cat: CatState): boolean {
    return Boolean(cat.currentAction?.source === 'player' || cat.queue.some((action) => action.source === 'player') || !this.canResumeAutonomy(cat))
  }

  private isProtectedCriticalNeedAction(cat: CatState, action: ActionInstance | null | undefined): boolean {
    if (!action || action.source === 'player') {
      return false
    }

    return AUTONOMOUS_NEED_IDS.some(
      (needId) => cat.needs[needId] >= CRITICAL_AUTONOMOUS_NEED_THRESHOLD && isActionAddressingAutonomousNeed(action.actionId, needId),
    )
  }

  private cancelAutomaticCurrentAction(cat: CatState, snapshot: SimulationSnapshot): boolean {
    if (!this.isAutomaticCurrentAction(cat.currentAction)) {
      return false
    }

    const cancelledAction = cat.currentAction!

    if (cat.currentAction?.targetType === 'prey' && isLandPreyHuntAction(cat.currentAction.actionId)) {
      const prey = snapshot.prey.find((entry) => entry.id === cat.currentAction?.targetId)
      if (prey && prey.reaction.sourceCatId === cat.id) {
        clearPreyReaction(prey)
      }
    }

    this.recordCatDecisionDebug(cat, 'cancelled-action', `${cat.name} drops ${cancelledAction.label} for a higher-priority task.`, {
      actionId: cancelledAction.actionId,
      phase: cancelledAction.phase,
      source: cancelledAction.source,
      targetType: cancelledAction.targetType,
      targetId: cancelledAction.targetId ?? null,
      targetLabel: cancelledAction.targetLabel ?? null,
    })
    cat.currentAction = null
    this.resetCatMovementDebugState(cat.id)
    return true
  }

  private queueAutonomousAction(cat: CatState, action: ActionInstance): 'started' | 'queued' {
    if (!cat.currentAction && cat.queue.length === 0) {
      this.startAction(cat, action)
      return 'started'
    }

    if (cat.queue.length >= MAX_QUEUED_ACTIONS) {
      cat.queue.pop()
    }

    cat.queue.unshift(action)
    cat.autonomyMode = 'autonomous'
    return 'queued'
  }

  private findQueuedNeedActionIndex(cat: CatState, needId: (typeof AUTONOMOUS_NEED_IDS)[number]): number {
    return cat.queue.findIndex((action) => action.source !== 'player' && isActionAddressingAutonomousNeed(action.actionId, needId))
  }

  private applyAutonomousNeedUrgency(cat: CatState, snapshot: SimulationSnapshot): void {
    if (this.isPlayerDirected(cat) || !hasPressingAutonomousNeed(cat)) {
      return
    }

    const urgentNeed = getHighestPriorityAutonomousNeedAction(cat, snapshot)
    if (!urgentNeed || urgentNeed.urgency === 'consider') {
      return
    }

    if (cat.currentAction && isActionAddressingAutonomousNeed(cat.currentAction.actionId, urgentNeed.needId)) {
      return
    }

    // Two critical needs score almost alike; without this guard each cancels the
    // other's errand before it finishes and the cat thrashes between them until it dies.
    if (this.isProtectedCriticalNeedAction(cat, cat.currentAction)) {
      return
    }

    const queuedNeedIndex = this.findQueuedNeedActionIndex(cat, urgentNeed.needId)

    if (urgentNeed.urgency === 'critical') {
      const criticalAction =
        queuedNeedIndex >= 0 ? cat.queue.splice(queuedNeedIndex, 1)[0] : this.createActionInstance(urgentNeed.option, 'ai')

      this.cancelAutomaticCurrentAction(cat, snapshot)

      if (!cat.currentAction) {
        this.startAction(cat, criticalAction)
        cat.autonomyMode = 'autonomous'
      }
      return
    }

    if (queuedNeedIndex >= 0) {
      const [queuedNeedAction] = cat.queue.splice(queuedNeedIndex, 1)
      cat.queue.unshift(queuedNeedAction)
      cat.autonomyMode = 'autonomous'
      return
    }

    this.queueAutonomousAction(cat, this.createActionInstance(urgentNeed.option, 'ai'))
  }

  private createActionInstance(option: ActionOption, source: ActionSource): ActionInstance {
    return {
      id: createId(),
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
    }
  }

  private isAutomaticCurrentAction(action: ActionInstance | null | undefined): boolean {
    return Boolean(action && action.source !== 'player')
  }

  private enqueuePlayerAction(cat: CatState, option: ActionOption): boolean {
    const cancelledAutomaticAction = this.isAutomaticCurrentAction(cat.currentAction)
    if (cancelledAutomaticAction) {
      cat.currentAction = null
    }

    cat.queue.push(this.createActionInstance(option, 'player'))
    cat.autonomyMode = 'guided'
    this.synchronizeSocialTarget(cat, option)
    return cancelledAutomaticAction
  }

  private commitActionOption(cat: CatState, option: ActionOption, source: ActionSource): 'started' | 'queued' {
    const action = this.createActionInstance(option, source)
    const committed = this.placeAction(cat, action, 'back')

    if (source !== 'social-response') {
      this.synchronizeSocialTarget(cat, option)
    }

    return committed
  }

  private placeAction(cat: CatState, action: ActionInstance, position: 'front' | 'back'): 'started' | 'queued' {
    if (
      this.isAutomaticCurrentAction(cat.currentAction) &&
      (action.source === 'player' || !this.isProtectedCriticalNeedAction(cat, cat.currentAction))
    ) {
      this.cancelAutomaticCurrentAction(cat, this.getSnapshot())
    }

    if (!cat.currentAction) {
      this.startAction(cat, action)
      return 'started'
    }

    if (position === 'front') {
      if (cat.queue.length >= MAX_QUEUED_ACTIONS) {
        cat.queue.pop()
      }
      cat.queue.unshift(action)
    } else {
      cat.queue.push(action)
    }

    cat.autonomyMode = 'guided'
    this.recordCatDecisionDebug(cat, 'queued-action', `${action.label} is queued behind ${cat.currentAction.label}.`, {
      actionId: action.actionId,
      phase: action.phase,
      source: action.source,
      targetType: action.targetType,
      targetId: action.targetId ?? null,
      targetLabel: action.targetLabel ?? action.label,
    })
    return 'queued'
  }

  private synchronizeSocialTarget(initiator: CatState, option: ActionOption): void {
    if (option.category !== 'social' || option.targetType !== 'cat' || !option.targetId) {
      return
    }

    const targetCat = this.getCat(option.targetId)
    if (!targetCat || targetCat.id === initiator.id || targetCat.lifeState !== 'living') {
      return
    }

    // A parched, starving or exhausted cat does not stop to return a greeting: letting
    // social responses pre-empt survival errands is how well-loved cats died of thirst.
    if (
      targetCat.needs.thirst >= SOCIAL_RESPONSE_NEED_CUTOFF ||
      targetCat.needs.hunger >= SOCIAL_RESPONSE_NEED_CUTOFF ||
      targetCat.needs.fatigue >= CRITICAL_AUTONOMOUS_NEED_THRESHOLD
    ) {
      return
    }

    const mirroredOption = createMirroredSocialAction(option.actionId, targetCat, initiator, this.getSnapshot())
    if (!mirroredOption) {
      return
    }

    if (this.isMatchingSocialAction(targetCat.currentAction, mirroredOption.actionId, initiator.id)) {
      return
    }

    const queuedIndex = targetCat.queue.findIndex((queuedAction) => this.isMatchingSocialAction(queuedAction, mirroredOption.actionId, initiator.id))
    const queuedResponse = queuedIndex >= 0 ? targetCat.queue.splice(queuedIndex, 1)[0] : this.createActionInstance(mirroredOption, 'social-response')

    if (targetCat.currentAction && targetCat.currentAction.source === 'ai' && !this.isProtectedCriticalNeedAction(targetCat, targetCat.currentAction)) {
      this.cancelAutomaticCurrentAction(targetCat, this.getSnapshot())
      this.startAction(targetCat, queuedResponse)
      return
    }

    if (!targetCat.currentAction) {
      this.startAction(targetCat, queuedResponse)
      return
    }

    this.placeAction(targetCat, queuedResponse, 'front')
    targetCat.recentThought = queuedResponse.reason
  }

  private isMatchingSocialAction(action: ActionInstance | null | undefined, actionId: string, targetId: string): boolean {
    return Boolean(action && action.category === 'social' && action.targetType === 'cat' && action.actionId === actionId && action.targetId === targetId)
  }

  private startAction(cat: CatState, action: ActionInstance): void {
    if (action.targetType === 'prey' && isLandPreyHuntAction(action.actionId)) {
      action.huntState = action.huntState ?? createLandPreyHuntState(action.actionId)
    }

    cat.currentAction = action
    this.resetCatMovementDebugState(cat.id)
    cat.autonomyMode = action.source !== 'ai' || cat.queue.length > 0 ? 'guided' : 'autonomous'
    cat.recentThought = action.reason
    this.recordCatDecisionDebug(cat, 'started-action', `${cat.name} starts ${action.label}. ${action.reason}`, {
      actionId: action.actionId,
      phase: action.phase,
      source: action.source,
      targetType: action.targetType,
      targetId: action.targetId ?? null,
      targetLabel: action.targetLabel ?? action.label,
    })
    this.emitActionSoundCue(cat, action)
  }

  private setLandPreyStage(action: ActionInstance, stage: NonNullable<ActionInstance['huntState']>['stage']): void {
    if (!action.huntState) {
      return
    }

    action.huntState.stage = stage
    action.huntState.stageElapsedMs = 0
    action.elapsedMs = 0
    action.phase = stage === 'coil' || stage === 'pounce' ? 'acting' : 'moving'
  }

  private finishLandPreyHunt(cat: CatState, action: ActionInstance, preyTarget?: PreyState, thought?: string): void {
    if (preyTarget && preyTarget.reaction.sourceCatId === cat.id) {
      clearPreyReaction(preyTarget)
    }

    this.recordCatDecisionDebug(cat, thought ? 'cancelled-action' : 'completed-action', thought ?? `${cat.name} finishes ${action.label}.`, {
      actionId: action.actionId,
      phase: action.phase,
      source: action.source,
      targetType: action.targetType,
      targetId: action.targetId ?? null,
      targetLabel: action.targetLabel ?? action.label,
    })
    cat.lastActionId = action.actionId
    cat.cooldowns[action.actionId] = getActionCooldown(action.actionId)
    cat.currentAction = null
    this.resetCatMovementDebugState(cat.id)
    if (thought) {
      cat.recentThought = thought
    }
    if (cat.queue.length === 0) {
      cat.autonomyMode = 'autonomous'
    }
  }

  private moveCatTowardActionTarget(
    cat: CatState,
    option: ActionOption,
    snapshot: SimulationSnapshot,
    deltaMs: number,
    speedScale: number,
    arrivalDistance: number,
    movingThought: string,
    alignmentAngle = WALK_ALIGNMENT_ANGLE,
  ): boolean {
    const finalTargetPosition = resolveActionDestination(option, cat, snapshot)
    const finalDistance = Math.hypot(finalTargetPosition.x - cat.position.x, finalTargetPosition.z - cat.position.z)
    if (finalDistance < arrivalDistance) {
      this.resetCatMovementDebugState(cat.id)
      return true
    }

    const targetPosition = resolveActionMovementTarget(option, cat, snapshot)
    const dx = targetPosition.x - cat.position.x
    const dz = targetPosition.z - cat.position.z
    const distance = Math.hypot(dx, dz)
    if (distance < 0.0001) {
      if (cat.currentAction) {
        this.trackCatMovementDebug(
          cat,
          cat.currentAction,
          deltaMs,
          finalTargetPosition,
          targetPosition,
          finalDistance,
          distance,
          0,
          `${cat.name} has no usable movement step toward ${option.targetLabel ?? option.label}; the waypoint collapses onto the current position.`,
          `${cat.name} regains a usable movement step toward ${option.targetLabel ?? option.label}.`,
        )
      }
      return false
    }

    const swimming = this.isCatSwimming(cat)
    const baseSpeed = Math.max(1.2, 2.8 - cat.needs.fatigue * 0.015 - cat.condition.injury * 0.01) * getPermanentMobilityScale(cat)
    const speed = (swimming ? Math.max(0.75, baseSpeed * 0.58) : baseSpeed) * speedScale
    const direction = this.computeMovementDirection(cat, option, snapshot, dx / distance, dz / distance)
    const desiredFacing = Math.atan2(direction.x, direction.z)
    const turnDelta = this.turnCatToward(cat, desiredFacing, deltaMs, swimming ? CAT_SWIM_TURN_SPEED : CAT_TURN_SPEED)

    if (Math.abs(turnDelta) > alignmentAngle) {
      cat.recentThought = `${cat.name} lines up on ${option.targetLabel ?? option.label}.`
      if (cat.currentAction) {
        this.trackCatMovementDebug(
          cat,
          cat.currentAction,
          deltaMs,
          finalTargetPosition,
          targetPosition,
          finalDistance,
          distance,
          0,
          `${cat.name} keeps turning toward ${option.targetLabel ?? option.label} without gaining ground.`,
          `${cat.name} resumes forward progress toward ${option.targetLabel ?? option.label}.`,
        )
      }
      return false
    }

    const step = Math.min(distance, (deltaMs / 1000) * speed)
    const forward = getFacingVector(cat.facing)
    cat.position.x += forward.x * step
    cat.position.z += forward.z * step
    this.clampCatToPlayableArea(cat)
    cat.recentThought = movingThought

    const updatedFinalDistance = Math.hypot(finalTargetPosition.x - cat.position.x, finalTargetPosition.z - cat.position.z)
    const updatedMovementDistance = Math.hypot(targetPosition.x - cat.position.x, targetPosition.z - cat.position.z)
    if (cat.currentAction) {
      this.trackCatMovementDebug(
        cat,
        cat.currentAction,
        deltaMs,
        finalTargetPosition,
        targetPosition,
        updatedFinalDistance,
        updatedMovementDistance,
        finalDistance - updatedFinalDistance,
        `${cat.name} stops gaining ground toward ${option.targetLabel ?? option.label}.`,
        `${cat.name} resumes forward progress toward ${option.targetLabel ?? option.label}.`,
      )
    }

    return Math.hypot(finalTargetPosition.x - cat.position.x, finalTargetPosition.z - cat.position.z) < arrivalDistance
  }

  private advanceLandPreyHunt(cat: CatState, action: ActionInstance, option: ActionOption, deltaMs: number, snapshot: SimulationSnapshot): boolean {
    if (action.targetType !== 'prey' || !isLandPreyHuntAction(action.actionId)) {
      return false
    }

    const preyTarget = snapshot.prey.find((prey) => prey.id === action.targetId)
    if (!preyTarget?.available) {
      this.finishLandPreyHunt(cat, action, preyTarget, `${cat.name} loses sight of ${action.targetLabel ?? 'the prey'}.`)
      return true
    }

    const huntState = action.huntState ?? createLandPreyHuntState(action.actionId)
    if (!huntState) {
      return false
    }
    action.huntState = huntState

    const profile = getLandPreyHuntProfile(action.actionId)
    if (!profile) {
      return false
    }

    if (cat.needs.fatigue >= HUNT_CHASE_EXHAUSTION_THRESHOLD) {
      this.finishLandPreyHunt(cat, action, preyTarget, `${cat.name} is too winded to keep after ${preyTarget.label.toLowerCase()}.`)
      return true
    }

    if (huntState.stage === 'chase' && huntState.chaseElapsedMs >= huntState.giveUpAfterMs) {
      this.finishLandPreyHunt(cat, action, preyTarget, `${cat.name} ${profile.giveUpThought}`)
      return true
    }

    const preyLabel = preyTarget.label.toLowerCase()
    switch (huntState.stage) {
      case 'approach': {
        setPreyReaction(preyTarget, 'stalked', cat.id)
        const arrived = this.moveCatTowardActionTarget(
          cat,
          option,
          snapshot,
          deltaMs,
          profile.approachSpeedScale,
          profile.stalkDistance,
          `${cat.name} pads after ${preyLabel}.`,
        )
        huntState.stageElapsedMs += deltaMs
        action.elapsedMs = huntState.stageElapsedMs
        if (arrived) {
          this.setLandPreyStage(action, 'stalk')
          cat.recentThought = `${cat.name} lowers into a stalking crouch.`
        }
        return true
      }
      case 'stalk': {
        setPreyReaction(preyTarget, 'stalked', cat.id)
        const arrived = this.moveCatTowardActionTarget(
          cat,
          option,
          snapshot,
          deltaMs,
          profile.stalkSpeedScale,
          profile.coilDistance,
          this.content.text.landPreyStalkThought(cat.name),
        )
        huntState.stageElapsedMs += deltaMs
        action.elapsedMs = huntState.stageElapsedMs
        if (arrived) {
          this.setLandPreyStage(action, 'coil')
          cat.recentThought = `${cat.name} bunches to spring.`
        }
        return true
      }
      case 'coil': {
        setPreyReaction(preyTarget, 'stalked', cat.id)
        this.faceActionTarget(cat, option, snapshot, deltaMs)
        huntState.stageElapsedMs += deltaMs
        action.elapsedMs = huntState.stageElapsedMs
        if (huntState.stageElapsedMs >= profile.coilDurationMs) {
          this.setLandPreyStage(action, 'pounce')
          cat.recentThought = `${cat.name} launches at ${preyLabel}.`
        }
        return true
      }
      case 'pounce': {
        setPreyReaction(preyTarget, 'stalked', cat.id)
        this.moveCatTowardActionTarget(
          cat,
          option,
          snapshot,
          deltaMs,
          profile.pounceSpeedScale,
          profile.chaseCatchDistance * 0.82,
          `${cat.name} hurls forward in a pounce.`,
          Math.PI / 5,
        )
        huntState.stageElapsedMs += deltaMs
        action.elapsedMs = huntState.stageElapsedMs
        if (huntState.stageElapsedMs < profile.pounceDurationMs) {
          return true
        }

        const result = resolveLandPreyHuntAttempt(cat, preyTarget, action.actionId, snapshot, 'strike')
        if (result.caught) {
          this.finishLandPreyHunt(cat, action, preyTarget)
          return true
        }

        huntState.missOutcome = result.missOutcome
        this.setLandPreyStage(action, 'chase')
        setPreyReaction(preyTarget, 'escaping', cat.id, result.missOutcome)
        cat.recentThought = `${cat.name} tears after ${preyLabel}.`
        return true
      }
      case 'chase': {
        setPreyReaction(preyTarget, 'escaping', cat.id, huntState.missOutcome)
        const closeEnough = this.moveCatTowardActionTarget(
          cat,
          option,
          snapshot,
          deltaMs,
          profile.chaseSpeedScale,
          profile.chaseCatchDistance,
          `${cat.name} tears after ${preyLabel}.`,
          Math.PI / 4,
        )
        huntState.stageElapsedMs += deltaMs
        huntState.chaseElapsedMs += deltaMs
        action.elapsedMs = huntState.stageElapsedMs

        if (huntState.chaseElapsedMs >= huntState.giveUpAfterMs) {
          this.finishLandPreyHunt(cat, action, preyTarget, `${cat.name} ${profile.giveUpThought}`)
          return true
        }

        if (!closeEnough || huntState.stageElapsedMs < profile.chaseCatchIntervalMs) {
          return true
        }

        const result = resolveLandPreyHuntAttempt(cat, preyTarget, action.actionId, snapshot, 'chase')
        if (result.caught) {
          this.finishLandPreyHunt(cat, action, preyTarget)
          return true
        }

        huntState.stageElapsedMs = 0
        action.elapsedMs = 0
        huntState.missOutcome = result.missOutcome
        setPreyReaction(preyTarget, 'escaping', cat.id, result.missOutcome)
        return true
      }
    }
  }

  private advanceAction(cat: CatState, deltaMs: number, snapshot: SimulationSnapshot): void {
    const action = cat.currentAction
    if (!action) {
      return
    }

    const option: ActionOption = {
      actionId: action.actionId,
      label: action.label,
      summary: action.summary,
      category: action.category,
      targetType: action.targetType,
      targetId: action.targetId,
      targetLabel: action.targetLabel,
      targetPosition: action.targetPosition,
      durationMs: action.durationMs,
      score: 0,
      reason: action.reason,
    }

    if (action.phase === 'moving') {
      if (this.advanceLandPreyHunt(cat, action, option, deltaMs, snapshot)) {
        return
      }

      const finalTargetPosition = resolveActionDestination(option, cat, snapshot)
      const finalDistance = Math.hypot(finalTargetPosition.x - cat.position.x, finalTargetPosition.z - cat.position.z)
      if (finalDistance < getArrivalDistance(option)) {
        this.resetCatMovementDebugState(cat.id)
        action.phase = 'acting'
      } else {
        if (this.abandonActionIfTravelStuck(cat, action, deltaMs)) {
          return
        }

        const targetPosition = resolveActionMovementTarget(option, cat, snapshot)
        const destinationLabel = action.targetLabel ?? action.label
        // When the resolved movement target differs from the final destination the
        // cat is being routed around impassable terrain (e.g. out through the camp
        // entrance/tunnel). Surface that in the debug log so a stall reads as an
        // expected detour instead of an unexplained "not gaining ground" entry.
        const waypointOffset = Math.hypot(
          targetPosition.x - finalTargetPosition.x,
          targetPosition.z - finalTargetPosition.z,
        )
        const routingSuffix =
          waypointOffset > getArrivalDistance(option) + 0.5
            ? ` It is routing via an access waypoint about ${waypointOffset.toFixed(1)} from ${destinationLabel} (heading to ${targetPosition.x.toFixed(1)}:${targetPosition.z.toFixed(1)} first), so the straight-line distance holds until it clears the detour.`
            : ''
        const dx = targetPosition.x - cat.position.x
        const dz = targetPosition.z - cat.position.z
        const distance = Math.hypot(dx, dz)
        if (distance < 0.0001) {
          this.trackCatMovementDebug(
            cat,
            action,
            deltaMs,
            finalTargetPosition,
            targetPosition,
            finalDistance,
            distance,
            0,
            `${cat.name} has no usable movement step toward ${destinationLabel}; the waypoint collapses onto the current position.${routingSuffix}`,
            `${cat.name} regains a usable movement step toward ${destinationLabel}.`,
          )
          return
        }

        const swimming = this.isCatSwimming(cat)
        const baseSpeed = Math.max(1.2, 2.8 - cat.needs.fatigue * 0.015 - cat.condition.injury * 0.01) * getPermanentMobilityScale(cat)
        const speed = swimming ? Math.max(0.75, baseSpeed * 0.58) : baseSpeed
        const direction = this.computeMovementDirection(cat, option, snapshot, dx / distance, dz / distance)
        const desiredFacing = Math.atan2(direction.x, direction.z)
        const turnDelta = this.turnCatToward(cat, desiredFacing, deltaMs, swimming ? CAT_SWIM_TURN_SPEED : CAT_TURN_SPEED)

        if (Math.abs(turnDelta) > WALK_ALIGNMENT_ANGLE) {
          cat.recentThought = `${cat.name} turns toward ${action.targetLabel ?? action.label}.`
          this.trackCatMovementDebug(
            cat,
            action,
            deltaMs,
            finalTargetPosition,
            targetPosition,
            finalDistance,
            distance,
            0,
            `${cat.name} keeps turning toward ${destinationLabel} without moving forward.${routingSuffix}`,
            `${cat.name} resumes forward progress toward ${destinationLabel}.`,
          )
          return
        }

        const step = Math.min(distance, (deltaMs / 1000) * speed)
        const forward = getFacingVector(cat.facing)
        cat.position.x += forward.x * step
        cat.position.z += forward.z * step
        this.clampCatToPlayableArea(cat)
        const updatedFinalDistance = Math.hypot(finalTargetPosition.x - cat.position.x, finalTargetPosition.z - cat.position.z)
        const updatedMovementDistance = Math.hypot(targetPosition.x - cat.position.x, targetPosition.z - cat.position.z)
        this.trackCatMovementDebug(
          cat,
          action,
          deltaMs,
          finalTargetPosition,
          targetPosition,
          updatedFinalDistance,
          updatedMovementDistance,
          finalDistance - updatedFinalDistance,
          `${cat.name} stops gaining ground toward ${destinationLabel}.${routingSuffix}`,
          `${cat.name} resumes forward progress toward ${destinationLabel}.`,
        )
        cat.recentThought = swimming
          ? `${cat.name} is swimming toward ${action.targetLabel ?? action.label}.`
          : `${cat.name} is moving to ${action.targetLabel ?? action.label}.`
        return
      }
    }

    if (this.advanceLandPreyHunt(cat, action, option, deltaMs, snapshot)) {
      return
    }

    this.faceActionTarget(cat, option, snapshot, deltaMs)

    if (action.targetType === 'prey' && action.targetId) {
      const preyTarget = snapshot.prey.find((prey) => prey.id === action.targetId)
      if (!preyTarget?.available) {
        this.recordCatDecisionDebug(cat, 'cancelled-action', `${cat.name} loses sight of ${action.targetLabel ?? 'the prey'}.`, {
          actionId: action.actionId,
          phase: action.phase,
          source: action.source,
          targetType: action.targetType,
          targetId: action.targetId ?? null,
          targetLabel: action.targetLabel ?? action.label,
        })
        cat.currentAction = null
        this.resetCatMovementDebugState(cat.id)
        if (cat.queue.length === 0) {
          cat.autonomyMode = 'autonomous'
        }
        cat.recentThought = `${cat.name} loses sight of ${action.targetLabel ?? 'the prey'}.`
        return
      }

      if (CHASING_LAND_PREY_ACTIONS.has(action.actionId)) {
        if (cat.needs.fatigue >= HUNT_CHASE_EXHAUSTION_THRESHOLD) {
          this.recordCatDecisionDebug(cat, 'cancelled-action', `${cat.name} is too exhausted to keep after ${action.targetLabel?.toLowerCase() ?? 'the prey'}.`, {
            actionId: action.actionId,
            phase: action.phase,
            source: action.source,
            targetType: action.targetType,
            targetId: action.targetId ?? null,
            targetLabel: action.targetLabel ?? action.label,
          })
          cat.currentAction = null
          this.resetCatMovementDebugState(cat.id)
          if (cat.queue.length === 0) {
            cat.autonomyMode = 'autonomous'
          }
          cat.recentThought = `${cat.name} is too exhausted to keep after ${action.targetLabel?.toLowerCase() ?? 'the prey'}.`
          return
        }

        const preyDistance = Math.hypot(preyTarget.position.x - cat.position.x, preyTarget.position.z - cat.position.z)
        const reengageDistance = getArrivalDistance(option) + preyTarget.radius + 0.55
        if (action.phase === 'acting' && preyDistance > reengageDistance) {
          action.phase = 'moving'
          action.elapsedMs = 0
          cat.recentThought = `${cat.name} lunges after ${action.targetLabel ?? 'the prey'}.`
          return
        }
      }
    }

    action.elapsedMs += deltaMs
    if (action.elapsedMs < action.durationMs) {
      return
    }

    const followUp = action.source === 'social-response' && action.category === 'social' ? null : completeAction(option, cat, snapshot)
    this.recordApprenticeProgress(cat, action.actionId)
    cat.lastActionId = action.actionId
    cat.cooldowns[action.actionId] = getActionCooldown(action.actionId)
    this.recordCatDecisionDebug(
      cat,
      'completed-action',
      followUp ? `${cat.name} finishes ${action.label} and immediately rolls into ${followUp.label}.` : `${cat.name} finishes ${action.label}.`,
      {
        actionId: action.actionId,
        phase: action.phase,
        source: action.source,
        targetType: action.targetType,
        targetId: action.targetId ?? null,
        targetLabel: action.targetLabel ?? action.label,
      },
    )
    cat.currentAction = null
    this.resetCatMovementDebugState(cat.id)
    if (followUp) {
      const followUpSource: ActionSource = action.source === 'player' ? 'player' : 'ai'
      this.commitActionOption(cat, followUp, followUpSource)
      return
    }
    if (cat.queue.length === 0) {
      cat.autonomyMode = 'autonomous'
    }
  }

  private tickNeeds(cat: CatState, deltaMs: number): void {
    const scale = deltaMs / 1000
    const currentActionId = cat.currentAction?.actionId
    const acting = currentActionId !== undefined
    const swimming = this.isCatSwimming(cat)
    const chasingLandPrey = currentActionId ? CHASING_LAND_PREY_ACTIONS.has(currentActionId) : false

    if (cat.role === 'kit') {
      cat.needs.hunger = clampMeter(cat.needs.hunger + scale * 0.03)
      cat.needs.thirst = clampMeter(cat.needs.thirst + scale * 0.025)
      cat.needs.dirt = clampMeter(cat.needs.dirt + scale * 0.05)
      cat.needs.fatigue = clampMeter(cat.needs.fatigue + scale * 0.08)
      cat.needs.boredom = clampMeter(cat.needs.boredom + scale * 0.08)
      cat.needs.social = clampMeter(cat.needs.social + scale * 0.04)
      cat.needs.stress = clampMeter(cat.needs.stress + scale * 0.03)
      return
    }

    cat.needs.hunger = clampMeter(cat.needs.hunger + scale * 0.12)
    cat.needs.thirst = clampMeter(cat.needs.thirst + scale * (0.18 + (swimming ? 0.04 : 0)))
    cat.needs.dirt = clampMeter(
      cat.needs.dirt +
        scale *
          (0.12 +
            (currentActionId === 'visit-fresh-kill' ? 0.18 : 0) +
            (currentActionId === 'drink-water' ? 0.08 : 0) +
            (currentActionId === 'make-dirt' ? -1.4 : 0)),
    )
    cat.needs.fatigue = clampMeter(cat.needs.fatigue + scale * (getFatigueGainRate(currentActionId) + getPermanentFatiguePenalty(cat) + (swimming ? 0.34 : 0) + (chasingLandPrey ? 0.92 : 0)))
    cat.needs.boredom = clampMeter(cat.needs.boredom + scale * (acting ? 0.05 : 0.13))
    cat.needs.social = clampMeter(cat.needs.social + scale * 0.09)
    cat.needs.stress = clampMeter(cat.needs.stress + scale * (0.07 + (swimming ? 0.08 : 0) + (chasingLandPrey ? 0.06 : 0)) + (averageTension(cat) * 0.002 * scale))

    if (!acting && cat.needs.fatigue > 88) {
      cat.needs.stress = clampMeter(cat.needs.stress + scale * 0.18)
    }

    if (cat.needs.dirt > 82) {
      cat.needs.stress = clampMeter(cat.needs.stress + scale * 0.16)
    }
  }

  private tickCondition(cat: CatState, deltaMs: number): void {
    const scale = deltaMs / 1000
    const currentActionId = cat.currentAction?.actionId
    const previousIllnessType = cat.condition.illnessType
    const hadWoundFever = isWoundFeverIllnessType(previousIllnessType)
    const isSheltering = currentActionId ? EXPOSURE_RELIEF_ACTIONS.has(currentActionId) : false
    const swimming = this.isCatSwimming(cat)
    const remedyRelief = getRemedyRelief(cat)
    const diagnosisBoost = cat.condition.diagnosed ? 0.04 : 0
    const quarantineRelief = cat.condition.quarantined ? 0.08 : 0

    const exposureGain =
      Math.max(0, cat.needs.fatigue - 58) * 0.018 +
      Math.max(0, cat.needs.thirst - 60) * 0.014 +
      Math.max(0, cat.needs.stress - 55) * 0.01 +
      (currentActionId && AQUATIC_PREY_ACTION_IDS.includes(currentActionId) ? 0.1 : 0) +
      (swimming ? 0.16 : 0)
    const exposureRelief = 0.14 + cat.condition.treatment * 0.004 + (isSheltering ? 0.32 : 0) + remedyRelief * 0.45 + diagnosisBoost + quarantineRelief
    cat.condition.exposure = clampMeter(cat.condition.exposure + scale * (exposureGain - exposureRelief))
    cat.condition.treatment = clampMeter(cat.condition.treatment - scale * 0.28)

    const respiratoryPressure = Math.max(0, cat.condition.exposure - 52) * 0.05 + Math.max(0, cat.needs.stress - 68) * 0.01
    const feverPressure = isWoundFeverIllnessType(cat.condition.illnessType)
      ? Math.max(0, cat.condition.injury - 14) * 0.028 + Math.max(0, cat.needs.dirt - 44) * 0.01 + Math.max(0, cat.needs.stress - 54) * 0.004
      : 0
    const illnessPressure = isWoundFeverIllnessType(cat.condition.illnessType) ? feverPressure : respiratoryPressure
    if (illnessPressure > 0) {
      if (cat.condition.illnessType === null) {
        cat.condition.illnessType = 'whitecough'
      }

      const illnessGrowth = illnessPressure + (cat.condition.diagnosed ? 0 : 0.03)
      const illnessTreatmentRelief = scale * cat.condition.treatment * (0.022 + remedyRelief * 0.12)
      cat.condition.illness = clampMeter(
        cat.condition.illness + scale * illnessGrowth * (isWoundFeverIllnessType(cat.condition.illnessType) ? 0.72 : 1) - illnessTreatmentRelief,
      )
    } else if (cat.condition.illness > 0) {
      const illnessRecovery =
        0.03 +
        cat.condition.treatment * 0.004 +
        (isSheltering ? 0.05 : 0) +
        remedyRelief * 0.35 +
        diagnosisBoost * 0.4 +
        (isWoundFeverIllnessType(cat.condition.illnessType) ? 0.03 : 0)
      cat.condition.illness = clampMeter(cat.condition.illness - scale * illnessRecovery)
    }

    if (cat.condition.illnessType === 'whitecough' && cat.condition.illness > 58 && cat.condition.treatment < 22) {
      cat.condition.illnessType = 'greencough'
    } else if (cat.condition.illnessType === 'greencough' && cat.condition.illness < 34 && cat.condition.treatment > 30) {
      cat.condition.illnessType = 'whitecough'
    } else if (cat.condition.illnessType === 'fever' && cat.condition.illness < 16 && cat.condition.injury < 16 && cat.condition.treatment > 26) {
      cat.condition.illnessType = null
    }

    if (cat.condition.injury > 0) {
      const injuryRecovery = 0.025 + cat.condition.treatment * 0.006 + (isSheltering ? 0.04 : 0) + remedyRelief * 0.55
      cat.condition.injury = clampMeter(cat.condition.injury - scale * injuryRecovery)
      if (cat.condition.injury > 32) {
        cat.condition.injuryType = 'sprain'
      } else if (cat.condition.injury > 10) {
        cat.condition.injuryType = cat.condition.injuryType ?? 'sore-paw'
      } else if (cat.condition.injury > 4 && cat.lastActionId === 'spar') {
        cat.condition.injuryType = cat.condition.injuryType ?? 'claw-nick'
      }
    }

    if (cat.condition.illnessType === 'greencough' || (cat.condition.diagnosed && cat.condition.illness > 52 && !isWoundFeverIllnessType(cat.condition.illnessType))) {
      cat.condition.quarantined = true
    } else if (cat.condition.illness < 10 && cat.condition.exposure < 14 && cat.condition.treatment < 18) {
      cat.condition.quarantined = false
    }

    if (cat.condition.illness < 4) {
      cat.condition.illness = 0
      cat.condition.illnessType = null
    }

    if (cat.condition.injury < 4) {
      cat.condition.injury = 0
      cat.condition.injuryType = null
    }

    if (Math.random() < getIllnessDeathChancePerSecond(cat) * scale) {
      const sickness = cat.condition.illnessType === 'fever' ? 'wound fever' : 'greencough'
      this.markCatAsFallen(cat, 'illness', `${cat.name} was too weak to fight off ${sickness}.`)
      return
    }

    updateInjuryRecords(cat, scale)
    updateCoatCondition(cat, scale, this.currentSeason)

    if (cat.condition.illness === 0 && cat.condition.injury === 0 && cat.condition.exposure < 6 && cat.condition.treatment < 4) {
      cat.condition.diagnosed = false
      cat.condition.quarantined = false
      cat.condition.remedy = null
    }

    if (previousIllnessType === null && cat.condition.illnessType === 'whitecough') {
      this.emitMajorEvent('warning', {
        kind: 'illness',
        title: `${cat.name} has fallen sick`,
        message: `${cat.name} is showing signs of whitecough and needs rest.`,
        catId: cat.id,
      })
    } else if (previousIllnessType !== 'greencough' && cat.condition.illnessType === 'greencough') {
      this.emitMajorEvent('critical', {
        kind: 'illness',
        title: `${cat.name} has greencough`,
        message: `${cat.name}'s sickness has worsened to greencough.`,
        catId: cat.id,
      })
    } else if (!hadWoundFever && cat.condition.illnessType === 'fever') {
      this.emitMajorEvent('warning', {
        kind: 'illness',
        title: `${cat.name}'s wounds are fever-hot`,
        message: `${cat.name}'s injuries are turning feverish and need careful treatment.`,
        catId: cat.id,
      })
    }
  }

  private tickWaterRisk(cat: CatState, deltaMs: number): void {
    if (!this.isCatSwimming(cat)) {
      cat.flags.maxFatigueInWaterMs = 0
      return
    }

    if (cat.needs.fatigue < 100) {
      cat.flags.maxFatigueInWaterMs = 0
      return
    }

    cat.flags.maxFatigueInWaterMs += deltaMs
    if (cat.flags.maxFatigueInWaterMs < DROWNING_FATIGUE_WINDOW_MS) {
      return
    }

    this.markCatAsFallen(cat, 'drowned', this.content.events.drownedDeathThought(cat.name))
    cat.position.y = Math.min(cat.position.y, SHALLOW_WATER_Y - 0.06)
  }

  private tickCooldowns(cat: CatState, deltaMs: number): void {
    for (const [actionId, remaining] of Object.entries(cat.cooldowns)) {
      const next = remaining - deltaMs
      if (next <= 0) {
        delete cat.cooldowns[actionId]
      } else {
        cat.cooldowns[actionId] = next
      }
    }
  }

  private tickContagion(deltaMs: number): void {
    const scale = deltaMs / 1000
    const respiratoryOutbreak = this.activeWorldEvents.find((event): event is ActiveWorldEvent & { kind: RespiratorySicknessEventKind } =>
      isRespiratorySicknessEvent(event.kind),
    )
    const contagionRadius = respiratoryOutbreak ? (respiratoryOutbreak.kind === 'greencough-wave' ? 5.4 : 4.8) : 4.4
    const contagionMultiplier = respiratoryOutbreak
      ? respiratoryOutbreak.kind === 'greencough-wave'
        ? this.currentSeason === 'leafbare'
          ? 1.7
          : 1.5
        : this.currentSeason === 'leafbare'
          ? 1.32
          : 1.2
      : 1
    const closeContactMultiplier = respiratoryOutbreak ? (respiratoryOutbreak.kind === 'greencough-wave' ? 2.75 : 2.35) : 2.1

    for (const source of this.cats) {
      if (!isRespiratoryIllnessType(source.condition.illnessType) || source.condition.illness < 16) {
        continue
      }

      const sourceSheltered = source.condition.quarantined || isIsolationAction(source.currentAction?.actionId)
      const baseRate = (source.condition.illnessType === 'greencough' ? 1.05 : 0.48) * contagionMultiplier

      for (const target of this.cats) {
        if (target.id === source.id) {
          continue
        }

        const dx = source.position.x - target.position.x
        const dz = source.position.z - target.position.z
        const distance = Math.hypot(dx, dz)
        if (distance > contagionRadius) {
          continue
        }

        const proximity = 1 - distance / contagionRadius
        const closeContact = isCloseContactPair(source, target) ? closeContactMultiplier : 1
        const shelterFactor = (sourceSheltered ? 0.7 : 1) * (target.condition.quarantined || isIsolationAction(target.currentAction?.actionId) ? 0.75 : 1)
        const treatmentShield = Math.max(0.35, 1 - target.condition.treatment * 0.008 - getRemedyRelief(target) * 0.25)
        const exposureDelta = scale * baseRate * (0.3 + source.condition.illness * 0.018) * proximity * closeContact * shelterFactor * treatmentShield

        if (exposureDelta <= 0) {
          continue
        }

        target.condition.exposure = clampMeter(target.condition.exposure + exposureDelta)
        if (!target.condition.diagnosed && exposureDelta > 0.06) {
          target.needs.stress = clampMeter(target.needs.stress + exposureDelta * 0.4)
        }
      }
    }
  }

  private computeMovementDirection(
    cat: CatState,
    option: ActionOption,
    snapshot: SimulationSnapshot,
    desiredX: number,
    desiredZ: number,
  ): { x: number; z: number } {
    let steerX = desiredX
    let steerZ = desiredZ

    for (const otherCat of snapshot.cats) {
      if (otherCat.id === cat.id) {
        continue
      }

      if (option.targetType === 'cat' && option.targetId === otherCat.id) {
        continue
      }

      const offsetX = cat.position.x - otherCat.position.x
      const offsetZ = cat.position.z - otherCat.position.z
      const distance = Math.hypot(offsetX, offsetZ)
      if (distance < 0.0001 || distance >= CAT_AVOIDANCE_RADIUS) {
        continue
      }

      const separationX = offsetX / distance
      const separationZ = offsetZ / distance
      const blockerX = -separationX
      const blockerZ = -separationZ
      const proximity = (CAT_AVOIDANCE_RADIUS - distance) / CAT_AVOIDANCE_RADIUS
      const inFront = Math.max(0, desiredX * blockerX + desiredZ * blockerZ)
      const repelWeight = proximity * (0.65 + inFront * 1.35)
      const sidestepSign = cat.id < otherCat.id ? 1 : -1
      const tangentX = -blockerZ * sidestepSign
      const tangentZ = blockerX * sidestepSign
      const tangentWeight = proximity * (0.35 + inFront * 0.9)

      steerX += separationX * repelWeight + tangentX * tangentWeight
      steerZ += separationZ * repelWeight + tangentZ * tangentWeight
    }

    // Cap the combined push from nearby cats below the pull of the destination, so a
    // crowded den mouth can bend a cat's path but never turn it back on itself.
    const avoidX = steerX - desiredX
    const avoidZ = steerZ - desiredZ
    const avoidLength = Math.hypot(avoidX, avoidZ)
    if (avoidLength > MAX_CROWD_AVOIDANCE_WEIGHT) {
      steerX = desiredX + (avoidX / avoidLength) * MAX_CROWD_AVOIDANCE_WEIGHT
      steerZ = desiredZ + (avoidZ / avoidLength) * MAX_CROWD_AVOIDANCE_WEIGHT
    }

    const length = Math.hypot(steerX, steerZ)
    if (length < 0.0001) {
      return { x: desiredX, z: desiredZ }
    }

    return { x: steerX / length, z: steerZ / length }
  }

  private turnCatToward(cat: CatState, desiredFacing: number, deltaMs: number, turnSpeed: number): number {
    cat.facing = stepTowardAngle(cat.facing, desiredFacing, (deltaMs / 1000) * turnSpeed)
    return wrapAngle(desiredFacing - cat.facing)
  }

  private faceActionTarget(cat: CatState, option: ActionOption, snapshot: SimulationSnapshot, deltaMs: number): void {
    if (option.targetType === 'self') {
      return
    }

    const targetPosition = resolveActionDestination(option, cat, snapshot)
    const dx = targetPosition.x - cat.position.x
    const dz = targetPosition.z - cat.position.z
    if (Math.hypot(dx, dz) < 0.05) {
      return
    }

    this.turnCatToward(cat, Math.atan2(dx, dz), deltaMs, CAT_ACTION_TURN_SPEED)
  }

  private resolveCatSpacing(): void {
    for (let leftIndex = 0; leftIndex < this.cats.length; leftIndex += 1) {
      const leftCat = this.cats[leftIndex]
      for (let rightIndex = leftIndex + 1; rightIndex < this.cats.length; rightIndex += 1) {
        const rightCat = this.cats[rightIndex]
        let dx = rightCat.position.x - leftCat.position.x
        let dz = rightCat.position.z - leftCat.position.z
        let distance = Math.hypot(dx, dz)

        if (distance >= CAT_COLLISION_RADIUS) {
          continue
        }

        if (distance < 0.0001) {
          dx = leftCat.id < rightCat.id ? 1 : -1
          dz = 0
          distance = 1
        }

        const overlap = CAT_COLLISION_RADIUS - distance
        const normalX = dx / distance
        const normalZ = dz / distance
        const push = overlap * 0.5

        leftCat.position.x -= normalX * push
        leftCat.position.z -= normalZ * push
        rightCat.position.x += normalX * push
        rightCat.position.z += normalZ * push
      }
    }

    for (const cat of this.cats) {
      this.clampCatToPlayableArea(cat)
    }
  }

  private updateCatSurfaceHeight(cat: CatState, deltaMs: number): void {
    const targetY = getStandableSurfaceHeight(cat.position.x, cat.position.z, this.world.terrain, this.objects)

    const step = (deltaMs / 1000) * SURFACE_TRANSITION_SPEED
    const delta = targetY - cat.position.y
    if (Math.abs(delta) <= step) {
      cat.position.y = targetY
      return
    }

    cat.position.y += Math.sign(delta) * step
  }

  private updatePrey(deltaMs: number): void {
    const t = performance.now() * 0.001
    const scale = deltaMs / 1000
    const waterPools = this.objects.filter((object) => object.kind === 'water')

    for (const prey of this.prey) {
      if (!prey.available) {
        prey.respawnMs -= deltaMs
        if (prey.respawnMs <= 0) {
          prey.available = true
          prey.position = { ...prey.home }
          prey.respawnMs = 0
          clearPreyReaction(prey)
        }
        continue
      }

      if (prey.reaction.state !== 'calm') {
        prey.reaction.elapsedMs += deltaMs
      }

      const behavior = this.getPreyBehavior(prey.kind)
      const hunter = this.getNearestHunter(prey, behavior.alertRadius)
      const hunterAction = hunter?.activelyHunting ? hunter.cat.currentAction : null
      const hunterStage = hunterAction?.huntState?.stage
      const stalkingHunter =
        prey.kind !== 'fish' &&
        Boolean(hunterAction?.targetId === prey.id && hunterStage && ['approach', 'stalk', 'coil'].includes(hunterStage))
      const activeLandHunter =
        prey.kind !== 'fish' &&
        Boolean(hunterAction?.targetId === prey.id && hunterStage && ['pounce', 'chase'].includes(hunterStage))
      let idleTargetX = prey.home.x + Math.sin(t * 0.8 + prey.motionSeed) * behavior.idleRadius
      let idleTargetZ = prey.home.z + Math.cos(t * 0.65 + prey.motionSeed * 0.8) * behavior.idleRadius

      if (prey.kind === 'frog' && waterPools.length > 0) {
        const preferredPool =
          getNearestWaterObject(prey.home.x, prey.home.z, waterPools) ??
          getNearestWaterObject(prey.position.x, prey.position.z, waterPools) ??
          waterPools[0]
        if (preferredPool) {
          const poolOrbitAngle = t * 0.55 + prey.motionSeed * 1.8
          const poolOrbitRadius = Math.max(0.45, preferredPool.radius * FROG_POOL_ORBIT_SCALE)
          const poolTargetX = preferredPool.position.x + Math.sin(poolOrbitAngle) * poolOrbitRadius
          const poolTargetZ = preferredPool.position.z + Math.cos(poolOrbitAngle * 0.86 + prey.motionSeed * 0.3) * poolOrbitRadius
          const roamAngle = t * 0.095 + prey.motionSeed * 0.81
          const roamRadius = this.campRadius * (0.16 + ((Math.sin(t * 0.041 + prey.motionSeed * 0.7) + 1) * 0.5) * 0.74)
          const roamTarget = clampPointToCampRadius(
            Math.cos(roamAngle) * roamRadius + Math.sin(t * 0.03 + prey.motionSeed) * 3.2,
            Math.sin(roamAngle * 1.07 + prey.motionSeed * 0.5) * roamRadius,
            this.frogCampRoamRadius,
          )
          const poolDistance = Math.hypot(prey.position.x - preferredPool.position.x, prey.position.z - preferredPool.position.z)
          const poolReturnBand = Math.max(poolOrbitRadius * 1.15, preferredPool.radius * FROG_POOL_RETURN_BAND_SCALE)
          const returnBias =
            poolDistance > poolReturnBand
              ? Math.min(1, (poolDistance - poolReturnBand) / Math.max(preferredPool.radius * 1.35, 0.0001))
              : 0
          const roamBias =
            (FROG_POOL_WANDER_BIAS_MIN + Math.max(0, Math.sin(t * 0.11 + prey.motionSeed * 0.73)) * FROG_POOL_WANDER_BIAS_SWAY) *
            (1 - returnBias)
          idleTargetX = poolTargetX + (roamTarget.x - poolTargetX) * roamBias
          idleTargetZ = poolTargetZ + (roamTarget.z - poolTargetZ) * roamBias
        }
      }

      let directionX = idleTargetX - prey.position.x
      let directionZ = idleTargetZ - prey.position.z
      let speed = behavior.idleSpeed

      if (prey.reaction.state === 'stalked' && stalkingHunter) {
        speed *= prey.kind === 'frog' ? 0.3 : 0.42
      }

      if (prey.reaction.state === 'startled' && prey.reaction.elapsedMs < 220) {
        directionX = 0
        directionZ = 0
        speed = 0
      } else if (prey.reaction.state === 'startled') {
        prey.reaction.state = 'escaping'
        prey.reaction.elapsedMs = 0
      }

      if (hunter) {
        const alertRadius = getPreyAlertRadius(hunter.cat, behavior.alertRadius)
        if (!hunter.activelyHunting && prey.reaction.state === 'calm' && hunter.distance < alertRadius) {
          setPreyReaction(prey, 'startled', hunter.cat.id)
          directionX = 0
          directionZ = 0
          speed = 0
        }
        if (!stalkingHunter && (hunter.distance < alertRadius || activeLandHunter || prey.reaction.state === 'escaping')) {
          const panic = Math.max(0, (alertRadius - hunter.distance) / alertRadius)
          const awayX = (prey.position.x - hunter.cat.position.x) / Math.max(hunter.distance, 0.0001)
          const awayZ = (prey.position.z - hunter.cat.position.z) / Math.max(hunter.distance, 0.0001)
          const wave = Math.sin(t * (prey.kind === 'fish' ? 4.2 : 6.2) + prey.motionSeed * 1.9)
          const tangentX = -awayZ * wave * behavior.zigZag
          const tangentZ = awayX * wave * behavior.zigZag
          const homeDx = prey.home.x - prey.position.x
          const homeDz = prey.home.z - prey.position.z
          const homeDistance = Math.hypot(homeDx, homeDz)
          const homePull =
            homeDistance > behavior.maxRadius * 0.82
              ? Math.min(1, (homeDistance - behavior.maxRadius * 0.82) / Math.max(behavior.maxRadius * 0.25, 0.0001))
              : 0

          directionX = awayX * (1.25 + panic * 0.9) + tangentX + (homeDistance > 0.0001 ? (homeDx / homeDistance) * homePull * 0.9 : 0)
          directionZ = awayZ * (1.25 + panic * 0.9) + tangentZ + (homeDistance > 0.0001 ? (homeDz / homeDistance) * homePull * 0.9 : 0)
          speed = behavior.idleSpeed + Math.max(panic, prey.reaction.state === 'escaping' ? 0.72 : 0) * (behavior.fleeSpeed - behavior.idleSpeed)
        }
      }

      if (!hunter && prey.reaction.state !== 'calm' && prey.reaction.elapsedMs > 1400) {
        clearPreyReaction(prey)
      }

      const directionLength = Math.hypot(directionX, directionZ)
      if (directionLength > 0.0001) {
        const hopDrive = prey.kind === 'frog' ? getFrogHopDrive(t, prey.motionSeed, Boolean(hunter)) : 1
        const step = Math.min(directionLength, speed * scale * hopDrive)
        prey.position.x += (directionX / directionLength) * step
        prey.position.z += (directionZ / directionLength) * step
      }

      if (prey.kind === 'frog') {
        const clamped = clampPointToCampRadius(prey.position.x, prey.position.z, this.frogCampRoamRadius)
        prey.position.x = clamped.x
        prey.position.z = clamped.z
      } else {
        const homeOffsetX = prey.position.x - prey.home.x
        const homeOffsetZ = prey.position.z - prey.home.z
        const homeOffsetLength = Math.hypot(homeOffsetX, homeOffsetZ)
        if (homeOffsetLength > behavior.maxRadius) {
          prey.position.x = prey.home.x + (homeOffsetX / homeOffsetLength) * behavior.maxRadius
          prey.position.z = prey.home.z + (homeOffsetZ / homeOffsetLength) * behavior.maxRadius
        }
      }

      if (prey.kind === 'fish') {
        const waterPosition = this.projectFishIntoWater(prey.position.x, prey.position.z)
        prey.position.x = waterPosition.x
        prey.position.z = waterPosition.z
        prey.position.y = waterPosition.y
      } else {
        prey.position.y = this.getSurfaceHeight(prey.position.x, prey.position.z)
      }
    }
  }

  private updateHerbPatches(deltaMs: number): void {
    for (const object of this.objects) {
      if (object.kind !== 'herb-patch' || (object.herbRegrowthMs ?? 0) <= 0) {
        continue
      }

      object.herbRegrowthMs = Math.max(0, (object.herbRegrowthMs ?? 0) - deltaMs)
    }
  }

  private projectFishIntoWater(x: number, z: number): { x: number; y: number; z: number } {
    if (this.isPointInFishWater(x, z)) {
      return { x, y: this.projectPointToFishWaterBand(x, z).y, z }
    }

    return this.projectPointToFishWaterBand(x, z)
  }

  private getNearestHunter(prey: PreyState, passiveAlertRadius: number): { cat: CatState; distance: number; activelyHunting: boolean } | null {
    let nearestHunter: { cat: CatState; distance: number; activelyHunting: boolean } | null = null
    let nearestNearbyCat: { cat: CatState; distance: number; activelyHunting: boolean } | null = null

    for (const cat of this.cats) {
      if (cat.lifeState !== 'living') {
        continue
      }

      const distance = Math.hypot(cat.position.x - prey.position.x, cat.position.z - prey.position.z)
      const action = cat.currentAction
      const activelyHunting = Boolean(action && action.targetType === 'prey' && action.targetId === prey.id && HUNTING_PREY_ACTIONS.has(action.actionId))

      if (activelyHunting) {
        if (!nearestHunter || distance < nearestHunter.distance) {
          nearestHunter = { cat, distance, activelyHunting: true }
        }
        continue
      }

      if (distance < passiveAlertRadius && (!nearestNearbyCat || distance < nearestNearbyCat.distance)) {
        nearestNearbyCat = { cat, distance, activelyHunting: false }
      }
    }

    return nearestHunter ?? nearestNearbyCat
  }

  private canResumeAutonomy(cat: CatState): boolean {
    const lastPlayerCommand = this.lastPlayerCommandAt.get(cat.id) ?? -Infinity
    if (performance.now() - lastPlayerCommand < PLAYER_OVERRIDE_COOLDOWN_MS) {
      return false
    }
    return true
  }
}

function averageTension(cat: CatState): number {
  const relationships = cat.relationships
  let sum = 0
  let count = 0
  for (const otherId in relationships) {
    sum += relationships[otherId].tension
    count += 1
  }
  return count === 0 ? 0 : sum / count
}

function updateInjuryRecords(cat: CatState, scale: number): void {
  if (cat.condition.injuryRecords.length === 0) {
    return
  }

  cat.condition.injuryRecords = cat.condition.injuryRecords
    .map((record) => {
      if (record.permanent) {
        return record
      }

      if (cat.condition.injury > 0) {
        return record
      }

      if (record.type === 'claw-nick' && record.visualFeature && record.severity >= 8) {
        return {
          ...record,
          type: 'healed-scar' as const,
          label: record.label.replace('fresh', 'healed'),
          permanent: true,
          healed: true,
          visualFeature: {
            ...record.visualFeature,
            label: record.visualFeature.label.replace('fresh', 'healed'),
            permanent: true,
            healed: true,
            color: 0xd3c4c0,
          },
        }
      }

      return {
        ...record,
        severity: Math.max(0, record.severity - scale * 10),
      }
    })
    .filter((record) => record.permanent || record.severity > 0.5)
}

function updateCoatCondition(cat: CatState, scale: number, season: SeasonName): void {
  const seasonalBias = cat.appearance.moltProfile?.seasonalBias[season] ?? 0
  const targetMolt = clampMeter(seasonalBias * 100 + Math.max(0, cat.needs.dirt - 58) * 0.38 + Math.max(0, cat.condition.exposure - 45) * 0.24)
  const shift = Math.max(-scale * 2.4, Math.min(scale * 2.4, targetMolt - cat.condition.moltIntensity))
  cat.condition.moltIntensity = clampMeter(cat.condition.moltIntensity + shift)

  if (cat.condition.illness > 38 || cat.condition.exposure > 66 || cat.needs.dirt > 88) {
    cat.condition.coatCondition = 'matted'
  } else if (cat.condition.moltIntensity > 54 || cat.needs.dirt > 72) {
    cat.condition.coatCondition = 'patchy'
  } else if (cat.condition.moltIntensity > 24 || cat.needs.dirt > 48) {
    cat.condition.coatCondition = 'loose'
  } else {
    cat.condition.coatCondition = 'sleek'
  }
}

function getPermanentMobilityScale(cat: CatState): number {
  const permanentRecords = cat.condition.injuryRecords.filter((record) => record.permanent)
  if (permanentRecords.length === 0) {
    return 1
  }

  const penalty = permanentRecords.reduce((sum, record) => {
    if (record.type === 'missing-limb') {
      return sum + 0.28
    }
    if (record.type === 'missing-tail') {
      return sum + 0.08
    }
    if (record.type === 'limp') {
      return sum + 0.18
    }
    return sum
  }, 0)

  return Math.max(0.48, 1 - Math.min(0.52, penalty))
}

function getPermanentFatiguePenalty(cat: CatState): number {
  return (1 - getPermanentMobilityScale(cat)) * 0.38
}

function getFatigueGainRate(actionId?: string): number {
  if (!actionId) {
    return 0.11
  }

  if (RESTFUL_ACTIONS.has(actionId)) {
    return 0.03
  }

  if (PHYSICAL_ACTIONS.has(actionId)) {
    return 0.22
  }

  return 0.13
}

function getRemedyRelief(cat: CatState): number {
  switch (cat.condition.remedy) {
    case 'catmint':
      return cat.condition.illnessType === 'greencough' ? 0.18 : 0.04
    case 'coltsfoot':
      return cat.condition.illnessType === 'whitecough' ? 0.14 : 0.04
    case 'tansy':
      return cat.condition.illnessType !== null ? 0.11 : 0.04
    case 'cobweb':
      return cat.condition.injuryType === 'claw-nick' || cat.condition.injury > 18 ? 0.16 : 0.03
    case 'marigold':
      return cat.condition.illnessType === 'fever' ? 0.16 : cat.condition.injury > 0 ? 0.14 : 0.04
    case 'horsetail':
      return cat.condition.injuryType === 'sprain' || cat.condition.injuryType === 'claw-nick' ? 0.13 : 0.04
    case 'dock':
      return cat.condition.injuryType === 'sore-paw' ? 0.12 : 0.03
    case 'burdock-root':
      return cat.condition.illnessType === 'fever' ? 0.17 : cat.condition.injuryType === 'claw-nick' ? 0.11 : 0.03
    case 'nettle':
      return cat.condition.injuryType === 'sprain' ? 0.1 : 0.03
    case 'comfrey':
      return cat.condition.injuryType === 'sprain' ? 0.16 : 0.04
    case 'moss':
      return cat.condition.injury > 0 || cat.condition.exposure > 24 ? 0.1 : 0.04
    case 'rest':
      return cat.condition.illness > 0 || cat.condition.exposure > 18 ? 0.08 : 0.03
    default:
      return 0
  }
}

function isCloseContactPair(left: CatState, right: CatState): boolean {
  const leftAction = left.currentAction
  const rightAction = right.currentAction

  return Boolean(
    (leftAction && leftAction.targetType === 'cat' && leftAction.targetId === right.id && CONTAGIOUS_CONTACT_ACTIONS.has(leftAction.actionId)) ||
      (rightAction && rightAction.targetType === 'cat' && rightAction.targetId === left.id && CONTAGIOUS_CONTACT_ACTIONS.has(rightAction.actionId)),
  )
}

function isIsolationAction(actionId?: string): boolean {
  return Boolean(actionId && EXPOSURE_RELIEF_ACTIONS.has(actionId))
}

function getArrivalDistance(option: ActionOption): number {
  return option.targetType === 'cat' ? CAT_TARGET_ARRIVAL_DISTANCE : DEFAULT_ARRIVAL_DISTANCE
}