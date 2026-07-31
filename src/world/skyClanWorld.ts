import type { MarkerVariant, PreyState, TreeVariant, Vector3Like, WorldObject } from '../types'
import type { ClanWorldProvider } from './clanWorld'
import {
  createHerbPatch as baseCreateHerbPatch,
  createLandObject as baseCreateLandObject,
  createLandPrey as baseCreateLandPrey,
  createWaterObject as baseCreateWaterObject,
  LAND_SURFACE_Y,
  scaleLayoutDistance as baseScaleLayoutDistance,
} from './clanWorldAuthoring'
import {
  SKYCLAN_BOTTOM_RADIUS,
  SKYCLAN_CAMP_CENTER,
  SKYCLAN_CAMP_RADIUS,
  SKYCLAN_PREDATOR_ENTRY_POINTS,
  SKYCLAN_TERRAIN_LANDFORM,
  SKYCLAN_TOP_CAP_OFFSET,
  SKYCLAN_TOP_INSET,
  SKYCLAN_TOP_RADIUS,
  SKYCLAN_VISITOR_APPROACH_POINT,
  SKYCLAN_WATER_FEATURES,
  SKYCLAN_WORLD_SCALE,
  clampSkyClanPointToPlayableArea,
  getSkyClanSurfaceHeight,
  getSkyClanTraversalWaypoint,
  isPointInSkyClanFishWater,
  isPointInSkyClanWater,
  projectPointToSkyClanFishWaterBand,
  projectPointToSkyClanWaterEdge,
  skyClanEdgeRadius,
} from './skyClanTerrain'

const CAMP_RADIUS = SKYCLAN_CAMP_RADIUS

const scaleLayoutDistance = (value: number): number => baseScaleLayoutDistance(value * SKYCLAN_WORLD_SCALE)

const createLandObject = (
  id: string,
  kind: WorldObject['kind'],
  label: string,
  x: number,
  z: number,
  radius: number,
  description: string,
  options: { treeVariant?: TreeVariant; markerVariant?: MarkerVariant } = {},
): WorldObject =>
  baseCreateLandObject(id, kind, label, x * SKYCLAN_WORLD_SCALE, z * SKYCLAN_WORLD_SCALE, radius * SKYCLAN_WORLD_SCALE, description, options)

const createWaterObject = (id: string, label: string, x: number, z: number, radius: number, description: string): WorldObject =>
  baseCreateWaterObject(id, label, x * SKYCLAN_WORLD_SCALE, z * SKYCLAN_WORLD_SCALE, radius * SKYCLAN_WORLD_SCALE, description)

const createHerbPatch = (
  id: string,
  label: string,
  x: number,
  z: number,
  radius: number,
  herbType: Parameters<typeof baseCreateHerbPatch>[5],
  description: string,
): WorldObject =>
  baseCreateHerbPatch(id, label, x * SKYCLAN_WORLD_SCALE, z * SKYCLAN_WORLD_SCALE, radius * SKYCLAN_WORLD_SCALE, herbType, description)

const createLandPrey = (id: string, kind: Parameters<typeof baseCreateLandPrey>[1], label: string, x: number, z: number, motionSeed: number) =>
  baseCreateLandPrey(id, kind, label, x * SKYCLAN_WORLD_SCALE, z * SKYCLAN_WORLD_SCALE, motionSeed)

const createFishPrey = (id: string, label: string, x: number, z: number, motionSeed: number): PreyState => {
  const projected = projectPointToSkyClanFishWaterBand(
    baseScaleLayoutDistance(x * SKYCLAN_WORLD_SCALE),
    baseScaleLayoutDistance(z * SKYCLAN_WORLD_SCALE),
  )

  return {
    id,
    kind: 'fish',
    label,
    position: { x: projected.x, y: projected.y, z: projected.z },
    home: { x: projected.x, y: projected.y, z: projected.z },
    radius: 0.5,
    available: true,
    respawnMs: 0,
    motionSeed,
    reaction: {
      state: 'calm',
      elapsedMs: 0,
      missOutcome: null,
    },
  }
}

const tree = (id: string, label: string, x: number, z: number, description: string, variant?: TreeVariant) =>
  createLandObject(id, 'tree', label, x, z, 1.8, description, variant ? { treeVariant: variant } : {})

const marker = (id: string, label: string, x: number, z: number, description: string, markerVariant: MarkerVariant = 'default') =>
  createLandObject(id, 'reed-marker', label, x, z, markerVariant === 'fence-line' ? 2.2 : 1.8, description, { markerVariant })

