import type { MarkerVariant, TreeVariant, Vector3Like, WorldObject } from '../types'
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
  WINDCLAN_BOTTOM_RADIUS,
  WINDCLAN_CAMP_CENTER,
  WINDCLAN_CAMP_RADIUS,
  WINDCLAN_PREDATOR_ENTRY_POINTS,
  WINDCLAN_TERRAIN_LANDFORM,
  WINDCLAN_TOP_CAP_OFFSET,
  WINDCLAN_TOP_INSET,
  WINDCLAN_TOP_RADIUS,
  WINDCLAN_VISITOR_APPROACH_POINT,
  WINDCLAN_WATER_FEATURES,
  WINDCLAN_WORLD_SCALE,
  clampWindClanPointToPlayableArea,
  getWindClanSurfaceHeight,
  getWindClanTraversalWaypoint,
  isPointInWindClanFishWater,
  isPointInWindClanWater,
  projectPointToWindClanFishWaterBand,
  projectPointToWindClanWaterEdge,
  windClanEdgeRadius,
} from './windClanTerrain'

const CAMP_RADIUS = WINDCLAN_CAMP_RADIUS

const scaleLayoutDistance = (value: number): number => baseScaleLayoutDistance(value * WINDCLAN_WORLD_SCALE)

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
  baseCreateLandObject(id, kind, label, x * WINDCLAN_WORLD_SCALE, z * WINDCLAN_WORLD_SCALE, radius * WINDCLAN_WORLD_SCALE, description, options)

const createWaterObject = (id: string, label: string, x: number, z: number, radius: number, description: string): WorldObject =>
  baseCreateWaterObject(id, label, x * WINDCLAN_WORLD_SCALE, z * WINDCLAN_WORLD_SCALE, radius * WINDCLAN_WORLD_SCALE, description)

const createHerbPatch = (
  id: string,
  label: string,
  x: number,
  z: number,
  radius: number,
  herbType: Parameters<typeof baseCreateHerbPatch>[5],
  description: string,
): WorldObject =>
  baseCreateHerbPatch(id, label, x * WINDCLAN_WORLD_SCALE, z * WINDCLAN_WORLD_SCALE, radius * WINDCLAN_WORLD_SCALE, herbType, description)

const createLandPrey = (id: string, kind: Parameters<typeof baseCreateLandPrey>[1], label: string, x: number, z: number, motionSeed: number) =>
  baseCreateLandPrey(id, kind, label, x * WINDCLAN_WORLD_SCALE, z * WINDCLAN_WORLD_SCALE, motionSeed)

const gorse = (id: string, label: string, x: number, z: number, description: string) =>
  createLandObject(id, 'tree', label, x, z, 1.5, description, { treeVariant: 'gorse-bush' })

const heather = (id: string, label: string, x: number, z: number, description: string) =>
  createLandObject(id, 'tree', label, x, z, 1.3, description, { treeVariant: 'heather-clump' })

const marker = (id: string, label: string, x: number, z: number, description: string, markerVariant: MarkerVariant = 'default') =>
  createLandObject(id, 'reed-marker', label, x, z, markerVariant === 'fence-line' ? 2.2 : 1.8, description, { markerVariant })

const groundedPointAt = (point: Vector3Like): Vector3Like => ({
  x: point.x,
  y: getWindClanSurfaceHeight(point.x, point.z),
  z: point.z,
})

const WIND_FALLEN_MARKER_ANCHORS = [
  { x: -26.0, z: -33.5 },
  { x: -23.8, z: -33.9 },
  { x: -21.6, z: -34.3 },
  { x: -19.4, z: -34.7 },
  { x: -25.6, z: -31.3 },
  { x: -23.4, z: -31.7 },
  { x: -21.2, z: -32.1 },
  { x: -19.0, z: -32.5 },
].map(({ x, z }) =>
  groundedPointAt({ x: baseScaleLayoutDistance(x * WINDCLAN_WORLD_SCALE), y: LAND_SURFACE_Y, z: baseScaleLayoutDistance(z * WINDCLAN_WORLD_SCALE) }),
)

