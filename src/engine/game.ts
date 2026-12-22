import {
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  GreaterDepth,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  type Material,
  MeshStandardMaterial,
  OrthographicCamera,
  Object3D,
  PCFSoftShadowMap,
  Plane,
  PlaneGeometry,
  Raycaster,
  RingGeometry,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  Texture,
} from 'three'
import type { ClanId } from '../data/clans'
import type { ClanContentProvider } from '../data/clanContent/contract'
import { getClanContentProvider } from '../data/clanContent/registry'
import { HERB_DISPLAY_ORDER, HERB_METADATA } from '../data/herbs'
import { createClanAmbience } from '../render/ambience'
import { ClanAudioManager } from '../render/sound'
import { createAmbientEmitters } from '../render/soundLibrary'
import { getCatStatusIndicators, getHerbPatchGrowthProgress, getNestDegradation, getNestEffectiveness, listTargetInteractionSummaries, previewActionSequence } from '../sim/actions'
import type { CatStatusIndicatorKind, TargetInteractionSummary } from '../sim/actions'
import { describeRelationship, deriveMood, relationshipSortValue } from '../sim/relationships'
import { Simulation } from '../sim/simulation'
import { resolveAlertSting } from '../render/audioMix'
import type {
  ActionInstance,
  ActionOption,
  ActionSource,
  ActiveWorldEvent,
  AppearanceDescriptor,
  CareQueueEntrySummary,
  CatAppendage,
  CatBodyZone,
  CatRole,
  CatState,
  ClanAuthoritySummary,
  ClanConditionSummary,
  CoatMarkingDescriptor,
  DenStyle,
  DistinctiveFeature,
  FallenMarker,
  HerbInventorySummaryEntry,
  HerbKind,
  InspectableTargetRef,
  MajorEvent,
  MajorEventKind,
  MajorEventTone,
  MedicineAuthoritySummary,
  NewcomerJoinDecision,
  NotificationHistoryEntry,
  PanelTab,
  PredatorRaidFormation,
  PreyKind,
  PreyState,
  SeasonalRiskSummary,
  SimulationSnapshot,
  SimulationSpeedMultiplier,
  TreatmentRemedy,
  Vector3Like,
  WorldEventKind,
  WorldObject,
  WorldTargetRef,
} from '../types'
import type {
  ClanWorldProvider,
  ClanWorldTerrainProvider,
  TerrainPoolWaterFeatureDescriptor,
  TerrainStreamWaterFeatureDescriptor,
  TerrainStripLandformDescriptor,
  TerrainWaterFeatureDescriptor,
} from '../world/clanWorld'
import { getClanWorldProvider } from '../world/clanWorldRegistry'
import { LAND_SURFACE_Y, SHALLOW_WATER_Y, WORLD_LAYOUT_SCALE } from '../world/layoutConstants'
import { getObjectPlacementY } from '../world/spatial'
import { CliffWalls } from './cliffs'
import { createDenGeometry, createNestRingGeometry, DenShelter } from './dens'
import { createDerelictBarnGeometry } from './barn'
import { createRubbishHeapGeometry } from './rubbish'
import { bakeStaticGroup, blendColors } from './meshKit'
import { poseRat, RatKit, RatPackVisual, type RatParts } from './rats'

type DragMode = 'rotate' | 'pan' | null
type SimulationSpeedKey = '1' | '2' | '3'
type NotificationHistoryKindFilter = MajorEventKind | 'all'
type NotificationHistoryToneFilter = MajorEventTone | 'all'
type PredatorRaidKind = Extract<WorldEventKind, 'fox-raid' | 'badger-raid' | 'dog-raid' | 'rat-attack'>
type AnimatedCatStatusIndicatorKind = Exclude<CatStatusIndicatorKind, 'illness'>
type TestModeLifecycleAction = 'advance-moon' | 'advance-six-moons' | 'force-birth'
type TestModePreyAction = 'startle-bird' | 'startle-rabbit'
type SurfaceTone = 'accent' | 'warning' | 'critical'
type PauseMenuTab = 'game' | 'settings' | 'dev'
type PauseMenuPrompt = 'return-map' | 'load-save'

export type ClanGameLaunchMode = 'new' | 'continue'

interface IsoCatsGameOptions {
  launchMode?: ClanGameLaunchMode
  launchNotice?: string
  onReturnToWorldMap?: () => void | Promise<void>
  onLoadLatestSave?: () => void | Promise<void>
}

interface OverviewMetric {
  label: string
  value: string
  tone?: SurfaceTone
}

interface OverviewChip {
  label: string
  tone?: SurfaceTone
}

interface InspectionDetailGroup {
  title: string
  rows: Array<[string, string]>
  note?: string
  tone?: SurfaceTone
}

interface InspectionHighlight {
  label: string
  value: string
  tone?: SurfaceTone
}

const isPredatorRaidKind = (kind: WorldEventKind): kind is PredatorRaidKind =>
  kind === 'fox-raid' || kind === 'badger-raid' || kind === 'dog-raid' || kind === 'rat-attack'

/** Clan rank order, used wherever cats are listed. */
const ROLE_RANK: Record<CatRole, number> = {
  leader: 0,
  deputy: 1,
  'medicine-cat': 2,
  warrior: 3,
  queen: 4,
  apprentice: 5,
  kit: 6,
  elder: 7,
}

const sortCatsByRank = (cats: readonly CatState[]): CatState[] => [...cats].sort((left, right) => ROLE_RANK[left.role] - ROLE_RANK[right.role])

const SIMULATION_SPEED_BY_KEY: Record<SimulationSpeedKey, SimulationSpeedMultiplier> = {
  '1': 1,
  '2': 2,
  '3': 4,
}

const SIMULATION_SPEED_LABELS: Record<SimulationSpeedMultiplier, string> = {
  1: '▶',
  2: '▶▶',
  4: '▶▶▶',
}

const PAUSED_SPEED_LABEL = '||'
const COMPASS_CARDINAL_LABELS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const

/**
 * Updates `target`'s children to match `markup` while keeping every node that did not change.
 *
 * Panels are re-rendered from simulation state several times a second. Replacing `innerHTML`
 * each time destroys the button under the cursor (hover flicker, lost focus, clicks that never
 * fire because mousedown and mouseup land on different elements). Morphing in place keeps the
 * same elements alive and only touches the text and attributes that actually differ.
 */
function morphMarkup(target: Element, markup: string): void {
  const template = document.createElement('template')
  template.innerHTML = markup
  morphChildNodes(target, template.content)
}

function morphChildNodes(current: Node, next: Node): void {
  let currentChild = current.firstChild
  let nextChild = next.firstChild

  while (nextChild) {
    const followingNext: ChildNode | null = nextChild.nextSibling

    if (!currentChild) {
      current.appendChild(nextChild)
    } else if (
      currentChild.nodeType === nextChild.nodeType &&
      (currentChild.nodeType !== Node.ELEMENT_NODE || (currentChild as Element).tagName === (nextChild as Element).tagName)
    ) {
      if (currentChild.nodeType === Node.ELEMENT_NODE) {
        const currentElement = currentChild as Element
        const nextElement = nextChild as Element
        for (const attribute of Array.from(currentElement.attributes)) {
          if (!nextElement.hasAttribute(attribute.name)) {
            currentElement.removeAttribute(attribute.name)
          }
        }
        for (const attribute of Array.from(nextElement.attributes)) {
          if (currentElement.getAttribute(attribute.name) !== attribute.value) {
            currentElement.setAttribute(attribute.name, attribute.value)
          }
        }
        morphChildNodes(currentElement, nextElement)
      } else if (currentChild.nodeValue !== nextChild.nodeValue) {
        currentChild.nodeValue = nextChild.nodeValue
      }
      currentChild = currentChild.nextSibling
    } else {
      const followingCurrent: ChildNode | null = currentChild.nextSibling
      current.replaceChild(nextChild, currentChild)
      currentChild = followingCurrent
    }

    nextChild = followingNext
  }

  while (currentChild) {
    const followingCurrent: ChildNode | null = currentChild.nextSibling
    current.removeChild(currentChild)
    currentChild = followingCurrent
  }
}

function isVisibleInScene(object: Object3D): boolean {
  for (let node: Object3D | null = object; node; node = node.parent) {
    if (!node.visible) {
      return false
    }
  }
  return true
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function summarizeForCard(value: string, maxLength = 170): string {
  const collapsed = value.replace(/\s+/g, ' ').trim()
  if (collapsed.length <= maxLength) {
    return collapsed
  }

  return `${collapsed.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`
}

function toneClassSuffix(tone?: SurfaceTone): string {
  return tone ? ` is-${tone}` : ''
}

const TESTABLE_LIFECYCLE_ACTIONS: ReadonlyArray<{
  kind: TestModeLifecycleAction
  label: string
  detail: string
  severity: 'minor' | 'moderate' | 'severe'
}> = [
  { kind: 'advance-moon', label: 'Advance One Moon', detail: 'age, pregnancies, ceremonies', severity: 'minor' },
  { kind: 'advance-six-moons', label: 'Advance Six Moons', detail: 'kit to apprentice fast-forward', severity: 'moderate' },
  { kind: 'force-birth', label: 'Force Selected Birth', detail: 'uses selected cat when possible', severity: 'severe' },
]

const TESTABLE_PREY_ACTIONS: ReadonlyArray<{
  kind: TestModePreyAction
  label: string
  detail: string
  severity: 'minor' | 'moderate' | 'severe'
}> = [
  { kind: 'startle-bird', label: 'Startle Bird', detail: 'teleport a bird into a repeatable takeoff test', severity: 'minor' },
  { kind: 'startle-rabbit', label: 'Startle Rabbit', detail: 'teleport a rabbit into a repeatable scare test', severity: 'minor' },
]

interface CatVisual {
  root: Group
  body: Mesh
  chest: Mesh
  rump: Mesh
  head: Group
  eyes: Mesh[]
  pupils: Mesh[]
  brows: Mesh[]
  earRoots: Group[]
  frontPaws: Group[]
  rearPaws: Group[]
  tailBase: Group
  tailTip: Group
  tailSegments: Mesh[]
  ears: Mesh[]
  moltPatches: Mesh[]
  dynamicFeatureMeshes: Mesh[]
  dynamicFeatureSignature: string
  ring: Mesh
  sicknessCloud: Group
  sicknessCloudPuffs: Mesh[]
  makeDirtDust: Group
  makeDirtDustPuffs: Mesh[]
  statusIndicatorVisuals: Record<AnimatedCatStatusIndicatorKind, StatusIndicatorVisual>
  facing: number
  lastPosition: Vector3
  gaitPhase: number
  /** Eased shift from where the simulation stands a sleeper (beside the nest) to the bedding itself. */
  nestShift: Vector3
}

interface ObjectVisual {
  root: Group
  highlight: Mesh
  herbPatchGrowthGroup?: Group
  nestRing?: Mesh
  nestBed?: Mesh
  nestMossClumps?: Mesh[]
  den?: DenShelter
  /** How far from the nest a cat still counts as being inside the den. */
  denReach?: number
}

interface PreyVisual {
  root: Group
  body: Mesh
  highlight: Mesh
  head: Group | null
  tail: Group | null
  limbRoots: Group[]
  accent: Mesh | null
  splashRings: Mesh[]
  splashSpikes: Mesh[]
  rat: RatParts | null
  facing: number
  lastPosition: Vector3
  gaitPhase: number
}

interface FallenMarkerVisual {
  root: Group
  highlight: Mesh
}

interface PredatorRaidVisual {
  root: Group
  highlight: Mesh
  body: Mesh
  chest: Mesh
  head: Group
  frontPaws: Group[]
  rearPaws: Group[]
  tailBase: Group
  tailTip: Group
  earRoots: Group[]
  eyes: Mesh[]
  facing: number
  lastPosition: Vector3
  gaitPhase: number
}

interface PredatorRaidTacticalOverlayVisual {
  root: Group
  surroundRing: Mesh
  collapseRing: Mesh
  screenArc: Mesh
  defenderMarkers: Mesh[]
  throwMarker: Mesh
  screenArcStart: number
  screenArcLength: number
}

interface PredatorRaidCameraFocusState {
  eventId: string
  expiresAt: number
}

interface ToastState {
  message: string
  expiresAt: number
}

interface EventAlertState extends MajorEvent {
  expiresAt: number
}

interface ThunderstormRainDrop {
  mesh: Mesh<BoxGeometry, MeshStandardMaterial>
  speed: number
  driftX: number
  driftZ: number
  swayPhase: number
}

interface DepthSortable {
  position: { x: number; y: number; z: number }
}

interface TailPose {
  basePitch: number
  baseYaw: number
  tipPitch: number
  tipYaw: number
}

interface FrogHopPose {
  lift: number
  crouch: number
  stretch: number
  pitch: number
  roll: number
}

interface CatFacePose {
  headPitch: number
  headRoll: number
  eyeOpen: number
  browTilt: number
  browLift: number
  earPitch: number
  earSplay: number
}

interface StatusIndicatorVisual {
  group: Group
  meshes: Mesh[]
}

type ResolvedInspectionTarget =
  | {
      type: 'cat'
      target: InspectableTargetRef
      label: string
      description: string
      kindLabel: string
      cat: CatState
    }
  | {
      type: 'object'
      target: InspectableTargetRef
      label: string
      description: string
      kindLabel: string
      object: WorldObject
    }
  | {
      type: 'prey'
      target: InspectableTargetRef
      label: string
      description: string
      kindLabel: string
      prey: PreyState
    }
  | {
      type: 'marker'
      target: InspectableTargetRef
      label: string
      description: string
      kindLabel: string
      marker: FallenMarker
    }
  | {
      type: 'predator'
      target: InspectableTargetRef
      label: string
      description: string
      kindLabel: string
      event: ActiveWorldEvent
    }

function formatTargetKindLabel(value: string): string {
  return value
    .split('-')
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(' ')
}

/**
 * What kind of thing an object is, for the player. Several landmarks borrow another kind's
 * behaviour (a rubbish heap is a 'lookout-rock', a fence is a 'reed-marker'), so the raw kind
 * would misname them.
 */
function formatObjectKindLabel(object: WorldObject, clanId: ClanId): string {
  if (object.kind === 'lookout-rock') {
    if (object.rockVariant === 'rubbish-heap') {
      return 'Rubbish Heap'
    }
    return object.id.includes('cave') ? 'Cave' : 'Lookout Rock'
  }
  if (object.kind === 'reed-marker') {
    switch (object.markerVariant) {
      case 'twoleg-barn':
        return 'Twoleg Barn'
      case 'fence-line':
        // The same low barrier model also marks a few verges and tunnels.
        return /fence/i.test(object.label) ? 'Fence' : 'Landmark'
      case 'bramble-wall':
        return 'Thorn Barrier'
      default:
        // Only RiverClan's markers are stands of reeds; elsewhere they are scent lines and paths.
        return clanId === 'river' ? 'Reed Marker' : 'Landmark'
    }
  }
  return formatTargetKindLabel(object.kind)
}

function describePrey(prey: PreyState, content: ClanContentProvider): string {
  return content.prey.describePrey(prey)
}

const SICKNESS_CLOUD_MIN_OPACITY = 0.008
const SICKNESS_CLOUD_PUFFS = [
  { x: 0.14, y: 0.42, z: -0.24, scaleX: 0.18, scaleY: 0.13, scaleZ: 0.15, phase: 0.2, opacity: 0.88 },
  { x: 0.22, y: 0.5, z: 0, scaleX: 0.24, scaleY: 0.17, scaleZ: 0.18, phase: 1.6, opacity: 1 },
  { x: 0.12, y: 0.4, z: 0.24, scaleX: 0.18, scaleY: 0.13, scaleZ: 0.15, phase: 3, opacity: 0.86 },
  { x: 0.34, y: 0.28, z: -0.1, scaleX: 0.16, scaleY: 0.12, scaleZ: 0.14, phase: 4.1, opacity: 0.7 },
  { x: 0.34, y: 0.28, z: 0.14, scaleX: 0.15, scaleY: 0.11, scaleZ: 0.13, phase: 5.4, opacity: 0.68 },
]
const MAKE_DIRT_DUST_MIN_OPACITY = 0.008
const MAKE_DIRT_DUST_PUFFS = [
  { x: -0.22, y: 0.03, z: -0.12, scaleX: 0.34, scaleY: 0.12, scaleZ: 0.26, phase: 0.2, opacity: 0.92 },
  { x: -0.08, y: 0.045, z: -0.02, scaleX: 0.44, scaleY: 0.16, scaleZ: 0.36, phase: 1.2, opacity: 1 },
  { x: -0.18, y: 0.04, z: 0.12, scaleX: 0.34, scaleY: 0.12, scaleZ: 0.28, phase: 2.6, opacity: 0.86 },
  { x: -0.3, y: 0.055, z: 0.08, scaleX: 0.26, scaleY: 0.1, scaleZ: 0.22, phase: 4.1, opacity: 0.76 },
  { x: 0.02, y: 0.05, z: 0.18, scaleX: 0.24, scaleY: 0.09, scaleZ: 0.2, phase: 5.2, opacity: 0.7 },
]

const CAT_STATUS_BADGE_LIMIT = 2
const ANIMATED_CAT_STATUS_INDICATOR_KINDS: AnimatedCatStatusIndicatorKind[] = ['injury', 'thirst', 'hunger', 'fatigue']
const CAT_STATUS_BADGE_LABELS: Record<CatStatusIndicatorKind, string> = {
  illness: 'Illness',
  injury: 'Injury',
  thirst: 'Thirst',
  hunger: 'Hunger',
  fatigue: 'Fatigue',
}
const CAT_STATUS_BADGE_ICONS: Record<CatStatusIndicatorKind, string> = {
  illness:
    '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.3 13.4a2.6 2.6 0 0 1-.5-5.2 4.2 4.2 0 0 1 8.1-.6 2.5 2.5 0 1 1 .3 4.9H6.3Z"/><path d="M10 8.2v4"/><path d="M8 10.2h4"/></svg>',
  injury: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.2 6.2 13.8 13.8"/><path d="M13.8 6.2 6.2 13.8"/></svg>',
  thirst: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3.2c2.3 3.1 3.8 5.2 3.8 7a3.8 3.8 0 1 1-7.6 0c0-1.8 1.5-3.9 3.8-7Z"/></svg>',
  hunger:
    '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.6 10c2-2.4 4.1-3.7 6.4-3.7 2.4 0 4.6 1.3 6.8 3.7-2.2 2.4-4.4 3.7-6.8 3.7-2.3 0-4.4-1.3-6.4-3.7Z"/><path d="M9.8 8.1v3.8"/><path d="M15.1 8.4 17 7"/><path d="M15.1 11.6 17 13"/></svg>',
  fatigue:
    '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M11.8 3.1A4.6 4.6 0 1 0 11.7 12a4.4 4.4 0 0 1-2.2.6A4.8 4.8 0 0 1 9.3 3.7c.8 0 1.7-.2 2.5-.6Z"/><path d="M12.6 10.7h3.1l-3.1 3.2h3.1"/><path d="M11.2 13.9h2.4l-2.4 2.5h2.4"/></svg>',
}

function renderCatStatusBadges(cat: CatState): string {
  const indicators = getCatStatusIndicators(cat, CAT_STATUS_BADGE_LIMIT)
  if (indicators.length === 0) {
    return ''
  }

  return `
    <span class="cat-status-badges" aria-hidden="true">
      ${indicators
        .map(
          (indicator) => `
            <span
              class="cat-status-badge cat-status-badge--${indicator.kind} ${indicator.urgency === 'critical' ? 'is-critical' : 'is-warning'}"
              title="${CAT_STATUS_BADGE_LABELS[indicator.kind]}"
            >
              ${CAT_STATUS_BADGE_ICONS[indicator.kind]}
            </span>
          `,
        )
        .join('')}
    </span>
  `
}

function createStatusIndicatorMaterial(color: number, emissive: number): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: 0.22,
    roughness: 0.76,
    metalness: 0.04,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  })
}

function initializeStatusIndicatorMesh(mesh: Mesh, scaleX: number, scaleY: number, scaleZ: number, phase: number): Mesh {
  mesh.scale.set(scaleX, scaleY, scaleZ)
  mesh.userData.baseScaleX = scaleX
  mesh.userData.baseScaleY = scaleY
  mesh.userData.baseScaleZ = scaleZ
  mesh.userData.phase = phase
  mesh.visible = false
  mesh.castShadow = false
  mesh.receiveShadow = false
  mesh.raycast = () => {}
  return mesh
}

function createStatusIndicatorVisual(kind: AnimatedCatStatusIndicatorKind): StatusIndicatorVisual {
  const group = new Group()
  group.visible = false

  if (kind === 'injury') {
    const geometry = new BoxGeometry(1, 1, 1)
    const meshes = Array.from({ length: 3 }, (_, index) =>
      initializeStatusIndicatorMesh(
        new Mesh(geometry, createStatusIndicatorMaterial(0xd86d58, 0x72261c)),
        0.08 + index * 0.01,
        0.28 + index * 0.03,
        0.04 + index * 0.01,
        index * 2.1,
      ),
    )
    for (const mesh of meshes) {
      group.add(mesh)
    }
    return { group, meshes }
  }

  if (kind === 'thirst') {
    const geometry = new SphereGeometry(1, 12, 10)
    const meshes = Array.from({ length: 3 }, (_, index) =>
      initializeStatusIndicatorMesh(
        new Mesh(geometry, createStatusIndicatorMaterial(0x6cb8e8, 0x1f5871)),
        0.09,
        0.13 + index * 0.012,
        0.09,
        index * 2.2,
      ),
    )
    for (const mesh of meshes) {
      group.add(mesh)
    }
    return { group, meshes }
  }

  if (kind === 'hunger') {
    const geometry = new SphereGeometry(1, 12, 10)
    const meshes = Array.from({ length: 3 }, (_, index) =>
      initializeStatusIndicatorMesh(
        new Mesh(geometry, createStatusIndicatorMaterial(0xe4b25f, 0x6c4b1f)),
        0.12 + index * 0.01,
        0.08 + index * 0.006,
        0.16 + index * 0.012,
        index * 2.06,
      ),
    )
    for (const mesh of meshes) {
      group.add(mesh)
    }
    return { group, meshes }
  }

  const geometry = new TorusGeometry(0.16, 0.03, 6, 14)
  const meshes = Array.from({ length: 2 }, (_, index) => {
    const mesh = initializeStatusIndicatorMesh(
      new Mesh(geometry, createStatusIndicatorMaterial(0xd9d4bc, 0x64604f)),
      1,
      1,
      1,
      index * 2.8,
    )
    mesh.rotation.x = Math.PI / 2
    mesh.userData.baseRotationX = Math.PI / 2
    return mesh
  })
  for (const mesh of meshes) {
    group.add(mesh)
  }
  return { group, meshes }
}

function createStatusIndicatorVisuals(): Record<AnimatedCatStatusIndicatorKind, StatusIndicatorVisual> {
  return {
    injury: createStatusIndicatorVisual('injury'),
    thirst: createStatusIndicatorVisual('thirst'),
    hunger: createStatusIndicatorVisual('hunger'),
    fatigue: createStatusIndicatorVisual('fatigue'),
  }
}

const TABS: PanelTab[] = ['identity', 'story', 'personality', 'attributes', 'relationships', 'queue', 'history']
const HISTORY_KIND_FILTERS: Array<{ value: NotificationHistoryKindFilter; label: string }> = [
  { value: 'all', label: 'All kinds' },
  { value: 'weather', label: 'Weather' },
  { value: 'predator', label: 'Predator' },
  { value: 'illness', label: 'Illness' },
  { value: 'survival', label: 'Survival' },
  { value: 'death', label: 'Death' },
  { value: 'birth', label: 'Birth' },
  { value: 'visitor', label: 'Visitor' },
  { value: 'joining', label: 'Joining' },
]
const HISTORY_TONE_FILTERS: Array<{ value: NotificationHistoryToneFilter; label: string }> = [
  { value: 'all', label: 'All severities' },
  { value: 'story', label: 'Story' },
  { value: 'warning', label: 'Warning' },
  { value: 'critical', label: 'Critical' },
]
const IS_TEST_MODE_ENABLED = import.meta.env.DEV
const ISLAND_EDGE_SEGMENTS = 112
const HOURS_PER_DAY = 24
const SUN_ORBIT_RADIUS = 28
const DEFAULT_CAMERA_YAW = Math.PI / 4
const DEFAULT_CAMERA_PITCH = 0.62
const DEFAULT_CAMERA_FOCUS = { x: 0, y: 0.8, z: 0 }
// Opening view: close enough to read individual cats around camp. The per-world minimum zoom
// (whole territory in frame) still wins if a world needs a wider floor.
const DEFAULT_CAMERA_ZOOM = 0.58
const MIN_CAMERA_PITCH = 0.42
const MAX_CAMERA_PITCH = 1.02
const UI_REFRESH_INTERVAL_MS = 160
const BASE_MIN_CAMERA_ZOOM = 0.1
const MAX_CAMERA_ZOOM = 2.4
const ORTHOGRAPHIC_CAMERA_FAR = 140
const ORTHOGRAPHIC_CAMERA_DEPTH_PADDING = 24
const ORTHOGRAPHIC_CAMERA_NEAR = 0.1
const WORLD_BASE_SPAN_MULTIPLIER = 8
const NIGHT_SKY_COLOR = new Color(0x14223a)
const DAWN_SKY_COLOR = new Color(0xf2a06b)
const DAY_SKY_COLOR = new Color(0x9cc8cf)
const DUSK_SKY_COLOR = new Color(0x8d6074)
const THUNDERSTORM_SKY_COLOR = new Color(0x2c4056)
const NIGHT_AMBIENT_COLOR = new Color(0x6c84b8)
const DAY_AMBIENT_COLOR = new Color(0xdce7d9)
const DAWN_LIGHT_COLOR = new Color(0xffc18b)
const DAYLIGHT_COLOR = new Color(0xfff1cd)
const DUSK_LIGHT_COLOR = new Color(0xffa86e)
const MOONLIGHT_COLOR = new Color(0xaec4ff)
const THUNDERSTORM_AMBIENT_COLOR = new Color(0x62748d)
const THUNDERSTORM_SUN_COLOR = new Color(0xc4d2de)
const LIGHTNING_FLASH_COLOR = new Color(0xf4f8ff)
const NIGHT_WATER_COLOR = new Color(0x2b4661)
const DAY_WATER_COLOR = new Color(0x5b92a6)
const TWILIGHT_WATER_COLOR = new Color(0x9d6d60)
const THUNDERSTORM_WATER_COLOR = new Color(0x3c6177)
const SHORELINE_FOAM_COLOR = new Color(0xd8ceb8)
const CAT_MODEL_FACING_OFFSET = -Math.PI / 2
const CONTEXT_MENU_OFFSET = 12
const CONTEXT_MENU_EDGE_PADDING = 12
const CAT_SELECTION_RING_HEIGHT = 0.16
const CAMP_WEAR_SURFACE_LIFT = 0.12
const CAMP_WEAR_CLEAR_MARGIN = 0.9
const SLEEP_ACTIONS = new Set(['sleep-in-nest', 'doze'])
const NEST_FRESH_RING_COLOR = new Color(0xa58258)
const NEST_WORN_RING_COLOR = new Color(0x665445)
const NEST_FRESH_MOSS_COLOR = new Color(0x75855b)
const NEST_WORN_MOSS_COLOR = new Color(0x584f41)
const NEST_FRESH_CLUMP_COLOR = new Color(0x6d7a54)
const NEST_WORN_CLUMP_COLOR = new Color(0x4f483b)
/** Shared drills that look like a hunt. Real hunts are recognised by category: every clan names its own. */
const HUNT_PRACTICE_ACTIONS = new Set(['practice-pounce', 'fish-from-bank'])
const isHuntingAction = (action: ActionInstance | null | undefined): boolean =>
  Boolean(action) && (HUNT_PRACTICE_ACTIONS.has(action!.actionId) || action!.category === 'prey' || Boolean(action!.huntState))

/** How a hunter shapes its spring for each kind of prey: how high it leaps and how low it creeps. */
const HUNT_POSES: Record<PreyKind, { readonly leap: number; readonly crouch: number }> = {
  fish: { leap: 0.8, crouch: 1 },
  frog: { leap: 1.1, crouch: 1 },
  'water-vole': { leap: 1, crouch: 1.05 },
  mouse: { leap: 1.2, crouch: 1.12 },
  shrew: { leap: 1.15, crouch: 1.12 },
  lizard: { leap: 0.9, crouch: 1.08 },
  squirrel: { leap: 1.45, crouch: 1 },
  bird: { leap: 1.7, crouch: 1.08 },
  rabbit: { leap: 1.05, crouch: 0.92 },
  hare: { leap: 1.05, crouch: 0.86 },
  rat: { leap: 1, crouch: 0.9 },
}
const DEFAULT_COIL_DURATION_MS = 420
const DEFAULT_POUNCE_DURATION_MS = 520
const FRIENDLY_TAIL_ACTIONS = new Set(['friendly-groom', 'share-tongues', 'rub-flanks', 'comfort', 'check-on-clanmate'])
const TENSE_TAIL_ACTIONS = new Set(['hiss', 'spar'])
const CARE_TAIL_ACTIONS = new Set(['diagnose-clanmate', 'treat-clanmate', 'inspect-medicine-den'])
const WATCHFUL_TAIL_ACTIONS = new Set(['watch-camp', 'relax-riverside', 'sun-on-stone', 'patrol-together'])
const PLAYFUL_TAIL_ACTIONS = new Set(['play-wrestle'])
const SHORELINE_BANK_INSET = 1.05
const SHORELINE_BANK_OUTSET = 0.16
const SHORELINE_BANK_RADIAL_SEGMENTS = 7
const SHORELINE_BANK_ANGLE_SEGMENTS = 192
const STRIP_SHORELINE_INSET = 4.8
const STRIP_SHORELINE_OUTSET = 0.2
const STRIP_LANDFORM_TARGET_SPACING = 0.35
const SHORELINE_LAP_INNER_BLEND = 0.62
const SHORELINE_LAP_OUTER_BLEND = 0.94
const SHORELINE_LAP_BLEND_SWAY = 0.045
const SHORELINE_LAP_VERTICAL_LIFT = 0.08
const SHORELINE_LAP_SPEED = 0.00022
const SHORELINE_LAP_RADIAL_SEGMENTS = 5
const THUNDERSTORM_RAIN_COLOR = 0xd7e2ec
const THUNDERSTORM_RAIN_DROP_COUNT = 240
// Rain falls only over what the camera can see, so the drops are not spread thin across the whole territory.
const THUNDERSTORM_RAIN_MIN_SPAN = 20
const THUNDERSTORM_RAIN_VIEW_MARGIN = 1.7
const THUNDERSTORM_RAIN_REFERENCE_SPAN = 40
const THUNDERSTORM_RAIN_TOP = LAND_SURFACE_Y + 14
const THUNDERSTORM_RAIN_BOTTOM = SHALLOW_WATER_Y - 0.8
const THUNDERSTORM_RAIN_SWAY_SPEED = 0.0018
const FOX_CAMERA_FOCUS_DURATION_MS = 2600
const FOX_RAID_RENDER_POUNCE_DURATION_MS = 260
const FOX_RAID_RENDER_RECOVER_DURATION_MS = 260
const FOX_RAID_RENDER_FOX_LUNGE_DURATION_MS = 220
const FOX_RAID_RENDER_FOX_RECOVER_DURATION_MS = 220

interface CampWearPatch {
  x: number
  z: number
  radius: number
  scaleX: number
  scaleZ: number
  rotation: number
  color: number
  height: number
}

interface FlatTopRockGeometryOptions {
  topScaleX: number
  topScaleZ: number
  shoulderScaleX: number
  shoulderScaleZ: number
  baseScaleX: number
  baseScaleZ: number
  seedOffset?: number
}

interface FlatTopRockLayer {
  y: number
  scaleX: number
  scaleZ: number
  roughness: number
}

const CAMP_WEAR_PATCHES: CampWearPatch[] = [
  { x: 0.6, z: 0.8, radius: 7.6, scaleX: 1.95, scaleZ: 1.32, rotation: 0.22, color: 0x8b8058, height: 0.045 },
  { x: 1.1, z: 0.3, radius: 5.4, scaleX: 1.6, scaleZ: 1.1, rotation: -0.16, color: 0x776746, height: 0.04 },
  { x: 1.8, z: 0.9, radius: 1.8, scaleX: 1.35, scaleZ: 1.08, rotation: 0.06, color: 0x66563a, height: 0.03 },
  { x: -5.7, z: 4.7, radius: 2.1, scaleX: 1.9, scaleZ: 0.82, rotation: -0.32, color: 0x8e805c, height: 0.032 },
  { x: 6.9, z: 4.9, radius: 2.25, scaleX: 2, scaleZ: 0.84, rotation: 0.3, color: 0x907f59, height: 0.032 },
  { x: 0.3, z: -5.2, radius: 2.8, scaleX: 1.55, scaleZ: 0.9, rotation: 0.1, color: 0x7d6e4c, height: 0.032 },
  { x: 9.2, z: 0.6, radius: 2.15, scaleX: 1.55, scaleZ: 0.86, rotation: 0.18, color: 0x877654, height: 0.032 },
  { x: -9.6, z: -1.7, radius: 1.8, scaleX: 1.35, scaleZ: 0.9, rotation: -0.14, color: 0x836f4c, height: 0.03 },
]

/**
 * Wear patches for the camp being built. RiverClan's are hand-authored; every other camp derives
 * its own from where its nests, fresh-kill pile and meeting rock actually stand.
 */
let activeCampWearPatches: CampWearPatch[] = CAMP_WEAR_PATCHES
let activeCampWearCenter = { x: 0, z: 0 }

function deriveCampWearPatches(objects: readonly WorldObject[]): { patches: CampWearPatch[]; center: { x: number; z: number } } | null {
  const scale = WORLD_LAYOUT_SCALE
  const hubs = objects.filter((object) => object.kind === 'nest' || object.kind === 'fresh-kill-pile' || object.kind === 'lookout-rock' || object.kind === 'medicine-den')
  if (hubs.length === 0) {
    return null
  }

  const center = {
    x: hubs.reduce((sum, object) => sum + object.position.x, 0) / hubs.length,
    z: hubs.reduce((sum, object) => sum + object.position.z, 0) / hubs.length,
  }
  const spread = Math.max(...hubs.map((object) => Math.hypot(object.position.x - center.x, object.position.z - center.z)))
  const clearingRadius = MathUtils.clamp((spread * 0.62) / scale, 3.2, 8)
  const patches: CampWearPatch[] = [
    { x: center.x / scale, z: center.z / scale, radius: clearingRadius, scaleX: 1.18, scaleZ: 1, rotation: 0.22, color: 0x8b8058, height: 0.045 },
    { x: center.x / scale, z: center.z / scale, radius: clearingRadius * 0.62, scaleX: 1.2, scaleZ: 0.92, rotation: -0.16, color: 0x776746, height: 0.04 },
  ]
  for (const [index, object] of hubs.entries()) {
    if (object.kind === 'lookout-rock') {
      continue
    }
    patches.push({
      x: object.position.x / scale,
      z: object.position.z / scale,
      radius: Math.max(1.1, (object.radius * 1.25) / scale),
      scaleX: 1.2,
      scaleZ: 0.95,
      rotation: scatterNoise(index * 3.7 + 0.4) * Math.PI,
      color: index % 2 === 0 ? 0x836f4c : 0x7d6e4c,
      height: 0.03,
    })
  }
  return { patches, center }
}

const SEASON_LABELS: Record<string, string> = { newleaf: 'Newleaf', greenleaf: 'Greenleaf', leaffall: 'Leaf-fall', leafbare: 'Leaf-bare' }

const ALERT_TONE_RANK: Record<MajorEvent['tone'], number> = { story: 0, warning: 1, critical: 2 }

const CAMP_WEAR_SCRAPE_MARKS = [
  { x: -1.2, z: -1.7, width: 0.18, depth: 0.95, rotation: 0.36 },
  { x: 2.4, z: -2.1, width: 0.16, depth: 0.82, rotation: -0.18 },
  { x: 3.8, z: 1.6, width: 0.16, depth: 0.74, rotation: 0.44 },
  { x: -3.7, z: 1.9, width: 0.17, depth: 0.88, rotation: -0.52 },
  { x: 0.4, z: 3.5, width: 0.14, depth: 0.72, rotation: 0.12 },
]

const FLAT_TOP_ROCK_SEGMENTS = 12
const FLAT_TOP_ROCK_OUTLINE_FACTORS = [1.02, 0.91, 1.08, 0.96, 1.13, 0.88, 1.04, 0.94, 1.1, 0.9, 1.06, 0.98]
const WATER_FEATURE_SEGMENT_LENGTH = 1.55 * WORLD_LAYOUT_SCALE
const WATER_FEATURE_POOL_ANGLE_SEGMENTS = 40
const WATER_FEATURE_POOL_RADIAL_SEGMENTS = 8
const WATER_BANK_GROUND_SINK = 2
// The bank mesh cuts corners a little at a stream's bends, so "under the bank" starts this far in.
const WATER_BANK_GROUND_SINK_INSET = 0.15
const WATER_BANK_WATERLINE_GAP = 0.03

function createIslandGeometry(topRadius: number, bottomRadius: number, height: number, terrain: ClanWorldTerrainProvider): CylinderGeometry {
  const geometry = new CylinderGeometry(topRadius, bottomRadius, height, ISLAND_EDGE_SEGMENTS)
  const positions = geometry.attributes.position
  const halfHeight = height * 0.5

  for (let index = 0; index < positions.count; index += 1) {
    const x = positions.getX(index)
    const y = positions.getY(index)
    const z = positions.getZ(index)
    const radial = Math.hypot(x, z)
    if (radial < 0.0001) {
      continue
    }

    const angle = Math.atan2(z, x)
    const topBlend = MathUtils.clamp((y + halfHeight) / Math.max(height, 0.0001), 0, 1)
    const baseRadius = bottomRadius + (topRadius - bottomRadius) * topBlend
    const edgeRadius = terrain.getEdgeRadius(angle, baseRadius)

    positions.setXYZ(index, (x / radial) * edgeRadius, y, (z / radial) * edgeRadius)
  }

  geometry.computeVertexNormals()
  return geometry
}

function createFlatTopRockGeometry(width: number, height: number, depth: number, options: FlatTopRockGeometryOptions): BufferGeometry {
  const geometry = new BufferGeometry()
  const positions: number[] = []
  const indices: number[] = []
  const halfHeight = height * 0.5
  const seedOffset = options.seedOffset ?? 0
  const layers: FlatTopRockLayer[] = [
    { y: halfHeight, scaleX: options.topScaleX, scaleZ: options.topScaleZ, roughness: 0.34 },
    { y: -height * 0.04, scaleX: options.shoulderScaleX, scaleZ: options.shoulderScaleZ, roughness: 1 },
    { y: -halfHeight, scaleX: options.baseScaleX, scaleZ: options.baseScaleZ, roughness: 0.78 },
  ]

  for (const layer of layers) {
    for (let segment = 0; segment < FLAT_TOP_ROCK_SEGMENTS; segment += 1) {
      const angle = (segment / FLAT_TOP_ROCK_SEGMENTS) * Math.PI * 2
      const outlineFactor = FLAT_TOP_ROCK_OUTLINE_FACTORS[(segment + seedOffset) % FLAT_TOP_ROCK_OUTLINE_FACTORS.length]
      const chipFactor = Math.sin((segment + 1 + seedOffset) * 1.97) * 0.035
      const radialFactor = MathUtils.clamp(1 + (outlineFactor - 1) * layer.roughness + chipFactor * layer.roughness, 0.78, 1.18)

      positions.push(
        Math.cos(angle) * width * 0.5 * layer.scaleX * radialFactor,
        layer.y,
        Math.sin(angle) * depth * 0.5 * layer.scaleZ * radialFactor,
      )
    }
  }

  const topCenterIndex = positions.length / 3
  positions.push(0, halfHeight, 0)
  const bottomCenterIndex = positions.length / 3
  positions.push(0, -halfHeight, 0)

  for (let segment = 0; segment < FLAT_TOP_ROCK_SEGMENTS; segment += 1) {
    const current = segment
    const next = (segment + 1) % FLAT_TOP_ROCK_SEGMENTS
    indices.push(topCenterIndex, next, current)
  }

  for (let layerIndex = 0; layerIndex < layers.length - 1; layerIndex += 1) {
    const upperStart = layerIndex * FLAT_TOP_ROCK_SEGMENTS
    const lowerStart = (layerIndex + 1) * FLAT_TOP_ROCK_SEGMENTS

    for (let segment = 0; segment < FLAT_TOP_ROCK_SEGMENTS; segment += 1) {
      const upperCurrent = upperStart + segment
      const upperNext = upperStart + ((segment + 1) % FLAT_TOP_ROCK_SEGMENTS)
      const lowerCurrent = lowerStart + segment
      const lowerNext = lowerStart + ((segment + 1) % FLAT_TOP_ROCK_SEGMENTS)

      indices.push(upperCurrent, upperNext, lowerCurrent)
      indices.push(upperNext, lowerNext, lowerCurrent)
    }
  }

  const bottomStart = (layers.length - 1) * FLAT_TOP_ROCK_SEGMENTS
  for (let segment = 0; segment < FLAT_TOP_ROCK_SEGMENTS; segment += 1) {
    const current = bottomStart + segment
    const next = bottomStart + ((segment + 1) % FLAT_TOP_ROCK_SEGMENTS)
    indices.push(bottomCenterIndex, current, next)
  }

  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function createShorelineBankGeometry(terrain: ClanWorldTerrainProvider): BufferGeometry {
  const geometry = new BufferGeometry()
  const positions: number[] = []
  const indices: number[] = []
  const innerRadius = Math.max(0.4, terrain.topRadius - SHORELINE_BANK_INSET)
  const outerRadius = terrain.bottomRadius - SHORELINE_BANK_OUTSET

  for (let angleIndex = 0; angleIndex <= SHORELINE_BANK_ANGLE_SEGMENTS; angleIndex += 1) {
    const angle = (angleIndex / SHORELINE_BANK_ANGLE_SEGMENTS) * Math.PI * 2

    for (let radialIndex = 0; radialIndex <= SHORELINE_BANK_RADIAL_SEGMENTS; radialIndex += 1) {
      const radialBlend = MathUtils.smoothstep(radialIndex / SHORELINE_BANK_RADIAL_SEGMENTS, 0, 1)
      const baseRadius = MathUtils.lerp(innerRadius, outerRadius, radialBlend)
      const edgeRadius = terrain.getEdgeRadius(angle, baseRadius)
      const x = Math.cos(angle) * edgeRadius
      const z = Math.sin(angle) * edgeRadius
      const y = terrain.getSurfaceHeight(x, z) + MathUtils.lerp(0.05, 0.015, radialBlend)

      positions.push(x, y, z)
    }
  }

  const ringStride = SHORELINE_BANK_RADIAL_SEGMENTS + 1
  for (let angleIndex = 0; angleIndex < SHORELINE_BANK_ANGLE_SEGMENTS; angleIndex += 1) {
    const ringStart = angleIndex * ringStride
    const nextRingStart = (angleIndex + 1) * ringStride

    for (let radialIndex = 0; radialIndex < SHORELINE_BANK_RADIAL_SEGMENTS; radialIndex += 1) {
      const a = ringStart + radialIndex
      const b = nextRingStart + radialIndex
      const c = nextRingStart + radialIndex + 1
      const d = ringStart + radialIndex + 1

      indices.push(a, b, d)
      indices.push(b, c, d)
    }
  }

  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function updateShorelineLapGeometry(geometry: BufferGeometry, timeMs: number, terrain: ClanWorldTerrainProvider): void {
  const time = timeMs * SHORELINE_LAP_SPEED
  const ringStride = SHORELINE_LAP_RADIAL_SEGMENTS + 1
  const vertexCount = (SHORELINE_BANK_ANGLE_SEGMENTS + 1) * ringStride
  let positionAttribute = geometry.getAttribute('position') as Float32BufferAttribute | undefined

  if (!positionAttribute || positionAttribute.count !== vertexCount) {
    positionAttribute = new Float32BufferAttribute(vertexCount * 3, 3)
    geometry.setAttribute('position', positionAttribute)

    const indices: number[] = []
    for (let angleIndex = 0; angleIndex < SHORELINE_BANK_ANGLE_SEGMENTS; angleIndex += 1) {
      const ringStart = angleIndex * ringStride
      const nextRingStart = (angleIndex + 1) * ringStride

      for (let radialIndex = 0; radialIndex < SHORELINE_LAP_RADIAL_SEGMENTS; radialIndex += 1) {
        const a = ringStart + radialIndex
        const b = nextRingStart + radialIndex
        const c = nextRingStart + radialIndex + 1
        const d = ringStart + radialIndex + 1

        indices.push(a, b, d)
        indices.push(b, c, d)
      }
    }

    geometry.setIndex(indices)
  }

  let vertexIndex = 0
  for (let angleIndex = 0; angleIndex <= SHORELINE_BANK_ANGLE_SEGMENTS; angleIndex += 1) {
    const angle = (angleIndex / SHORELINE_BANK_ANGLE_SEGMENTS) * Math.PI * 2
    const angleSway = Math.sin(angle * 2.6 - time * 1.05) * SHORELINE_LAP_BLEND_SWAY
    const crestSway = Math.cos(angle * 5.3 + time * 1.35) * (SHORELINE_LAP_BLEND_SWAY * 0.42)

    for (let radialIndex = 0; radialIndex <= SHORELINE_LAP_RADIAL_SEGMENTS; radialIndex += 1) {
      const radialBlend = MathUtils.smoothstep(radialIndex / SHORELINE_LAP_RADIAL_SEGMENTS, 0, 1)
      const waveBlend = MathUtils.clamp(
        MathUtils.lerp(SHORELINE_LAP_INNER_BLEND, SHORELINE_LAP_OUTER_BLEND, radialBlend) + angleSway + crestSway * (1 - radialBlend),
        0,
        1,
      )
      const baseRadius = MathUtils.lerp(terrain.topRadius, terrain.bottomRadius, waveBlend)
      const edgeRadius = terrain.getEdgeRadius(angle, baseRadius)
      const x = Math.cos(angle) * edgeRadius
      const z = Math.sin(angle) * edgeRadius
      const crest = Math.sin(radialBlend * Math.PI)
      const y = terrain.getSurfaceHeight(x, z) + SHORELINE_LAP_VERTICAL_LIFT + crest * 0.035 + Math.sin(time + angle * 1.8) * 0.012

      positionAttribute.setXYZ(vertexIndex, x, y, z)
      vertexIndex += 1
    }
  }

  positionAttribute.needsUpdate = true
  geometry.computeVertexNormals()
}

function createShorelineLapGeometry(timeMs: number, terrain: ClanWorldTerrainProvider): BufferGeometry {
  const geometry = new BufferGeometry()
  updateShorelineLapGeometry(geometry, timeMs, terrain)
  return geometry
}

function getStripLandformGridSize(landform: TerrainStripLandformDescriptor): { xSegments: number; zSegments: number } {
  const xSpan = Math.max(landform.maxX - landform.minX, 0.0001)
  let maxZSpan = 0.0001
  for (let probeIndex = 0; probeIndex <= 16; probeIndex += 1) {
    const probeX = MathUtils.lerp(landform.minX, landform.maxX, probeIndex / 16)
    maxZSpan = Math.max(maxZSpan, Math.abs(landform.getNorthEdgeZ(probeX) - landform.getSouthEdgeZ(probeX)))
  }
  return {
    xSegments: MathUtils.clamp(Math.ceil(xSpan / STRIP_LANDFORM_TARGET_SPACING), 112, 480),
    zSegments: MathUtils.clamp(Math.ceil(maxZSpan / STRIP_LANDFORM_TARGET_SPACING), 18, 360),
  }
}

/**
 * How far inside a stream or pool bank's footprint a point lies (negative or zero when outside).
 * Ground well inside is hidden by the bank mesh, which lets createStripLandformGeometry sink it.
 */
function getDepthInsideWaterBank(x: number, z: number, features: readonly TerrainWaterFeatureDescriptor[]): number {
  let depthInsideBank = Number.NEGATIVE_INFINITY
  for (const feature of features) {
    if (feature.kind === 'pool') {
      const normalizedDistance = Math.hypot((x - feature.center.x) / feature.bankRadiusX, (z - feature.center.z) / feature.bankRadiusZ)
      depthInsideBank = Math.max(depthInsideBank, (1 - normalizedDistance) * Math.min(feature.bankRadiusX, feature.bankRadiusZ))
      continue
    }

    const lastSegment = feature.points.length - 2
    for (let segment = 0; segment <= lastSegment; segment += 1) {
      const start = feature.points[segment]
      const end = feature.points[segment + 1]
      const segmentX = end.x - start.x
      const segmentZ = end.z - start.z
      const along = ((x - start.x) * segmentX + (z - start.z) * segmentZ) / Math.max(segmentX * segmentX + segmentZ * segmentZ, 0.0001)
      // The bank mesh stops square at the stream's ends, so ground past them is not under it.
      if ((segment === 0 && along < 0) || (segment === lastSegment && along > 1)) {
        continue
      }
      const clampedAlong = MathUtils.clamp(along, 0, 1)
      const distance = Math.hypot(x - (start.x + segmentX * clampedAlong), z - (start.z + segmentZ * clampedAlong))
      depthInsideBank = Math.max(depthInsideBank, feature.bankHalfWidth - distance)
    }
  }

  return depthInsideBank
}

function createStripLandformGeometry(landform: TerrainStripLandformDescriptor, terrain: ClanWorldTerrainProvider): BufferGeometry {
  const geometry = new BufferGeometry()
  const positions: number[] = []
  const indices: number[] = []
  const colors: number[] = []
  const { xSegments, zSegments } = getStripLandformGridSize(landform)

  for (let xIndex = 0; xIndex <= xSegments; xIndex += 1) {
    const xBlend = xIndex / xSegments
    const x = MathUtils.lerp(landform.minX, landform.maxX, xBlend)
    const southEdgeZ = landform.getSouthEdgeZ(x)
    const northEdgeZ = landform.getNorthEdgeZ(x)

    for (let zIndex = 0; zIndex <= zSegments; zIndex += 1) {
      const zBlend = zIndex / zSegments
      const z = MathUtils.lerp(southEdgeZ, northEdgeZ, zBlend)
      const y = terrain.getSurfaceHeight(x, z)
      positions.push(x, y, z)
      // Broad drifts of lush and dry ground, so open country does not read as one flat sheet.
      const drift = Math.sin(x * 0.21 + Math.sin(z * 0.13) * 1.9) * Math.cos(z * 0.17 - Math.sin(x * 0.09) * 1.6)
      const mottle = Math.sin(x * 0.83 + z * 0.37) * Math.sin(z * 0.71 - x * 0.29)
      const shade = 1 + drift * 0.085 + mottle * 0.04
      colors.push(shade * (1 + drift * 0.05), shade, shade * (1 - drift * 0.07))
    }
  }

  const rowStride = zSegments + 1
  for (let xIndex = 0; xIndex < xSegments; xIndex += 1) {
    const rowStart = xIndex * rowStride
    const nextRowStart = (xIndex + 1) * rowStride

    for (let zIndex = 0; zIndex < zSegments; zIndex += 1) {
      const a = rowStart + zIndex
      const b = nextRowStart + zIndex
      const c = nextRowStart + zIndex + 1
      const d = rowStart + zIndex + 1

      indices.push(a, b, d)
      indices.push(b, c, d)
    }
  }

  const positionAttribute = new Float32BufferAttribute(positions, 3)
  geometry.setAttribute('position', positionAttribute)
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  // Light the ground by its real shape, then sink it where a stream or pool bank hides it. The
  // bank covers that ground on its own grid, and no lift or depth offset keeps two grids apart
  // where the ground steps (a water's edge, a ford, a hollow wall), so the hidden ground is moved
  // out of the way instead. A vertex sinks only if all its neighbours are under the bank too, so
  // every triangle that reaches out from under the bank keeps its real shape. Drawing only: cats
  // and objects still stand on the real surface height, which the bank follows.
  geometry.computeVertexNormals()
  const waterFeatures = terrain.waterFeatures ?? []
  if (waterFeatures.length > 0) {
    const underBank = new Uint8Array(positionAttribute.count)
    for (let vertexIndex = 0; vertexIndex < positionAttribute.count; vertexIndex += 1) {
      const depth = getDepthInsideWaterBank(positionAttribute.getX(vertexIndex), positionAttribute.getZ(vertexIndex), waterFeatures)
      underBank[vertexIndex] = depth > WATER_BANK_GROUND_SINK_INSET ? 1 : 0
    }
    for (let xIndex = 1; xIndex < xSegments; xIndex += 1) {
      for (let zIndex = 1; zIndex < zSegments; zIndex += 1) {
        let hidden = true
        for (let xStep = -1; xStep <= 1 && hidden; xStep += 1) {
          for (let zStep = -1; zStep <= 1 && hidden; zStep += 1) {
            hidden = underBank[(xIndex + xStep) * rowStride + zIndex + zStep] === 1
          }
        }
        if (hidden) {
          const vertexIndex = xIndex * rowStride + zIndex
          positionAttribute.setY(vertexIndex, positionAttribute.getY(vertexIndex) - WATER_BANK_GROUND_SINK)
        }
      }
    }
  }
  return geometry
}

function createStripSouthShorelineGeometry(
  landform: TerrainStripLandformDescriptor,
  terrain: ClanWorldTerrainProvider,
): BufferGeometry {
  // The sand lies on the landform's own vertices (same columns, same rows), so the two surfaces are
  // parallel and the ground cannot cut through it where the shore humps up, as at the crossing.
  const geometry = new BufferGeometry()
  const positions: number[] = []
  const indices: number[] = []
  const { xSegments, zSegments } = getStripLandformGridSize(landform)
  let minRowSpacing = Number.POSITIVE_INFINITY
  for (let xIndex = 0; xIndex <= xSegments; xIndex += 1) {
    const x = MathUtils.lerp(landform.minX, landform.maxX, xIndex / xSegments)
    minRowSpacing = Math.min(minRowSpacing, Math.abs(landform.getNorthEdgeZ(x) - landform.getSouthEdgeZ(x)) / zSegments)
  }
  const sandRows = Math.min(zSegments, Math.ceil(STRIP_SHORELINE_INSET / Math.max(minRowSpacing, 0.0001)))
  const liftAt = (depth: number): number =>
    MathUtils.lerp(0.015, 0.08, MathUtils.clamp((depth + STRIP_SHORELINE_OUTSET) / (STRIP_SHORELINE_INSET + STRIP_SHORELINE_OUTSET), 0, 1))

  for (let xIndex = 0; xIndex <= xSegments; xIndex += 1) {
    const x = MathUtils.lerp(landform.minX, landform.maxX, xIndex / xSegments)
    const southEdgeZ = landform.getSouthEdgeZ(x)
    const northEdgeZ = landform.getNorthEdgeZ(x)
    const inward = northEdgeZ < southEdgeZ ? -1 : 1
    const outerZ = southEdgeZ - inward * STRIP_SHORELINE_OUTSET
    positions.push(x, terrain.getSurfaceHeight(x, outerZ) + liftAt(-STRIP_SHORELINE_OUTSET), outerZ)

    let previousZ = southEdgeZ
    let previousY = terrain.getSurfaceHeight(x, southEdgeZ)
    let innerEdge: [number, number, number] | null = null
    for (let rowIndex = 0; rowIndex <= sandRows; rowIndex += 1) {
      const rowZ = MathUtils.lerp(southEdgeZ, northEdgeZ, rowIndex / zSegments)
      const rowY = terrain.getSurfaceHeight(x, rowZ)
      const rowDepth = Math.abs(rowZ - southEdgeZ)
      if (innerEdge) {
        positions.push(...innerEdge)
        continue
      }
      if (rowDepth <= STRIP_SHORELINE_INSET) {
        positions.push(x, rowY + liftAt(rowDepth), rowZ)
        previousZ = rowZ
        previousY = rowY
        continue
      }

      // Past the sand's inner edge: stop on the ground's own slope between its last two rows.
      const previousDepth = Math.abs(previousZ - southEdgeZ)
      const blend = MathUtils.clamp((STRIP_SHORELINE_INSET - previousDepth) / Math.max(rowDepth - previousDepth, 0.0001), 0, 1)
      innerEdge = [x, MathUtils.lerp(previousY, rowY, blend) + liftAt(STRIP_SHORELINE_INSET), MathUtils.lerp(previousZ, rowZ, blend)]
      positions.push(...innerEdge)
    }
  }

  const rowStride = sandRows + 2
  for (let xIndex = 0; xIndex < xSegments; xIndex += 1) {
    const rowStart = xIndex * rowStride
    const nextRowStart = (xIndex + 1) * rowStride

    for (let depthIndex = 0; depthIndex < rowStride - 1; depthIndex += 1) {
      const a = rowStart + depthIndex
      const b = nextRowStart + depthIndex
      const c = nextRowStart + depthIndex + 1
      const d = rowStart + depthIndex + 1

      indices.push(a, b, d)
      indices.push(b, c, d)
    }
  }

  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function sampleWaterFeaturePoints(
  points: ReadonlyArray<Pick<Vector3Like, 'x' | 'z'>>,
  maxSegmentLength: number,
): Array<Pick<Vector3Like, 'x' | 'z'>> {
  if (points.length <= 1) {
    return [...points]
  }

  const sampled: Array<Pick<Vector3Like, 'x' | 'z'>> = [{ x: points[0].x, z: points[0].z }]

  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1]
    const current = points[index]
    const distance = Math.hypot(current.x - previous.x, current.z - previous.z)
    const subdivisions = Math.max(1, Math.ceil(distance / Math.max(maxSegmentLength, 0.0001)))

    for (let step = 1; step <= subdivisions; step += 1) {
      const blend = step / subdivisions
      sampled.push({
        x: MathUtils.lerp(previous.x, current.x, blend),
        z: MathUtils.lerp(previous.z, current.z, blend),
      })
    }
  }

  return sampled
}

function ensureUpwardWinding(geometry: BufferGeometry): BufferGeometry {
  const index = geometry.getIndex()
  const positions = geometry.getAttribute('position')
  if (!index || !positions) {
    return geometry
  }

  let normalYSum = 0
  for (let triangle = 0; triangle < index.count; triangle += 3) {
    const a = index.getX(triangle)
    const b = index.getX(triangle + 1)
    const c = index.getX(triangle + 2)
    const abX = positions.getX(b) - positions.getX(a)
    const abZ = positions.getZ(b) - positions.getZ(a)
    const acX = positions.getX(c) - positions.getX(a)
    const acZ = positions.getZ(c) - positions.getZ(a)
    normalYSum += abZ * acX - abX * acZ
  }

  if (normalYSum < 0) {
    for (let triangle = 0; triangle < index.count; triangle += 3) {
      const b = index.getX(triangle + 1)
      const c = index.getX(triangle + 2)
      index.setX(triangle + 1, c)
      index.setX(triangle + 2, b)
    }
    index.needsUpdate = true
    geometry.computeVertexNormals()
  }

  return geometry
}

function createStreamWaterFeatureGeometry(
  feature: TerrainStreamWaterFeatureDescriptor,
  halfWidth: number,
  resolveY: (x: number, z: number, center: Pick<Vector3Like, 'x' | 'z'>) => number,
  // Banks follow the ground, so they are sampled as finely as it is; flat water needs few vertices.
  followsGround = false,
  // Half-width of the water lying on this bank. The bank gets a line of vertices just either side
  // of that edge, so its rise from the stream bed starts at the waterline, not somewhere under the water.
  waterEdgeHalfWidth?: number,
): BufferGeometry {
  const geometry = new BufferGeometry()
  const positions: number[] = []
  const indices: number[] = []
  const sampledPoints = sampleWaterFeaturePoints(
    feature.points,
    followsGround ? STRIP_LANDFORM_TARGET_SPACING : Math.max(WATER_FEATURE_SEGMENT_LENGTH, halfWidth * 0.72),
  )
  const evenWidthSegments = MathUtils.clamp(Math.ceil((halfWidth * 2) / STRIP_LANDFORM_TARGET_SPACING), 2, followsGround ? 64 : 16)
  const widthBlends = Array.from({ length: evenWidthSegments + 1 }, (_, widthIndex) => (widthIndex / evenWidthSegments) * 2 - 1)
  if (waterEdgeHalfWidth !== undefined && waterEdgeHalfWidth + WATER_BANK_WATERLINE_GAP < halfWidth) {
    for (const edge of [waterEdgeHalfWidth - WATER_BANK_WATERLINE_GAP, waterEdgeHalfWidth + WATER_BANK_WATERLINE_GAP]) {
      widthBlends.push(-edge / halfWidth, edge / halfWidth)
    }
    widthBlends.sort((left, right) => left - right)
  }
  const widthSegments = widthBlends.length - 1

  for (let index = 0; index < sampledPoints.length; index += 1) {
    const center = sampledPoints[index]
    const previous = sampledPoints[Math.max(0, index - 1)]
    const next = sampledPoints[Math.min(sampledPoints.length - 1, index + 1)]
    let tangentX = next.x - previous.x
    let tangentZ = next.z - previous.z
    let tangentLength = Math.hypot(tangentX, tangentZ)

    if (tangentLength < 0.0001) {
      tangentX = 1
      tangentZ = 0
      tangentLength = 1
    }

    const normalX = -tangentZ / tangentLength
    const normalZ = tangentX / tangentLength

    for (const widthBlend of widthBlends) {
      const x = center.x + normalX * halfWidth * widthBlend
      const z = center.z + normalZ * halfWidth * widthBlend
      positions.push(x, resolveY(x, z, center), z)
    }
  }

  const rowStride = widthSegments + 1
  for (let index = 0; index < sampledPoints.length - 1; index += 1) {
    const rowStart = index * rowStride
    const nextRowStart = (index + 1) * rowStride

    for (let widthIndex = 0; widthIndex < widthSegments; widthIndex += 1) {
      const a = rowStart + widthIndex
      const b = nextRowStart + widthIndex
      const c = nextRowStart + widthIndex + 1
      const d = rowStart + widthIndex + 1
      indices.push(a, b, d)
      indices.push(b, c, d)
    }
  }

  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return ensureUpwardWinding(geometry)
}

function createPoolWaterFeatureGeometry(
  feature: TerrainPoolWaterFeatureDescriptor,
  radiusX: number,
  radiusZ: number,
  resolveY: (x: number, z: number, center: Pick<Vector3Like, 'x' | 'z'>) => number,
  followsGround = false,
): BufferGeometry {
  const geometry = new BufferGeometry()
  const positions: number[] = []
  const indices: number[] = []
  const maxRadius = Math.max(radiusX, radiusZ)
  const radialSegments = followsGround
    ? MathUtils.clamp(Math.ceil(maxRadius / STRIP_LANDFORM_TARGET_SPACING), WATER_FEATURE_POOL_RADIAL_SEGMENTS, 48)
    : WATER_FEATURE_POOL_RADIAL_SEGMENTS
  const angleSegments = followsGround
    ? MathUtils.clamp(Math.ceil((maxRadius * Math.PI * 2) / STRIP_LANDFORM_TARGET_SPACING), WATER_FEATURE_POOL_ANGLE_SEGMENTS, 192)
    : WATER_FEATURE_POOL_ANGLE_SEGMENTS

  for (let radialIndex = 0; radialIndex <= radialSegments; radialIndex += 1) {
    const radialBlend = radialIndex / radialSegments

    for (let angleIndex = 0; angleIndex <= angleSegments; angleIndex += 1) {
      const angle = (angleIndex / angleSegments) * Math.PI * 2
      const x = feature.center.x + Math.cos(angle) * radiusX * radialBlend
      const z = feature.center.z + Math.sin(angle) * radiusZ * radialBlend
      positions.push(x, resolveY(x, z, feature.center), z)
    }
  }

  const rowStride = angleSegments + 1
  for (let radialIndex = 0; radialIndex < radialSegments; radialIndex += 1) {
    const rowStart = radialIndex * rowStride
    const nextRowStart = (radialIndex + 1) * rowStride

    for (let angleIndex = 0; angleIndex < angleSegments; angleIndex += 1) {
      const a = rowStart + angleIndex
      const b = nextRowStart + angleIndex
      const c = nextRowStart + angleIndex + 1
      const d = rowStart + angleIndex + 1
      indices.push(a, b, d)
      indices.push(b, c, d)
    }
  }

  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return ensureUpwardWinding(geometry)
}

function scatterNoise(seed: number): number {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453123
  return value - Math.floor(value)
}

/** A stable 0..1 value for an id. */
function hashUnit(id: string): number {
  let hash = 2166136261
  for (let index = 0; index < id.length; index += 1) {
    hash = Math.imul(hash ^ id.charCodeAt(index), 16777619)
  }
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507)
  return ((hash ^ (hash >>> 13)) >>> 0) / 4294967296
}

function isInsideCampWear(x: number, z: number, margin = 0): boolean {
  const scale = WORLD_LAYOUT_SCALE

  for (const patch of activeCampWearPatches) {
    const dx = x - patch.x * scale
    const dz = z - patch.z * scale
    const rotationCos = Math.cos(-patch.rotation)
    const rotationSin = Math.sin(-patch.rotation)
    const localX = dx * rotationCos - dz * rotationSin
    const localZ = dx * rotationSin + dz * rotationCos
    const radiusX = patch.radius * scale * patch.scaleX + margin
    const radiusZ = patch.radius * scale * patch.scaleZ + margin
    const ellipse =
      (localX * localX) / Math.max(radiusX * radiusX, 0.0001) +
      (localZ * localZ) / Math.max(radiusZ * radiusZ, 0.0001)

    if (ellipse <= 1) {
      return true
    }
  }

  return false
}

function createIslandVegetationGroup(terrain: ClanWorldTerrainProvider): Group {
  const group = new Group()
  const reedMaterials = [0x5d7241, 0x667b45, 0x718550].map(
    (color) => new MeshStandardMaterial({ color, roughness: 1 }),
  )
  const grassMaterials = [0x627844, 0x70864a, 0x7c9054].map(
    (color) => new MeshStandardMaterial({ color, roughness: 1 }),
  )
  const shorelineTuftCount = Math.max(84, Math.round(terrain.topRadius * 2.05))
  const grassTuftCount = Math.max(160, Math.round(terrain.topRadius * 4.1))

  for (let index = 0; index < shorelineTuftCount; index += 1) {
    const angleJitter = (scatterNoise(index * 6.37 + 1.2) - 0.5) * ((Math.PI * 2) / shorelineTuftCount) * 3.4
    const angle = ((index + scatterNoise(index * 4.11 + 0.8) * 0.95) / shorelineTuftCount) * Math.PI * 2 + angleJitter
    const shorelineDepth = 0.18 + scatterNoise(index * 8.53 + 2.6) * 1.85
    const edgeRadius = terrain.getEdgeRadius(angle, terrain.topRadius + shorelineDepth)
    const x = Math.cos(angle) * edgeRadius
    const z = Math.sin(angle) * edgeRadius

    if (terrain.isPointInWater(x, z)) {
      continue
    }

    const tuft = new Group()
    const stemCount = 4 + Math.floor(scatterNoise(index * 13.3 + 3.1) * 4)
    for (let stemIndex = 0; stemIndex < stemCount; stemIndex += 1) {
      const heightNoise = scatterNoise(index * 19.7 + stemIndex * 5.9 + 1.4)
      const leanNoise = scatterNoise(index * 23.1 + stemIndex * 7.7 + 0.3)
      const stemHeight = 1.2 + heightNoise * 0.75
      const stem = new Mesh(
        new CylinderGeometry(0.022 + heightNoise * 0.01, 0.038 + heightNoise * 0.016, stemHeight, 5),
        reedMaterials[Math.floor(scatterNoise(index * 17.9 + stemIndex * 2.1) * reedMaterials.length)],
      )
      stem.castShadow = true
      stem.position.set(
        (scatterNoise(index * 29.4 + stemIndex * 3.2) - 0.5) * 0.7,
        LAND_SURFACE_Y - 0.34 + stemHeight * 0.5,
        (scatterNoise(index * 31.8 + stemIndex * 4.6) - 0.5) * 0.68,
      )
      stem.rotation.z = (leanNoise - 0.5) * 0.22
      stem.rotation.x = (heightNoise - 0.5) * 0.08
      tuft.add(stem)
    }
    tuft.rotation.y = scatterNoise(index * 9.4 + 5.2) * Math.PI * 2
    tuft.position.set(x, terrain.getSurfaceHeight(x, z) - LAND_SURFACE_Y, z)
    group.add(tuft)
  }

  for (let index = 0; index < grassTuftCount; index += 1) {
    const angle = scatterNoise(index * 10.1 + 4.8) * Math.PI * 2
    const outerRadius = terrain.getEdgeRadius(angle, terrain.topRadius - 0.45)
    const radius = outerRadius * (0.18 + Math.pow(scatterNoise(index * 14.4 + 6.7), 0.72) * 0.76)
    const x = Math.cos(angle) * radius
    const z = Math.sin(angle) * radius
    const surfaceY = terrain.getSurfaceHeight(x, z)

    if (terrain.isPointInWater(x, z) || surfaceY < LAND_SURFACE_Y - 0.04 || isInsideCampWear(x, z, CAMP_WEAR_CLEAR_MARGIN)) {
      continue
    }

    const tuft = new Group()
    const bladeCount = 4 + Math.floor(scatterNoise(index * 21.2 + 2.2) * 4)
    for (let bladeIndex = 0; bladeIndex < bladeCount; bladeIndex += 1) {
      const bladeNoise = scatterNoise(index * 26.6 + bladeIndex * 8.4 + 0.6)
      const bladeHeight = 0.42 + bladeNoise * 0.56
      const blade = new Mesh(
        new CylinderGeometry(0.012, 0.045 + bladeNoise * 0.018, bladeHeight, 4),
        grassMaterials[Math.floor(scatterNoise(index * 33.2 + bladeIndex * 2.7) * grassMaterials.length)],
      )
      blade.castShadow = true
      blade.position.set(
        (scatterNoise(index * 36.9 + bladeIndex * 1.9) - 0.5) * 0.52,
        LAND_SURFACE_Y - 0.08 + bladeHeight * 0.5,
        (scatterNoise(index * 39.4 + bladeIndex * 3.4) - 0.5) * 0.48,
      )
      blade.rotation.z = (scatterNoise(index * 41.1 + bladeIndex * 6.8) - 0.5) * 0.58
      blade.rotation.x = (bladeNoise - 0.5) * 0.18
      tuft.add(blade)
    }
    tuft.rotation.y = scatterNoise(index * 16.5 + 7.3) * Math.PI * 2
    tuft.position.set(x, surfaceY - LAND_SURFACE_Y, z)
    group.add(tuft)
  }

  return group
}

function createForestVegetationGroup(terrain: ClanWorldTerrainProvider): Group {
  const group = new Group()
  const landforms = terrain.stripLandforms ?? []
  if (landforms.length === 0) {
    return group
  }

  // Undergrowth takes on the ground's own cast: deep green under pines, dusty over sandstone.
  const ground = landforms[0].surfaceColor ?? 0x93a167
  const warmth = new Color(ground)
  const tint = MathUtils.clamp((warmth.r - warmth.g) * 3.4, 0.12, 0.5)
  const fernMaterials = [0x5c7a40, 0x69864a, 0x7a9656].map((color) => new MeshStandardMaterial({ color: blendColors(color, ground, tint), roughness: 1, flatShading: true }))
  const shrubMaterials = [0x55683a, 0x627745, 0x6f8650].map((color) => blendColors(color, ground, tint)).map((color) => new MeshStandardMaterial({ color, roughness: 1, flatShading: true }))

  for (const [landformIndex, landform] of landforms.entries()) {
    const span = landform.maxX - landform.minX
    const patchCount = Math.max(120, Math.round(span * 2.2))

    for (let index = 0; index < patchCount; index += 1) {
      const seed = landformIndex * 1000 + index
      const x = landform.minX + span * scatterNoise(seed * 4.13 + 1.7)
      const northEdge = landform.getNorthEdgeZ(x)
      const southEdge = landform.getSouthEdgeZ(x)
      const z = northEdge + (southEdge - northEdge) * scatterNoise(seed * 5.29 + 2.4)
      const surfaceY = terrain.getSurfaceHeight(x, z)

      if (terrain.isPointInWater(x, z) || surfaceY < LAND_SURFACE_Y - 0.42 || isInsideCampWear(x, z, CAMP_WEAR_CLEAR_MARGIN * 1.55)) {
        continue
      }

      const patch = new Group()
      const useShrub = scatterNoise(seed * 6.61 + 0.8) > 0.42
      if (useShrub) {
        const mound = new Mesh(
          new SphereGeometry(0.36, 10, 8),
          shrubMaterials[Math.floor(scatterNoise(seed * 7.44 + 1.1) * shrubMaterials.length)],
        )
        mound.scale.set(1 + scatterNoise(seed * 8.23 + 2.6) * 0.6, 0.46, 0.9 + scatterNoise(seed * 8.71 + 0.9) * 0.42)
        mound.position.y = 0.18
        mound.castShadow = true
        patch.add(mound)

        for (let stemIndex = 0; stemIndex < 4; stemIndex += 1) {
          const branch = new Mesh(
            new CylinderGeometry(0.02, 0.034, 0.46 + scatterNoise(seed * 9.18 + stemIndex * 3.1) * 0.28, 5),
            new MeshStandardMaterial({ color: 0x5b4833, roughness: 1, flatShading: true }),
          )
          branch.position.set((scatterNoise(seed * 10.14 + stemIndex * 1.9) - 0.5) * 0.38, 0.24, (scatterNoise(seed * 10.77 + stemIndex * 2.3) - 0.5) * 0.34)
          branch.rotation.z = (scatterNoise(seed * 11.23 + stemIndex * 0.9) - 0.5) * 0.74
          branch.rotation.x = (scatterNoise(seed * 11.74 + stemIndex * 1.4) - 0.5) * 0.28
          branch.castShadow = true
          patch.add(branch)
        }
      } else {
        const frondCount = 4 + Math.floor(scatterNoise(seed * 12.16 + 0.4) * 3)
        for (let frondIndex = 0; frondIndex < frondCount; frondIndex += 1) {
          const frond = new Mesh(
            new ConeGeometry(0.08 + scatterNoise(seed * 12.84 + frondIndex * 0.7) * 0.04, 0.62 + scatterNoise(seed * 13.47 + frondIndex * 1.2) * 0.28, 4),
            fernMaterials[Math.floor(scatterNoise(seed * 13.98 + frondIndex * 0.9) * fernMaterials.length)],
          )
          frond.position.set((scatterNoise(seed * 14.61 + frondIndex * 1.7) - 0.5) * 0.34, 0.26, (scatterNoise(seed * 15.22 + frondIndex * 1.3) - 0.5) * 0.3)
          frond.rotation.x = Math.PI / 2.85
          frond.rotation.z = (scatterNoise(seed * 15.94 + frondIndex * 1.9) - 0.5) * 1.12
          frond.rotation.y = ((frondIndex / frondCount) * Math.PI * 2) + scatterNoise(seed * 16.43 + frondIndex * 0.8) * 0.48
          frond.scale.set(0.54 + scatterNoise(seed * 17.06 + frondIndex * 1.4) * 0.38, 1, 1.24)
          frond.castShadow = true
          patch.add(frond)
        }
      }

      patch.rotation.y = scatterNoise(seed * 18.12 + 0.5) * Math.PI * 2
      patch.position.set(x, surfaceY, z)
      patch.scale.setScalar(1.05 + scatterNoise(seed * 19.3 + 0.7) * 0.85)
      group.add(patch)
    }
  }

  return group
}

function createMoorVegetationGroup(terrain: ClanWorldTerrainProvider): Group {
  const group = new Group()
  const landforms = terrain.stripLandforms ?? []
  if (landforms.length === 0) {
    return group
  }

  const grassMaterials = [0x7a8452, 0x86905b, 0x707c4a].map((color) => new MeshStandardMaterial({ color, roughness: 1, flatShading: true }))
  const heatherMaterials = [0x6d5b74, 0x7a6580, 0x5f5069].map((color) => new MeshStandardMaterial({ color, roughness: 1, flatShading: true }))

  for (const [landformIndex, landform] of landforms.entries()) {
    const span = landform.maxX - landform.minX
    const patchCount = Math.max(150, Math.round(span * 2.8))

    for (let index = 0; index < patchCount; index += 1) {
      const seed = landformIndex * 1000 + index
      const x = landform.minX + span * scatterNoise(seed * 4.13 + 1.7)
      const northEdge = landform.getNorthEdgeZ(x)
      const southEdge = landform.getSouthEdgeZ(x)
      const z = northEdge + (southEdge - northEdge) * scatterNoise(seed * 5.29 + 2.4)
      const surfaceY = terrain.getSurfaceHeight(x, z)

      if (terrain.isPointInWater(x, z) || surfaceY < LAND_SURFACE_Y - 0.42 || isInsideCampWear(x, z, CAMP_WEAR_CLEAR_MARGIN * 1.55)) {
        continue
      }

      const patch = new Group()
      const useHeather = scatterNoise(seed * 6.61 + 0.8) > 0.6
      if (useHeather) {
        const clumpCount = 2 + Math.floor(scatterNoise(seed * 7.19 + 0.4) * 2)
        for (let clumpIndex = 0; clumpIndex < clumpCount; clumpIndex += 1) {
          const clump = new Mesh(
            new SphereGeometry(0.22, 8, 6),
            heatherMaterials[Math.floor(scatterNoise(seed * 7.44 + clumpIndex * 1.1) * heatherMaterials.length)],
          )
          clump.scale.set(
            0.9 + scatterNoise(seed * 8.23 + clumpIndex * 2.6) * 0.7,
            0.32 + scatterNoise(seed * 8.57 + clumpIndex * 1.3) * 0.14,
            0.82 + scatterNoise(seed * 8.71 + clumpIndex * 0.9) * 0.5,
          )
          clump.position.set(
            (scatterNoise(seed * 9.31 + clumpIndex * 1.7) - 0.5) * 0.5,
            0.09,
            (scatterNoise(seed * 9.74 + clumpIndex * 2.1) - 0.5) * 0.46,
          )
          clump.castShadow = true
          patch.add(clump)
        }
      } else {
        const bladeCount = 3 + Math.floor(scatterNoise(seed * 12.16 + 0.4) * 4)
        for (let bladeIndex = 0; bladeIndex < bladeCount; bladeIndex += 1) {
          const blade = new Mesh(
            new ConeGeometry(0.045 + scatterNoise(seed * 12.84 + bladeIndex * 0.7) * 0.02, 0.34 + scatterNoise(seed * 13.47 + bladeIndex * 1.2) * 0.26, 4),
            grassMaterials[Math.floor(scatterNoise(seed * 13.98 + bladeIndex * 0.9) * grassMaterials.length)],
          )
          blade.position.set(
            (scatterNoise(seed * 14.61 + bladeIndex * 1.7) - 0.5) * 0.34,
            0.16,
            (scatterNoise(seed * 15.22 + bladeIndex * 1.3) - 0.5) * 0.3,
          )
          blade.rotation.z = (scatterNoise(seed * 15.94 + bladeIndex * 1.9) - 0.5) * 0.62
          blade.rotation.x = (scatterNoise(seed * 16.28 + bladeIndex * 1.1) - 0.5) * 0.4
          blade.castShadow = true
          patch.add(blade)
        }
      }

      patch.rotation.y = scatterNoise(seed * 18.12 + 0.5) * Math.PI * 2
      patch.position.set(x, surfaceY, z)
      patch.scale.setScalar(1.05 + scatterNoise(seed * 19.3 + 0.7) * 0.85)
      group.add(patch)
    }
  }

  return group
}

function createCampWearPatchGeometry(
  patch: CampWearPatch,
  scale: number,
  terrain: ClanWorldTerrainProvider,
  lift: number,
): BufferGeometry {
  const geometry = new BufferGeometry()
  const positions: number[] = []
  const indices: number[] = []
  const angleSegments = 36
  const radialSegments = Math.max(3, Math.ceil((patch.radius * scale) / 1.2))
  const centerX = patch.x * scale
  const centerZ = patch.z * scale
  const cos = Math.cos(patch.rotation)
  const sin = Math.sin(patch.rotation)

  for (let radialIndex = 0; radialIndex <= radialSegments; radialIndex += 1) {
    const radialBlend = radialIndex / radialSegments
    for (let angleIndex = 0; angleIndex <= angleSegments; angleIndex += 1) {
      const angle = (angleIndex / angleSegments) * Math.PI * 2
      const edgeScale = radialIndex === radialSegments ? 1 : MathUtils.lerp(0.94, 1, radialBlend)
      // A trodden edge, not a drawn ellipse.
      const wander = 1 + radialBlend * (Math.sin(angle * 3 + patch.x * 1.7) * 0.07 + Math.sin(angle * 7 + patch.z * 2.3) * 0.05)
      const localX = Math.cos(angle) * patch.radius * scale * patch.scaleX * radialBlend * edgeScale * wander
      const localZ = Math.sin(angle) * patch.radius * scale * patch.scaleZ * radialBlend * edgeScale * wander
      const x = centerX + localX * cos - localZ * sin
      const z = centerZ + localX * sin + localZ * cos
      positions.push(x, terrain.getSurfaceHeight(x, z) + lift, z)
    }
  }

  const ringStride = angleSegments + 1
  for (let radialIndex = 0; radialIndex < radialSegments; radialIndex += 1) {
    const ringStart = radialIndex * ringStride
    const nextRingStart = (radialIndex + 1) * ringStride
    for (let angleIndex = 0; angleIndex < angleSegments; angleIndex += 1) {
      const a = ringStart + angleIndex
      const b = nextRingStart + angleIndex
      const c = nextRingStart + angleIndex + 1
      const d = ringStart + angleIndex + 1
      indices.push(a, b, d)
      indices.push(b, c, d)
    }
  }

  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return ensureUpwardWinding(geometry)
}

function createCampWearGroup(terrain: ClanWorldTerrainProvider): Group {
  const group = new Group()
  const scale = WORLD_LAYOUT_SCALE
  // Worn ground is the local soil showing through, so it leans toward the territory's own colour.
  const groundColor = new Color(terrain.stripLandforms?.[0]?.surfaceColor ?? 0x99a468)

  for (const [index, patch] of activeCampWearPatches.entries()) {
    if (terrain.isPointInWater(patch.x * scale, patch.z * scale)) {
      continue
    }

    const mesh = new Mesh(
      createCampWearPatchGeometry(patch, scale, terrain, CAMP_WEAR_SURFACE_LIFT + patch.height + index * 0.0006),
      new MeshStandardMaterial({
        color: new Color(patch.color).lerp(groundColor, 0.42),
        roughness: 1,
        flatShading: true,
      }),
    )
    mesh.receiveShadow = true
    group.add(mesh)
  }

  for (const [index, scrape] of CAMP_WEAR_SCRAPE_MARKS.entries()) {
    const scrapeX = scrape.x * scale
    const scrapeZ = scrape.z * scale
    if (terrain.isPointInWater(scrapeX, scrapeZ)) {
      continue
    }

    const groove = new Mesh(
      new BoxGeometry(scrape.width * scale, 0.018, scrape.depth * scale),
      new MeshStandardMaterial({ color: 0x625339, roughness: 1, flatShading: true }),
    )
    groove.position.set(
      scrapeX,
      terrain.getSurfaceHeight(scrapeX, scrapeZ) + CAMP_WEAR_SURFACE_LIFT + 0.04 + index * 0.0005,
      scrapeZ,
    )
    groove.rotation.y = scrape.rotation
    groove.receiveShadow = true
    group.add(groove)
  }

  return group
}

function wrapHours(hours: number): number {
  return ((hours % HOURS_PER_DAY) + HOURS_PER_DAY) % HOURS_PER_DAY
}

function hourDistance(hours: number, center: number): number {
  const difference = Math.abs(wrapHours(hours) - center)
  return Math.min(difference, HOURS_PER_DAY - difference)
}

function hourBell(hours: number, center: number, width: number): number {
  const distance = hourDistance(hours, center)
  return Math.exp(-(distance * distance) / (2 * width * width))
}

function wrapAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle))
}

function describeHuntingAbility(value: number): string {
  if (value >= 80) {
    return 'excellent'
  }
  if (value >= 62) {
    return 'strong'
  }
  if (value >= 42) {
    return 'fair'
  }
  return 'poor'
}

function formatRemedyLabel(remedy: TreatmentRemedy): string {
  if (!remedy) {
    return 'none'
  }

  if (remedy === 'rest') {
    return 'rest'
  }

  if (remedy === 'moss') {
    return 'moss'
  }

  return HERB_METADATA[remedy].label
}

function formatCampStores(resources: SimulationSnapshot['resources']): string {
  const featuredHerbs = HERB_DISPLAY_ORDER.filter((herb) => resources.herbStores[herb] > 0).slice(0, 3)
  const featuredSummary = featuredHerbs.map((herb) => `${HERB_METADATA[herb].label} ${resources.herbStores[herb]}`).join(', ')
  return `Fresh-kill ${resources.freshKill} · Herbs ${resources.herbs} · Moss ${resources.moss}${featuredSummary ? ` (${featuredSummary})` : ''}`
}

function getCatEyeColor(label: string): number {
  const normalized = label.toLowerCase()

  if (normalized.includes('blue') || normalized.includes('ice')) {
    return 0x8fd5ff
  }
  if (normalized.includes('amber') || normalized.includes('gold')) {
    return 0xe3b24f
  }
  if (normalized.includes('yellow')) {
    return 0xd8cb5d
  }
  if (normalized.includes('green') || normalized.includes('hazel')) {
    return 0x93d06b
  }
  if (normalized.includes('orange') || normalized.includes('copper')) {
    return 0xd98b49
  }

  return 0x9fd978
}

function getAppearanceEyeColor(appearance: AppearanceDescriptor): number {
  return appearance.eyeColorHex ?? appearance.palette?.eye ?? getCatEyeColor(appearance.eyeColor)
}

function getBuildValues(build: CatState['appearance']['build']): {
  body: Vector3
  head: Vector3
  chest: Vector3
} {
  switch (build) {
    case 'broad':
      return {
        body: new Vector3(1.86, 0.98, 0.96),
        head: new Vector3(1.16, 1.04, 1.02),
        chest: new Vector3(1.12, 1.14, 0.9),
      }
    case 'light':
      return {
        body: new Vector3(1.62, 0.84, 0.74),
        head: new Vector3(1.1, 0.98, 0.94),
        chest: new Vector3(0.98, 1.02, 0.74),
      }
    default:
      return {
        body: new Vector3(1.76, 0.9, 0.84),
        head: new Vector3(1.13, 1.02, 0.98),
        chest: new Vector3(1.06, 1.08, 0.82),
      }
  }
}

function addMarkingPatch(
  parent: Object3D,
  material: MeshStandardMaterial,
  position: { x: number; y: number; z: number },
  scale: { x: number; y: number; z: number },
  rotation: { x?: number; y?: number; z?: number } = {},
): Mesh {
  const patch = new Mesh(new SphereGeometry(0.14, 10, 8), material)
  patch.position.set(position.x, position.y, position.z)
  patch.scale.set(scale.x, scale.y, scale.z)
  patch.rotation.set(rotation.x ?? 0, rotation.y ?? 0, rotation.z ?? 0)
  patch.castShadow = true
  patch.receiveShadow = true
  parent.add(patch)
  return patch
}

function addScarMark(
  parent: Object3D,
  material: MeshStandardMaterial,
  position: { x: number; y: number; z: number },
  rotationZ: number,
  length = 0.18,
): Mesh {
  const scar = new Mesh(new BoxGeometry(length, 0.024, 0.035), material)
  scar.position.set(position.x, position.y, position.z)
  scar.rotation.z = rotationZ
  scar.castShadow = true
  parent.add(scar)
  return scar
}

type CatMarkingAnchors = Partial<Record<CatBodyZone, Object3D>>

function cloneMarkingMaterial(defaultMaterial: MeshStandardMaterial, color?: number, opacity = 1): MeshStandardMaterial {
  const material = defaultMaterial.clone()
  if (color !== undefined) {
    material.color.set(color)
  }
  material.opacity = opacity
  material.transparent = opacity < 1
  material.depthWrite = opacity >= 0.92
  return material
}

function addAuthoredCoatMarking(
  anchors: CatMarkingAnchors,
  marking: CoatMarkingDescriptor,
  defaultMaterial: MeshStandardMaterial,
): Mesh | null {
  const parent = anchors[marking.zone] ?? anchors.body
  if (!parent) {
    return null
  }

  const opacity = MathUtils.clamp(marking.opacity ?? 1, 0, 1)
  const material = marking.color === undefined && opacity >= 0.99 ? defaultMaterial : cloneMarkingMaterial(defaultMaterial, marking.color, opacity)
  const geometry = marking.shape === 'stripe' ? new BoxGeometry(0.24, 0.035, 0.045) : new SphereGeometry(0.14, 10, 8)
  const mesh = new Mesh(geometry, material)
  mesh.position.set(marking.position.x, marking.position.y, marking.position.z)
  mesh.scale.set(marking.scale.x, marking.scale.y, marking.scale.z)
  mesh.rotation.set(marking.rotation?.x ?? 0, marking.rotation?.y ?? 0, marking.rotation?.z ?? 0)
  mesh.castShadow = opacity > 0.65
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function addAuthoredCoatMarkings(
  appearance: AppearanceDescriptor,
  markingMaterial: MeshStandardMaterial,
  anchors: CatMarkingAnchors,
): void {
  for (const marking of appearance.markings3d ?? []) {
    addAuthoredCoatMarking(anchors, marking, markingMaterial)
  }
}

function createMoltPatches(appearance: AppearanceDescriptor, anchors: CatMarkingAnchors): Mesh[] {
  const profile = appearance.moltProfile
  if (!profile || profile.maxIntensity <= 0) {
    return []
  }

  const color = profile.looseFurColor ?? appearance.palette?.undercoat ?? appearance.chestColor ?? appearance.accentColor
  const material = new MeshStandardMaterial({ color, roughness: 1, flatShading: true, transparent: true, opacity: 0, depthWrite: false })
  const descriptors: Partial<Record<CatBodyZone, CoatMarkingDescriptor>> = {
    chest: { zone: 'chest', shape: 'molt-tuft', color, position: { x: 0.02, y: 0.22, z: 0 }, scale: { x: 0.5, y: 0.18, z: 0.28 }, rotation: { z: 0.08 }, opacity: 0 },
    shoulder: { zone: 'shoulder', shape: 'molt-tuft', color, position: { x: 0.42, y: 0.26, z: -0.34 }, scale: { x: 0.46, y: 0.14, z: 0.15 }, rotation: { z: -0.24 }, opacity: 0 },
    flank: { zone: 'flank', shape: 'molt-tuft', color, position: { x: -0.16, y: 0.18, z: 0.36 }, scale: { x: 0.56, y: 0.16, z: 0.17 }, rotation: { z: 0.2 }, opacity: 0 },
    rump: { zone: 'rump', shape: 'molt-tuft', color, position: { x: -0.04, y: 0.24, z: -0.22 }, scale: { x: 0.44, y: 0.14, z: 0.16 }, rotation: { z: -0.12 }, opacity: 0 },
    'tail-base': { zone: 'tail-base', shape: 'molt-tuft', color, position: { x: -0.36, y: 0.05, z: 0.12 }, scale: { x: 0.34, y: 0.14, z: 0.12 }, rotation: { z: 0.1 }, opacity: 0 },
  }

  return profile.zones
    .map((zone) => descriptors[zone])
    .filter((marking): marking is CoatMarkingDescriptor => Boolean(marking))
    .map((marking) => addAuthoredCoatMarking(anchors, marking, material))
    .filter((mesh): mesh is Mesh => Boolean(mesh))
}

function applyCoatPattern(
  appearance: AppearanceDescriptor,
  markingMaterial: MeshStandardMaterial,
  body: Mesh,
  rump: Mesh,
  head: Group,
  tailBase: Group,
  anchors?: CatMarkingAnchors,
): void {
  if (appearance.markings3d && appearance.markings3d.length > 0) {
    addAuthoredCoatMarkings(appearance, markingMaterial, anchors ?? { body, rump, head, 'tail-base': tailBase })
    return
  }

  switch (appearance.patternType) {
    case 'spotted-tabby': {
      ;[
        { parent: body, position: { x: 0.44, y: 0.12, z: 0.42 }, scale: { x: 0.7, y: 0.36, z: 0.24 }, rotation: { y: 0.35 } },
        { parent: body, position: { x: 0.18, y: 0.18, z: -0.45 }, scale: { x: 0.62, y: 0.32, z: 0.22 }, rotation: { y: -0.28 } },
        { parent: body, position: { x: -0.08, y: 0.24, z: 0.08 }, scale: { x: 0.74, y: 0.34, z: 0.2 }, rotation: { z: 0.18 } },
        { parent: rump, position: { x: -0.08, y: 0.18, z: 0.28 }, scale: { x: 0.46, y: 0.26, z: 0.2 }, rotation: { y: 0.4 } },
        { parent: rump, position: { x: -0.12, y: 0.08, z: -0.3 }, scale: { x: 0.42, y: 0.24, z: 0.18 }, rotation: { y: -0.42 } },
        { parent: head, position: { x: 0.08, y: 0.08, z: 0.18 }, scale: { x: 0.34, y: 0.18, z: 0.12 }, rotation: { y: 0.25 } },
        { parent: head, position: { x: 0.08, y: 0.08, z: -0.18 }, scale: { x: 0.34, y: 0.18, z: 0.12 }, rotation: { y: -0.25 } },
      ].forEach((patch) =>
        addMarkingPatch(
          patch.parent,
          markingMaterial,
          patch.position,
          patch.scale,
          ('rotation' in patch ? patch.rotation : undefined) as { x?: number; y?: number; z?: number } | undefined,
        ),
      )

      addMarkingPatch(tailBase, markingMaterial, { x: -0.35, y: 0, z: 0 }, { x: 0.48, y: 0.22, z: 0.22 })
      addMarkingPatch(tailBase, markingMaterial, { x: -0.78, y: 0, z: 0 }, { x: 0.42, y: 0.2, z: 0.2 })
      return
    }
    case 'mottled': {
      ;[
        { parent: body, position: { x: 0.24, y: 0.16, z: 0.34 }, scale: { x: 0.82, y: 0.42, z: 0.28 }, rotation: { y: 0.2 } },
        { parent: body, position: { x: -0.12, y: 0.22, z: -0.3 }, scale: { x: 0.76, y: 0.38, z: 0.24 }, rotation: { y: -0.22 } },
        { parent: rump, position: { x: -0.04, y: 0.14, z: 0 }, scale: { x: 0.64, y: 0.32, z: 0.28 }, rotation: { z: 0.14 } },
        { parent: head, position: { x: 0.02, y: 0.18, z: 0 }, scale: { x: 0.46, y: 0.22, z: 0.18 } },
      ].forEach((patch) =>
        addMarkingPatch(
          patch.parent,
          markingMaterial,
          patch.position,
          patch.scale,
          ('rotation' in patch ? patch.rotation : undefined) as { x?: number; y?: number; z?: number } | undefined,
        ),
      )

      addMarkingPatch(tailBase, markingMaterial, { x: -0.46, y: 0.02, z: 0 }, { x: 0.62, y: 0.24, z: 0.24 })
      return
    }
    case 'smoky': {
      ;[
        { parent: body, position: { x: 0.1, y: 0.26, z: 0 }, scale: { x: 1.18, y: 0.26, z: 0.42 } },
        { parent: rump, position: { x: -0.06, y: 0.18, z: 0 }, scale: { x: 0.78, y: 0.22, z: 0.36 } },
        { parent: head, position: { x: 0.04, y: 0.14, z: 0 }, scale: { x: 0.54, y: 0.18, z: 0.22 } },
      ].forEach((patch) =>
        addMarkingPatch(
          patch.parent,
          markingMaterial,
          patch.position,
          patch.scale,
          ('rotation' in patch ? patch.rotation : undefined) as { x?: number; y?: number; z?: number } | undefined,
        ),
      )

      addMarkingPatch(tailBase, markingMaterial, { x: -0.5, y: 0, z: 0 }, { x: 0.68, y: 0.2, z: 0.2 })
      return
    }
    case 'solid':
    default:
      return
  }
}

function formatDistinctiveFeatures(features: DistinctiveFeature[]): string {
  return features.map((feature) => feature.label).join(', ')
}

function getDynamicDistinctiveFeatures(cat: CatState): DistinctiveFeature[] {
  return cat.condition.injuryRecords
    .map((record) => record.visualFeature)
    .filter((feature): feature is DistinctiveFeature => Boolean(feature))
}

function getAllDistinctiveFeatures(cat: CatState): DistinctiveFeature[] {
  return [...cat.appearance.distinctiveFeatures, ...getDynamicDistinctiveFeatures(cat)]
}

function getDynamicFeatureSignature(cat: CatState): string {
  return cat.condition.injuryRecords
    .map((record) => `${record.id}:${record.type}:${record.location ?? ''}:${record.appendage ?? ''}:${record.side ?? ''}:${Math.round(record.severity)}:${record.permanent ? 'p' : 't'}:${record.healed ? 'h' : 'f'}`)
    .join('|')
}

function getMoltVisualIntensity(cat: CatState): number {
  const maxIntensity = cat.appearance.moltProfile?.maxIntensity ?? 0
  if (maxIntensity <= 0) {
    return 0
  }

  const conditionLift = cat.condition.moltIntensity * 0.01
  const dirtLift = Math.max(0, cat.needs.dirt - 52) * 0.004
  const illnessLift = Math.max(0, cat.condition.illness - 18) * 0.0025
  const exposureLift = Math.max(0, cat.condition.exposure - 30) * 0.002
  return MathUtils.clamp(conditionLift + dirtLift + illnessLift + exposureLift, 0, maxIntensity)
}

function formatCoatCondition(cat: CatState): string {
  const molt = Math.round(getMoltVisualIntensity(cat) * 100)
  if (molt <= 2) {
    return cat.condition.coatCondition
  }
  return `${cat.condition.coatCondition}, light molting ${molt}%`
}

function formatInjuryRecords(cat: CatState): string {
  if (cat.condition.injuryRecords.length === 0) {
    return 'none'
  }

  return cat.condition.injuryRecords
    .map((record) => `${record.label}${record.location ? ` (${record.location.replaceAll('-', ' ')})` : ''}${record.permanent ? ', permanent' : ''}${record.healed ? ', healed' : ''}`)
    .join('; ')
}

function resetDynamicAppendageVisibility(visual: CatVisual): void {
  for (const paw of [...visual.frontPaws, ...visual.rearPaws]) {
    paw.visible = true
    for (const child of paw.children) {
      child.visible = true
    }
  }

  visual.tailBase.visible = true
  visual.tailTip.visible = true
  for (const segment of visual.tailSegments) {
    segment.visible = true
  }
}

function getAppendageGroup(visual: CatVisual, appendage?: CatAppendage): Group | null {
  switch (appendage) {
    case 'front-left':
      return visual.frontPaws[0]
    case 'front-right':
      return visual.frontPaws[1]
    case 'rear-left':
      return visual.rearPaws[0]
    case 'rear-right':
      return visual.rearPaws[1]
    default:
      return null
  }
}

function addMissingLimbStump(visual: CatVisual, feature: DistinctiveFeature): Mesh | null {
  const group = getAppendageGroup(visual, feature.appendage)
  if (!group) {
    return null
  }

  for (const child of group.children) {
    child.visible = false
  }

  const stump = new Mesh(
    new SphereGeometry(0.1, 10, 8),
    new MeshStandardMaterial({ color: feature.color ?? 0xb8a2a0, roughness: 1, flatShading: true }),
  )
  stump.position.set(0, 0.17, 0)
  stump.scale.set(1.05, 0.72, 1.08)
  stump.castShadow = true
  group.add(stump)
  return stump
}

function addMissingTailStump(visual: CatVisual, feature: DistinctiveFeature): Mesh {
  for (const segment of visual.tailSegments) {
    segment.visible = false
  }
  visual.tailTip.visible = false

  const stump = new Mesh(
    new SphereGeometry(0.12, 10, 8),
    new MeshStandardMaterial({ color: feature.color ?? 0xb8a2a0, roughness: 1, flatShading: true }),
  )
  stump.position.set(-0.12, 0, 0)
  stump.scale.set(1.2, 0.86, 0.86)
  stump.castShadow = true
  visual.tailBase.add(stump)
  return stump
}

function addDynamicScar(visual: CatVisual, feature: DistinctiveFeature): Mesh | null {
  const material = new MeshStandardMaterial({ color: feature.color ?? 0xd9c6c4, roughness: 1, flatShading: true })
  const sideZ = feature.side === 'right' ? 1 : feature.side === 'center' ? 0 : -1
  const length = feature.length ?? MathUtils.lerp(0.14, 0.28, MathUtils.clamp((feature.severity ?? 18) / 100, 0, 1))

  switch (feature.placement) {
    case 'muzzle':
      return addScarMark(visual.head, material, { x: 0.36, y: 0.02, z: sideZ * 0.12 }, feature.rotation ?? 0.52, length)
    case 'eye':
      return addScarMark(visual.head, material, { x: 0.28, y: 0.1, z: sideZ * 0.18 }, feature.rotation ?? -0.62 * sideZ, length)
    case 'shoulder':
      return addScarMark(visual.body, material, { x: 0.36, y: 0.28, z: sideZ * 0.34 }, feature.rotation ?? 0.44, length)
    case 'flank':
      return addScarMark(visual.rump, material, { x: -0.04, y: 0.18, z: sideZ * 0.28 }, feature.rotation ?? 0.34, length)
    case 'tail':
    case 'tail-base':
      return addScarMark(visual.tailBase, material, { x: -0.34, y: 0.02, z: sideZ * 0.08 }, feature.rotation ?? 0.2, length)
    case 'front-left':
    case 'front-right':
    case 'rear-left':
    case 'rear-right': {
      const group = getAppendageGroup(visual, feature.placement)
      return group ? addScarMark(group, material, { x: 0.02, y: 0.22, z: 0 }, feature.rotation ?? 0.2, length * 0.72) : null
    }
    default:
      return addScarMark(visual.body, material, { x: 0.24, y: 0.24, z: sideZ * 0.32 }, feature.rotation ?? 0.34, length)
  }
}

function applyDynamicCatAppearance(cat: CatState, visual: CatVisual): void {
  const signature = getDynamicFeatureSignature(cat)
  if (signature !== visual.dynamicFeatureSignature) {
    for (const mesh of visual.dynamicFeatureMeshes) {
      mesh.parent?.remove(mesh)
      mesh.geometry.dispose()
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((material) => material.dispose())
      } else {
        mesh.material.dispose()
      }
    }
    visual.dynamicFeatureMeshes = []
    resetDynamicAppendageVisibility(visual)

    for (const feature of getDynamicDistinctiveFeatures(cat)) {
      if (feature.type === 'missing-limb') {
        const stump = addMissingLimbStump(visual, feature)
        if (stump) {
          visual.dynamicFeatureMeshes.push(stump)
        }
        continue
      }

      if (feature.type === 'missing-tail') {
        visual.dynamicFeatureMeshes.push(addMissingTailStump(visual, feature))
        continue
      }

      if (feature.type === 'scar' || feature.type === 'damaged-eye') {
        const scar = addDynamicScar(visual, feature)
        if (scar) {
          visual.dynamicFeatureMeshes.push(scar)
        }
      }
    }

    visual.dynamicFeatureSignature = signature
  }

  const moltOpacity = getMoltVisualIntensity(cat)
  for (const [index, patch] of visual.moltPatches.entries()) {
    const material = patch.material as MeshStandardMaterial
    const stagger = 0.82 + (index % 3) * 0.08
    material.opacity = MathUtils.clamp(moltOpacity * stagger, 0, 0.34)
    patch.visible = material.opacity > 0.01
  }
}

function getFrogHopPose(gaitPhase: number, active: boolean, fleeing: boolean): FrogHopPose {
  if (!active) {
    return {
      lift: 0,
      crouch: 0.04 + Math.max(0, Math.sin(gaitPhase * 0.45)) * 0.02,
      stretch: 0,
      pitch: 0,
      roll: Math.sin(gaitPhase * 0.5) * 0.03,
    }
  }

  const cycle = ((gaitPhase * (fleeing ? 0.24 : 0.2)) % 1 + 1) % 1
  const crouchPhase = cycle < 0.16 ? Math.sin((cycle / 0.16) * Math.PI) : 0
  const leapPhase = cycle >= 0.16 && cycle < 0.7 ? Math.sin(((cycle - 0.16) / 0.54) * Math.PI) : 0
  const landingPhase = cycle >= 0.7 && cycle < 0.88 ? Math.sin(((cycle - 0.7) / 0.18) * Math.PI) : 0

  return {
    lift: leapPhase * (fleeing ? 0.34 : 0.24),
    crouch: crouchPhase * 0.12 + landingPhase * 0.08,
    stretch: leapPhase * (fleeing ? 0.22 : 0.14),
    pitch: -crouchPhase * 0.3 + leapPhase * 0.42 - landingPhase * 0.18,
    roll: Math.sin(gaitPhase * 1.4) * (fleeing ? 0.12 : 0.06),
  }
}

function getPreyVisualGroundClearance(kind: PreyState['kind']): number {
  switch (kind) {
    case 'bird':
      return 0.06
    case 'rat':
      return 0.02
    case 'frog':
      return 0.19
    case 'rabbit':
      return 0.08
    case 'shrew':
      return 0.04
    case 'squirrel':
      return 0.05
    case 'water-vole':
      return 0.08
    case 'mouse':
      return 0.03
    case 'fish':
    default:
      return 0
  }
}

export class IsoCatsGame {
  private readonly simulation: Simulation
  private readonly audio: ClanAudioManager
  private readonly root: HTMLElement
  private readonly scene = new Scene()
  private readonly renderer = new WebGLRenderer({ antialias: true, alpha: false })
  private readonly camera = new OrthographicCamera(-12, 12, 8, -8, ORTHOGRAPHIC_CAMERA_NEAR, ORTHOGRAPHIC_CAMERA_FAR)
  private readonly ambientLight = new AmbientLight(0xdce7d9, 1.2)
  private readonly skyFill = new HemisphereLight(0xdfeefa, 0x6d6a4a, 0.9)
  private readonly sunLight = new DirectionalLight(0xfff1cd, 2.1)
  private readonly moonLight = new DirectionalLight(0xaec4ff, 0.4)
  private readonly lightningLight = new DirectionalLight(0xf4f8ff, 0)
  private readonly skyColor = new Color(0x9cc8cf)
  private readonly waterMaterial = new MeshStandardMaterial({ color: 0x5b92a6, roughness: 0.32, metalness: 0.05 })
  private readonly shorelineLapMaterial = new MeshStandardMaterial({
    color: 0x9dbbc0,
    roughness: 0.34,
    metalness: 0.04,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: DoubleSide,
  })
  private readonly raycaster = new Raycaster()
  private readonly pointer = new Vector2()
  private readonly viewport: HTMLDivElement
  private readonly sortProbe = new Vector3()
  private readonly groundPlane = new Plane(new Vector3(0, 1, 0), -LAND_SURFACE_Y)
  private readonly groundPickPoint = new Vector3()
  private readonly panelTitle: HTMLElement
  private readonly panelSummary: HTMLElement
  private readonly panelMode: HTMLElement
  private readonly panelBody: HTMLElement
  private readonly queueSection: HTMLElement
  private readonly selfActionsSection: HTMLElement
  private readonly queueBlock: HTMLElement
  private readonly selfActionsBlock: HTMLElement
  private readonly queueCount: HTMLElement
  private readonly clearQueueButton: HTMLButtonElement
  private readonly menu: HTMLDivElement
  private readonly toast: HTMLDivElement
  private readonly eventAlertsHost: HTMLDivElement
  private readonly birthNamingHost: HTMLDivElement
  private readonly newcomerDecisionHost: HTMLDivElement
  private readonly pauseMenuOverlay: HTMLDivElement
  private readonly pauseMenuOpenButton: HTMLButtonElement
  private readonly campOverviewToggleButton: HTMLButtonElement
  private readonly pauseMenuBackdrop: HTMLDivElement
  private readonly pauseMenuCloseButton: HTMLButtonElement
  private readonly pauseMenuResumeButton: HTMLButtonElement
  private readonly pauseMenuReturnMapButton: HTMLButtonElement
  private readonly pauseMenuLoadButton: HTMLButtonElement
  private readonly pauseMenuLoadDetail: HTMLElement
  private readonly pauseMenuConfirmSection: HTMLElement
  private readonly pauseMenuConfirmTitle: HTMLElement
  private readonly pauseMenuConfirmBody: HTMLElement
  private readonly pauseMenuConfirmAcceptButton: HTMLButtonElement
  private readonly pauseMenuConfirmCancelButton: HTMLButtonElement
  private readonly pauseMenuDevToggleButton: HTMLButtonElement | null
  private readonly pauseMenuTabButtons = new Map<PauseMenuTab, HTMLButtonElement>()
  private readonly pauseMenuPanels = new Map<PauseMenuTab, HTMLElement>()
  private readonly catStrip: HTMLElement
  private readonly testModeCard: HTMLElement | null
  private readonly testModeStatus: HTMLElement | null
  private readonly testModeButtons: HTMLButtonElement[] = []
  private readonly testModeFpsToggleButton: HTMLButtonElement | null
  private readonly testModeDecisionLog: HTMLElement | null
  private readonly testModeDecisionLogCopyButton: HTMLButtonElement | null
  private readonly testModeDecisionLogClearButton: HTMLButtonElement | null
  private readonly audioStatus: HTMLElement
  private readonly audioMasterInput: HTMLInputElement
  private readonly audioAmbientInput: HTMLInputElement
  private readonly audioEffectsInput: HTMLInputElement
  private readonly audioAlertsInput: HTMLInputElement
  private readonly audioMasterValue: HTMLElement
  private readonly audioAmbientValue: HTMLElement
  private readonly audioEffectsValue: HTMLElement
  private readonly audioAlertsValue: HTMLElement
  private readonly campOverviewCard: HTMLElement
  private readonly campOverviewAuthority: HTMLElement
  private readonly campOverviewMedicine: HTMLElement
  private readonly campOverviewHardship: HTMLElement
  private readonly campOverviewResources: HTMLElement
  private readonly campOverviewUrgent: HTMLElement
  private readonly saveButton: HTMLButtonElement
  private readonly audioMuteButton: HTMLButtonElement
  private readonly timeLabel: HTMLElement
  private readonly seasonLabel: HTMLElement
  private readonly stockLabel: HTMLElement
  private readonly speedLabel: HTMLElement
  private readonly selectionLabel: HTMLElement
  private readonly compassNeedle: HTMLElement
  private readonly compassLabel: HTMLElement
  private readonly zoomLabel: HTMLElement
  private readonly fpsRow: HTMLElement
  private readonly fpsLabel: HTMLElement
  private readonly tabButtons = new Map<PanelTab, HTMLButtonElement>()
  private readonly catVisuals = new Map<string, CatVisual>()
  private readonly objectVisuals = new Map<string, ObjectVisual>()
  private readonly preyVisuals = new Map<string, PreyVisual>()
  private readonly fallenMarkerVisuals = new Map<string, FallenMarkerVisual>()
  private predatorRaidVisual: PredatorRaidVisual | null = null
  private ratPackVisual: RatPackVisual | null = null
  private ratKit: RatKit | null = null
  private cliffWalls: CliffWalls | null = null
  private waterBankMaterial: MeshStandardMaterial | null = null
  private readonly denGeometries = new Map<DenStyle, BufferGeometry>()
  private nestRingGeometry: BufferGeometry | null = null
  private readonly denProbe = new Vector3()
  /** Prey hunted by each of this clan's hunt actions, so poses do not depend on action ids. */
  private readonly huntPreyKinds = new Map<string, PreyKind>()
  private predatorRaidVisualEventId: string | null = null
  private predatorRaidOverlay: PredatorRaidTacticalOverlayVisual | null = null
  private predatorRaidOverlayEventId: string | null = null
  private predatorRaidCameraFocus: PredatorRaidCameraFocusState | null = null
  private readonly moveSurfaceMeshes: Mesh[] = []
  private readonly pickables: Mesh[] = []
  private readonly pickLookup = new WeakMap<Mesh, InspectableTargetRef>()
  private readonly stormRainDrops: ThunderstormRainDrop[] = []
  private shorelineLapMesh: Mesh<BufferGeometry, MeshStandardMaterial> | null = null
  private stormRainGroup: Group | null = null
  private stormRainMaterial: MeshStandardMaterial | null = null
  private readonly keyState = new Set<string>()
  private activeTab: PanelTab = 'identity'
  private historyKindFilter: NotificationHistoryKindFilter = 'all'
  private historyToneFilter: NotificationHistoryToneFilter = 'all'
  private selectedCatId: string | null = null
  private inspectedTarget: InspectableTargetRef | null = null
  private hoveredTarget: InspectableTargetRef | null = null
  private dragMode: DragMode = null
  private dragDistance = 0
  private lastPointer = new Vector2()
  private readonly world: ClanWorldProvider
  private readonly content: ClanContentProvider
  private readonly clanId: ClanId
  private readonly onReturnToWorldMap: (() => void | Promise<void>) | null
  private readonly onLoadLatestSave: (() => void | Promise<void>) | null
  private cameraYaw = DEFAULT_CAMERA_YAW
  private cameraPitch = DEFAULT_CAMERA_PITCH
  private cameraZoom = DEFAULT_CAMERA_ZOOM
  private readonly cameraDistance: number
  private cameraFocus = new Vector3(DEFAULT_CAMERA_FOCUS.x, DEFAULT_CAMERA_FOCUS.y, DEFAULT_CAMERA_FOCUS.z)
  private lastFrame = performance.now()
  private fpsSampleMs = 1000 / 60
  private showFpsCounter = false
  private screenPaused = false
  private userPaused = false
  private campOverviewVisible = false
  private pauseMenuTab: PauseMenuTab = 'game'
  private pauseMenuPrompt: PauseMenuPrompt | null = null
  private devOptionsVisible = false
  private hasLoadableSave = false
  private menuActions: ActionOption[] = []
  private toastState: ToastState | null = null
  private eventAlerts: EventAlertState[] = []
  private birthNamingPromptSignature = ''
  private readonly birthNamingDrafts = new Map<string, string>()
  private newcomerDecisionMarkup = ''
  private thunderstormIntensity = 0
  private thunderstormLightningStrength = 0
  private thunderstormLightningCooldownMs = 1200
  private readonly thunderstormRainMaxSpan: number
  private thunderstormRainSpan: number
  private waterPlaneSpan = 0
  private worldBaseSpan = 0
  private worldBaseY = SHALLOW_WATER_Y - 0.22
  private animationFrameHandle: number | null = null
  private disposed = false
  private lastPanelRefreshAt = 0
  private viewportResizeObserver: ResizeObserver | null = null
  private stormWasActive: boolean | null = null
  private readonly canvasListenerAbort = new AbortController()
  private minimumCameraZoom = BASE_MIN_CAMERA_ZOOM
  /** True while a pointer is pressed on HUD/panel chrome, so live re-renders cannot swap the element out from under a click. */
  private uiPointerHeld = false
  private readonly markupCache = new WeakMap<Element, string>()

  public constructor(root: HTMLElement, clanId: ClanId, options: IsoCatsGameOptions = {}) {
    this.root = root
    this.clanId = clanId
    this.world = getClanWorldProvider(clanId)
    this.content = getClanContentProvider(clanId)
    this.applyInitialCameraPose()
    this.simulation = Simulation.createForLaunch(clanId, options.launchMode ?? 'new')
    this.onReturnToWorldMap = options.onReturnToWorldMap ?? null
    this.onLoadLatestSave = options.onLoadLatestSave ?? null
    this.hasLoadableSave = Simulation.hasSavedClanState(clanId)
    this.cameraDistance = Math.ceil(this.world.terrain.bottomRadius + this.world.camera.cameraDistancePadding)
    this.thunderstormRainMaxSpan = this.world.terrain.bottomRadius * 2.5
    this.thunderstormRainSpan = Math.min(THUNDERSTORM_RAIN_REFERENCE_SPAN, this.thunderstormRainMaxSpan)
    this.audio = new ClanAudioManager(this.root, createAmbientEmitters(this.world), createClanAmbience(this.world))
    this.root.innerHTML = this.renderShell()

    this.viewport = this.mustFind('.viewport-canvas')
    this.panelTitle = this.mustFind('[data-panel-title]')
    this.panelSummary = this.mustFind('[data-panel-summary]')
    this.panelMode = this.mustFind('[data-panel-mode]')
    this.panelBody = this.mustFind('[data-panel-body]')
    this.queueSection = this.mustFind('[data-queue-section]')
    this.selfActionsSection = this.mustFind('[data-self-actions-section]')
    this.queueBlock = this.mustFind('[data-queue-block]')
    this.selfActionsBlock = this.mustFind('[data-self-actions]')
    this.queueCount = this.mustFind('[data-queue-count]')
    this.clearQueueButton = this.mustFind('[data-clear-queue]')
    this.menu = this.mustFind('.context-menu')
    this.toast = this.mustFind('.toast')
    this.eventAlertsHost = this.mustFind('[data-event-alerts]')
    this.birthNamingHost = this.mustFind('[data-birth-naming-host]')
    this.newcomerDecisionHost = this.mustFind('[data-newcomer-decision-host]')
    this.pauseMenuOverlay = this.mustFind('[data-pause-menu-overlay]')
    this.pauseMenuOpenButton = this.mustFind('[data-open-pause-menu]')
    this.campOverviewToggleButton = this.mustFind('[data-toggle-camp-overview]')
    this.pauseMenuBackdrop = this.mustFind('[data-pause-menu-backdrop]')
    this.pauseMenuCloseButton = this.mustFind('[data-close-pause-menu]')
    this.pauseMenuResumeButton = this.mustFind('[data-pause-resume]')
    this.pauseMenuReturnMapButton = this.mustFind('[data-pause-request="world-map"]')
    this.pauseMenuLoadButton = this.mustFind('[data-pause-request="load-save"]')
    this.pauseMenuLoadDetail = this.mustFind('[data-pause-load-detail]')
    this.pauseMenuConfirmSection = this.mustFind('[data-pause-confirm]')
    this.pauseMenuConfirmTitle = this.mustFind('[data-pause-confirm-title]')
    this.pauseMenuConfirmBody = this.mustFind('[data-pause-confirm-body]')
    this.pauseMenuConfirmAcceptButton = this.mustFind('[data-pause-confirm-accept]')
    this.pauseMenuConfirmCancelButton = this.mustFind('[data-pause-confirm-cancel]')
    this.pauseMenuDevToggleButton = IS_TEST_MODE_ENABLED ? this.mustFind('[data-toggle-dev-options]') : null
    this.catStrip = this.mustFind('[data-cat-strip]')
    this.birthNamingHost.addEventListener('input', (event) => {
      const input = event.target instanceof HTMLElement ? event.target.closest<HTMLInputElement>('[data-kit-name-input]') : null
      if (!input) {
        return
      }

      const kitId = input.dataset.kitId
      if (!kitId) {
        return
      }

      this.birthNamingDrafts.set(kitId, input.value)
    })
    this.birthNamingHost.addEventListener('click', (event) => {
      const button = event.target instanceof HTMLElement ? event.target.closest<HTMLButtonElement>('[data-confirm-birth-prompt]') : null
      if (!button) {
        return
      }

      const promptId = button.dataset.birthPromptId
      if (!promptId) {
        return
      }

      const prompt = this.simulation.getSnapshot().birthNamingPrompts.find((candidate) => candidate.id === promptId)
      if (!prompt) {
        this.showToast('That birth naming prompt has already ended.')
        return
      }

      let namedCount = 0
      let firstError: string | null = null

      for (const kitId of prompt.kitIds) {
        const input = this.birthNamingHost.querySelector<HTMLInputElement>(`[data-kit-name-input][data-kit-id="${kitId}"]`)
        const draftName = input?.value ?? this.birthNamingDrafts.get(kitId) ?? ''
        if (draftName.trim().length === 0) {
          continue
        }

        const result = this.simulation.namePendingBirthKit(promptId, kitId, draftName)
        if (result.ok) {
          this.birthNamingDrafts.delete(kitId)
          namedCount += 1
        } else if (!firstError) {
          firstError = result.message
        }
      }

      this.refreshHud()
      this.refreshUi()

      if (namedCount > 0) {
        this.showToast(namedCount === 1 ? 'One kit was named.' : `${namedCount} kits were named.`)
        return
      }

      this.showToast(firstError ?? 'Type at least one kit name before confirming.')
    })
    this.newcomerDecisionHost.addEventListener('click', (event) => {
      const button = event.target instanceof HTMLElement ? event.target.closest<HTMLButtonElement>('[data-newcomer-decision]') : null
      if (!button) {
        return
      }

      const eventId = button.dataset.eventId
      const decision = button.dataset.newcomerDecision as NewcomerJoinDecision | undefined
      if (!eventId || !decision) {
        return
      }

      const activeEvent = this.simulation.getSnapshot().activeWorldEvents.find((candidate) => candidate.id === eventId)
      const newcomerName = activeEvent?.visitorCatId ? this.simulation.getCat(activeEvent.visitorCatId)?.name ?? 'The newcomer' : 'The newcomer'
      const resolved = this.simulation.decideNewcomerJoin(eventId, decision)
      this.showToast(
        resolved
          ? decision === 'accept'
            ? `${this.content.clanName} accepts ${newcomerName}.`
            : `${this.content.clanName} denies ${newcomerName}.`
          : 'That request can no longer be decided.',
      )
      this.refreshHud()
      this.refreshUi()
      this.renderNewcomerDecisionCard()
    })
    for (const tab of Array.from(this.root.querySelectorAll<HTMLButtonElement>('[data-pause-tab]'))) {
      const tabValue = tab.dataset.pauseTab as PauseMenuTab | undefined
      if (!tabValue) {
        continue
      }
      this.pauseMenuTabButtons.set(tabValue, tab)
      tab.addEventListener('click', () => {
        this.setPauseMenuTab(tabValue)
      })
    }
    for (const panel of Array.from(this.root.querySelectorAll<HTMLElement>('[data-pause-panel]'))) {
      const panelValue = panel.dataset.pausePanel as PauseMenuTab | undefined
      if (!panelValue) {
        continue
      }
      this.pauseMenuPanels.set(panelValue, panel)
    }
    this.pauseMenuOpenButton.addEventListener('click', () => {
      this.openPauseMenu()
    })
    this.campOverviewToggleButton.addEventListener('click', () => {
      this.toggleCampOverviewVisibility()
    })
    this.pauseMenuBackdrop.addEventListener('click', () => {
      this.closePauseMenu()
    })
    this.pauseMenuCloseButton.addEventListener('click', () => {
      this.closePauseMenu()
    })
    this.pauseMenuResumeButton.addEventListener('click', () => {
      this.closePauseMenu()
    })
    this.pauseMenuReturnMapButton.addEventListener('click', () => {
      this.requestPauseMenuPrompt('return-map')
    })
    this.pauseMenuLoadButton.addEventListener('click', () => {
      this.requestPauseMenuPrompt('load-save')
    })
    this.pauseMenuConfirmCancelButton.addEventListener('click', () => {
      this.pauseMenuPrompt = null
      this.syncPauseMenu()
    })
    this.pauseMenuConfirmAcceptButton.addEventListener('click', () => {
      void this.confirmPauseMenuPrompt()
    })
    this.pauseMenuDevToggleButton?.addEventListener('click', () => {
      this.toggleDevOptionsVisibility()
    })
    this.root.addEventListener('pointerdown', this.handleUiPointerDown, true)
    window.addEventListener('pointerup', this.handleUiPointerRelease, true)
    window.addEventListener('pointercancel', this.handleUiPointerRelease, true)
    window.addEventListener('blur', this.handleWindowBlur)
    this.panelBody.addEventListener('click', this.handlePanelBodyClick)
    this.selfActionsBlock.addEventListener('click', this.handleSelfActionClick)
    this.queueBlock.addEventListener('click', this.handleQueueClick)
    this.panelBody.addEventListener('click', (event) => {
      const button = event.target instanceof HTMLElement ? event.target.closest<HTMLButtonElement>('[data-predator-formation-order]') : null
      if (!button) {
        return
      }

      const eventId = button.dataset.eventId
      const formationOrder = button.dataset.predatorFormationOrder
      if (!eventId || !formationOrder) {
        return
      }

      const formation = formationOrder === 'auto' ? null : (formationOrder as PredatorRaidFormation)
      const result = this.simulation.setPredatorRaidFormation(eventId, formation)
      this.showToast(result.message)
      this.refreshUi()
    })
    if (IS_TEST_MODE_ENABLED) {
      this.testModeCard = this.mustFind('[data-test-mode-panel]')
      this.testModeStatus = this.mustFind('[data-test-mode-status]')
      this.testModeFpsToggleButton = this.mustFind('[data-test-toggle-fps]')
      this.testModeDecisionLog = this.mustFind('[data-test-decision-log]')
      this.testModeDecisionLogCopyButton = this.mustFind('[data-test-decision-log-copy]')
      this.testModeDecisionLogClearButton = this.mustFind('[data-test-decision-log-clear]')
      for (const button of Array.from(this.testModeCard.querySelectorAll<HTMLButtonElement>('[data-test-event]'))) {
        this.testModeButtons.push(button)
        button.addEventListener('click', () => {
          const kind = button.dataset.testEvent as WorldEventKind | undefined
          if (!kind) {
            return
          }
          this.triggerTestModeWorldEvent(kind)
        })
      }
      for (const button of Array.from(this.testModeCard.querySelectorAll<HTMLButtonElement>('[data-test-lifecycle]'))) {
        this.testModeButtons.push(button)
        button.addEventListener('click', () => {
          const action = button.dataset.testLifecycle as TestModeLifecycleAction | undefined
          if (!action) {
            return
          }
          this.triggerTestModeLifecycleAction(action)
        })
      }
      for (const button of Array.from(this.testModeCard.querySelectorAll<HTMLButtonElement>('[data-test-prey]'))) {
        this.testModeButtons.push(button)
        button.addEventListener('click', () => {
          const action = button.dataset.testPrey as TestModePreyAction | undefined
          if (!action) {
            return
          }
          this.triggerTestModePreyAction(action)
        })
      }
      this.testModeFpsToggleButton.addEventListener('click', () => {
        this.showFpsCounter = !this.showFpsCounter
        this.refreshHud()
        this.refreshTestModePanel(this.simulation.getSnapshot())
      })
      this.testModeDecisionLogCopyButton.addEventListener('click', () => {
        void this.copySelectedCatDecisionLog()
      })
      this.testModeDecisionLogClearButton.addEventListener('click', () => {
        this.clearSelectedCatDecisionLog()
      })
    } else {
      this.testModeCard = null
      this.testModeStatus = null
      this.testModeFpsToggleButton = null
      this.testModeDecisionLog = null
      this.testModeDecisionLogCopyButton = null
      this.testModeDecisionLogClearButton = null
    }
    this.audioStatus = this.mustFind('[data-audio-status]')
    this.audioMasterInput = this.mustFind('[data-audio-master]')
    this.audioAmbientInput = this.mustFind('[data-audio-ambient]')
    this.audioEffectsInput = this.mustFind('[data-audio-effects]')
    this.audioAlertsInput = this.mustFind('[data-audio-alerts]')
    this.audioMasterValue = this.mustFind('[data-audio-master-value]')
    this.audioAmbientValue = this.mustFind('[data-audio-ambient-value]')
    this.audioEffectsValue = this.mustFind('[data-audio-effects-value]')
    this.audioAlertsValue = this.mustFind('[data-audio-alerts-value]')
    this.campOverviewCard = this.mustFind('[data-camp-overview-card]')
    this.campOverviewAuthority = this.mustFind('[data-overview-authority]')
    this.campOverviewMedicine = this.mustFind('[data-overview-medicine]')
    this.campOverviewHardship = this.mustFind('[data-overview-hardship]')
    this.campOverviewResources = this.mustFind('[data-overview-resources]')
    this.campOverviewUrgent = this.mustFind('[data-overview-urgent]')
    this.saveButton = this.mustFind('[data-save-clan]')
    this.audioMuteButton = this.mustFind('[data-audio-mute]')
    this.timeLabel = this.mustFind('[data-time]')
    this.seasonLabel = this.mustFind('[data-season]')
    this.stockLabel = this.mustFind('[data-stock]')
    this.speedLabel = this.mustFind('[data-speed]')
    this.selectionLabel = this.mustFind('[data-selection]')
    this.compassNeedle = this.mustFind('[data-compass-needle]')
    this.compassLabel = this.mustFind('[data-compass-label]')
    this.zoomLabel = this.mustFind('[data-zoom-label]')
    this.fpsRow = this.mustFind('[data-fps-row]')
    this.fpsLabel = this.mustFind('[data-fps]')

    this.audioMasterInput.addEventListener('input', () => {
      this.audio.updateSettings({ masterVolume: Number(this.audioMasterInput.value) / 100 })
      this.syncAudioControls()
    })
    this.audioAmbientInput.addEventListener('input', () => {
      this.audio.updateSettings({ ambientVolume: Number(this.audioAmbientInput.value) / 100 })
      this.syncAudioControls()
    })
    this.audioEffectsInput.addEventListener('input', () => {
      this.audio.updateSettings({ lifeVolume: Number(this.audioEffectsInput.value) / 100 })
      this.syncAudioControls()
    })
    this.audioAlertsInput.addEventListener('input', () => {
      this.audio.updateSettings({ alertsVolume: Number(this.audioAlertsInput.value) / 100 })
      this.syncAudioControls()
    })
    this.audioMuteButton.addEventListener('click', () => {
      const nextMuted = !this.audio.getSettings().muted
      this.audio.updateSettings({ muted: nextMuted })
      this.syncAudioControls()
    })
    this.saveButton.addEventListener('click', () => {
      const result = this.saveProgress()
      this.syncPauseMenu()
      this.showToast(result.message)
    })
    this.syncAudioControls()
    this.syncCampOverviewVisibility()
    this.syncPauseMenu()

    this.catStrip.addEventListener('pointerdown', this.handleCatStripPointerDown)

    for (const tab of TABS) {
      const button = this.mustFind<HTMLButtonElement>(`[data-tab="${tab}"]`)
      button.addEventListener('click', () => {
        this.activeTab = tab
        this.refreshUi()
      })
      this.tabButtons.set(tab, button)
    }

    this.clearQueueButton.addEventListener('click', () => {
      if (!this.selectedCatId) {
        return
      }
      const result = this.simulation.clearQueuedActions(this.selectedCatId)
      this.showToast(result.message)
      this.refreshUi()
    })

    for (const action of this.content.prey.actions) {
      this.huntPreyKinds.set(action.id, action.preyKind)
    }

    this.configureRenderer()
    this.buildScene()
    this.setupInput()
    this.refreshHud()
    this.refreshUi()
    this.renderer.render(this.scene, this.camera)
    if (options.launchNotice) {
      this.showToast(options.launchNotice)
    }
    this.animationFrameHandle = requestAnimationFrame(this.animate)
  }

  private applyInitialCameraPose(resetZoom = false): void {
    const initialPose = this.world.camera.initialCameraPose
    const focus = initialPose?.focus ?? DEFAULT_CAMERA_FOCUS
    this.cameraFocus.set(focus.x, focus.y, focus.z)
    this.cameraYaw = initialPose?.yaw ?? DEFAULT_CAMERA_YAW
    this.cameraPitch = initialPose?.pitch ?? DEFAULT_CAMERA_PITCH
    if (resetZoom) {
      this.cameraZoom = DEFAULT_CAMERA_ZOOM
    }
  }

  public dispose(): void {
    if (this.disposed) {
      return
    }

    this.disposed = true
    this.screenPaused = true
    if (this.animationFrameHandle !== null) {
      cancelAnimationFrame(this.animationFrameHandle)
      this.animationFrameHandle = null
    }

    window.removeEventListener('resize', this.handleResize)
    this.viewportResizeObserver?.disconnect()
    this.viewportResizeObserver = null
    window.removeEventListener('keydown', this.handleKeyDown)
    window.removeEventListener('keyup', this.handleKeyUp)
    window.removeEventListener('pointerup', this.handleUiPointerRelease, true)
    window.removeEventListener('pointercancel', this.handleUiPointerRelease, true)
    window.removeEventListener('blur', this.handleWindowBlur)
    this.root.removeEventListener('pointerdown', this.handleUiPointerDown, true)
    this.canvasListenerAbort.abort()
    try {
      this.audio.dispose()
    } catch (error) {
      console.warn('Audio teardown failed.', error)
    }

    // Textures can outlive this camp (three.js shares one module-level lighting LUT between all
    // renderers, and world modules may share their own). Each renderer registers a 'dispose'
    // listener on every texture it uploads, so a shared texture pins the old renderer, its canvas
    // and through them the entire camp. Disposing the textures drops those listeners.
    const sharedTextures = new Set<Texture>()
    const releaseMaterial = (material: Material): void => {
      const compiled = this.renderer.properties.get(material) as { uniforms?: Record<string, { value?: unknown }> } | undefined
      for (const uniform of Object.values(compiled?.uniforms ?? {})) {
        if (uniform?.value instanceof Texture) {
          sharedTextures.add(uniform.value)
        }
      }
      for (const value of Object.values(material)) {
        if (value instanceof Texture) {
          sharedTextures.add(value)
        }
      }
      material.dispose()
    }

    this.scene.traverse((object) => {
      if (!(object instanceof Mesh)) {
        // Shadow-casting lights own a render target on the GPU.
        ;(object as { shadow?: { dispose?: () => void } }).shadow?.dispose?.()
        return
      }

      object.geometry.dispose()
      if (Array.isArray(object.material)) {
        object.material.forEach(releaseMaterial)
        return
      }

      releaseMaterial(object.material)
    })
    sharedTextures.forEach((texture) => texture.dispose())

    this.renderer.dispose()
    // Browsers cap live WebGL contexts (about 16). Without an explicit loss, switching clans a
    // few times leaves dead camps holding contexts until the oldest one is force-dropped.
    this.renderer.forceContextLoss()
    this.catVisuals.clear()
    this.objectVisuals.clear()
    this.preyVisuals.clear()
    this.fallenMarkerVisuals.clear()
    this.pickables.length = 0
    this.moveSurfaceMeshes.length = 0
    // Detach the canvas on its own so anything still holding it cannot pin the rest of the HUD.
    this.renderer.domElement.remove()
    this.root.innerHTML = ''
  }

  /** Writes markup only when it changed, so idle frames leave the DOM (hover, focus, in-flight clicks) alone. */
  private setMarkup(element: Element, markup: string): boolean {
    if (this.markupCache.get(element) === markup) {
      return false
    }

    this.markupCache.set(element, markup)
    if (markup === '' || element.childNodes.length === 0) {
      element.innerHTML = markup
    } else {
      morphMarkup(element, markup)
    }
    return true
  }

  private readonly handleUiPointerDown = (event: PointerEvent): void => {
    this.uiPointerHeld = event.target !== this.renderer.domElement
  }

  private readonly handleUiPointerRelease = (): void => {
    this.uiPointerHeld = false
  }

  private readonly handleWindowBlur = (): void => {
    // Keys released while the window is unfocused never send keyup; drop them so the camera
    // does not keep drifting when the player comes back.
    this.keyState.clear()
    this.dragMode = null
  }

  private readonly handlePanelBodyClick = (event: MouseEvent): void => {
    const target = event.target instanceof HTMLElement ? event.target : null
    if (!target) {
      return
    }

    const selectButton = target.closest<HTMLElement>('[data-select-cat]')
    if (selectButton && this.panelBody.contains(selectButton)) {
      this.selectCat(selectButton.dataset.selectCat ?? null, true)
      return
    }

    const kindButton = target.closest<HTMLElement>('[data-history-kind-filter]')
    if (kindButton) {
      const nextFilter = kindButton.dataset.historyKindFilter as NotificationHistoryKindFilter | undefined
      if (nextFilter && nextFilter !== this.historyKindFilter) {
        this.historyKindFilter = nextFilter
        this.refreshUi()
      }
      return
    }

    const toneButton = target.closest<HTMLElement>('[data-history-tone-filter]')
    if (toneButton) {
      const nextFilter = toneButton.dataset.historyToneFilter as NotificationHistoryToneFilter | undefined
      if (nextFilter && nextFilter !== this.historyToneFilter) {
        this.historyToneFilter = nextFilter
        this.refreshUi()
      }
      return
    }

    if (target.closest('[data-clear-history]')) {
      this.simulation.clearNotificationHistory()
      this.showToast('Saved notification history cleared.')
      this.refreshUi()
    }
  }

  private readonly handleSelfActionClick = (event: MouseEvent): void => {
    const button = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>('[data-self-index]') : null
    const catId = button?.dataset.selfCatId
    if (!button || !catId) {
      return
    }

    // Re-resolve against live simulation state: the rendered list can be a few frames old.
    const actions = this.simulation.getAvailableSelfActions(catId).slice(0, 5)
    const indexed = actions[Number(button.dataset.selfIndex)]
    const option = indexed && indexed.actionId === button.dataset.selfActionId ? indexed : actions.find((candidate) => candidate.actionId === button.dataset.selfActionId)
    if (!option) {
      this.showToast('That action is no longer available.')
      this.refreshUi()
      return
    }

    const result = this.simulation.queuePlayerAction(catId, option)
    this.showToast(result.message)
    this.refreshUi()
  }

  private readonly handleQueueClick = (event: MouseEvent): void => {
    const button = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>('[data-remove-action]') : null
    const catId = button?.dataset.queueCatId
    const actionId = button?.dataset.removeAction
    if (!button || !catId || !actionId) {
      return
    }

    const result = this.simulation.removeQueuedAction(catId, actionId)
    this.showToast(result.message)
    this.refreshUi()
  }

  private getSurfaceHeight(x: number, z: number): number {
    return this.world.terrain.getSurfaceHeight(x, z)
  }

  private getEdgeRadius(angle: number, radius: number): number {
    return this.world.terrain.getEdgeRadius(angle, radius)
  }

  private isPointInWater(x: number, z: number): boolean {
    return this.world.terrain.isPointInWater(x, z)
  }

  private isRuntimePaused(): boolean {
    return this.screenPaused || this.userPaused
  }

  private hasBlockingDecisionOverlay(): boolean {
    return this.birthNamingPromptSignature !== '' || this.newcomerDecisionMarkup !== ''
  }

  private syncPauseState(): void {
    const runtimePaused = this.isRuntimePaused()
    this.audio.setPaused(runtimePaused)
    this.lastFrame = performance.now()
    this.dragMode = null
    this.dragDistance = 0
    this.keyState.clear()
    this.hideMenu()
    this.syncPauseMenu()

    if (!this.screenPaused) {
      this.handleResize()
      this.refreshHud()
      this.refreshUi()
      this.renderer.render(this.scene, this.camera)
    }
  }

  private setUserPaused(paused: boolean): void {
    if (this.userPaused === paused) {
      return
    }

    this.userPaused = paused
    this.syncPauseState()
  }

  private shouldIgnoreKeyboardShortcutTarget(target: EventTarget | null): boolean {
    if (target instanceof HTMLTextAreaElement) {
      return true
    }

    if (target instanceof HTMLInputElement) {
      return target.type !== 'range'
    }

    return target instanceof HTMLElement && target.isContentEditable
  }

  private refreshLoadableSaveState(): void {
    this.hasLoadableSave = Simulation.hasSavedClanState(this.clanId)
  }

  private openPauseMenu(tab: PauseMenuTab = 'game'): void {
    if (this.screenPaused || this.hasBlockingDecisionOverlay()) {
      return
    }

    if (tab === 'dev' && (!IS_TEST_MODE_ENABLED || !this.devOptionsVisible)) {
      tab = 'game'
    }

    this.pauseMenuPrompt = null
    this.pauseMenuTab = tab
    this.setUserPaused(true)
  }

  private closePauseMenu(): void {
    if (!this.userPaused) {
      return
    }

    this.pauseMenuPrompt = null
    this.setUserPaused(false)
  }

  private setPauseMenuTab(tab: PauseMenuTab): void {
    if (tab === 'dev' && (!IS_TEST_MODE_ENABLED || !this.devOptionsVisible)) {
      return
    }

    this.pauseMenuPrompt = null
    this.pauseMenuTab = tab
    this.syncPauseMenu()
  }

  private toggleDevOptionsVisibility(): void {
    if (!IS_TEST_MODE_ENABLED) {
      return
    }

    this.devOptionsVisible = !this.devOptionsVisible
    this.pauseMenuPrompt = null
    this.pauseMenuTab = this.devOptionsVisible ? 'dev' : 'game'
    this.syncPauseMenu()
  }

  private toggleCampOverviewVisibility(): void {
    this.campOverviewVisible = !this.campOverviewVisible
    this.syncCampOverviewVisibility()
  }

  private requestPauseMenuPrompt(prompt: PauseMenuPrompt): void {
    if (prompt === 'return-map' && !this.onReturnToWorldMap) {
      return
    }

    if (prompt === 'load-save' && (!this.hasLoadableSave || !this.onLoadLatestSave)) {
      return
    }

    this.pauseMenuPrompt = prompt
    this.pauseMenuTab = 'game'
    this.syncPauseMenu()
  }

  private async confirmPauseMenuPrompt(): Promise<void> {
    const prompt = this.pauseMenuPrompt
    if (!prompt) {
      return
    }

    this.pauseMenuPrompt = null
    this.setUserPaused(false)

    if (prompt === 'return-map') {
      await this.onReturnToWorldMap?.()
      return
    }

    if (prompt === 'load-save' && this.hasLoadableSave) {
      await this.onLoadLatestSave?.()
    }
  }

  private syncPauseMenu(): void {
    this.refreshLoadableSaveState()
    const isOpen = this.userPaused && !this.screenPaused
    const isBlocked = this.hasBlockingDecisionOverlay()

    if (this.pauseMenuTab === 'dev' && (!IS_TEST_MODE_ENABLED || !this.devOptionsVisible)) {
      this.pauseMenuTab = 'game'
    }

    this.pauseMenuOverlay.classList.toggle('hidden', !isOpen)
    this.pauseMenuOverlay.setAttribute('aria-hidden', String(!isOpen))
    this.pauseMenuOpenButton.disabled = isBlocked
    this.pauseMenuOpenButton.setAttribute('aria-expanded', String(isOpen))
    this.pauseMenuOpenButton.title = isBlocked ? 'Finish the active camp decision before opening the menu.' : 'Open the pause menu.'

    for (const [tab, button] of this.pauseMenuTabButtons) {
      const hidden = tab === 'dev' && (!IS_TEST_MODE_ENABLED || !this.devOptionsVisible)
      button.hidden = hidden
      button.classList.toggle('active', !hidden && this.pauseMenuTab === tab)
      button.setAttribute('aria-selected', String(!hidden && this.pauseMenuTab === tab))
    }

    for (const [tab, panel] of this.pauseMenuPanels) {
      const visible = tab === this.pauseMenuTab && !(tab === 'dev' && (!IS_TEST_MODE_ENABLED || !this.devOptionsVisible))
      panel.hidden = !visible
    }

    const canLoadLatestSave = this.hasLoadableSave && Boolean(this.onLoadLatestSave)
    this.pauseMenuReturnMapButton.disabled = !this.onReturnToWorldMap
    this.pauseMenuLoadButton.disabled = !canLoadLatestSave
    this.pauseMenuLoadDetail.textContent = canLoadLatestSave
      ? 'Reload the most recent browser save for this clan from this browser.'
      : 'No browser save is available yet. Save this clan to enable loading.'

    if (this.pauseMenuDevToggleButton) {
      this.pauseMenuDevToggleButton.textContent = this.devOptionsVisible ? 'Hide Dev Options' : 'Show Dev Options'
    }

    if (!this.pauseMenuPrompt) {
      this.pauseMenuConfirmSection.classList.add('hidden')
      return
    }

    const confirmConfig =
      this.pauseMenuPrompt === 'return-map'
        ? {
            title: 'Return to World Map?',
            body: `Leave ${this.content.clanName}'s camp view and go back to the territories map. Unsaved progress remains only in memory until you save.`,
            acceptLabel: 'Return to World Map',
          }
        : {
            title: 'Load latest save?',
            body: `Discard any unsaved progress from the current run and reload the latest saved ${this.content.clanName} camp from this browser.`,
            acceptLabel: 'Load Latest Save',
          }

    this.pauseMenuConfirmSection.classList.remove('hidden')
    this.pauseMenuConfirmTitle.textContent = confirmConfig.title
    this.pauseMenuConfirmBody.textContent = confirmConfig.body
    this.pauseMenuConfirmAcceptButton.textContent = confirmConfig.acceptLabel
  }

  private syncCampOverviewVisibility(): void {
    this.campOverviewCard.hidden = !this.campOverviewVisible
    this.campOverviewToggleButton.textContent = this.campOverviewVisible ? 'Hide Overview' : 'Show Overview'
    this.campOverviewToggleButton.setAttribute('aria-expanded', String(this.campOverviewVisible))
    this.campOverviewToggleButton.title = this.campOverviewVisible ? 'Hide the Camp Overview card.' : 'Show the Camp Overview card.'
  }

  /** Launcher seam: persist the open camp through the simulation-owned save path. */
  public saveProgress(): { ok: boolean; message: string } {
    if (this.disposed) {
      return { ok: false, message: `${this.content.clanName} is no longer open.` }
    }

    const result = this.simulation.saveClanState()
    if (!result.ok) {
      return { ok: false, message: result.message }
    }

    // The simulation swallows storage failures (private mode, full quota), so confirm the save
    // can actually be read back before telling the player their camp is safe.
    if (Simulation.getSavedClanStateInfo(this.clanId).status !== 'available') {
      this.hasLoadableSave = false
      return { ok: false, message: `${this.content.clanName} could not be saved: this browser is blocking or has run out of storage.` }
    }

    this.hasLoadableSave = true
    return { ok: true, message: result.message }
  }

  public setPaused(paused: boolean): void {
    this.screenPaused = paused
    if (paused) {
      this.userPaused = false
      this.pauseMenuPrompt = null
    }
    this.syncPauseState()
  }

  private renderShell(): string {
    const campOverviewToggleLabel = this.campOverviewVisible ? 'Hide Overview' : 'Show Overview'
    const campOverviewExpanded = String(this.campOverviewVisible)
    const campOverviewHiddenAttr = this.campOverviewVisible ? '' : ' hidden'
    const devTabButton = IS_TEST_MODE_ENABLED
      ? `
          <button type="button" class="pause-menu-tab" data-pause-tab="dev" role="tab" aria-selected="false" hidden>Dev</button>
        `
      : ''

    const devTabPanel = IS_TEST_MODE_ENABLED
      ? `
          <section class="pause-menu-panel" data-pause-panel="dev" hidden>
            <div class="pause-menu-section-header">
              <div class="eyebrow">Development</div>
              <h3>Debug controls</h3>
              <p>Manual event triggers, lifecycle shortcuts, and diagnostics for development builds only.</p>
            </div>
            <div class="pause-menu-section" data-test-mode-panel>
              <p class="test-mode-status" data-test-mode-status>Manual world-event, prey, and lifecycle triggers for development only.</p>
              <div class="pause-menu-subsection">
                <div class="eyebrow">World Events</div>
                <div class="test-mode-actions">
                  ${this.content.events.testModeEventDescriptors
                    .map(
                      ({ kind, label, severity }) => `
                        <button type="button" class="menu-action test-mode-action" data-test-event="${kind}" data-severity="${severity}">
                          <strong>${label}</strong>
                          <span>${severity} event</span>
                        </button>
                      `,
                    )
                    .join('')}
                </div>
              </div>
              <div class="pause-menu-subsection">
                <div class="eyebrow">Diagnostics</div>
                <div class="test-mode-actions">
                  <button type="button" class="menu-action test-mode-action" data-test-toggle-fps data-severity="minor">
                    <strong>Show FPS Counter</strong>
                    <span>Display live frame rate in the top status card.</span>
                  </button>
                </div>
              </div>
              <div class="pause-menu-subsection">
                <div class="eyebrow">Prey Tuning</div>
                <div class="test-mode-actions">
                  ${TESTABLE_PREY_ACTIONS.map(
                    ({ kind, label, detail, severity }) => `
                      <button type="button" class="menu-action test-mode-action" data-test-prey="${kind}" data-severity="${severity}">
                        <strong>${label}</strong>
                        <span>${detail}</span>
                      </button>
                    `,
                  ).join('')}
                </div>
              </div>
              <div class="pause-menu-subsection">
                <div class="eyebrow">Lifecycle</div>
                <div class="test-mode-actions">
                  ${TESTABLE_LIFECYCLE_ACTIONS.map(
                    ({ kind, label, detail, severity }) => `
                      <button type="button" class="menu-action test-mode-action" data-test-lifecycle="${kind}" data-severity="${severity}">
                        <strong>${label}</strong>
                        <span>${detail}</span>
                      </button>
                    `,
                  ).join('')}
                </div>
              </div>
              <div class="pause-menu-subsection">
                <div class="eyebrow">Cat Decisions</div>
                <div class="test-mode-actions test-mode-actions--compact">
                  <button type="button" class="menu-action test-mode-action" data-test-decision-log-copy data-severity="minor">
                    <strong>Copy Selected Cat Log</strong>
                    <span>Copy the recent decision trace for the currently selected cat.</span>
                  </button>
                  <button type="button" class="menu-action test-mode-action" data-test-decision-log-clear data-severity="minor">
                    <strong>Clear Selected Cat Log</strong>
                    <span>Clear the selected cat's recorded decision and movement trace.</span>
                  </button>
                </div>
                <pre class="test-mode-log" data-test-decision-log>Select a cat to review its recent decision trace.</pre>
              </div>
            </div>
          </section>
        `
      : ''

    return `
      <div class="game-shell">
        <section class="viewport-panel">
          <div class="viewport-hud hud-top">
            <div class="hud-card status-card">
              <div class="status-card-title eyebrow">${escapeHtml(this.content.clanName)} Camp</div>
              <div class="status-card-compass" aria-label="Map compass">
                <div class="mini-compass" aria-hidden="true">
                  <span class="mini-compass__ring"></span>
                  <span class="mini-compass__needle" data-compass-needle></span>
                  <span class="mini-compass__label mini-compass__label--north">N</span>
                  <span class="mini-compass__label mini-compass__label--east">E</span>
                  <span class="mini-compass__label mini-compass__label--south">S</span>
                  <span class="mini-compass__label mini-compass__label--west">W</span>
                </div>
                <div class="status-card-compass-copy">
                  <span>Compass</span>
                  <strong data-compass-label>Up: N</strong>
                  <span class="status-card-compass-meta" data-zoom-label>Zoom 20%</span>
                </div>
              </div>
              <div class="status-row"><span>Time</span><strong data-time>6:30 dawn</strong></div>
              <div class="status-row"><span>Season</span><strong data-season>Moon 1</strong></div>
              <div class="status-row"><span>Stores</span><strong data-stock>Fresh-kill 10 · Herbs 14 · Moss 22</strong></div>
              <div class="status-row"><span>Speed</span><strong data-speed>▶</strong></div>
              <div class="status-row"><span>Selection</span><strong data-selection>None</strong></div>
              <div class="status-row" data-fps-row hidden><span>FPS</span><strong data-fps>60</strong></div>
            </div>
            <div class="hud-top-actions">
              <button
                type="button"
                class="secondary-button overview-toggle-button"
                data-toggle-camp-overview
                aria-controls="camp-overview-card"
                aria-expanded="${campOverviewExpanded}"
              >
                ${campOverviewToggleLabel}
              </button>
              <button type="button" class="secondary-button menu-open-button" data-open-pause-menu aria-haspopup="dialog" aria-controls="pause-menu-overlay" aria-expanded="false">Menu</button>
            </div>
          </div>
          <div class="viewport-canvas"></div>
          <div class="event-alert-stack" data-event-alerts></div>
          <div class="birth-naming-layer" data-birth-naming-host></div>
          <div class="newcomer-decision-layer" data-newcomer-decision-host></div>
          <div class="viewport-hud hud-bottom">
            <div class="portrait-strip" data-cat-strip></div>
            <div class="hud-tools">
              <section id="camp-overview-card" class="hud-card controls-card camp-overview-card" data-camp-overview-card${campOverviewHiddenAttr}>
                <div class="eyebrow">Camp Overview</div>
                <strong>Authority and strain</strong>
                <div class="camp-overview-section" data-overview-authority>Leader, deputy, and medicine-cat authority will appear here.</div>
                <div class="camp-overview-section" data-overview-medicine>Medicine authority will appear here.</div>
                <div class="camp-overview-section" data-overview-hardship>Health pressure will appear here.</div>
                <div class="camp-overview-section" data-overview-resources>Supply strain will appear here.</div>
                <div class="camp-overview-section camp-overview-section-urgent" data-overview-urgent></div>
              </section>
            </div>
          </div>
          <div class="context-menu hidden"></div>
          <div class="toast hidden"></div>
        </section>
        <aside class="side-panel">
          <header class="panel-header">
            <div class="eyebrow" data-panel-mode>The Clan at a glance</div>
            <h2 data-panel-title>Select a cat</h2>
            <p data-panel-summary>Pick a ${this.content.clanName} cat in the scene to inspect relationships, current needs, and a limited queue of directed actions.</p>
          </header>
          <nav class="tab-bar">
            <button type="button" data-tab="identity">Identity</button>
            <button type="button" data-tab="story">Story</button>
            <button type="button" data-tab="personality">Personality</button>
            <button type="button" data-tab="attributes">Attributes</button>
            <button type="button" data-tab="relationships">Relationships</button>
            <button type="button" data-tab="queue">Queue</button>
            <button type="button" data-tab="history">History</button>
          </nav>
          <div class="panel-scroll">
            <section class="panel-section" data-panel-body></section>
            <section class="panel-section queue-section" data-queue-section>
              <div class="section-head">
                <h3>Action Queue</h3>
                <div class="section-tools">
                  <span data-queue-count>0 / 3 queued</span>
                  <button type="button" class="secondary-button" data-clear-queue>Clear</button>
                </div>
              </div>
              <div data-queue-block class="queue-list"></div>
            </section>
            <section class="panel-section" data-self-actions-section>
              <div class="section-head">
                <h3>Quick Self Actions</h3>
                <span>Top autonomous or player-safe actions</span>
              </div>
              <div data-self-actions class="quick-actions"></div>
            </section>
          </div>
        </aside>
        <div id="pause-menu-overlay" class="pause-menu-overlay hidden" data-pause-menu-overlay aria-hidden="true">
          <div class="pause-menu-backdrop" data-pause-menu-backdrop></div>
          <section class="pause-menu-dialog" role="dialog" aria-modal="true" aria-labelledby="pause-menu-title">
            <header class="pause-menu-header">
              <div>
                <div class="eyebrow">Pause Menu</div>
                <h2 id="pause-menu-title">${this.content.clanName}</h2>
                <p>Game is paused. Manage progress, settings, and development tools without leaving camp view.</p>
              </div>
              <button type="button" class="secondary-button pause-menu-close-button" data-close-pause-menu>Return to Game</button>
            </header>
            <div class="pause-menu-layout">
              <nav class="pause-menu-tabs" role="tablist" aria-label="Pause menu sections">
                <button type="button" class="pause-menu-tab active" data-pause-tab="game" role="tab" aria-selected="true">Game</button>
                <button type="button" class="pause-menu-tab" data-pause-tab="settings" role="tab" aria-selected="false">Settings</button>
                ${devTabButton}
              </nav>
              <div class="pause-menu-panels">
                <section class="pause-menu-panel" data-pause-panel="game">
                  <div class="pause-menu-section-header">
                    <div class="eyebrow">Session</div>
                    <h3>Current game</h3>
                    <p>Pause, save, reload, or leave camp view without losing the current scene context.</p>
                  </div>
                  <div class="pause-menu-action-list">
                    <button type="button" class="pause-menu-action" data-pause-resume>
                      <strong>Return to Game</strong>
                      <span>Close this menu and resume the camp simulation.</span>
                    </button>
                    <button type="button" class="pause-menu-action" data-pause-request="world-map">
                      <strong>Return to World Map</strong>
                      <span>Leave camp view and go back to the territories map.</span>
                    </button>
                    <button type="button" class="pause-menu-action" data-save-clan>
                      <strong>Save Clan</strong>
                      <span>Store the current moon, camp state, and active events in this browser.</span>
                    </button>
                    <button type="button" class="pause-menu-action" data-pause-request="load-save">
                      <strong>Load Latest Save</strong>
                      <span data-pause-load-detail>No browser save is available yet. Save this clan to enable loading.</span>
                    </button>
                  </div>
                  ${IS_TEST_MODE_ENABLED ? '<button type="button" class="pause-menu-toggle-button" data-toggle-dev-options>Show Dev Options</button>' : ''}
                  <section class="pause-menu-confirm hidden" data-pause-confirm>
                    <div class="eyebrow">Confirm</div>
                    <h3 data-pause-confirm-title>Return to World Map?</h3>
                    <p data-pause-confirm-body></p>
                    <div class="pause-menu-confirm-actions">
                      <button type="button" class="secondary-button" data-pause-confirm-cancel>Cancel</button>
                      <button type="button" class="secondary-button pause-menu-confirm-accept" data-pause-confirm-accept>Continue</button>
                    </div>
                  </section>
                </section>
                <section class="pause-menu-panel" data-pause-panel="settings" hidden>
                  <div class="pause-menu-section-header">
                    <div class="eyebrow">Settings</div>
                    <h3>Audio and controls</h3>
                    <p>Set how much of the camp you hear, and review the camera and interaction controls.</p>
                  </div>
                  <div class="pause-menu-section">
                    <div class="eyebrow">Audio</div>
                    <p class="audio-status" data-audio-status>Sound arms on the first click or key press inside the camp view.</p>
                    <div class="audio-controls">
                      <label class="audio-control-row">
                        <span>Master <strong data-audio-master-value>80%</strong></span>
                        <input type="range" min="0" max="100" step="1" value="80" data-audio-master>
                      </label>
                      <label class="audio-control-row" title="Wind, wildlife, water, roads and storms of the territory. Quiet by design; calls are occasional.">
                        <span>Ambience <strong data-audio-ambient-value>60%</strong></span>
                        <input type="range" min="0" max="100" step="1" value="60" data-audio-ambient>
                      </label>
                      <label class="audio-control-row" title="Paws, purrs, eating and drinking near where you are looking. Grows louder as you zoom in.">
                        <span>Camp life <strong data-audio-effects-value>60%</strong></span>
                        <input type="range" min="0" max="100" step="1" value="60" data-audio-effects>
                      </label>
                      <label class="audio-control-row" title="Short chimes for raids, births, deaths, ceremonies, sickness and storms. Always audible, wherever the camera is.">
                        <span>Alerts <strong data-audio-alerts-value>80%</strong></span>
                        <input type="range" min="0" max="100" step="1" value="80" data-audio-alerts>
                      </label>
                      <p class="audio-mix-note">Camp sounds come from what is on screen: zoom in to hear the cats, zoom out for quiet. Important events always chime.</p>
                      <button type="button" class="secondary-button audio-mute-button" data-audio-mute>Mute sound</button>
                    </div>
                  </div>
                  <div class="pause-menu-section">
                    <div class="eyebrow">Camera</div>
                    <p>Wheel zooms. Right-drag rotates and tilts. Middle-drag pans. WASD follows the current view. Q and E still snap rotate, and R resets the camera.</p>
                  </div>
                  <div class="pause-menu-section">
                    <div class="eyebrow">Interaction</div>
                    <p>Left-click cats and camp targets to inspect them. Left-click empty ground clears selection. Right-click with a cat selected opens action options for the clicked target or ground.</p>
                  </div>
                  <div class="pause-menu-section">
                    <div class="eyebrow">Simulation pace</div>
                    <p>Press Esc, 0, or P, or use the Menu button to pause. Press 0 or P again to resume, or press 1 for normal speed, 2 for 2x, and 3 for 4x to resume directly to that speed.</p>
                  </div>
                </section>
                ${devTabPanel}
              </div>
            </div>
          </section>
        </div>
      </div>
    `
  }

  private configureRenderer(): void {
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFSoftShadowMap
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(Math.max(this.viewport.clientWidth, 1), Math.max(this.viewport.clientHeight, 1), false)
    this.viewport.append(this.renderer.domElement)
    this.renderer.domElement.className = 'game-canvas'
    this.renderer.domElement.addEventListener('contextmenu', (event: MouseEvent) => event.preventDefault(), {
      signal: this.canvasListenerAbort.signal,
    })

    this.scene.background = this.skyColor

    window.addEventListener('resize', this.handleResize)
    // The viewport also changes size without a window resize (stacked layout, screen switches).
    if (typeof ResizeObserver !== 'undefined') {
      this.viewportResizeObserver = new ResizeObserver(() => {
        if (!this.disposed && !this.screenPaused) {
          this.handleResize()
        }
      })
      this.viewportResizeObserver.observe(this.viewport)
    }
    this.handleResize()
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (this.disposed || this.screenPaused || this.shouldIgnoreKeyboardShortcutTarget(event.target)) {
      return
    }

    // Leave browser/OS chords (Ctrl+R, Ctrl+P, Alt+Left, Cmd+1...) alone.
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return
    }

    const key = event.key.toLowerCase()

    if (event.key === 'Escape') {
      if (event.repeat) {
        return
      }

      if (!this.menu.classList.contains('hidden')) {
        this.hideMenu()
        return
      }

      if (this.userPaused) {
        if (this.pauseMenuPrompt) {
          this.pauseMenuPrompt = null
          this.syncPauseMenu()
          return
        }

        this.closePauseMenu()
        return
      }

      if (this.hasBlockingDecisionOverlay()) {
        return
      }

      this.openPauseMenu()
      return
    }

    if (key === '0' || key === 'p') {
      // A held key auto-repeats; without this the pause menu strobes open and shut.
      if (event.repeat || this.hasBlockingDecisionOverlay()) {
        return
      }

      if (this.userPaused) {
        this.closePauseMenu()
        return
      }

      this.openPauseMenu()
      return
    }

    if (key === '1' || key === '2' || key === '3') {
      if (event.repeat) {
        return
      }

      this.simulation.setSpeedMultiplier(SIMULATION_SPEED_BY_KEY[key])
      if (this.userPaused) {
        this.closePauseMenu()
        return
      }

      this.refreshHud()
      return
    }

    if (this.userPaused) {
      return
    }

    if (event.repeat && (key === 'q' || key === 'e' || key === 'r')) {
      return
    }

    if (key === 'q') {
      this.cameraYaw += Math.PI / 4
      this.updateCameraTransform()
      return
    }
    if (key === 'e') {
      this.cameraYaw -= Math.PI / 4
      this.updateCameraTransform()
      return
    }
    if (key === 'r') {
      this.applyInitialCameraPose(true)
      this.updateCameraTransform()
      this.handleResize()
      return
    }
    if (key.startsWith('arrow') || key === ' ') {
      // Keep arrow-key panning from also scrolling the page in the stacked (narrow) layout.
      event.preventDefault()
    }
    this.keyState.add(key)
  }

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    this.keyState.delete(event.key.toLowerCase())
  }

  private readonly handleResize = (): void => {
    const width = this.viewport.clientWidth
    const height = this.viewport.clientHeight
    if (width < 2 || height < 2) {
      // Hidden behind the world map (display: none). Keep the last good size instead of
      // collapsing the canvas to 1x1 and re-deriving zoom limits from a bogus aspect ratio.
      return
    }

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    // CSS sizes the canvas (100% of its host); only the drawing buffer is resized here.
    this.renderer.setSize(width, height, false)

    const aspect = width / height
    this.syncCameraProjection(aspect)
  }

  private getCameraProjectionRequirements(): {
    maxProjectedX: number
    maxProjectedY: number
    minProjectedDepth: number
    maxProjectedDepth: number
  } {
    this.camera.updateMatrixWorld()

    let maxProjectedX = 0
    let maxProjectedY = 0
    let minProjectedDepth = Number.POSITIVE_INFINITY
    let maxProjectedDepth = 0
    const samplePoint = new Vector3()

    for (let index = 0; index < ISLAND_EDGE_SEGMENTS; index += 1) {
      const angle = (index / ISLAND_EDGE_SEGMENTS) * Math.PI * 2
      const radius = this.getEdgeRadius(angle, this.world.terrain.bottomRadius + this.world.camera.minimumZoomRadiusPadding)
      const x = Math.cos(angle) * radius
      const z = Math.sin(angle) * radius

      for (const y of [SHALLOW_WATER_Y, LAND_SURFACE_Y, LAND_SURFACE_Y + 3.8]) {
        samplePoint.set(x, y, z).applyMatrix4(this.camera.matrixWorldInverse)
        maxProjectedX = Math.max(maxProjectedX, Math.abs(samplePoint.x))
        maxProjectedY = Math.max(maxProjectedY, Math.abs(samplePoint.y))
        minProjectedDepth = Math.min(minProjectedDepth, -samplePoint.z)
        maxProjectedDepth = Math.max(maxProjectedDepth, -samplePoint.z)
      }
    }

    for (const landform of this.world.terrain.stripLandforms ?? []) {
      const xSegments = 36
      for (let index = 0; index <= xSegments; index += 1) {
        const xBlend = index / xSegments
        const x = MathUtils.lerp(landform.minX, landform.maxX, xBlend)
        const southEdgeZ = landform.getSouthEdgeZ(x)
        const northEdgeZ = landform.getNorthEdgeZ(x)

        for (const z of [southEdgeZ, MathUtils.lerp(southEdgeZ, northEdgeZ, 0.5), northEdgeZ]) {
          for (const y of [SHALLOW_WATER_Y, this.getSurfaceHeight(x, z), LAND_SURFACE_Y + 3.8]) {
            samplePoint.set(x, y, z).applyMatrix4(this.camera.matrixWorldInverse)
            maxProjectedX = Math.max(maxProjectedX, Math.abs(samplePoint.x))
            maxProjectedY = Math.max(maxProjectedY, Math.abs(samplePoint.y))
            minProjectedDepth = Math.min(minProjectedDepth, -samplePoint.z)
            maxProjectedDepth = Math.max(maxProjectedDepth, -samplePoint.z)
          }
        }
      }
    }

    const sampleSupportPlaneDepth = (span: number, y: number): void => {
      if (span <= 0) {
        return
      }

      const halfSpan = span * 0.5
      for (const [x, z] of [
        [-halfSpan, -halfSpan],
        [-halfSpan, halfSpan],
        [halfSpan, -halfSpan],
        [halfSpan, halfSpan],
      ]) {
        samplePoint.set(x, y, z).applyMatrix4(this.camera.matrixWorldInverse)
        minProjectedDepth = Math.min(minProjectedDepth, -samplePoint.z)
        maxProjectedDepth = Math.max(maxProjectedDepth, -samplePoint.z)
      }
    }

    if (this.world.terrain.renderWaterPlane !== false) {
      sampleSupportPlaneDepth(this.waterPlaneSpan, SHALLOW_WATER_Y)
    }
    sampleSupportPlaneDepth(this.worldBaseSpan, this.worldBaseY)

    return { maxProjectedX, maxProjectedY, minProjectedDepth, maxProjectedDepth }
  }

  private getMinimumCameraZoomForRequirements(
    requirements: { maxProjectedX: number; maxProjectedY: number; maxProjectedDepth: number },
    aspect: number,
  ): number {
    const requiredHalfHeight = Math.max(requirements.maxProjectedY, requirements.maxProjectedX / Math.max(aspect, 0.0001)) * 1.08
    if (requiredHalfHeight <= 0.0001) {
      return BASE_MIN_CAMERA_ZOOM
    }

    return Math.max(BASE_MIN_CAMERA_ZOOM, 12 / requiredHalfHeight)
  }

  private syncCameraProjection(aspect = this.viewport.clientWidth / Math.max(this.viewport.clientHeight, 1)): void {
    const requirements = this.getCameraProjectionRequirements()
    this.minimumCameraZoom = this.getMinimumCameraZoomForRequirements(requirements, aspect)
    this.cameraZoom = MathUtils.clamp(this.cameraZoom, this.minimumCameraZoom, Math.max(this.minimumCameraZoom, MAX_CAMERA_ZOOM))
    const viewSize = 12 / this.cameraZoom
    this.camera.left = -viewSize * aspect
    this.camera.right = viewSize * aspect
    this.camera.top = viewSize
    this.camera.bottom = -viewSize
    this.camera.near = Math.min(ORTHOGRAPHIC_CAMERA_NEAR, requirements.minProjectedDepth - ORTHOGRAPHIC_CAMERA_DEPTH_PADDING)
    this.camera.far = Math.max(ORTHOGRAPHIC_CAMERA_FAR, requirements.maxProjectedDepth + ORTHOGRAPHIC_CAMERA_DEPTH_PADDING)
    this.camera.updateProjectionMatrix()
    // Offset units are fractions of the depth range, which changes with the view. Keep the lift at a
    // few hundredths of a world unit so banks beat the ground beneath them, and water
    // beats a stream bed lying level with it, without either covering a nest.
    const depthUnitsPerWorldUnit = 2 ** 24 / Math.max(1, this.camera.far - this.camera.near)
    if (this.waterBankMaterial) {
      this.waterBankMaterial.polygonOffsetUnits = -0.07 * depthUnitsPerWorldUnit
    }
    this.waterMaterial.polygonOffsetUnits = -0.13 * depthUnitsPerWorldUnit
  }

  private getMinimumCameraZoom(aspect = this.viewport.clientWidth / Math.max(this.viewport.clientHeight, 1)): number {
    return this.getMinimumCameraZoomForRequirements(this.getCameraProjectionRequirements(), aspect)
  }

  private buildScene(): void {
    this.scene.add(this.ambientLight)
    this.scene.add(this.skyFill)

    const shadowExtent = Math.ceil(this.world.terrain.bottomRadius * this.world.camera.shadowExtentMultiplier)
    const waterSpan = Math.ceil(this.world.terrain.bottomRadius * this.world.camera.waterSpanMultiplier)
    const worldBaseSpan = waterSpan * WORLD_BASE_SPAN_MULTIPLIER
    const worldBaseColor = this.world.terrain.worldBaseColor ?? 0x3a3844
    this.worldBaseY = this.world.terrain.worldBaseY ?? SHALLOW_WATER_Y - 0.22
    this.waterPlaneSpan = waterSpan
    this.worldBaseSpan = worldBaseSpan

    this.sunLight.position.set(18, 26, 10)
    this.sunLight.castShadow = true
    this.sunLight.shadow.mapSize.width = 2048
    this.sunLight.shadow.mapSize.height = 2048
    this.sunLight.shadow.camera.near = 1
    this.sunLight.shadow.camera.far = shadowExtent * 2.2
    this.sunLight.shadow.camera.left = -shadowExtent
    this.sunLight.shadow.camera.right = shadowExtent
    this.sunLight.shadow.camera.top = shadowExtent
    this.sunLight.shadow.camera.bottom = -shadowExtent
    this.sunLight.shadow.bias = -0.0004
    this.scene.add(this.sunLight)

    this.moonLight.position.set(-16, 18, -14)
    this.moonLight.castShadow = true
    this.moonLight.shadow.mapSize.width = 1024
    this.moonLight.shadow.mapSize.height = 1024
    this.moonLight.shadow.camera.near = 1
    this.moonLight.shadow.camera.far = shadowExtent * 2.1
    this.moonLight.shadow.camera.left = -shadowExtent
    this.moonLight.shadow.camera.right = shadowExtent
    this.moonLight.shadow.camera.top = shadowExtent
    this.moonLight.shadow.camera.bottom = -shadowExtent
    this.moonLight.shadow.bias = -0.00035
    this.scene.add(this.moonLight)

    this.lightningLight.position.set(-8, 26, 10)
    this.lightningLight.castShadow = false
    this.scene.add(this.lightningLight)

    const worldBase = new Mesh(
      new PlaneGeometry(worldBaseSpan, worldBaseSpan, 1, 1),
      new MeshStandardMaterial({ color: worldBaseColor, roughness: 1, metalness: 0, flatShading: false }),
    )
    worldBase.rotation.x = -Math.PI / 2
    worldBase.position.y = this.worldBaseY
    worldBase.receiveShadow = true
    this.scene.add(worldBase)

    if (this.world.terrain.renderWaterPlane !== false) {
      const water = new Mesh(
        new PlaneGeometry(waterSpan, waterSpan, 1, 1),
        this.waterMaterial,
      )
      water.rotation.x = -Math.PI / 2
      water.receiveShadow = true
      this.scene.add(water)
    }

    if (this.world.terrain.renderBaseTerrainShell !== false) {
      const island = new Mesh(
        createIslandGeometry(this.world.terrain.topRadius, this.world.terrain.bottomRadius, 2.1, this.world.terrain),
        new MeshStandardMaterial({ color: 0x7f8d5f, roughness: 1, flatShading: true }),
      )
      island.position.y = 1
      island.receiveShadow = true
      island.castShadow = true
      this.scene.add(island)
    }

    if (this.world.terrain.renderTerrainCap !== false) {
      const islandTop = new Mesh(
        createIslandGeometry(
          this.world.terrain.topRadius - this.world.terrain.topInset,
          this.world.terrain.topRadius - this.world.terrain.topCapOffset,
          0.28,
          this.world.terrain,
        ),
        new MeshStandardMaterial({ color: 0x99a468, roughness: 0.95, flatShading: true }),
      )
      islandTop.position.y = 2.06
      islandTop.receiveShadow = true
      this.moveSurfaceMeshes.push(islandTop)
      this.scene.add(islandTop)
    }

    for (const landform of this.world.terrain.stripLandforms ?? []) {
      const stripMesh = new Mesh(
        createStripLandformGeometry(landform, this.world.terrain),
        new MeshStandardMaterial({ color: landform.surfaceColor ?? 0x93a167, roughness: 0.98, flatShading: false, vertexColors: true }),
      )
      stripMesh.receiveShadow = true
      stripMesh.castShadow = true
      this.moveSurfaceMeshes.push(stripMesh)
      this.scene.add(stripMesh)

      if (landform.renderSouthShoreline === false) {
        continue
      }

      const stripShoreline = new Mesh(
        createStripSouthShorelineGeometry(landform, this.world.terrain),
        new MeshStandardMaterial({ color: 0xc6b089, roughness: 0.98, flatShading: false }),
      )
      stripShoreline.receiveShadow = true
      this.moveSurfaceMeshes.push(stripShoreline)
      this.scene.add(stripShoreline)
    }

    // Banks and water follow the ground on a different grid. The ground mesh is sunk beneath them
    // (see createStripLandformGeometry); the offset covers what is left at a bank's outer edge.
    const authoredWaterBankMaterial = new MeshStandardMaterial({
      color: new Color(0xc8af86).lerp(new Color(this.world.terrain.stripLandforms?.[0]?.surfaceColor ?? 0xc8af86), 0.35),
      roughness: 0.98,
      flatShading: false,
      polygonOffset: true,
      polygonOffsetFactor: 0,
    })
    this.waterBankMaterial = authoredWaterBankMaterial
    if ((this.world.terrain.waterFeatures?.length ?? 0) > 0) {
      this.waterMaterial.polygonOffset = true
    }
    for (const feature of this.world.terrain.waterFeatures ?? []) {
      const bankGeometry =
        feature.kind === 'stream'
          ? createStreamWaterFeatureGeometry(feature, feature.bankHalfWidth, (x, z) => this.world.terrain.getSurfaceHeight(x, z) + 0.05, true, feature.halfWidth)
          : createPoolWaterFeatureGeometry(feature, feature.bankRadiusX, feature.bankRadiusZ, (x, z) => this.world.terrain.getSurfaceHeight(x, z) + 0.05, true)
      const waterGeometry =
        feature.kind === 'stream'
          ? createStreamWaterFeatureGeometry(feature, feature.halfWidth, () => feature.waterY)
          : createPoolWaterFeatureGeometry(feature, feature.radiusX, feature.radiusZ, () => feature.waterY)

      const bankMesh = new Mesh(bankGeometry, authoredWaterBankMaterial)
      bankMesh.receiveShadow = true
      bankMesh.castShadow = true
      this.moveSurfaceMeshes.push(bankMesh)
      this.scene.add(bankMesh)

      const waterMesh = new Mesh(waterGeometry, this.waterMaterial)
      waterMesh.receiveShadow = true
      this.moveSurfaceMeshes.push(waterMesh)
      this.scene.add(waterMesh)
    }

    if (this.world.terrain.renderShorelineBank !== false) {
      const shorelineBank = new Mesh(
        createShorelineBankGeometry(this.world.terrain),
        new MeshStandardMaterial({ color: 0xb9a173, roughness: 0.98, flatShading: false }),
      )
      shorelineBank.receiveShadow = true
      this.moveSurfaceMeshes.push(shorelineBank)
      this.scene.add(shorelineBank)
    }

    if (this.world.terrain.renderShorelineLap !== false) {
      this.shorelineLapMesh = new Mesh(createShorelineLapGeometry(performance.now(), this.world.terrain), this.shorelineLapMaterial)
      this.shorelineLapMesh.receiveShadow = true
      this.scene.add(this.shorelineLapMesh)
    }

    // Only the island camp uses the hand-authored RiverClan wear layout.
    const derivedWear = this.world.terrain.renderWaterPlane === false ? deriveCampWearPatches(this.simulation.getSnapshot().objects) : null
    activeCampWearPatches = derivedWear?.patches ?? CAMP_WEAR_PATCHES
    activeCampWearCenter = derivedWear?.center ?? { x: 0, z: 0 }
    const campWear = createCampWearGroup(this.world.terrain)
    this.scene.add(campWear)
    const vegetationStyle = this.world.terrain.proceduralVegetationStyle ?? 'shoreline'
    if (vegetationStyle === 'shoreline') {
      const islandVegetation = bakeStaticGroup(createIslandVegetationGroup(this.world.terrain))
      this.scene.add(islandVegetation)
    } else if (vegetationStyle === 'forest') {
      const forestVegetation = bakeStaticGroup(createForestVegetationGroup(this.world.terrain))
      this.scene.add(forestVegetation)
    } else if (vegetationStyle === 'moor') {
      const moorVegetation = bakeStaticGroup(createMoorVegetationGroup(this.world.terrain))
      this.scene.add(moorVegetation)
    }
    this.cliffWalls = new CliffWalls(this.world.terrain)
    this.scene.add(this.cliffWalls.root)
    this.createThunderstormVisuals()

    this.applyTimeOfDayLighting(this.simulation.getSnapshot().timeOfDay)

    for (const object of this.simulation.getSnapshot().objects) {
      const visual = this.createObjectVisual(object)
      this.objectVisuals.set(object.id, visual)
      this.scene.add(visual.root)
      this.registerPickable(visual.root, { type: 'object', id: object.id })
    }

    for (const prey of this.simulation.getSnapshot().prey) {
      const visual = this.createPreyVisual(prey)
      this.preyVisuals.set(prey.id, visual)
      this.scene.add(visual.root)
      this.registerPickable(visual.root, { type: 'prey', id: prey.id })
    }

    for (const cat of this.simulation.getSnapshot().cats) {
      const visual = this.createCatVisual(cat)
      this.catVisuals.set(cat.id, visual)
      this.scene.add(visual.root)
      this.registerPickable(visual.root, { type: 'cat', id: cat.id })
    }

    this.updateCameraTransform()
  }

  private createThunderstormVisuals(): void {
    const stormRainGroup = new Group()
    const stormRainMaterial = new MeshStandardMaterial({
      color: THUNDERSTORM_RAIN_COLOR,
      roughness: 0.08,
      metalness: 0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
    stormRainMaterial.emissive.setHex(0x506170)
    stormRainMaterial.emissiveIntensity = 0.22

    const rainGeometry = new BoxGeometry(0.08, 2.35, 0.08)

    for (let index = 0; index < THUNDERSTORM_RAIN_DROP_COUNT; index += 1) {
      const mesh = new Mesh(rainGeometry, stormRainMaterial)
      mesh.castShadow = false
      mesh.receiveShadow = false
      stormRainGroup.add(mesh)

      const drop: ThunderstormRainDrop = {
        mesh,
        speed: 10.2 + Math.random() * 5.8,
        driftX: -0.42 + Math.random() * 0.22,
        driftZ: -0.08 + Math.random() * 0.16,
        swayPhase: Math.random() * Math.PI * 2,
      }
      this.stormRainDrops.push(drop)
      this.resetThunderstormRainDrop(drop, true)
    }

    stormRainGroup.visible = false
    this.stormRainGroup = stormRainGroup
    this.stormRainMaterial = stormRainMaterial
    this.scene.add(stormRainGroup)
  }

  private resetThunderstormRainDrop(drop: ThunderstormRainDrop, randomizeHeight: boolean): void {
    drop.mesh.position.set(
      (Math.random() - 0.5) * this.thunderstormRainSpan,
      randomizeHeight ? MathUtils.lerp(THUNDERSTORM_RAIN_BOTTOM, THUNDERSTORM_RAIN_TOP, Math.random()) : THUNDERSTORM_RAIN_TOP,
      (Math.random() - 0.5) * this.thunderstormRainSpan,
    )
    drop.mesh.rotation.set(0.05 + drop.driftZ * 0.08, 0, -0.42 + drop.driftX * 0.14)
    const stretch = 1.05 + Math.random() * 1.25
    // Thicker when the view is wide, so a drop does not shrink to nothing when zoomed out.
    const thickness = 1.15 * MathUtils.clamp(this.thunderstormRainSpan / THUNDERSTORM_RAIN_REFERENCE_SPAN, 1, 3.5)
    drop.mesh.scale.set(thickness, stretch, thickness)
  }

  private getThunderstormTargetIntensity(event: ActiveWorldEvent | null): number {
    if (!event) {
      return 0
    }

    const fadeIn = MathUtils.clamp(event.elapsedMs / 7000, 0, 1)
    const fadeOut = MathUtils.clamp((event.durationMs - event.elapsedMs) / 6500, 0, 1)
    return Math.min(1, Math.min(fadeIn, fadeOut) * 1.05)
  }

  private updateThunderstorm(now: number, deltaMs: number, snapshot: SimulationSnapshot): void {
    const thunderstorm = snapshot.activeWorldEvents.find((event) => event.kind === 'thunderstorm') ?? null
    const deltaSeconds = Math.max(0.001, deltaMs / 1000)
    const targetIntensity = this.getThunderstormTargetIntensity(thunderstorm)
    const blend = 1 - Math.exp(-deltaSeconds * (thunderstorm ? 2.4 : 3.6))

    this.thunderstormIntensity = MathUtils.lerp(this.thunderstormIntensity, targetIntensity, blend)
    this.thunderstormLightningStrength *= Math.exp(-deltaSeconds * 9.5)

    if (thunderstorm) {
      this.thunderstormLightningCooldownMs = Math.max(0, this.thunderstormLightningCooldownMs - deltaMs)
      if (
        this.thunderstormLightningCooldownMs <= 0 &&
        this.thunderstormIntensity > 0.28 &&
        Math.random() < deltaSeconds * (0.22 + this.thunderstormIntensity * 0.18)
      ) {
        this.thunderstormLightningStrength = Math.min(
          1.18,
          Math.max(this.thunderstormLightningStrength, 0.72 + Math.random() * 0.45),
        )
        this.thunderstormLightningCooldownMs = 1900 + Math.random() * 5200
      }
    } else {
      this.thunderstormLightningCooldownMs = 1200
    }

    if (!this.stormRainGroup || !this.stormRainMaterial) {
      return
    }

    this.stormRainGroup.position.set(this.cameraFocus.x, 0, this.cameraFocus.z)
    this.thunderstormRainSpan = MathUtils.clamp(
      (this.camera.right - this.camera.left) * THUNDERSTORM_RAIN_VIEW_MARGIN,
      THUNDERSTORM_RAIN_MIN_SPAN,
      this.thunderstormRainMaxSpan,
    )
    this.stormRainGroup.visible = this.thunderstormIntensity > 0.025
    this.stormRainMaterial.opacity = MathUtils.clamp(
      0.08 + this.thunderstormIntensity * 0.46 + this.thunderstormLightningStrength * 0.06,
      0,
      0.62,
    )
    this.stormRainMaterial.emissiveIntensity = 0.22 + this.thunderstormIntensity * 0.32 + this.thunderstormLightningStrength * 0.52

    if (!this.stormRainGroup.visible) {
      return
    }

    const fallScale = 0.8 + this.thunderstormIntensity * 0.7
    const lateralScale = 1.3 + this.thunderstormIntensity * 0.4
    for (const drop of this.stormRainDrops) {
      const sway = Math.sin(now * THUNDERSTORM_RAIN_SWAY_SPEED + drop.swayPhase) * 0.18
      drop.mesh.position.x += (drop.driftX + sway * 0.08) * deltaSeconds * lateralScale
      drop.mesh.position.z += (drop.driftZ + sway * 0.02) * deltaSeconds * lateralScale
      drop.mesh.position.y -= drop.speed * fallScale * deltaSeconds

      if (
        drop.mesh.position.y < THUNDERSTORM_RAIN_BOTTOM ||
        Math.abs(drop.mesh.position.x) > this.thunderstormRainSpan * 0.58 ||
        Math.abs(drop.mesh.position.z) > this.thunderstormRainSpan * 0.58
      ) {
        this.resetThunderstormRainDrop(drop, false)
      }
    }
  }
  private createDefaultTreeBody(group: Group): Mesh {
    const trunk = new Mesh(
      new CylinderGeometry(0.22, 0.34, 3.2, 7),
      new MeshStandardMaterial({ color: 0x6c5339, roughness: 1 }),
    )
    trunk.position.y = 1.8
    trunk.castShadow = true
    group.add(trunk)

    const canopy = new Mesh(
      new SphereGeometry(1.5, 12, 10),
      new MeshStandardMaterial({ color: 0x7d9b56, roughness: 1, flatShading: true }),
    )
    canopy.position.set(0, 3.5, 0)
    canopy.castShadow = true
    group.add(canopy)

    return trunk
  }

  private createPineTreeBody(group: Group): Mesh {
    const trunkMaterial = new MeshStandardMaterial({ color: 0x654c35, roughness: 1, flatShading: true })
    const canopyMaterial = new MeshStandardMaterial({ color: 0x5f7f45, roughness: 1, flatShading: true })
    const trunk = new Mesh(new CylinderGeometry(0.18, 0.32, 5.4, 8), trunkMaterial)
    trunk.position.y = 2.7
    trunk.castShadow = true
    group.add(trunk)

    const rootFlare = new Mesh(new CylinderGeometry(0.34, 0.42, 0.5, 8), trunkMaterial)
    rootFlare.position.y = 0.25
    rootFlare.castShadow = true
    group.add(rootFlare)

    for (const [y, radius, height, scaleX, scaleZ] of [
      [4.2, 1.36, 2.1, 1.06, 1],
      [5.15, 1.08, 1.8, 0.94, 0.9],
      [5.96, 0.78, 1.4, 0.82, 0.78],
    ] as Array<[number, number, number, number, number]>) {
      const tier = new Mesh(new ConeGeometry(radius, height, 8), canopyMaterial)
      tier.position.y = y
      tier.scale.set(scaleX, 1, scaleZ)
      tier.castShadow = true
      group.add(tier)
    }

    return trunk
  }

  private createGorseBushBody(group: Group): Mesh {
    const stemMaterial = new MeshStandardMaterial({ color: 0x5b4a30, roughness: 1, flatShading: true })
    const gorseMaterial = new MeshStandardMaterial({ color: 0x445234, roughness: 1, flatShading: true })
    const gorseShadeMaterial = new MeshStandardMaterial({ color: 0x39462c, roughness: 1, flatShading: true })
    const bloomMaterial = new MeshStandardMaterial({ color: 0xd9b73a, roughness: 0.9, flatShading: true })

    const core = new Mesh(new SphereGeometry(0.92, 10, 8), gorseMaterial)
    core.scale.set(1.28, 0.78, 1.14)
    core.position.y = 0.62
    core.castShadow = true
    group.add(core)

    for (const [x, y, z, scaleX, scaleY, scaleZ, shaded] of [
      [-0.86, 0.5, 0.34, 0.78, 0.6, 0.7, 1],
      [0.9, 0.46, -0.28, 0.82, 0.56, 0.74, 0],
      [0.22, 0.56, 0.84, 0.7, 0.52, 0.62, 1],
      [-0.34, 0.5, -0.82, 0.72, 0.54, 0.64, 0],
      [0.05, 1.06, -0.02, 0.84, 0.62, 0.76, 0],
    ] as Array<[number, number, number, number, number, number, number]>) {
      const lobe = new Mesh(new SphereGeometry(0.72, 9, 7), shaded ? gorseShadeMaterial : gorseMaterial)
      lobe.position.set(x, y, z)
      lobe.scale.set(scaleX, scaleY, scaleZ)
      lobe.castShadow = true
      group.add(lobe)
    }

    for (const [x, y, z, rotX, rotZ] of [
      [-0.5, 0.34, 0.5, 0.42, 0.52],
      [0.62, 0.3, 0.42, 0.36, -0.48],
      [0.44, 0.32, -0.58, -0.4, -0.36],
      [-0.6, 0.3, -0.44, -0.34, 0.44],
    ] as Array<[number, number, number, number, number]>) {
      const stem = new Mesh(new CylinderGeometry(0.028, 0.05, 0.66, 5), stemMaterial)
      stem.position.set(x, y, z)
      stem.rotation.x = rotX
      stem.rotation.z = rotZ
      stem.castShadow = true
      group.add(stem)
    }

    for (const [x, y, z] of [
      [-0.78, 0.98, 0.46],
      [0.92, 0.9, 0.18],
      [0.3, 1.34, -0.4],
      [-0.42, 1.18, -0.72],
      [0.62, 1.16, 0.72],
      [-1.12, 0.72, -0.2],
      [0.06, 1.52, 0.3],
    ] as Array<[number, number, number]>) {
      const bloom = new Mesh(new SphereGeometry(0.085, 6, 5), bloomMaterial)
      bloom.position.set(x, y, z)
      bloom.scale.set(1, 0.72, 1)
      group.add(bloom)
    }

    return core
  }

  private createHeatherClumpBody(group: Group): Mesh {
    const heatherMaterial = new MeshStandardMaterial({ color: 0x6d5b74, roughness: 1, flatShading: true })
    const heatherDeepMaterial = new MeshStandardMaterial({ color: 0x5c4c66, roughness: 1, flatShading: true })
    const grassMaterial = new MeshStandardMaterial({ color: 0x6f7a4c, roughness: 1, flatShading: true })

    const core = new Mesh(new SphereGeometry(0.7, 9, 7), heatherMaterial)
    core.scale.set(1.32, 0.5, 1.16)
    core.position.y = 0.3
    core.castShadow = true
    group.add(core)

    for (const [x, y, z, scaleX, scaleY, scaleZ, deep] of [
      [-0.66, 0.24, 0.3, 0.86, 0.48, 0.78, 1],
      [0.7, 0.22, -0.24, 0.9, 0.44, 0.8, 0],
      [0.2, 0.26, 0.66, 0.74, 0.42, 0.68, 1],
      [-0.3, 0.22, -0.62, 0.78, 0.4, 0.7, 0],
    ] as Array<[number, number, number, number, number, number, number]>) {
      const tuft = new Mesh(new SphereGeometry(0.56, 8, 6), deep ? heatherDeepMaterial : heatherMaterial)
      tuft.position.set(x, y, z)
      tuft.scale.set(scaleX, scaleY, scaleZ)
      tuft.castShadow = true
      group.add(tuft)
    }

    for (const [x, z, rotZ] of [
      [-0.84, 0.5, 0.3],
      [0.9, 0.34, -0.26],
      [0.5, -0.7, -0.18],
      [-0.56, -0.66, 0.22],
    ] as Array<[number, number, number]>) {
      const blade = new Mesh(new ConeGeometry(0.05, 0.52, 4), grassMaterial)
      blade.position.set(x, 0.3, z)
      blade.rotation.z = rotZ
      blade.castShadow = true
      group.add(blade)
    }

    return core
  }

  private createOakGiantTreeBody(group: Group): Mesh {
    const trunkMaterial = new MeshStandardMaterial({ color: 0x6a5037, roughness: 1, flatShading: true })
    const branchMaterial = new MeshStandardMaterial({ color: 0x5a4330, roughness: 1, flatShading: true })
    const canopyMaterial = new MeshStandardMaterial({ color: 0x6f8750, roughness: 1, flatShading: true })

    const trunk = new Mesh(new CylinderGeometry(0.34, 0.52, 5.4, 8), trunkMaterial)
    trunk.position.set(0, 2.7, 0)
    trunk.castShadow = true
    group.add(trunk)

    const rootFlare = new Mesh(new CylinderGeometry(0.56, 0.72, 0.76, 8), trunkMaterial)
    rootFlare.position.y = 0.38
    rootFlare.castShadow = true
    group.add(rootFlare)

    for (const [x, y, z, rotZ, rotX, length] of [
      [-0.72, 3.66, 0.08, 0.96, 0.18, 2.2],
      [0.88, 3.94, -0.18, -1.04, -0.14, 2.34],
      [0.16, 4.28, 0.74, -0.28, 0.82, 1.72],
      [-0.2, 4.12, -0.78, 0.3, -0.74, 1.62],
    ] as Array<[number, number, number, number, number, number]>) {
      const branch = new Mesh(new CylinderGeometry(0.08, 0.13, length, 6), branchMaterial)
      branch.position.set(x, y, z)
      branch.rotation.z = rotZ
      branch.rotation.x = rotX
      branch.castShadow = true
      group.add(branch)
    }

    for (const [x, y, z, scaleX, scaleY, scaleZ] of [
      [0, 5.36, 0.08, 2.5, 1.38, 2.26],
      [-1.26, 4.9, 0.18, 1.56, 1.02, 1.38],
      [1.38, 4.8, -0.06, 1.58, 1, 1.44],
      [0.14, 5.92, 0.48, 1.74, 0.96, 1.54],
    ] as Array<[number, number, number, number, number, number]>) {
      const canopy = new Mesh(new SphereGeometry(1.1, 12, 10), canopyMaterial)
      canopy.position.set(x, y, z)
      canopy.scale.set(scaleX, scaleY, scaleZ)
      canopy.castShadow = true
      group.add(canopy)
    }

    return trunk
  }

  private createSycamoreTreeBody(group: Group): Mesh {
    const trunkMaterial = new MeshStandardMaterial({ color: 0x7b6244, roughness: 1, flatShading: true })
    const branchMaterial = new MeshStandardMaterial({ color: 0x6a5339, roughness: 1, flatShading: true })
    const canopyMaterial = new MeshStandardMaterial({ color: 0x789357, roughness: 1, flatShading: true })

    const trunk = new Mesh(new CylinderGeometry(0.42, 0.62, 5.9, 9), trunkMaterial)
    trunk.position.set(0, 2.95, 0)
    trunk.castShadow = true
    group.add(trunk)

    for (const [x, z, rotY] of [
      [-0.34, 0.38, -0.36],
      [0.42, 0.18, 0.28],
      [0.12, -0.46, 0.92],
    ] as Array<[number, number, number]>) {
      const root = new Mesh(new CylinderGeometry(0.08, 0.18, 1.28, 6), trunkMaterial)
      root.position.set(x, 0.42, z)
      root.rotation.z = Math.PI / 2.85
      root.rotation.y = rotY
      root.castShadow = true
      group.add(root)
    }

    for (const [x, y, z, rotZ, rotX, length] of [
      [-0.94, 4.18, 0.12, 0.94, 0.16, 2.5],
      [1.02, 4.34, -0.18, -0.98, -0.18, 2.62],
      [0.12, 4.78, 0.92, -0.22, 0.86, 2.08],
      [-0.1, 4.62, -0.9, 0.24, -0.82, 1.96],
    ] as Array<[number, number, number, number, number, number]>) {
      const branch = new Mesh(new CylinderGeometry(0.09, 0.15, length, 6), branchMaterial)
      branch.position.set(x, y, z)
      branch.rotation.z = rotZ
      branch.rotation.x = rotX
      branch.castShadow = true
      group.add(branch)
    }

    for (const [x, y, z, scaleX, scaleY, scaleZ] of [
      [0, 5.6, 0.12, 2.72, 1.34, 2.54],
      [-1.42, 5.22, 0.26, 1.7, 0.98, 1.62],
      [1.56, 5.12, -0.12, 1.78, 1, 1.7],
      [0.18, 6.16, 0.66, 1.92, 0.92, 1.74],
    ] as Array<[number, number, number, number, number, number]>) {
      const canopy = new Mesh(new SphereGeometry(1.18, 12, 10), canopyMaterial)
      canopy.position.set(x, y, z)
      canopy.scale.set(scaleX, scaleY, scaleZ)
      canopy.castShadow = true
      group.add(canopy)
    }

    return trunk
  }

  private createWillowTreeBody(group: Group): Mesh {
    const trunkMaterial = new MeshStandardMaterial({ color: 0x715539, roughness: 1, flatShading: true })
    const branchMaterial = new MeshStandardMaterial({ color: 0x654b32, roughness: 1, flatShading: true })
    const canopyMaterial = new MeshStandardMaterial({ color: 0x6f8a4b, roughness: 1, flatShading: true })
    const frondMaterial = new MeshStandardMaterial({ color: 0x7a9457, roughness: 1, flatShading: true })

    const trunk = new Mesh(new CylinderGeometry(0.2, 0.32, 4.3, 8), trunkMaterial)
    trunk.position.set(0, 2.15, 0)
    trunk.rotation.z = -0.07
    trunk.castShadow = true
    group.add(trunk)

    const rootFlare = new Mesh(new CylinderGeometry(0.34, 0.4, 0.52, 8), trunkMaterial)
    rootFlare.position.set(0, 0.26, 0)
    rootFlare.castShadow = true
    group.add(rootFlare)

    for (const [x, y, z, rotZ, rotX, length] of [
      [-0.45, 3.15, 0.12, 0.78, 0.18, 1.45],
      [0.58, 3.32, -0.08, -0.92, -0.16, 1.62],
      [0.12, 3.58, 0.46, -0.24, 0.68, 1.18],
    ] as Array<[number, number, number, number, number, number]>) {
      const branch = new Mesh(new CylinderGeometry(0.05, 0.085, length, 6), branchMaterial)
      branch.position.set(x, y, z)
      branch.rotation.z = rotZ
      branch.rotation.x = rotX
      branch.castShadow = true
      group.add(branch)
    }

    for (const [x, y, z, scaleX, scaleY, scaleZ] of [
      [0, 4.52, 0.08, 1.7, 1.05, 1.5],
      [-0.92, 4.16, 0.24, 1.22, 0.84, 1.1],
      [1.02, 4.04, -0.12, 1.18, 0.8, 1.08],
      [0.28, 4.1, 0.98, 1.06, 0.74, 1],
      [-0.22, 3.96, -0.94, 1.14, 0.78, 1.12],
    ] as Array<[number, number, number, number, number, number]>) {
      const canopyClump = new Mesh(new SphereGeometry(1, 10, 8), canopyMaterial)
      canopyClump.position.set(x, y, z)
      canopyClump.scale.set(scaleX, scaleY, scaleZ)
      canopyClump.castShadow = true
      group.add(canopyClump)
    }

    for (const [x, y, z, length, rotZ, rotX, scaleX, scaleZ] of [
      [-1.12, 4.02, 0.36, 1.72, 0.2, -0.06, 1, 0.68],
      [-0.62, 3.86, -0.74, 1.58, 0.08, 0.12, 0.88, 0.62],
      [-0.08, 3.78, 0.96, 1.64, -0.1, 0.24, 0.92, 0.64],
      [0.58, 3.88, -0.92, 1.76, -0.18, -0.16, 0.94, 0.66],
      [1.08, 3.98, 0.08, 1.82, -0.24, 0.08, 1, 0.7],
      [0.92, 3.7, 0.84, 1.46, -0.14, 0.18, 0.82, 0.58],
    ] as Array<[number, number, number, number, number, number, number, number]>) {
      const frond = new Mesh(new CylinderGeometry(0.02, 0.11, length, 5), frondMaterial)
      frond.position.set(x, y - length * 0.42, z)
      frond.rotation.z = rotZ
      frond.rotation.x = rotX
      frond.scale.set(scaleX, 1, scaleZ)
      frond.castShadow = true
      group.add(frond)
    }

    return trunk
  }

  private createReedMarkerBody(group: Group): Mesh {
    const body = new Mesh(
      new CylinderGeometry(0.05, 0.08, 1.9, 6),
      new MeshStandardMaterial({ color: 0x708944, roughness: 1 }),
    )
    body.position.y = 1.1
    body.castShadow = true
    group.add(body)

    for (let index = 0; index < 5; index += 1) {
      const stem = body.clone()
      stem.position.x = index * 0.14 - 0.28
      stem.position.z = Math.sin(index * 0.7) * 0.12
      stem.position.y = 1.1 + index * 0.04
      group.add(stem)
    }

    return body
  }

  private createBrambleWallMarkerBody(group: Group): Mesh {
    const stemMaterial = new MeshStandardMaterial({ color: 0x5a4734, roughness: 1, flatShading: true })
    const thornMaterial = new MeshStandardMaterial({ color: 0x7b8460, roughness: 1, flatShading: true })
    const body = new Mesh(new CylinderGeometry(0.08, 0.12, 1.7, 6), stemMaterial)
    body.position.set(0, 0.92, 0)
    body.rotation.z = 0.22
    body.castShadow = true
    group.add(body)

    for (const [x, y, z, rotZ, length] of [
      [-0.58, 0.76, -0.08, -0.82, 1.32],
      [-0.28, 0.96, 0.18, -0.3, 1.48],
      [0.18, 0.88, -0.12, 0.42, 1.4],
      [0.52, 0.8, 0.1, 0.92, 1.18],
      [0.04, 1.12, 0.22, 0.08, 1.52],
    ] as Array<[number, number, number, number, number]>) {
      const stem = new Mesh(new CylinderGeometry(0.04, 0.07, length, 5), stemMaterial)
      stem.position.set(x, y, z)
      stem.rotation.z = rotZ
      stem.castShadow = true
      group.add(stem)

      for (const thornOffset of [-0.28, 0, 0.28]) {
        const thorn = new Mesh(new ConeGeometry(0.05, 0.18, 4), thornMaterial)
        thorn.position.set(x + thornOffset * Math.cos(rotZ), y + thornOffset * 0.44, z + thornOffset * Math.sin(rotZ))
        thorn.rotation.z = rotZ + Math.PI / 2
        thorn.castShadow = true
        group.add(thorn)
      }
    }

    return body
  }

  private createFenceLineMarkerBody(group: Group): Mesh {
    const woodMaterial = new MeshStandardMaterial({ color: 0x8b6a47, roughness: 1, flatShading: true })
    const body = new Mesh(new CylinderGeometry(0.1, 0.12, 1.84, 6), woodMaterial)
    body.position.set(-0.68, 0.92, 0)
    body.castShadow = true
    group.add(body)

    for (const x of [-0.68, 0, 0.68]) {
      const post = x === -0.68 ? body : new Mesh(new CylinderGeometry(0.1, 0.12, 1.84, 6), woodMaterial)
      if (x !== -0.68) {
        post.position.set(x, 0.92, 0)
        post.castShadow = true
        group.add(post)
      }
    }

    for (const [y, z] of [
      [0.74, -0.08],
      [1.1, 0.08],
    ] as Array<[number, number]>) {
      const rail = new Mesh(new CylinderGeometry(0.05, 0.05, 1.64, 6), woodMaterial)
      rail.position.set(0, y, z)
      rail.rotation.z = Math.PI / 2 + z * 0.4
      rail.castShadow = true
      group.add(rail)
    }

    return body
  }

  private createHerbStem(
    group: Group,
    material: MeshStandardMaterial,
    x: number,
    y: number,
    z: number,
    height: number,
    radiusTop: number,
    radiusBottom: number,
    rotationX = 0,
    rotationY = 0,
    rotationZ = 0,
  ): Mesh {
    const stem = new Mesh(new CylinderGeometry(radiusTop, radiusBottom, height, 6), material)
    stem.position.set(x, y, z)
    stem.rotation.set(rotationX, rotationY, rotationZ)
    stem.castShadow = true
    group.add(stem)
    return stem
  }

  private createHerbLeaf(
    group: Group,
    material: MeshStandardMaterial,
    x: number,
    y: number,
    z: number,
    scaleX: number,
    scaleY: number,
    scaleZ: number,
    rotationX = 0,
    rotationY = 0,
    rotationZ = 0,
  ): Mesh {
    const leaf = new Mesh(new SphereGeometry(0.24, 10, 8), material)
    leaf.position.set(x, y, z)
    leaf.scale.set(scaleX, scaleY, scaleZ)
    leaf.rotation.set(rotationX, rotationY, rotationZ)
    leaf.castShadow = true
    group.add(leaf)
    return leaf
  }

  private createHerbBlossom(
    group: Group,
    material: MeshStandardMaterial,
    x: number,
    y: number,
    z: number,
    radius: number,
    scaleX = 1,
    scaleY = 1,
    scaleZ = 1,
  ): Mesh {
    const blossom = new Mesh(new SphereGeometry(radius, 10, 8), material)
    blossom.position.set(x, y, z)
    blossom.scale.set(scaleX, scaleY, scaleZ)
    blossom.castShadow = true
    group.add(blossom)
    return blossom
  }

  private createHerbBell(
    group: Group,
    material: MeshStandardMaterial,
    x: number,
    y: number,
    z: number,
    radius: number,
    height: number,
    rotationX = 0,
    rotationY = 0,
    rotationZ = 0,
  ): Mesh {
    const bell = new Mesh(new ConeGeometry(radius, height, 6), material)
    bell.position.set(x, y, z)
    bell.rotation.set(rotationX, rotationY, rotationZ)
    bell.castShadow = true
    group.add(bell)
    return bell
  }

  private createHerbRootMound(group: Group, color: number): Mesh {
    const mound = new Mesh(
      new SphereGeometry(0.28, 10, 8),
      new MeshStandardMaterial({ color, roughness: 1, flatShading: true }),
    )
    mound.position.y = 0.06
    mound.scale.set(1.42, 0.3, 1.2)
    mound.castShadow = true
    mound.receiveShadow = true
    group.add(mound)
    return mound
  }

  private createHerbCacheBody(group: Group, herbType?: HerbKind): Mesh {
    const herbColors = herbType ? HERB_METADATA[herbType].colors : [0x6c7d47, 0x7f8e5b, 0x9a8a69]
    const body = new Mesh(
      new BoxGeometry(1.2, 0.45, 0.9),
      new MeshStandardMaterial({ color: 0x8d7354, roughness: 1, flatShading: true }),
    )
    body.position.y = 0.28
    body.castShadow = true
    group.add(body)

    for (let index = 0; index < 3; index += 1) {
      const bundle = new Mesh(
        new CylinderGeometry(0.08, 0.08, 0.9, 6),
        new MeshStandardMaterial({ color: herbColors[index] ?? herbColors[0], roughness: 1 }),
      )
      bundle.rotation.z = Math.PI / 2 - 0.3 + index * 0.22
      bundle.position.set(index * 0.24 - 0.22, 0.56, index * 0.08 - 0.1)
      bundle.castShadow = true
      group.add(bundle)
    }

    return body
  }

  private createHerbPatchBody(group: Group, herbType?: HerbKind): Mesh {
    const root = this.createHerbRootMound(group, 0x5c4b39)
    const stemMaterial = new MeshStandardMaterial({ color: 0x657b46, roughness: 1, flatShading: true })
    const brightLeafMaterial = new MeshStandardMaterial({ color: 0x7d9656, roughness: 1, flatShading: true })
    const twigMaterial = new MeshStandardMaterial({ color: 0x735b42, roughness: 1, flatShading: true })
    const webMaterial = new MeshStandardMaterial({ color: 0xefede7, roughness: 1, transparent: true, opacity: 0.78, depthWrite: false })

    switch (herbType) {
      case 'catmint': {
        const mintLeafMaterial = new MeshStandardMaterial({ color: HERB_METADATA.catmint.colors[1], roughness: 1, flatShading: true })

        for (const [x, y, z, height, rotZ] of [
          [0, 0.28, 0, 0.46, 0],
          [-0.16, 0.26, 0.08, 0.4, 0.14],
          [0.18, 0.28, -0.04, 0.48, -0.2],
          [-0.08, 0.34, -0.18, 0.54, 0.08],
          [0.12, 0.32, 0.18, 0.5, -0.1],
        ] as Array<[number, number, number, number, number]>) {
          this.createHerbStem(group, stemMaterial, x, y, z, height, 0.02, 0.04, 0, 0, rotZ)
        }

        for (const [x, y, z, scaleX, scaleY, scaleZ, rotZ] of [
          [-0.26, 0.18, -0.08, 0.76, 0.22, 0.46, 0.36],
          [0.22, 0.2, -0.14, 0.72, 0.2, 0.42, -0.42],
          [-0.12, 0.3, 0.18, 0.64, 0.2, 0.4, 0.24],
          [0.2, 0.32, 0.12, 0.66, 0.2, 0.42, -0.18],
          [0.02, 0.38, -0.04, 0.58, 0.18, 0.36, 0.1],
          [-0.02, 0.22, 0.02, 0.88, 0.24, 0.52, 0],
        ] as Array<[number, number, number, number, number, number, number]>) {
          this.createHerbLeaf(group, mintLeafMaterial, x, y, z, scaleX, scaleY, scaleZ, 0.18, 0, rotZ)
        }
        break
      }
      case 'coltsfoot': {
        const leafMaterial = new MeshStandardMaterial({ color: 0x718649, roughness: 1, flatShading: true })
        const flowerMaterial = new MeshStandardMaterial({ color: HERB_METADATA.coltsfoot.colors[1], roughness: 1, flatShading: true })

        for (const [x, z, rotZ, scaleX, scaleZ] of [
          [-0.3, -0.12, 0.42, 0.98, 0.7],
          [0.28, -0.06, -0.38, 0.92, 0.62],
          [-0.08, 0.22, 0.08, 1.02, 0.78],
          [0.18, 0.2, -0.12, 0.82, 0.58],
        ] as Array<[number, number, number, number, number]>) {
          this.createHerbLeaf(group, leafMaterial, x, 0.12, z, scaleX, 0.12, scaleZ, 0.2, 0, rotZ)
        }

        for (const [x, z, height] of [
          [-0.1, -0.02, 0.72],
          [0.16, 0.08, 0.84],
          [0.02, -0.2, 0.66],
        ] as Array<[number, number, number]>) {
          this.createHerbStem(group, stemMaterial, x, height * 0.5 + 0.08, z, height, 0.012, 0.026)
          this.createHerbBlossom(group, flowerMaterial, x, height + 0.12, z, 0.11, 1, 0.7, 1)
        }
        break
      }
      case 'cobweb': {
        const barkShelf = new Mesh(
          new BoxGeometry(0.82, 0.18, 0.54),
          new MeshStandardMaterial({ color: 0x796149, roughness: 1, flatShading: true }),
        )
        barkShelf.position.set(0, 0.16, 0)
        barkShelf.rotation.z = -0.06
        barkShelf.castShadow = true
        group.add(barkShelf)

        for (const [x, y, z, height, rotX, rotZ] of [
          [-0.18, 0.34, -0.06, 0.42, 0.12, 0.2],
          [0.12, 0.38, 0.08, 0.48, -0.14, -0.18],
          [0.02, 0.42, -0.18, 0.36, 0.18, 0.08],
        ] as Array<[number, number, number, number, number, number]>) {
          this.createHerbStem(group, twigMaterial, x, y, z, height, 0.014, 0.028, rotX, 0, rotZ)
        }

        for (const [x, y, z, width, rotZ] of [
          [0, 0.44, -0.02, 0.6, 0.12],
          [0.02, 0.5, 0.06, 0.48, -0.42],
          [-0.04, 0.4, 0.06, 0.42, 0.76],
          [0.08, 0.46, -0.08, 0.34, -1.02],
        ] as Array<[number, number, number, number, number]>) {
          const strand = new Mesh(new BoxGeometry(width, 0.012, 0.012), webMaterial)
          strand.position.set(x, y, z)
          strand.rotation.z = rotZ
          strand.castShadow = true
          group.add(strand)
        }

        this.createHerbBlossom(group, webMaterial, 0.02, 0.46, 0.02, 0.05, 1, 0.45, 1)
        return barkShelf
      }
      case 'horsetail': {
        const tallStemMaterial = new MeshStandardMaterial({ color: 0x5f7340, roughness: 1, flatShading: true })
        const ringMaterial = new MeshStandardMaterial({ color: 0x788f54, roughness: 1, flatShading: true })

        for (const [x, z, scale] of [
          [-0.24, -0.08, 0.92],
          [-0.08, 0.14, 1],
          [0.12, -0.02, 1.08],
          [0.28, 0.12, 0.9],
          [0.02, -0.2, 0.98],
        ] as Array<[number, number, number]>) {
          const totalHeight = 0.96 * scale
          const segmentHeights = [0.28, 0.24, 0.22].map((value) => value * scale)
          let currentBase = 0.08

          for (const segmentHeight of segmentHeights) {
            this.createHerbStem(group, tallStemMaterial, x, currentBase + segmentHeight * 0.5, z, segmentHeight, 0.022, 0.032)
            const ring = new Mesh(new CylinderGeometry(0.045, 0.045, 0.04, 6), ringMaterial)
            ring.position.set(x, currentBase + segmentHeight, z)
            ring.castShadow = true
            group.add(ring)
            currentBase += segmentHeight
          }

          this.createHerbBell(group, tallStemMaterial, x, totalHeight + 0.12, z, 0.06, 0.18)

          for (const [offsetX, offsetZ, y, rotZ] of [
            [-0.12, 0, 0.34, Math.PI / 2],
            [0.12, 0.02, 0.34, Math.PI / 2],
            [0, -0.12, 0.54, 0],
            [0.02, 0.12, 0.54, 0],
          ] as Array<[number, number, number, number]>) {
            const frond = new Mesh(new CylinderGeometry(0.01, 0.03, 0.18 * scale, 5), ringMaterial)
            frond.position.set(x + offsetX, y * scale + 0.04, z + offsetZ)
            frond.rotation.z = rotZ
            frond.castShadow = true
            group.add(frond)
          }
        }
        break
      }
      case 'marigold': {
        const leafMaterial = new MeshStandardMaterial({ color: 0x6e8747, roughness: 1, flatShading: true })
        const flowerMaterial = new MeshStandardMaterial({ color: HERB_METADATA.marigold.colors[1], roughness: 1, flatShading: true })
        const flowerCoreMaterial = new MeshStandardMaterial({ color: HERB_METADATA.marigold.colors[2], roughness: 1, flatShading: true })

        for (const [x, y, z, height, rotZ] of [
          [0, 0.32, 0, 0.52, 0],
          [-0.18, 0.28, 0.08, 0.42, 0.12],
          [0.18, 0.34, -0.08, 0.58, -0.16],
          [0.08, 0.26, 0.2, 0.4, -0.1],
        ] as Array<[number, number, number, number, number]>) {
          this.createHerbStem(group, stemMaterial, x, y, z, height, 0.018, 0.032, 0, 0, rotZ)
        }

        for (const [x, y, z, scaleX, scaleZ, rotZ] of [
          [-0.28, 0.16, -0.12, 0.72, 0.46, 0.3],
          [0.26, 0.18, -0.1, 0.7, 0.42, -0.34],
          [-0.1, 0.2, 0.2, 0.76, 0.5, 0.12],
          [0.1, 0.24, 0.14, 0.64, 0.42, -0.16],
        ] as Array<[number, number, number, number, number, number]>) {
          this.createHerbLeaf(group, leafMaterial, x, y, z, scaleX, 0.14, scaleZ, 0.2, 0, rotZ)
        }

        for (const [x, y, z, scale] of [
          [-0.08, 0.68, 0.04, 1],
          [0.2, 0.76, -0.06, 1.08],
          [0.02, 0.58, 0.18, 0.92],
        ] as Array<[number, number, number, number]>) {
          this.createHerbBlossom(group, flowerMaterial, x, y, z, 0.14, 1.1 * scale, 0.72 * scale, 1.1 * scale)
          this.createHerbBlossom(group, flowerCoreMaterial, x, y + 0.02, z, 0.06, 1, 0.7, 1)
        }
        break
      }
      case 'dock': {
        const dockLeafMaterial = new MeshStandardMaterial({ color: HERB_METADATA.dock.colors[1], roughness: 1, flatShading: true })

        for (const [x, y, z, scaleX, scaleZ, rotZ] of [
          [-0.3, 0.16, -0.04, 1.04, 0.48, 0.62],
          [0.32, 0.18, -0.1, 1.12, 0.5, -0.68],
          [-0.04, 0.14, 0.24, 1.18, 0.56, 0.08],
          [0.06, 0.24, 0.02, 0.84, 0.38, -0.16],
        ] as Array<[number, number, number, number, number, number]>) {
          this.createHerbLeaf(group, dockLeafMaterial, x, y, z, scaleX, 0.14, scaleZ, 0.24, 0, rotZ)
        }

        for (const [x, z, height, rotZ] of [
          [-0.08, 0.04, 0.32, 0.22],
          [0.16, -0.1, 0.26, -0.28],
          [-0.18, -0.08, 0.24, 0.36],
        ] as Array<[number, number, number, number]>) {
          this.createHerbStem(group, stemMaterial, x, height * 0.5 + 0.08, z, height, 0.016, 0.03, 0, 0, rotZ)
        }
        break
      }
      case 'burdock-root': {
        const burdockLeafMaterial = new MeshStandardMaterial({ color: 0x6b7f46, roughness: 1, flatShading: true })
        const burrMaterial = new MeshStandardMaterial({ color: 0x70573e, roughness: 1, flatShading: true })

        for (const [x, y, z, scaleX, scaleZ, rotZ] of [
          [-0.34, 0.2, -0.08, 1.08, 0.62, 0.42],
          [0.34, 0.22, -0.02, 1.02, 0.58, -0.48],
          [-0.08, 0.18, 0.26, 1.18, 0.66, 0.08],
          [0.12, 0.3, 0.12, 0.86, 0.48, -0.14],
        ] as Array<[number, number, number, number, number, number]>) {
          this.createHerbLeaf(group, burdockLeafMaterial, x, y, z, scaleX, 0.16, scaleZ, 0.26, 0, rotZ)
        }

        for (const [x, z, height, rotZ] of [
          [-0.12, -0.02, 0.84, 0.18],
          [0.18, 0.08, 0.92, -0.14],
        ] as Array<[number, number, number, number]>) {
          this.createHerbStem(group, stemMaterial, x, height * 0.5 + 0.1, z, height, 0.016, 0.03, 0, 0, rotZ)
          this.createHerbBlossom(group, burrMaterial, x, height + 0.12, z, 0.11, 1, 1, 1)
        }
        break
      }
      case 'tansy': {
        const frondMaterial = new MeshStandardMaterial({ color: 0x74854a, roughness: 1, flatShading: true })
        const flowerMaterial = new MeshStandardMaterial({ color: HERB_METADATA.tansy.colors[1], roughness: 1, flatShading: true })

        for (const [x, z, height, rotZ] of [
          [-0.18, -0.08, 0.88, 0.12],
          [0.04, 0.04, 1.02, -0.08],
          [0.22, -0.02, 0.94, 0.16],
          [-0.04, 0.18, 0.82, -0.1],
        ] as Array<[number, number, number, number]>) {
          this.createHerbStem(group, stemMaterial, x, height * 0.5 + 0.1, z, height, 0.015, 0.028, 0, 0, rotZ)

          for (const [offsetX, offsetY, offsetZ, leafRotZ] of [
            [-0.12, 0.24, -0.02, 0.62],
            [0.1, 0.34, 0.02, -0.58],
            [-0.1, 0.48, 0.04, 0.42],
            [0.12, 0.58, -0.04, -0.46],
          ] as Array<[number, number, number, number]>) {
            this.createHerbLeaf(group, frondMaterial, x + offsetX, offsetY, z + offsetZ, 0.48, 0.08, 0.14, 0.22, 0, leafRotZ)
          }

          for (const [offsetX, offsetZ] of [
            [-0.08, -0.02],
            [0.02, 0.04],
            [0.1, -0.04],
          ] as Array<[number, number]>) {
            this.createHerbBlossom(group, flowerMaterial, x + offsetX, height + 0.12, z + offsetZ, 0.06, 1, 0.72, 1)
          }
        }
        break
      }
      case 'nettle': {
        const nettleStemMaterial = new MeshStandardMaterial({ color: 0x566c38, roughness: 1, flatShading: true })
        const nettleLeafMaterial = new MeshStandardMaterial({ color: HERB_METADATA.nettle.colors[1], roughness: 1, flatShading: true })

        for (const [x, z, height, rotZ] of [
          [-0.22, -0.1, 0.94, 0.12],
          [-0.06, 0.1, 1.08, -0.08],
          [0.1, -0.04, 1.02, 0.04],
          [0.24, 0.08, 0.88, -0.14],
          [0.02, 0.22, 0.82, 0.1],
        ] as Array<[number, number, number, number]>) {
          this.createHerbStem(group, nettleStemMaterial, x, height * 0.5 + 0.1, z, height, 0.014, 0.026, 0, 0, rotZ)

          for (const [offsetX, offsetY, offsetZ, leafRotZ] of [
            [-0.14, 0.26, 0, 0.46],
            [0.12, 0.4, -0.02, -0.52],
            [-0.1, 0.56, 0.04, 0.38],
            [0.1, 0.72, -0.02, -0.34],
          ] as Array<[number, number, number, number]>) {
            this.createHerbLeaf(group, nettleLeafMaterial, x + offsetX, offsetY, z + offsetZ, 0.42, 0.08, 0.16, 0.18, 0, leafRotZ)
          }
        }
        break
      }
      case 'comfrey': {
        const comfreyLeafMaterial = new MeshStandardMaterial({ color: 0x647b46, roughness: 1, flatShading: true })
        const comfreyFlowerMaterial = new MeshStandardMaterial({ color: HERB_METADATA.comfrey.colors[1], roughness: 1, flatShading: true })

        for (const [x, y, z, scaleX, scaleZ, rotZ] of [
          [-0.26, 0.18, -0.08, 0.96, 0.48, 0.44],
          [0.24, 0.18, -0.02, 0.92, 0.42, -0.36],
          [0.02, 0.2, 0.22, 1.08, 0.52, 0.1],
          [0.12, 0.3, 0.08, 0.72, 0.36, -0.18],
        ] as Array<[number, number, number, number, number, number]>) {
          this.createHerbLeaf(group, comfreyLeafMaterial, x, y, z, scaleX, 0.14, scaleZ, 0.26, 0, rotZ)
        }

        for (const [x, z, height, rotZ] of [
          [-0.08, -0.02, 0.76, 0.12],
          [0.14, 0.06, 0.84, -0.18],
          [0.02, 0.14, 0.68, 0.08],
        ] as Array<[number, number, number, number]>) {
          this.createHerbStem(group, stemMaterial, x, height * 0.5 + 0.1, z, height, 0.016, 0.03, 0, 0, rotZ)
        }

        for (const [x, y, z, rotZ] of [
          [-0.18, 0.68, -0.02, 0.62],
          [0.22, 0.74, 0.02, -0.58],
          [0.04, 0.6, 0.18, -0.22],
          [0.12, 0.66, -0.14, 0.28],
        ] as Array<[number, number, number, number]>) {
          this.createHerbBell(group, comfreyFlowerMaterial, x, y, z, 0.06, 0.16, 0, 0, rotZ + Math.PI)
        }
        break
      }
      default: {
        for (const [x, y, z, height, rotZ] of [
          [0, 0.28, 0, 0.46, 0],
          [-0.16, 0.24, 0.08, 0.4, 0.18],
          [0.16, 0.26, -0.06, 0.44, -0.18],
        ] as Array<[number, number, number, number, number]>) {
          this.createHerbStem(group, stemMaterial, x, y, z, height, 0.018, 0.032, 0, 0, rotZ)
        }

        for (const [x, y, z, scaleX, scaleZ, rotZ] of [
          [-0.22, 0.18, -0.06, 0.72, 0.44, 0.28],
          [0.22, 0.22, -0.1, 0.7, 0.42, -0.32],
          [0, 0.26, 0.18, 0.84, 0.48, 0.08],
        ] as Array<[number, number, number, number, number, number]>) {
          this.createHerbLeaf(group, brightLeafMaterial, x, y, z, scaleX, 0.16, scaleZ, 0.18, 0, rotZ)
        }
        break
      }
    }

    return root
  }

  /** Raises the den an object is authored with, its mouth turned toward the camp clearing. */
  private createDenShelter(group: Group, object: WorldObject): DenShelter | undefined {
    if (!object.denStyle) {
      return undefined
    }

    let geometry = this.denGeometries.get(object.denStyle)
    if (!geometry) {
      geometry = createDenGeometry(object.denStyle, this.world.terrain.cliffWalls?.find((wall) => wall.material === 'sandstone')?.faceColor)
      this.denGeometries.set(object.denStyle, geometry)
    }
    const den = new DenShelter(geometry)
    den.mesh.scale.setScalar(MathUtils.clamp(object.radius / (2.3 * WORLD_LAYOUT_SCALE), 0.88, 1.15))
    den.mesh.rotation.y = Math.atan2(activeCampWearCenter.x - object.position.x, activeCampWearCenter.z - object.position.z)
    group.add(den.mesh)
    return den
  }

  /** Opens dens that hold a cat, or that the player has zoomed in on. */
  private updateDenShelter(object: WorldObject, visual: ObjectVisual, cats: readonly CatState[], deltaSeconds: number): void {
    const den = visual.den
    if (!den) {
      return
    }

    const reach = visual.denReach ?? 2.2
    const occupied = cats.some(
      (cat) => cat.lifeState === 'living' && Math.hypot(cat.position.x - object.position.x, cat.position.z - object.position.z) < reach,
    )
    const focusDistance = Math.hypot(this.cameraFocus.x - object.position.x, this.cameraFocus.z - object.position.z)
    const closeUp = this.cameraZoom > 1.15 && focusDistance < 7
    this.denProbe.set(object.position.x, visual.root.position.y + 0.5, object.position.z).applyMatrix4(this.camera.matrixWorldInverse)
    den.update(occupied || closeUp ? 1 : 0, deltaSeconds, this.denProbe)
  }

  private createObjectVisual(object: WorldObject): ObjectVisual {
    let group = new Group()
    const surfaceY = this.getSurfaceHeight(object.position.x, object.position.z)
    const lowProfileWater = object.kind === 'water' && (this.world.terrain.waterFeatures?.length ?? 0) > 0
    const groupY = lowProfileWater ? surfaceY : getObjectPlacementY(object, this.world.terrain)
    group.position.set(object.position.x, groupY, object.position.z)

    let body: Mesh
    let herbPatchGrowthGroup: Group | undefined
    let nestRing: Mesh | undefined
    let nestBed: Mesh | undefined
    let den: DenShelter | undefined
    const nestMossClumps: Mesh[] = []
    switch (object.kind) {
      case 'tree': {
        // Turned by a hash of the id, so a stand of trees or a gorse bank never looks stamped out.
        const plant = new Group()
        plant.rotation.y = hashUnit(object.id) * Math.PI * 2
        const bushRadius = object.treeVariant === 'gorse-bush' ? 1.432 : object.treeVariant === 'heather-clump' ? 1.241 : null
        if (bushRadius !== null) {
          plant.scale.setScalar(MathUtils.clamp(object.radius / bushRadius, 0.7, 1.6))
        }
        group.add(plant)
        body =
          object.treeVariant === 'willow'
            ? this.createWillowTreeBody(plant)
            : object.treeVariant === 'pine'
              ? this.createPineTreeBody(plant)
              : object.treeVariant === 'oak-giant'
                ? this.createOakGiantTreeBody(plant)
                : object.treeVariant === 'sycamore'
                  ? this.createSycamoreTreeBody(plant)
                  : object.treeVariant === 'gorse-bush'
                    ? this.createGorseBushBody(plant)
                    : object.treeVariant === 'heather-clump'
                      ? this.createHeatherClumpBody(plant)
              : this.createDefaultTreeBody(plant)
        break
      }
      case 'nest': {
        body = new Mesh(
          (this.nestRingGeometry ??= createNestRingGeometry()),
          new MeshStandardMaterial({ color: 0x8c6d4f, roughness: 1, flatShading: true, vertexColors: true, side: DoubleSide }),
        )
        nestRing = body
        body.rotation.x = Math.PI / 2
        body.position.y = 0.2
        body.castShadow = true
        group.add(body)

        const mossBed = new Mesh(
          new SphereGeometry(0.86, 12, 10),
          new MeshStandardMaterial({ color: 0x75855b, roughness: 1, flatShading: true }),
        )
        nestBed = mossBed
        mossBed.scale.set(1.16, 0.16, 0.92)
        mossBed.position.set(0, 0.12, 0.06)
        mossBed.castShadow = true
        group.add(mossBed)

        for (const [x, z, rot, length] of [
          [-0.82, -0.12, 0.26, 1.58],
          [0.8, -0.04, -0.22, 1.48],
          [0.02, -0.56, 1.56, 1.18],
        ] as Array<[number, number, number, number]>) {
          const branch = new Mesh(
            new CylinderGeometry(0.05, 0.075, length, 6),
            new MeshStandardMaterial({ color: 0x7a5a40, roughness: 1, flatShading: true }),
          )
          branch.position.set(x, 0.22, z)
          branch.rotation.set(Math.PI / 2, rot, 0)
          branch.castShadow = true
          group.add(branch)
        }

        for (const [x, z, scaleX, scaleZ] of [
          [-0.42, 0.08, 0.5, 0.26],
          [0.28, 0.02, 0.58, 0.24],
          [0.02, 0.18, 0.44, 0.22],
        ] as Array<[number, number, number, number]>) {
          const mossClump = new Mesh(
            new SphereGeometry(0.22, 10, 8),
            new MeshStandardMaterial({ color: 0x6d7a54, roughness: 1, flatShading: true }),
          )
          mossClump.userData.baseScaleX = scaleX
          mossClump.userData.baseScaleZ = scaleZ
          mossClump.scale.set(scaleX, 0.16, scaleZ)
          mossClump.position.set(x, 0.12, z)
          mossClump.castShadow = true
          group.add(mossClump)
          nestMossClumps.push(mossClump)
        }
        den = this.createDenShelter(group, object)
        break
      }
      case 'water': {
        const waterRadius = Math.max(0.82, object.radius * 0.48)
        if (lowProfileWater) {
          body = new Mesh(
            new CylinderGeometry(waterRadius, waterRadius, 0.02, 18),
            new MeshStandardMaterial({ transparent: true, opacity: 0, depthWrite: false }),
          )
          body.position.y = 0.02
          // The pool itself is part of the terrain; this unseen disc is what the player clicks.
          body.userData.pickProxy = true
          group.add(body)
          break
        }

        const shapeSeed = scatterNoise(object.position.x * 0.037 + object.position.z * 0.051 + object.radius * 0.23)
        const bank = new Mesh(
          new SphereGeometry(1, 18, 12),
          new MeshStandardMaterial({ color: 0x8b7a5d, roughness: 1, flatShading: true }),
        )
        bank.scale.set(waterRadius * (1.22 + shapeSeed * 0.1), 0.18, waterRadius * (1.08 + (1 - shapeSeed) * 0.12))
        bank.position.y = 0.01
        bank.receiveShadow = true
        group.add(bank)

        body = new Mesh(
          new SphereGeometry(1, 18, 12),
          new MeshStandardMaterial({ color: 0x6aa7bf, roughness: 0.28, metalness: 0.02 }),
        )
        body.scale.set(waterRadius * (0.92 + (1 - shapeSeed) * 0.06), 0.11, waterRadius * (0.82 + shapeSeed * 0.08))
        body.position.y = 0.035
        body.receiveShadow = true
        group.add(body)
        break
      }
      case 'dirtplace': {
        body = new Mesh(
          new CylinderGeometry(1.2, 1.45, 0.18, 18),
          new MeshStandardMaterial({ color: 0x7b6246, roughness: 1, flatShading: true }),
        )
        body.position.y = 0.06
        body.receiveShadow = true
        group.add(body)

        const hollow = new Mesh(
          new CylinderGeometry(0.62, 0.74, 0.12, 14),
          new MeshStandardMaterial({ color: 0x5c4a36, roughness: 1, flatShading: true }),
        )
        hollow.position.y = 0.02
        group.add(hollow)

        for (let index = 0; index < 4; index += 1) {
          const reed = new Mesh(
            new CylinderGeometry(0.03, 0.05, 1.05 + index * 0.05, 6),
            new MeshStandardMaterial({ color: 0x72894a, roughness: 1 }),
          )
          reed.position.set(Math.cos(index * 1.7) * 0.8, 0.62 + index * 0.04, Math.sin(index * 1.7) * 0.7)
          reed.castShadow = true
          group.add(reed)
        }
        break
      }
      case 'fresh-kill-pile': {
        body = new Mesh(
          new SphereGeometry(0.7, 12, 10),
          new MeshStandardMaterial({ color: 0x735540, roughness: 1, flatShading: true }),
        )
        body.scale.set(1.4, 0.7, 1.1)
        body.position.y = 0.45
        body.castShadow = true
        group.add(body)
        break
      }
      case 'medicine-den': {
        den = this.createDenShelter(group, object)
        if (den) {
          body = den.mesh
          // A moss bed for a patient and a few sorted bundles of leaves.
          const patientBed = new Mesh(new SphereGeometry(0.95, 12, 8), new MeshStandardMaterial({ color: 0x73845a, roughness: 1, flatShading: true }))
          patientBed.scale.set(1.1, 0.17, 0.9)
          patientBed.position.y = 0.1
          patientBed.receiveShadow = true
          group.add(patientBed)
          for (const [index, color] of [0x5f7f3d, 0xb79a4a, 0x8a9a62].entries()) {
            const bundle = new Mesh(new SphereGeometry(0.19, 7, 5), new MeshStandardMaterial({ color, roughness: 1, flatShading: true }))
            const angle = den.mesh.rotation.y + Math.PI * (0.62 + index * 0.17)
            bundle.scale.set(1.2, 0.6, 0.9)
            bundle.position.set(Math.sin(angle) * 1.3, 0.1, Math.cos(angle) * 1.3)
            group.add(bundle)
          }
          break
        }

        body = new Mesh(
          new CylinderGeometry(1.2, 1.8, 1.7, 8),
          new MeshStandardMaterial({ color: 0x6e7351, roughness: 1, flatShading: true }),
        )
        body.position.y = 0.9
        body.castShadow = true
        group.add(body)

        const roof = new Mesh(
          new ConeGeometry(1.8, 1.4, 8),
          new MeshStandardMaterial({ color: 0x8f7b55, roughness: 1, flatShading: true }),
        )
        roof.position.y = 2.35
        roof.castShadow = true
        group.add(roof)
        break
      }
      case 'herb-cache': {
        body = this.createHerbCacheBody(group, object.herbType)
        break
      }
      case 'herb-patch': {
        herbPatchGrowthGroup = new Group()
        group.add(herbPatchGrowthGroup)
        body = this.createHerbPatchBody(herbPatchGrowthGroup, object.herbType)
        break
      }
      case 'log': {
        body = new Mesh(
          new CylinderGeometry(0.38, 0.38, 3.1, 8),
          new MeshStandardMaterial({ color: 0x8e6848, roughness: 1, flatShading: true }),
        )
        body.rotation.z = Math.PI / 2 + 0.12
        body.position.y = 0.62
        body.castShadow = true
        group.add(body)
        break
      }
      case 'reed-marker': {
        if (object.markerVariant === 'twoleg-barn') {
          body = new Mesh(
            createDerelictBarnGeometry(object.radius, Math.floor(hashUnit(object.id) * 100000)),
            new MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, side: DoubleSide }),
          )
          // The doorway faces the camp, which sits around the world origin.
          body.rotation.y = Math.atan2(-object.position.x, -object.position.z)
          body.castShadow = true
          body.receiveShadow = true
          group.add(body)
          break
        }
        body =
          object.markerVariant === 'bramble-wall'
            ? this.createBrambleWallMarkerBody(group)
            : object.markerVariant === 'fence-line'
              ? this.createFenceLineMarkerBody(group)
              : this.createReedMarkerBody(group)
        break
      }
      case 'moss-pile': {
        body = new Mesh(
          new SphereGeometry(0.78, 12, 10),
          new MeshStandardMaterial({ color: 0x6b8452, roughness: 1, flatShading: true }),
        )
        body.scale.set(1.35, 0.7, 1.1)
        body.position.y = 0.38
        body.castShadow = true
        group.add(body)
        break
      }
      case 'training-hollow': {
        body = new Mesh(
          new CylinderGeometry(1.45, 1.65, 0.16, 18),
          new MeshStandardMaterial({ color: 0xb59a70, roughness: 1, flatShading: true }),
        )
        body.position.y = 0.05
        body.receiveShadow = true
        group.add(body)

        const ring = new Mesh(
          new TorusGeometry(1.1, 0.08, 8, 22),
          new MeshStandardMaterial({ color: 0x8a7657, roughness: 1 }),
        )
        ring.rotation.x = Math.PI / 2
        ring.position.y = 0.11
        ring.receiveShadow = true
        group.add(ring)
        break
      }
      case 'sunning-stone': {
        body = new Mesh(
          createFlatTopRockGeometry(2.2, 0.35, 1.6, {
            topScaleX: 0.92,
            topScaleZ: 0.88,
            shoulderScaleX: 1.04,
            shoulderScaleZ: 1.02,
            baseScaleX: 0.96,
            baseScaleZ: 0.94,
            seedOffset: 0,
          }),
          new MeshStandardMaterial({ color: 0x8d8a7a, roughness: 1, flatShading: true }),
        )
        body.position.y = 0.22
        body.rotation.y = 0.22
        body.castShadow = true
        body.receiveShadow = true
        group.add(body)
        break
      }
      case 'stepping-stone': {
        body = new Mesh(
          createFlatTopRockGeometry(1.1, 0.22, 0.88, {
            topScaleX: 0.94,
            topScaleZ: 0.92,
            shoulderScaleX: 1.04,
            shoulderScaleZ: 1.02,
            baseScaleX: 0.98,
            baseScaleZ: 0.96,
            seedOffset: 8,
          }),
          new MeshStandardMaterial({ color: 0x8f8a7c, roughness: 1, flatShading: true }),
        )
        body.position.y = 0.04
        body.rotation.y = 0.18
        body.castShadow = true
        body.receiveShadow = true
        group.add(body)
        break
      }
      case 'lookout-rock':
      default: {
        if (object.rockVariant === 'rubbish-heap') {
          // Same outer radius as the plain rock below.
          const heapRadius = 2.5 * 1.06 * MathUtils.clamp(object.radius / 2.3, 1, 2.4)
          body = new Mesh(
            createRubbishHeapGeometry(heapRadius, Math.floor(hashUnit(object.id) * 100000)),
            new MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }),
          )
          body.castShadow = true
          body.receiveShadow = true
          group.add(body)
          break
        }
        body = new Mesh(
          createFlatTopRockGeometry(2.5, 1.3, 1.8, {
            topScaleX: 0.72,
            topScaleZ: 0.68,
            shoulderScaleX: 1.06,
            shoulderScaleZ: 1.03,
            baseScaleX: 0.9,
            baseScaleZ: 0.88,
            seedOffset: 4,
          }),
          new MeshStandardMaterial({ color: 0x6a715f, roughness: 1, flatShading: true }),
        )
        body.position.y = 0.75
        if (object.kind === 'lookout-rock') {
          // The mesh was sized for RiverClan's small rock; grow the footprint to the authored
          // radius so Highrock, the Rockpile and the Skyrock read as the landmarks they are.
          // Height stays put so cats still stand on the same walkable top.
          const footprint = MathUtils.clamp(object.radius / 2.3, 1, 2.4)
          body.scale.set(footprint, 1, footprint)
        }
        body.castShadow = true
        body.receiveShadow = true
        group.add(body)
        break
      }
    }

    // Scenery never changes shape, so each piece is drawn as one mesh. Nests, dens and clear
    // water keep their parts because those are animated or transparent.
    if (herbPatchGrowthGroup) {
      const bakedPatch = bakeStaticGroup(herbPatchGrowthGroup, Number.POSITIVE_INFINITY)
      group.remove(herbPatchGrowthGroup)
      group.add(bakedPatch)
      herbPatchGrowthGroup = bakedPatch
    } else if (object.kind !== 'nest' && object.kind !== 'water' && !den && !object.rockVariant && object.markerVariant !== 'twoleg-barn') {
      group = bakeStaticGroup(group, Number.POSITIVE_INFINITY)
    }

    const highlight = new Mesh(
      new RingGeometry(Math.max(0.75, object.radius * 0.75), object.radius + 0.35, 24),
      new MeshStandardMaterial({
        color: 0x92d1bf,
        emissive: 0x183c33,
        emissiveIntensity: 0.38,
        side: DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthTest: false,
      }),
    )
    highlight.rotation.x = -Math.PI / 2
    highlight.position.y = 0.08
    group.add(highlight)

    const visual: ObjectVisual = {
      root: group,
      highlight,
      herbPatchGrowthGroup,
      nestRing,
      nestBed,
      nestMossClumps: nestMossClumps.length > 0 ? nestMossClumps : undefined,
      den,
      denReach: den ? 2.15 * den.mesh.scale.x : undefined,
    }

    if (object.kind === 'nest') {
      this.updateNestVisual(object, visual)
    } else if (object.kind === 'herb-patch') {
      this.updateHerbPatchVisual(object, visual)
    }

    return visual
  }

  private createPreyVisual(prey: PreyState): PreyVisual {
    const group = new Group()
    const groundClearance = getPreyVisualGroundClearance(prey.kind)
    const preySurfaceY = prey.kind === 'fish' ? prey.position.y : this.getSurfaceHeight(prey.position.x, prey.position.z)
    group.position.set(prey.position.x, preySurfaceY + groundClearance, prey.position.z)
    const initialFacing = Math.sin(prey.position.x * 0.35 + prey.position.z * 0.27 + prey.motionSeed) * 0.4
    group.rotation.y = initialFacing

    const splashRings: Mesh[] = []
    const splashSpikes: Mesh[] = []
    let head: Group | null = null
    let tail: Group | null = null
    const limbRoots: Group[] = []
    let accent: Mesh | null = null
    let rat: RatParts | null = null

    let body: Mesh
    if (prey.kind === 'rat') {
      this.ratKit ??= new RatKit()
      rat = this.ratKit.create()
      body = rat.body
      group.add(rat.root)
    } else if (prey.kind === 'fish') {
      body = new Mesh(
        new SphereGeometry(0.28, 10, 8),
        new MeshStandardMaterial({
          color: 0x8fb8c6,
          roughness: 0.52,
          metalness: 0.06,
          emissive: 0x102733,
          flatShading: true,
        }),
      )
      body.scale.set(0.8, 0.55, 1.72)
      body.position.y = 0.12
    } else if (prey.kind === 'frog') {
      body = new Mesh(
        new SphereGeometry(0.22, 10, 8),
        new MeshStandardMaterial({ color: 0x6d8951, roughness: 0.82, metalness: 0, flatShading: true }),
      )
      body.scale.set(1.04, 0.62, 1.16)
      body.position.y = 0.16
    } else if (prey.kind === 'bird') {
      body = new Mesh(
        new SphereGeometry(0.2, 10, 8),
        new MeshStandardMaterial({ color: 0x7a6547, roughness: 0.88, flatShading: true }),
      )
      body.scale.set(0.84, 0.66, 1.18)
      body.position.y = 0.22
    } else if (prey.kind === 'rabbit') {
      body = new Mesh(
        new SphereGeometry(0.26, 10, 8),
        new MeshStandardMaterial({ color: 0x8e775e, roughness: 0.92, flatShading: true }),
      )
      body.scale.set(0.94, 0.82, 1.42)
      body.position.y = 0.22
    } else if (prey.kind === 'hare') {
      body = new Mesh(
        new SphereGeometry(0.3, 10, 8),
        new MeshStandardMaterial({ color: 0x9a8367, roughness: 0.92, flatShading: true }),
      )
      body.scale.set(0.9, 0.92, 1.62)
      body.position.y = 0.3
    } else if (prey.kind === 'squirrel') {
      body = new Mesh(
        new SphereGeometry(0.22, 10, 8),
        new MeshStandardMaterial({ color: 0x9c5f3c, roughness: 0.9, flatShading: true }),
      )
      body.scale.set(0.82, 0.74, 1.32)
      body.position.y = 0.18
    } else {
      body = new Mesh(
        new SphereGeometry(0.24, 10, 8),
        new MeshStandardMaterial({ color: 0x735842, roughness: 0.9, metalness: 0, emissive: 0x000000, flatShading: true }),
      )
      body.scale.set(0.98, 0.74, 1.48)
      body.position.y = 0.17
    }
    if (!rat) {
      body.castShadow = true
      group.add(body)
    }

    if (rat) {
      head = rat.head
      tail = rat.tail
    } else if (prey.kind === 'fish') {
      const belly = new Mesh(
        new SphereGeometry(0.21, 10, 8),
        new MeshStandardMaterial({ color: 0xe6f1ef, roughness: 0.35, metalness: 0.02, flatShading: true }),
      )
      belly.scale.set(0.58, 0.24, 1.18)
      belly.position.set(0, 0.05, 0.06)
      group.add(belly)

      tail = new Group()
      tail.position.set(0, 0.12, -0.46)

      const tailStem = new Mesh(
        new CylinderGeometry(0.05, 0.08, 0.24, 6),
        new MeshStandardMaterial({ color: 0x709cb0, roughness: 0.58, flatShading: true }),
      )
      tailStem.rotation.x = Math.PI / 2
      tailStem.castShadow = true
      tail.add(tailStem)

      const tailFin = new Mesh(
        new ConeGeometry(0.18, 0.36, 4),
        new MeshStandardMaterial({ color: 0x5f87a3, roughness: 0.48, metalness: 0.04, flatShading: true }),
      )
      tailFin.rotation.x = -Math.PI / 2
      tailFin.scale.set(1, 1, 0.18)
      tailFin.position.z = -0.16
      tailFin.castShadow = true
      tail.add(tailFin)
      group.add(tail)

      const dorsalFin = new Mesh(
        new ConeGeometry(0.09, 0.22, 4),
        new MeshStandardMaterial({ color: 0x6a93a7, roughness: 0.54, flatShading: true }),
      )
      dorsalFin.scale.set(0.42, 1, 0.82)
      dorsalFin.position.set(0, 0.3, -0.03)
      dorsalFin.castShadow = true
      group.add(dorsalFin)

      for (const side of [-1, 1]) {
        const sideFin = new Mesh(
          new BoxGeometry(0.16, 0.025, 0.14),
          new MeshStandardMaterial({ color: 0x6d97a9, roughness: 0.6, flatShading: true }),
        )
        sideFin.position.set(side * 0.19, 0.08, -0.02)
        sideFin.rotation.z = side * 0.56
        sideFin.rotation.y = side * 0.18
        sideFin.castShadow = true
        group.add(sideFin)
      }

      for (const side of [-1, 1]) {
        const eye = new Mesh(
          new SphereGeometry(0.03, 8, 8),
          new MeshStandardMaterial({ color: 0x101b20, roughness: 0.4 }),
        )
        eye.position.set(side * 0.095, 0.18, 0.34)
        group.add(eye)
      }

      const snout = new Mesh(
        new SphereGeometry(0.07, 8, 8),
        new MeshStandardMaterial({ color: 0xd9ecea, roughness: 0.34, flatShading: true }),
      )
      snout.scale.set(0.72, 0.5, 0.62)
      snout.position.set(0, 0.1, 0.48)
      group.add(snout)

      for (const [inner, outer] of [
        [0.2, 0.31],
        [0.34, 0.47],
      ] as Array<[number, number]>) {
        const ring = new Mesh(
          new RingGeometry(inner, outer, 18),
          new MeshStandardMaterial({
            color: 0xd9f7ff,
            emissive: 0x8dcfe4,
            roughness: 0.2,
            metalness: 0.04,
            transparent: true,
            opacity: 0.2,
            side: DoubleSide,
          }),
        )
        ring.rotation.x = -Math.PI / 2
        ring.position.y = 0.02
        group.add(ring)
        splashRings.push(ring)
      }

      for (const [x, z] of [
        [-0.18, -0.04],
        [0.18, 0.02],
        [0, -0.18],
      ] as Array<[number, number]>) {
        const spike = new Mesh(
          new ConeGeometry(0.05, 0.18, 4),
          new MeshStandardMaterial({
            color: 0xe8fbff,
            emissive: 0xa4ddf0,
            roughness: 0.18,
            metalness: 0.02,
            transparent: true,
            opacity: 0.42,
            flatShading: true,
          }),
        )
        spike.scale.set(0.82, 1, 0.56)
        spike.position.set(x, 0.1, z)
        group.add(spike)
        splashSpikes.push(spike)
      }
    } else if (prey.kind === 'frog') {
      const belly = new Mesh(
        new SphereGeometry(0.14, 10, 8),
        new MeshStandardMaterial({ color: 0xb4c089, roughness: 0.76, flatShading: true }),
      )
      belly.scale.set(0.9, 0.42, 0.74)
      belly.position.set(0, 0.07, 0.08)
      group.add(belly)

      head = new Group()
      head.position.set(0, 0.2, 0.2)

      const headMesh = new Mesh(
        new SphereGeometry(0.15, 10, 8),
        new MeshStandardMaterial({ color: 0x739056, roughness: 0.82, flatShading: true }),
      )
      headMesh.scale.set(1.08, 0.72, 0.88)
      headMesh.castShadow = true
      head.add(headMesh)

      const snout = new Mesh(
        new SphereGeometry(0.08, 8, 8),
        new MeshStandardMaterial({ color: 0xaebd84, roughness: 0.74, flatShading: true }),
      )
      snout.scale.set(1.12, 0.6, 0.92)
      snout.position.set(0, -0.04, 0.11)
      head.add(snout)

      for (const side of [-1, 1]) {
        const eyeBulb = new Mesh(
          new SphereGeometry(0.055, 8, 8),
          new MeshStandardMaterial({ color: 0xc8d79a, roughness: 0.38, flatShading: true }),
        )
        eyeBulb.position.set(side * 0.1, 0.09, 0.01)
        head.add(eyeBulb)

        const pupil = new Mesh(
          new SphereGeometry(0.024, 8, 8),
          new MeshStandardMaterial({ color: 0x11140d, roughness: 0.28 }),
        )
        pupil.position.set(side * 0.1, 0.1, 0.04)
        head.add(pupil)
      }

      group.add(head)

      accent = new Mesh(
        new SphereGeometry(0.08, 8, 8),
        new MeshStandardMaterial({ color: 0xc2d294, roughness: 0.7, flatShading: true, transparent: true, opacity: 0.88 }),
      )
      accent.scale.set(0.82, 0.34, 0.76)
      accent.position.set(0, 0.06, 0.24)
      group.add(accent)

      for (const [x, z, length, thickness, angle] of [
        [-0.18, 0.08, 0.16, 0.048, -0.42],
        [0.18, 0.08, 0.16, 0.048, 0.42],
        [-0.22, -0.22, 0.28, 0.072, -0.82],
        [0.22, -0.22, 0.28, 0.072, 0.82],
      ] as Array<[number, number, number, number, number]>) {
        const legRoot = new Group()
        legRoot.position.set(x, 0.08, z)

        const upperLeg = new Mesh(
          new CylinderGeometry(thickness * 0.7, thickness, length, 6),
          new MeshStandardMaterial({ color: z < 0 ? 0x6b8450 : 0x7a965d, roughness: 0.84, flatShading: true }),
        )
        upperLeg.position.y = -length * 0.34
        upperLeg.rotation.z = angle
        upperLeg.castShadow = true
        legRoot.add(upperLeg)

        const foot = new Mesh(
          new SphereGeometry(thickness * 0.85, 8, 8),
          new MeshStandardMaterial({ color: 0x90ab6c, roughness: 0.8, flatShading: true }),
        )
        foot.scale.set(1.3, 0.46, 1.8)
        foot.position.set(Math.sin(angle) * length * 0.38, -length * 0.68, Math.max(0.01, Math.cos(angle) * length * 0.12))
        foot.castShadow = true
        legRoot.add(foot)

        group.add(legRoot)
        limbRoots.push(legRoot)
      }
    } else if (prey.kind === 'squirrel') {
      tail = new Group()
      tail.position.set(0, 0.2, -0.26)
      const tailMaterial = new MeshStandardMaterial({ color: 0x8a4f30, roughness: 0.88, flatShading: true })
      for (const [y, z, radius] of [
        [0.06, -0.06, 0.11],
        [0.22, -0.1, 0.135],
        [0.4, -0.04, 0.15],
        [0.54, 0.06, 0.12],
      ] as Array<[number, number, number]>) {
        const plume = new Mesh(new SphereGeometry(radius, 8, 7), tailMaterial)
        plume.scale.set(0.82, 1.12, 0.92)
        plume.position.set(0, y, z)
        plume.castShadow = true
        tail.add(plume)
      }
      group.add(tail)

      head = new Group()
      head.position.set(0, 0.26, 0.26)
      const squirrelHead = new Mesh(
        new SphereGeometry(0.12, 10, 8),
        new MeshStandardMaterial({ color: 0xa5673f, roughness: 0.9, flatShading: true }),
      )
      squirrelHead.scale.set(0.9, 0.86, 1.02)
      squirrelHead.castShadow = true
      head.add(squirrelHead)
      for (const side of [-1, 1]) {
        const ear = new Mesh(
          new ConeGeometry(0.035, 0.09, 4),
          new MeshStandardMaterial({ color: 0x8a4f30, roughness: 0.9, flatShading: true }),
        )
        ear.position.set(side * 0.06, 0.12, -0.01)
        head.add(ear)
        const eye = new Mesh(
          new SphereGeometry(0.02, 8, 8),
          new MeshStandardMaterial({ color: 0x14100d, roughness: 0.3, flatShading: true }),
        )
        eye.position.set(side * 0.06, 0.02, 0.09)
        head.add(eye)
      }
      group.add(head)
    } else if (prey.kind === 'hare') {
      head = new Group()
      head.position.set(0, 0.42, 0.36)
      const hareHead = new Mesh(
        new SphereGeometry(0.15, 10, 8),
        new MeshStandardMaterial({ color: 0xa08a6d, roughness: 0.92, flatShading: true }),
      )
      hareHead.scale.set(0.86, 0.9, 1.12)
      hareHead.castShadow = true
      head.add(hareHead)
      for (const side of [-1, 1]) {
        const ear = new Mesh(
          new ConeGeometry(0.05, 0.34, 5),
          new MeshStandardMaterial({ color: 0x8f7a5e, roughness: 0.92, flatShading: true }),
        )
        ear.position.set(side * 0.07, 0.26, -0.04)
        ear.rotation.x = -0.22
        ear.rotation.z = side * 0.18
        ear.castShadow = true
        head.add(ear)
        const eye = new Mesh(
          new SphereGeometry(0.024, 8, 8),
          new MeshStandardMaterial({ color: 0x14100d, roughness: 0.3, flatShading: true }),
        )
        eye.position.set(side * 0.09, 0.03, 0.08)
        head.add(eye)
      }
      group.add(head)

      accent = new Mesh(
        new SphereGeometry(0.1, 8, 8),
        new MeshStandardMaterial({ color: 0xd8cbb4, roughness: 0.92, flatShading: true }),
      )
      accent.scale.set(0.8, 0.66, 0.8)
      accent.position.set(0, 0.28, -0.44)
      group.add(accent)
    } else if (prey.kind === 'bird') {
      accent = new Mesh(
        new SphereGeometry(0.12, 8, 8),
        new MeshStandardMaterial({ color: 0xd7c9ae, roughness: 0.84, flatShading: true }),
      )
      accent.scale.set(0.72, 0.34, 0.8)
      accent.position.set(0, 0.13, 0.18)
      group.add(accent)

      head = new Group()
      head.position.set(0, 0.25, 0.22)

      const headMesh = new Mesh(
        new SphereGeometry(0.11, 10, 8),
        new MeshStandardMaterial({ color: 0x836d4f, roughness: 0.88, flatShading: true }),
      )
      headMesh.scale.set(0.96, 0.82, 1.02)
      headMesh.castShadow = true
      head.add(headMesh)

      const beak = new Mesh(
        new ConeGeometry(0.035, 0.18, 4),
        new MeshStandardMaterial({ color: 0xc69b56, roughness: 0.8, flatShading: true }),
      )
      beak.rotation.x = -Math.PI / 2
      beak.position.set(0, -0.01, 0.16)
      beak.castShadow = true
      head.add(beak)

      for (const side of [-1, 1]) {
        const eye = new Mesh(
          new SphereGeometry(0.022, 8, 8),
          new MeshStandardMaterial({ color: 0x14100d, roughness: 0.3, flatShading: true }),
        )
        eye.position.set(side * 0.05, 0.025, 0.07)
        head.add(eye)
      }
      group.add(head)

      tail = new Group()
      tail.position.set(0, 0.18, -0.24)
      for (const [x, y, z, rotZ] of [
        [-0.06, 0, -0.06, 0.18],
        [0.06, 0.02, -0.04, -0.18],
        [0, -0.02, -0.08, 0],
      ] as Array<[number, number, number, number]>) {
        const feather = new Mesh(
          new BoxGeometry(0.08, 0.02, 0.24),
          new MeshStandardMaterial({ color: 0x6f593f, roughness: 0.88, flatShading: true }),
        )
        feather.position.set(x, y, z)
        feather.rotation.z = rotZ
        feather.castShadow = true
        tail.add(feather)
      }
      group.add(tail)

      for (const side of [-1, 1]) {
        const wingRoot = new Group()
        wingRoot.position.set(side * 0.14, 0.22, 0.03)

        const wing = new Mesh(
          new BoxGeometry(0.34, 0.03, 0.18),
          new MeshStandardMaterial({ color: 0x6c563f, roughness: 0.88, flatShading: true }),
        )
        wing.position.set(side * 0.08, 0, -0.01)
        wing.rotation.y = side * 0.14
        wing.rotation.z = side * 0.22
        wing.castShadow = true
        wingRoot.add(wing)
        group.add(wingRoot)
        limbRoots.push(wingRoot)
      }

      for (const side of [-1, 1]) {
        const legRoot = new Group()
        legRoot.position.set(side * 0.06, 0.08, 0.07)

        const leg = new Mesh(
          new CylinderGeometry(0.014, 0.02, 0.2, 5),
          new MeshStandardMaterial({ color: 0xb98d54, roughness: 0.86, flatShading: true }),
        )
        leg.position.y = -0.08
        leg.castShadow = true
        legRoot.add(leg)

        const foot = new Mesh(
          new BoxGeometry(0.08, 0.012, 0.06),
          new MeshStandardMaterial({ color: 0xbf9458, roughness: 0.84, flatShading: true }),
        )
        foot.position.set(0, -0.17, 0.03)
        foot.castShadow = true
        legRoot.add(foot)

        group.add(legRoot)
        limbRoots.push(legRoot)
      }
    } else if (prey.kind === 'rabbit') {
      accent = new Mesh(
        new SphereGeometry(0.16, 8, 8),
        new MeshStandardMaterial({ color: 0xd8cbb4, roughness: 0.92, flatShading: true }),
      )
      accent.scale.set(0.84, 0.34, 0.96)
      accent.position.set(0, 0.1, 0.18)
      group.add(accent)

      head = new Group()
      head.position.set(0, 0.27, 0.3)

      const headMesh = new Mesh(
        new SphereGeometry(0.14, 10, 8),
        new MeshStandardMaterial({ color: 0x93775c, roughness: 0.94, flatShading: true }),
      )
      headMesh.scale.set(0.96, 0.84, 1.02)
      headMesh.castShadow = true
      head.add(headMesh)

      const muzzle = new Mesh(
        new SphereGeometry(0.07, 8, 8),
        new MeshStandardMaterial({ color: 0xd5c7b2, roughness: 0.92, flatShading: true }),
      )
      muzzle.scale.set(0.94, 0.6, 0.88)
      muzzle.position.set(0, -0.02, 0.12)
      head.add(muzzle)

      const nose = new Mesh(
        new SphereGeometry(0.02, 8, 8),
        new MeshStandardMaterial({ color: 0x2a1d18, roughness: 0.4, flatShading: true }),
      )
      nose.position.set(0, 0, 0.18)
      head.add(nose)

      for (const side of [-1, 1]) {
        const ear = new Mesh(
          new BoxGeometry(0.08, 0.36, 0.05),
          new MeshStandardMaterial({ color: 0xa18468, roughness: 0.92, flatShading: true }),
        )
        ear.position.set(side * 0.08, 0.24, -0.02)
        ear.rotation.z = side * 0.12
        ear.castShadow = true
        head.add(ear)

        const innerEar = new Mesh(
          new BoxGeometry(0.04, 0.24, 0.025),
          new MeshStandardMaterial({ color: 0xd8b8b2, roughness: 0.9, flatShading: true }),
        )
        innerEar.position.set(side * 0.08, 0.24, 0.01)
        innerEar.rotation.z = side * 0.12
        head.add(innerEar)

        const eye = new Mesh(
          new SphereGeometry(0.02, 8, 8),
          new MeshStandardMaterial({ color: 0x17120f, roughness: 0.3, flatShading: true }),
        )
        eye.position.set(side * 0.06, 0.05, 0.09)
        head.add(eye)
      }
      group.add(head)

      tail = new Group()
      tail.position.set(0, 0.17, -0.3)
      const tailPuff = new Mesh(
        new SphereGeometry(0.08, 8, 8),
        new MeshStandardMaterial({ color: 0xe8e2d8, roughness: 0.9, flatShading: true }),
      )
      tailPuff.scale.set(0.9, 0.74, 0.92)
      tailPuff.castShadow = true
      tail.add(tailPuff)
      group.add(tail)

      for (const [x, z, length, thickness] of [
        [-0.13, 0.18, 0.22, 0.04],
        [0.13, 0.18, 0.22, 0.04],
        [-0.16, -0.12, 0.32, 0.06],
        [0.16, -0.12, 0.32, 0.06],
      ] as Array<[number, number, number, number]>) {
        const legRoot = new Group()
        legRoot.position.set(x, 0.1, z)

        const upperLeg = new Mesh(
          new CylinderGeometry(thickness * 0.7, thickness, length, 6),
          new MeshStandardMaterial({ color: z < 0 ? 0x866d56 : 0x95785d, roughness: 0.94, flatShading: true }),
        )
        upperLeg.position.y = -length * 0.34
        upperLeg.castShadow = true
        legRoot.add(upperLeg)

        const paw = new Mesh(
          new SphereGeometry(thickness * 0.92, 8, 8),
          new MeshStandardMaterial({ color: 0xa8896b, roughness: 0.94, flatShading: true }),
        )
        paw.scale.set(1.2, 0.4, 1.5)
        paw.position.set(0, -length * 0.68, 0.05)
        paw.castShadow = true
        legRoot.add(paw)

        group.add(legRoot)
        limbRoots.push(legRoot)
      }
    } else {
      accent = new Mesh(
        new SphereGeometry(0.16, 10, 8),
        new MeshStandardMaterial({ color: 0xb49976, roughness: 0.94, flatShading: true }),
      )
      accent.scale.set(0.74, 0.36, 0.86)
      accent.position.set(0, 0.08, 0.16)
      group.add(accent)

      head = new Group()
      head.position.set(0, 0.21, 0.32)

      const headMesh = new Mesh(
        new SphereGeometry(0.14, 10, 8),
        new MeshStandardMaterial({ color: 0x7a634f, roughness: 0.94, flatShading: true }),
      )
      headMesh.scale.set(0.96, 0.76, 1.08)
      headMesh.castShadow = true
      head.add(headMesh)

      const muzzle = new Mesh(
        new SphereGeometry(0.08, 8, 8),
        new MeshStandardMaterial({ color: 0xc4ab89, roughness: 0.9, flatShading: true }),
      )
      muzzle.scale.set(0.88, 0.58, 0.84)
      muzzle.position.set(0, -0.02, 0.12)
      head.add(muzzle)

      const nose = new Mesh(
        new SphereGeometry(0.026, 8, 8),
        new MeshStandardMaterial({ color: 0x251b18, roughness: 0.55, flatShading: true }),
      )
      nose.position.set(0, -0.02, 0.19)
      head.add(nose)

      for (const side of [-1, 1]) {
        const ear = new Mesh(
          new SphereGeometry(0.05, 8, 8),
          new MeshStandardMaterial({ color: 0x876b56, roughness: 0.92, flatShading: true }),
        )
        ear.scale.set(0.82, 0.26, 0.68)
        ear.position.set(side * 0.08, 0.1, -0.02)
        ear.rotation.x = 0.25
        ear.castShadow = true
        head.add(ear)

        const eye = new Mesh(
          new SphereGeometry(0.024, 8, 8),
          new MeshStandardMaterial({ color: 0x17120e, roughness: 0.36, flatShading: true }),
        )
        eye.position.set(side * 0.07, 0.03, 0.11)
        head.add(eye)

        for (const whiskerSide of [-1, 1]) {
          const whisker = new Mesh(
            new BoxGeometry(0.09, 0.006, 0.01),
            new MeshStandardMaterial({ color: 0xdbd1c4, roughness: 0.9, flatShading: true }),
          )
          whisker.position.set(side * 0.05, -0.015 + whiskerSide * 0.014, 0.17)
          whisker.rotation.y = side * 0.35
          whisker.rotation.z = whiskerSide * 0.18
          head.add(whisker)
        }
      }

      group.add(head)

      tail = new Group()
      tail.position.set(0, 0.15, -0.48)

      const tailBase = new Mesh(
        new CylinderGeometry(0.048, 0.068, 0.28, 6),
        new MeshStandardMaterial({ color: 0x735842, roughness: 0.94, flatShading: true }),
      )
      tailBase.rotation.x = Math.PI / 2
      tailBase.castShadow = true
      tail.add(tailBase)

      const tailTip = new Mesh(
        new SphereGeometry(0.06, 8, 8),
        new MeshStandardMaterial({ color: 0x7b5e48, roughness: 0.92, flatShading: true }),
      )
      tailTip.scale.set(0.8, 0.62, 1.55)
      tailTip.position.set(0, 0, -0.17)
      tailTip.castShadow = true
      tail.add(tailTip)
      group.add(tail)

      for (const [x, z, length, thickness] of [
        [-0.16, 0.16, 0.18, 0.05],
        [0.16, 0.16, 0.18, 0.05],
        [-0.18, -0.14, 0.2, 0.06],
        [0.18, -0.14, 0.2, 0.06],
      ] as Array<[number, number, number, number]>) {
        const legRoot = new Group()
        legRoot.position.set(x, 0.08, z)

        const upperLeg = new Mesh(
          new CylinderGeometry(thickness * 0.72, thickness, length, 6),
          new MeshStandardMaterial({ color: z < 0 ? 0x6f5541 : 0x836750, roughness: 0.94, flatShading: true }),
        )
        upperLeg.position.y = -length * 0.34
        upperLeg.castShadow = true
        legRoot.add(upperLeg)

        const paw = new Mesh(
          new SphereGeometry(thickness * 0.92, 8, 8),
          new MeshStandardMaterial({ color: 0x8b7057, roughness: 0.94, flatShading: true }),
        )
        paw.scale.set(1.18, 0.42, 1.48)
        paw.position.set(0, -length * 0.68, 0.05)
        paw.castShadow = true
        legRoot.add(paw)

        group.add(legRoot)
        limbRoots.push(legRoot)
      }
    }

    const highlight = new Mesh(
      new RingGeometry(0.32, 0.48, 18),
      new MeshStandardMaterial({ color: 0xd89d62, side: DoubleSide, transparent: true, opacity: 0, depthWrite: false }),
    )
    highlight.rotation.x = -Math.PI / 2
    highlight.position.y = Math.max(0.012, 0.04 - groundClearance)
    group.add(highlight)

    return {
      root: group,
      body,
      highlight,
      head,
      tail,
      limbRoots,
      accent,
      splashRings,
      splashSpikes,
      rat,
      facing: initialFacing,
      lastPosition: new Vector3(prey.position.x, preySurfaceY + groundClearance, prey.position.z),
      gaitPhase: Math.random() * Math.PI * 2,
    }
  }

  private createCatVisual(cat: CatState): CatVisual {
    const group = new Group()
    group.position.set(cat.position.x, cat.position.y, cat.position.z)
    const initialFacing = cat.facing
    group.rotation.y = initialFacing + CAT_MODEL_FACING_OFFSET

    const buildValues = getBuildValues(cat.appearance.build)
    const palette = cat.appearance.palette
    const furColor = new Color(palette?.base ?? cat.appearance.meshColor)
    const accentColor = new Color(palette?.accent ?? cat.appearance.accentColor)
    const chestColor = new Color(palette?.chest ?? cat.appearance.chestColor ?? furColor.clone().lerp(new Color(0xf4ede1), 0.18).getHex())
    const pawColor = new Color(palette?.paws ?? cat.appearance.pawColor ?? cat.appearance.accentColor)
    const muzzleColor = new Color(palette?.muzzle ?? cat.appearance.muzzleColor ?? chestColor.getHex())
    const markingColor = new Color(palette?.markings ?? cat.appearance.patternColor ?? cat.appearance.accentColor)
    const furMaterial = new MeshStandardMaterial({ color: furColor, roughness: 1, flatShading: true })
    const chestMaterial = new MeshStandardMaterial({ color: chestColor, roughness: 1, flatShading: true })
    const pawMaterial = new MeshStandardMaterial({ color: pawColor, roughness: 1, flatShading: true })
    const muzzleMaterial = new MeshStandardMaterial({ color: muzzleColor, roughness: 1, flatShading: true })
    const markingMaterial = new MeshStandardMaterial({ color: markingColor, roughness: 1, flatShading: true })
    const scarMaterial = new MeshStandardMaterial({ color: furColor.clone().lerp(new Color(0xe5dde0), 0.42), roughness: 1, flatShading: true })
    const eyeMaterial = new MeshStandardMaterial({ color: getAppearanceEyeColor(cat.appearance), roughness: 0.35, emissive: 0x111111, flatShading: true })
    const pupilMaterial = new MeshStandardMaterial({ color: 0x111111, roughness: 0.7, flatShading: true })
    const noseMaterial = new MeshStandardMaterial({ color: 0x7a5966, roughness: 0.8, flatShading: true })
    const innerEarMaterial = new MeshStandardMaterial({ color: accentColor.clone().lerp(new Color(0xeec7c0), 0.42), roughness: 0.95, flatShading: true })

    const body = new Mesh(new SphereGeometry(0.6, 16, 12), furMaterial)
    body.castShadow = true
    body.receiveShadow = true
    body.scale.copy(buildValues.body)
    body.position.set(-0.04, 0.88, 0)
    group.add(body)

    const chest = new Mesh(new SphereGeometry(0.36, 16, 12), chestMaterial)
    chest.castShadow = true
    chest.receiveShadow = true
    chest.position.set(0.48, 0.8, 0)
    chest.scale.copy(buildValues.chest)
    group.add(chest)

    const rump = new Mesh(new SphereGeometry(0.39, 14, 10), furMaterial)
    rump.castShadow = true
    rump.receiveShadow = true
    rump.position.set(-0.72, 0.78, 0)
    rump.scale.set(1.14, 0.92, 0.86)
    group.add(rump)

    const neck = new Mesh(new SphereGeometry(0.2, 12, 10), chestMaterial)
    neck.castShadow = true
    neck.receiveShadow = true
    neck.position.set(0.72, 0.98, 0)
    neck.scale.set(0.96, 1.12, 0.76)
    group.add(neck)

    const frontPaws = [-0.21, 0.21].map((offset) => {
      const pawGroup = new Group()
      pawGroup.position.set(0.36, 0.16, offset)

      const foreleg = new Mesh(new CylinderGeometry(0.055, 0.068, 0.46, 6), furMaterial)
      foreleg.castShadow = true
      foreleg.receiveShadow = true
      foreleg.position.y = 0.23
      pawGroup.add(foreleg)

      const paw = new Mesh(new SphereGeometry(0.1, 10, 8), pawMaterial)
      paw.castShadow = true
      paw.receiveShadow = true
      paw.position.set(0.02, 0.01, 0)
      paw.scale.set(1, 0.68, 1.04)
      pawGroup.add(paw)

      group.add(pawGroup)
      return pawGroup
    })

    const rearPaws = [-0.24, 0.24].map((offset) => {
      const pawGroup = new Group()
      pawGroup.position.set(-0.56, 0.16, offset)

      const hindleg = new Mesh(new CylinderGeometry(0.065, 0.082, 0.42, 6), furMaterial)
      hindleg.castShadow = true
      hindleg.receiveShadow = true
      hindleg.position.y = 0.21
      pawGroup.add(hindleg)

      const paw = new Mesh(new SphereGeometry(0.105, 10, 8), pawMaterial)
      paw.castShadow = true
      paw.receiveShadow = true
      paw.position.set(0, 0, 0)
      paw.scale.set(1.06, 0.7, 1.08)
      pawGroup.add(paw)

      group.add(pawGroup)
      return pawGroup
    })

    const head = new Group()
    head.position.set(0.98, 1.22, 0)
    group.add(head)

    const skull = new Mesh(new SphereGeometry(0.39, 16, 12), furMaterial)
    skull.castShadow = true
    skull.receiveShadow = true
    skull.scale.copy(buildValues.head)
    head.add(skull)

    const cheekMeshes = [-0.17, 0.17].map((offset) => {
      const cheek = new Mesh(new SphereGeometry(0.15, 10, 8), chestMaterial)
      cheek.position.set(0.19, -0.04, offset)
      cheek.scale.set(1.22, 0.9, 0.94)
      head.add(cheek)
      return cheek
    })

    const muzzle = new Mesh(new SphereGeometry(0.18, 12, 10), muzzleMaterial)
    muzzle.position.set(0.34, -0.08, 0)
    muzzle.scale.set(1.34, 0.92, 0.94)
    head.add(muzzle)

    const nose = new Mesh(new SphereGeometry(0.046, 10, 8), noseMaterial)
    nose.position.set(0.49, -0.045, 0)
    nose.scale.set(1.08, 0.7, 0.74)
    head.add(nose)

    const eyes = [-0.16, 0.16].map((offset) => {
      const eye = new Mesh(new SphereGeometry(0.105, 12, 10), eyeMaterial)
      eye.position.set(0.245, 0.07, offset)
      eye.scale.set(0.76, 1.12, 0.5)
      head.add(eye)
      return eye
    })

    const pupils = [-0.16, 0.16].map((offset) => {
      const pupil = new Mesh(new SphereGeometry(0.044, 8, 8), pupilMaterial)
      pupil.position.set(0.312, 0.058, offset)
      pupil.scale.set(0.62, 1.26, 0.36)
      head.add(pupil)
      return pupil
    })

    const brows = [-0.16, 0.16].map((offset) => {
      const brow = new Mesh(new BoxGeometry(0.15, 0.024, 0.036), furMaterial)
      brow.position.set(0.24, 0.205, offset)
      brow.castShadow = true
      head.add(brow)
      return brow
    })

    const tailBase = new Group()
    tailBase.position.set(-1.04, 0.92, 0)
    tailBase.rotation.z = -0.66
    group.add(tailBase)

    const tailBaseSegment = new Mesh(new CylinderGeometry(0.055, 0.085, 0.98, 8), furMaterial)
    tailBaseSegment.castShadow = true
    tailBaseSegment.receiveShadow = true
    tailBaseSegment.rotation.z = Math.PI / 2
    tailBaseSegment.position.x = -0.48
    tailBase.add(tailBaseSegment)

    const tailTip = new Group()
    tailTip.position.x = -0.94
    tailTip.rotation.z = -0.32
    tailBase.add(tailTip)

    const tailTipSegment = new Mesh(new CylinderGeometry(0.04, 0.06, 0.78, 8), furMaterial)
    tailTipSegment.castShadow = true
    tailTipSegment.receiveShadow = true
    tailTipSegment.rotation.z = Math.PI / 2
    tailTipSegment.position.x = -0.36
    tailTip.add(tailTipSegment)

    const earRoots = [-0.18, 0.18].map((offset) => {
      const earRoot = new Group()
      earRoot.position.set(0.02, 0.31, offset)

      const ear = new Mesh(new ConeGeometry(0.125, 0.32, 4), furMaterial)
      ear.castShadow = true
      ear.receiveShadow = true
      ear.position.y = 0.16
      earRoot.add(ear)

      const innerEar = new Mesh(new ConeGeometry(0.068, 0.21, 4), innerEarMaterial)
      innerEar.position.set(0.008, 0.14, 0)
      innerEar.scale.set(0.84, 1, 0.7)
      earRoot.add(innerEar)

      head.add(earRoot)
      return earRoot
    })

    const ears = earRoots
      .map((earRoot) => earRoot.children.find((child) => child instanceof Mesh))
      .filter((ear): ear is Mesh => Boolean(ear))

    const sicknessCloud = new Group()
    sicknessCloud.visible = false
    const sicknessCloudPuffs = SICKNESS_CLOUD_PUFFS.map((puffPreset) => {
      const puff = new Mesh(
        new SphereGeometry(1, 10, 8),
        new MeshStandardMaterial({
          color: 0x8ccf5e,
          emissive: 0x2f6d22,
          emissiveIntensity: 0.16,
          roughness: 0.86,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          flatShading: true,
        }),
      )
      puff.position.set(puffPreset.x, puffPreset.y, puffPreset.z)
      puff.scale.set(puffPreset.scaleX, puffPreset.scaleY, puffPreset.scaleZ)
      puff.visible = false
      puff.raycast = () => {}
      sicknessCloud.add(puff)
      return puff
    })
    head.add(sicknessCloud)

    const statusIndicatorVisuals = createStatusIndicatorVisuals()
    for (const kind of ANIMATED_CAT_STATUS_INDICATOR_KINDS) {
      head.add(statusIndicatorVisuals[kind].group)
    }

    const makeDirtDust = new Group()
    makeDirtDust.visible = false
    const makeDirtDustPuffs = MAKE_DIRT_DUST_PUFFS.map((puffPreset) => {
      const puff = new Mesh(
        new SphereGeometry(1, 10, 8),
        new MeshStandardMaterial({
          color: 0x8b7353,
          emissive: 0x2c241a,
          emissiveIntensity: 0.04,
          roughness: 1,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          flatShading: true,
        }),
      )
      puff.position.set(puffPreset.x, puffPreset.y, puffPreset.z)
      puff.scale.set(puffPreset.scaleX, puffPreset.scaleY, puffPreset.scaleZ)
      puff.visible = false
      puff.raycast = () => {}
      makeDirtDust.add(puff)
      return puff
    })
    group.add(makeDirtDust)

    const markingAnchors: CatMarkingAnchors = {
      body,
      chest,
      rump,
      head,
      muzzle,
      shoulder: body,
      flank: rump,
      belly: chest,
      'front-left-paw': frontPaws[0],
      'front-right-paw': frontPaws[1],
      'rear-left-paw': rearPaws[0],
      'rear-right-paw': rearPaws[1],
      'tail-base': tailBase,
      'tail-tip': tailTip,
      ear: head,
      eye: head,
    }

    applyCoatPattern(cat.appearance, markingMaterial, body, rump, head, tailBase, markingAnchors)
    const moltPatches = createMoltPatches(cat.appearance, markingAnchors)

    if (cat.appearance.tailProfile === 'bushy') {
      tailBaseSegment.scale.set(1, 1.42, 1.42)
      tailTipSegment.scale.set(1, 1.28, 1.28)
      addMarkingPatch(tailBase, chestMaterial, { x: -0.42, y: 0.02, z: 0 }, { x: 0.48, y: 0.18, z: 0.18 })
    } else if (cat.appearance.tailProfile === 'plumed') {
      tailBaseSegment.scale.set(1, 1.2, 1.2)
      tailTipSegment.scale.set(1.06, 1.46, 1.46)
      addMarkingPatch(tailTip, chestMaterial, { x: -0.42, y: 0.02, z: 0 }, { x: 0.34, y: 0.22, z: 0.22 })
      addMarkingPatch(tailTip, chestMaterial, { x: -0.58, y: 0.04, z: 0 }, { x: 0.26, y: 0.18, z: 0.18 })
    }

    for (const feature of cat.appearance.distinctiveFeatures) {
      if (feature.type === 'crooked-jaw') {
        muzzle.position.z += 0.1
        muzzle.rotation.y = 0.28
        nose.position.z += 0.1
        nose.position.x += 0.03
        head.rotation.z -= 0.06
        cheekMeshes[0].scale.z = 0.72
        cheekMeshes[1].position.z += 0.05
        continue
      }

      if (feature.type === 'ear-notch') {
        const earIndex = feature.side === 'right' ? 1 : 0
        const ear = ears[earIndex]
        if (ear) {
          ear.scale.y *= 0.78
          ear.position.y -= 0.03
        }
        continue
      }

      if (feature.type === 'torn-ear') {
        const earIndex = feature.side === 'right' ? 1 : 0
        const ear = ears[earIndex]
        if (ear) {
          ear.scale.y *= 0.64
          ear.scale.z *= 0.78
          ear.rotation.z += feature.side === 'right' ? -0.18 : 0.18
          addScarMark(earRoots[earIndex], scarMaterial, { x: 0.02, y: 0.14, z: 0 }, feature.side === 'right' ? -0.62 : 0.62, 0.1)
        }
        continue
      }

      if (feature.type === 'damaged-eye') {
        const eyeIndex = feature.side === 'right' ? 1 : 0
        const eye = eyes[eyeIndex]
        const pupil = pupils[eyeIndex]
        if (eye) {
          ;(eye.material as MeshStandardMaterial).color.set(feature.color ?? 0xcfd4d6)
          eye.scale.y *= 0.58
        }
        if (pupil) {
          pupil.visible = false
        }
        addScarMark(head, scarMaterial, { x: 0.28, y: 0.1, z: feature.side === 'right' ? 0.18 : -0.18 }, feature.side === 'right' ? -0.62 : 0.62, feature.length ?? 0.18)
        continue
      }

      if (feature.type === 'missing-limb') {
        const limb =
          feature.appendage === 'front-right'
            ? frontPaws[1]
            : feature.appendage === 'rear-left'
              ? rearPaws[0]
              : feature.appendage === 'rear-right'
                ? rearPaws[1]
                : frontPaws[0]
        for (const child of limb.children) {
          child.visible = false
        }
        const stump = new Mesh(new SphereGeometry(0.1, 10, 8), scarMaterial)
        stump.position.set(0, 0.17, 0)
        stump.scale.set(1.05, 0.72, 1.08)
        stump.castShadow = true
        limb.add(stump)
        continue
      }

      if (feature.type === 'missing-tail') {
        tailBaseSegment.visible = false
        tailTipSegment.visible = false
        tailTip.visible = false
        const stump = new Mesh(new SphereGeometry(0.12, 10, 8), scarMaterial)
        stump.position.set(-0.12, 0, 0)
        stump.scale.set(1.2, 0.86, 0.86)
        stump.castShadow = true
        tailBase.add(stump)
        continue
      }

      if (feature.type === 'tail-kink') {
        tailTip.position.y += 0.08
        tailTip.position.z += feature.side === 'right' ? 0.08 : feature.side === 'left' ? -0.08 : 0
        addScarMark(tailBase, scarMaterial, { x: -0.62, y: 0.02, z: 0 }, feature.rotation ?? 0.26, feature.length ?? 0.14)
        continue
      }

      if (feature.type === 'scar') {
        if (feature.placement === 'muzzle') {
          addScarMark(head, scarMaterial, { x: 0.36, y: 0.02, z: feature.side === 'right' ? 0.12 : -0.12 }, feature.rotation ?? 0.52, feature.length ?? 0.16)
        } else if (feature.placement === 'eye') {
          addScarMark(head, scarMaterial, { x: 0.28, y: 0.1, z: feature.side === 'right' ? 0.18 : -0.18 }, feature.rotation ?? (feature.side === 'right' ? -0.62 : 0.62), feature.length ?? 0.18)
        } else if (feature.placement === 'shoulder') {
          addScarMark(body, scarMaterial, { x: 0.36, y: 0.28, z: feature.side === 'right' ? 0.34 : -0.34 }, feature.rotation ?? 0.44, feature.length ?? 0.2)
        } else if (feature.placement === 'flank') {
          addScarMark(rump, scarMaterial, { x: -0.04, y: 0.18, z: feature.side === 'right' ? 0.28 : -0.28 }, feature.rotation ?? 0.34, feature.length ?? 0.22)
        } else if (feature.placement === 'tail' || feature.placement === 'tail-base') {
          addScarMark(tailBase, scarMaterial, { x: -0.34, y: 0.02, z: feature.side === 'right' ? 0.08 : feature.side === 'left' ? -0.08 : 0 }, feature.rotation ?? 0.2, feature.length ?? 0.18)
        }
      }
    }

    const ring = new Mesh(
      new RingGeometry(0.9, 1.18, 28),
      new MeshStandardMaterial({ color: 0xf0d189, side: DoubleSide, transparent: true, opacity: 0, depthWrite: false }),
    )
    ring.rotation.x = -Math.PI / 2
    ring.position.y = CAT_SELECTION_RING_HEIGHT
    group.add(ring)

    return {
      root: group,
      body,
      chest,
      rump,
      head,
      eyes,
      pupils,
      brows,
      earRoots,
      frontPaws,
      rearPaws,
      tailBase,
      tailTip,
      tailSegments: [tailBaseSegment, tailTipSegment],
      ears,
      moltPatches,
      dynamicFeatureMeshes: [],
      dynamicFeatureSignature: '',
      ring,
      sicknessCloud,
      sicknessCloudPuffs,
      makeDirtDust,
      makeDirtDustPuffs,
      statusIndicatorVisuals,
      facing: initialFacing,
      lastPosition: new Vector3(cat.position.x, cat.position.y, cat.position.z),
      gaitPhase: Math.random() * Math.PI * 2,
      nestShift: new Vector3(),
    }
  }

  private createPredatorRaidVisual(kind: Exclude<PredatorRaidKind, 'rat-attack'>): PredatorRaidVisual {
    const group = new Group()

    const config =
      kind === 'badger-raid'
        ? {
            furColor: 0x4e4c4a,
            chestColor: 0xf1ece1,
            darkColor: 0x1c1b1a,
            eyeColor: 0xc9bf86,
            eyeEmissive: 0x14110a,
            noseColor: 0x231717,
            bodyPosition: [-0.04, 0.84, 0] as const,
            bodyScale: [1.62, 0.74, 0.9] as const,
            chestPosition: [0.48, 0.78, 0] as const,
            chestScale: [1.14, 0.88, 0.92] as const,
            rumpPosition: [-0.82, 0.74, 0] as const,
            rumpScale: [1.26, 0.84, 0.92] as const,
            frontPawX: 0.4,
            frontPawOffsets: [-0.24, 0.24] as const,
            frontLegGeometry: [0.07, 0.09, 0.54] as const,
            frontLegY: 0.27,
            frontPawScale: [1.16, 0.7, 1.12] as const,
            rearPawX: -0.58,
            rearPawOffsets: [-0.24, 0.24] as const,
            rearLegGeometry: [0.08, 0.1, 0.5] as const,
            rearLegY: 0.25,
            rearPawScale: [1.18, 0.68, 1.12] as const,
            headPosition: [0.94, 1.04, 0] as const,
            skullScale: [1.28, 0.84, 0.9] as const,
            muzzleGeometry: [0.12, 0.19, 0.4] as const,
            muzzlePosition: [0.32, -0.04, 0] as const,
            nosePosition: [0.58, -0.03, 0] as const,
            earX: 0.01,
            earY: 0.22,
            earOffset: 0.2,
            earOuterGeometry: [0.12, 0.34] as const,
            earInnerGeometry: [0.05, 0.18] as const,
            earRotationX: 0.1,
            tailBasePosition: [-1.02, 0.9, 0] as const,
            tailBaseRotationZ: -0.16,
            tailBaseGeometry: [0.1, 0.13, 0.88] as const,
            tailBaseX: -0.42,
            tailBaseScale: 1.16,
            tailTipPositionX: -0.78,
            tailTipRotationZ: 0.02,
            tailTipGeometry: [0.08, 0.1, 0.64] as const,
            tailTipX: -0.3,
            tailTipScale: 1.04,
          }
        : kind === 'dog-raid'
          ? {
              furColor: 0x8a7557,
              chestColor: 0xd8c7ad,
              darkColor: 0x33261d,
              eyeColor: 0xcdb97f,
              eyeEmissive: 0x171209,
              noseColor: 0x251a15,
              bodyPosition: [-0.02, 0.98, 0] as const,
              bodyScale: [1.66, 0.9, 0.82] as const,
              chestPosition: [0.6, 0.9, 0] as const,
              chestScale: [1.18, 1.02, 0.9] as const,
              rumpPosition: [-0.88, 0.88, 0] as const,
              rumpScale: [1.22, 0.96, 0.84] as const,
              frontPawX: 0.48,
              frontPawOffsets: [-0.2, 0.2] as const,
              frontLegGeometry: [0.06, 0.075, 0.68] as const,
              frontLegY: 0.34,
              frontPawScale: [1.12, 0.7, 1.04] as const,
              rearPawX: -0.62,
              rearPawOffsets: [-0.22, 0.22] as const,
              rearLegGeometry: [0.075, 0.095, 0.62] as const,
              rearLegY: 0.31,
              rearPawScale: [1.16, 0.68, 1.08] as const,
              headPosition: [1.08, 1.24, 0] as const,
              skullScale: [1.28, 0.92, 0.86] as const,
              muzzleGeometry: [0.11, 0.18, 0.56] as const,
              muzzlePosition: [0.42, -0.07, 0] as const,
              nosePosition: [0.72, -0.05, 0] as const,
              earX: 0.02,
              earY: 0.28,
              earOffset: 0.2,
              earOuterGeometry: [0.1, 0.46] as const,
              earInnerGeometry: [0.05, 0.26] as const,
              earRotationX: 0.42,
              tailBasePosition: [-1.18, 1.02, 0] as const,
              tailBaseRotationZ: -0.08,
              tailBaseGeometry: [0.08, 0.11, 1.06] as const,
              tailBaseX: -0.52,
              tailBaseScale: 1.12,
              tailTipPositionX: -0.96,
              tailTipRotationZ: 0.16,
              tailTipGeometry: [0.07, 0.09, 0.88] as const,
              tailTipX: -0.42,
              tailTipScale: 1.08,
            }
          : {
              furColor: 0xb56b2a,
              chestColor: 0xe8d7b4,
              darkColor: 0x4b301f,
              eyeColor: 0xd3bf73,
              eyeEmissive: 0x15110a,
              noseColor: 0x2f1b17,
              bodyPosition: [-0.08, 0.92, 0] as const,
              bodyScale: [1.5, 0.82, 0.74] as const,
              chestPosition: [0.54, 0.84, 0] as const,
              chestScale: [1.06, 0.96, 0.84] as const,
              rumpPosition: [-0.88, 0.82, 0] as const,
              rumpScale: [1.18, 0.9, 0.82] as const,
              frontPawX: 0.44,
              frontPawOffsets: [-0.2, 0.2] as const,
              frontLegGeometry: [0.055, 0.07, 0.6] as const,
              frontLegY: 0.3,
              frontPawScale: [1.08, 0.7, 1.02] as const,
              rearPawX: -0.58,
              rearPawOffsets: [-0.22, 0.22] as const,
              rearLegGeometry: [0.07, 0.09, 0.56] as const,
              rearLegY: 0.28,
              rearPawScale: [1.12, 0.68, 1.08] as const,
              headPosition: [1.02, 1.18, 0] as const,
              skullScale: [1.22, 0.88, 0.82] as const,
              muzzleGeometry: [0.1, 0.17, 0.46] as const,
              muzzlePosition: [0.36, -0.06, 0] as const,
              nosePosition: [0.62, -0.04, 0] as const,
              earX: 0.02,
              earY: 0.26,
              earOffset: 0.2,
              earOuterGeometry: [0.12, 0.42] as const,
              earInnerGeometry: [0.06, 0.26] as const,
              earRotationX: 0,
              tailBasePosition: [-1.16, 0.98, 0] as const,
              tailBaseRotationZ: -0.28,
              tailBaseGeometry: [0.09, 0.12, 1.18] as const,
              tailBaseX: -0.58,
              tailBaseScale: 1.28,
              tailTipPositionX: -1.12,
              tailTipRotationZ: 0.08,
              tailTipGeometry: [0.08, 0.1, 0.96] as const,
              tailTipX: -0.46,
              tailTipScale: 1.2,
            }

    const furMaterial = new MeshStandardMaterial({ color: config.furColor, roughness: 1, flatShading: true })
    const chestMaterial = new MeshStandardMaterial({ color: config.chestColor, roughness: 1, flatShading: true })
    const darkMaterial = new MeshStandardMaterial({ color: config.darkColor, roughness: 1, flatShading: true })
    const eyeMaterial = new MeshStandardMaterial({ color: config.eyeColor, roughness: 0.4, emissive: config.eyeEmissive, flatShading: true })
    const noseMaterial = new MeshStandardMaterial({ color: config.noseColor, roughness: 0.9, flatShading: true })

    const body = new Mesh(new SphereGeometry(0.72, 16, 12), furMaterial)
    body.castShadow = true
    body.receiveShadow = true
    body.scale.set(config.bodyScale[0], config.bodyScale[1], config.bodyScale[2])
    body.position.set(config.bodyPosition[0], config.bodyPosition[1], config.bodyPosition[2])
    group.add(body)

    const chest = new Mesh(new SphereGeometry(0.42, 14, 12), chestMaterial)
    chest.castShadow = true
    chest.receiveShadow = true
    chest.scale.set(config.chestScale[0], config.chestScale[1], config.chestScale[2])
    chest.position.set(config.chestPosition[0], config.chestPosition[1], config.chestPosition[2])
    group.add(chest)

    const rump = new Mesh(new SphereGeometry(0.46, 14, 12), furMaterial)
    rump.castShadow = true
    rump.receiveShadow = true
    rump.scale.set(config.rumpScale[0], config.rumpScale[1], config.rumpScale[2])
    rump.position.set(config.rumpPosition[0], config.rumpPosition[1], config.rumpPosition[2])
    group.add(rump)

    const frontPaws = config.frontPawOffsets.map((offset) => {
      const pawRoot = new Group()
      pawRoot.position.set(config.frontPawX, 0.18, offset)

      const leg = new Mesh(new CylinderGeometry(...config.frontLegGeometry, 6), furMaterial)
      leg.castShadow = true
      leg.receiveShadow = true
      leg.position.y = config.frontLegY
      pawRoot.add(leg)

      const paw = new Mesh(new SphereGeometry(0.11, 10, 8), darkMaterial)
      paw.castShadow = true
      paw.receiveShadow = true
      paw.position.set(0.02, 0.02, 0)
      paw.scale.set(config.frontPawScale[0], config.frontPawScale[1], config.frontPawScale[2])
      pawRoot.add(paw)

      group.add(pawRoot)
      return pawRoot
    })

    const rearPaws = config.rearPawOffsets.map((offset) => {
      const pawRoot = new Group()
      pawRoot.position.set(config.rearPawX, 0.18, offset)

      const leg = new Mesh(new CylinderGeometry(...config.rearLegGeometry, 6), furMaterial)
      leg.castShadow = true
      leg.receiveShadow = true
      leg.position.y = config.rearLegY
      pawRoot.add(leg)

      const paw = new Mesh(new SphereGeometry(0.12, 10, 8), darkMaterial)
      paw.castShadow = true
      paw.receiveShadow = true
      paw.position.set(0, 0.02, 0)
      paw.scale.set(config.rearPawScale[0], config.rearPawScale[1], config.rearPawScale[2])
      pawRoot.add(paw)

      group.add(pawRoot)
      return pawRoot
    })

    const head = new Group()
    head.position.set(config.headPosition[0], config.headPosition[1], config.headPosition[2])
    group.add(head)

    const skull = new Mesh(new SphereGeometry(0.38, 16, 12), furMaterial)
    skull.castShadow = true
    skull.receiveShadow = true
    skull.scale.set(config.skullScale[0], config.skullScale[1], config.skullScale[2])
    head.add(skull)

    const muzzle = new Mesh(new CylinderGeometry(...config.muzzleGeometry, 6), chestMaterial)
    muzzle.castShadow = true
    muzzle.receiveShadow = true
    muzzle.rotation.z = Math.PI / 2
    muzzle.position.set(config.muzzlePosition[0], config.muzzlePosition[1], config.muzzlePosition[2])
    head.add(muzzle)

    const nose = new Mesh(new SphereGeometry(0.05, 10, 8), noseMaterial)
    nose.position.set(config.nosePosition[0], config.nosePosition[1], config.nosePosition[2])
    nose.scale.set(1.1, 0.76, 0.8)
    head.add(nose)

    const eyes = [-0.15, 0.15].map((offset) => {
      const eye = new Mesh(new SphereGeometry(0.08, 10, 8), eyeMaterial)
      eye.position.set(0.24, 0.06, offset)
      eye.scale.set(0.86, 1.1, 0.52)
      head.add(eye)
      return eye
    })

    const earRoots = [-config.earOffset, config.earOffset].map((offset) => {
      const earRoot = new Group()
      earRoot.position.set(config.earX, config.earY, offset)
      earRoot.rotation.x = config.earRotationX

      const outerEar = new Mesh(new ConeGeometry(...config.earOuterGeometry, 4), furMaterial)
      outerEar.castShadow = true
      outerEar.receiveShadow = true
      outerEar.position.y = 0.22
      earRoot.add(outerEar)

      const innerEar = new Mesh(new ConeGeometry(...config.earInnerGeometry, 4), chestMaterial)
      innerEar.position.set(0.008, 0.16, 0)
      innerEar.scale.set(0.8, 1, 0.66)
      earRoot.add(innerEar)

      head.add(earRoot)
      return earRoot
    })

    const tailBase = new Group()
    tailBase.position.set(config.tailBasePosition[0], config.tailBasePosition[1], config.tailBasePosition[2])
    tailBase.rotation.z = config.tailBaseRotationZ
    group.add(tailBase)

    const tailBaseSegment = new Mesh(new CylinderGeometry(...config.tailBaseGeometry, 8), furMaterial)
    tailBaseSegment.castShadow = true
    tailBaseSegment.receiveShadow = true
    tailBaseSegment.rotation.z = Math.PI / 2
    tailBaseSegment.position.x = config.tailBaseX
    tailBaseSegment.scale.set(1, config.tailBaseScale, config.tailBaseScale)
    tailBase.add(tailBaseSegment)

    const tailTip = new Group()
    tailTip.position.x = config.tailTipPositionX
    tailTip.rotation.z = config.tailTipRotationZ
    tailBase.add(tailTip)

    const tailTipSegment = new Mesh(new CylinderGeometry(...config.tailTipGeometry, 8), chestMaterial)
    tailTipSegment.castShadow = true
    tailTipSegment.receiveShadow = true
    tailTipSegment.rotation.z = Math.PI / 2
    tailTipSegment.position.x = config.tailTipX
    tailTipSegment.scale.set(1, config.tailTipScale, config.tailTipScale)
    tailTip.add(tailTipSegment)

    if (kind === 'badger-raid') {
      const headStripe = new Mesh(new BoxGeometry(0.6, 0.09, 0.1), chestMaterial)
      headStripe.position.set(0.18, 0.12, 0)
      head.add(headStripe)

      const muzzleStripe = new Mesh(new BoxGeometry(0.32, 0.07, 0.08), chestMaterial)
      muzzleStripe.position.set(0.46, 0.02, 0)
      head.add(muzzleStripe)
    }

    if (kind === 'dog-raid') {
      const scruff = new Mesh(new SphereGeometry(0.3, 12, 10), chestMaterial)
      scruff.castShadow = true
      scruff.receiveShadow = true
      scruff.scale.set(1.28, 0.74, 0.92)
      scruff.position.set(0.36, 0.98, 0)
      group.add(scruff)
    }

    const highlight = new Mesh(
      new RingGeometry(kind === 'dog-raid' ? 1.34 : kind === 'badger-raid' ? 1.26 : 1.2, kind === 'dog-raid' ? 1.82 : kind === 'badger-raid' ? 1.7 : 1.62, 28),
      new MeshStandardMaterial({
        color: 0xf0d189,
        emissive: 0x3f2f14,
        side: DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    )
    highlight.rotation.x = -Math.PI / 2
    highlight.position.y = 0.05
    group.add(highlight)
    this.addSeeThroughGhost(highlight)

    return {
      root: group,
      highlight,
      body,
      chest,
      head,
      frontPaws,
      rearPaws,
      tailBase,
      tailTip,
      earRoots,
      eyes,
      facing: 0,
      lastPosition: new Vector3(),
      gaitPhase: Math.random() * Math.PI * 2,
    }
  }

  private removePredatorRaidVisual(): void {
    const root = this.predatorRaidVisual?.root ?? this.ratPackVisual?.root
    if (root) {
      this.unregisterPickable(root)
      this.scene.remove(root)
      if (this.predatorRaidVisual) {
        root.traverse((node: Object3D) => {
          if (node instanceof Mesh) {
            node.geometry.dispose()
            ;(node.material as Material).dispose()
          }
        })
      } else {
        // The rat models are shared and kept; only the ring's see-through twin belongs to this raid.
        root.traverse((node: Object3D) => {
          if (node instanceof Mesh && node.userData.seeThroughGhost) {
            ;(node.material as Material).dispose()
          }
        })
      }
    }
    this.predatorRaidVisual = null
    this.ratPackVisual = null
    this.predatorRaidVisualEventId = null
  }

  private syncPredatorRaidVisual(event: ActiveWorldEvent | null): void {
    if (!event?.predatorRaid || !isPredatorRaidKind(event.kind)) {
      this.removePredatorRaidVisual()
      if (this.inspectedTarget?.type === 'predator') {
        this.inspectedTarget = null
      }
      return
    }

    if ((this.predatorRaidVisual || this.ratPackVisual) && this.predatorRaidVisualEventId === event.id) {
      return
    }

    this.removePredatorRaidVisual()
    let root: Group
    if (event.kind === 'rat-attack') {
      this.ratKit ??= new RatKit()
      this.ratPackVisual = new RatPackVisual(this.ratKit)
      this.addSeeThroughGhost(this.ratPackVisual.highlight)
      root = this.ratPackVisual.root
    } else {
      this.predatorRaidVisual = this.createPredatorRaidVisual(event.kind)
      root = this.predatorRaidVisual.root
    }
    this.predatorRaidVisualEventId = event.id
    this.scene.add(root)
    this.registerPickable(root, { type: 'predator', id: event.id })
  }

  private updatePredatorRaidVisual(event: ActiveWorldEvent | null, now: number, deltaMs: number): void {
    if (this.ratPackVisual && event?.predatorRaid) {
      this.ratPackVisual.update(event.predatorRaid, now, Math.max(0.001, deltaMs / 1000), (x, z) => this.getSurfaceHeight(x, z))
      this.applyProjectedRenderOrder(this.ratPackVisual.root, { position: event.predatorRaid.predatorPosition })
      return
    }

    const visual = this.predatorRaidVisual
    if (!visual || !event?.predatorRaid || !isPredatorRaidKind(event.kind)) {
      return
    }

    const dogRaid = event.kind === 'dog-raid'
    const badgerRaid = event.kind === 'badger-raid'
    const foxRaid = event.predatorRaid
    const deltaSeconds = Math.max(0.001, deltaMs / 1000)
    const movementX = foxRaid.predatorPosition.x - visual.lastPosition.x
    const movementZ = foxRaid.predatorPosition.z - visual.lastPosition.z
    const movementDistance = Math.hypot(movementX, movementZ)
    const predatorLunging = foxRaid.predatorAttackPhase === 'lunging'
    const predatorRecovering = foxRaid.predatorAttackPhase === 'recovering'
    const predatorShaking = foxRaid.predatorAttackPhase === 'shaking'
    const predatorThrowing = foxRaid.predatorAttackPhase === 'throwing'
    const lungeProgress = predatorLunging ? Math.min(1, foxRaid.predatorAttackPhaseElapsedMs / FOX_RAID_RENDER_FOX_LUNGE_DURATION_MS) : 0
    const recoverProgress = predatorRecovering ? Math.min(1, foxRaid.predatorAttackPhaseElapsedMs / FOX_RAID_RENDER_FOX_RECOVER_DURATION_MS) : 0
    const shakeProgress = predatorShaking ? Math.min(1, foxRaid.predatorAttackPhaseElapsedMs / 220) : 0
    const throwProgress = predatorThrowing ? Math.min(1, foxRaid.predatorAttackPhaseElapsedMs / 140) : 0
    const predatorStrikeArc = predatorLunging
      ? Math.sin(lungeProgress * Math.PI)
      : predatorShaking
        ? 1 + Math.sin(shakeProgress * Math.PI * 4) * (dogRaid ? 0.16 : 0.08)
        : predatorThrowing
          ? 0.86 + Math.sin(throwProgress * Math.PI) * (dogRaid ? 0.22 : 0.12)
          : predatorRecovering
            ? 1 - recoverProgress
            : 0
    const locomoting = movementDistance > 0.004 || foxRaid.phase === 'entering' || predatorLunging || predatorThrowing
    const crouch =
      foxRaid.phase === 'entering'
        ? badgerRaid
          ? 0.18
          : dogRaid
            ? 0.16
            : 0.14
        : predatorLunging
          ? dogRaid
            ? 0.42
            : badgerRaid
              ? 0.28
              : 0.34
          : predatorThrowing
            ? dogRaid
              ? 0.32
              : 0.24
            : predatorRecovering
              ? 0.24
              : foxRaid.phase === 'fighting'
                ? badgerRaid
                  ? 0.26
                  : dogRaid
                    ? 0.24
                    : 0.22
                : 0.16

    visual.root.position.set(foxRaid.predatorPosition.x, foxRaid.predatorPosition.y, foxRaid.predatorPosition.z)
    visual.facing = foxRaid.predatorFacing
    visual.root.rotation.y = visual.facing + CAT_MODEL_FACING_OFFSET

    const gaitRate =
      foxRaid.phase === 'entering'
        ? dogRaid
          ? 9.2
          : badgerRaid
            ? 5.8
            : 8.6
        : predatorLunging || predatorThrowing
          ? dogRaid
            ? 9.4
            : 7.6
          : foxRaid.phase === 'fighting'
            ? dogRaid
              ? 7.4
              : badgerRaid
                ? 5.2
                : 6.8
            : locomoting
              ? 4.6
              : 2.2
    visual.gaitPhase += deltaSeconds * gaitRate

    const bob = locomoting
      ? Math.abs(Math.sin(visual.gaitPhase)) * (badgerRaid ? 0.1 : dogRaid ? 0.18 : 0.16)
      : Math.sin(now * 0.0018 + foxRaid.predatorPosition.x * 0.15) * (badgerRaid ? 0.018 : 0.03)
    visual.body.position.y = (badgerRaid ? 0.86 : dogRaid ? 0.98 : 0.94) + bob * 0.36 - crouch * (badgerRaid ? 0.12 : 0.18)
    visual.chest.position.y = (badgerRaid ? 0.78 : dogRaid ? 0.9 : 0.84) + bob * 0.24 - crouch * 0.14
    visual.body.rotation.x = (badgerRaid ? -0.02 : -0.08) - crouch * (badgerRaid ? 0.18 : 0.26) - predatorStrikeArc * (dogRaid ? 0.18 : 0.14)
    visual.body.rotation.z = Math.sin(now * 0.003 + visual.gaitPhase * 0.08) * (predatorShaking && dogRaid ? 0.08 : 0.03)

    visual.head.position.x = (badgerRaid ? 0.94 : dogRaid ? 1.08 : 1.02) + predatorStrikeArc * (dogRaid ? 0.22 : badgerRaid ? 0.1 : 0.16)
    visual.head.position.y = (badgerRaid ? 1.04 : dogRaid ? 1.24 : 1.18) - crouch * 0.12 + bob * 0.08
    visual.head.rotation.x = (badgerRaid ? 0.02 : -0.08) - crouch * 0.24 + predatorStrikeArc * (dogRaid ? 0.28 : 0.22)
    visual.head.rotation.y = Math.sin(now * 0.0028 + foxRaid.predatorPosition.z * 0.11) * (badgerRaid ? 0.05 : 0.09) + (predatorShaking ? Math.sin(now * 0.06) * (dogRaid ? 0.3 : 0.12) : 0)
    visual.head.rotation.z = Math.sin(now * 0.0019 + visual.gaitPhase * 0.12) * 0.04 + (predatorThrowing ? (dogRaid ? 0.18 : 0.08) : 0)

    for (const [index, earRoot] of visual.earRoots.entries()) {
      const sign = index === 0 ? -1 : 1
      earRoot.rotation.z =
        (dogRaid ? 0.18 : badgerRaid ? -0.24 : -0.18) + sign * (dogRaid ? 0.03 : 0.08) - crouch * (dogRaid ? 0.04 : 0.06)
      earRoot.rotation.y = sign * (badgerRaid ? 0.04 : 0.08) + Math.sin(now * 0.0036 + index * 0.8) * (dogRaid ? 0.04 : 0.06)
    }

    const pawBlend = 1 - Math.exp(-deltaSeconds * 12)
    for (const [index, paw] of visual.frontPaws.entries()) {
      const phase = Math.sin(visual.gaitPhase + index * Math.PI)
      paw.position.y = MathUtils.lerp(paw.position.y, 0.18 + Math.max(0, phase) * (badgerRaid ? 0.08 : 0.12) - crouch * 0.08 + predatorStrikeArc * 0.08, pawBlend)
      paw.rotation.z = MathUtils.lerp(paw.rotation.z, phase * (badgerRaid ? 0.14 : 0.2) + predatorStrikeArc * (dogRaid ? 0.28 : 0.22), pawBlend)
    }
    for (const [index, paw] of visual.rearPaws.entries()) {
      const phase = Math.sin(visual.gaitPhase + Math.PI * 0.85 + index * Math.PI)
      paw.position.y = MathUtils.lerp(paw.position.y, 0.18 + Math.max(0, phase) * (badgerRaid ? 0.06 : 0.08) - crouch * 0.06 - predatorStrikeArc * 0.02, pawBlend)
      paw.rotation.z = MathUtils.lerp(paw.rotation.z, phase * (badgerRaid ? 0.12 : 0.16) - predatorStrikeArc * 0.06, pawBlend)
    }

    visual.tailBase.rotation.z = MathUtils.lerp(
      visual.tailBase.rotation.z,
      (badgerRaid ? -0.08 : dogRaid ? -0.12 : -0.18) - crouch * (badgerRaid ? 0.22 : dogRaid ? 0.3 : 0.4),
      1 - Math.exp(-deltaSeconds * 10),
    )
    visual.tailBase.rotation.y = MathUtils.lerp(
      visual.tailBase.rotation.y,
      Math.sin(now * 0.01 + visual.gaitPhase) * (badgerRaid ? 0.08 : dogRaid ? 0.24 : 0.18) + (predatorShaking && dogRaid ? Math.sin(now * 0.04) * 0.1 : 0),
      1 - Math.exp(-deltaSeconds * 10),
    )
    visual.tailTip.rotation.z = MathUtils.lerp(visual.tailTip.rotation.z, (badgerRaid ? -0.02 : dogRaid ? 0.14 : 0.08) + predatorStrikeArc * (dogRaid ? 0.18 : 0.12), 1 - Math.exp(-deltaSeconds * 10))
    visual.tailTip.rotation.y = MathUtils.lerp(visual.tailTip.rotation.y, Math.sin(now * 0.013 + visual.gaitPhase) * (badgerRaid ? 0.1 : dogRaid ? 0.28 : 0.22), 1 - Math.exp(-deltaSeconds * 10))

    this.applyProjectedRenderOrder(visual.root, { position: foxRaid.predatorPosition })
    visual.lastPosition.set(foxRaid.predatorPosition.x, foxRaid.predatorPosition.y, foxRaid.predatorPosition.z)
  }

  /**
   * Raid rings lie on the ground, so a tree between them and the camera used to hide them. This
   * gives a ring a fainter twin that is drawn only where something stands in front of it, so the
   * ring shows through leaves and looks unchanged in the open.
   */
  private addSeeThroughGhost(ring: Mesh): void {
    const source = ring.material as MeshStandardMaterial
    const material = source.clone()
    material.depthFunc = GreaterDepth
    const ghost = new Mesh(ring.geometry, material)
    ghost.userData.seeThroughGhost = true
    ghost.onBeforeRender = () => {
      material.color.copy(source.color)
      material.emissive.copy(source.emissive)
      material.opacity = source.opacity * 0.6
    }
    ring.add(ghost)
  }

  private createPredatorRaidTacticalOverlay(): PredatorRaidTacticalOverlayVisual {
    const root = new Group()
    root.visible = false

    const createBoundary = (color: number, emissive: number, opacity: number) => {
      const boundary = new Mesh(
        new RingGeometry(0.92, 1.06, 48),
        new MeshStandardMaterial({
          color,
          emissive,
          side: DoubleSide,
          transparent: true,
          opacity,
          depthWrite: false,
        }),
      )
      boundary.rotation.x = -Math.PI / 2
      boundary.position.y = 0.05
      root.add(boundary)
      this.addSeeThroughGhost(boundary)
      return boundary
    }

    const surroundRing = createBoundary(0x7fcfc2, 0x163d36, 0.42)
    const collapseRing = createBoundary(0xd7b66f, 0x5a4018, 0.54)
    const screenArc = new Mesh(
      new RingGeometry(0.92, 1.06, 48, 1, 0, Math.PI * 0.8),
      new MeshStandardMaterial({
        color: 0xe0c48d,
        emissive: 0x604419,
        side: DoubleSide,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      }),
    )
    screenArc.rotation.x = -Math.PI / 2
    screenArc.position.y = 0.05
    root.add(screenArc)
    this.addSeeThroughGhost(screenArc)

    const throwMarker = new Mesh(
      new RingGeometry(0.18, 0.34, 22),
      new MeshStandardMaterial({
        color: 0xf0d189,
        emissive: 0x67481a,
        side: DoubleSide,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      }),
    )
    throwMarker.rotation.x = -Math.PI / 2
    throwMarker.position.y = 0.07
    throwMarker.visible = false
    root.add(throwMarker)
    this.addSeeThroughGhost(throwMarker)

    return {
      root,
      surroundRing,
      collapseRing,
      screenArc,
      defenderMarkers: [],
      throwMarker,
      screenArcStart: 0,
      screenArcLength: Math.PI * 0.8,
    }
  }

  private ensurePredatorRaidOverlayMarkers(overlay: PredatorRaidTacticalOverlayVisual, count: number): void {
    while (overlay.defenderMarkers.length < count) {
      const marker = new Mesh(
        new RingGeometry(0.12, 0.24, 18),
        new MeshStandardMaterial({
          color: 0x8fd1c1,
          emissive: 0x183c33,
          side: DoubleSide,
          transparent: true,
          opacity: 0.6,
          depthWrite: false,
        }),
      )
      marker.rotation.x = -Math.PI / 2
      marker.position.y = 0.07
      overlay.root.add(marker)
      this.addSeeThroughGhost(marker)
      overlay.defenderMarkers.push(marker)
    }

    while (overlay.defenderMarkers.length > count) {
      const marker = overlay.defenderMarkers.pop()
      if (!marker) {
        break
      }

      overlay.root.remove(marker)
    }
  }

  private syncPredatorRaidOverlay(event: ActiveWorldEvent | null): void {
    if (!event?.predatorRaid || !isPredatorRaidKind(event.kind)) {
      if (this.predatorRaidOverlay) {
        this.scene.remove(this.predatorRaidOverlay.root)
      }
      this.predatorRaidOverlay = null
      this.predatorRaidOverlayEventId = null
      return
    }

    if (!this.predatorRaidOverlay || this.predatorRaidOverlayEventId !== event.id) {
      if (this.predatorRaidOverlay) {
        this.scene.remove(this.predatorRaidOverlay.root)
      }

      this.predatorRaidOverlay = this.createPredatorRaidTacticalOverlay()
      this.predatorRaidOverlayEventId = event.id
      this.scene.add(this.predatorRaidOverlay.root)
    }

    this.ensurePredatorRaidOverlayMarkers(this.predatorRaidOverlay, event.predatorRaid.participantStates.length)
  }

  private getPredatorRaidAngleSpan(angles: number[]): { start: number; length: number } {
    if (angles.length === 0) {
      return { start: 0, length: Math.PI * 0.72 }
    }

    if (angles.length === 1) {
      const center = MathUtils.euclideanModulo(angles[0], Math.PI * 2)
      return { start: center - Math.PI * 0.22, length: Math.PI * 0.44 }
    }

    const sorted = angles.map((angle) => MathUtils.euclideanModulo(angle, Math.PI * 2)).sort((left, right) => left - right)
    let largestGap = -1
    let largestGapIndex = 0

    for (let index = 0; index < sorted.length; index += 1) {
      const current = sorted[index]
      const next = index === sorted.length - 1 ? sorted[0] + Math.PI * 2 : sorted[index + 1]
      const gap = next - current
      if (gap > largestGap) {
        largestGap = gap
        largestGapIndex = index
      }
    }

    const start = sorted[(largestGapIndex + 1) % sorted.length]
    const length = Math.max(Math.PI * 0.42, Math.PI * 2 - largestGap)
    return { start, length }
  }

  private setPredatorRaidScreenArc(overlay: PredatorRaidTacticalOverlayVisual, start: number, length: number): void {
    const angleDelta = Math.abs(MathUtils.euclideanModulo(start - overlay.screenArcStart + Math.PI, Math.PI * 2) - Math.PI)
    if (angleDelta < 0.02 && Math.abs(length - overlay.screenArcLength) < 0.02) {
      return
    }

    const previousGeometry = overlay.screenArc.geometry
    overlay.screenArc.geometry = new RingGeometry(0.92, 1.06, 48, 1, start, length)
    for (const child of overlay.screenArc.children) {
      if (child instanceof Mesh) {
        child.geometry = overlay.screenArc.geometry
      }
    }
    previousGeometry.dispose()
    overlay.screenArcStart = start
    overlay.screenArcLength = length
  }

  private updatePredatorRaidOverlay(event: ActiveWorldEvent | null, now: number): void {
    const overlay = this.predatorRaidOverlay
    if (!overlay || !event?.predatorRaid || !isPredatorRaidKind(event.kind)) {
      return
    }

    const inspected = this.inspectedTarget?.type === 'predator' && this.inspectedTarget.id === event.id
    overlay.root.visible = inspected
    if (!inspected) {
      return
    }

    const predatorRaid = event.predatorRaid
    overlay.root.position.set(predatorRaid.predatorPosition.x, predatorRaid.predatorPosition.y, predatorRaid.predatorPosition.z)
    this.applyProjectedRenderOrder(overlay.root, { position: predatorRaid.predatorPosition })

    const visibleRadius = Math.max(0.86, predatorRaid.ringRadius)
    overlay.surroundRing.visible = predatorRaid.chosenFormation === 'surround'
    overlay.collapseRing.visible = predatorRaid.chosenFormation === 'collapse'
    overlay.screenArc.visible = predatorRaid.chosenFormation === 'screen'
    overlay.surroundRing.scale.set(visibleRadius, visibleRadius, 1)
    overlay.collapseRing.scale.set(visibleRadius, visibleRadius, 1)
    overlay.screenArc.scale.set(visibleRadius, visibleRadius, 1)

    if (overlay.screenArc.visible) {
      // The arc lies flat after a -90 degree tilt, which mirrors its angles.
      const span = this.getPredatorRaidAngleSpan(predatorRaid.participantStates.map((participant) => -participant.orbitAngle))
      this.setPredatorRaidScreenArc(overlay, span.start, span.length)
    }

    this.ensurePredatorRaidOverlayMarkers(overlay, predatorRaid.participantStates.length)
    const pouncingCatIds = new Set(predatorRaid.pouncingCatIds)

    for (const [index, participant] of predatorRaid.participantStates.entries()) {
      const marker = overlay.defenderMarkers[index]
      if (!marker) {
        continue
      }

      const markerMaterial = marker.material as MeshStandardMaterial
      const localX = participant.targetPosition.x - predatorRaid.predatorPosition.x
      const localZ = participant.targetPosition.z - predatorRaid.predatorPosition.z
      const targeted = predatorRaid.predatorTargetCatId === participant.catId
      const caught = targeted && predatorRaid.predatorTargetCaught
      const pouncing = pouncingCatIds.has(participant.catId)
      const emphasis = caught ? 1.64 : targeted ? 1.4 : pouncing ? 1.22 : participant.phase === 'recovering' ? 0.96 : 1

      marker.position.set(localX, 0.07, localZ)
      marker.scale.setScalar(emphasis)
      markerMaterial.color.set(caught ? 0xe58d6b : targeted ? 0xf0d189 : pouncing ? 0x9ed7c6 : 0x8fd1c1)
      markerMaterial.emissive.set(caught ? 0x5a2318 : targeted ? 0x5a4115 : pouncing ? 0x235649 : 0x183c33)
      markerMaterial.opacity = caught ? 0.94 : targeted ? 0.88 : pouncing ? 0.72 : 0.56 + Math.sin(now * 0.006 + index * 0.8) * 0.06
      marker.visible = true
    }

    if (predatorRaid.predatorThrowTargetPosition) {
      overlay.throwMarker.visible = true
      overlay.throwMarker.position.set(
        predatorRaid.predatorThrowTargetPosition.x - predatorRaid.predatorPosition.x,
        0.08,
        predatorRaid.predatorThrowTargetPosition.z - predatorRaid.predatorPosition.z,
      )
      ;(overlay.throwMarker.material as MeshStandardMaterial).opacity = 0.72 + Math.sin(now * 0.008) * 0.1
    } else {
      overlay.throwMarker.visible = false
    }
  }

  private updateSicknessCloud(visual: CatVisual, cat: CatState, now: number, deltaSeconds: number): void {
    const sick = cat.condition.illness > 0 || cat.condition.illnessType !== null
    const greencough = cat.condition.illnessType === 'greencough'
    const fever = cat.condition.illnessType === 'fever'
    const illnessSeverity = MathUtils.clamp(cat.condition.illness / 100, 0, 1)
    const targetOpacity = sick
      ? MathUtils.clamp((0.1 + illnessSeverity * 0.28) * (greencough ? 1.18 : fever ? 1.08 : 1), 0, greencough ? 0.5 : fever ? 0.44 : 0.42)
      : 0
    const blend = 1 - Math.exp(-deltaSeconds * (sick ? 4.8 : 5.8))
    const cloudColor = greencough ? 0x76ba48 : fever ? 0xd6944d : 0x9fc96a
    const cloudEmissive = greencough ? 0x2b681f : fever ? 0x6a3412 : 0x3e6e25
    const drift = 0.014 + illnessSeverity * 0.02
    const cloudScale = 1 + illnessSeverity * 0.12 + (greencough ? 0.06 : fever ? 0.04 : 0)
    let maxOpacity = 0

    if (sick) {
      visual.sicknessCloud.visible = true
    }

    for (const [index, puff] of visual.sicknessCloudPuffs.entries()) {
      const puffPreset = SICKNESS_CLOUD_PUFFS[index]
      const phase = now * 0.0028 + puffPreset.phase
      const swirl = now * 0.0019 + puffPreset.phase * 1.7
      const floatOffset = sick || puff.visible ? 1 : 0
      puff.position.set(
        puffPreset.x + Math.cos(swirl) * drift * floatOffset,
        puffPreset.y + Math.sin(phase) * drift * 1.6 * floatOffset,
        puffPreset.z + Math.sin(swirl * 1.2) * drift * floatOffset,
      )
      const pulse = (1 + Math.sin(phase * 1.2) * 0.08 + illnessSeverity * 0.06) * cloudScale
      puff.scale.set(puffPreset.scaleX * pulse, puffPreset.scaleY * pulse, puffPreset.scaleZ * pulse)

      const material = puff.material as MeshStandardMaterial
      material.color.setHex(cloudColor)
      material.emissive.setHex(cloudEmissive)
      material.emissiveIntensity = 0.14 + illnessSeverity * 0.24 + (greencough ? 0.14 : fever ? 0.08 : 0)
      material.opacity = MathUtils.lerp(material.opacity, targetOpacity * puffPreset.opacity * (0.92 + Math.sin(phase * 1.4) * 0.08), blend)
      maxOpacity = Math.max(maxOpacity, material.opacity)
      puff.visible = material.opacity > SICKNESS_CLOUD_MIN_OPACITY
    }

    visual.sicknessCloud.visible = sick || maxOpacity > SICKNESS_CLOUD_MIN_OPACITY
  }

  private updateNeedIndicators(visual: CatVisual, cat: CatState, now: number): void {
    const activeIndicators = new Map(getCatStatusIndicators(cat).map((indicator) => [indicator.kind, indicator] as const))
    const getBaseScale = (mesh: Mesh): { x: number; y: number; z: number } => ({
      x: typeof mesh.userData.baseScaleX === 'number' ? mesh.userData.baseScaleX : mesh.scale.x,
      y: typeof mesh.userData.baseScaleY === 'number' ? mesh.userData.baseScaleY : mesh.scale.y,
      z: typeof mesh.userData.baseScaleZ === 'number' ? mesh.userData.baseScaleZ : mesh.scale.z,
    })

    for (const kind of ANIMATED_CAT_STATUS_INDICATOR_KINDS) {
      const indicator = activeIndicators.get(kind)
      const indicatorVisual = visual.statusIndicatorVisuals[kind]
      if (!indicator) {
        indicatorVisual.group.visible = false
        continue
      }

      indicatorVisual.group.visible = true
      const severity = MathUtils.lerp(0.4, 1, indicator.severity)

      switch (kind) {
        case 'injury': {
          for (const [index, mesh] of indicatorVisual.meshes.entries()) {
            const baseScale = getBaseScale(mesh)
            const material = mesh.material as MeshStandardMaterial
            const phase = now * 0.006 + (mesh.userData.phase as number) + cat.position.x * 0.12
            const pulse = 0.94 + Math.max(0, Math.sin(now * 0.018 + index * 0.9)) * 0.18 + severity * 0.14
            const radius = 0.22 + severity * 0.08 + Math.sin(now * 0.01 + index * 1.2) * 0.01
            mesh.position.set(Math.cos(phase) * radius, 0.18 + Math.sin(now * 0.009 + index * 1.3) * 0.05, Math.sin(phase) * radius * 0.82)
            mesh.rotation.x = Math.sin(phase * 1.4) * 0.58
            mesh.rotation.z = phase * 1.8
            mesh.scale.set(baseScale.x * pulse, baseScale.y * pulse, baseScale.z)
            material.opacity = MathUtils.clamp(0.28 + severity * 0.42 + Math.sin(now * 0.018 + index) * 0.08, 0.18, 0.84)
            material.emissiveIntensity = 0.28 + severity * 0.54
            mesh.visible = material.opacity > 0.04
          }
          break
        }
        case 'thirst': {
          for (const [index, mesh] of indicatorVisual.meshes.entries()) {
            const baseScale = getBaseScale(mesh)
            const material = mesh.material as MeshStandardMaterial
            const phase = now * 0.0034 + (mesh.userData.phase as number) + cat.position.z * 0.14
            const bob = (Math.sin(now * 0.006 + index * 1.4) + 1) * 0.5
            mesh.position.set(Math.cos(phase) * 0.2, 0.12 + bob * 0.14, Math.sin(phase) * 0.18)
            mesh.rotation.z = Math.sin(phase) * 0.34
            mesh.scale.set(baseScale.x, baseScale.y * (0.9 + bob * 0.28 + severity * 0.12), baseScale.z)
            material.opacity = MathUtils.clamp(0.2 + severity * 0.36 + bob * 0.16, 0.16, 0.74)
            material.emissiveIntensity = 0.24 + severity * 0.38
            mesh.visible = material.opacity > 0.04
          }
          break
        }
        case 'hunger': {
          for (const [index, mesh] of indicatorVisual.meshes.entries()) {
            const baseScale = getBaseScale(mesh)
            const material = mesh.material as MeshStandardMaterial
            const phase = -now * 0.0028 + (mesh.userData.phase as number) - cat.position.x * 0.1
            const pulse = 0.92 + Math.max(0, Math.sin(now * 0.012 + index * 1.1)) * 0.16 + severity * 0.1
            mesh.position.set(Math.cos(phase) * 0.26, -0.02 + Math.sin(now * 0.0048 + index * 0.8) * 0.04, Math.sin(phase) * 0.22)
            mesh.rotation.y = phase
            mesh.scale.set(baseScale.x * pulse, baseScale.y * pulse, baseScale.z * pulse)
            material.opacity = MathUtils.clamp(0.22 + severity * 0.38 + Math.sin(now * 0.01 + index) * 0.05, 0.18, 0.76)
            material.emissiveIntensity = 0.22 + severity * 0.34
            mesh.visible = material.opacity > 0.04
          }
          break
        }
        case 'fatigue': {
          for (const [index, mesh] of indicatorVisual.meshes.entries()) {
            const baseScale = getBaseScale(mesh)
            const material = mesh.material as MeshStandardMaterial
            const phase = now * 0.0018 + (mesh.userData.phase as number) + cat.position.z * 0.08
            const drift = Math.sin(now * 0.003 + index * 0.9) * 0.05
            mesh.position.set(Math.cos(phase) * 0.18, 0.28 + drift + index * 0.05, Math.sin(phase) * 0.16)
            mesh.rotation.x = (typeof mesh.userData.baseRotationX === 'number' ? mesh.userData.baseRotationX : Math.PI / 2) + Math.sin(phase) * 0.24
            mesh.rotation.y = phase
            mesh.rotation.z = Math.sin(phase * 0.8) * 0.26
            const scale = 0.9 + severity * 0.16 + Math.sin(now * 0.0026 + index * 1.2) * 0.04
            mesh.scale.set(baseScale.x * scale, baseScale.y * scale, baseScale.z * scale)
            material.opacity = MathUtils.clamp(0.14 + severity * 0.26 + Math.max(0, Math.sin(now * 0.004 + index)) * 0.08, 0.1, 0.54)
            material.emissiveIntensity = 0.16 + severity * 0.24
            mesh.visible = material.opacity > 0.03
          }
          break
        }
      }
    }
  }

  private updateMakeDirtDust(visual: CatVisual, cat: CatState, action: ActionInstance | null, now: number, deltaSeconds: number): void {
    const makingDirt = cat.lifeState === 'living' && action?.actionId === 'make-dirt' && action.phase === 'acting'
    const progress = makingDirt && action ? MathUtils.clamp(action.elapsedMs / Math.max(action.durationMs, 1), 0, 1) : 0
    const settleIn = makingDirt ? MathUtils.smootherstep(progress, 0.04, 0.22) : 0
    const coverWindow = makingDirt ? MathUtils.smootherstep(progress, 0.22, 0.44) * (1 - MathUtils.smootherstep(progress, 0.84, 0.98)) : 0
    const settleOut = makingDirt ? MathUtils.smootherstep(progress, 0.86, 1) : 0
    const effectStrength = Math.max(settleIn * (1 - settleOut * 0.5), coverWindow * 0.92)
    const targetOpacity = makingDirt ? MathUtils.clamp(0.06 + effectStrength * 0.18 + coverWindow * 0.1, 0, 0.32) : 0
    const blend = 1 - Math.exp(-deltaSeconds * (makingDirt ? 11 : 7.5))
    const forwardX = Math.sin(cat.facing)
    const forwardZ = Math.cos(cat.facing)

    let originX = cat.position.x - forwardX * 0.32
    let originY = cat.position.y + 0.05
    let originZ = cat.position.z - forwardZ * 0.32

    if (action?.targetId) {
      const targetVisual = this.objectVisuals.get(action.targetId)
      if (targetVisual) {
        originX = targetVisual.root.position.x - forwardX * 0.16
        originY = targetVisual.root.position.y + 0.08
        originZ = targetVisual.root.position.z - forwardZ * 0.16
      } else if (action.targetPosition) {
        originX = action.targetPosition.x - forwardX * 0.16
        originY = action.targetPosition.y + 0.08
        originZ = action.targetPosition.z - forwardZ * 0.16
      }
    } else if (action?.targetPosition) {
      originX = action.targetPosition.x - forwardX * 0.16
      originY = action.targetPosition.y + 0.08
      originZ = action.targetPosition.z - forwardZ * 0.16
    }

    const deltaX = originX - cat.position.x
    const deltaZ = originZ - cat.position.z
    const inverseYaw = -visual.root.rotation.y
    const cosYaw = Math.cos(inverseYaw)
    const sinYaw = Math.sin(inverseYaw)
    visual.makeDirtDust.position.set(
      deltaX * cosYaw - deltaZ * sinYaw,
      originY - cat.position.y,
      deltaX * sinYaw + deltaZ * cosYaw,
    )

    if (makingDirt) {
      visual.makeDirtDust.visible = true
    }

    let maxOpacity = 0

    for (const [index, puff] of visual.makeDirtDustPuffs.entries()) {
      const puffPreset = MAKE_DIRT_DUST_PUFFS[index]
      const phase = now * 0.0031 + puffPreset.phase + progress * Math.PI * 1.8
      const swirl = 0.028 + coverWindow * 0.08 + effectStrength * 0.05
      const rise = makingDirt || puff.visible ? 0.028 + effectStrength * 0.08 + Math.max(0, Math.sin(phase * 1.35)) * 0.034 : 0
      puff.position.set(
        puffPreset.x + Math.cos(phase) * swirl * (0.45 + puffPreset.opacity * 0.4),
        puffPreset.y + rise,
        puffPreset.z + Math.sin(phase * 1.18) * swirl * 0.8,
      )
      const pulse = 1 + effectStrength * 0.34 + Math.sin(phase * 1.6) * 0.14
      puff.scale.set(puffPreset.scaleX * pulse, puffPreset.scaleY * pulse, puffPreset.scaleZ * pulse)

      const material = puff.material as MeshStandardMaterial
      material.color.setHex(0x8b7353)
      material.emissive.setHex(0x2c241a)
      material.emissiveIntensity = 0.05 + effectStrength * 0.06
      material.opacity = MathUtils.lerp(
        material.opacity,
        targetOpacity * puffPreset.opacity * (0.92 + Math.max(0, Math.sin(phase * 1.12)) * 0.22),
        blend,
      )
      maxOpacity = Math.max(maxOpacity, material.opacity)
      puff.visible = material.opacity > MAKE_DIRT_DUST_MIN_OPACITY
    }

    visual.makeDirtDust.visible = makingDirt || maxOpacity > MAKE_DIRT_DUST_MIN_OPACITY
  }

  private registerPickable(root: Group, target: InspectableTargetRef): void {
    root.traverse((node: Object3D) => {
      if (node instanceof Mesh) {
        this.pickables.push(node)
        this.pickLookup.set(node, target)
      }
    })
  }

  private unregisterPickable(root: Group): void {
    root.traverse((node: Object3D) => {
      if (!(node instanceof Mesh)) {
        return
      }

      const index = this.pickables.indexOf(node)
      if (index >= 0) {
        this.pickables.splice(index, 1)
      }
      this.pickLookup.delete(node)
    })
  }

  private syncCatVisuals(cats: CatState[]): void {
    const catIds = new Set(cats.map((cat) => cat.id))

    for (const cat of cats) {
      if (this.catVisuals.has(cat.id)) {
        continue
      }

      const visual = this.createCatVisual(cat)
      this.catVisuals.set(cat.id, visual)
      this.scene.add(visual.root)
      this.registerPickable(visual.root, { type: 'cat', id: cat.id })
    }

    for (const [catId, visual] of [...this.catVisuals.entries()]) {
      if (catIds.has(catId)) {
        continue
      }

      this.unregisterPickable(visual.root)
      this.scene.remove(visual.root)
      this.catVisuals.delete(catId)
      if (this.selectedCatId === catId) {
        this.selectedCatId = null
        this.hideMenu()
      }
      if (this.inspectedTarget?.type === 'cat' && this.inspectedTarget.id === catId) {
        this.inspectedTarget = null
      }
    }
  }

  private setupInput(): void {
    const canvas = this.renderer.domElement
    // Every canvas listener is tied to one abort signal: a disposed camp's canvas (and the WebGL
    // context it owns) can outlive the camp, and its listeners must not keep the whole game alive.
    const listen = <K extends keyof HTMLElementEventMap>(
      type: K,
      handler: (event: HTMLElementEventMap[K]) => void,
      options: AddEventListenerOptions = {},
    ): void => {
      canvas.addEventListener(type, handler, { ...options, signal: this.canvasListenerAbort.signal })
    }

    listen('pointerdown', (event: PointerEvent) => {
      if (this.isRuntimePaused()) {
        return
      }

      this.dragMode = event.button === 2 ? 'rotate' : event.button === 1 ? 'pan' : null
      this.dragDistance = 0
      this.lastPointer.set(event.clientX, event.clientY)
      if (this.dragMode) {
        // Capture so a drag that leaves the canvas (or is released over the HUD) still ends.
        try {
          canvas.setPointerCapture(event.pointerId)
        } catch {
          // Synthetic or already-released pointers cannot be captured; the buttons check below covers them.
        }
      }
      if (event.button === 1) {
        // Middle-drag pans; suppress the browser's autoscroll cursor.
        event.preventDefault()
      }
    })

    listen('pointermove', (event: PointerEvent) => {
      if (this.dragMode && event.buttons === 0) {
        // The button was released somewhere we never saw a pointerup.
        this.dragMode = null
      }

      if (!this.dragMode) {
        this.updateHoveredTarget(this.pickWorld(event.clientX, event.clientY))
        return
      }

      const dx = event.clientX - this.lastPointer.x
      const dy = event.clientY - this.lastPointer.y
      this.dragDistance += Math.abs(dx) + Math.abs(dy)
      this.lastPointer.set(event.clientX, event.clientY)

      if (this.dragMode === 'rotate') {
        this.cameraYaw -= dx * 0.008
        this.cameraPitch = MathUtils.clamp(this.cameraPitch - dy * 0.006, MIN_CAMERA_PITCH, MAX_CAMERA_PITCH)
      } else {
        const panScale = 0.024 / this.cameraZoom
        this.panCamera(dx * panScale, -dy * panScale)
      }
      this.updateCameraTransform()
    })

    listen('pointerleave', () => {
      if (this.hoveredTarget) {
        this.hoveredTarget = null
      }
    })

    listen('pointerup', (event: PointerEvent) => {
      if (canvas.hasPointerCapture(event.pointerId)) {
        canvas.releasePointerCapture(event.pointerId)
      }
      if (this.isRuntimePaused()) {
        this.dragMode = null
        return
      }

      if (event.button === 0 && this.dragDistance < 6) {
        this.handleClick(event.clientX, event.clientY)
      } else if (event.button === 2 && this.dragDistance < 6) {
        this.handleRightClick(event.clientX, event.clientY)
      }
      this.dragMode = null
    })

    listen('pointercancel', () => {
      this.dragMode = null
    })

    listen('auxclick', (event: MouseEvent) => {
      event.preventDefault()
    })

    listen('wheel', (event: WheelEvent) => {
      event.preventDefault()
      if (this.isRuntimePaused() || event.deltaY === 0) {
        return
      }

      const direction = event.deltaY > 0 ? 0.92 : 1.08
      this.cameraZoom = MathUtils.clamp(this.cameraZoom * direction, this.getMinimumCameraZoom(), MAX_CAMERA_ZOOM)
      this.hideMenu()
      this.handleResize()
    }, { passive: false })

    window.addEventListener('keydown', this.handleKeyDown)
    window.addEventListener('keyup', this.handleKeyUp)
  }

  private handleClick(clientX: number, clientY: number): void {
    const hit = this.pickWorld(clientX, clientY)
    this.hideMenu()

    if (!hit) {
      this.clearSelection()
      return
    }

    if (hit.type === 'cat') {
      this.selectCat(hit.id, true)
      return
    }

    this.selectNonCatTarget(hit)
  }

  private handleRightClick(clientX: number, clientY: number): void {
    this.hideMenu()
    if (!this.selectedCatId) {
      this.showToast('Left-click a cat first, then right-click to give them something to do.')
      return
    }

    const hit = this.pickWorld(clientX, clientY)
    if (hit) {
      if (hit.type === 'predator') {
        this.inspectTarget(hit)
        this.showToast('Directed actions are not available for active predator raids.')
        return
      }

      this.inspectTarget(hit)
      this.showMenuForTarget(clientX, clientY, hit)
      return
    }

    const movePoint = this.pickGroundPoint(clientX, clientY)
    if (movePoint) {
      this.showMoveHereMenu(clientX, clientY, movePoint)
    }
  }

  private clearSelection(): void {
    this.selectedCatId = null
    this.inspectedTarget = null
    this.hideMenu()
    this.refreshHud()
    this.refreshUi()
  }

  private selectCat(catId: string | null, moveCamera = false): void {
    if (!catId) {
      this.clearSelection()
      return
    }

    const cat = this.simulation.getCat(catId)
    if (!cat) {
      return
    }

    this.selectedCatId = cat.id
    this.inspectedTarget = { type: 'cat', id: cat.id }
    if (moveCamera) {
      this.focusCameraOnCat(cat)
    }

    this.refreshHud()
    this.refreshUi()
  }

  private selectNonCatTarget(target: Exclude<InspectableTargetRef, WorldTargetRef & { type: 'cat' }> | null): void {
    this.selectedCatId = null
    this.inspectedTarget = target
    this.refreshHud()
    this.refreshUi()
  }

  private inspectTarget(target: InspectableTargetRef | null): void {
    this.inspectedTarget = target
    this.refreshHud()
    this.refreshUi()
  }

  private updateHoveredTarget(target: InspectableTargetRef | null): void {
    if (this.hoveredTarget?.type === target?.type && this.hoveredTarget?.id === target?.id) {
      return
    }

    this.hoveredTarget = target
  }

  private focusCameraOnCat(cat: CatState): void {
    const fallenMarker =
      cat.lifeState !== 'living'
        ? this.simulation.getSnapshot().fallenMarkers.find((marker) => marker.catId === cat.id)
        : undefined

    if (fallenMarker) {
      this.cameraFocus.set(fallenMarker.position.x, Math.max(0.8, fallenMarker.position.y + 0.45), fallenMarker.position.z)
      this.updateCameraTransform()
      return
    }

    this.cameraFocus.set(cat.position.x, Math.max(0.8, cat.position.y + 0.45), cat.position.z)
    this.updateCameraTransform()
  }

  private updatePredatorRaidCameraFocus(now: number, deltaMs: number, snapshot: SimulationSnapshot): void {
    if (!this.predatorRaidCameraFocus) {
      return
    }

    if (this.dragMode || this.keyState.size > 0) {
      this.predatorRaidCameraFocus = null
      return
    }

    const event =
      snapshot.activeWorldEvents.find((candidate) => candidate.id === this.predatorRaidCameraFocus?.eventId && isPredatorRaidKind(candidate.kind) && candidate.predatorRaid) ?? null

    if (!event?.predatorRaid || now >= this.predatorRaidCameraFocus.expiresAt) {
      this.predatorRaidCameraFocus = null
      return
    }

    const focusTarget = event.predatorRaid.phase === 'entering' ? event.predatorRaid.predatorPosition : event.targetPosition ?? event.predatorRaid.predatorPosition
    const blend = 1 - Math.exp(-Math.max(0.001, deltaMs / 1000) * 3.8)
    this.cameraFocus.lerp(new Vector3(focusTarget.x, Math.max(0.9, focusTarget.y + 0.65), focusTarget.z), blend)
    this.updateCameraTransform()
  }

  private readonly handleCatStripPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0) {
      return
    }

    const target = event.target
    if (!(target instanceof HTMLElement)) {
      return
    }

    const button = target.closest<HTMLButtonElement>('[data-select-cat-strip]')
    if (!button || !this.catStrip.contains(button)) {
      return
    }

    event.preventDefault()
    this.selectCat(button.dataset.selectCatStrip ?? null, true)
  }

  private positionMenuWithinViewport(clientX: number, clientY: number): void {
    const rect = this.viewport.getBoundingClientRect()
    const desiredLeft = clientX - rect.left + CONTEXT_MENU_OFFSET
    const desiredTop = clientY - rect.top + CONTEXT_MENU_OFFSET

    this.menu.classList.remove('hidden')

    const maxLeft = Math.max(CONTEXT_MENU_EDGE_PADDING, rect.width - this.menu.offsetWidth - CONTEXT_MENU_EDGE_PADDING)
    const maxTop = Math.max(CONTEXT_MENU_EDGE_PADDING, rect.height - this.menu.offsetHeight - CONTEXT_MENU_EDGE_PADDING)
    const left = MathUtils.clamp(desiredLeft, CONTEXT_MENU_EDGE_PADDING, maxLeft)
    const top = MathUtils.clamp(desiredTop, CONTEXT_MENU_EDGE_PADDING, maxTop)

    this.menu.style.left = `${left}px`
    this.menu.style.top = `${top}px`
  }

  private showMenuForTarget(clientX: number, clientY: number, target: WorldTargetRef): void {
    if (!this.selectedCatId) {
      return
    }

    const selectedCat = this.simulation.getCat(this.selectedCatId)
    if (!selectedCat) {
      return
    }

    const actions =
      target.type === 'cat' && target.id === this.selectedCatId
        ? this.simulation.getAvailableSelfActions(this.selectedCatId)
        : this.simulation.getAvailableTargetActions(this.selectedCatId, target)
    const snapshot = this.simulation.getSnapshot()
    const resolvedTarget = this.resolveInspectionTarget(target as InspectableTargetRef, snapshot)
    const targetLabel = target.type === 'cat' && target.id === this.selectedCatId ? selectedCat.name : resolvedTarget?.label ?? 'Target'
    const targetKind = target.type === 'cat' && target.id === this.selectedCatId ? 'Self' : resolvedTarget?.kindLabel ?? formatTargetKindLabel(target.type)

    if (actions.length === 0) {
      this.showToast(`${selectedCat.name} has nothing useful to do with ${targetLabel} right now.`)
      return
    }

    this.menuActions = actions.slice(0, 6)
    this.menu.innerHTML = `
      <div class="menu-header">
        <div class="menu-header-copy">
          <strong>${target.type === 'cat' && target.id === this.selectedCatId ? 'Self actions' : 'Choose action'}</strong>
          <span>${escapeHtml(selectedCat.name)} → ${escapeHtml(targetLabel)}</span>
        </div>
        <span>${escapeHtml(targetKind)}</span>
      </div>
      <div class="menu-actions">
        ${this.menuActions
          .map(
            (action, index) => `
              <button type="button" class="menu-action" data-menu-index="${index}">
                <strong>${escapeHtml(action.label)}</strong>
                <span>${escapeHtml(action.summary)}</span>
              </button>
            `,
          )
          .join('')}
      </div>
    `

    for (const button of Array.from(this.menu.querySelectorAll<HTMLButtonElement>('[data-menu-index]'))) {
      button.addEventListener('click', () => {
        const index = Number(button.dataset.menuIndex)
        const choice = this.menuActions[index]
        if (!choice || !this.selectedCatId) {
          return
        }
        const result = this.simulation.queuePlayerAction(this.selectedCatId, choice)
        this.showToast(result.message)
        this.hideMenu()
        this.refreshUi()
      })
    }

    this.positionMenuWithinViewport(clientX, clientY)
  }

  private showMoveHereMenu(clientX: number, clientY: number, point: Vector3): void {
    if (!this.selectedCatId) {
      return
    }

    const selectedCat = this.simulation.getCat(this.selectedCatId)
    if (!selectedCat) {
      return
    }

    this.menuActions = [
      {
        actionId: 'move-here',
        label: 'Move Here',
        summary: 'pads to the selected spot',
        category: 'self',
        targetType: 'point',
        targetLabel: 'selected spot',
        targetPosition: { x: point.x, y: this.getSurfaceHeight(point.x, point.z), z: point.z },
        durationMs: 200,
        score: 0,
        reason: `${selectedCat.name} heads to the selected spot.`,
      },
    ]

    this.menu.innerHTML = `
      <div class="menu-header">
        <strong>Choose action</strong>
        <span>${selectedCat.name}</span>
      </div>
      <div class="menu-actions">
        ${this.menuActions
          .map(
            (action, index) => `
              <button type="button" class="menu-action" data-menu-index="${index}">
                <strong>${action.label}</strong>
                <span>${action.summary}</span>
              </button>
            `,
          )
          .join('')}
      </div>
    `

    for (const button of Array.from(this.menu.querySelectorAll<HTMLButtonElement>('[data-menu-index]'))) {
      button.addEventListener('click', () => {
        const index = Number(button.dataset.menuIndex)
        const choice = this.menuActions[index]
        if (!choice || !this.selectedCatId) {
          return
        }
        const result = this.simulation.queuePlayerAction(this.selectedCatId, choice)
        this.showToast(result.message)
        this.hideMenu()
        this.refreshUi()
      })
    }

    this.positionMenuWithinViewport(clientX, clientY)
  }

  private hideMenu(): void {
    this.menu.classList.add('hidden')
    this.menuActions = []
  }

  private triggerTestModeWorldEvent(kind: WorldEventKind): void {
    const descriptor = this.content.events.testModeEventDescriptors.find((event) => event.kind === kind)
    const label = descriptor?.label ?? kind
    const activeEvent = this.simulation.getSnapshot().activeWorldEvents[0]
    if (activeEvent) {
      this.showToast(`${activeEvent.label} is already active.`)
      this.refreshUi()
      return
    }

    const triggered = this.simulation.triggerWorldEvent(kind)
    this.showToast(triggered ? `Test mode triggered ${label}.` : `Could not trigger ${label}: the camp does not meet its conditions right now.`)
    this.refreshUi()
  }

  private triggerTestModeLifecycleAction(action: TestModeLifecycleAction): void {
    const result =
      action === 'advance-moon'
        ? this.simulation.debugAdvanceMoons(1)
        : action === 'advance-six-moons'
          ? this.simulation.debugAdvanceMoons(6)
          : this.simulation.debugTriggerBirth(this.selectedCatId ?? undefined)

    this.showToast(result.message)
    this.refreshHud()
    this.refreshUi()
  }

  private triggerTestModePreyAction(action: TestModePreyAction): void {
    const result = this.simulation.debugTriggerPreyScare(action === 'startle-bird' ? 'bird' : 'rabbit')
    this.showToast(result.message)
    this.refreshUi()
  }

  private formatFpsLabel(): string {
    const fps = Math.max(1, Math.round(1000 / Math.max(this.fpsSampleMs, 1)))
    return `${fps}`
  }

  /** Screen rotation of world north. Worlds authored with north at +z are half a turn round. */
  private getNorthScreenRotation(): number {
    return Math.PI / 2 - this.cameraYaw + (this.world.camera.northIsPositiveZ ? Math.PI : 0)
  }

  private formatCompassHeadingLabel(): string {
    const normalizedNorthRotation = (this.getNorthScreenRotation() % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2)
    const octant = Math.round(normalizedNorthRotation / (Math.PI / 4)) % COMPASS_CARDINAL_LABELS.length
    return COMPASS_CARDINAL_LABELS[octant]
  }

  private pickWorld(clientX: number, clientY: number): InspectableTargetRef | null {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1
    this.raycaster.setFromCamera(this.pointer, this.camera)

    // Selection rings, hover highlights and status puffs are flat transparent overlays that are
    // usually invisible (opacity 0) and wider than the thing they mark. The raycaster ignores
    // opacity, so they must not win a click over the solid cat or object actually under the cursor.
    let overlayTarget: InspectableTargetRef | null = null
    const hits = this.raycaster.intersectObjects(this.pickables, false)
    for (const hit of hits) {
      const mesh = hit.object as Mesh
      const target = this.pickLookup.get(mesh)
      if (!target || !isVisibleInScene(mesh)) {
        continue
      }

      // Opened-up den walls and water discs answer a click only if nothing solid is under it.
      if (mesh.userData.clickThrough === true || mesh.userData.pickProxy === true) {
        overlayTarget ??= target
        continue
      }

      const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material
      if (material && material.transparent && !material.depthWrite) {
        if (material.opacity >= 0.05) {
          overlayTarget ??= target
        }
        continue
      }

      return target
    }
    return overlayTarget
  }

  private pickGroundPoint(clientX: number, clientY: number): Vector3 | null {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1
    this.raycaster.setFromCamera(this.pointer, this.camera)

    const hits = this.raycaster.intersectObjects(this.moveSurfaceMeshes, false)
    if (hits[0]) {
      return hits[0].point.clone()
    }

    if (this.raycaster.ray.intersectPlane(this.groundPlane, this.groundPickPoint)) {
      const point = this.groundPickPoint.clone()
      return point.setY(this.getSurfaceHeight(point.x, point.z))
    }

    return null
  }

  private clampCameraFocus(): void {
    const customClampedPoint = this.world.terrain.clampPointToPlayableArea?.(this.cameraFocus.x, this.cameraFocus.z)
    if (customClampedPoint) {
      this.cameraFocus.x = customClampedPoint.x
      this.cameraFocus.z = customClampedPoint.z
      return
    }

    const radial = Math.hypot(this.cameraFocus.x, this.cameraFocus.z)
    if (radial < 0.0001) {
      return
    }

    const angle = Math.atan2(this.cameraFocus.z, this.cameraFocus.x)
    const maxRadius = this.getEdgeRadius(angle, this.world.terrain.bottomRadius - this.world.camera.focusClampInset)
    if (radial <= maxRadius) {
      return
    }

    const scale = maxRadius / radial
    this.cameraFocus.x *= scale
    this.cameraFocus.z *= scale
  }

  private panCamera(horizontalUnits: number, verticalUnits: number): void {
    if (Math.abs(horizontalUnits) < 0.0001 && Math.abs(verticalUnits) < 0.0001) {
      return
    }

    const screenUpX = -Math.cos(this.cameraYaw)
    const screenUpZ = -Math.sin(this.cameraYaw)
    const screenRightX = -screenUpZ
    const screenRightZ = screenUpX

    this.cameraFocus.x += screenRightX * horizontalUnits + screenUpX * verticalUnits
    this.cameraFocus.z += screenRightZ * horizontalUnits + screenUpZ * verticalUnits
  }

  private updateCameraTransform(): void {
    this.clampCameraFocus()
    const horizontalDistance = this.cameraDistance * Math.cos(this.cameraPitch)
    const x = this.cameraFocus.x + Math.cos(this.cameraYaw) * horizontalDistance
    const z = this.cameraFocus.z + Math.sin(this.cameraYaw) * horizontalDistance
    const y = this.cameraFocus.y + Math.sin(this.cameraPitch) * this.cameraDistance
    this.camera.position.set(x, y, z)
    this.camera.lookAt(this.cameraFocus)
    this.syncCameraProjection()
  }

  private animate = (): void => {
    if (this.disposed) {
      return
    }

    this.animationFrameHandle = requestAnimationFrame(this.animate)
    const now = performance.now()
    if (this.isRuntimePaused()) {
      this.lastFrame = now
      return
    }

    const rawFrameDeltaMs = Math.max(1, now - this.lastFrame)
    const deltaMs = Math.min(40, rawFrameDeltaMs)
    this.lastFrame = now
    this.fpsSampleMs += (rawFrameDeltaMs - this.fpsSampleMs) * 0.12

    this.updateCameraKeys(deltaMs)
    this.simulation.update(deltaMs)
    const snapshot = this.simulation.getSnapshot()
    this.consumeMajorEvents(now)
    this.updateThunderstorm(now, deltaMs, snapshot)
    this.applyTimeOfDayLighting(snapshot.timeOfDay)
    if (this.shorelineLapMesh) {
      updateShorelineLapGeometry(this.shorelineLapMesh.geometry, now, this.world.terrain)
      const shorelineOpacity = 0.18 + (Math.sin(now * SHORELINE_LAP_SPEED * 0.8) * 0.5 + 0.5) * 0.12
      this.shorelineLapMaterial.opacity = MathUtils.clamp(
        shorelineOpacity + this.thunderstormIntensity * 0.08 + this.thunderstormLightningStrength * 0.06,
        0.1,
        0.46,
      )
    }
    this.updateVisuals(now, deltaMs)
    this.updatePredatorRaidCameraFocus(now, deltaMs, snapshot)
    this.audio.updateListener(this.cameraFocus, {
      zoom: this.cameraZoom,
      minZoom: this.minimumCameraZoom,
      maxZoom: Math.max(this.minimumCameraZoom, MAX_CAMERA_ZOOM),
      aspect: this.viewport.clientWidth / Math.max(this.viewport.clientHeight, 1),
    })
    this.audio.updateAmbient(snapshot)
    this.audio.playCues(this.simulation.drainSoundCues(), this.selectedCatId)
    this.syncStormAlert(snapshot)
    this.updateHighlights()
    this.refreshCameraReadouts()
    // Panels are rebuilt from simulation state a few times a second, not every frame, and never
    // while the player is mid-click on them.
    if (!this.uiPointerHeld && now - this.lastPanelRefreshAt >= UI_REFRESH_INTERVAL_MS) {
      this.lastPanelRefreshAt = now
      this.refreshHud()
      this.refreshUi()
    }
    this.renderToast(now)
    this.renderEventAlerts(now)
    this.renderBirthNamingPrompts(snapshot)
    this.renderNewcomerDecisionCard()
    this.renderer.render(this.scene, this.camera)
  }

  /** The storm's own sting: one when it breaks, a softer one when it clears. */
  private syncStormAlert(snapshot: SimulationSnapshot): void {
    const stormActive = snapshot.activeWorldEvents.some((event) => event.kind === 'thunderstorm')
    if (this.stormWasActive !== null && stormActive !== this.stormWasActive) {
      this.audio.playAlert(stormActive ? 'storm' : 'storm-clear')
    }
    this.stormWasActive = stormActive
  }

  private consumeMajorEvents(now: number): void {
    const drainedEvents = this.simulation.drainMajorEvents()
    let sawPredatorAlert = false

    // Important events are what the player should hear. Several can land in one frame (a raid,
    // an injury, a death); the most urgent one gets the sting and the mixer drops the rest.
    const loudest = [...drainedEvents].sort((a, b) => ALERT_TONE_RANK[b.tone] - ALERT_TONE_RANK[a.tone])[0]
    if (loudest) {
      this.audio.playAlert(resolveAlertSting(loudest.kind, loudest.tone))
    }

    for (const event of drainedEvents) {
      const duration = event.tone === 'critical' ? 9000 : event.tone === 'warning' ? 7200 : 5600
      this.eventAlerts.push({
        ...event,
        expiresAt: now + duration,
      })
      sawPredatorAlert ||= event.kind === 'predator'
    }

    if (sawPredatorAlert) {
      const predatorRaid = this.simulation.getSnapshot().activeWorldEvents.find((event) => isPredatorRaidKind(event.kind) && event.predatorRaid)
      if (predatorRaid) {
        this.predatorRaidCameraFocus = {
          eventId: predatorRaid.id,
          expiresAt: now + FOX_CAMERA_FOCUS_DURATION_MS,
        }
      }
    }
  }

  private renderEventAlerts(now: number): void {
    this.eventAlerts = this.eventAlerts.filter((alert) => alert.expiresAt > now)
    if (this.eventAlerts.length === 0) {
      this.setMarkup(this.eventAlertsHost, '')
      return
    }

    // A decision card owns the centre of the screen. While one is open, show a single compact
    // alert above it and drop the alert that merely repeats the card's own headline.
    const decisionOpen = this.hasBlockingDecisionOverlay()
    const visibleAlerts = decisionOpen
      ? this.eventAlerts.filter((alert) => alert.kind !== 'joining' && alert.kind !== 'birth').slice(-1)
      : this.eventAlerts.slice(-3)
    this.eventAlertsHost.classList.toggle('is-compact', decisionOpen)
    const alertMarkup = visibleAlerts
      .map(
        (alert) => `
          <article class="event-alert" data-tone="${alert.tone}" data-kind="${alert.kind}">
            <div class="eyebrow">${alert.kind}</div>
            <strong>${escapeHtml(alert.title)}</strong>
            <p>${escapeHtml(alert.message)}</p>
          </article>
        `,
      )
      .join('')
    this.setMarkup(this.eventAlertsHost, alertMarkup)
  }

  private renderBirthNamingPrompts(snapshot: SimulationSnapshot): void {
    const prompts = snapshot.birthNamingPrompts
    const activeKitIds = new Set(prompts.flatMap((prompt) => prompt.kitIds))
    for (const kitId of [...this.birthNamingDrafts.keys()]) {
      if (!activeKitIds.has(kitId)) {
        this.birthNamingDrafts.delete(kitId)
      }
    }

    if (prompts.length === 0) {
      if (this.birthNamingPromptSignature !== '') {
        this.birthNamingPromptSignature = ''
        this.birthNamingHost.innerHTML = ''
        this.syncPauseMenu()
      }
      return
    }

    const signature = prompts.map((prompt) => `${prompt.id}:${prompt.kitIds.join(',')}`).join('|')
    if (signature !== this.birthNamingPromptSignature) {
      this.birthNamingPromptSignature = signature
      this.birthNamingHost.innerHTML = prompts
        .map((prompt) => {
          const mother = snapshot.cats.find((cat) => cat.id === prompt.motherId)
          const father = prompt.fatherId ? snapshot.cats.find((cat) => cat.id === prompt.fatherId) : undefined

          return `
            <article class="birth-naming-card" data-birth-prompt-card data-birth-prompt-id="${prompt.id}">
              <div class="eyebrow">New litter</div>
              <strong>${mother?.name ?? `A ${this.content.clanName} queen`}'s kits need names</strong>
              <p>${
                father
                  ? `${mother?.name ?? 'A queen'} and ${father.name}'s litter has been born. Name each kit now, or ${this.content.clanName} will settle on names after two minutes.`
                  : `${mother?.name ?? `A ${this.content.clanName} queen`}'s litter has been born. Name each kit now, or ${this.content.clanName} will settle on names after two minutes.`
              }</p>
              <div class="birth-naming-timer">
                <span data-birth-prompt-countdown></span>
                <div class="birth-naming-progress" aria-hidden="true">
                  <span data-birth-prompt-progress-fill></span>
                </div>
              </div>
              <div class="birth-naming-list">
                ${prompt.kitIds
                  .map((kitId) => {
                    const kit = snapshot.cats.find((cat) => cat.id === kitId)
                    return `
                      <label class="birth-naming-row">
                        <span>
                          <strong>${kit?.appearance.furColor ?? 'Unnamed'} kit</strong>
                          <small>${kit?.appearance.markings ?? `Newborn ${this.content.clanName} kit`}</small>
                        </span>
                        <input type="text" maxlength="18" autocomplete="off" spellcheck="false" data-kit-name-input data-kit-id="${kitId}" placeholder="e.g. Reed or Reedkit">
                      </label>
                    `
                  })
                  .join('')}
              </div>
              <div class="birth-naming-actions">
                <button type="button" class="menu-action birth-naming-action" data-confirm-birth-prompt data-birth-prompt-id="${prompt.id}">Confirm typed names</button>
              </div>
            </article>
          `
        })
        .join('')
      this.syncPauseMenu()

      for (const prompt of prompts) {
        for (const kitId of prompt.kitIds) {
          const input = this.birthNamingHost.querySelector<HTMLInputElement>(`[data-kit-name-input][data-kit-id="${kitId}"]`)
          if (input) {
            input.value = this.birthNamingDrafts.get(kitId) ?? ''
          }
        }
      }
    }

    for (const prompt of prompts) {
      const promptCard = this.birthNamingHost.querySelector<HTMLElement>(`[data-birth-prompt-card][data-birth-prompt-id="${prompt.id}"]`)
      if (!promptCard) {
        continue
      }

      const remainingMs = Math.max(0, prompt.durationMs - prompt.elapsedRealMs)
      const remainingSeconds = Math.max(0, Math.ceil(remainingMs / 1000))
      const progress = MathUtils.clamp(prompt.elapsedRealMs / Math.max(prompt.durationMs, 1), 0, 1)
      const countdown = promptCard.querySelector<HTMLElement>('[data-birth-prompt-countdown]')
      const progressFill = promptCard.querySelector<HTMLElement>('[data-birth-prompt-progress-fill]')

      if (countdown) {
        countdown.textContent = `Blank names will be chosen automatically in ${remainingSeconds}s.`
      }

      if (progressFill) {
        progressFill.style.transform = `scaleX(${progress.toFixed(3)})`
      }
    }
  }

  private renderNewcomerDecisionCard(): void {
    const event =
      this.simulation
        .getSnapshot()
        .activeWorldEvents.find((candidate) => candidate.newcomerPhase === 'join-decision' && candidate.joinDecision === null) ?? null

    if (!event) {
      if (this.newcomerDecisionMarkup !== '') {
        this.newcomerDecisionMarkup = ''
        this.setMarkup(this.newcomerDecisionHost, '')
        this.syncPauseMenu()
      }
      return
    }

    const newcomer = event.visitorCatId ? this.simulation.getCat(event.visitorCatId) : undefined
    const durationMs = event.joinDecisionDurationMs ?? 60_000
    const elapsedMs = event.joinDecisionElapsedMs ?? 0
    const remainingMs = Math.max(0, durationMs - elapsedMs)
    const remainingSeconds = Math.max(0, Math.ceil(remainingMs / 1000))
    const durationSeconds = Math.max(1, Math.ceil(durationMs / 1000))
    const progress = MathUtils.clamp((durationSeconds - remainingSeconds) / durationSeconds, 0, 1)
    const arrivalLabel = event.kind === 'outsider-visit' ? 'Outsider visitor' : 'Kittypet arrival'
    const joinKind = event.kind === 'kittypet-join' ? 'kittypet-join' : 'outsider-visit'
    const joinAlert = this.content.events.createJoinDecisionAlert(joinKind, newcomer?.name)
    const previewMarkup = this.renderNewcomerDecisionPreview(newcomer)

    const markup = `
      <article class="newcomer-decision-card" data-kind="${event.kind}">
        <div class="eyebrow">${arrivalLabel}</div>
        <strong>${joinAlert.title}</strong>
        <p>${joinAlert.message}</p>
        ${previewMarkup}
        <div class="newcomer-decision-timer">
          <span>Clan judgment in ${remainingSeconds}s if you do nothing.</span>
          <small>The clan weighs their skill, health, and the camp's current strain before deciding.</small>
          <div class="newcomer-decision-progress" aria-hidden="true">
            <span style="transform:scaleX(${progress.toFixed(3)});"></span>
          </div>
        </div>
        <div class="newcomer-decision-actions">
          <button type="button" class="menu-action newcomer-decision-action is-accept" data-newcomer-decision="accept" data-event-id="${event.id}">Accept into ${this.content.clanName}</button>
          <button type="button" class="menu-action newcomer-decision-action is-deny" data-newcomer-decision="deny" data-event-id="${event.id}">Deny their request</button>
        </div>
      </article>
    `

    if (this.newcomerDecisionMarkup !== markup) {
      this.newcomerDecisionMarkup = markup
      this.setMarkup(this.newcomerDecisionHost, markup)
      this.syncPauseMenu()
    }
  }

  private renderNewcomerDecisionPreview(newcomer: CatState | undefined): string {
    if (!newcomer) {
      return ''
    }

    const background = summarizeForCard(newcomer.backstory ?? newcomer.story)

    return `
      <div class="newcomer-decision-preview">
        <div class="wide-card prose-card newcomer-decision-preview-card">
          <span class="label">Appearance</span>
          <p>${escapeHtml(newcomer.appearance.summary)}</p>
        </div>
        <div class="wide-card prose-card newcomer-decision-preview-card">
          <span class="label">Background</span>
          <p>${escapeHtml(background)}</p>
        </div>
        <div class="newcomer-decision-facts">
          <div class="newcomer-decision-fact">
            <span>Age</span>
            <strong>${escapeHtml(newcomer.ageLabel)}</strong>
          </div>
          <div class="newcomer-decision-fact">
            <span>Hunting</span>
            <strong>${escapeHtml(this.describeNewcomerDecisionHunting(newcomer))}</strong>
          </div>
          <div class="newcomer-decision-fact is-wide">
            <span>Current state</span>
            <strong>${escapeHtml(this.describeNewcomerDecisionCondition(newcomer))}</strong>
          </div>
        </div>
      </div>
    `
  }

  private describeNewcomerDecisionHunting(newcomer: CatState): string {
    const hunting = Math.round(newcomer.skills.hunting)
    if (hunting >= 70) {
      return `Seasoned (${hunting})`
    }
    if (hunting >= 50) {
      return `Capable (${hunting})`
    }
    if (hunting >= 30) {
      return `Untested (${hunting})`
    }
    return `Soft-pawed (${hunting})`
  }

  private describeNewcomerDecisionCondition(newcomer: CatState): string {
    if (newcomer.condition.quarantined) {
      return 'Needs isolation before they can settle in.'
    }
    if (newcomer.condition.illness >= 35 || newcomer.condition.injury >= 35) {
      return 'Badly worn and likely to drain care stores.'
    }
    if (newcomer.condition.illness > 0 || newcomer.condition.injury > 0) {
      return 'Carrying minor wounds or sickness.'
    }
    if (newcomer.needs.stress >= 70) {
      return 'Highly stressed and unsure of the camp.'
    }
    if (newcomer.needs.stress >= 40) {
      return 'Tense, but holding together.'
    }
    if (newcomer.condition.exposure >= 40) {
      return 'Weather-beaten from life on the move.'
    }
    return 'Steady enough to judge on merit.'
  }

  private applyTimeOfDayLighting(hours: number): void {
    const wrappedHours = wrapHours(hours)
    const solarAngle = ((wrappedHours - 6) / HOURS_PER_DAY) * Math.PI * 2
    const sunHeight = Math.sin(solarAngle)
    const dayStrength = Math.max(0, sunHeight)
    const nightStrength = Math.max(0, -sunHeight)
    const dawnStrength = hourBell(wrappedHours, 6.3, 1.4) * (1 - dayStrength * 0.7)
    const duskStrength = hourBell(wrappedHours, 18.4, 1.5) * (1 - dayStrength * 0.7)
    const twilightStrength = Math.max(dawnStrength, duskStrength)
    const stormBlend = MathUtils.clamp(this.thunderstormIntensity, 0, 1)
    const lightning = MathUtils.clamp(this.thunderstormLightningStrength, 0, 1)
    // Daylight colour arrives before the sun is high and lingers after it dips, so dawn and dusk
    // are tinted rather than black. Night keeps a strong cool fill: it should read as moonlit, and
    // cats, prey and selection rings must stay legible at every hour.
    const daylightBlend = MathUtils.smoothstep(sunHeight, -0.2, 0.34)
    const ambientIntensity = MathUtils.lerp(1.02, 1.26, daylightBlend) + twilightStrength * 0.1
    const sunIntensity = dayStrength * 2.15 + dawnStrength * 0.72 + duskStrength * 0.64
    const moonIntensity = nightStrength * 1.15 + twilightStrength * 0.16

    this.skyColor.copy(NIGHT_SKY_COLOR).lerp(DAY_SKY_COLOR, dayStrength)
    this.skyColor.lerp(DAWN_SKY_COLOR, dawnStrength * 0.82)
    this.skyColor.lerp(DUSK_SKY_COLOR, duskStrength * 0.8)
    this.skyColor.lerp(THUNDERSTORM_SKY_COLOR, stormBlend * 0.78)
    this.skyColor.lerp(LIGHTNING_FLASH_COLOR, lightning * 0.18)

    this.ambientLight.color.copy(NIGHT_AMBIENT_COLOR).lerp(DAY_AMBIENT_COLOR, daylightBlend)
    this.ambientLight.color.lerp(DAWN_LIGHT_COLOR, dawnStrength * 0.18)
    this.ambientLight.color.lerp(DUSK_LIGHT_COLOR, duskStrength * 0.16)
    this.ambientLight.color.lerp(THUNDERSTORM_AMBIENT_COLOR, stormBlend * 0.66)
    this.ambientLight.color.lerp(LIGHTNING_FLASH_COLOR, lightning * 0.2)
    this.ambientLight.intensity = ambientIntensity * MathUtils.lerp(1, 0.62, stormBlend) + lightning * 0.4

    // Sky light from above, bounced ground light from below: gives dens and cliffs readable form
    // in their own shade instead of one flat grey.
    this.skyFill.color.copy(NIGHT_AMBIENT_COLOR).lerp(this.skyColor, daylightBlend * 0.5).lerp(LIGHTNING_FLASH_COLOR, 0.25)
    this.skyFill.intensity = (MathUtils.lerp(0.62, 0.95, daylightBlend) + twilightStrength * 0.35) * MathUtils.lerp(1, 0.6, stormBlend)

    this.sunLight.color.copy(DAYLIGHT_COLOR)
    this.sunLight.color.lerp(DAWN_LIGHT_COLOR, dawnStrength * 0.92)
    this.sunLight.color.lerp(DUSK_LIGHT_COLOR, duskStrength * 0.9)
    this.sunLight.color.lerp(THUNDERSTORM_SUN_COLOR, stormBlend * 0.5)
    this.sunLight.color.lerp(LIGHTNING_FLASH_COLOR, lightning * 0.34)
    this.sunLight.intensity = sunIntensity * MathUtils.lerp(1, 0.16, stormBlend) + lightning * (0.2 + stormBlend * 0.55)
    this.sunLight.castShadow = this.sunLight.intensity > 0.08
    this.sunLight.position.set(
      Math.cos(solarAngle) * SUN_ORBIT_RADIUS,
      // Never quite on the horizon: ground lit edge-on goes black and its shadows swallow the camp.
      11 + sunHeight * 19,
      Math.sin(solarAngle * 0.55 + 0.35) * 15,
    )

    const moonAngle = solarAngle - Math.PI
    const moonHeight = Math.max(0, Math.sin(moonAngle))
    this.moonLight.color.copy(MOONLIGHT_COLOR)
    this.moonLight.color.lerp(THUNDERSTORM_AMBIENT_COLOR, stormBlend * 0.14)
    this.moonLight.color.lerp(LIGHTNING_FLASH_COLOR, lightning * 0.18)
    this.moonLight.intensity = moonIntensity * MathUtils.lerp(1, 0.54, stormBlend) + lightning * 0.14
    this.moonLight.castShadow = this.moonLight.intensity > 0.08
    this.moonLight.position.set(
      Math.cos(moonAngle) * (SUN_ORBIT_RADIUS - 2),
      8 + moonHeight * 18,
      Math.sin(moonAngle * 0.5 - 0.45) * 14,
    )

    this.lightningLight.color.copy(LIGHTNING_FLASH_COLOR)
    this.lightningLight.intensity = lightning * (0.8 + stormBlend * 1.6)
    this.lightningLight.position.set(this.cameraFocus.x - 8, 24 + stormBlend * 8, this.cameraFocus.z + 12)

    this.waterMaterial.color.copy(NIGHT_WATER_COLOR).lerp(DAY_WATER_COLOR, daylightBlend)
    this.waterMaterial.color.lerp(TWILIGHT_WATER_COLOR, twilightStrength * 0.34)
    this.waterMaterial.color.lerp(THUNDERSTORM_WATER_COLOR, stormBlend * 0.74)
    this.waterMaterial.color.lerp(LIGHTNING_FLASH_COLOR, lightning * 0.06)
    this.waterMaterial.emissive.copy(MOONLIGHT_COLOR).multiplyScalar(0.025 + nightStrength * 0.13 + stormBlend * 0.04)
    this.waterMaterial.emissive.lerp(LIGHTNING_FLASH_COLOR, lightning * 0.22)
    this.waterMaterial.roughness = MathUtils.lerp(0.46, 0.28, dayStrength) + stormBlend * 0.08
    this.waterMaterial.metalness = 0.03 + dayStrength * 0.04 + twilightStrength * 0.02 + stormBlend * 0.02

    this.shorelineLapMaterial.color.copy(this.waterMaterial.color).lerp(
      SHORELINE_FOAM_COLOR,
      MathUtils.clamp(0.42 - stormBlend * 0.12 + lightning * 0.04, 0.26, 0.48),
    )
    this.shorelineLapMaterial.emissive.copy(MOONLIGHT_COLOR).multiplyScalar(0.012 + nightStrength * 0.05 + stormBlend * 0.02)
    this.shorelineLapMaterial.emissive.lerp(LIGHTNING_FLASH_COLOR, lightning * 0.28)
    this.shorelineLapMaterial.roughness = MathUtils.lerp(0.5, 0.3, dayStrength) + stormBlend * 0.06
    this.shorelineLapMaterial.metalness = 0.02 + dayStrength * 0.03 + stormBlend * 0.01
  }

  private updateCameraKeys(deltaMs: number): void {
    const basePanStep = (deltaMs / 1000) * (6 / this.cameraZoom)
    let horizontalPan = 0
    let verticalPan = 0

    if (this.keyState.has('w')) {
      verticalPan += basePanStep * 3
    } else if (this.keyState.has('arrowup')) {
      verticalPan += basePanStep
    }
    if (this.keyState.has('s')) {
      verticalPan -= basePanStep * 3
    } else if (this.keyState.has('arrowdown')) {
      verticalPan -= basePanStep
    }
    if (this.keyState.has('a')) {
      horizontalPan -= basePanStep * 3
    } else if (this.keyState.has('arrowleft')) {
      horizontalPan -= basePanStep
    }
    if (this.keyState.has('d')) {
      horizontalPan += basePanStep * 3
    } else if (this.keyState.has('arrowright')) {
      horizontalPan += basePanStep
    }

    this.panCamera(horizontalPan, verticalPan)

    // Frame-rate independent: the same key hold zooms the same amount at 30 or 144 fps.
    const zoomStep = Math.pow(1.6, deltaMs / 1000)
    if (this.keyState.has('-') || this.keyState.has('_')) {
      this.cameraZoom = MathUtils.clamp(this.cameraZoom / zoomStep, this.getMinimumCameraZoom(), MAX_CAMERA_ZOOM)
    }
    if (this.keyState.has('=') || this.keyState.has('+')) {
      this.cameraZoom = MathUtils.clamp(this.cameraZoom * zoomStep, this.getMinimumCameraZoom(), MAX_CAMERA_ZOOM)
    }
    if (this.keyState.size === 0) {
      return
    }
    this.updateCameraTransform()
  }

  private updateVisuals(now: number, deltaMs: number): void {
    const snapshot = this.simulation.getSnapshot()
    const deltaSeconds = Math.max(0.001, deltaMs / 1000)
    const foxRaidEvent = snapshot.activeWorldEvents.find((event) => isPredatorRaidKind(event.kind) && event.predatorRaid) ?? null
    const foxRaidKind = foxRaidEvent?.kind ?? null
    const foxRaidParticipants = new Map(foxRaidEvent?.predatorRaid?.participantStates.map((participant) => [participant.catId, participant]) ?? [])
    const foxRaidAttackPhase = foxRaidEvent?.predatorRaid?.predatorAttackPhase ?? null
    const foxRaidFoxTargetCatId = foxRaidEvent?.predatorRaid?.predatorTargetCatId ?? null
    const foxRaidAttackProgress =
      foxRaidAttackPhase === 'lunging'
        ? Math.min(1, (foxRaidEvent?.predatorRaid?.predatorAttackPhaseElapsedMs ?? 0) / FOX_RAID_RENDER_FOX_LUNGE_DURATION_MS)
        : foxRaidAttackPhase === 'recovering'
          ? 1 - Math.min(1, (foxRaidEvent?.predatorRaid?.predatorAttackPhaseElapsedMs ?? 0) / FOX_RAID_RENDER_FOX_RECOVER_DURATION_MS)
          : foxRaidAttackPhase === 'shaking' || foxRaidAttackPhase === 'throwing'
            ? 1
            : 0

    this.syncPredatorRaidVisual(foxRaidEvent)
    this.syncPredatorRaidOverlay(foxRaidEvent)
    this.syncCatVisuals(snapshot.cats)
    this.syncFallenMarkerVisuals(snapshot.fallenMarkers)
    this.updatePredatorRaidVisual(foxRaidEvent, now, deltaMs)
    this.updatePredatorRaidOverlay(foxRaidEvent, now)
    this.cliffWalls?.update(this.cameraYaw, deltaSeconds)
    const sleepersByNest = this.getSleepersByNest(snapshot.cats)

    for (const object of snapshot.objects) {
      const visual = this.objectVisuals.get(object.id)
      if (!visual) {
        continue
      }

      this.applyProjectedRenderOrder(visual.root, visual.root)

      if (object.kind === 'nest') {
        this.updateNestVisual(object, visual)
      } else if (object.kind === 'herb-patch') {
        this.updateHerbPatchVisual(object, visual)
      }
      this.updateDenShelter(object, visual, snapshot.cats, deltaSeconds)

      visual.highlight.renderOrder += 1
    }

    for (const cat of snapshot.cats) {
      const visual = this.catVisuals.get(cat.id)
      if (!visual) {
        continue
      }
      visual.root.visible = cat.lifeState === 'living'
      if (!visual.root.visible) {
        ;(visual.ring.material as MeshStandardMaterial).opacity = 0
        visual.sicknessCloud.visible = false
        for (const puff of visual.sicknessCloudPuffs) {
          puff.visible = false
          const puffMaterial = puff.material as MeshStandardMaterial
          puffMaterial.opacity = 0
        }
        visual.makeDirtDust.visible = false
        for (const puff of visual.makeDirtDustPuffs) {
          puff.visible = false
          const puffMaterial = puff.material as MeshStandardMaterial
          puffMaterial.opacity = 0
        }
        continue
      }
      applyDynamicCatAppearance(cat, visual)
      this.updateNestShift(cat, visual, sleepersByNest, deltaSeconds)
      visual.root.position.set(cat.position.x + visual.nestShift.x, cat.position.y + visual.nestShift.y, cat.position.z + visual.nestShift.z)
      const visualScale = cat.role === 'kit' || cat.lifecycle.lifeStage === 'kit' ? 0.58 : cat.role === 'apprentice' || cat.lifecycle.lifeStage === 'apprentice' ? 0.82 : 1
      visual.root.scale.setScalar(visualScale)
      const action = cat.currentAction
      const foxRaidParticipant = foxRaidParticipants.get(cat.id) ?? null
      const foxRaidActive = Boolean(foxRaidParticipant)
      const foxRaidClosing = foxRaidParticipant?.phase === 'closing'
      const foxRaidCircling = foxRaidParticipant?.phase === 'circling'
      const foxRaidPouncing = foxRaidParticipant?.phase === 'pouncing'
      const foxRaidRecovering = foxRaidParticipant?.phase === 'recovering'
      const foxRaidCaught = foxRaidParticipant?.phase === 'caught'
      const foxRaidThrown = foxRaidParticipant?.phase === 'thrown'
      const foxRaidTargeted = foxRaidFoxTargetCatId === cat.id && foxRaidAttackPhase !== null && foxRaidAttackPhase !== 'circling'
      const predatorFightProfile =
        foxRaidKind === 'dog-raid'
          ? {
              cycleRate: foxRaidPouncing ? 0.7 : foxRaidCircling ? 0.54 : 0.46,
              phaseOffset: 1.05,
              scratchReach: 0.2,
              scratchLift: 0.26,
              scratchReset: 0.08,
              biteOffset: Math.PI * 0.18,
              biteScale: 0.1,
              tailLash: foxRaidPouncing ? 0.28 : 0.22,
            }
          : foxRaidKind === 'rat-attack'
            ? {
                // Fast swats at the ground rather than heavy blows.
                cycleRate: foxRaidPouncing ? 0.86 : foxRaidCircling ? 0.7 : 0.58,
                phaseOffset: 1.3,
                scratchReach: 0.22,
                scratchLift: 0.14,
                scratchReset: 0.08,
                biteOffset: Math.PI * 0.22,
                biteScale: 0.12,
                tailLash: foxRaidPouncing ? 0.3 : 0.24,
              }
          : foxRaidKind === 'badger-raid'
            ? {
                cycleRate: foxRaidPouncing ? 0.56 : foxRaidCircling ? 0.36 : 0.31,
                phaseOffset: 0.64,
                scratchReach: 0.14,
                scratchLift: 0.18,
                scratchReset: 0.05,
                biteOffset: Math.PI * 0.34,
                biteScale: 0.08,
                tailLash: foxRaidPouncing ? 0.22 : 0.16,
              }
            : {
                cycleRate: foxRaidPouncing ? 0.62 : foxRaidCircling ? 0.46 : 0.38,
                phaseOffset: 0.8,
                scratchReach: 0.16,
                scratchLift: 0.2,
                scratchReset: 0.06,
                biteOffset: Math.PI * 0.28,
                biteScale: 0.09,
                tailLash: foxRaidPouncing ? 0.24 : 0.18,
              }
      const foxRaidEngagedAttacker = foxRaidActive && !foxRaidCaught && !foxRaidThrown && (foxRaidClosing || foxRaidCircling || foxRaidPouncing || foxRaidRecovering)

      const movementX = cat.position.x - visual.lastPosition.x
      const movementZ = cat.position.z - visual.lastPosition.z
      const movementDistance = Math.hypot(movementX, movementZ)
      const fallen = cat.lifeState !== 'living'
      const swimming = !fallen && this.isPointInWater(cat.position.x, cat.position.z)
      const locomoting = movementDistance > 0.006
      const sleeping = !swimming && !fallen && SLEEP_ACTIONS.has(action?.actionId ?? '')
      const nestSleeping = action?.actionId === 'sleep-in-nest'
      const sleepProgress = sleeping && action ? MathUtils.clamp(action.elapsedMs / Math.max(action.durationMs, 1), 0, 1) : 0
      const sleepStretch = sleeping
        ? Math.max(
            0,
            MathUtils.smootherstep(sleepProgress, 0.02, nestSleeping ? 0.18 : 0.22) *
              (1 - MathUtils.smootherstep(sleepProgress, nestSleeping ? 0.24 : 0.3, nestSleeping ? 0.44 : 0.5)),
          )
        : 0
      const sleepTurn = sleeping && nestSleeping ? MathUtils.smootherstep(sleepProgress, 0.22, 0.64) : 0
      const sleepCurl = sleeping ? MathUtils.smootherstep(sleepProgress, nestSleeping ? 0.42 : 0.24, nestSleeping ? 0.82 : 0.62) : 0
      const sleepSettle = sleeping ? MathUtils.smootherstep(sleepProgress, nestSleeping ? 0.78 : 0.58, 1) : 0
      const sleepCurlTightness = Math.min(1, sleepCurl * 0.84 + sleepSettle * 0.16)
      const sleepBreath = sleeping ? Math.sin(now * 0.002 + cat.position.x * 0.03) * (0.012 + sleepCurlTightness * 0.01) : 0
      const sleepTurnAngle = sleeping ? sleepTurn * Math.PI * 0.92 : 0
      const sleepShuffle =
        sleeping
          ? Math.sin(sleepTurn * Math.PI * 2 + now * 0.006) * (nestSleeping ? 0.045 : 0.02) * (1 - sleepCurlTightness)
          : 0
      const treeScratching = !fallen && !swimming && action?.actionId === 'scratch-tree' && action.phase === 'acting'
      const scratchProgress = treeScratching && action ? MathUtils.clamp(action.elapsedMs / Math.max(action.durationMs, 1), 0, 1) : 0
      const scratchRise = treeScratching ? MathUtils.smootherstep(scratchProgress, 0.06, 0.24) : 0
      const scratchSettle = treeScratching ? MathUtils.smootherstep(scratchProgress, 0.84, 1) : 0
      const scratchScrape = treeScratching ? Math.sin(visual.gaitPhase * 2.6) : 0
      const scratchReach = treeScratching ? Math.max(0, scratchScrape) * scratchRise : 0
      const scratchPull = treeScratching ? Math.max(0, -scratchScrape) * scratchRise : 0
      const scratchBraced = scratchRise * (1 - scratchSettle * 0.35)
      const scratchLift = scratchBraced * 0.34 + scratchReach * 0.08
      const scratchSway = treeScratching ? scratchScrape * (0.03 + scratchBraced * 0.04) : 0
      const makingDirt = !fallen && !swimming && action?.actionId === 'make-dirt' && action.phase === 'acting'
      const dirtProgress = makingDirt && action ? MathUtils.clamp(action.elapsedMs / Math.max(action.durationMs, 1), 0, 1) : 0
      const dirtSettleIn = makingDirt ? MathUtils.smootherstep(dirtProgress, 0.02, 0.18) : 0
      const dirtCoverWindow = makingDirt ? MathUtils.smootherstep(dirtProgress, 0.18, 0.38) * (1 - MathUtils.smootherstep(dirtProgress, 0.82, 1)) : 0
      const dirtSettleOut = makingDirt ? MathUtils.smootherstep(dirtProgress, 0.86, 1) : 0
      const dirtCoverScrape = makingDirt ? Math.sin(dirtProgress * Math.PI * 13.5) : 0
      const dirtCoverReach = makingDirt ? Math.max(0, dirtCoverScrape) * dirtCoverWindow : 0
      const dirtCoverPull = makingDirt ? Math.max(0, -dirtCoverScrape) * dirtCoverWindow : 0
      const dirtCrouch = makingDirt ? Math.max(dirtSettleIn * (1 - dirtSettleOut * 0.08), dirtCoverWindow * 1.18) : 0
      const dirtSway = makingDirt ? dirtCoverScrape * (0.05 + dirtCoverWindow * 0.06) : 0
      const hunting = isHuntingAction(action)
      const huntProfile = action ? this.content.prey.landHuntProfiles[action.actionId] : undefined
      const huntPreyKind = huntProfile?.preyKind ?? (action ? this.huntPreyKinds.get(action.actionId) : undefined)
      const huntPose = huntPreyKind ? HUNT_POSES[huntPreyKind] : null
      const watchfulAction = WATCHFUL_TAIL_ACTIONS.has(action?.actionId ?? '')
      const socialAction = action?.category === 'social'
      const huntStage = action?.huntState?.stage ?? null
      const huntApproach = huntStage === 'approach'
      const stalking = huntStage === 'stalk'
      const coiling = huntStage === 'coil'
      const chasingPrey = huntStage === 'chase'
      const practicePouncing = action?.actionId === 'practice-pounce' && action.phase === 'acting'
      const pouncing =
        huntStage === 'pounce' ||
        (action?.category === 'prey' && action.phase === 'acting' && huntStage === null) ||
        practicePouncing
      const desiredFacing = cat.facing
      const turnDelta = wrapAngle(desiredFacing - visual.facing)
      visual.facing = desiredFacing

      const gaitRate = foxRaidCaught
        ? 12.8
        : foxRaidThrown
          ? Math.max(7.8, movementDistance * 18 + 4.2)
          : foxRaidPouncing
        ? Math.max(9.2, movementDistance * 30 + 4.8)
        : foxRaidClosing || foxRaidCircling || foxRaidRecovering
          ? Math.max(6.4, movementDistance * 24 + (foxRaidClosing ? 2.8 : 1.6))
          : treeScratching
        ? 4.6 + scratchBraced * 4.2
        : makingDirt
          ? 2.8 + dirtCoverWindow * 5.2
        : stalking
          ? Math.max(3.2, movementDistance * 10 + 1.8)
          : huntApproach
            ? Math.max(4.5, movementDistance * 15)
            : chasingPrey
              ? Math.max(8.8, movementDistance * 30 + 3.4)
              : locomoting
                ? Math.max(6, movementDistance * 22)
                : sleeping
                  ? 0.45 + sleepStretch * 2.2 + sleepTurn * 1.4
                  : 1.1
      visual.gaitPhase += deltaSeconds * gaitRate
      const landPounceDuration = huntProfile?.pounceDurationMs ?? DEFAULT_POUNCE_DURATION_MS
      const pounceProgress =
        pouncing && action
          ? practicePouncing
            ? ((action.elapsedMs % landPounceDuration) + landPounceDuration) % landPounceDuration / landPounceDuration
            : Math.min(1, (action.huntState?.stageElapsedMs ?? action.elapsedMs) / Math.max(action.huntState ? landPounceDuration : action.durationMs, 1))
          : 0
      const pounceArc = pouncing ? Math.sin(pounceProgress * Math.PI) * (huntPose?.leap ?? 1) : 0
      const foxRaidPounceProgress = foxRaidPouncing ? Math.min(1, (foxRaidParticipant?.phaseElapsedMs ?? 0) / FOX_RAID_RENDER_POUNCE_DURATION_MS) : 0
      const foxRaidRecoverProgress = foxRaidRecovering ? Math.min(1, (foxRaidParticipant?.phaseElapsedMs ?? 0) / FOX_RAID_RENDER_RECOVER_DURATION_MS) : 0
      const lungeArc = Math.max(pounceArc, foxRaidPouncing ? Math.sin(foxRaidPounceProgress * Math.PI) : 0)
      const foxRaidDuck = foxRaidTargeted
        ? foxRaidCaught
          ? 0.24
          : foxRaidThrown
            ? 0.14
            : foxRaidAttackPhase === 'lunging'
              ? Math.sin(foxRaidAttackProgress * Math.PI) * 0.16
              : foxRaidAttackPhase === 'recovering'
                ? foxRaidAttackProgress * 0.12
                : 0.08
        : 0
      const predatorFightCycle =
        foxRaidEngagedAttacker
          ? now * 0.018 + visual.gaitPhase * predatorFightProfile.cycleRate + (foxRaidParticipant?.slotIndex ?? 0) * predatorFightProfile.phaseOffset
          : 0
      const predatorFightStrike = foxRaidEngagedAttacker ? Math.max(0, Math.sin(predatorFightCycle)) : 0
      const predatorFightReset = foxRaidEngagedAttacker ? Math.max(0, -Math.sin(predatorFightCycle)) : 0
      const predatorFightBite = foxRaidEngagedAttacker ? Math.max(0, Math.sin(predatorFightCycle - predatorFightProfile.biteOffset)) : 0
      const predatorFightReach = foxRaidPouncing
        ? 0.22 + predatorFightStrike * 0.34
        : foxRaidCircling
          ? 0.16 + predatorFightStrike * 0.24
          : foxRaidClosing
            ? 0.1 + predatorFightStrike * 0.14
            : foxRaidRecovering
              ? 0.07 + predatorFightStrike * 0.1
              : 0
      const predatorFightLift = foxRaidPouncing
        ? 0.1 + predatorFightStrike * 0.18
        : foxRaidCircling
          ? 0.08 + predatorFightStrike * 0.16
          : foxRaidClosing
            ? 0.04 + predatorFightStrike * 0.1
            : foxRaidRecovering
              ? 0.03 + predatorFightStrike * 0.08
            : 0
      const predatorFightBiteReach = foxRaidPouncing
        ? lungeArc * 0.2 + predatorFightBite * 0.16
        : foxRaidCircling
          ? 0.04 + predatorFightBite * 0.14
          : foxRaidClosing
            ? predatorFightBite * predatorFightProfile.biteScale
            : foxRaidRecovering
              ? predatorFightBite * (predatorFightProfile.biteScale * 0.75)
            : 0
      const predatorFightTailLash = foxRaidEngagedAttacker ? Math.sin(predatorFightCycle * 1.1) * predatorFightProfile.tailLash : 0
      const coilDuration = huntProfile?.coilDurationMs ?? DEFAULT_COIL_DURATION_MS
      const coilProgress = coiling && action?.huntState ? Math.min(1, action.huntState.stageElapsedMs / coilDuration) : 0
      const coilCompression = coiling ? Math.sin(coilProgress * Math.PI * 0.5) : 0
      const huntCrouch = (hunting
        ? coiling
          ? 0.34 + coilCompression * 0.12
          : stalking
            ? 0.3
            : huntApproach
              ? 0.18
              : chasingPrey
                ? 0.1
                : locomoting
                  ? 0.12
                  : 0.18
        : 0) * (huntPose?.crouch ?? 1)
      const fightCrouch = foxRaidActive
        ? foxRaidCaught
          ? 0.38
          : foxRaidThrown
            ? 0.16
            : foxRaidPouncing
              ? 0.34
              : foxRaidRecovering
                ? 0.22 - foxRaidRecoverProgress * 0.06
                : foxRaidClosing
                  ? 0.18
                  : 0.2
        : 0
      const actionCrouch = Math.max(huntCrouch, fightCrouch + foxRaidDuck)
      let facePose = this.getCatFacePose(cat, action?.actionId, sleeping, hunting, pouncing, locomoting, now, visual.gaitPhase)
      if (sleeping) {
        facePose = {
          headPitch: 0.06 + sleepStretch * 0.2 - sleepCurlTightness * 0.52,
          headRoll: sleepShuffle * 1.6 + (nestSleeping ? Math.sin(sleepTurn * Math.PI) * 0.06 : 0) - sleepCurlTightness * 0.08,
          eyeOpen: Math.max(0.02, 0.18 + sleepStretch * 0.18 - sleepCurlTightness * 0.26),
          browTilt: 0.02 + sleepCurlTightness * 0.04,
          browLift: -0.03 - sleepCurlTightness * 0.02,
          earPitch: 0.12 - sleepCurlTightness * 0.22,
          earSplay: 0.16 - sleepCurlTightness * 0.08 + sleepStretch * 0.04,
        }
      }
      if (treeScratching) {
        facePose = {
          headPitch: -0.04 + scratchReach * 0.08 - scratchBraced * 0.04,
          headRoll: scratchSway * 0.9,
          eyeOpen: 0.62 - scratchBraced * 0.04,
          browTilt: -0.16 - scratchBraced * 0.06,
          browLift: 0.01,
          earPitch: 0.04 - scratchBraced * 0.02,
          earSplay: 0.12,
        }
      }
      if (makingDirt) {
        facePose = {
          ...facePose,
          headPitch: -0.18 - dirtCrouch * 0.08 + dirtCoverPull * 0.07,
          headRoll: dirtSway * 1.1,
          eyeOpen: Math.min(facePose.eyeOpen, 0.42),
          browTilt: Math.min(facePose.browTilt, -0.28),
          earPitch: Math.min(facePose.earPitch, -0.1),
          earSplay: 0.14,
        }
      }
      if (stalking || huntApproach) {
        facePose = {
          ...facePose,
          headPitch: facePose.headPitch - 0.04,
          eyeOpen: Math.min(facePose.eyeOpen, 0.56),
          browTilt: Math.min(facePose.browTilt, -0.28),
          earPitch: Math.min(facePose.earPitch, -0.12),
        }
      }
      if (coiling) {
        facePose = {
          ...facePose,
          headPitch: facePose.headPitch - 0.1 - coilCompression * 0.04,
          eyeOpen: 0.46,
          browTilt: -0.34,
          earPitch: -0.18,
          earSplay: 0.02,
        }
      }
      if (foxRaidActive) {
        facePose = {
          ...facePose,
          headPitch: foxRaidCaught
            ? 0.18 + Math.sin(now * 0.05 + cat.position.x * 0.2) * 0.04
            : foxRaidThrown
              ? 0.08
              : -0.12 - (foxRaidPouncing ? lungeArc * 0.14 : 0) + (foxRaidRecovering ? foxRaidRecoverProgress * 0.06 : 0) - foxRaidDuck * 0.14 - predatorFightBiteReach * 0.18,
          headRoll: foxRaidCaught
            ? Math.sin(now * 0.032 + cat.position.x * 0.3) * 0.26
            : foxRaidTargeted
              ? Math.sin(now * 0.01 + cat.position.x * 0.3) * 0.18
              : foxRaidCircling
                ? Math.sin(now * 0.0026 + cat.position.x * 0.1) * 0.04 + Math.sin(predatorFightCycle * 0.7) * 0.03
                : facePose.headRoll,
          eyeOpen: foxRaidCaught ? 0.72 : foxRaidThrown ? 0.66 : foxRaidPouncing ? 0.46 : foxRaidEngagedAttacker ? 0.52 : foxRaidTargeted ? 0.6 : 0.5,
          browTilt: foxRaidCaught ? -0.44 : foxRaidPouncing ? -0.44 : foxRaidEngagedAttacker ? -0.4 : foxRaidTargeted ? -0.38 : -0.36,
          browLift: 0.02,
          earPitch: foxRaidCaught ? -0.28 : foxRaidEngagedAttacker ? -0.18 : foxRaidTargeted ? -0.2 : -0.12,
          earSplay: foxRaidPouncing ? 0.02 : foxRaidCaught ? 0.2 : foxRaidEngagedAttacker ? 0.12 : foxRaidTargeted ? 0.16 : 0.08,
        }
      }
      if (chasingPrey) {
        facePose = {
          ...facePose,
          headPitch: -0.2,
          eyeOpen: 0.5,
          browTilt: -0.3,
          earPitch: -0.14,
        }
      }
      const stalkStepScale = stalking ? 0.38 : coiling ? 0.14 : chasingPrey ? 1.18 : huntApproach ? 0.82 : 1
      const foreStep = fallen ? 0 : swimming ? Math.sin(visual.gaitPhase * 1.45) : locomoting ? Math.sin(visual.gaitPhase) * stalkStepScale : 0
      const hindStep = fallen ? 0 : swimming ? Math.sin(visual.gaitPhase * 1.45 + Math.PI * 0.7) : locomoting ? Math.sin(visual.gaitPhase + Math.PI * 0.9) * stalkStepScale : 0
      const attentionTarget =
        foxRaidActive && foxRaidEvent?.predatorRaid
          ? foxRaidTargeted
            ? foxRaidEvent.predatorRaid.predatorThrowTargetPosition ?? foxRaidEvent.predatorRaid.predatorAttackTargetPosition ?? foxRaidEvent.predatorRaid.predatorPosition
            : foxRaidEvent.predatorRaid.predatorPosition
          : this.getCatAttentionTarget(cat, action, snapshot)
      const idleLookYaw = !attentionTarget && !sleeping && !fallen
        ? Math.sin(now * (watchfulAction ? 0.0012 : 0.00078) + cat.position.x * 0.31 + cat.position.z * 0.23) * (watchfulAction ? 0.24 : 0.11)
        : 0
      const rawHeadLookYaw = attentionTarget && !sleeping && !fallen ? this.getCatLocalLookYaw(cat, attentionTarget) : idleLookYaw
      const headLookYaw = MathUtils.clamp(rawHeadLookYaw, hunting || socialAction || watchfulAction ? -0.5 : -0.34, hunting || socialAction || watchfulAction ? 0.5 : 0.34)
      const headNod = !sleeping && !fallen
        ? Math.sin(now * 0.00165 + visual.gaitPhase * 0.18 + cat.position.z * 0.2) * (locomoting ? 0.022 : 0.034)
        : 0
      const earListen = !sleeping && !fallen
        ? Math.sin(now * 0.0024 + cat.position.x * 0.4 + cat.position.z * 0.19) * (watchfulAction || hunting ? 0.1 : 0.05)
        : 0

      const bob = fallen
        ? -0.08
        : treeScratching
          ? scratchLift
        : makingDirt
          ? -0.07 + dirtCoverReach * 0.05
        : swimming
          ? Math.sin(visual.gaitPhase * 1.2) * 0.06
          : coiling
            ? -0.03 - coilCompression * 0.04
          : stalking
            ? Math.abs(Math.sin(visual.gaitPhase)) * 0.03
          : chasingPrey
            ? Math.abs(Math.sin(visual.gaitPhase)) * 0.18
          : locomoting
            ? Math.abs(Math.sin(visual.gaitPhase)) * 0.14
        : sleeping
          ? -0.12 + sleepStretch * 0.08 - sleepCurlTightness * 0.18 + sleepBreath
          : Math.sin(now * 0.0016 + cat.position.z) * 0.03
      const poseBlend = 1 - Math.exp(-deltaSeconds * 10)
      visual.body.position.x = MathUtils.lerp(
        visual.body.position.x,
        treeScratching
          ? 0.06 + scratchBraced * 0.12
          : sleeping
            ? -0.04 + sleepStretch * 0.08 - sleepCurlTightness * 0.16
            : foxRaidActive
              ? 0.04 + predatorFightReach * 0.08
              : -0.06 - dirtCrouch * 0.08,
        poseBlend,
      )
      visual.chest.position.x = MathUtils.lerp(
        visual.chest.position.x,
        treeScratching
          ? 0.62 + scratchBraced * 0.16
          : sleeping
            ? 0.42 + sleepStretch * 0.14 - sleepCurlTightness * 0.24
            : foxRaidActive
              ? 0.56 + predatorFightReach * 0.12
              : 0.38 - dirtCrouch * 0.1,
        poseBlend,
      )
      visual.body.position.y = treeScratching
        ? 1.02 + scratchLift
        : sleeping
          ? 0.84 + sleepStretch * 0.08 - sleepCurlTightness * 0.2 + sleepBreath
          : swimming
            ? 0.66 + bob
            : fallen
              ? 0.54
              : 0.95 + bob - actionCrouch - coilCompression * 0.08 + lungeArc * 0.18 + predatorFightLift * 0.06 - dirtCrouch * 0.28
      visual.chest.position.y = treeScratching
        ? 1.12 + scratchLift * 1.2
        : sleeping
          ? 0.76 + sleepStretch * 0.12 - sleepCurlTightness * 0.12 + sleepBreath * 0.6
          : swimming
            ? 0.6 + bob * 0.3
            : fallen
              ? 0.5
              : 0.82 + bob * 0.52 - actionCrouch * 0.48 - coilCompression * 0.04 + lungeArc * 0.1 + predatorFightLift * 0.1 - dirtCrouch * 0.24
      visual.head.position.x = treeScratching
        ? 1.08 + scratchBraced * 0.14
        : sleeping
          ? 0.86 + sleepStretch * 0.26 - sleepCurlTightness * 0.54
          : fallen
            ? 0.9
            : 0.9 + (hunting || foxRaidActive ? 0.08 : 0) + coilCompression * 0.05 + lungeArc * 0.22 + (chasingPrey ? 0.05 : 0) + predatorFightBiteReach - dirtCrouch * 0.08 + dirtCoverPull * 0.05
      visual.head.position.y = treeScratching
        ? 1.46 + scratchLift * 1.36
        : sleeping
          ? 1.12 + sleepStretch * 0.16 - sleepCurlTightness * 0.18 + sleepBreath * 0.6
          : swimming
            ? 1.16 + bob * 0.24
            : fallen
              ? 0.92
              : sleeping
                ? 1.06
                : 1.28 + bob * 0.32 - actionCrouch * 0.62 - coilCompression * 0.06 + lungeArc * 0.2 + predatorFightLift * 0.08 - dirtCrouch * 0.36 + dirtCoverReach * 0.08
      visual.head.position.z = MathUtils.lerp(visual.head.position.z, treeScratching ? scratchSway * 1.1 : sleeping ? 0.08 + sleepCurlTightness * 0.18 : dirtSway * 1.6, poseBlend)
      visual.body.rotation.x = MathUtils.lerp(
        visual.body.rotation.x,
        treeScratching
          ? 0.18 + scratchBraced * 0.18 + scratchReach * 0.08
          : sleeping
            ? -0.04 + sleepStretch * 0.28 - sleepCurlTightness * 0.56
            : swimming
              ? 0.12
              : fallen
                ? 0.32
                : coiling
                  ? -0.28 - coilCompression * 0.18
                  : stalking
                    ? -0.3
                    : chasingPrey
                      ? -0.22
                      : huntApproach
                        ? -0.18
                        : hunting
                            ? -0.16 - lungeArc * 0.16
                            : foxRaidActive
                              ? -0.08 - predatorFightReach * 0.18 - predatorFightBiteReach * 0.08
                                : makingDirt
                                ? -0.2 - dirtCrouch * 0.14 + dirtCoverPull * 0.08
                                  : 0,
        poseBlend,
      )
      visual.body.rotation.z = MathUtils.lerp(
        visual.body.rotation.z,
        treeScratching
          ? scratchSway * 1.6
          : sleeping
            ? sleepShuffle * 1.9 + sleepCurlTightness * 0.2
            : fallen
              ? 0.18
              : swimming
                ? Math.sin(visual.gaitPhase * 1.35) * 0.05
                : chasingPrey
                  ? MathUtils.clamp(-turnDelta * 0.62, -0.18, 0.18)
                  : locomoting
                    ? MathUtils.clamp(-turnDelta * 0.5, -0.12, 0.12)
                    : dirtSway * 1.8,
        poseBlend,
      )
      visual.head.rotation.x = MathUtils.lerp(visual.head.rotation.x, facePose.headPitch - actionCrouch * 0.1 - coilCompression * 0.04 - dirtCrouch * 0.08 + headNod, poseBlend)
      visual.head.rotation.x = MathUtils.lerp(visual.head.rotation.x, visual.head.rotation.x - predatorFightBiteReach * 0.18 + predatorFightReset * 0.03, 1 - Math.exp(-deltaSeconds * 14))
      visual.head.rotation.y = MathUtils.lerp(
        visual.head.rotation.y,
        treeScratching
          ? scratchSway * 0.9 - scratchBraced * 0.06
          : sleeping
            ? sleepShuffle * 0.8 - sleepCurlTightness * 0.26
            : MathUtils.clamp(turnDelta * 0.9, -0.28, 0.28) + headLookYaw * (hunting ? 0.86 : socialAction || watchfulAction ? 0.72 : locomoting ? 0.34 : 0.58) + (hunting ? 0.04 : 0) + (coiling ? 0.02 : 0) + dirtSway * 0.9 - dirtCoverPull * 0.08,
        poseBlend,
      )
      visual.head.rotation.z = MathUtils.lerp(
        visual.head.rotation.z,
        facePose.headRoll + MathUtils.clamp(turnDelta * 0.12, -0.05, 0.05) + (!sleeping && !fallen ? Math.sin(now * 0.0011 + cat.position.x * 0.2) * 0.012 : 0),
        1 - Math.exp(-deltaSeconds * 9),
      )
      visual.root.rotation.y = visual.facing + CAT_MODEL_FACING_OFFSET + (sleeping ? sleepTurnAngle : 0)

      const pawBlend = 1 - Math.exp(-deltaSeconds * 12)
      for (const [index, paw] of visual.frontPaws.entries()) {
        const sign = index === 0 ? -1 : 1
        const phase = foreStep * (index === 0 ? 1 : -1)
        const scratchStep = treeScratching ? Math.sin(visual.gaitPhase * 2.6 + index * Math.PI) * scratchBraced : 0
        const dirtFrontScrape = makingDirt ? Math.sin(dirtProgress * Math.PI * 10 + index * Math.PI) * dirtCoverWindow : 0
        const frontTurnStep = sleeping ? Math.sin(sleepTurn * Math.PI * 3.4 + index * Math.PI) * (1 - sleepCurlTightness) : 0
        let frontTargetX = treeScratching
          ? 0.72 + scratchBraced * 0.3 + Math.max(0, scratchStep) * 0.06
          : makingDirt
            ? 0.2 + dirtCrouch * 0.08 + Math.max(0, dirtFrontScrape) * 0.16
          : sleeping
            ? 0.34 + sleepStretch * 0.22 - sleepCurlTightness * 0.18 + frontTurnStep * 0.04
            : 0.36
        let frontTargetY = treeScratching
          ? 0.74 + scratchBraced * 0.42 + Math.max(0, scratchStep) * 0.18
          : makingDirt
            ? 0.1 - dirtCrouch * 0.03 + Math.max(0, dirtFrontScrape) * 0.1
          : sleeping
            ? 0.11 + sleepStretch * 0.06 - sleepCurlTightness * 0.07 + Math.max(0, frontTurnStep) * 0.02
            : swimming
              ? 0.24
              : fallen
                ? 0.12
                : 0.16 + Math.max(0, phase) * 0.09 - actionCrouch * 0.05 - coilCompression * 0.03 + lungeArc * 0.07
        let frontTargetZ = treeScratching
          ? sign * (0.18 + scratchBraced * 0.05)
          : makingDirt
            ? sign * (0.18 + dirtFrontScrape * 0.12)
            : sleeping
              ? sign * (0.22 - sleepCurlTightness * 0.1 + frontTurnStep * 0.04)
              : sign * 0.24
        let frontTargetRotX = treeScratching ? -0.28 - scratchBraced * 0.18 + Math.max(0, scratchStep) * 0.06 : makingDirt ? -0.24 - dirtCrouch * 0.12 + Math.max(0, dirtFrontScrape) * 0.24 : 0
        let frontTargetRotY = treeScratching ? sign * (0.16 + scratchBraced * 0.06) : makingDirt ? sign * (0.1 + dirtFrontScrape * 0.22) : sleeping ? sign * (sleepCurlTightness * 0.22 + frontTurnStep * 0.14) : 0
        let frontTargetRotZ = treeScratching
          ? sign * (0.08 + scratchBraced * 0.12 + scratchStep * 0.18)
          : makingDirt
            ? sign * (-0.08 + dirtFrontScrape * 0.34)
          : sleeping
            ? sign * (-sleepStretch * 0.12 + frontTurnStep * 0.18 - sleepCurlTightness * 0.3)
            : swimming
              ? phase * 0.28
              : fallen
                ? 0
                : coiling
                  ? phase * 0.08 - 0.06
                  : phase * (chasingPrey ? 0.22 : 0.16)
        if (foxRaidEngagedAttacker) {
          const raidPawPhase = Math.sin(predatorFightCycle + index * Math.PI * 0.9)
          const raidScratchReach = Math.max(0, raidPawPhase)
          const raidScratchReset = Math.max(0, -raidPawPhase)
          frontTargetX += 0.06 + predatorFightReach * 0.34 + raidScratchReach * (0.14 + predatorFightProfile.scratchReach)
          frontTargetY += predatorFightLift * (0.34 + predatorFightProfile.scratchLift) + raidScratchReach * (0.18 + predatorFightProfile.scratchLift) - raidScratchReset * (0.03 + predatorFightProfile.scratchReset)
          frontTargetZ = sign * (0.18 - predatorFightReach * 0.08 + raidScratchReset * (0.05 + predatorFightProfile.scratchReset * 0.4))
          frontTargetRotX += -0.24 - raidScratchReach * (0.18 + predatorFightProfile.scratchReach * 0.8) + predatorFightBiteReach * 0.08
          frontTargetRotY += sign * (0.1 + raidScratchReach * (0.14 + predatorFightProfile.scratchReach * 0.4) - raidScratchReset * (0.04 + predatorFightProfile.scratchReset * 0.35))
          frontTargetRotZ += sign * (0.22 + raidScratchReach * (0.42 + predatorFightProfile.scratchReach) - raidScratchReset * (0.16 + predatorFightProfile.scratchReset * 0.5))
        }
        paw.position.x = MathUtils.lerp(paw.position.x, frontTargetX, pawBlend)
        paw.position.y = MathUtils.lerp(paw.position.y, frontTargetY, pawBlend)
        paw.position.z = MathUtils.lerp(paw.position.z, frontTargetZ, pawBlend)
        paw.rotation.x = MathUtils.lerp(paw.rotation.x, frontTargetRotX, pawBlend)
        paw.rotation.y = MathUtils.lerp(paw.rotation.y, frontTargetRotY, pawBlend)
        paw.rotation.z = MathUtils.lerp(paw.rotation.z, frontTargetRotZ, pawBlend)
      }

      for (const [index, paw] of visual.rearPaws.entries()) {
        const sign = index === 0 ? -1 : 1
        const phase = hindStep * (index === 0 ? 1 : -1)
        const rearBrace = treeScratching ? Math.sin(visual.gaitPhase * 1.3 + index * 0.9) * scratchBraced : 0
        const dirtRearBrace = makingDirt ? Math.sin(dirtProgress * Math.PI * 5 + index * 0.8) * dirtCrouch : 0
        const rearTurnStep = sleeping ? Math.sin(sleepTurn * Math.PI * 3.4 + index * Math.PI + Math.PI * 0.5) * (1 - sleepCurlTightness) : 0
        let rearTargetX = treeScratching
          ? -0.5 - scratchBraced * 0.06 + rearBrace * 0.02
          : makingDirt
            ? -0.68 - dirtCrouch * 0.1 + Math.max(0, dirtRearBrace) * 0.04
          : sleeping
            ? -0.56 - sleepStretch * 0.14 + sleepCurlTightness * 0.28 - rearTurnStep * 0.04
            : -0.58
        let rearTargetY = treeScratching
          ? 0.08 + scratchBraced * 0.03 + Math.max(0, rearBrace) * 0.02
          : makingDirt
            ? 0.11 - dirtCrouch * 0.04 + Math.max(0, dirtRearBrace) * 0.03
          : sleeping
            ? 0.1 + sleepStretch * 0.03 - sleepCurlTightness * 0.06 + Math.max(0, -rearTurnStep) * 0.02
            : swimming
              ? 0.22
              : fallen
                ? 0.12
                : 0.16 + Math.max(0, phase) * 0.06 - actionCrouch * 0.04 - coilCompression * 0.04
        let rearTargetZ = treeScratching ? sign * (0.29 + scratchBraced * 0.03) : makingDirt ? sign * (0.22 - dirtCrouch * 0.04) : sleeping ? sign * (0.23 - sleepCurlTightness * 0.12 - rearTurnStep * 0.04) : sign * 0.27
        let rearTargetRotX = treeScratching ? 0.16 + scratchBraced * 0.1 : makingDirt ? 0.12 + dirtCrouch * 0.08 : 0
        let rearTargetRotY = treeScratching ? sign * (-0.06 - scratchBraced * 0.04) : makingDirt ? sign * (-0.08 - dirtSway * 0.55) : sleeping ? sign * (-sleepCurlTightness * 0.18 - rearTurnStep * 0.1) : 0
        let rearTargetRotZ = treeScratching
          ? sign * (0.02 + scratchBraced * 0.08 + rearBrace * 0.06)
          : makingDirt
            ? sign * (0.04 + dirtRearBrace * 0.12)
          : sleeping
            ? sign * (sleepStretch * 0.08 + rearTurnStep * 0.16 + sleepCurlTightness * 0.28)
            : swimming
              ? phase * 0.2
              : fallen
                ? 0
                : coiling
                  ? phase * 0.06 + 0.12
                  : phase * (chasingPrey ? 0.15 : 0.1)
        if (foxRaidEngagedAttacker) {
          const raidRearPhase = Math.sin(predatorFightCycle + index * Math.PI + Math.PI * 0.28)
          const raidRearDrive = Math.max(0, raidRearPhase)
          rearTargetX += foxRaidPouncing ? -0.08 : -0.05
          rearTargetY += predatorFightLift * 0.1 + raidRearDrive * 0.05
          rearTargetZ = sign * (0.24 - predatorFightReach * 0.05)
          rearTargetRotX += 0.06 + raidRearDrive * 0.1
          rearTargetRotZ += phase * 0.08 + raidRearDrive * 0.08
        }
        paw.position.x = MathUtils.lerp(paw.position.x, rearTargetX, pawBlend)
        paw.position.y = MathUtils.lerp(paw.position.y, rearTargetY, pawBlend)
        paw.position.z = MathUtils.lerp(paw.position.z, rearTargetZ, pawBlend)
        paw.rotation.x = MathUtils.lerp(paw.rotation.x, rearTargetRotX, pawBlend)
        paw.rotation.y = MathUtils.lerp(paw.rotation.y, rearTargetRotY, pawBlend)
        paw.rotation.z = MathUtils.lerp(paw.rotation.z, rearTargetRotZ, pawBlend)
      }

      const eyeScaleY = Math.max(0.06, facePose.eyeOpen)
      for (const [index, eye] of visual.eyes.entries()) {
        eye.scale.y = MathUtils.lerp(eye.scale.y, eyeScaleY, 1 - Math.exp(-deltaSeconds * 14))
        eye.scale.x = MathUtils.lerp(eye.scale.x, 0.72 + (1 - eyeScaleY) * 0.16, 1 - Math.exp(-deltaSeconds * 12))
        const pupil = visual.pupils[index]
        pupil.scale.y = MathUtils.lerp(pupil.scale.y, Math.max(0.08, eyeScaleY * 0.92), 1 - Math.exp(-deltaSeconds * 14))
        pupil.position.x = MathUtils.lerp(pupil.position.x, 0.3 + (hunting ? 0.02 : 0), 1 - Math.exp(-deltaSeconds * 12))
        const sign = index === 0 ? -1 : 1
        const brow = visual.brows[index]
        brow.position.y = MathUtils.lerp(brow.position.y, 0.2 + facePose.browLift, 1 - Math.exp(-deltaSeconds * 10))
        brow.rotation.z = MathUtils.lerp(brow.rotation.z, sign * facePose.browTilt, 1 - Math.exp(-deltaSeconds * 12))
      }

      for (const [index, earRoot] of visual.earRoots.entries()) {
        const sign = index === 0 ? -1 : 1
        const earBlend = 1 - Math.exp(-deltaSeconds * 12)
        const flickWave = Math.sin(now * 0.0065 + visual.gaitPhase * 0.34 + index * Math.PI * 0.82 + cat.position.x * 0.13)
        const earFlick = !fallen ? Math.max(0, flickWave - (sleeping ? 0.94 : 0.84)) * (sleeping ? 0.16 : hunting || watchfulAction ? 0.34 : 0.24) : 0
        const earTargetYaw = sleeping ? sign * sleepBreath * 0.18 : MathUtils.clamp(headLookYaw * 0.78 + sign * earListen + sign * earFlick * 0.12, -0.44, 0.44)
        earRoot.rotation.z = MathUtils.lerp(earRoot.rotation.z, facePose.earPitch + sign * facePose.earSplay - earFlick * 0.28, earBlend)
        earRoot.rotation.x = MathUtils.lerp(earRoot.rotation.x, sign * (facePose.earSplay * 0.45 + earFlick * 0.26), earBlend)
        earRoot.rotation.y = MathUtils.lerp(earRoot.rotation.y, earTargetYaw, earBlend)
      }

      this.updateSicknessCloud(visual, cat, now, deltaSeconds)
      this.updateNeedIndicators(visual, cat, now)

      let tailPose = this.getTailPose(cat, locomoting, now, visual.gaitPhase)
      if (sleeping) {
        tailPose = {
          basePitch: -0.18 + sleepStretch * 0.22 - sleepCurlTightness * 0.6,
          baseYaw: 0.14 + sleepTurn * 0.18 + sleepCurlTightness * 0.72 + sleepBreath * 1.6,
          tipPitch: 0.22 + sleepStretch * 0.18 + sleepCurlTightness * 0.88 + sleepBreath * 2.2,
          tipYaw: 0.08 + sleepCurlTightness * 0.52,
        }
      } else if (treeScratching) {
        tailPose = {
          basePitch: -0.96 + scratchReach * 0.08,
          baseYaw: scratchSway * 1.2,
          tipPitch: -0.34 + scratchPull * 0.18,
          tipYaw: scratchSway * 1.8,
        }
      } else if (makingDirt) {
        tailPose = {
          basePitch: -0.98 - dirtCrouch * 0.18,
          baseYaw: dirtSway * 0.6,
          tipPitch: -0.34 - dirtCrouch * 0.1,
          tipYaw: dirtSway * 0.9,
        }
      } else if (huntApproach || stalking) {
        tailPose = {
          basePitch: -0.58,
          baseYaw: tailPose.baseYaw * 0.3,
          tipPitch: -0.16 + Math.sin(now * 0.012 + visual.gaitPhase) * 0.05,
          tipYaw: tailPose.tipYaw * 0.35,
        }
      } else if (coiling) {
        tailPose = {
          basePitch: -0.52,
          baseYaw: Math.sin(now * 0.012 + visual.gaitPhase) * 0.02,
          tipPitch: -0.08,
          tipYaw: 0,
        }
      } else if (pouncing) {
        tailPose = {
          basePitch: -0.5,
          baseYaw: Math.sin(now * 0.012 + visual.gaitPhase) * 0.04,
          tipPitch: -0.06 + lungeArc * 0.04,
          tipYaw: Math.sin(now * 0.014 + visual.gaitPhase) * 0.08,
        }
      } else if (chasingPrey) {
        tailPose = {
          basePitch: -0.46,
          baseYaw: MathUtils.clamp(turnDelta * 0.24, -0.16, 0.16),
          tipPitch: -0.04 + Math.sin(now * 0.018 + visual.gaitPhase) * 0.08,
          tipYaw: Math.sin(now * 0.02 + visual.gaitPhase) * 0.14,
        }
      } else if (foxRaidActive) {
        tailPose = {
          basePitch: foxRaidPouncing ? -0.52 : -0.44,
          baseYaw: predatorFightTailLash + Math.sin(now * 0.014 + visual.gaitPhase) * (foxRaidPouncing ? 0.12 : foxRaidEngagedAttacker ? 0.28 : foxRaidTargeted ? 0.24 : 0.2),
          tipPitch: -0.14 + lungeArc * 0.08 - predatorFightBiteReach * 0.06,
          tipYaw: predatorFightTailLash * 1.36 + Math.sin(now * 0.019 + visual.gaitPhase) * 0.28,
        }
      }
      const tailBlend = 1 - Math.exp(-deltaSeconds * 9)
      visual.tailBase.rotation.z = MathUtils.lerp(visual.tailBase.rotation.z, tailPose.basePitch, tailBlend)
      visual.tailBase.rotation.y = MathUtils.lerp(
        visual.tailBase.rotation.y,
        tailPose.baseYaw + MathUtils.clamp(turnDelta * 0.45, -0.12, 0.12),
        tailBlend,
      )
      visual.tailTip.rotation.z = MathUtils.lerp(visual.tailTip.rotation.z, tailPose.tipPitch, tailBlend)
      visual.tailTip.rotation.y = MathUtils.lerp(visual.tailTip.rotation.y, tailPose.tipYaw, tailBlend)

      this.updateMakeDirtDust(visual, cat, action, now, deltaSeconds)

      this.applyProjectedRenderOrder(visual.root, cat)
      visual.ring.renderOrder += 1
      ;(visual.ring.material as MeshStandardMaterial).opacity = this.selectedCatId === cat.id ? 0.88 : 0
      visual.lastPosition.set(cat.position.x, cat.position.y, cat.position.z)
    }

    for (const prey of snapshot.prey) {
      const visual = this.preyVisuals.get(prey.id)
      if (!visual) {
        continue
      }
      const groundClearance = getPreyVisualGroundClearance(prey.kind)
      const baseSurfaceY = prey.kind === 'fish' ? prey.position.y : this.getSurfaceHeight(prey.position.x, prey.position.z)
      const baseY = baseSurfaceY + groundClearance
      visual.root.visible = prey.available
      const movementX = prey.position.x - visual.lastPosition.x
      const movementZ = prey.position.z - visual.lastPosition.z
      const movementDistance = Math.hypot(movementX, movementZ)
      const reactionState = prey.reaction.state
      const stalked = reactionState === 'stalked'
      const startled = reactionState === 'startled'
      const escaping = reactionState === 'escaping'
      const frogInWater = prey.kind === 'frog' && this.isPointInWater(prey.position.x, prey.position.z)
      const fleeing = snapshot.cats.some(
        (cat) =>
          cat.currentAction?.targetType === 'prey' &&
          cat.currentAction.targetId === prey.id &&
          cat.currentAction.category === 'prey',
      ) || startled || escaping
      const desiredFacing = movementDistance > 0.002 ? Math.atan2(movementX, movementZ) : visual.facing
      visual.facing = this.stepTowardAngle(visual.facing, desiredFacing, deltaSeconds * (fleeing ? 10.5 : 6.2))
      visual.gaitPhase += deltaSeconds * (startled ? 2.2 : movementDistance > 0.002 ? Math.max(7, movementDistance * 34 + (fleeing ? 4 : 0)) : stalked ? 1.6 : 1.1)

      if (visual.rat) {
        // Rats hold their ground, rear up to glare, then bolt flat out along the floor.
        const running = escaping || fleeing
        const effort = running ? 1 : movementDistance > 0.002 ? 0.55 : 0
        const startle = startled ? Math.sin(Math.min(1, prey.reaction.elapsedMs / 240) * Math.PI) : 0
        const wary = effort === 0 && !stalked ? MathUtils.clamp((Math.sin(now * 0.0009 + prey.motionSeed * 5) - 0.62) * 3, 0, 1) : 0
        visual.root.position.set(prey.position.x, baseY + startle * 0.05, prey.position.z)
        visual.root.rotation.y = visual.facing
        poseRat(visual.rat, visual.gaitPhase * (running ? 1.9 : 1.3), effort, Math.max(startle * 0.8, wary * 0.7), stalked ? 1 : 0, now, prey.motionSeed)
      } else if (prey.kind === 'fish') {
        const swimWave = Math.sin(visual.gaitPhase * 1.1)
        const tailWave = Math.sin(visual.gaitPhase * 2.4)
        const splashPulse = 0.45 + Math.abs(Math.sin(visual.gaitPhase * 1.5)) * 0.55
        const splashStrength = (fleeing ? 1 : 0.68) * splashPulse
        visual.root.position.set(prey.position.x, baseY + swimWave * (fleeing ? 0.04 : 0.02), prey.position.z)
        visual.root.rotation.y = visual.facing
        visual.body.position.y = 0.12
        visual.body.rotation.x = swimWave * 0.04
        visual.body.rotation.y = tailWave * (fleeing ? 0.08 : 0.04)
        visual.body.rotation.z = swimWave * (fleeing ? 0.2 : 0.11)
        visual.body.scale.set(0.8 + Math.abs(swimWave) * 0.03, 0.55 + Math.abs(swimWave) * 0.03, 1.72 + Math.abs(swimWave) * 0.08)

        if (visual.tail) {
          visual.tail.rotation.x = -0.08 + Math.abs(swimWave) * 0.04
          visual.tail.rotation.y = tailWave * (fleeing ? 0.7 : 0.42)
        }

        for (const [index, ripple] of visual.splashRings.entries()) {
          const rippleMaterial = ripple.material as MeshStandardMaterial
          const scale = 1 + index * 0.16 + splashStrength * (index === 0 ? 0.18 : 0.28)
          ripple.position.y = 0.012 + index * 0.008
          ripple.scale.setScalar(scale)
          rippleMaterial.opacity = MathUtils.clamp((fleeing ? 0.2 : 0.14) + splashStrength * 0.22 - index * 0.04, 0.08, 0.36)
        }

        for (const [index, spike] of visual.splashSpikes.entries()) {
          const spikeMaterial = spike.material as MeshStandardMaterial
          const phase = visual.gaitPhase * 1.7 + index * 1.45
          const lift = Math.max(0, Math.sin(phase))
          const lateral = index === 0 ? -1 : index === 1 ? 1 : 0
          spike.position.x = lateral * (0.1 + splashStrength * 0.12) + Math.sin(phase * 0.7) * 0.02
          spike.position.y = 0.06 + lift * (fleeing ? 0.18 : 0.11)
          spike.position.z = (index === 2 ? -0.18 : -0.02) + Math.cos(phase) * 0.03
          spike.scale.set(0.82 + lift * 0.2, 0.62 + lift * (fleeing ? 1.2 : 0.82), 0.56 + lift * 0.16)
          spikeMaterial.opacity = MathUtils.clamp(0.08 + lift * (fleeing ? 0.58 : 0.38), 0.08, 0.62)
        }
      } else if (prey.kind === 'frog') {
        if (startled) {
          const startleProgress = Math.min(1, prey.reaction.elapsedMs / 220)
          const spring = Math.sin(startleProgress * Math.PI)
          const waterStartleLift = frogInWater ? 0.14 : 0
          visual.root.position.set(prey.position.x, baseY + spring * (frogInWater ? 0.16 : 0.12) + waterStartleLift - (1 - startleProgress) * 0.05, prey.position.z)
          visual.root.rotation.y = visual.facing
          visual.body.position.y = 0.13 + waterStartleLift * 0.5 - (1 - startleProgress) * 0.06 + spring * (frogInWater ? 0.09 : 0.06)
          visual.body.rotation.x = -0.34 + spring * (frogInWater ? 0.64 : 0.5)
          visual.body.rotation.z = Math.sin(startleProgress * Math.PI * 3 + prey.motionSeed) * (frogInWater ? 0.08 : 0.12)
          visual.body.scale.set(1.12 - spring * 0.08 - (frogInWater ? 0.05 : 0), 0.54 + (1 - startleProgress) * 0.12 + (frogInWater ? 0.03 : 0), 1.08 + spring * 0.18 + (frogInWater ? 0.08 : 0))

          if (visual.head) {
            visual.head.position.y = 0.18 + waterStartleLift * 0.4 + spring * (frogInWater ? 0.12 : 0.09)
            visual.head.rotation.x = -0.2 + spring * (frogInWater ? 0.44 : 0.36)
            visual.head.rotation.z = Math.sin(startleProgress * Math.PI * 2) * (frogInWater ? 0.05 : 0.08)
          }

          if (visual.accent) {
            visual.accent.position.y = 0.04 + waterStartleLift * 0.3 + spring * 0.04
            visual.accent.scale.set(0.9 - (frogInWater ? 0.03 : 0), 0.42 + (1 - startleProgress) * 0.14 + (frogInWater ? 0.03 : 0), 0.82 + spring * 0.12 + (frogInWater ? 0.05 : 0))
          }

          for (const [index, limb] of visual.limbRoots.entries()) {
            const hind = index >= 2
            const side = index % 2 === 0 ? -1 : 1
            limb.position.y = 0.06 - (1 - startleProgress) * 0.03 + (hind ? spring * 0.01 : 0)
            limb.rotation.z = side * (hind ? 0.82 - spring * (frogInWater ? 0.46 : 0.38) : 0.26 + spring * (frogInWater ? 0.28 : 0.22))
            limb.rotation.x = hind ? 0.18 - spring * (frogInWater ? 0.34 : 0.26) : -0.08 + spring * (frogInWater ? 0.25 : 0.2)
          }
        } else {
          const hopActive = escaping || movementDistance > 0.002 || !stalked || frogInWater
          const hopPose = getFrogHopPose(visual.gaitPhase, hopActive, fleeing)
          const stalkSink = stalked ? 0.05 : 0
          const escapeLift = escaping ? 0.08 : 0
          const waterHopLift = frogInWater ? 0.14 : 0
          const waterHopScale = frogInWater ? 1.24 : 1
          const waterCrouchBoost = frogInWater ? 0.04 : 0
          const hopCrouch = hopPose.crouch + waterCrouchBoost
          visual.root.position.set(prey.position.x, baseY + hopPose.lift * waterHopScale + waterHopLift + escapeLift - hopCrouch * 0.22 - stalkSink, prey.position.z)
          visual.root.rotation.y = visual.facing
          visual.body.position.y = 0.16 + hopPose.lift * (frogInWater ? 0.18 : 0.12) + waterHopLift * 0.6 + escapeLift * 0.18 - hopCrouch * 0.08 - stalkSink * 0.4
          visual.body.rotation.x = hopPose.pitch * (frogInWater ? 1.12 : 1) + (stalked ? -0.08 : 0) + (frogInWater ? 0.05 : 0)
          visual.body.rotation.z = hopPose.roll * (frogInWater ? 0.42 : 1) + (escaping ? Math.sin(visual.gaitPhase * 1.4) * 0.05 : 0)
          visual.body.scale.set(1.04 + hopPose.stretch * (escaping ? 0.34 : frogInWater ? 0.22 : 0.34) + hopCrouch * 0.12 - (frogInWater ? 0.05 : 0), 0.62 - hopCrouch * 0.18 + hopPose.stretch * 0.04 + (stalked ? 0.04 : 0) + (frogInWater ? 0.03 : 0), 1.16 - hopCrouch * 0.05 + (escaping ? 0.06 : 0) + (frogInWater ? 0.1 : 0))

          if (visual.head) {
            visual.head.position.y = 0.2 + hopPose.lift * (frogInWater ? 0.11 : 0.08) + waterHopLift * 0.4 + escapeLift * 0.08 - hopCrouch * 0.05 - stalkSink * 0.3
            visual.head.rotation.x = hopPose.pitch * (frogInWater ? 0.86 : 0.72) + (stalked ? -0.06 : 0)
            visual.head.rotation.z = hopPose.roll * (frogInWater ? 0.24 : 0.45)
          }

          if (visual.accent) {
            visual.accent.position.y = 0.06 + hopPose.lift * 0.02 + waterHopLift * 0.2 + escapeLift * 0.03
            visual.accent.scale.set(0.82 + hopCrouch * 0.24 + (stalked ? 0.08 : 0) - (frogInWater ? 0.03 : 0), 0.34 + hopCrouch * 0.22 + (stalked ? 0.08 : 0) + (frogInWater ? 0.03 : 0), 0.76 + hopCrouch * 0.12 + (frogInWater ? 0.04 : 0))
          }

          for (const [index, limb] of visual.limbRoots.entries()) {
            const hind = index >= 2
            const side = index % 2 === 0 ? -1 : 1
            limb.position.y = 0.08 + (hind ? -hopCrouch * 0.03 : hopPose.lift * (frogInWater ? 0.02 : 0.01)) - stalkSink * 0.2
            limb.rotation.z = side * (hind ? 0.7 - hopPose.stretch * (frogInWater ? 0.96 : 0.8) + hopCrouch * 0.56 + (escaping ? -0.08 : 0) : 0.3 + hopPose.stretch * (frogInWater ? 0.14 : 0.24) - hopCrouch * 0.16)
            limb.rotation.x = hind ? -hopPose.pitch * (frogInWater ? 0.52 : 0.42) : hopPose.pitch * (frogInWater ? 0.34 : 0.28)
          }
        }
      } else if (prey.kind === 'bird') {
        const moving = movementDistance > 0.002
        const birdAirborne = startled || escaping || fleeing
        const wingCycle = Math.sin(visual.gaitPhase * (birdAirborne ? 5.2 : moving ? 1.6 : 0.95))
        const wingAbs = Math.abs(wingCycle)
        const crouch = stalked && !birdAirborne ? 0.04 : 0
        const lift = birdAirborne ? 0.44 + wingAbs * 0.24 : moving ? 0.03 + wingAbs * 0.04 : 0
        visual.root.position.set(prey.position.x, baseY + lift - crouch, prey.position.z)
        visual.root.rotation.y = visual.facing
        visual.body.position.y = 0.22 + lift * 0.08 - crouch * 0.16
        visual.body.rotation.x = birdAirborne ? -0.22 + wingAbs * 0.18 : moving ? -0.04 + wingCycle * 0.06 : 0.08 - crouch * 0.8
        visual.body.rotation.z = wingCycle * (birdAirborne ? 0.12 : 0.04)
        visual.body.scale.set(0.84 + wingAbs * (birdAirborne ? 0.1 : 0.03), 0.66 - wingAbs * (birdAirborne ? 0.08 : 0.02) - crouch * 0.06, 1.18 + wingAbs * (birdAirborne ? 0.14 : 0.05))

        if (visual.head) {
          visual.head.position.y = 0.25 + lift * 0.04 - crouch * 0.12
          visual.head.rotation.x = birdAirborne ? 0.18 - wingCycle * 0.08 : moving ? wingCycle * 0.04 : -0.08 + crouch * 0.4
          visual.head.rotation.z = wingCycle * (birdAirborne ? 0.05 : 0.015)
        }

        if (visual.tail) {
          visual.tail.rotation.x = birdAirborne ? -0.46 + wingAbs * 0.2 : -0.12 + wingCycle * 0.08 - crouch * 0.32
          visual.tail.rotation.y = wingCycle * (birdAirborne ? 0.12 : 0.04)
        }

        if (visual.accent) {
          visual.accent.position.y = 0.13 + lift * 0.04 - crouch * 0.1
          visual.accent.scale.set(0.72 + wingAbs * 0.06, 0.34 - wingAbs * 0.05 + crouch * 0.02, 0.8 + wingAbs * 0.04)
        }

        for (const [index, limb] of visual.limbRoots.entries()) {
          const side = index % 2 === 0 ? -1 : 1
          if (index < 2) {
            limb.position.set(side * 0.14, 0.22 + lift * 0.05, 0.03)
            limb.rotation.x = birdAirborne ? -0.18 + wingAbs * 0.14 : moving ? 0.04 : 0.08
            limb.rotation.y = side * (birdAirborne ? 0.16 : 0.06)
            limb.rotation.z = side * (birdAirborne ? 1.04 - wingCycle * 0.78 : 0.24 + wingCycle * 0.12)
            continue
          }

          const diagonal = index === 2 ? 1 : -1
          limb.position.y = 0.08 + (birdAirborne ? lift * 0.06 : 0)
          limb.rotation.x = birdAirborne ? -0.92 + wingAbs * 0.1 : -0.1 + wingCycle * diagonal * (moving ? 0.34 : 0.08)
          limb.rotation.z = side * (birdAirborne ? 0.03 : 0.08 + wingAbs * 0.04)
        }
      } else if (prey.kind === 'rabbit') {
        if (startled) {
          const startleProgress = Math.min(1, prey.reaction.elapsedMs / 240)
          const spring = Math.sin(startleProgress * Math.PI)
          visual.root.position.set(prey.position.x, baseY + spring * 0.26, prey.position.z)
          visual.root.rotation.y = visual.facing
          visual.body.position.y = 0.22 + spring * 0.12 - (1 - startleProgress) * 0.04
          visual.body.rotation.x = -0.34 + spring * 0.52
          visual.body.rotation.z = Math.sin(startleProgress * Math.PI * 3 + prey.motionSeed) * 0.08
          visual.body.scale.set(0.94 + spring * 0.16, 0.82 - spring * 0.18, 1.42 + spring * 0.18)

          if (visual.head) {
            visual.head.position.y = 0.27 + spring * 0.09
            visual.head.rotation.x = -0.12 + spring * 0.38
            visual.head.rotation.z = Math.sin(startleProgress * Math.PI * 2 + prey.motionSeed) * 0.05
          }

          if (visual.tail) {
            visual.tail.rotation.x = 0.2 + spring * 0.28
          }

          if (visual.accent) {
            visual.accent.position.y = 0.1 + spring * 0.03
            visual.accent.scale.set(0.84 + spring * 0.06, 0.34 - spring * 0.08, 0.96 + spring * 0.05)
          }

          for (const [index, limb] of visual.limbRoots.entries()) {
            const hind = index >= 2
            const side = index % 2 === 0 ? -1 : 1
            limb.position.y = 0.1 + (hind ? spring * 0.02 : 0)
            limb.rotation.x = hind ? 0.34 - spring * 1.08 : -0.08 + spring * 0.52
            limb.rotation.z = side * (hind ? 0.18 + spring * 0.1 : 0.08 + spring * 0.05)
          }
        } else {
          const moving = movementDistance > 0.002
          const crouch = stalked ? 0.04 : 0
          const running = escaping || fleeing
          const strideCycle = Math.sin(visual.gaitPhase * (running ? 2.65 : moving ? 1.42 : 0.82))
          const strideAbs = moving ? Math.abs(strideCycle) : 0
          const hopLift = moving ? Math.max(0, strideCycle) * (running ? 0.22 : 0.1) : 0
          visual.root.position.set(prey.position.x, baseY + hopLift - crouch, prey.position.z)
          visual.root.rotation.y = visual.facing
          visual.body.position.y = 0.22 + hopLift * 0.18 - crouch * 0.18
          visual.body.rotation.x = running ? -0.26 + strideCycle * 0.16 : moving ? -0.12 + strideCycle * 0.08 : -crouch * 1.6
          visual.body.rotation.z = strideCycle * (running ? 0.05 : moving ? 0.02 : 0.01)
          visual.body.scale.set(0.94 + strideAbs * (running ? 0.18 : 0.08), 0.82 - strideAbs * (running ? 0.14 : 0.05) - crouch * 0.06, 1.42 + strideAbs * (running ? 0.22 : 0.1) + crouch * 0.04)

          if (visual.head) {
            visual.head.position.y = 0.27 + hopLift * 0.08 - crouch * 0.1
            visual.head.rotation.x = running ? 0.08 - strideCycle * 0.14 : moving ? strideCycle * 0.06 : -0.06 + crouch * 0.3
            visual.head.rotation.z = strideCycle * (running ? 0.035 : 0.012)
          }

          if (visual.tail) {
            visual.tail.rotation.x = 0.18 + strideAbs * (running ? 0.24 : 0.08)
            visual.tail.rotation.y = strideCycle * (running ? 0.08 : 0.03)
          }

          if (visual.accent) {
            visual.accent.position.y = 0.1 + hopLift * 0.03 - crouch * 0.05
            visual.accent.scale.set(0.84 + strideAbs * 0.04, 0.34 - strideAbs * 0.05 + crouch * 0.02, 0.96 + strideAbs * 0.04)
          }

          for (const [index, limb] of visual.limbRoots.entries()) {
            const hind = index >= 2
            const side = index % 2 === 0 ? -1 : 1
            const diagonal = index === 0 || index === 3 ? 1 : -1
            const swing = strideCycle * diagonal
            limb.position.y = 0.1 + (hind ? hopLift * 0.02 : 0) - crouch * 0.05
            limb.rotation.x =
              (hind ? 0.22 : -0.08) +
              swing * (running ? (hind ? -0.94 : 0.56) : moving ? (hind ? -0.42 : 0.26) : 0)
            limb.rotation.z = side * (hind ? 0.18 + strideAbs * (running ? 0.08 : 0.03) : 0.08 + strideAbs * (running ? 0.04 : 0.02))
          }
        }
      } else {
        if (startled) {
          const startleProgress = Math.min(1, prey.reaction.elapsedMs / 220)
          const flinch = Math.sin(startleProgress * Math.PI)
          visual.root.position.set(prey.position.x, baseY + flinch * 0.055, prey.position.z)
          visual.root.rotation.y = visual.facing
          visual.body.position.y = 0.17 - (1 - startleProgress) * 0.04 + flinch * 0.03
          visual.body.rotation.x = -0.28 + flinch * 0.42
          visual.body.rotation.z = Math.sin(startleProgress * Math.PI * 3 + prey.motionSeed) * 0.08
          visual.body.scale.set(0.98 + flinch * 0.12, 0.76 - flinch * 0.16, 1.48 + flinch * 0.08)

          if (visual.head) {
            visual.head.position.y = 0.21 - (1 - startleProgress) * 0.03 + flinch * 0.06
            visual.head.rotation.x = -0.08 + flinch * 0.4
            visual.head.rotation.z = Math.sin(startleProgress * Math.PI * 2 + prey.motionSeed) * 0.05
          }

          if (visual.tail) {
            visual.tail.rotation.x = -0.24 - flinch * 0.54
            visual.tail.rotation.y = Math.sin(startleProgress * Math.PI * 2 + prey.motionSeed) * 0.18
          }

          if (visual.accent) {
            visual.accent.position.y = 0.08 - (1 - startleProgress) * 0.025 + flinch * 0.018
            visual.accent.scale.set(0.74 + flinch * 0.04, 0.36 - flinch * 0.08, 0.86 + flinch * 0.04)
          }

          for (const [index, limb] of visual.limbRoots.entries()) {
            const hind = index >= 2
            const side = index % 2 === 0 ? -1 : 1
            limb.position.y = 0.08 - (1 - startleProgress) * 0.02
            limb.rotation.x = hind ? 0.22 - flinch * 0.94 : -0.08 + flinch * 0.58
            limb.rotation.z = side * (hind ? 0.16 + flinch * 0.1 : 0.09 + flinch * 0.08)
          }
        } else {
          const moving = movementDistance > 0.002
          const crouch = stalked ? 0.05 : 0
          const running = escaping || fleeing
          const strideCycle = Math.sin(visual.gaitPhase * (running ? 2.15 : moving ? 1.15 : 0.7))
          const strideAbs = moving ? Math.abs(strideCycle) : 0
          const bob = moving ? strideAbs * (running ? 0.11 : 0.03) : stalked ? 0.012 : 0
          visual.root.position.set(prey.position.x, baseY + bob - crouch, prey.position.z)
          visual.root.rotation.y = visual.facing
          visual.body.position.y = 0.17 + bob * 0.08 - crouch * 0.46
          visual.body.rotation.x = running ? -0.22 + strideCycle * 0.08 : stalked ? -0.12 : moving ? -0.08 + strideCycle * 0.03 : 0
          visual.body.rotation.z = strideCycle * (running ? 0.06 : moving ? 0.025 : 0.01)
          visual.body.scale.set(0.98 + strideAbs * (running ? 0.16 : moving ? 0.04 : 0.01) - crouch * 0.06, 0.74 - strideAbs * (running ? 0.12 : moving ? 0.03 : 0) - crouch * 0.08, 1.48 + strideAbs * (running ? 0.18 : moving ? 0.06 : 0.02) + (stalked ? 0.04 : 0))

          if (visual.head) {
            visual.head.position.y = 0.21 + bob * (running ? 0.12 : 0.06) - crouch * 0.24
            visual.head.rotation.x = running ? 0.12 - strideCycle * 0.1 : stalked ? -0.08 : strideCycle * 0.025
            visual.head.rotation.z = strideCycle * (running ? 0.045 : 0.015)
          }

          if (visual.tail) {
            visual.tail.rotation.x = running ? -0.42 + strideAbs * 0.16 : -0.14 + strideCycle * 0.05 - crouch * 0.8
            visual.tail.rotation.y = strideCycle * (running ? 0.24 : moving ? 0.08 : 0.04)
          }

          if (visual.accent) {
            visual.accent.position.y = 0.08 + bob * 0.04 - crouch * 0.18
            visual.accent.scale.set(0.74 + strideAbs * 0.03 - crouch * 0.04, 0.36 - strideAbs * (running ? 0.06 : 0.02) + crouch * 0.02, 0.86 + strideAbs * 0.04)
          }

          for (const [index, limb] of visual.limbRoots.entries()) {
            const hind = index >= 2
            const side = index % 2 === 0 ? -1 : 1
            const diagonal = index === 0 || index === 3 ? 1 : -1
            const swing = strideCycle * diagonal
            limb.position.y = 0.08 + bob * 0.03 - crouch * 0.08
            limb.rotation.x =
              (hind ? 0.16 : -0.08) +
              swing * (running ? (hind ? -0.7 : 0.82) : moving ? (hind ? -0.26 : 0.32) : 0)
            limb.rotation.z = side * (hind ? 0.15 + strideAbs * (running ? 0.08 : 0.03) : 0.08 + strideAbs * (running ? 0.05 : 0.02))
          }
        }
      }

      this.applyProjectedRenderOrder(visual.root, prey)
      visual.highlight.renderOrder += 1
      for (const ripple of visual.splashRings) {
        ripple.renderOrder += 1
      }
      for (const spike of visual.splashSpikes) {
        spike.renderOrder += 2
      }
      visual.lastPosition.set(prey.position.x, baseY, prey.position.z)
    }
  }

  private syncFallenMarkerVisuals(markers: FallenMarker[]): void {
    const markerIds = new Set(markers.map((marker) => marker.id))

    for (const marker of markers) {
      let visual = this.fallenMarkerVisuals.get(marker.id)
      if (!visual) {
        visual = this.createFallenMarkerVisual(marker)
        this.fallenMarkerVisuals.set(marker.id, visual)
        this.scene.add(visual.root)
        this.registerPickable(visual.root, { type: 'marker', id: marker.id })
      }

      visual.root.position.set(marker.position.x, marker.position.y, marker.position.z)
      this.applyProjectedRenderOrder(visual.root, marker)
      visual.highlight.renderOrder += 1
    }

    for (const [markerId, visual] of this.fallenMarkerVisuals) {
      if (markerIds.has(markerId)) {
        continue
      }

      if (this.inspectedTarget?.type === 'marker' && this.inspectedTarget.id === markerId) {
        this.inspectedTarget = null
      }
      this.unregisterPickable(visual.root)
      this.scene.remove(visual.root)
      this.fallenMarkerVisuals.delete(markerId)
    }
  }

  private createFallenMarkerVisual(marker: FallenMarker): FallenMarkerVisual {
    const group = new Group()

    const base = new Mesh(
      new CylinderGeometry(0.5, 0.7, 0.18, 14),
      new MeshStandardMaterial({ color: 0x6f6758, roughness: 1, flatShading: true }),
    )
    base.position.y = 0.09
    base.receiveShadow = true
    group.add(base)

    const cairn = new Mesh(
      new BoxGeometry(0.46, 0.88, 0.24),
      new MeshStandardMaterial({ color: 0x8c826e, roughness: 1, flatShading: true }),
    )
    cairn.position.y = 0.56
    cairn.castShadow = true
    group.add(cairn)

    const crest = new Mesh(
      new RingGeometry(0.16, 0.28, 10),
      new MeshStandardMaterial({ color: 0xd9c98f, side: DoubleSide, roughness: 0.9, transparent: true, opacity: 0.9 }),
    )
    crest.rotation.x = -Math.PI / 2
    crest.position.y = 1.02
    group.add(crest)

    for (const offset of [-0.24, 0, 0.24]) {
      const reed = new Mesh(
        new CylinderGeometry(0.025, 0.04, 0.82, 6),
        new MeshStandardMaterial({ color: 0x72894a, roughness: 1, flatShading: true }),
      )
      reed.position.set(offset, 0.46, offset * 0.2)
      reed.castShadow = true
      group.add(reed)
    }

    const highlight = new Mesh(
      new RingGeometry(0.54, 0.82, 22),
      new MeshStandardMaterial({
        color: 0xf0d189,
        emissive: 0x3f2f14,
        side: DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    )
    highlight.rotation.x = -Math.PI / 2
    highlight.position.y = 0.04
    group.add(highlight)

    group.position.set(marker.position.x, marker.position.y, marker.position.z)
    return { root: group, highlight }
  }

  private applyProjectedRenderOrder(root: Group, subject: DepthSortable): void {
    const sortKey = this.getProjectedRenderOrder(subject)
    root.traverse((node: Object3D) => {
      if (node instanceof Mesh) {
        node.renderOrder = sortKey
      }
    })
  }

  private getProjectedRenderOrder(subject: DepthSortable): number {
    this.sortProbe.set(subject.position.x, subject.position.y, subject.position.z).project(this.camera)
    return Math.round((-this.sortProbe.y + 1) * 10000)
  }

  private stepTowardAngle(current: number, target: number, maxStep: number): number {
    const delta = wrapAngle(target - current)
    if (Math.abs(delta) <= maxStep) {
      return target
    }

    return current + Math.sign(delta) * maxStep
  }

  private getCatAttentionTarget(
    cat: CatState,
    action: ActionInstance | null,
    snapshot: SimulationSnapshot,
  ): { x: number; y: number; z: number } | null {
    if (!action) {
      return null
    }

    if (action.targetType === 'cat' && action.targetId && action.targetId !== cat.id) {
      return snapshot.cats.find((target) => target.id === action.targetId && target.lifeState === 'living')?.position ?? action.targetPosition ?? null
    }

    if (action.targetType === 'prey' && action.targetId) {
      return snapshot.prey.find((prey) => prey.id === action.targetId && prey.available)?.position ?? action.targetPosition ?? null
    }

    if (action.targetType === 'object' && action.targetId) {
      return snapshot.objects.find((object) => object.id === action.targetId)?.position ?? action.targetPosition ?? null
    }

    if (action.targetType === 'marker' && action.targetId) {
      return snapshot.fallenMarkers.find((marker) => marker.id === action.targetId)?.position ?? action.targetPosition ?? null
    }

    return action.targetPosition ?? null
  }

  private getCatLocalLookYaw(cat: CatState, target: { x: number; y: number; z: number }): number {
    const dx = target.x - cat.position.x
    const dz = target.z - cat.position.z
    if (Math.hypot(dx, dz) < 0.001) {
      return 0
    }

    return wrapAngle(Math.atan2(dx, dz) - cat.facing)
  }

  private getTailPose(cat: CatState, moving: boolean, now: number, gaitPhase: number): TailPose {
    const actionId = cat.currentAction?.actionId ?? ''
    const socialWave = Math.sin(now * 0.004 + gaitPhase * 0.2)
    const gaitWave = Math.sin(gaitPhase)
    const lashWave = Math.sin(now * 0.018 + gaitPhase * 0.6)

    if (SLEEP_ACTIONS.has(actionId)) {
      return {
        basePitch: -0.12,
        baseYaw: 0.46,
        tipPitch: 0.68,
        tipYaw: 0.3,
      }
    }

    if (TENSE_TAIL_ACTIONS.has(actionId) || cat.needs.stress > 72) {
      return {
        basePitch: -1.08,
        baseYaw: lashWave * 0.24,
        tipPitch: -0.16 + Math.sin(now * 0.028 + gaitPhase) * 0.14,
        tipYaw: Math.sin(now * 0.03 + 1.1) * 0.42,
      }
    }

    if (PLAYFUL_TAIL_ACTIONS.has(actionId)) {
      return {
        basePitch: -0.92,
        baseYaw: Math.sin(now * 0.01 + gaitPhase) * 0.2,
        tipPitch: -0.22 + Math.sin(now * 0.014 + gaitPhase * 0.8) * 0.18,
        tipYaw: Math.sin(now * 0.016 + 0.8) * 0.34,
      }
    }

    if (isHuntingAction(cat.currentAction)) {
      return {
        basePitch: -0.4,
        baseYaw: gaitWave * 0.04,
        tipPitch: -0.08 + Math.sin(now * 0.012 + gaitPhase) * 0.08,
        tipYaw: Math.sin(now * 0.014 + 0.6) * 0.12,
      }
    }

    if (CARE_TAIL_ACTIONS.has(actionId)) {
      return {
        basePitch: -0.86,
        baseYaw: socialWave * 0.06,
        tipPitch: -0.48 + socialWave * 0.06,
        tipYaw: socialWave * 0.12,
      }
    }

    if (FRIENDLY_TAIL_ACTIONS.has(actionId) || cat.currentAction?.category === 'social') {
      return {
        basePitch: -1,
        baseYaw: socialWave * 0.1,
        tipPitch: -0.58 + socialWave * 0.08,
        tipYaw: socialWave * 0.18,
      }
    }

    if (WATCHFUL_TAIL_ACTIONS.has(actionId)) {
      return {
        basePitch: -0.82,
        baseYaw: socialWave * 0.05,
        tipPitch: -0.42 + socialWave * 0.08,
        tipYaw: socialWave * 0.12,
      }
    }

    if (moving) {
      return {
        basePitch: -0.76,
        baseYaw: gaitWave * 0.12,
        tipPitch: -0.36 + Math.sin(gaitPhase + 0.75) * 0.12,
        tipYaw: Math.sin(gaitPhase + 0.75) * 0.24,
      }
    }

    return {
      basePitch: -0.7,
      baseYaw: socialWave * 0.06,
      tipPitch: -0.34 + socialWave * 0.08,
      tipYaw: socialWave * 0.14,
    }
  }

  private getCatFacePose(
    cat: CatState,
    actionId: string | undefined,
    sleeping: boolean,
    hunting: boolean,
    pouncing: boolean,
    moving: boolean,
    now: number,
    gaitPhase: number,
  ): CatFacePose {
    const blinkWave = Math.sin(now * 0.0038 + gaitPhase * 0.12 + cat.position.x * 0.37 + cat.position.z * 0.22)
    const blink = blinkWave > 0.986 ? Math.min(1, (blinkWave - 0.986) / 0.014) : 0
    const social = cat.currentAction?.category === 'social'
    const tense = TENSE_TAIL_ACTIONS.has(actionId ?? '') || cat.needs.stress > 72
    const caring = CARE_TAIL_ACTIONS.has(actionId ?? '')
    const watchful = WATCHFUL_TAIL_ACTIONS.has(actionId ?? '')
    const playful = PLAYFUL_TAIL_ACTIONS.has(actionId ?? '') || cat.traits.playfulness > 72

    if (cat.lifeState !== 'living') {
      return {
        headPitch: 0.22,
        headRoll: 0.08,
        eyeOpen: 0.04,
        browTilt: 0,
        browLift: -0.04,
        earPitch: 0.18,
        earSplay: 0.12,
      }
    }

    if (this.isPointInWater(cat.position.x, cat.position.z)) {
      return {
        headPitch: -0.04,
        headRoll: Math.sin(now * 0.0026 + gaitPhase * 0.24) * 0.03,
        eyeOpen: 0.82,
        browTilt: -0.08,
        browLift: 0,
        earPitch: -0.02,
        earSplay: 0.05,
      }
    }

    if (sleeping) {
      return {
        headPitch: 0.12,
        headRoll: Math.sin(now * 0.0018 + gaitPhase * 0.2) * 0.04,
        eyeOpen: 0.04,
        browTilt: 0.02,
        browLift: -0.03,
        earPitch: 0.14,
        earSplay: 0.18,
      }
    }

    if (pouncing) {
      return {
        headPitch: -0.26,
        headRoll: 0,
        eyeOpen: 0.48,
        browTilt: -0.34,
        browLift: -0.02,
        earPitch: -0.18,
        earSplay: 0.02,
      }
    }

    if (hunting) {
      return {
        headPitch: -0.16,
        headRoll: 0,
        eyeOpen: 0.62,
        browTilt: -0.24,
        browLift: 0,
        earPitch: -0.08,
        earSplay: 0.03,
      }
    }

    if (tense) {
      return {
        headPitch: -0.06,
        headRoll: 0,
        eyeOpen: 0.58,
        browTilt: -0.38,
        browLift: -0.02,
        earPitch: 0.02,
        earSplay: -0.12,
      }
    }

    if (social || caring) {
      return {
        headPitch: caring ? -0.03 : 0.04,
        headRoll: social ? Math.sin(now * 0.0028 + gaitPhase * 0.15) * 0.05 : 0,
        eyeOpen: 0.9,
        browTilt: caring ? -0.06 : 0.12,
        browLift: 0.03,
        earPitch: -0.1,
        earSplay: 0.08,
      }
    }

    if (watchful) {
      return {
        headPitch: -0.05,
        headRoll: 0,
        eyeOpen: 0.82,
        browTilt: -0.1,
        browLift: 0,
        earPitch: -0.05,
        earSplay: 0.04,
      }
    }

    const playfulSoftness = playful ? 0.08 : 0
    const movementLift = moving ? 0.02 : 0

    return {
      headPitch: movementLift,
      headRoll: Math.sin(now * 0.002 + gaitPhase * 0.08) * 0.02,
      eyeOpen: Math.max(0.2, 0.88 - blink * 0.96 - cat.needs.fatigue * 0.0025 + playfulSoftness),
      browTilt: -cat.needs.stress * 0.0022 + playfulSoftness,
      browLift: 0.01,
      earPitch: -0.04,
      earSplay: 0.04,
    }
  }

  /** Cats asleep in each nest, in a stable order so nobody swaps places when another cat turns in. */
  private getSleepersByNest(cats: readonly CatState[]): Map<string, string[]> {
    const sleepers = new Map<string, string[]>()
    for (const cat of cats) {
      const action = cat.currentAction
      if (cat.lifeState !== 'living' || action?.actionId !== 'sleep-in-nest' || action.phase !== 'acting' || !action.targetId) {
        continue
      }
      const nest = sleepers.get(action.targetId)
      if (nest) {
        nest.push(cat.id)
      } else {
        sleepers.set(action.targetId, [cat.id])
      }
    }
    return sleepers
  }

  /**
   * Nests are solid to the simulation, so a sleeper is parked at the rim. Draw them curled on the
   * moss instead, sharing the space when the den is full.
   */
  private updateNestShift(cat: CatState, visual: CatVisual, sleepersByNest: ReadonlyMap<string, string[]>, deltaSeconds: number): void {
    const nestId = cat.currentAction?.targetId ?? ''
    const sleepers = sleepersByNest.get(nestId)
    const slot = sleepers?.indexOf(cat.id) ?? -1
    const nest = slot >= 0 ? this.objectVisuals.get(nestId) : undefined
    let targetX = 0
    let targetY = 0
    let targetZ = 0
    if (nest && sleepers) {
      const angle = (slot / sleepers.length) * Math.PI * 2 + 0.6
      const spread = sleepers.length === 1 ? 0 : 0.72
      targetX = nest.root.position.x + Math.sin(angle) * spread - cat.position.x
      targetY = nest.root.position.y + 0.06 - cat.position.y
      targetZ = nest.root.position.z + Math.cos(angle) * spread - cat.position.z
    }
    const blend = 1 - Math.exp(-deltaSeconds * 3.4)
    visual.nestShift.x = MathUtils.lerp(visual.nestShift.x, targetX, blend)
    visual.nestShift.y = MathUtils.lerp(visual.nestShift.y, targetY, blend)
    visual.nestShift.z = MathUtils.lerp(visual.nestShift.z, targetZ, blend)
  }

  private updateHighlights(): void {
    const selectedCatId = this.selectedCatId
    const inspectedTarget = this.inspectedTarget
    const hoveredTarget = this.hoveredTarget

    for (const [objectId, visual] of this.objectVisuals) {
      const material = visual.highlight.material as MeshStandardMaterial
      const actionableOpacity =
        selectedCatId && hoveredTarget?.type === 'object' && hoveredTarget.id === objectId && this.simulation.getAvailableTargetActions(selectedCatId, { type: 'object', id: objectId }).length > 0
          ? 0.55
          : 0
      const inspectedOpacity = inspectedTarget?.type === 'object' && inspectedTarget.id === objectId ? 0.86 : 0
      material.color.set(inspectedOpacity > 0 ? 0xf0d189 : 0x8fd1c1)
      material.emissive.set(inspectedOpacity > 0 ? 0x5a4115 : 0x183c33)
      material.emissiveIntensity = inspectedOpacity > 0 ? 0.62 : 0.38
      material.opacity = Math.max(actionableOpacity, inspectedOpacity)
    }

    for (const [preyId, visual] of this.preyVisuals) {
      const material = visual.highlight.material as MeshStandardMaterial
      const actionableOpacity =
        selectedCatId && hoveredTarget?.type === 'prey' && hoveredTarget.id === preyId && this.simulation.getAvailableTargetActions(selectedCatId, { type: 'prey', id: preyId }).length > 0
          ? 0.48
          : 0
      const inspectedOpacity = inspectedTarget?.type === 'prey' && inspectedTarget.id === preyId ? 0.8 : 0
      material.color.set(inspectedOpacity > 0 ? 0xf0d189 : 0x8fd1c1)
      material.opacity = Math.max(actionableOpacity, inspectedOpacity)
    }

    for (const [markerId, visual] of this.fallenMarkerVisuals) {
      const material = visual.highlight.material as MeshStandardMaterial
      const actionableOpacity =
        selectedCatId && hoveredTarget?.type === 'marker' && hoveredTarget.id === markerId && this.simulation.getAvailableTargetActions(selectedCatId, { type: 'marker', id: markerId }).length > 0
          ? 0.44
          : 0
      const inspectedOpacity = inspectedTarget?.type === 'marker' && inspectedTarget.id === markerId ? 0.82 : 0
      material.color.set(inspectedOpacity > 0 ? 0xf0d189 : 0x8fd1c1)
      material.opacity = Math.max(actionableOpacity, inspectedOpacity)
    }

    const raidHighlight = (this.predatorRaidVisual ?? this.ratPackVisual)?.highlight
    if (raidHighlight) {
      const material = raidHighlight.material as MeshStandardMaterial
      const inspectedOpacity = inspectedTarget?.type === 'predator' && inspectedTarget.id === this.predatorRaidVisualEventId ? 0.88 : 0
      material.color.set(0xf0d189)
      material.opacity = inspectedOpacity
    }

    for (const cat of this.simulation.getSnapshot().cats) {
      const visual = this.catVisuals.get(cat.id)
      if (!visual) {
        continue
      }
      const material = visual.ring.material as MeshStandardMaterial
      if (selectedCatId === cat.id) {
        material.color.set(0xf0d189)
        material.opacity = 0.88
      } else if (
        selectedCatId &&
        hoveredTarget?.type === 'cat' &&
        hoveredTarget.id === cat.id &&
        this.simulation.getAvailableTargetActions(selectedCatId, { type: 'cat', id: cat.id }).length > 0
      ) {
        material.color.set(0x8fd1c1)
        material.opacity = 0.42
      } else {
        material.opacity = 0
      }
    }
  }

  private updateNestVisual(object: WorldObject, visual: ObjectVisual): void {
    if (object.kind !== 'nest' || !visual.nestRing || !visual.nestBed) {
      return
    }

    const degradation = getNestDegradation(object)
    const ring = visual.nestRing
    const bed = visual.nestBed
    const ringMaterial = ring.material as MeshStandardMaterial
    const bedMaterial = bed.material as MeshStandardMaterial
    const mossScaleFactor = MathUtils.lerp(1, 0.34, degradation)

    ring.position.y = MathUtils.lerp(0.2, 0.15, degradation)
    ring.scale.set(1, 1, MathUtils.lerp(1, 0.7, degradation))
    ringMaterial.color.lerpColors(NEST_FRESH_RING_COLOR, NEST_WORN_RING_COLOR, degradation)

    bed.scale.set(
      MathUtils.lerp(1.16, 0.98, degradation),
      MathUtils.lerp(0.16, 0.07, degradation),
      MathUtils.lerp(0.92, 0.7, degradation),
    )
    bed.position.y = MathUtils.lerp(0.12, 0.08, degradation)
    bedMaterial.color.lerpColors(NEST_FRESH_MOSS_COLOR, NEST_WORN_MOSS_COLOR, degradation)

    for (const mossClump of visual.nestMossClumps ?? []) {
      const clumpMaterial = mossClump.material as MeshStandardMaterial
      const baseScaleX = typeof mossClump.userData.baseScaleX === 'number' ? mossClump.userData.baseScaleX : mossClump.scale.x
      const baseScaleZ = typeof mossClump.userData.baseScaleZ === 'number' ? mossClump.userData.baseScaleZ : mossClump.scale.z

      mossClump.scale.set(baseScaleX * mossScaleFactor, MathUtils.lerp(0.16, 0.05, degradation), baseScaleZ * mossScaleFactor)
      mossClump.position.y = MathUtils.lerp(0.12, 0.08, degradation)
      clumpMaterial.color.lerpColors(NEST_FRESH_CLUMP_COLOR, NEST_WORN_CLUMP_COLOR, degradation)
    }
  }

  private updateHerbPatchVisual(object: WorldObject, visual: ObjectVisual): void {
    if (object.kind !== 'herb-patch' || !visual.herbPatchGrowthGroup) {
      return
    }

    const growth = getHerbPatchGrowthProgress(object)
    const horizontalScale = MathUtils.lerp(0.24, 1, growth)
    const verticalScale = MathUtils.lerp(0.16, 1, growth)
    visual.herbPatchGrowthGroup.scale.set(horizontalScale, verticalScale, horizontalScale)
    visual.herbPatchGrowthGroup.position.y = MathUtils.lerp(-0.06, 0, growth)
  }

  private refreshHud(): void {
    const snapshot = this.simulation.getSnapshot()
    const activeEvent = snapshot.activeWorldEvents[0]
    const inspectedTarget = this.resolveInspectionTarget(this.inspectedTarget, snapshot)
    const authoritySummary = this.simulation.getAuthoritySummary()
    const conditionSummary = this.simulation.getConditionSummary()
    const medicineSummary = this.simulation.getMedicineAuthoritySummary()
    const herbInventory = this.simulation.getHerbInventorySummary()
    const seasonalRisk = this.simulation.getSeasonalRiskSummary()
    const urgentCare = this.simulation.getUrgentCareQueue(3)
    const actorLabel = this.selectedCatId ? this.simulation.getCat(this.selectedCatId)?.name ?? 'None' : 'None'
    const inspectedLabel = inspectedTarget?.label ?? 'None'
    this.timeLabel.textContent = this.formatTime(snapshot.timeOfDay)
    this.seasonLabel.textContent = `${SEASON_LABELS[snapshot.currentSeason] ?? 'Newleaf'} · Moon ${Math.max(1, Math.floor(snapshot.currentMoon ?? 1))}`
    this.stockLabel.textContent = activeEvent ? `${formatCampStores(snapshot.resources)} • Event: ${activeEvent.label}` : formatCampStores(snapshot.resources)
    this.speedLabel.textContent = this.userPaused ? PAUSED_SPEED_LABEL : SIMULATION_SPEED_LABELS[snapshot.simulationSpeedMultiplier]
    this.selectionLabel.textContent = `Actor: ${actorLabel} · Inspecting: ${inspectedLabel}`
    this.refreshCameraReadouts()
    this.setMarkup(this.campOverviewAuthority, this.renderCampAuthorityOverview(authoritySummary, medicineSummary))
    this.setMarkup(this.campOverviewMedicine, this.renderCampMedicineOverview(medicineSummary))
    this.setMarkup(this.campOverviewHardship, this.renderCampHardshipOverview(conditionSummary, seasonalRisk, medicineSummary))
    this.setMarkup(this.campOverviewResources, this.renderCampResourceOverview(snapshot, herbInventory, conditionSummary))
    this.setMarkup(this.campOverviewUrgent, this.renderCampUrgentCareOverview(urgentCare))
    this.syncAudioStatus()
  }

  private refreshCameraReadouts(): void {
    this.compassNeedle.style.setProperty('--compass-heading', `${((this.getNorthScreenRotation() * 180) / Math.PI).toFixed(1)}deg`)
    const compassText = `Up: ${this.formatCompassHeadingLabel()}`
    if (this.compassLabel.textContent !== compassText) {
      this.compassLabel.textContent = compassText
    }
    // Shown relative to the widest view this territory allows, so 1.0x always means "whole territory".
    const zoomText = `Zoom ${(this.cameraZoom / Math.max(this.minimumCameraZoom, 0.0001)).toFixed(1)}x`
    if (this.zoomLabel.textContent !== zoomText) {
      this.zoomLabel.textContent = zoomText
    }
    this.fpsRow.hidden = !this.showFpsCounter
    if (this.showFpsCounter) {
      this.fpsLabel.textContent = this.formatFpsLabel()
    }
  }

  private renderCampAuthorityOverview(authoritySummary: ClanAuthoritySummary, medicineSummary: MedicineAuthoritySummary): string {
    const warningChips: OverviewChip[] = []
    if (authoritySummary.pendingLeaderName) {
      warningChips.push({ label: `Leader pending: ${authoritySummary.pendingLeaderName}`, tone: 'warning' })
    }
    if (authoritySummary.pendingDeputyName) {
      warningChips.push({ label: `Deputy pending: ${authoritySummary.pendingDeputyName}`, tone: 'warning' })
    }
    if (authoritySummary.leaderVacant) {
      warningChips.push({ label: 'Leader vacant', tone: 'critical' })
    }
    if (authoritySummary.deputyVacant) {
      warningChips.push({ label: 'Deputy vacant', tone: 'warning' })
    }
    if (authoritySummary.medicineCatVacant) {
      warningChips.push({ label: 'Medicine den unattended', tone: 'critical' })
    }

    return this.renderCampOverviewSection(
      'Authority',
      'Camp command',
      this.content.text.formatCampAuthoritySummary(authoritySummary),
      `<div class="camp-overview-role-grid">
        ${this.renderCampRoleCard(
          'Leader',
          authoritySummary.leaderName ?? 'Vacant',
          authoritySummary.pendingLeaderName ? `Succession pending: ${authoritySummary.pendingLeaderName}` : authoritySummary.leaderVacant ? 'No leader is in place.' : 'Holding camp command.',
          authoritySummary.leaderVacant ? 'critical' : authoritySummary.pendingLeaderName ? 'warning' : 'accent',
        )}
        ${this.renderCampRoleCard(
          'Deputy',
          authoritySummary.deputyName ?? 'Vacant',
          authoritySummary.pendingDeputyName ? `Succession pending: ${authoritySummary.pendingDeputyName}` : authoritySummary.deputyVacant ? 'No deputy is in place.' : 'Managing daily order.',
          authoritySummary.deputyVacant ? 'warning' : authoritySummary.pendingDeputyName ? 'warning' : undefined,
        )}
        ${this.renderCampRoleCard(
          'Medicine',
          authoritySummary.medicineCatNames.length > 0 ? authoritySummary.medicineCatNames.join(', ') : 'Vacant',
          authoritySummary.medicineCatVacant
            ? 'No medicine cat is available.'
            : `Current focus: ${formatTargetKindLabel(medicineSummary.recommendedFocus)}`,
          authoritySummary.medicineCatVacant ? 'critical' : medicineSummary.recommendedFocus === 'recover' ? 'warning' : 'accent',
        )}
      </div>`,
      warningChips,
    )
  }

  private renderCampMedicineOverview(medicineSummary: MedicineAuthoritySummary): string {
    const focusLabel = formatTargetKindLabel(medicineSummary.recommendedFocus)
    const summary =
      medicineSummary.activeCaseCount > 0
        ? `${medicineSummary.activeCaseCount} cats currently need active care. ${focusLabel} is the medicine den's priority.`
        : `${focusLabel} readiness leads the den right now. No active case backlog is building.`
    const chips: OverviewChip[] = [{ label: `Focus: ${focusLabel}`, tone: medicineSummary.recommendedFocus === 'recover' ? 'warning' : 'accent' }]
    if (medicineSummary.supportGatheringActive) {
      chips.push({ label: 'Support gathering active', tone: 'warning' })
    }
    if (medicineSummary.remedyConstrainedCount > 0) {
      chips.push({ label: `${medicineSummary.remedyConstrainedCount} constrained cases`, tone: 'critical' })
    }

    return this.renderCampOverviewSection(
      'Medicine',
      'Den pressure',
      summary,
      this.renderCampOverviewMetricGrid([
        { label: 'Diagnosis backlog', value: `${medicineSummary.diagnosisBacklogCount}`, tone: medicineSummary.diagnosisBacklogCount > 0 ? 'warning' : undefined },
        { label: 'Treatment backlog', value: `${medicineSummary.treatmentBacklogCount}`, tone: medicineSummary.treatmentBacklogCount > 0 ? 'warning' : undefined },
        { label: 'Quarantined', value: `${medicineSummary.quarantineCount}`, tone: medicineSummary.quarantineCount > 0 ? 'warning' : undefined },
        { label: 'Herb coverage', value: medicineSummary.activeCaseCount > 0 ? `${medicineSummary.herbCoverage.toFixed(1)} / case` : `${medicineSummary.herbBundles}` },
      ]),
      chips,
    )
  }

  private renderCampHardshipOverview(
    conditionSummary: ClanConditionSummary,
    seasonalRisk: SeasonalRiskSummary,
    medicineSummary: MedicineAuthoritySummary,
  ): string {
    const hardshipSummary = `${this.content.text.formatCampConditionSummary(conditionSummary)} ${this.content.text.formatCampRiskSummary(seasonalRisk, conditionSummary)}`
    const warningChips: OverviewChip[] = []
    if (conditionSummary.herbLow) {
      warningChips.push({ label: 'Herbs low', tone: 'critical' })
    }
    if (conditionSummary.mossLow) {
      warningChips.push({ label: 'Moss low', tone: 'warning' })
    }
    if (conditionSummary.untreatedCount > 0) {
      warningChips.push({ label: `${conditionSummary.untreatedCount} untreated`, tone: 'warning' })
    }
    if (conditionSummary.quarantinedCount > 0) {
      warningChips.push({ label: `${conditionSummary.quarantinedCount} quarantined`, tone: 'warning' })
    }

    return this.renderCampOverviewSection(
      'Hardship',
      'Health and weather',
      hardshipSummary,
      this.renderCampOverviewMetricGrid([
        { label: 'Sick', value: `${conditionSummary.sickCount}`, tone: conditionSummary.sickCount > 0 ? 'warning' : undefined },
        { label: 'Severely ill', value: `${conditionSummary.severelyIllCount}`, tone: conditionSummary.severelyIllCount > 0 ? 'critical' : undefined },
        { label: 'Untreated', value: `${conditionSummary.untreatedCount}`, tone: conditionSummary.untreatedCount > 0 ? 'warning' : undefined },
        { label: 'Shortage pressure', value: `${Math.round(medicineSummary.shortagePressure)}`, tone: medicineSummary.shortagePressure >= 40 ? 'critical' : medicineSummary.shortagePressure >= 20 ? 'warning' : undefined },
        { label: 'Den prep', value: `${Math.round(medicineSummary.denPreparationPressure)}`, tone: medicineSummary.denPreparationPressure >= 24 ? 'warning' : undefined },
        { label: 'Respiratory risk', value: `x${seasonalRisk.respiratoryRiskMultiplier.toFixed(1)}`, tone: seasonalRisk.respiratoryRiskMultiplier >= 1.5 ? 'warning' : undefined },
      ]),
      warningChips,
    )
  }

  private renderCampResourceOverview(
    snapshot: SimulationSnapshot,
    herbInventory: HerbInventorySummaryEntry[],
    conditionSummary: ClanConditionSummary,
  ): string {
    const flaggedHerbs = herbInventory
      .filter((entry) => entry.low || entry.available === 0)
      .sort((left, right) => left.available - right.available)
      .slice(0, 4)
    const chips: OverviewChip[] =
      flaggedHerbs.length > 0
        ? flaggedHerbs.map<OverviewChip>((entry) => ({
            label: `${entry.label} ${entry.available}/${entry.storageLimit}`,
            tone: entry.available === 0 ? 'critical' : 'warning',
          }))
        : [{ label: 'No herb stores are flagged low', tone: 'accent' }]

    return this.renderCampOverviewSection(
      'Resources',
      'Stores and shortages',
      `${formatCampStores(snapshot.resources)}${conditionSummary.herbLow || conditionSummary.mossLow ? ' Low stores are starting to affect camp readiness.' : ' Stores are steady for now.'}`,
      this.renderCampOverviewMetricGrid([
        { label: 'Fresh-kill', value: `${snapshot.resources.freshKill}`, tone: snapshot.resources.freshKill <= 4 ? 'warning' : undefined },
        { label: 'Moss', value: `${snapshot.resources.moss}`, tone: snapshot.resources.moss <= 3 ? 'warning' : undefined },
        { label: 'Herb bundles', value: `${snapshot.resources.herbs}`, tone: snapshot.resources.herbs <= 4 ? 'warning' : undefined },
        { label: 'Flagged herbs', value: `${flaggedHerbs.length}`, tone: flaggedHerbs.length > 0 ? 'warning' : undefined },
      ]),
      chips,
    )
  }

  private renderCampUrgentCareOverview(urgentCare: CareQueueEntrySummary[]): string {
    const content =
      urgentCare.length === 0
        ? `<p class="muted">${escapeHtml(this.content.text.formatNoUrgentCareMessage())}</p>`
        : `<div class="camp-overview-urgent-list">
            ${urgentCare
              .map(
                (entry) => `
                  <div class="camp-overview-urgent-entry">
                    <div class="camp-overview-urgent-head">
                      <strong>${escapeHtml(entry.catName)}</strong>
                      <span class="camp-overview-chip is-warning">Severity ${Math.round(entry.severity)}</span>
                    </div>
                    <span>${escapeHtml(entry.reason)}</span>
                    ${entry.remedy ? `<div class="camp-overview-chip-row"><span class="camp-overview-chip is-accent">${escapeHtml(formatRemedyLabel(entry.remedy))}</span></div>` : ''}
                  </div>
                `,
              )
              .join('')}
          </div>`

    return this.renderCampOverviewSection(
      'Urgent care',
      'Immediate cases',
      urgentCare.length > 0 ? 'The highest-pressure cases in camp are listed here for quick scanning.' : this.content.text.formatNoUrgentCareMessage(),
      content,
    )
  }

  private renderCampOverviewSection(label: string, title: string, summary: string, bodyMarkup: string, chips: OverviewChip[] = []): string {
    return `
      <div class="camp-overview-section-head">
        <span class="label">${escapeHtml(label)}</span>
        <strong>${escapeHtml(title)}</strong>
      </div>
      <p class="camp-overview-summary">${escapeHtml(summary)}</p>
      ${chips.length > 0 ? this.renderCampOverviewChipRow(chips) : ''}
      ${bodyMarkup}
    `
  }

  private renderCampOverviewMetricGrid(metrics: OverviewMetric[]): string {
    return `
      <div class="camp-overview-metric-grid">
        ${metrics
          .map(
            (metric) => `
              <div class="camp-overview-metric${toneClassSuffix(metric.tone)}">
                <span>${escapeHtml(metric.label)}</span>
                <strong>${escapeHtml(metric.value)}</strong>
              </div>
            `,
          )
          .join('')}
      </div>
    `
  }

  private renderCampOverviewChipRow(chips: OverviewChip[]): string {
    return `
      <div class="camp-overview-chip-row">
        ${chips.map((chip) => `<span class="camp-overview-chip${toneClassSuffix(chip.tone)}">${escapeHtml(chip.label)}</span>`).join('')}
      </div>
    `
  }

  private renderCampRoleCard(role: string, name: string, status: string, tone?: SurfaceTone): string {
    return `
      <div class="camp-overview-role-card${toneClassSuffix(tone)}">
        <span>${escapeHtml(role)}</span>
        <strong>${escapeHtml(name)}</strong>
        <small>${escapeHtml(status)}</small>
      </div>
    `
  }

  private syncAudioControls(): void {
    const settings = this.audio.getSettings()
    this.audioMasterInput.value = `${Math.round(settings.masterVolume * 100)}`
    this.audioAmbientInput.value = `${Math.round(settings.ambientVolume * 100)}`
    this.audioEffectsInput.value = `${Math.round(settings.lifeVolume * 100)}`
    this.audioAlertsInput.value = `${Math.round(settings.alertsVolume * 100)}`
    this.audioMasterValue.textContent = `${Math.round(settings.masterVolume * 100)}%`
    this.audioAmbientValue.textContent = `${Math.round(settings.ambientVolume * 100)}%`
    this.audioEffectsValue.textContent = `${Math.round(settings.lifeVolume * 100)}%`
    this.audioAlertsValue.textContent = `${Math.round(settings.alertsVolume * 100)}%`
    this.audioMuteButton.textContent = settings.muted ? 'Unmute sound' : 'Mute sound'
    this.audioMuteButton.classList.toggle('is-muted', settings.muted)
    this.syncAudioStatus()
  }

  private syncAudioStatus(): void {
    const settings = this.audio.getSettings()
    const stateLabel = this.audio.isActivated()
      ? settings.muted
        ? 'Sound is muted. Levels stay saved in this browser.'
        : 'Sound is live. Levels stay saved in this browser.'
      : 'Sound arms on the first click or key press inside the camp view.'
    this.audioStatus.textContent = stateLabel
  }

  private renderCatStrip(cats: CatState[]): void {
    // Big clans (16-18 cats) do not fit one readable row: shrink a little, then wrap to a second
    // row before the names become unreadable. Scrolling is only the last resort.
    const availableWidth = Math.max(240, this.viewport.clientWidth - 64)
    const slotWidth = 92
    const singleRowZoom = availableWidth / Math.max(1, cats.length * slotWidth)
    const rows = singleRowZoom >= 0.74 ? 1 : 2
    const columns = Math.max(1, Math.ceil(cats.length / rows))
    const portraitZoom = MathUtils.clamp(availableWidth / (columns * slotWidth), 0.5, rows === 1 ? 1 : 0.74)
    this.catStrip.style.setProperty('--portrait-zoom', portraitZoom.toFixed(3))
    this.catStrip.style.setProperty('--portrait-columns', String(columns))
    const markup = sortCatsByRank(cats)
      .map((cat) => {
        const furColor = new Color(cat.appearance.meshColor).getStyle()
        const accentColor = new Color(cat.appearance.accentColor).getStyle()
        const muzzleColor = new Color(cat.appearance.muzzleColor ?? cat.appearance.chestColor ?? cat.appearance.accentColor).getStyle()
        const markingColor = new Color(cat.appearance.patternColor ?? cat.appearance.accentColor).getStyle()
        const eyeColor = new Color(getAppearanceEyeColor(cat.appearance)).getStyle()
        const selectedClass = this.selectedCatId === cat.id ? ' is-selected' : ''
        const unavailableClass = cat.lifeState !== 'living' ? ' is-unavailable' : ''
        const featureClass = getAllDistinctiveFeatures(cat).length > 0 ? ' has-features' : ''
        const patternClass = ` coat-${cat.appearance.patternType}`
        const currentLabel = cat.lifeState !== 'living' ? 'Walks with StarClan' : cat.currentAction?.label ?? 'Autonomous'
        const statusBadges = renderCatStatusBadges(cat)

        return `
          <button
            type="button"
            class="cat-portrait${selectedClass}${unavailableClass}"
            data-select-cat-strip="${cat.id}"
            title="${escapeHtml(`${cat.name}, ${cat.role.replace('-', ' ')}: ${currentLabel}`)}"
            style="--portrait-fur:${furColor}; --portrait-accent:${accentColor}; --portrait-muzzle:${muzzleColor}; --portrait-marking:${markingColor}; --portrait-eye:${eyeColor};"
          >
            <span class="cat-portrait-frame">
              <span class="cat-portrait-face${patternClass}${featureClass}">
                <span class="cat-portrait-ear left"></span>
                <span class="cat-portrait-ear right"></span>
                <span class="cat-portrait-cheek left"></span>
                <span class="cat-portrait-cheek right"></span>
                <span class="cat-portrait-marking"></span>
                <span class="cat-portrait-eyes">
                  <span></span>
                  <span></span>
                </span>
                <span class="cat-portrait-muzzle"></span>
                <span class="cat-portrait-nose"></span>
              </span>
              ${statusBadges}
            </span>
            <span class="cat-portrait-name">${escapeHtml(cat.name)}</span>
          </button>
        `
      })
      .join('')
    this.setMarkup(this.catStrip, markup)
  }

  private refreshUi(): void {
    const snapshot = this.simulation.getSnapshot()
    const inspectedTarget = this.resolveInspectionTarget(this.inspectedTarget, snapshot)
    const inspectedCat = inspectedTarget?.type === 'cat' ? inspectedTarget.cat : null
    const showingHistory = this.activeTab === 'history'
    const showingCatPanels = !showingHistory && Boolean(inspectedCat)

    this.renderCatStrip(snapshot.cats)
    this.refreshTestModePanel(snapshot)

    for (const [tab, button] of this.tabButtons) {
      button.classList.toggle('active', tab === this.activeTab)
    }

    this.queueSection.classList.toggle('hidden', !showingCatPanels)
    this.selfActionsSection.classList.toggle('hidden', !showingCatPanels)

    if (showingHistory) {
      const filteredHistory = this.getFilteredNotificationHistory(snapshot.notificationHistory)
      this.panelMode.textContent = 'Clan archive'
      this.panelTitle.textContent = 'Notification history'
      this.panelSummary.textContent =
        snapshot.notificationHistory.length > 0
          ? filteredHistory.length === snapshot.notificationHistory.length
            ? `Browse ${snapshot.notificationHistory.length} saved ${this.content.clanName} alerts. History persists across reloads until cleared.`
            : `Showing ${filteredHistory.length} of ${snapshot.notificationHistory.length} saved ${this.content.clanName} alerts. History persists across reloads until cleared.`
          : `Major ${this.content.clanName} alerts are saved on this browser until you clear them.`
      this.setMarkup(this.panelBody, this.renderNotificationHistory(snapshot, filteredHistory))
      return
    }

    if (!inspectedTarget) {
      this.panelMode.textContent = 'The Clan at a glance'
      this.panelTitle.textContent = 'Select a cat'
      this.panelSummary.textContent = 'Left-click cats and camp targets to select them. Select a cat when you want to direct actions with right-click.'
      this.setMarkup(this.panelBody, `
        <div class="overview-grid">
          ${sortCatsByRank(snapshot.cats)
            .map(
              (cat) => `
                <button type="button" class="roster-card" data-select-cat="${cat.id}">
                  <strong>${cat.name}</strong>
                  <span>${cat.role.replace('-', ' ')}</span>
                  <span>${cat.lifeState !== 'living' ? 'Walks with StarClan' : cat.currentAction?.label ?? 'Choosing own action'}</span>
                </button>
              `,
            )
            .join('')}
        </div>
      `)
      this.setMarkup(this.queueBlock, '<p class="muted">Select a cat to inspect or direct them.</p>')
      this.setMarkup(this.selfActionsBlock, '<p class="muted">Self-actions appear here when a cat is selected.</p>')
      this.queueCount.textContent = '0 / 3 queued'
      this.clearQueueButton.disabled = true
      return
    }

    if (inspectedTarget.type !== 'cat') {
      this.panelMode.textContent = `${inspectedTarget.kindLabel} details`
      this.panelTitle.textContent = inspectedTarget.label
      this.panelSummary.textContent = inspectedTarget.description
      this.setMarkup(this.panelBody, this.renderInspectionTargetDetails(inspectedTarget, snapshot))
      this.setMarkup(this.queueBlock, '<p class="muted">Select a cat to direct actions toward the inspected target.</p>')
      this.setMarkup(this.selfActionsBlock, '<p class="muted">Quick self actions appear when a cat is being inspected.</p>')
      this.queueCount.textContent = '0 / 3 queued'
      this.clearQueueButton.disabled = true
      return
    }

    const displayCat = inspectedTarget.cat
    this.panelMode.textContent = displayCat.lifeState !== 'living' ? 'Walks with StarClan' : displayCat.autonomyMode === 'guided' ? 'Player-guided' : 'Autonomous'
    this.panelTitle.textContent = displayCat.name
    this.panelSummary.textContent = `${displayCat.role.replace('-', ' ')} · ${deriveMood(displayCat)} · ${displayCat.recentThought}`
    this.clearQueueButton.disabled = displayCat.queue.length === 0
    this.queueCount.textContent = `${displayCat.queue.length} / 3 queued`
    this.setMarkup(this.queueBlock, this.renderQueue(displayCat, snapshot))
    this.setMarkup(this.selfActionsBlock, this.renderSelfActions(displayCat.id))
    this.setMarkup(this.panelBody, this.renderTab(displayCat, snapshot.cats))
  }

  private renderInspectionTargetDetails(target: ResolvedInspectionTarget, snapshot: SimulationSnapshot): string {
    const overviewMarkup = this.renderInspectionTargetOverview(target, snapshot)
    const predatorControlsMarkup = target.type === 'predator' ? this.renderPredatorInspectionControls(target) : ''
    const predatorDefendersMarkup = target.type === 'predator' ? this.renderPredatorInspectionDefenders(target, snapshot) : ''
    const interactionsMarkup = this.renderInspectionTargetInteractions(target, snapshot)
    const attributesMarkup = this.renderInspectionTargetAttributes(target, snapshot)

    return `
      ${overviewMarkup}
      ${predatorControlsMarkup}
      ${predatorDefendersMarkup}
      ${interactionsMarkup}
      ${attributesMarkup}
    `
  }

  private renderInspectionTargetOverview(target: ResolvedInspectionTarget, snapshot: SimulationSnapshot): string {
    const highlights = this.getInspectionTargetHighlights(target, snapshot)

    return `
      <div class="wide-card prose-card inspection-overview-card">
        <div class="inspection-section-head">
          <span class="label">Overview</span>
          <strong>${escapeHtml(target.kindLabel)}</strong>
        </div>
        <p>${escapeHtml(target.description)}</p>
        ${
          highlights.length > 0
            ? `<div class="inspection-highlight-list">
                ${highlights
                  .map(
                    (highlight) => `
                      <div class="inspection-highlight${toneClassSuffix(highlight.tone)}">
                        <span>${escapeHtml(highlight.label)}</span>
                        <strong>${escapeHtml(highlight.value)}</strong>
                      </div>
                    `,
                  )
                  .join('')}
              </div>`
            : ''
        }
      </div>
    `
  }

  private renderInspectionTargetInteractions(target: ResolvedInspectionTarget, snapshot: SimulationSnapshot): string {
    let interactions: TargetInteractionSummary[] = []

    switch (target.type) {
      case 'object':
        interactions = listTargetInteractionSummaries({ type: 'object', id: target.object.id }, snapshot)
        break
      case 'prey':
        interactions = listTargetInteractionSummaries({ type: 'prey', id: target.prey.id }, snapshot)
        break
      case 'marker':
        interactions = listTargetInteractionSummaries({ type: 'marker', id: target.marker.id }, snapshot)
        break
      case 'predator':
        interactions = [
          {
            actionId: 'defend-camp',
            label: 'Defend Camp',
            summary: `Living ${this.content.clanName} cats automatically rally to drive the predator out while the raid is active.`,
          },
        ]
        break
      case 'cat':
        break
    }

    return `
      <div class="wide-card prose-card">
        <div class="inspection-section-head">
          <span class="label">Interactions</span>
          <strong>How cats engage this target</strong>
        </div>
        ${
          interactions.length > 0
            ? `<div class="inspection-action-list">
                ${interactions
                  .map(
                    (interaction) => `
                      <div class="inspection-action-entry">
                        <strong>${escapeHtml(interaction.label)}</strong>
                        <span>${escapeHtml(interaction.summary)}</span>
                      </div>
                    `,
                  )
                  .join('')}
              </div>`
            : '<p class="muted">No directed interactions are currently tracked for this target.</p>'
        }
      </div>
    `
  }

  private renderInspectionTargetAttributes(target: ResolvedInspectionTarget, snapshot: SimulationSnapshot): string {
    const groups = this.getInspectionTargetAttributeGroups(target, snapshot)
    if (groups.length === 0) {
      return ''
    }

    return `
      <div class="inspection-detail-grid">
        ${groups
          .map(
            (group) => `
              <div class="wide-card prose-card inspection-detail-group${toneClassSuffix(group.tone)}">
                <div class="inspection-section-head">
                  <span class="label">Details</span>
                  <strong>${escapeHtml(group.title)}</strong>
                </div>
                <div class="inspection-attribute-list">
                  ${group.rows
                    .map(
                      ([label, value]) => `
                        <div class="inspection-attribute-row">
                          <span>${escapeHtml(label)}</span>
                          <strong>${escapeHtml(value)}</strong>
                        </div>
                      `,
                    )
                    .join('')}
                </div>
                ${group.note ? `<p class="inspection-detail-note">${escapeHtml(group.note)}</p>` : ''}
              </div>
            `,
          )
          .join('')}
      </div>
    `
  }

  private renderPredatorInspectionControls(target: Extract<ResolvedInspectionTarget, { type: 'predator' }>): string {
    const predatorRaid = target.event.predatorRaid
    if (!predatorRaid) {
      return ''
    }

    const orderedFormation = predatorRaid.formationOverride
    const appliedFormation = predatorRaid.chosenFormation
    const buttons = [
      this.renderPredatorFormationButton(target.event.id, 'auto', 'Auto', 'Simulation picks the safest line for the current raid phase.', orderedFormation === null, false),
      this.renderPredatorFormationButton(target.event.id, 'screen', 'Screen', 'Hold an arc between camp and predator to shield the line.', orderedFormation === 'screen', appliedFormation === 'screen'),
      this.renderPredatorFormationButton(target.event.id, 'surround', 'Surround', 'Spread around the predator to pressure it from all sides.', orderedFormation === 'surround', appliedFormation === 'surround'),
      this.renderPredatorFormationButton(target.event.id, 'collapse', 'Collapse', 'Tighten the ring and drive the predator inward when numbers allow.', orderedFormation === 'collapse', appliedFormation === 'collapse'),
    ].join('')

    return `
      <div class="wide-card prose-card predator-tactics-card">
        <div class="inspection-section-head">
          <span class="label">Tactics</span>
          <strong>Raid formation control</strong>
        </div>
        <div class="inspection-highlight-list predator-tactics-chips">
          <div class="inspection-highlight${toneClassSuffix(orderedFormation && orderedFormation !== appliedFormation ? 'warning' : 'accent')}">
            <span>Applied</span>
            <strong>${escapeHtml(formatTargetKindLabel(appliedFormation))}</strong>
          </div>
          <div class="inspection-highlight${toneClassSuffix(orderedFormation ? 'accent' : undefined)}">
            <span>Orders</span>
            <strong>${escapeHtml(this.getPredatorRaidOrderLabel(predatorRaid))}</strong>
          </div>
          <div class="inspection-highlight${toneClassSuffix(predatorRaid.predatorTargetCaught ? 'critical' : 'warning')}">
            <span>Pressure</span>
            <strong>${escapeHtml(predatorRaid.predatorTargetCaught ? 'Caught defender' : 'Line engaged')}</strong>
          </div>
        </div>
        <p class="inspection-detail-note">${escapeHtml(this.getPredatorRaidTacticalStatusCopy(predatorRaid))}</p>
        <div class="predator-tactics-actions">${buttons}</div>
      </div>
    `
  }

  private renderPredatorFormationButton(
    eventId: string,
    formation: PredatorRaidFormation | 'auto',
    label: string,
    detail: string,
    selected: boolean,
    applied: boolean,
  ): string {
    const classes = ['menu-action', 'predator-formation-action']
    if (selected) {
      classes.push('is-selected')
    }
    if (applied) {
      classes.push('is-applied')
    }

    return `
      <button type="button" class="${classes.join(' ')}" data-predator-formation-order="${formation}" data-event-id="${eventId}" aria-pressed="${selected ? 'true' : 'false'}">
        <strong>${escapeHtml(label)}</strong>
        <span>${escapeHtml(detail)}</span>
      </button>
    `
  }

  private renderPredatorInspectionDefenders(target: Extract<ResolvedInspectionTarget, { type: 'predator' }>, snapshot: SimulationSnapshot): string {
    const predatorRaid = target.event.predatorRaid
    if (!predatorRaid) {
      return ''
    }

    const defenderMarkup = predatorRaid.participantStates
      .slice()
      .sort((left, right) => left.slotIndex - right.slotIndex)
      .map((participant) => {
        const cat = snapshot.cats.find((candidate) => candidate.id === participant.catId)
        if (!cat) {
          return ''
        }

        const targeted = predatorRaid.predatorTargetCatId === cat.id
        const caught = targeted && predatorRaid.predatorTargetCaught
        const tone: SurfaceTone | undefined = caught ? 'critical' : targeted ? 'warning' : participant.phase === 'pouncing' ? 'accent' : undefined
        const flags = [
          `<span class="predator-defender-flag">${escapeHtml(formatTargetKindLabel(participant.phase))}</span>`,
          ...(targeted ? ['<span class="predator-defender-flag is-warning">Targeted</span>'] : []),
          ...(caught ? ['<span class="predator-defender-flag is-critical">Caught</span>'] : []),
          ...(predatorRaid.pouncingCatIds.includes(cat.id) ? ['<span class="predator-defender-flag is-accent">Pouncing</span>'] : []),
        ].join('')
        const defenderCopy = caught
          ? 'Dragged into the predator attack.'
          : targeted
            ? 'Marked by the predator right now.'
            : `Holding the line with the rest of ${this.content.clanName}.`

        return `
          <button type="button" class="roster-card predator-defender-card${toneClassSuffix(tone)}" data-select-cat="${cat.id}">
            <span class="label">Defender</span>
            <strong>${escapeHtml(cat.name)}</strong>
            <span class="predator-defender-copy">${escapeHtml(defenderCopy)}</span>
            <div class="predator-defender-flags">${flags}</div>
          </button>
        `
      })
      .join('')

    return `
      <div class="wide-card prose-card predator-defender-panel">
        <div class="inspection-section-head">
          <span class="label">Defenders</span>
          <strong>Live line status</strong>
        </div>
        <p class="inspection-detail-note">Click a defender to jump into that cat's normal inspection while the raid stays active.</p>
        ${defenderMarkup.length > 0 ? `<div class="predator-defender-grid">${defenderMarkup}</div>` : '<p class="muted">No defenders are currently holding this raid line.</p>'}
      </div>
    `
  }

  private getPredatorRaidOrderLabel(predatorRaid: NonNullable<ActiveWorldEvent['predatorRaid']>): string {
    return predatorRaid.formationOverride ? formatTargetKindLabel(predatorRaid.formationOverride) : 'Auto'
  }

  private getPredatorRaidTacticalStatusCopy(predatorRaid: NonNullable<ActiveWorldEvent['predatorRaid']>): string {
    if (!predatorRaid.formationOverride) {
      return `${formatTargetKindLabel(predatorRaid.chosenFormation)} is being chosen automatically from the raid phase and current danger.`
    }

    if (predatorRaid.formationOverride === predatorRaid.chosenFormation) {
      return `${formatTargetKindLabel(predatorRaid.chosenFormation)} is currently holding the line.`
    }

    return `${formatTargetKindLabel(predatorRaid.formationOverride)} is ordered, but ${formatTargetKindLabel(predatorRaid.chosenFormation)} is holding while the danger stays high.`
  }

  private getInspectionTargetHighlights(target: ResolvedInspectionTarget, snapshot: SimulationSnapshot): InspectionHighlight[] {
    switch (target.type) {
      case 'object': {
        switch (target.object.kind) {
          case 'nest': {
            const wear = getNestDegradation(target.object)
            const comfort = getNestEffectiveness(target.object)
            return [
              { label: 'State', value: wear >= 0.68 ? 'Worn' : wear >= 0.34 ? 'Used' : 'Fresh', tone: wear >= 0.68 ? 'warning' : undefined },
              { label: 'Comfort', value: `${Math.round(comfort * 100)}%`, tone: comfort < 0.68 ? 'warning' : 'accent' },
            ]
          }
          case 'medicine-den': {
            const medicineSummary = this.simulation.getMedicineAuthoritySummary()
            return [
              { label: 'Focus', value: formatTargetKindLabel(medicineSummary.recommendedFocus), tone: medicineSummary.recommendedFocus === 'recover' ? 'warning' : 'accent' },
              { label: 'Active cases', value: `${medicineSummary.activeCaseCount}`, tone: medicineSummary.activeCaseCount > 0 ? 'warning' : undefined },
            ]
          }
          case 'herb-cache': {
            const flaggedHerbs = this.simulation.getHerbInventorySummary().filter((entry) => entry.low || entry.available === 0)
            return [
              { label: 'Herb bundles', value: `${snapshot.resources.herbs}`, tone: snapshot.resources.herbs <= 4 ? 'warning' : undefined },
              { label: 'Flagged herbs', value: `${flaggedHerbs.length}`, tone: flaggedHerbs.length > 0 ? 'warning' : 'accent' },
            ]
          }
          case 'herb-patch': {
            if (!target.object.herbType) {
              return []
            }

            const growth = Math.round(getHerbPatchGrowthProgress(target.object) * 100)
            return [
              { label: 'Herb', value: HERB_METADATA[target.object.herbType].label, tone: 'accent' },
              { label: 'Growth', value: `${growth}%`, tone: growth < 100 ? 'warning' : 'accent' },
            ]
          }
          case 'water': {
            const nearbyFish = snapshot.prey.filter(
              (prey) =>
                prey.kind === 'fish' &&
                prey.available &&
                Math.hypot(prey.position.x - target.object.position.x, prey.position.z - target.object.position.z) <= Math.max(6, target.object.radius + 2.4),
            ).length
            return [
              { label: 'Nearby fish', value: `${nearbyFish}`, tone: nearbyFish > 0 ? 'accent' : undefined },
              { label: 'Water state', value: nearbyFish > 0 ? 'Productive' : 'Quiet' },
            ]
          }
          case 'fresh-kill-pile': {
            return [{ label: 'Stored prey', value: `${snapshot.resources.freshKill}`, tone: snapshot.resources.freshKill <= 4 ? 'warning' : 'accent' }]
          }
          case 'moss-pile': {
            return [{ label: 'Moss bundles', value: `${snapshot.resources.moss}`, tone: snapshot.resources.moss <= 3 ? 'warning' : 'accent' }]
          }
          case 'tree': {
            return target.object.treeVariant && target.object.treeVariant !== 'default'
              ? [{ label: 'Tree type', value: formatTargetKindLabel(target.object.treeVariant), tone: 'accent' }]
              : []
          }
          default: {
            return []
          }
        }
      }
      case 'prey': {
        return [
          { label: 'Availability', value: target.prey.available ? 'Available' : 'Escaped', tone: target.prey.available ? 'accent' : 'warning' },
          { label: 'Reaction', value: formatTargetKindLabel(target.prey.reaction.state) },
        ]
      }
      case 'marker': {
        return [{ label: 'Memorial', value: target.marker.catName, tone: 'accent' }]
      }
      case 'predator': {
        const predatorRaid = target.event.predatorRaid
        return [
          { label: 'Severity', value: formatTargetKindLabel(target.event.severity), tone: target.event.severity === 'severe' ? 'critical' : 'warning' },
          { label: 'Phase', value: predatorRaid ? formatTargetKindLabel(predatorRaid.phase) : 'Active', tone: 'warning' },
          {
            label: 'Formation',
            value: predatorRaid ? formatTargetKindLabel(predatorRaid.chosenFormation) : 'Unknown',
            tone: predatorRaid?.formationOverride && predatorRaid.formationOverride !== predatorRaid.chosenFormation ? 'warning' : 'accent',
          },
          { label: 'Orders', value: predatorRaid ? this.getPredatorRaidOrderLabel(predatorRaid) : 'Auto', tone: predatorRaid?.formationOverride ? 'accent' : undefined },
        ]
      }
      case 'cat': {
        return []
      }
    }
  }

  private getInspectionTargetAttributeGroups(target: ResolvedInspectionTarget, snapshot: SimulationSnapshot): InspectionDetailGroup[] {
    switch (target.type) {
      case 'object': {
        const object = target.object

        switch (object.kind) {
          case 'tree': {
            return object.treeVariant && object.treeVariant !== 'default'
              ? [{ title: 'Tree detail', rows: [['Tree type', formatTargetKindLabel(object.treeVariant)]], note: 'Large landmarks help anchor patrol routes and camp memory.' }]
              : []
          }
          case 'nest': {
            const wear = getNestDegradation(object)
            const comfort = getNestEffectiveness(object)
            return [
              {
                title: 'Condition and rest quality',
                rows: [
                  ['Nest state', wear >= 0.68 ? 'Worn' : wear >= 0.34 ? 'Used' : 'Fresh'],
                  ['Nest wear', `${Math.round(wear * 100)}%`],
                  ['Comfort', `${Math.round(comfort * 100)}%`],
                ],
                note:
                  wear >= 0.68
                    ? 'This nest is worn enough that tidy-nest work or fresh moss would noticeably improve rest.'
                    : comfort < 0.74
                      ? 'This nest can still be used, but upkeep would improve recovery.'
                      : 'This nest is ready for comfortable rest.',
                tone: wear >= 0.68 ? 'warning' : comfort >= 0.74 ? 'accent' : undefined,
              },
            ]
          }
          case 'water': {
            const nearbyFish = snapshot.prey.filter(
              (prey) =>
                prey.kind === 'fish' &&
                prey.available &&
                Math.hypot(prey.position.x - object.position.x, prey.position.z - object.position.z) <= Math.max(6, object.radius + 2.4),
            ).length
            // Only RiverClan-style waters hold fish; elsewhere water is for drinking, not fishing.
            if (!snapshot.prey.some((prey) => prey.kind === 'fish')) {
              return [
                {
                  title: 'Drinking water',
                  rows: [['Use', 'Drinking and cooling off']],
                  note: `No fish live in ${this.content.clanName}'s waters; cats come here to drink.`,
                },
              ]
            }

            return [
              {
                title: 'Fishing context',
                rows: [
                  ['Nearby fish', `${nearbyFish}`],
                  ['Bank state', nearbyFish > 0 ? 'Productive' : 'Quiet'],
                ],
                note: nearbyFish > 0 ? 'Fish are currently schooling close enough to make this waterline useful.' : 'No fish are schooling near this point right now.',
                tone: nearbyFish > 0 ? 'accent' : undefined,
              },
            ]
          }
          case 'fresh-kill-pile': {
            return [
              {
                title: 'Food stores',
                rows: [
                  ['Stored prey', `${snapshot.resources.freshKill}`],
                  ['Camp appetite', snapshot.resources.freshKill <= 4 ? 'Tight' : snapshot.resources.freshKill <= 8 ? 'Manageable' : 'Steady'],
                ],
                note: snapshot.resources.freshKill <= 4 ? 'Fresh-kill is running low enough that hunting pressure will climb.' : 'The pile can still absorb normal camp hunger for now.',
                tone: snapshot.resources.freshKill <= 4 ? 'warning' : 'accent',
              },
            ]
          }
          case 'medicine-den': {
            const medicineSummary = this.simulation.getMedicineAuthoritySummary()
            const conditionSummary = this.simulation.getConditionSummary()
            const flaggedHerbs = this.simulation
              .getHerbInventorySummary()
              .filter((entry) => entry.low || entry.available === 0)
              .sort((left, right) => left.available - right.available)
              .slice(0, 4)
            return [
              {
                title: 'Care load',
                rows: [
                  ['Active cases', `${medicineSummary.activeCaseCount}`],
                  ['Diagnosis backlog', `${medicineSummary.diagnosisBacklogCount}`],
                  ['Treatment backlog', `${medicineSummary.treatmentBacklogCount}`],
                  ['Quarantined cats', `${medicineSummary.quarantineCount}`],
                ],
                note: `Current focus: ${formatTargetKindLabel(medicineSummary.recommendedFocus)}. ${conditionSummary.untreatedCount > 0 ? `${conditionSummary.untreatedCount} cats are still untreated.` : 'No untreated cases are piling up.'}`,
                tone: medicineSummary.activeCaseCount > 0 ? 'warning' : 'accent',
              },
              {
                title: 'Supply pressure',
                rows: [
                  ['Herb bundles', `${snapshot.resources.herbs}`],
                  ['Herb coverage', medicineSummary.activeCaseCount > 0 ? `${medicineSummary.herbCoverage.toFixed(1)} / case` : `${medicineSummary.herbBundles}`],
                  ['Remedy constrained', `${medicineSummary.remedyConstrainedCount}`],
                  ['Shortage pressure', `${Math.round(medicineSummary.shortagePressure)}`],
                ],
                note:
                  flaggedHerbs.length > 0
                    ? `Flagged herbs: ${flaggedHerbs.map((entry) => `${entry.label} ${entry.available}/${entry.storageLimit}`).join(', ')}.`
                    : 'No herb stores are currently flagged low.',
                tone: medicineSummary.shortagePressure >= 40 ? 'critical' : flaggedHerbs.length > 0 ? 'warning' : undefined,
              },
            ]
          }
          case 'moss-pile': {
            return [
              {
                title: 'Bedding stores',
                rows: [
                  ['Moss bundles', `${snapshot.resources.moss}`],
                  ['Supply state', snapshot.resources.moss <= 3 ? 'Low' : snapshot.resources.moss <= 7 ? 'Watch closely' : 'Steady'],
                ],
                note: snapshot.resources.moss <= 3 ? 'Low moss will start to drag on nest upkeep and recovery comfort.' : 'The camp still has usable bedding on hand.',
                tone: snapshot.resources.moss <= 3 ? 'warning' : 'accent',
              },
            ]
          }
          case 'herb-cache': {
            const flaggedHerbs = this.simulation
              .getHerbInventorySummary()
              .filter((entry) => entry.low || entry.available === 0)
              .sort((left, right) => left.available - right.available)
            const emptyHerbCount = flaggedHerbs.filter((entry) => entry.available === 0).length
            return [
              {
                title: 'Stores',
                rows: [
                  ['Herb bundles', `${snapshot.resources.herbs}`],
                  ['Low herbs', `${flaggedHerbs.length}`],
                  ['Empty herbs', `${emptyHerbCount}`],
                ],
                note:
                  flaggedHerbs.length > 0
                    ? `Most strained herbs: ${flaggedHerbs.slice(0, 4).map((entry) => `${entry.label} ${entry.available}/${entry.storageLimit}`).join(', ')}.`
                    : 'No herbs are currently flagged low in the cache.',
                tone: emptyHerbCount > 0 ? 'critical' : flaggedHerbs.length > 0 ? 'warning' : 'accent',
              },
            ]
          }
          case 'herb-patch': {
            if (!object.herbType) {
              return []
            }

            const regrowthMs = Math.max(0, object.herbRegrowthMs ?? 0)
            const herbStatus = this.simulation.getHerbInventorySummary().find((entry) => entry.herb === object.herbType)
            return [
              {
                title: 'Growth and readiness',
                rows: [
                  ['Herb', HERB_METADATA[object.herbType].label],
                  ['Growth', `${Math.round(getHerbPatchGrowthProgress(object) * 100)}%`],
                  ['Ready to gather', regrowthMs <= 0 ? 'Yes' : 'No'],
                  ['Regrowth', regrowthMs <= 0 ? 'Available now' : this.formatDurationLabel(regrowthMs)],
                ],
                note:
                  herbStatus && (herbStatus.low || herbStatus.available === 0)
                    ? `${herbStatus.label} is currently flagged low in camp stores, so this patch matters more than usual.`
                    : 'This patch can be watched for the next gather window without urgent strain.',
                tone: herbStatus?.available === 0 ? 'critical' : herbStatus?.low ? 'warning' : regrowthMs <= 0 ? 'accent' : undefined,
              },
            ]
          }
          default: {
            return []
          }
        }
      }
      case 'prey': {
        const prey = target.prey
        const sourceCat = prey.reaction.sourceCatId ? snapshot.cats.find((cat) => cat.id === prey.reaction.sourceCatId) : undefined
        return [
          {
            title: 'Availability and reaction',
            rows: [
              ['Availability', prey.available ? 'Available' : 'Escaped'],
              ['Reaction', formatTargetKindLabel(prey.reaction.state)],
              ...(prey.available || prey.respawnMs <= 0 ? [] : [['Respawn', this.formatDurationLabel(prey.respawnMs)] as [string, string]]),
              ...(sourceCat ? [['Alerted by', sourceCat.name] as [string, string]] : []),
            ],
            note:
              prey.available
                ? prey.reaction.state === 'calm'
                  ? 'This prey is still moving normally through its home range.'
                  : 'This prey has already been pressured and may be harder to approach cleanly.'
                : 'This prey is out of play until the respawn timer completes.',
            tone: prey.available ? (prey.reaction.state === 'calm' ? 'accent' : 'warning') : undefined,
          },
        ]
      }
      case 'marker': {
        return [
          {
            title: 'Memorial',
            rows: [
              ['Remembered cat', target.marker.catName],
              ['Cause of death', formatTargetKindLabel(target.marker.cause)],
            ],
            note: 'The clan keeps this memory anchored in camp so fallen cats stay present in daily life.',
            tone: 'accent',
          },
        ]
      }
      case 'predator': {
        const event = target.event
        const predatorRaid = event.predatorRaid
        const remainingMs = Math.max(0, event.durationMs - event.elapsedMs)
        const defenderNames = predatorRaid
          ? predatorRaid.participantStates
              .map((participant) => snapshot.cats.find((cat) => cat.id === participant.catId)?.name)
              .filter((name): name is string => Boolean(name))
          : []
        const targetedCat = predatorRaid?.predatorTargetCatId ? snapshot.cats.find((cat) => cat.id === predatorRaid.predatorTargetCatId) : undefined

        return [
          {
            title: 'Raid state',
            rows: [
              ['Raid severity', formatTargetKindLabel(event.severity)],
              ['Time remaining', this.formatDurationLabel(remainingMs)],
              ...(predatorRaid
                ? [
                    ['Raid phase', formatTargetKindLabel(predatorRaid.phase)] as [string, string],
                    ['Attack phase', formatTargetKindLabel(predatorRaid.predatorAttackPhase)] as [string, string],
                    ['Applied formation', formatTargetKindLabel(predatorRaid.chosenFormation)] as [string, string],
                    ['Ordered formation', this.getPredatorRaidOrderLabel(predatorRaid)] as [string, string],
                  ]
                : []),
            ],
            note: predatorRaid ? this.getPredatorRaidTacticalStatusCopy(predatorRaid) : 'Predator raids remain simulation-owned; cats will keep rallying until the event resolves or the predator leaves.',
            tone: event.severity === 'severe' ? 'critical' : 'warning',
          },
          {
            title: 'Defense pressure',
            rows: [
              ['Defenders', predatorRaid ? `${predatorRaid.participantStates.length}` : '0'],
              ['Targeted cat', targetedCat?.name ?? 'None'],
              ['Target caught', predatorRaid?.predatorTargetCaught ? 'Yes' : 'No'],
            ],
            note: defenderNames.length > 0 ? `Defenders in the line: ${defenderNames.join(', ')}.` : 'No defenders are currently registered against this raid.',
            tone: predatorRaid?.predatorTargetCaught ? 'critical' : targetedCat ? 'warning' : 'accent',
          },
        ]
      }
      case 'cat': {
        return []
      }
    }
  }

  private resolveInspectionTarget(target: InspectableTargetRef | null, snapshot: SimulationSnapshot): ResolvedInspectionTarget | null {
    if (!target) {
      return null
    }

    switch (target.type) {
      case 'cat': {
        const cat = snapshot.cats.find((candidate) => candidate.id === target.id)
        if (!cat) {
          return null
        }
        return {
          type: 'cat',
          target,
          label: cat.name,
          description: cat.story,
          kindLabel: 'Cat',
          cat,
        }
      }
      case 'object': {
        const object = snapshot.objects.find((candidate) => candidate.id === target.id)
        if (!object) {
          return null
        }
        return {
          type: 'object',
          target,
          label: object.label,
          description: object.description,
          kindLabel: formatObjectKindLabel(object, this.clanId),
          object,
        }
      }
      case 'prey': {
        const prey = snapshot.prey.find((candidate) => candidate.id === target.id)
        if (!prey) {
          return null
        }
        return {
          type: 'prey',
          target,
          label: prey.label,
          description: describePrey(prey, this.content),
          kindLabel: formatTargetKindLabel(prey.kind),
          prey,
        }
      }
      case 'marker': {
        const marker = snapshot.fallenMarkers.find((candidate) => candidate.id === target.id)
        if (!marker) {
          return null
        }
        return {
          type: 'marker',
          target,
          label: `${marker.catName}'s Memorial`,
          description: this.content.text.describeFallenMarker(marker),
          kindLabel: 'Memorial',
          marker,
        }
      }
      case 'predator': {
        const event = snapshot.activeWorldEvents.find((candidate) => candidate.id === target.id && isPredatorRaidKind(candidate.kind) && candidate.predatorRaid)
        if (!event) {
          return null
        }
        return {
          type: 'predator',
          target,
          label: event.label,
          description: this.content.text.describePredatorRaid(event),
          kindLabel: event.kind === 'rat-attack' ? 'Rat Pack' : formatTargetKindLabel(event.kind.replace('-raid', '')),
          event,
        }
      }
    }
  }

  private formatDurationLabel(durationMs: number): string {
    const totalSeconds = Math.max(0, Math.ceil(durationMs / 1000))
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60

    if (minutes === 0) {
      return `${seconds}s`
    }

    return seconds === 0 ? `${minutes}m` : `${minutes}m ${seconds}s`
  }

  private formatSelectedCatDecisionLog(): string {
    if (!this.selectedCatId) {
      return 'Select a cat to review its recent decision trace.'
    }

    const cat = this.simulation.getCat(this.selectedCatId)
    if (!cat) {
      return 'The selected cat is no longer available.'
    }

    const entries = this.simulation.getCatDecisionDebugLog(cat.id, 12)
    if (entries.length === 0) {
      return `${cat.name} has no recorded decision events yet.`
    }

    return entries
      .map((entry) => {
        const phase = entry.phase ? `/${entry.phase}` : ''
        const action = entry.actionId ? ` ${entry.actionId}${phase}` : ''
        const distance = entry.distanceToDestination !== undefined ? ` | remaining ${entry.distanceToDestination.toFixed(2)}` : ''
        return `#${entry.sequence} [${entry.event}]${action} @ ${entry.timeOfDay.toFixed(2)}\n${entry.note}${distance}`
      })
      .join('\n\n')
  }

  private async copySelectedCatDecisionLog(): Promise<void> {
    if (!this.selectedCatId) {
      this.showToast('Select a cat before copying a decision log.')
      return
    }

    const cat = this.simulation.getCat(this.selectedCatId)
    if (!cat) {
      this.showToast('That cat is no longer available.')
      return
    }

    if (!navigator.clipboard?.writeText) {
      this.showToast('Clipboard export is unavailable in this browser.')
      return
    }

    try {
      await navigator.clipboard.writeText(this.formatSelectedCatDecisionLog())
      this.showToast(`${cat.name}'s decision log was copied.`)
    } catch {
      this.showToast('Clipboard export failed in this browser.')
    }
  }

  private clearSelectedCatDecisionLog(): void {
    if (!this.selectedCatId) {
      this.showToast('Select a cat before clearing a decision log.')
      return
    }

    const cat = this.simulation.getCat(this.selectedCatId)
    if (!cat) {
      this.showToast('That cat is no longer available.')
      return
    }

    this.simulation.clearCatDecisionDebugLog(cat.id)
    this.refreshTestModePanel(this.simulation.getSnapshot())
    this.showToast(`${cat.name}'s decision log was cleared.`)
  }

  private refreshTestModePanel(snapshot: SimulationSnapshot): void {
    if (!this.testModeStatus) {
      return
    }

    const activeEvent = snapshot.activeWorldEvents[0]
    this.testModeStatus.textContent = activeEvent
      ? `${activeEvent.label} is active. Event triggers stay paused until it resolves.`
      : 'Manual world-event, prey, and lifecycle triggers for development only.'

    if (this.testModeDecisionLog) {
      this.testModeDecisionLog.textContent = this.formatSelectedCatDecisionLog()
    }

    for (const button of this.testModeButtons) {
      button.disabled = Boolean(button.dataset.testEvent) && Boolean(activeEvent)
    }

    if (this.testModeFpsToggleButton) {
      const title = this.testModeFpsToggleButton.querySelector('strong')
      const description = this.testModeFpsToggleButton.querySelector('span')
      if (title) {
        title.textContent = this.showFpsCounter ? 'Hide FPS Counter' : 'Show FPS Counter'
      }
      if (description) {
        description.textContent = this.showFpsCounter
          ? 'Remove the live frame rate row from the top status card.'
          : 'Display live frame rate in the top status card.'
      }
      this.testModeFpsToggleButton.setAttribute('aria-pressed', this.showFpsCounter ? 'true' : 'false')
    }

    if (this.testModeDecisionLogCopyButton) {
      this.testModeDecisionLogCopyButton.disabled = !this.selectedCatId
    }

    if (this.testModeDecisionLogClearButton) {
      this.testModeDecisionLogClearButton.disabled = !this.selectedCatId
    }
  }

  private renderQueue(cat: CatState, snapshot: SimulationSnapshot): string {
    const describeActionSource = (source: ActionSource): string =>
      source === 'player' ? 'player' : source === 'social-response' ? 'social' : 'auto'

    const current = cat.currentAction
      ? `
        <div class="queue-entry active-entry">
          <div>
            <strong>Active: ${cat.currentAction.label}</strong>
            <p>${cat.currentAction.summary}</p>
            ${this.renderQueuePreview(cat, cat.currentAction, snapshot)}
          </div>
          <span>${describeActionSource(cat.currentAction.source)}</span>
        </div>
      `
      : '<p class="muted">No active action.</p>'

    const queued =
      cat.queue.length > 0
        ? cat.queue
            .map(
              (action) => `
                <div class="queue-entry">
                  <div>
                    <strong>${action.label}</strong>
                    <p>${action.summary}</p>
                    ${this.renderQueuePreview(cat, action, snapshot)}
                  </div>
                  <button type="button" class="queue-remove" data-remove-action="${action.id}" data-queue-cat-id="${cat.id}">Remove</button>
                </div>
              `,
            )
            .join('')
        : '<p class="muted">Queue is empty. This cat will keep choosing actions on their own.</p>'

    return `${current}${queued}`
  }

  private renderQueuePreview(cat: CatState, action: ActionInstance, snapshot: SimulationSnapshot): string {
    const preview = previewActionSequence(this.actionInstanceToOption(action), cat.id, snapshot, 3)
    if (preview.length === 0) {
      return ''
    }

    return `<p class="muted">Then: ${preview.map((step) => step.label).join(' -> ')}</p>`
  }

  private actionInstanceToOption(action: ActionInstance): ActionOption {
    return {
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
  }

  private renderSelfActions(catId: string): string {
    const actions = this.simulation.getAvailableSelfActions(catId).slice(0, 5)
    if (actions.length === 0) {
      return '<p class="muted">No self-actions fit this cat right now.</p>'
    }
    return actions
      .map(
        (action, index) => `
          <button type="button" class="quick-action" data-self-index="${index}" data-self-action-id="${action.actionId}" data-self-cat-id="${catId}">
            <strong>${action.label}</strong>
            <span>${action.summary}</span>
          </button>
        `,
      )
      .join('')
  }

  private renderTab(selectedCat: CatState, allCats: CatState[]): string {
    switch (this.activeTab) {
      case 'identity':
        return `
          <div class="detail-card">
            <span class="label">Role</span>
            <strong>${selectedCat.role.replace('-', ' ')}</strong>
          </div>
          <div class="detail-card">
            <span class="label">Age</span>
            <strong>${selectedCat.ageLabel}</strong>
          </div>
          <div class="detail-card">
            <span class="label">Life stage</span>
            <strong>${selectedCat.lifecycle.lifeStage}</strong>
            <p class="muted">${selectedCat.lifecycle.clanMembership.replace('-', ' ')}</p>
          </div>
          <div class="detail-card">
            <span class="label">Moon age</span>
            <strong>${selectedCat.lifecycle.moonAge.toFixed(1)} moons</strong>
          </div>
          ${
            selectedCat.lifecycle.pregnancy
              ? `
                <div class="detail-card wide-card">
                  <span class="label">Expecting Kits</span>
                  <strong>${allCats.find((cat) => cat.id === selectedCat.lifecycle.pregnancy?.mateId)?.name ?? 'Unknown mate'}</strong>
                  <p class="muted">Due in about ${Math.max(0, selectedCat.lifecycle.pregnancy.dueMoon - selectedCat.lifecycle.moonAge).toFixed(1)} moons.</p>
                </div>
              `
              : ''
          }
          ${
            selectedCat.family.motherId || selectedCat.family.fatherId
              ? `
                <div class="detail-card wide-card">
                  <span class="label">Parents</span>
                  <strong>${
                    [selectedCat.family.motherId, selectedCat.family.fatherId]
                      .map((parentId) => allCats.find((cat) => cat.id === parentId)?.name)
                      .filter((name): name is string => Boolean(name))
                      .join(' · ') || 'Unknown'
                  }</strong>
                </div>
              `
              : ''
          }
          ${
            selectedCat.lifecycle.mentorId
              ? `
                <div class="detail-card">
                  <span class="label">Mentor</span>
                  <strong>${allCats.find((cat) => cat.id === selectedCat.lifecycle.mentorId)?.name ?? 'Unknown mentor'}</strong>
                </div>
              `
              : ''
          }
          ${
            selectedCat.lifecycle.pendingCeremony
              ? `
                <div class="detail-card">
                  <span class="label">Pending ceremony</span>
                  <strong>${selectedCat.lifecycle.pendingCeremony}</strong>
                </div>
              `
              : ''
          }
          <div class="detail-card wide-card">
            <span class="label">Appearance</span>
            <p>${selectedCat.appearance.summary}</p>
            <p class="muted">Eyes: ${selectedCat.appearance.eyeColor} · Coat: ${selectedCat.appearance.furColor} · Markings: ${selectedCat.appearance.markings} · Tail: ${selectedCat.appearance.tailProfile}</p>
            <p class="muted">Coat condition: ${formatCoatCondition(selectedCat)}</p>
            ${getAllDistinctiveFeatures(selectedCat).length > 0 ? `<p class="muted">Distinctive features: ${formatDistinctiveFeatures(getAllDistinctiveFeatures(selectedCat))}</p>` : ''}
          </div>
        `
      case 'story': {
        const newcomerNarrative = selectedCat.backstory
          ? `
            <span class="label">Arrival</span>
            <p>${selectedCat.story}</p>
            <span class="label">Backstory</span>
            <p>${selectedCat.backstory}</p>
          `
          : `<p>${selectedCat.story}</p>`

        return `
          <div class="wide-card prose-card">
            ${newcomerNarrative}
            <p class="muted">Canon grounding: ${selectedCat.canonNotes[0]?.note ?? 'Source note pending.'}</p>
          </div>
          <div class="wide-card prose-card">
            <span class="label">Known tendencies</span>
            <ul class="tag-list">
              ${selectedCat.tendencies.map((entry) => `<li>${entry}</li>`).join('')}
            </ul>
          </div>
        `
      }
      case 'personality':
        return this.renderPersonality(selectedCat)
      case 'attributes':
        return this.renderAttributes(selectedCat)
      case 'relationships':
        return this.renderRelationships(selectedCat, allCats)
      case 'queue':
        return `
          <div class="wide-card prose-card">
            <span class="label">Current action logic</span>
            <p>${selectedCat.currentAction?.reason ?? `${selectedCat.name} is waiting for their next autonomous choice.`}</p>
            <p class="muted">If no player actions are queued, this cat falls back to the same action rules used by the contextual menu.</p>
          </div>
          <div class="wide-card prose-card">
            <span class="label">Queue state</span>
            <p>Mode: ${selectedCat.autonomyMode === 'guided' ? 'Player-guided' : 'Autonomous'}</p>
            <p>Queued actions: ${selectedCat.queue.length} / 3</p>
            <p>Carrying prey: ${selectedCat.carryingPrey ? selectedCat.carryingPrey.replace('-', ' ') : 'nothing'}</p>
          </div>
        `
      case 'history':
        return ''
    }
  }

  private renderNotificationHistory(snapshot: SimulationSnapshot, filteredHistory: NotificationHistoryEntry[]): string {
    const totalCount = snapshot.notificationHistory.length
    const toolbar = this.renderNotificationHistoryToolbar(totalCount, filteredHistory.length)

    if (totalCount === 0) {
      return `
        ${toolbar}
        <div class="notification-history-empty">
          <strong>No alerts yet</strong>
          <p>World events, danger, illness, and other major clan moments will stay here until you clear the saved archive.</p>
        </div>
      `
    }

    if (filteredHistory.length === 0) {
      return `
        ${toolbar}
        <div class="notification-history-empty">
          <strong>No alerts match these filters</strong>
          <p>Switch a kind or severity chip back to All to see the full archive.</p>
        </div>
      `
    }

    return `
      ${toolbar}
      <div class="notification-history-list">
        ${[...filteredHistory]
          .reverse()
          .map((entry) => this.renderNotificationHistoryEntry(entry, snapshot.cats))
          .join('')}
      </div>
    `
  }

  private renderNotificationHistoryToolbar(totalCount: number, filteredCount: number): string {
    const countLabel = totalCount === 0 ? 'No saved alerts' : filteredCount === totalCount ? `${totalCount} saved alerts` : `${filteredCount} of ${totalCount} shown`

    return `
      <section class="notification-history-toolbar">
        <div class="notification-history-toolbar-head">
          <div>
            <div class="eyebrow">Filters</div>
            <strong>${countLabel}</strong>
          </div>
          <button type="button" class="secondary-button notification-history-clear" data-clear-history ${totalCount === 0 ? 'disabled' : ''}>Clear saved history</button>
        </div>
        <div class="notification-history-filter-group">
          <span class="label">Kind</span>
          <div class="notification-history-filter-row">
            ${HISTORY_KIND_FILTERS.map(
              ({ value, label }) => `
                <button
                  type="button"
                  class="notification-history-filter-button${this.historyKindFilter === value ? ' active' : ''}"
                  data-history-kind-filter="${value}"
                >
                  ${label}
                </button>
              `,
            ).join('')}
          </div>
        </div>
        <div class="notification-history-filter-group">
          <span class="label">Severity</span>
          <div class="notification-history-filter-row">
            ${HISTORY_TONE_FILTERS.map(
              ({ value, label }) => `
                <button
                  type="button"
                  class="notification-history-filter-button${this.historyToneFilter === value ? ' active' : ''}"
                  data-history-tone-filter="${value}"
                >
                  ${label}
                </button>
              `,
            ).join('')}
          </div>
        </div>
      </section>
    `
  }

  private getFilteredNotificationHistory(history: NotificationHistoryEntry[]): NotificationHistoryEntry[] {
    return history.filter((entry) => {
      if (this.historyKindFilter !== 'all' && entry.kind !== this.historyKindFilter) {
        return false
      }

      if (this.historyToneFilter !== 'all' && entry.tone !== this.historyToneFilter) {
        return false
      }

      return true
    })
  }

  private renderNotificationHistoryEntry(entry: NotificationHistoryEntry, cats: CatState[]): string {
    const relatedCat = entry.catId ? cats.find((cat) => cat.id === entry.catId) : undefined

    return `
      <article class="notification-history-entry" data-tone="${entry.tone}" data-kind="${entry.kind}">
        <div class="notification-history-head">
          <div class="notification-history-tags">
            <span class="notification-history-pill">${this.titleCase(entry.kind)}</span>
            <span class="notification-history-pill notification-history-pill-tone">${this.titleCase(entry.tone)}</span>
          </div>
          <span class="notification-history-time">${this.formatTime(entry.recordedTimeOfDay)} · ${SEASON_LABELS[entry.recordedSeason] ?? this.titleCase(entry.recordedSeason)}</span>
        </div>
        <strong>${entry.title}</strong>
        <p>${entry.message}</p>
        ${relatedCat ? `<div class="notification-history-related">Related cat: ${relatedCat.name}</div>` : ''}
      </article>
    `
  }

  private renderPersonality(cat: CatState): string {
    const entries = Object.entries(cat.traits) as Array<[keyof CatState['traits'], number]>
    return entries
      .map(
        ([label, value]) => `
          <div class="meter-card">
            <div class="meter-head">
              <span>${this.titleCase(label)}</span>
              <strong>${Math.round(value)}</strong>
            </div>
            <div class="meter-track"><span style="width:${value}%"></span></div>
          </div>
        `,
      )
      .join('')
  }

  private renderAttributes(cat: CatState): string {
    const fallen = cat.lifeState !== 'living'
    const locomotion = fallen ? 'still' : this.isPointInWater(cat.position.x, cat.position.z) ? 'swimming' : 'walking'
    const stateLabel = fallen ? `fallen (${cat.deathCause ?? 'unknown cause'})` : cat.lifeState
    const huntingAbility = Math.round(cat.skills.hunting)
    const items: Array<[string, number]> = [
      ['Hunger', cat.needs.hunger],
      ['Thirst', cat.needs.thirst],
      ['Make dirt', cat.needs.dirt],
      ['Fatigue', cat.needs.fatigue],
      ['Boredom', cat.needs.boredom],
      ['Social need', cat.needs.social],
      ['Stress', cat.needs.stress],
      ['Illness', cat.condition.illness],
      ['Injury', cat.condition.injury],
    ]

    return `
      <div class="wide-card prose-card">
        <span class="label">Mood</span>
        <p>${deriveMood(cat)}</p>
      </div>
      ${items
        .map(
          ([label, value]) => `
            <div class="meter-card">
              <div class="meter-head"><span>${label}</span><strong>${Math.round(value)}</strong></div>
              <div class="meter-track"><span style="width:${value}%"></span></div>
            </div>
          `,
        )
        .join('')}
      <div class="wide-card prose-card">
        <span class="label">Condition detail</span>
        <p>State: ${stateLabel}</p>
        <p>Locomotion: ${locomotion}</p>
        <p>Hunting ability: ${describeHuntingAbility(huntingAbility)} (${huntingAbility})</p>
        <p>Illness type: ${cat.condition.illnessType ?? 'none'}</p>
        <p>Injury type: ${cat.condition.injuryType ?? 'none'}</p>
        <p>Injury records: ${formatInjuryRecords(cat)}</p>
        <p>Coat condition: ${formatCoatCondition(cat)}</p>
        <p>Treatment coverage: ${Math.round(cat.condition.treatment)}</p>
        <p>Exposure risk: ${Math.round(cat.condition.exposure)}</p>
        <p>Diagnosed: ${cat.condition.diagnosed ? 'yes' : 'no'}</p>
        <p>Quarantine: ${cat.condition.quarantined ? 'yes' : 'no'}</p>
        <p>Remedy: ${formatRemedyLabel(cat.condition.remedy)}</p>
      </div>
      <div class="wide-card prose-card">
        <span class="label">Current carry</span>
        <p>${cat.carryingPrey ? `Carrying ${cat.carryingPrey.replace('-', ' ')}` : 'No prey carried.'}</p>
      </div>
    `
  }

  private renderRelationships(selectedCat: CatState, allCats: CatState[]): string {
    const cards = allCats
      .filter((cat) => cat.id !== selectedCat.id)
      .map((cat) => ({ cat, relationship: selectedCat.relationships[cat.id] }))
      .sort((left, right) => relationshipSortValue(right.relationship) - relationshipSortValue(left.relationship))

    return cards
      .map(
        ({ cat, relationship }) => `
          <button type="button" class="relationship-card" data-select-cat="${cat.id}">
            <div class="relationship-head">
              <strong>${cat.name}</strong>
              <span>${describeRelationship(relationship)}</span>
            </div>
            <div class="relationship-meters">
              ${this.renderMiniMeter('Affection', relationship.affection)}
              ${this.renderMiniMeter('Trust', relationship.trust)}
              ${this.renderMiniMeter('Respect', relationship.respect)}
              ${this.renderMiniMeter('Tension', relationship.tension, true)}
            </div>
            <p class="muted">${relationship.lastEvent}</p>
          </button>
        `,
      )
      .join('')
  }

  private renderMiniMeter(label: string, value: number, inverse = false): string {
    const normalized = inverse ? value : value + 100 > 100 ? value : Math.max(0, Math.min(100, value))
    const width = inverse ? Math.max(6, Math.min(100, value)) : Math.max(6, Math.min(100, ((value + 100) / 200) * 100))
    return `
      <div class="mini-meter">
        <span>${label}</span>
        <div class="mini-track"><span style="width:${width}%; opacity:${normalized > 0 ? 1 : 0.45}"></span></div>
      </div>
    `
  }

  private formatTime(hours: number): string {
    const wholeHours = Math.floor(hours)
    const minutes = Math.floor((hours - wholeHours) * 60)
    const suffix = wholeHours < 5 ? 'night' : wholeHours < 8 ? 'dawn' : wholeHours < 17 ? 'day' : wholeHours < 20 ? 'dusk' : 'night'
    return `${wholeHours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')} ${suffix}`
  }

  private titleCase(value: string): string {
    return value
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, (letter) => letter.toUpperCase())
      .trim()
  }

  private showToast(message: string): void {
    this.toastState = { message, expiresAt: performance.now() + 2600 }
    this.toast.textContent = message
    this.toast.classList.remove('hidden')
  }

  private renderToast(now: number): void {
    if (!this.toastState) {
      return
    }
    if (now > this.toastState.expiresAt) {
      this.toastState = null
      this.toast.classList.add('hidden')
    }
  }

  private mustFind<T extends Element = HTMLElement>(selector: string): T {
    const element = this.root.querySelector<T>(selector)
    if (!element) {
      throw new Error(`Missing expected element: ${selector}`)
    }
    return element
  }
}