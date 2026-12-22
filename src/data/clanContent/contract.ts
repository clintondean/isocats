import type {
  ActiveWorldEvent,
  CanonNote,
  ClanAuthoritySummary,
  ClanConditionSummary,
  CatOrigin,
  CatState,
  FallenMarker,
  HerbInventory,
  MajorEventKind,
  MajorEventTone,
  CoatPattern,
  PreyKind,
  PreyState,
  SeasonalRiskSummary,
  SeasonName,
  TailProfile,
  TraitProfile,
  WorldEventKind,
  WorldEventSeverity,
} from '../../types'
import type { ClanId } from '../clans'

export type GeneratedOrigin = Exclude<CatOrigin, 'canon'>

export interface GeneratedNarrativeData {
  names: readonly string[]
  ageLabels: readonly string[]
  arrivalSummaries: readonly string[]
  backstoryPast: readonly string[]
  backstoryCatalysts: readonly string[]
  backstoryHabits: readonly string[]
  backstoryGoals: readonly string[]
  thoughts: readonly string[]
  tendencies: readonly string[]
}

export interface WarriorNameProfile {
  genericPrefixes: readonly string[]
  genericSuffixes: readonly string[]
  clanReadyKittypetPrefixes: readonly string[]
  furColorPrefixes: {
    gray: readonly string[]
    dark: readonly string[]
    brown: readonly string[]
    white: readonly string[]
    gold: readonly string[]
  }
  patternPrefixes: Record<CoatPattern, readonly string[]>
  eyeColorPrefixes: {
    green: readonly string[]
    blue: readonly string[]
    amber: readonly string[]
  }
  buildPrefixes: Record<CatState['appearance']['build'], readonly string[]>
  tailSuffixes: Record<TailProfile, readonly string[]>
  buildSuffixes: Record<CatState['appearance']['build'], readonly string[]>
  boldSuffixes: readonly string[]
  patientSuffixes: readonly string[]
  playfulSuffixes: readonly string[]
  socialSuffixes: readonly string[]
}

export type PreyActionTraitName = keyof Pick<
  TraitProfile,
  'compassion' | 'boldness' | 'patience' | 'playfulness' | 'ambition' | 'aggression' | 'sociability' | 'dutifulness'
>

export interface PreyBehaviorProfile {
  idleSpeed: number
  fleeSpeed: number
  alertRadius: number
  idleRadius: number
  maxRadius: number
  zigZag: number
}

export interface LandPreyHuntProfile {
  preyKind: PreyKind
  stalkDistance: number
  coilDistance: number
  coilDurationMs: number
  pounceDurationMs: number
  chaseCatchIntervalMs: number
  chaseCatchDistance: number
  approachSpeedScale: number
  stalkSpeedScale: number
  pounceSpeedScale: number
  chaseSpeedScale: number
  startleSpookDistance: number
  missSpookDistance: number
  respawnMs: number
  successHungryDelta: { hunger: number; fatigue: number; boredom: number; stress: number }
  successCarryDelta: { fatigue: number; boredom: number; stress: number }
  successThought: string
  chaseSuccessThought: string
  startledThought: string
  missedThought: string
  giveUpThought: string
  successSkillGain: number
  failureSkillGain: number
}

export interface PreyActionTraitWeight {
  trait: PreyActionTraitName
  weight: number
}

export interface PreyActionSpec {
  id: string
  preyKind: PreyKind
  label: string
  huntType: 'fish' | 'land'
  durationMs: number
  cooldownMs: number
  summary: string
  reason: (cat: CatState) => string
  fatigueLimit: number
  hungerWeight: number
  hunterBiasWeight: number
  scoreBonus: number
  traitWeights?: readonly PreyActionTraitWeight[]
}

export interface ClanActionTextProvider {
  patrolRouteLabels: readonly string[]
  watchCampSummary: string
  paceSummary: string
  selfGroomSummary: string
  drinkWaterSummary: string
  drinkWaterReason: (cat: CatState) => string
  fishFromBankSummary: string
  fishFromBankReason: (cat: CatState) => string
  relaxLabel: string
  relaxSummary: (targetLabel?: string | null) => string
  relaxReason: (cat: CatState) => string
  refreshHomeNestSummary: string
  refreshHomeNestReason: (cat: CatState) => string
  gatherMossSummary: string
  gatherMossReason: (cat: CatState) => string
  gatherHerbReason: (cat: CatState, herbLabel: string | null) => string
  gatheredHerbThought: (cat: CatState, herbLabel: string) => string
  missedHerbGatherThought: (cat: CatState, herbLabel: string) => string
  patchRegrowingThought: (cat: CatState, herbLabel: string) => string
  practicePounceSummary: string
  sunOnStoneSummary: string
  sunOnStoneReason: (cat: CatState) => string
  scentMarkLabel: string
  scentMarkSummary: string
  scentMarkReason: (cat: CatState) => string
}

export interface ClanPreyProvider {
  supportedKinds: readonly PreyKind[]
  describePrey: (prey: PreyState) => string
  behaviorByKind: Partial<Record<PreyKind, PreyBehaviorProfile>>
  actions: readonly PreyActionSpec[]
  landHuntProfiles: Record<string, LandPreyHuntProfile>
}

export interface WorldEventDefinition {
  kind: WorldEventKind
  label: string
  weight: number
  severity: WorldEventSeverity
  durationMs: number
  isAvailableInSeason?: (season: SeasonName) => boolean
}