const WIND_CAMP_OBJECTS = [
  // Camp hollow: a sandy dip in the open moor, walled with tough gorse.
  createLandObject('leader-rock', 'lookout-rock', 'Tallrock', 8, 2, 1.9, 'The tall grey boulder at the heart of camp where Tallstar calls the Clan together.'),
  createLandObject('leader-den', 'nest', "Tallstar's Den", 10.5, 0, 2.2, 'A sheltered scoop beneath the lee side of Tallrock, lined with heather.'),
  createLandObject('warrior-nest-east', 'nest', 'Heather Nest', 11, -5, 2.3, 'A warriors\u2019 sleeping hollow ringed with dry heather stems.'),
  createLandObject('warrior-nest-west', 'nest', 'Gorse Nest', 0.5, 1.5, 2.3, 'A second warriors\u2019 hollow dug close under the gorse wall.'),
  createLandObject('warrior-nest-south', 'nest', 'Open Nest', 4, -7.5, 2.2, 'A shallow open-air nest \u2014 moor cats sleep under the sky when the weather holds.'),
  createLandObject('apprentice-den', 'nest', "Apprentices' Hollow", -0.5, -4.5, 2.2, 'A sandy scrape where apprentices curl together out of the wind.'),
  createLandObject('nursery-nest', 'nest', 'Nursery', 3, 4, 2.4, 'The deepest, most sheltered dip in camp, thickly walled with gorse for the queens and kits.'),
  createLandObject('elders-den', 'nest', "Elders' Den", 12, -1, 2.2, 'A warm hollow on the sunny side of camp for the elders.'),
  createLandObject('medicine-den', 'medicine-den', 'Medicine Den', 11.5, -7, 2.0, 'A dry den dug into turf and root where Barkface keeps his herbs out of the wind.'),
  createLandObject('herb-cache', 'herb-cache', 'Herb Cache', 9, -8.5, 1.1, 'Dried herbs bundled beneath an overhang of turf.'),
  createLandObject('fresh-kill-pile', 'fresh-kill-pile', 'Fresh-kill Pile', 5.5, -2, 1.2, 'The shared prey pile \u2014 rabbit is nearly always on top.'),
  createLandObject('camp-dirtplace', 'dirtplace', 'Dirtplace', -1, -8, 1.4, 'A screened scrape on the lee side of the gorse wall.'),
  createLandObject('camp-log', 'log', 'Windbreak Log', 7, 6, 1.5, 'A weathered grey log dragged in seasons ago to break the worst gusts.'),
  createLandObject('moss-bed', 'moss-pile', 'Heather Store', 1, 5.5, 1.3, 'Dry grass and heather gathered for bedding.'),
  gorse('entrance-gorse-west', 'Gorse Tunnel', -6.5, -9.5, 'One flank of the low gorse tunnel that is the only way into camp.'),
  gorse('entrance-gorse-east', 'Gorse Tunnel', -1, -11.5, 'The other flank of the entrance tunnel, clawed smooth by seasons of passage.'),
  gorse('camp-gorse-north', 'Gorse Wall', 6, 10, 'Dense gorse walling the north rim of the hollow.'),
  gorse('camp-gorse-east', 'Gorse Wall', 19.5, -4.5, 'Tough gorse packed along the east rim above the nests.'),
  gorse('camp-gorse-west', 'Gorse Wall', -7.5, 2, 'The thick western stretch of the camp\u2019s gorse wall.'),
  gorse('camp-gorse-northeast', 'Gorse Wall', 13, 8.5, 'A knot of gorse closing the gap between wall and Tallrock.'),
  marker('camp-scent-line', 'Camp Scent Line', -5, -13, 'The renewed scent line just outside the gorse tunnel.'),

  // Territory landmarks (first-arc canon).
  createLandObject('outlook-rock', 'lookout-rock', 'Outlook Rock', 30, 18, 2.4, 'A bare grey crag rising over the moor \u2014 from here a watcher sees everything that moves on the grass.'),
  marker('highstones-trail', 'Highstones Trail', -8, 38.5, 'The path over the rise toward Highstones and Mothermouth \u2014 the mountains show as blue teeth on the horizon.'),
  marker('farm-fence-west', 'Farm Fence', -30, 36, 'A sagging Twoleg fence \u2014 the farm where Barley lives lies beyond.', 'fence-line'),
  marker('farm-fence-east', 'Farm Fence', -22, 38, 'More fence line around the Twoleg farm fields. The smell of sheep hangs here.', 'fence-line'),
  createLandObject('farm-log', 'log', 'Farm Timber', -26, 34, 1.6, 'Split Twoleg timber left to rot by the fence \u2014 mice nest beneath it.'),
  createLandObject('fourtrees-oak-ne', 'tree', 'Great Oak', -37, -33, 1.9, 'One of the four great oaks of Fourtrees, marking the border hollow where the Clans meet in truce.', { treeVariant: 'oak-giant' }),
  createLandObject('fourtrees-oak-nw', 'tree', 'Great Oak', -43, -33, 1.9, 'The second great oak, its crown roaring in the moor wind.', { treeVariant: 'oak-giant' }),
  createLandObject('fourtrees-oak-se', 'tree', 'Great Oak', -37, -39, 1.9, 'The third great oak above the Gathering hollow.', { treeVariant: 'oak-giant' }),
  createLandObject('fourtrees-oak-sw', 'tree', 'Great Oak', -43, -39, 1.9, 'The fourth great oak, roots gripping the slope of the hollow.', { treeVariant: 'oak-giant' }),
  marker('fourtrees-hollow', 'Fourtrees Hollow', -40, -36, 'The grassy hollow between the four oaks \u2014 neutral ground under the full moon.'),
  marker('badger-set', 'Abandoned Badger Set', -16, -24, 'A collapsed badger set mounded with sandy spoil \u2014 empty for seasons, but the Clan still checks it.'),
  marker('gorge-rim', 'Gorge Rim', -44, 6, 'The ground falls away here into the gorge \u2014 the river glints far below on the RiverClan border.'),
  createLandObject('training-hollow', 'training-hollow', 'Sandy Dip', 20, -16, 2.2, 'A sheltered sandy dip where apprentices practice sprint starts and hunting crouches.'),
  createLandObject('sun-stone', 'sunning-stone', 'Sun Rock', 27, 8, 1.7, 'A flat warm stone below Outlook Rock where elders share tongues in the morning sun.'),

  // Gorse and heather across the open moor.
  gorse('moor-gorse-1', 'Gorse Clump', -10, 8, 'A wind-flattened clump of flowering gorse.'),
  gorse('moor-gorse-2', 'Gorse Clump', 14, 14, 'Gorse crouching against the constant wind.'),
  gorse('moor-gorse-3', 'Gorse Clump', -2, -16, 'A dense gorse island in the open grass \u2014 good rabbit cover.'),
  gorse('moor-gorse-4', 'Gorse Clump', 28, -6, 'Yellow-flowered gorse on the east slope.'),
  gorse('moor-gorse-5', 'Gorse Clump', -24, -6, 'A ragged gorse stand between camp and the gorge.'),
  gorse('moor-gorse-6', 'Gorse Clump', 10, -26, 'Gorse cover on the southern grass.'),
  gorse('moor-gorse-7', 'Gorse Clump', -32, 20, 'Gorse hunched along the way to the farm fields.'),
  gorse('moor-gorse-8', 'Gorse Clump', 36, 8, 'Sparse gorse below Outlook Rock.'),
  heather('moor-heather-1', 'Heather Bank', -18, 10, 'Purple moorland heather rolling toward the stream.'),
  heather('moor-heather-2', 'Heather Bank', 8, 22, 'Deep heather where lapwings nest in newleaf.'),
  heather('moor-heather-3', 'Heather Bank', -28, 28, 'Heather banks climbing the farm-side rise.'),
  heather('moor-heather-4', 'Heather Bank', 22, 24, 'Wind-rippled heather on the high grass.'),
  heather('moor-heather-5', 'Heather Bank', 34, -14, 'A heather stand sheltering the eastern slope.'),
  heather('moor-heather-6', 'Heather Bank', -8, -30, 'Low heather running toward the Fourtrees corner.'),
  heather('moor-heather-7', 'Heather Bank', 4, -36, 'Heather at the territory\u2019s southern edge.'),
  heather('moor-heather-8', 'Heather Bank', -30, -16, 'Heather and tussock grass above the gorge path.'),
  heather('moor-heather-9', 'Heather Bank', 40, 2, 'Heather thinning toward the eastern boundary.'),
  heather('moor-heather-10', 'Heather Bank', 24, -12, 'A heather bank beside the sandy training dip.'),
  createLandObject('wind-thorn', 'tree', 'Wind-Bent Thorn', -34, 32, 1.6, 'A lone hawthorn bent nearly flat by seasons of moor wind.'),
  createLandObject('boundary-thorn', 'tree', 'Boundary Thorn', 42, -30, 1.6, 'A stunted thorn marking the far eastern scent line.'),

  // Water.
  createWaterObject('moor-spring', 'Moor Spring', 23, 4, 2.6, 'A clear spring pool close to camp \u2014 the Clan\u2019s nearest drinking water.'),
  createWaterObject('rain-hollow', 'Rain Hollow', 26, -26, 2.4, 'A shallow pool of gathered rainwater in the southern grass.'),
  createWaterObject('moor-stream-high', 'Moor Stream', 5, 34, 2.2, 'The moor stream chatters down off the Highstones rise.'),
  createWaterObject('moor-stream-bend', 'Stream Bend', -21, 16, 2.2, 'A slow bend in the stream where the banks are soft and printed with rabbit tracks.'),
  createWaterObject('gorge-falls', 'Gorge Falls', -38, 10.5, 2.2, 'The stream slips over the rim here and falls away into the gorge far below.'),

  // Herbs.
  createHerbPatch('coltsfoot-bank', 'Coltsfoot Bank', 26, 14, 1.1, 'coltsfoot', 'Coltsfoot growing in the sheltered bank below Outlook Rock.'),
  createHerbPatch('dock-bend', 'Dock Bend', -26, 18, 1.1, 'dock', 'Broad dock leaves in the damp ground by the stream bend.'),
  createHerbPatch('tansy-rise', 'Tansy Rise', 10, 38, 1.1, 'tansy', 'A dry stand of tansy catching sun on the Highstones rise.'),
  createHerbPatch('nettle-corner', 'Nettle Corner', -20, -32, 1.1, 'nettle', 'Nettles massing in the corner toward Fourtrees.'),
  createHerbPatch('comfrey-hollow', 'Comfrey Hollow', 34, -22, 1.1, 'comfrey', 'Comfrey in a cool dip near the rain hollow.'),
]

