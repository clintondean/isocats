export type CatRole = 'leader' | 'deputy' | 'medicine-cat' | 'warrior' | 'queen' | 'elder' | 'apprentice' | 'kit'

export type ActionCategory = 'self' | 'environment' | 'prey' | 'social'

export type ActionSource = 'ai' | 'player' | 'social-response'

export type SimulationSpeedMultiplier = 1 | 2 | 4

export type TargetType = 'self' | 'object' | 'prey' | 'cat' | 'marker' | 'point'

export type EnvironmentKind =
  | 'tree'
  | 'nest'
  | 'water'
  | 'dirtplace'
  | 'fresh-kill-pile'
  | 'medicine-den'
  | 'log'
  | 'reed-marker'
  | 'lookout-rock'
  | 'moss-pile'
  | 'herb-cache'
  | 'herb-patch'
  | 'training-hollow'
  | 'sunning-stone'
  | 'stepping-stone'

export type PreyKind = 'fish' | 'frog' | 'water-vole' | 'mouse' | 'shrew' | 'squirrel' | 'lizard' | 'rabbit' | 'hare' | 'bird' | 'rat'

export type TreeVariant = 'default' | 'willow' | 'pine' | 'oak-giant' | 'sycamore' | 'gorse-bush' | 'heather-clump'

/**
 * What a den (or medicine den) is built from. Purely visual: the renderer models each one
 * differently. Unset means a bare nest with no shelter.
 */
export type DenStyle =
  | 'bramble-thicket'
  | 'bush-canopy'
  | 'fern-hollow'
  | 'rock-cleft'
  | 'boulder-den'
  | 'root-hollow'
  | 'fallen-tree'
  | 'tree-stump'
  | 'reed-weave'
  | 'gorse-den'
  | 'burrow'
  | 'open-scrape'
  | 'sandstone-cave'

/** How a 'lookout-rock' object is drawn. Unset means a plain boulder. */
export type RockVariant = 'rubbish-heap'

export type MarkerVariant = 'default' | 'bramble-wall' | 'fence-line' | 'twoleg-barn'

export type WorldObjectPhysicalBehavior = 'decoration' | 'blocking' | 'walkable' | 'water'

export interface WorldObjectPhysics {
  behavior?: WorldObjectPhysicalBehavior
  placementYOffset?: number
  visualRadiusScale?: number
  solidRadiusScale?: number
  interactionRadiusScale?: number
  interactionPadding?: number
  walkableSurfaceOffset?: number
  walkableRadiusScale?: number
}

export type LandPreyHuntStage = 'approach' | 'stalk' | 'coil' | 'pounce' | 'chase'

export type LandPreyMissOutcome = 'startled-prey' | 'missed-pounce' | null

export type PreyReactionState = 'calm' | 'stalked' | 'startled' | 'escaping'

export type HerbKind = 'catmint' | 'coltsfoot' | 'cobweb' | 'horsetail' | 'marigold' | 'dock' | 'burdock-root' | 'tansy' | 'nettle' | 'comfrey'

export type CoatPattern = 'solid' | 'spotted-tabby' | 'mottled' | 'smoky'

export type TailProfile = 'sleek' | 'bushy' | 'plumed'

export type FeatureSide = 'left' | 'right' | 'center'

export type CatBodyZone =
  | 'body'
  | 'chest'
  | 'rump'
  | 'head'
  | 'muzzle'
  | 'shoulder'
  | 'flank'
  | 'belly'
  | 'front-left-paw'
  | 'front-right-paw'
  | 'rear-left-paw'
  | 'rear-right-paw'
  | 'tail-base'
  | 'tail-tip'
  | 'ear'
  | 'eye'

export type CoatMarkingShape = 'spot' | 'stripe' | 'patch' | 'mottle' | 'smoke' | 'sock' | 'blaze' | 'tail-tip' | 'molt-tuft'

export type CatAppendage = 'front-left' | 'front-right' | 'rear-left' | 'rear-right' | 'tail' | 'left-ear' | 'right-ear'

export type CoatCondition = 'sleek' | 'loose' | 'matted' | 'patchy'

export type SeasonName = 'newleaf' | 'greenleaf' | 'leaffall' | 'leafbare'

export type DistinctiveFeatureType =
  | 'crooked-jaw'
  | 'scar'
  | 'ear-notch'
  | 'torn-ear'
  | 'damaged-eye'
  | 'missing-limb'
  | 'missing-tail'
  | 'tail-kink'
  | 'limp'

export type CatFeaturePlacement = CatBodyZone | CatAppendage

export type IllnessType = 'whitecough' | 'greencough' | 'fever' | null

export type InjuryType = 'sore-paw' | 'claw-nick' | 'sprain' | null

