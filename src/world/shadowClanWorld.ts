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
  SHADOWCLAN_BOTTOM_RADIUS,
  SHADOWCLAN_CAMP_CENTER,
  SHADOWCLAN_CAMP_RADIUS,
  SHADOWCLAN_PREDATOR_ENTRY_POINTS,
  SHADOWCLAN_TERRAIN_LANDFORM,
  SHADOWCLAN_TOP_CAP_OFFSET,
  SHADOWCLAN_TOP_INSET,
  SHADOWCLAN_TOP_RADIUS,
  SHADOWCLAN_VISITOR_APPROACH_POINT,
  SHADOWCLAN_WATER_FEATURES,
  SHADOWCLAN_WORLD_SCALE,
  clampShadowClanPointToPlayableArea,
  getShadowClanSurfaceHeight,
  getShadowClanTraversalWaypoint,
  isPointInShadowClanFishWater,
  isPointInShadowClanWater,
  projectPointToShadowClanFishWaterBand,
  projectPointToShadowClanWaterEdge,
  shadowClanEdgeRadius,
} from './shadowClanTerrain'

const CAMP_RADIUS = SHADOWCLAN_CAMP_RADIUS

const scaleLayoutDistance = (value: number): number => baseScaleLayoutDistance(value * SHADOWCLAN_WORLD_SCALE)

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
  baseCreateLandObject(id, kind, label, x * SHADOWCLAN_WORLD_SCALE, z * SHADOWCLAN_WORLD_SCALE, radius * SHADOWCLAN_WORLD_SCALE, description, options)

const createWaterObject = (id: string, label: string, x: number, z: number, radius: number, description: string): WorldObject =>
  baseCreateWaterObject(id, label, x * SHADOWCLAN_WORLD_SCALE, z * SHADOWCLAN_WORLD_SCALE, radius * SHADOWCLAN_WORLD_SCALE, description)

const createHerbPatch = (
  id: string,
  label: string,
  x: number,
  z: number,
  radius: number,
  herbType: Parameters<typeof baseCreateHerbPatch>[5],
  description: string,
): WorldObject =>
  baseCreateHerbPatch(id, label, x * SHADOWCLAN_WORLD_SCALE, z * SHADOWCLAN_WORLD_SCALE, radius * SHADOWCLAN_WORLD_SCALE, herbType, description)

const createLandPrey = (id: string, kind: Parameters<typeof baseCreateLandPrey>[1], label: string, x: number, z: number, motionSeed: number) =>
  baseCreateLandPrey(id, kind, label, x * SHADOWCLAN_WORLD_SCALE, z * SHADOWCLAN_WORLD_SCALE, motionSeed)

const pointAt = (x: number, z: number): Vector3Like => ({ x: scaleLayoutDistance(x), y: LAND_SURFACE_Y, z: scaleLayoutDistance(z) })

const tree = (id: string, label: string, x: number, z: number, description: string, treeVariant: TreeVariant = 'pine') =>
  createLandObject(id, 'tree', label, x, z, 1.8, description, { treeVariant })

const marker = (id: string, label: string, x: number, z: number, description: string, markerVariant: MarkerVariant = 'default') =>
  createLandObject(id, 'reed-marker', label, x, z, markerVariant === 'fence-line' ? 2.2 : 1.8, description, { markerVariant })

const groundedPointAt = (point: Vector3Like): Vector3Like => ({
  x: point.x,
  y: getShadowClanSurfaceHeight(point.x, point.z),
  z: point.z,
})

const SHADOW_FALLEN_MARKER_ANCHORS = [
  pointAt(-26.0, 0.5),
  pointAt(-23.6, 1.0),
  pointAt(-21.2, 1.5),
  pointAt(-18.8, 2.0),
  pointAt(-25.6, 3.0),
  pointAt(-23.2, 3.5),
  pointAt(-20.8, 4.0),
  pointAt(-18.4, 4.5),
].map(groundedPointAt)