const WIND_INITIAL_PREY = [
  createLandPrey('rabbit-heather', 'rabbit', 'Heather Rabbit', 14, 18, 1.5),
  createLandPrey('rabbit-gorge', 'rabbit', 'Gorge-Path Rabbit', -22, -12, 2.7),
  createLandPrey('rabbit-outlook', 'rabbit', 'Outlook Rabbit', 30, -8, 3.8),
  createLandPrey('rabbit-stream', 'rabbit', 'Stream Rabbit', -6, 28, 4.6),
  createLandPrey('hare-east', 'hare', 'Long-Stride Hare', 36, 20, 4.9),
  createLandPrey('hare-fourtrees', 'hare', 'Far-Slope Hare', -32, -24, 5.8),
  createLandPrey('bird-lapwing', 'bird', 'Lapwing', -2, 36, 6.4),
  createLandPrey('bird-plover', 'bird', 'Plover', 24, -32, 7.2),
  createLandPrey('bird-pipit', 'bird', 'Moor Pipit', -38, -8, 7.9),
  createLandPrey('mouse-tussock', 'mouse', 'Tussock Mouse', -14, -18, 8.6),
  createLandPrey('mouse-farm', 'mouse', 'Farm Mouse', -24, 32, 9.3),
  createLandPrey('shrew-grass', 'shrew', 'Grass Shrew', 8, -22, 9.9),
]