export type InjuryRecordType = NonNullable<InjuryType> | 'healed-scar' | 'missing-limb' | 'missing-tail' | 'limp'

export type DeathCause = 'drowned' | 'illness' | 'injury' | 'starvation' | 'dehydration' | 'old-age'

export type AfterlifeDestination = 'starclan'

export type MajorEventKind = 'birth' | 'death' | 'illness' | 'survival' | 'weather' | 'predator' | 'visitor' | 'joining' | 'succession'

export type MajorEventTone = 'story' | 'warning' | 'critical'

export type CatOrigin = 'canon' | 'outsider' | 'kittypet'

export type CatSex = 'female' | 'male'

export type CatLifeStage = 'kit' | 'apprentice' | 'adult'

export type ClanMembershipState = 'visitor' | 'settling' | 'full-member' | 'clanborn'

export type CatNameStyle = 'clan' | 'single'

export type CatCeremonyKind = 'apprentice' | 'warrior' | 'leader-succession' | 'deputy-succession'

export type NewcomerEventPhase = 'arrival' | 'join-decision'

export type NewcomerJoinDecision = 'accept' | 'deny'

export type WorldEventKind =
  | 'thunderstorm'
  | 'badger-raid'
  | 'dog-raid'
  | 'fox-raid'
  | 'rat-attack'
  | 'outsider-visit'
  | 'kittypet-join'
  | 'whitecough-outbreak'
  | 'greencough-wave'
  | 'infected-wound-fever'

export type WorldEventSeverity = 'minor' | 'moderate' | 'severe'

export type TreatmentRemedy = HerbKind | 'rest' | 'moss' | null

export type HerbInventory = Record<HerbKind, number>

export type PanelTab =
  | 'identity'
  | 'story'
  | 'personality'
  | 'attributes'
  | 'relationships'
  | 'queue'
  | 'history'

export interface Vector3Like {
  x: number
  y: number
  z: number
}

export interface CoatPalette {
  base: number
  accent: number
  markings?: number
  chest?: number
  muzzle?: number
  paws?: number
  tailTip?: number
  undercoat?: number
  eye?: number
}

export interface CoatMarkingDescriptor {
  label?: string
  zone: CatBodyZone
  shape: CoatMarkingShape
  color?: number
  side?: FeatureSide
  position: Vector3Like
  scale: Vector3Like
  rotation?: Partial<Vector3Like>
  opacity?: number
}

export interface MoltProfile {
  seasonalBias: Partial<Record<SeasonName, number>>
  zones: CatBodyZone[]
  looseFurColor?: number
  maxIntensity: number
}

export interface CanonNote {
  source: string
  confidence: 'textual' | 'official-secondary' | 'inference'
  note: string
}

export interface CanonAudit {
  appearance: CanonNote[]
  behavior: CanonNote[]
  relationships: CanonNote[]
  inferenceWarnings: string[]
}

export interface TraitProfile {
  compassion: number
  boldness: number
  patience: number
  playfulness: number
  ambition: number
  aggression: number
  sociability: number
  dutifulness: number
}

export interface SkillProfile {
  hunting: number
}

export interface NeedState {
  hunger: number
  thirst: number
  dirt: number
  fatigue: number
  boredom: number
  social: number
  stress: number
}

export interface ConditionState {
  illness: number
  injury: number
  illnessType: IllnessType
  injuryType: InjuryType
  injuryRecords: InjuryRecord[]
  treatment: number
  exposure: number
  coatCondition: CoatCondition
  moltIntensity: number
  diagnosed: boolean
  quarantined: boolean
  remedy: TreatmentRemedy
}

export interface RelationshipState {
  affection: number
  trust: number
  respect: number
  tension: number
  tags: string[]
  lastEvent: string
}

export interface CatNameProfile {
  prefix: string
  suffix: string | null
  style: CatNameStyle
}

export interface CatPregnancyState {
  mateId: string
  conceivedMoon: number
  dueMoon: number
  litterSizeHint: number | null
}

export interface CatLifecycleState {
  moonAge: number
  lifeStage: CatLifeStage
  clanMembership: ClanMembershipState
  settlementProgressMoons: number | null
  name: CatNameProfile
  formerNames: string[]
  pregnancy: CatPregnancyState | null
  postpartumUntilMoon: number | null
  mentorId: string | null
  apprenticeReadiness: number
  pendingCeremony: CatCeremonyKind | null
}

export interface CatFamilyState {
  motherId: string | null
  fatherId: string | null
  littermateIds: string[]
  offspringIds: string[]
  mateIds: string[]
}