const SHADOW_CAMP_OBJECTS = [
  // Camp hollow: a dark, well-hidden dip deep in the pines, screened by
  // brambles, entered through a thorn tunnel from the south.
  createLandObject('leader-rock', 'lookout-rock', 'Clanrock', -2, 10, 2.2, 'A smooth gray boulder rising from the hollow floor where Nightstar calls ShadowClan together beneath the pines.'),
  createLandObject('leader-den', 'nest', "Leader's Den", 2.5, 12.5, 1.8, 'A shadowed den beneath the roots and brambles behind the Clanrock where the leader sleeps.'),
  createLandObject('warrior-nest-west', 'nest', "Warriors' Den", -12, 8, 2.4, 'A wide sleeping hollow beneath a huge bramble bush where most ShadowClan warriors nest in darkness.'),
  createLandObject('warrior-nest-east', 'nest', 'Bramble Hollow', 5, 6.5, 2.3, 'A second warrior hollow woven under low pine boughs and bramble cover.'),
  createLandObject('warrior-nest-south', 'nest', 'Shadow Hollow', -7, 1.5, 2.3, 'A low den near the thorn tunnel where younger warriors sleep close to the camp entrance.'),
  createLandObject('apprentice-den', 'nest', "Apprentices' Den", -12, 0.5, 2.0, 'A sheltered nest beneath a rotting stump where the apprentices bed down on pine needles.'),
  createLandObject('nursery-nest', 'nest', 'Nursery', 0, 15, 2.5, 'The most sheltered den in camp, hollowed under thick brambles at the back of the hollow for queens and kits.'),
  createLandObject('elders-den', 'nest', "Elders' Den", 7, 12, 2.1, 'A warm, moss-lined den against the hollow wall where the elders share stories of the old marsh.'),
  createLandObject('medicine-den', 'medicine-den', 'Medicine Den', 9, 2, 2.2, 'A dim root-hung den off the east wall of the hollow where Runningnose keeps his herbs out of the damp.'),
  createLandObject('herb-cache', 'herb-cache', 'Herb Cache', 5.5, -0.5, 1.1, 'Dry bundles of herbs stacked on a raised root shelf where marsh damp cannot spoil them.'),
  createLandObject('fresh-kill-pile', 'fresh-kill-pile', 'Fresh-kill Pile', -1, 4.5, 1.3, 'Frogs, lizards, and dark-furred prey shared at the center of the hollow.'),
  createLandObject('camp-dirtplace', 'dirtplace', 'Dirtplace', -13, -2, 1.4, 'A screened dip behind the den line, downwind of the sleeping hollows.'),
  createLandObject('camp-stump', 'log', 'Rotting Stump', 2, 3, 1.2, 'A soft-rotted pine stump where kits scramble and beetles hide beneath loose bark.'),
  createLandObject('moss-bed', 'moss-pile', 'Moss Store', -7, 14, 1.4, 'Bedding moss gathered from the marsh edges and kept dry against the north wall.'),
  marker('entrance-thorn-west', 'Thorn Tunnel', -7, -7.5, 'The dark thorn tunnel that hides the camp hollow from the open pines.', 'bramble-wall'),
  marker('entrance-thorn-east', 'Thorn Tunnel', -1, -8, 'A dense curtain of thorn and bramble screening the only easy way into camp.', 'bramble-wall'),
  marker('camp-bramble-west', 'Bramble Wall', -19.5, 6, 'A thick bank of bramble knitted over the west rim of the hollow.', 'bramble-wall'),
  marker('camp-bramble-north', 'Bramble Wall', -4, 20, 'Brambles and low pine boughs close over the back of the hollow, keeping the nursery deep in shadow.', 'bramble-wall'),
  marker('camp-bramble-east', 'Bramble Wall', 13, 11, 'A wall of thorn built up along the east rim above the drinking pool.', 'bramble-wall'),

  // Water: the camp pool, the dark marsh pools, and the stream that drains
  // northeast below Carrionplace.
  createWaterObject('camp-drinking-pool', 'Camp Pool', 9.5, -1.5, 3.2, 'A dark, still pool just outside the east rim where ShadowClan cats drink and frogs sing at dusk.'),
  createWaterObject('mire-pool', 'Mire Pool', -24, 11, 3.4, 'A black-water pool in the western mire, ringed by reeds and sucking mud.'),
  createWaterObject('blackwater-pool', 'Blackwater Pool', -14, -20, 3.0, 'A cold peaty pool between camp and the Thunderpath where the marsh never quite dries.'),
  createWaterObject('carrionplace-runoff', 'Carrionplace Runoff', 30, 23, 3.0, 'A murky runoff pool below the Carrionplace fence. The water tastes sour and the Clan drinks elsewhere.'),
  createWaterObject('marsh-stream-west', 'Marsh Stream', -34, 15, 2.4, 'The slow dark stream slides in from the western bogs, barely whispering over peat.'),
  createWaterObject('marsh-stream-bend', 'Stream Bend', 4, 26, 2.3, 'A lazy bend where the marsh stream pools against pine roots north of camp.'),
  createWaterObject('carrion-run', 'Carrion Run', 36, 35, 2.4, 'The stream quickens past Carrionplace and slips away toward the river beyond the territory.'),

  // Southern border: the Thunderpath, with the small tunnel beneath it, and
  // the Burnt Sycamore training ground nearby.
  marker('thunderpath-verge-west', 'Thunderpath Verge', -16, -39, 'The acrid tang of the Thunderpath hangs over the southern border. ThunderClan territory lies beyond.'),
  marker('thunderpath-verge-east', 'Thunderpath Verge', 14, -38, 'Monsters roar past on the Thunderpath day and night, their stench soaking the verge grass.'),
  marker('thunderpath-tunnel', 'Thunderpath Tunnel', 0, -38.5, 'A low, echoing tunnel runs beneath the Thunderpath — the secret way patrols slip toward ThunderClan land.', 'fence-line'),
  tree('burnt-sycamore', 'Burnt Sycamore', 16, -28, 'The lightning-blackened shell of a great sycamore near the Thunderpath, a meeting place and landmark for training patrols.', 'sycamore'),
  createLandObject('training-hollow', 'training-hollow', 'Training Clearing', 22, -23, 2.6, 'A needle-floored clearing by the Burnt Sycamore where apprentices practice night stalking and silent footwork.'),

  // Northeast: Carrionplace, the rat-haunted Twoleg dump behind its fence.
  marker('carrionplace-fence-west', 'Carrionplace Fence', 27, 34, 'A sagging Twoleg fence marks the edge of Carrionplace. Rat scent and rot drift through the wire.', 'fence-line'),
  marker('carrionplace-fence-east', 'Carrionplace Fence', 39, 31, 'More fence line sags around the rubbish heaps. Only the desperate hunt rats here.', 'fence-line'),
  createLandObject('carrionplace-mound', 'lookout-rock', 'Carrionplace Mound', 33, 37, 2.3, 'A raised heap of Twoleg rubbish and packed earth crawling with rat trails.'),
  createLandObject('carrion-heap-log', 'log', 'Carrion Timber', 28, 28.5, 1.7, 'Half-rotted Twoleg timber dumped outside the fence, reeking of crow-food and rats.'),

  // Southwest: the path toward Fourtrees.
  marker('fourtrees-path', 'Fourtrees Path', -40, -32, 'The pines thin toward Fourtrees in the southwest, where the Clans gather in truce at the full moon.'),

  // Pine forest and marsh cover.
  tree('tall-pine-north-1', 'Tall Pines', -30, 28, 'A dark straight pine above the western mire, its needles hushing every sound.'),
  tree('tall-pine-north-2', 'Tall Pines', -18, 30, 'Pines crowd close here, holding the marsh in permanent shadow.'),
  tree('tall-pine-north-3', 'Tall Pines', -6, 32, 'A heavy pine leaning over the stream bank, roots black with peat.'),
  tree('tall-pine-north-4', 'Tall Pines', 10, 32, 'A tall pine on the north run where the stream swings toward Carrionplace.'),
  tree('pine-east-1', 'Shadow Pine', 22, 16, 'A brooding pine between the stream and the eastern hunting lanes.'),
  tree('pine-east-2', 'Shadow Pine', 30, 8, 'The pines thin toward the eastern edge, letting rare light reach the needles.'),
  tree('pine-east-3', 'Shadow Pine', 18, 6, 'A pine whose low boughs shelter lizard runs near the dry stone.'),
  tree('pine-west-1', 'Mire Pine', -34, -6, 'A gnarled pine standing over the deepest of the western bogs.'),
  tree('pine-west-2', 'Mire Pine', -26, -14, 'Marsh grass laps at the roots of this leaning pine.'),
  tree('pine-west-3', 'Mire Pine', -38, 20, 'A wind-hissing pine above the stream inflow at the territory edge.'),
  tree('pine-west-4', 'Boundary Pine', -42, 2, 'A tall boundary pine where west patrols turn back toward camp.'),
  tree('pine-south-1', 'Verge Pine', -20, -28, 'A pine standing off the Thunderpath verge, bark stained by monster fumes.'),
  tree('pine-south-2', 'Verge Pine', -8, -34, 'Thin pines screen the camp paths from the Thunderpath.'),
  tree('pine-south-3', 'Verge Pine', 24, -34, 'A dark pine east of the Burnt Sycamore on the way to the border.'),
  tree('pine-south-4', 'Shadow Pine', 6, -16, 'A pine on the main path between camp and the Burnt Sycamore.'),
  tree('pine-southeast-1', 'Shadow Pine', 34, -20, 'The southeastern pines grow sparse where the ground turns stony.'),
  tree('pine-northeast-1', 'Carrion Pine', 40, 18, 'A scraggly pine within scent of Carrionplace, avoided by most patrols.'),
  tree('tangle-oak', 'Tangle Oak', -28, -32, 'A rare crooked oak snarled with ivy near the Fourtrees path.', 'default'),

  // A rare dry basking stone in the wet territory.
  createLandObject('sun-stone', 'sunning-stone', 'Dry Stone', 20, 3, 1.7, 'A rare dry stone where a cat can warm cold paws after marsh patrols — lizards bask here too.'),

  // Herb patches.
  createHerbPatch('dock-mire', 'Dock Mire', -28, 20, 1.1, 'dock', 'Broad dock leaves cluster on a hummock above the western mire.'),
  createHerbPatch('horsetail-pool', 'Horsetail Bank', -11.5, -16.5, 1.1, 'horsetail', 'Horsetail crowds the seep-line beside the Blackwater Pool.'),
  createHerbPatch('comfrey-shade', 'Comfrey Shade', 13, 13, 1.1, 'comfrey', 'Comfrey grows in the cool shade below the east rim of camp.'),
  createHerbPatch('nettle-bank', 'Nettle Bank', 26, -16, 1.1, 'nettle', 'A rough bank of nettles along the eastern hunting lane.'),
  createHerbPatch('burdock-cache', 'Burdock Hollow', -32, -24, 1.1, 'burdock-root', 'Thick burdock roots grow near the Fourtrees path — first remedy for rat bites from Carrionplace.'),
]