const groundedPointAt = (point: Vector3Like): Vector3Like => ({
  x: point.x,
  y: getSkyClanSurfaceHeight(point.x, point.z),
  z: point.z,
})

const SKY_FALLEN_MARKER_ANCHORS = [
  { x: 17.0, z: -26.0 },
  { x: 19.2, z: -26.4 },
  { x: 21.4, z: -26.8 },
  { x: 23.6, z: -27.2 },
  { x: 17.4, z: -23.8 },
  { x: 19.6, z: -24.2 },
  { x: 21.8, z: -24.6 },
  { x: 24.0, z: -25.0 },
].map(({ x, z }) =>
  groundedPointAt({ x: baseScaleLayoutDistance(x * SKYCLAN_WORLD_SCALE), y: LAND_SURFACE_Y, z: baseScaleLayoutDistance(z * SKYCLAN_WORLD_SCALE) }),
)

const SKY_CAMP_OBJECTS = [
  // Camp: a widened sandy basin of the gorge floor beneath the east cliffs.
  createLandObject('leader-rock', 'lookout-rock', 'Rockpile', -2, 5, 2.0, 'The great tumble of boulders beside the river where Leafstar addresses the Clan.'),
  createLandObject('leader-den', 'nest', "Leafstar's Den", 5, 8, 2.2, 'A cave den low in the cliff wall above the Rockpile.'),
  createLandObject('warrior-nest-east', 'nest', 'Cliff-Base Nest', 9, 1, 2.3, 'A warriors\u2019 cave dug where the cliff meets the sandy floor.'),
  createLandObject('warrior-nest-west', 'nest', 'Riverbank Nest', 1, -1, 2.3, 'A second warriors\u2019 den scooped close to the riverside sand.'),
  createLandObject('warrior-nest-south', 'nest', 'Sandy Nest', 5, -5, 2.2, 'A dry sleeping hollow on the south side of the basin.'),
  createLandObject('apprentice-den', 'nest', "Apprentices' Den", 0, -5.5, 2.2, 'A snug crevice den where the apprentices sleep.'),
  createLandObject('nursery-nest', 'nest', 'Nursery', 7, 6, 2.4, 'The deepest, safest cave in the cliff wall, lined with moss for queens and kits.'),
  createLandObject('elders-den', 'nest', "Elders' Den", 10, 4, 2.2, 'A warm low cave that catches the afternoon sun off the stone.'),
  createLandObject('medicine-den', 'medicine-den', 'Whispering Cave', 10.5, 8.5, 2.0, 'Echosong\u2019s den \u2014 the cave where the river\u2019s echo whispers and StarClan feels close.'),
  createLandObject('herb-cache', 'herb-cache', 'Herb Cache', 8, 10, 1.1, 'Herbs dried and bundled on a stone shelf inside the cave mouth.'),
  createLandObject('fresh-kill-pile', 'fresh-kill-pile', 'Fresh-kill Pile', 4, 2, 1.2, 'The prey pile on the open sand at the heart of camp.'),
  createLandObject('camp-dirtplace', 'dirtplace', 'Dirtplace', 10, -4, 1.4, 'A screened sandy corner downstream of the dens.'),
  createLandObject('camp-log', 'log', 'Fallen Branch', 6, 11, 1.5, 'A bleached branch dropped from the rim, now a favorite claw-sharpening spot.'),
  createLandObject('moss-bed', 'moss-pile', 'Moss Store', 2, 10, 1.3, 'Fresh moss gathered from the river stones and stacked to dry.'),
  createLandObject('sun-stone', 'sunning-stone', 'Sunwarm Stone', 12, 0, 1.7, 'A flat slab at the cliff base that holds the sun\u2019s heat into evening.'),
  marker('camp-trail', 'Gorge Trail', -4, -7, 'The worn trail where the camp basin opens onto the gorge floor.'),
  createLandObject('training-hollow', 'training-hollow', 'Sandy Training Strip', -11, -14, 2.2, 'A stretch of soft gorge sand downstream of camp where apprentices practice the SkyClan leap.'),

  // Territory landmarks.
  createLandObject('skyrock', 'lookout-rock', 'Skyrock', 16, 8, 2.4, 'The flat crag jutting from the east rim above camp, where SkyClan gathers beneath the stars.'),
  marker('twoleg-fence-south', 'Twoleg Fence', 30, -34, 'A leaning fence around the abandoned Twoleg nest.', 'fence-line'),
  marker('twoleg-fence-east', 'Twoleg Fence', 36, -30, 'More sagging fence line \u2014 the boards rattle in the wind.', 'fence-line'),
  marker('abandoned-twoleg-nest', 'Abandoned Twoleg Nest', 32, -26, 'The empty Twoleg nest at the territory\u2019s corner \u2014 its garden still grows thick with catmint.'),
  marker('gorge-mouth', 'Gorge Mouth', -34, -38, 'The southern mouth of the gorge where the river runs on beyond SkyClan\u2019s border.'),
  marker('upstream-border', 'Upstream Border', 22, 38, 'The northern scent line above the river\u2019s upstream bend.'),

  // Plateau woodland east of the gorge.
  tree('rim-pine', 'Rim Pine', 24, 20, 'A tall pine standing back from the east rim.', 'pine'),
  tree('tall-pine', 'Tall Pine', 32, 28, 'The tallest pine in the territory \u2014 a proving climb for new warriors.', 'pine'),
  tree('south-pine', 'South Pine', 12, -30, 'A wind-bent pine above the lower gorge.', 'pine'),
  tree('great-sky-oak', 'Great Sky Oak', 26, -6, 'A huge old oak whose branches make easy leaping for SkyClan cats.', 'oak-giant'),
  tree('leaning-sycamore', 'Leaning Sycamore', 20, 34, 'A sycamore leaning out over the upper plateau.', 'sycamore'),
  tree('gorge-sycamore', 'Gorge Sycamore', 36, -16, 'A broad sycamore between the rim and the Twoleg fence.', 'sycamore'),
  tree('rim-birch', 'Rim Birch', 28, 10, 'A pale birch on the open stone east of Skyrock.'),
  tree('beech-stand', 'Beech Stand', 16, -24, 'A clump of young beech where squirrels forage.'),
  tree('scored-thorn', 'Wind-Scored Thorn', 34, 16, 'A thorn tree scoured by the wind off the gorge.'),
  tree('garden-apple', 'Garden Apple', 29, -27, 'A gnarled apple tree gone wild inside the old Twoleg garden.'),
  tree('far-bank-oak', 'Far Bank Oak', -30, 20, 'A lone oak across the river on the west plateau.', 'oak-giant'),
  tree('west-rim-pine', 'West Rim Pine', -34, -10, 'A dark pine marking the far rim beyond the water.', 'pine'),
  tree('bank-rowan', 'Bank Rowan', -24, 32, 'A rowan bright with berries on the west bank upstream.'),

  // Water.
  createWaterObject('river-rockpile', 'Rockpile Shallows', -5, 6, 2.4, 'The slower shallows beside the Rockpile where the Clan drinks and learns to fish.'),
  createWaterObject('gorge-river-south', 'Lower Gorge River', -20, -16, 2.4, 'The river running fast and narrow through the lower gorge.'),
  createWaterObject('gorge-river-north', 'Upper Gorge River', 2, 24, 2.4, 'The upstream water sliding cold between the cliffs.'),

  // Herbs.
  createHerbPatch('twoleg-catmint', 'Twoleg Catmint Garden', 33, -22, 1.2, 'catmint', 'A thriving bed of catmint in the abandoned Twoleg garden \u2014 SkyClan\u2019s guarded treasure.'),
  createHerbPatch('marigold-rim', 'Marigold Rim', 20, 14, 1.1, 'marigold', 'Marigold catching full sun on the stone east of Skyrock.'),
  createHerbPatch('dock-shelf', 'Dock Shelf', 14, -12, 1.1, 'dock', 'Dock growing from a soil-filled crack in the plateau.'),
  createHerbPatch('burdock-hollow', 'Burdock Hollow', 26, 2, 1.1, 'burdock-root', 'Burdock roots in a sheltered dip of deeper soil.'),
  createHerbPatch('coltsfoot-ledge', 'Coltsfoot Ledge', 10, -34, 1.1, 'coltsfoot', 'Coltsfoot clinging to a ledge above the lower gorge.'),
]