export interface AppearanceDescriptor {
  summary: string
  furColor: string
  markings: string
  eyeColor: string
  eyeColorHex?: number
  palette?: CoatPalette
  meshColor: number
  accentColor: number
  patternType: CoatPattern
  patternColor?: number
  chestColor?: number
  pawColor?: number
  muzzleColor?: number
  markings3d?: CoatMarkingDescriptor[]
  moltProfile?: MoltProfile
  tailProfile: TailProfile
  distinctiveFeatures: DistinctiveFeature[]
  build: 'light' | 'steady' | 'broad'
}

export interface DistinctiveFeature {
  type: DistinctiveFeatureType
  label: string
  side?: FeatureSide
  placement?: CatFeaturePlacement
  appendage?: CatAppendage
  severity?: number
  length?: number
  color?: number
  rotation?: number
  permanent?: boolean
  healed?: boolean
}

export interface InjuryRecord {
  id: string
  type: InjuryRecordType
  label: string
  location?: CatFeaturePlacement
  side?: FeatureSide
  appendage?: CatAppendage
  severity: number
  permanent: boolean
  healed: boolean
  visualFeature?: DistinctiveFeature
}

export interface CatCanonProfile {
  id: string
  name: string
  role: CatRole
  ageLabel: string
  appearance: AppearanceDescriptor
  story: string
  backstory?: string
  tendencies: string[]
  traits: TraitProfile
  canonNotes: CanonNote[]
  canonAudit: CanonAudit
  origin?: CatOrigin
}

export interface ActionInstance {
  id: string
  actionId: string
  label: string
  summary: string
  category: ActionCategory
  source: ActionSource
  targetType: TargetType
  targetId?: string
  targetLabel?: string
  targetPosition?: Vector3Like
  durationMs: number
  elapsedMs: number
  phase: 'moving' | 'acting'
  huntState?: {
    stage: LandPreyHuntStage
    stageElapsedMs: number
    chaseElapsedMs: number
    giveUpAfterMs: number
    missOutcome: LandPreyMissOutcome
  } | null
  reason: string
}

export interface CatState extends CatCanonProfile {
  sex: CatSex
  family: CatFamilyState
  lifecycle: CatLifecycleState
  position: Vector3Like
  facing: number
  homeObjectId?: string
  queue: ActionInstance[]
  currentAction: ActionInstance | null
  lifeState: 'living' | 'fallen'
  deathCause: DeathCause | null
  afterlife: AfterlifeDestination | null
  autonomyMode: 'autonomous' | 'guided'
  skills: SkillProfile
  needs: NeedState
  condition: ConditionState
  relationships: Record<string, RelationshipState>
  carryingPrey: PreyKind | null
  recentThought: string
  lastActionId?: string
  cooldowns: Record<string, number>
  flags: {
    justSlept: boolean
    maxFatigueInWaterMs: number
    maxHungerMs: number
    maxThirstMs: number
    criticalHungerAlertShown: boolean
    criticalThirstAlertShown: boolean
  }
}

export interface WorldObject {
  id: string
  kind: EnvironmentKind
  label: string
  description: string
  position: Vector3Like
  radius: number
  physics?: WorldObjectPhysics
  treeVariant?: TreeVariant
  markerVariant?: MarkerVariant
  denStyle?: DenStyle
  rockVariant?: RockVariant
  herbType?: HerbKind
  herbRegrowthMs?: number
  nestDegradation?: number
}

export interface PreyState {
  id: string
  kind: PreyKind
  label: string
  position: Vector3Like
  home: Vector3Like
  radius: number
  available: boolean
  respawnMs: number
  motionSeed: number
  reaction: {
    state: PreyReactionState
    elapsedMs: number
    sourceCatId?: string
    missOutcome: LandPreyMissOutcome
  }
}

export interface CampResources {
  freshKill: number
  herbs: number
  moss: number
  herbStores: HerbInventory
}

export interface FallenMarker {
  id: string
  catId: string
  catName: string
  position: Vector3Like
  cause: DeathCause
}

export interface MajorEvent {
  id: string
  kind: MajorEventKind
  tone: MajorEventTone
  title: string
  message: string
  catId?: string
  relatedCatIds?: string[]
}

export type SoundCueKey =
  | 'ambient-river-base'
  | 'ambient-thunderstorm'
  | 'fx-footsteps'
  | 'fx-purr'
  | 'fx-drink'
  | 'fx-eat'
  | 'fx-paw-work'
  | 'fx-splash'
  | 'fx-hiss'

export interface SoundCue {
  id: string
  key: SoundCueKey
  sourceId?: string
  sourcePosition?: Vector3Like
  gain?: number
  cooldownMs?: number
}

export interface BirthNamingPrompt {
  id: string
  motherId: string
  fatherId: string | null
  kitIds: string[]
  elapsedRealMs: number
  durationMs: number
}