const SHADOW_INITIAL_PREY = [
  createLandPrey('frog-mire', 'frog', 'Mire Frog', -22.5, 9.5, 1.2),
  createLandPrey('frog-blackwater', 'frog', 'Blackwater Frog', -12.5, -18, 2.1),
  createLandPrey('frog-camp-pool', 'frog', 'Camp Pool Frog', 11.5, -3.5, 2.9),
  createLandPrey('frog-stream', 'frog', 'Stream Frog', -1, 22, 3.6),
  createLandPrey('lizard-verge', 'lizard', 'Verge Lizard', 10, -36, 4.4),
  createLandPrey('lizard-carrion', 'lizard', 'Fence Lizard', 34, 29, 5.1),
  createLandPrey('lizard-drystone', 'lizard', 'Dry Stone Lizard', 20.5, 4.5, 5.8),
  createLandPrey('mouse-pine', 'mouse', 'Pine Mouse', -18, -26, 6.4),
  createLandPrey('mouse-camp', 'mouse', 'Needle Mouse', -6, 9, 7.2),
  createLandPrey('mouse-carrion', 'mouse', 'Rat-Run Mouse', 31, 38, 7.9),
  createLandPrey('shrew-marsh', 'shrew', 'Marsh Shrew', -30, 4, 8.5),
  createLandPrey('shrew-needle', 'shrew', 'Needle Shrew', 16, 20, 9.2),
  createLandPrey('bird-pine', 'bird', 'Crow', 11, 31, 9.9),
  createLandPrey('bird-verge', 'bird', 'Magpie', -24, -36, 10.6),
]