export interface TestableWorldEventDescriptor {
  kind: WorldEventKind
  label: string
  severity: WorldEventSeverity
}

export interface WorldEventNotification {
  tone: MajorEventTone
  kind: MajorEventKind
  title: string
  message: string
}

export interface NewcomerAdmissionRecord {
  formerName: string
  newName: string
  ceremonyLine: string
}

export interface AdmittedNewcomerText {
  ageLabel: string
  appearanceSummary: string
  story: string
  backstoryAddition: string
  recentThought: string
}

export interface KitLifecycleText {
  story: string
  backstory: string
  ageLabel: string
}

export interface ClanHerbProvider {
  initialStores: HerbInventory
}

export interface ClanEventProvider {
  definitions: readonly WorldEventDefinition[]
  testModeEventDescriptors: readonly TestableWorldEventDescriptor[]
  createJoinDecisionAlert: (kind: 'outsider-visit' | 'kittypet-join', newcomerName?: string) => WorldEventNotification
  createStartAlert: (event: ActiveWorldEvent, visitor?: CatState) => WorldEventNotification
  createResolutionAlert: (event: ActiveWorldEvent, resolvedVisitor?: CatState, admissionRecord?: NewcomerAdmissionRecord) => WorldEventNotification
  createLeaderSuccessionQueuedAlert: (newLeaderName: string, previousLeaderName: string) => WorldEventNotification
  createDeputySuccessionQueuedAlert: (newDeputyName: string, leaderName: string) => WorldEventNotification
  createAuthorityVacancyAlert: (role: 'leader' | 'deputy' | 'medicine-cat') => WorldEventNotification
  createLeaderSuccessionCeremonyAlert: (newLeaderName: string) => WorldEventNotification
  createDeputySuccessionCeremonyAlert: (newDeputyName: string, leaderName: string) => WorldEventNotification
  createHerbLowAlert: (herbCount: number) => WorldEventNotification
  createMossLowAlert: (mossCount: number) => WorldEventNotification
  predatorRaidInjuryThought: (catName: string, eventLabel: string) => string
  predatorRaidDefenseThought: (catName: string, eventLabel: string) => string
  predatorRaidDeathThought: (catName: string, eventLabel: string) => string
  predatorRaidResolutionTitle: (eventLabel: string) => string
  predatorRaidResolutionMessage: (fallenCount: number, injuredCount: number) => string
  starvationDeathThought: (catName: string) => string
  dehydrationDeathThought: (catName: string) => string
  drownedDeathThought: (catName: string) => string
}

export interface ClanNarrativeProvider {
  createNewcomerCeremonyLine: (speaker: CatState | undefined, origin: GeneratedOrigin, newName: string) => string
  formatNewcomerRelationshipWelcome: (speakerLabel: string, formerName: string, newName: string, clanmateName: string) => string
  formatNewcomerRelationshipWitness: (clanmateName: string, formerName: string, newName: string) => string
  describeAdmittedNewcomer: (cat: CatState, oldName: string, newName: string) => AdmittedNewcomerText
  createNewbornAppearanceSummary: (primaryFurColor: string, secondaryMarkings: string) => string
  createNewbornStory: (motherName: string, fatherName?: string) => string
  createNewbornBackstory: (motherName: string, fatherName?: string) => string
  createKitLifecycleText: (kitName: string, relationLine: string, role: CatState['role'], moonAge: number) => KitLifecycleText
  createKitAppearanceSummary: (kitName: string, furColor: string, markings: string) => string
  createKitNamingThought: (kitName: string, source: 'manual' | 'auto') => string
  createWarriorCeremonyThought: (leaderName: string, catName: string) => string
  createWarriorCeremonyMessage: (leaderName: string, catName: string) => string
  createLeaderSuccessionQueuedThought: (catName: string, previousLeaderName: string) => string
  createDeputySuccessionQueuedThought: (catName: string, leaderName: string) => string
  createLeaderSuccessionCeremonyThought: (catName: string) => string
  createDeputySuccessionCeremonyThought: (catName: string, leaderName: string) => string
  createSettledInThought: (catName: string) => string
  createSettledInAlert: (catName: string) => WorldEventNotification
}

export interface ClanTextProvider {
  describeFallenMarker: (marker: FallenMarker) => string
  describePredatorRaid: (event: ActiveWorldEvent) => string
  describeUrgentCareReason: (cat: CatState) => string
  formatCampAuthoritySummary: (summary: ClanAuthoritySummary) => string
  formatCampConditionSummary: (summary: ClanConditionSummary) => string
  formatCampRiskSummary: (risk: SeasonalRiskSummary, condition: ClanConditionSummary) => string
  formatNoUrgentCareMessage: () => string
  thunderstormThought: (catName: string) => string
  landPreyStalkThought: (catName: string) => string
}

export interface ClanNamingProvider {
  generatedNarrativeData: Record<GeneratedOrigin, GeneratedNarrativeData>
  warriorNames: WarriorNameProfile
  /** Book apprentices' warrior names, keyed by their apprentice name. */
  canonWarriorNames?: Readonly<Record<string, string>>
  createGeneratedEventCanonNote: (origin: GeneratedOrigin) => CanonNote
  generatedBirthCanonNote: CanonNote
}

export interface ClanContentProvider {
  clanId: ClanId
  clanName: string
  prey: ClanPreyProvider
  herbs: ClanHerbProvider
  events: ClanEventProvider
  narrative: ClanNarrativeProvider
  actionText: ClanActionTextProvider
  text: ClanTextProvider
  naming: ClanNamingProvider
}