const SKY_INITIAL_PREY = [
  createFishPrey('fish-gorge-trout', 'Gorge Trout', -6, 4, 0.9),
  createFishPrey('fish-shallows-minnow', 'Shallows Minnow', 2, 24, 2.1),
  createLandPrey('bird-thrush', 'bird', 'Thrush', 22, 24, 3.2),
  createLandPrey('bird-sparrow', 'bird', 'Sparrow', 30, -12, 4.1),
  createLandPrey('bird-starling', 'bird', 'Starling', 24, 32, 4.8),
  createLandPrey('squirrel-pine', 'squirrel', 'Pine Squirrel', 26, 18, 5.6),
  createLandPrey('squirrel-oak', 'squirrel', 'Oak Squirrel', 28, -4, 6.3),
  createLandPrey('squirrel-beech', 'squirrel', 'Beech Squirrel', 16, -20, 7.1),
  createLandPrey('mouse-bracken', 'mouse', 'Bracken Mouse', 12, -28, 7.8),
  createLandPrey('mouse-wall', 'mouse', 'Wall Mouse', 30, -28, 8.5),
  createLandPrey('lizard-gorge', 'lizard', 'Gorge Lizard', 12, -8, 9.2),
]

const createCampEventTargetPosition = (): Vector3Like => {
  const angle = Math.random() * Math.PI * 2
  const radius = Math.random() * scaleLayoutDistance(7.4)
  const x = SKYCLAN_CAMP_CENTER.x + Math.cos(angle) * radius
  const z = SKYCLAN_CAMP_CENTER.z + Math.sin(angle) * radius
  const clamped = clampSkyClanPointToPlayableArea(x, z)
  return {
    x: clamped.x,
    y: getSkyClanSurfaceHeight(clamped.x, clamped.z),
    z: clamped.z,
  }
}