const createCampEventTargetPosition = (): Vector3Like => {
  const angle = Math.random() * Math.PI * 2
  const radius = Math.sqrt(Math.random()) * scaleLayoutDistance(8.2)
  const x = SHADOWCLAN_CAMP_CENTER.x + Math.cos(angle) * radius
  const z = SHADOWCLAN_CAMP_CENTER.z + Math.sin(angle) * radius
  return {
    x,
    y: getShadowClanSurfaceHeight(x, z),
    z,
  }
}

const createPredatorEntryPosition = (): Vector3Like => {
  const anchor = SHADOWCLAN_PREDATOR_ENTRY_POINTS[Math.floor(Math.random() * SHADOWCLAN_PREDATOR_ENTRY_POINTS.length)]
  return {
    x: anchor.x,
    y: getShadowClanSurfaceHeight(anchor.x, anchor.z),
    z: anchor.z,
  }
}

export const shadowClanWorld: ClanWorldProvider = {
  clanId: 'shadow',
  layout: {
    campRadius: CAMP_RADIUS,
    createCampObjects: () => structuredClone(SHADOW_CAMP_OBJECTS),
    createInitialPrey: () => structuredClone(SHADOW_INITIAL_PREY),
    createFallenMarkerAnchors: () => structuredClone(SHADOW_FALLEN_MARKER_ANCHORS),
  },
  terrain: {
    topRadius: SHADOWCLAN_TOP_RADIUS,
    bottomRadius: SHADOWCLAN_BOTTOM_RADIUS,
    topInset: SHADOWCLAN_TOP_INSET,
    topCapOffset: SHADOWCLAN_TOP_CAP_OFFSET,
    worldBaseColor: 0x322e25,
    worldBaseY: LAND_SURFACE_Y - 1.72,
    renderWaterPlane: false,
    renderBaseTerrainShell: false,
    renderTerrainCap: false,
    renderShorelineBank: false,
    renderShorelineLap: false,
    proceduralVegetationStyle: 'forest',
    stripLandforms: [SHADOWCLAN_TERRAIN_LANDFORM],
    waterFeatures: SHADOWCLAN_WATER_FEATURES,
    getEdgeRadius: shadowClanEdgeRadius,
    getSurfaceHeight: getShadowClanSurfaceHeight,
    isPointInWater: isPointInShadowClanWater,
    isPointInFishWater: isPointInShadowClanFishWater,
    projectPointToWaterEdge: projectPointToShadowClanWaterEdge,
    projectPointToFishWaterBand: projectPointToShadowClanFishWaterBand,
    clampPointToPlayableArea: clampShadowClanPointToPlayableArea,
    getTraversalWaypoint: getShadowClanTraversalWaypoint,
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
      focus: { x: SHADOWCLAN_CAMP_CENTER.x, y: 0.8, z: SHADOWCLAN_CAMP_CENTER.z - scaleLayoutDistance(2.4) },
    },
  },
  spawn: {
    createPredatorEventTargetPosition: () => createCampEventTargetPosition(),
    createVisitorEventTargetPosition: () => ({
      x: SHADOWCLAN_VISITOR_APPROACH_POINT.x,
      y: getShadowClanSurfaceHeight(SHADOWCLAN_VISITOR_APPROACH_POINT.x, SHADOWCLAN_VISITOR_APPROACH_POINT.z),
      z: SHADOWCLAN_VISITOR_APPROACH_POINT.z,
    }),
    createPredatorEntryPosition: () => createPredatorEntryPosition(),
  },
}