export interface NotificationHistoryEntry extends MajorEvent {
  recordedSeason: SeasonName
  recordedTimeOfDay: number
}

export interface ClanAuthoritySummary {
  leaderName: string | null
  deputyName: string | null
  medicineCatNames: string[]
  leaderVacant: boolean
  deputyVacant: boolean
  medicineCatVacant: boolean
  pendingLeaderName: string | null
  pendingDeputyName: string | null
}

export interface ClanConditionSummary {
  totalLiving: number
  sickCount: number
  severelyIllCount: number
  injuredCount: number
  quarantinedCount: number
  untreatedCount: number
  herbLow: boolean
  mossLow: boolean
}

export interface HerbInventorySummaryEntry {
  herb: HerbKind
  label: string
  available: number
  storageLimit: number
  low: boolean
}

export interface SeasonalRiskSummary {
  season: SeasonName
  respiratoryRiskMultiplier: number
  summary: string
}

export type MedicineAuthorityFocus = 'diagnose' | 'treat' | 'stabilize' | 'gather' | 'recover'

export interface MedicineAuthoritySummary {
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
  medicineCatRecoveryPressure: number
  supportGatheringActive: boolean
  recommendedFocus: MedicineAuthorityFocus
}

export interface CareQueueEntrySummary {
  catId: string
  catName: string
  severity: number
  reason: string
  remedy: TreatmentRemedy
}

export type PredatorRaidPhase = 'entering' | 'circling' | 'fighting'

export type PredatorRaidCatPhase = 'closing' | 'circling' | 'pouncing' | 'recovering' | 'caught' | 'thrown'

export type PredatorRaidAttackPhase = 'circling' | 'lunging' | 'shaking' | 'throwing' | 'recovering'

export type PredatorRaidFormation = 'screen' | 'surround' | 'collapse'

export interface PredatorRaidParticipantState {
  catId: string
  slotIndex: number
  orbitAngle: number
  orbitRadius: number
  phase: PredatorRaidCatPhase
  phaseElapsedMs: number
  targetPosition: Vector3Like
}

export interface PredatorRaidState {
  phase: PredatorRaidPhase
  phaseElapsedMs: number
  chosenFormation: PredatorRaidFormation
  formationOverride: PredatorRaidFormation | null
  attackBeatIndex: number
  attackBeatElapsedMs: number
  attackBeatDurationMs: number
  attackBeatCatchesTarget: boolean
  predatorPosition: Vector3Like
  predatorFacing: number
  entryStartPosition: Vector3Like
  ringRadius: number
  participantStates: PredatorRaidParticipantState[]
  pouncingCatIds: string[]
  predatorTargetCatId?: string
  predatorTargetCaught: boolean
  predatorAttackPhase: PredatorRaidAttackPhase
  predatorAttackPhaseElapsedMs: number
  predatorAttackTargetPosition?: Vector3Like
  predatorThrowTargetPosition?: Vector3Like
}

export interface ActiveWorldEvent {
  id: string
  kind: WorldEventKind
  label: string
  severity: WorldEventSeverity
  elapsedMs: number
  durationMs: number
  participantIds: string[]
  affectedCatIds: string[]
  visitorCatId?: string
  targetPosition?: Vector3Like
  predatorRaid?: PredatorRaidState
  newcomerPhase?: NewcomerEventPhase
  joinDecision?: NewcomerJoinDecision | null
  joinDecisionElapsedMs?: number
  joinDecisionDurationMs?: number
  joinDecisionAutoResolved?: boolean
  joinRequestEmitted?: boolean
  resolutionEmitted: boolean
}

export interface SimulationSnapshot {
  clanId: import('./data/clans').ClanId
  cats: CatState[]
  objects: WorldObject[]
  prey: PreyState[]
  resources: CampResources
  fallenMarkers: FallenMarker[]
  birthNamingPrompts: BirthNamingPrompt[]
  currentMoon: number
  timeOfDay: number
  currentSeason: SeasonName
  activeWorldEvents: ActiveWorldEvent[]
  notificationHistory: NotificationHistoryEntry[]
  simulationSpeedMultiplier: SimulationSpeedMultiplier
}

export interface WorldTargetRef {
  type: 'cat' | 'object' | 'prey' | 'marker'
  id: string
}

export interface PredatorInspectionRef {
  type: 'predator'
  id: string
}

export type InspectableTargetRef = WorldTargetRef | PredatorInspectionRef

export interface ActionOption {
  actionId: string
  label: string
  summary: string
  category: ActionCategory
  targetType: TargetType
  targetId?: string
  targetLabel?: string
  targetPosition?: Vector3Like
  durationMs: number
  score: number
  reason: string
}

export interface QueueResult {
  ok: boolean
  message: string
}