const createCampEventTargetPosition = (): Vector3Like => {
  const angle = Math.random() * Math.PI * 2
  const radius = Math.random() * scaleLayoutDistance(7.6)
  const x = WINDCLAN_CAMP_CENTER.x + Math.cos(angle) * radius
  const z = WINDCLAN_CAMP_CENTER.z + Math.sin(angle) * radius
  const clamped = clampWindClanPointToPlayableArea(x, z)
  return {
    x: clamped.x,
    y: getWindClanSurfaceHeight(clamped.x, clamped.z),
    z: clamped.z,
  }
}

const createPredatorEntryPosition = (): Vector3Like => {
  const anchor = WINDCLAN_PREDATOR_ENTRY_POINTS[Math.floor(Math.random() * WINDCLAN_PREDATOR_ENTRY_POINTS.length)]
  return {
    x: anchor.x,
    y: getWindClanSurfaceHeight(anchor.x, anchor.z),
    z: anchor.z,
  }
}

export const windClanWorld: ClanWorldProvider = {
  clanId: 'wind',
  layout: {
    campRadius: CAMP_RADIUS,
    createCampObjects: () => structuredClone(WIND_CAMP_OBJECTS),
    createInitialPrey: () => structuredClone(WIND_INITIAL_PREY),
    createFallenMarkerAnchors: () => structuredClone(WIND_FALLEN_MARKER_ANCHORS),
  },
  terrain: {
    topRadius: WINDCLAN_TOP_RADIUS,
    bottomRadius: WINDCLAN_BOTTOM_RADIUS,
    topInset: WINDCLAN_TOP_INSET,
    topCapOffset: WINDCLAN_TOP_CAP_OFFSET,
    worldBaseColor: 0x3a4030,
    worldBaseY: LAND_SURFACE_Y - 1.72,
    renderWaterPlane: false,
    renderBaseTerrainShell: false,
    renderTerrainCap: false,
    renderShorelineBank: false,
    renderShorelineLap: false,
    proceduralVegetationStyle: 'moor',
    stripLandforms: [WINDCLAN_TERRAIN_LANDFORM],
    waterFeatures: WINDCLAN_WATER_FEATURES,
    getEdgeRadius: windClanEdgeRadius,
    getSurfaceHeight: getWindClanSurfaceHeight,
    isPointInWater: isPointInWindClanWater,
    isPointInFishWater: isPointInWindClanFishWater,
    projectPointToWaterEdge: projectPointToWindClanWaterEdge,
    projectPointToFishWaterBand: projectPointToWindClanFishWaterBand,
    clampPointToPlayableArea: clampWindClanPointToPlayableArea,
    getTraversalWaypoint: getWindClanTraversalWaypoint,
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
      focus: { x: WINDCLAN_CAMP_CENTER.x, y: 0.8, z: WINDCLAN_CAMP_CENTER.z - scaleLayoutDistance(2.4) },
    },
  },
  spawn: {
    createPredatorEventTargetPosition: () => createCampEventTargetPosition(),
    createVisitorEventTargetPosition: () => ({
      x: WINDCLAN_VISITOR_APPROACH_POINT.x,
      y: getWindClanSurfaceHeight(WINDCLAN_VISITOR_APPROACH_POINT.x, WINDCLAN_VISITOR_APPROACH_POINT.z),
      z: WINDCLAN_VISITOR_APPROACH_POINT.z,
    }),
    createPredatorEntryPosition: () => createPredatorEntryPosition(),
  },
}