const createPredatorEntryPosition = (): Vector3Like => {
  const anchor = SKYCLAN_PREDATOR_ENTRY_POINTS[Math.floor(Math.random() * SKYCLAN_PREDATOR_ENTRY_POINTS.length)]
  return {
    x: anchor.x,
    y: getSkyClanSurfaceHeight(anchor.x, anchor.z),
    z: anchor.z,
  }
}

export const skyClanWorld: ClanWorldProvider = {
  clanId: 'sky',
  layout: {
    campRadius: CAMP_RADIUS,
    createCampObjects: () => structuredClone(SKY_CAMP_OBJECTS),
    createInitialPrey: () => structuredClone(SKY_INITIAL_PREY),
    createFallenMarkerAnchors: () => structuredClone(SKY_FALLEN_MARKER_ANCHORS),
  },
  terrain: {
    topRadius: SKYCLAN_TOP_RADIUS,
    bottomRadius: SKYCLAN_BOTTOM_RADIUS,
    topInset: SKYCLAN_TOP_INSET,
    topCapOffset: SKYCLAN_TOP_CAP_OFFSET,
    worldBaseColor: 0x474033,
    worldBaseY: LAND_SURFACE_Y - 1.72,
    renderWaterPlane: false,
    renderBaseTerrainShell: false,
    renderTerrainCap: false,
    renderShorelineBank: false,
    renderShorelineLap: false,
    proceduralVegetationStyle: 'forest',
    stripLandforms: [SKYCLAN_TERRAIN_LANDFORM],
    waterFeatures: SKYCLAN_WATER_FEATURES,
    getEdgeRadius: skyClanEdgeRadius,
    getSurfaceHeight: getSkyClanSurfaceHeight,
    isPointInWater: isPointInSkyClanWater,
    isPointInFishWater: isPointInSkyClanFishWater,
    projectPointToWaterEdge: projectPointToSkyClanWaterEdge,
    projectPointToFishWaterBand: projectPointToSkyClanFishWaterBand,
    clampPointToPlayableArea: clampSkyClanPointToPlayableArea,
    getTraversalWaypoint: getSkyClanTraversalWaypoint,
  },
  camera: {
    cameraDistancePadding: 6.0,
    focusClampInset: 2.4,
    minimumZoomRadiusPadding: 1.55,
    shadowExtentMultiplier: 1.72,
    waterSpanMultiplier: 3.5,
    initialCameraPose: {
      yaw: Math.PI / 4,
      pitch: 0.72,
      focus: { x: SKYCLAN_CAMP_CENTER.x, y: 0.8, z: SKYCLAN_CAMP_CENTER.z - scaleLayoutDistance(2.4) },
    },
  },
  spawn: {
    createPredatorEventTargetPosition: () => createCampEventTargetPosition(),
    createVisitorEventTargetPosition: () => ({
      x: SKYCLAN_VISITOR_APPROACH_POINT.x,
      y: getSkyClanSurfaceHeight(SKYCLAN_VISITOR_APPROACH_POINT.x, SKYCLAN_VISITOR_APPROACH_POINT.z),
      z: SKYCLAN_VISITOR_APPROACH_POINT.z,
    }),
    createPredatorEntryPosition: () => createPredatorEntryPosition(),
  },
}