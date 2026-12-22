import type { MarkerVariant, TreeVariant, Vector3Like, WorldObject, WorldObjectPhysics } from '../types'
import type { ClanWorldProvider } from './clanWorld'
import {
  applyDenStyles,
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
  WINDCLAN_GORGE_WALL,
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

// Physics overrides. Shared movement has no path-finding: a cat walks straight at
// its target and is only pushed radially out of solid objects, so two solid
// objects that sit close together form a pocket a cat can wedge into forever.
// WindClan's camp is open ground anyway - warriors sleep in bare scrapes under
// the sky - so nests are pass-through hollows, and moorland scrub keeps a solid
// core small enough that a cat always slides round it and can still reach any
// point (patrol waypoint, prey) that happens to fall beside it.
const OPEN_SCRAPE_PHYSICS: WorldObjectPhysics = { behavior: 'decoration', solidRadiusScale: 0 }
const SCRUB_PHYSICS: WorldObjectPhysics = { solidRadiusScale: 0.2 }
const TRUNK_PHYSICS: WorldObjectPhysics = { solidRadiusScale: 0.17 }
const MARKER_PHYSICS: WorldObjectPhysics = { behavior: 'decoration', solidRadiusScale: 0 }
const SMALL_STORE_PHYSICS: WorldObjectPhysics = { solidRadiusScale: 0.3 }

const withPhysics = (object: WorldObject, physics: WorldObjectPhysics): WorldObject => ({ ...object, physics })

const openNest = (id: string, label: string, x: number, z: number, radius: number, description: string) =>
  withPhysics(createLandObject(id, 'nest', label, x, z, radius, description), OPEN_SCRAPE_PHYSICS)

const gorse = (id: string, label: string, x: number, z: number, description: string, radius = 1.5) =>
  withPhysics(createLandObject(id, 'tree', label, x, z, radius, description, { treeVariant: 'gorse-bush' }), SCRUB_PHYSICS)

const heather = (id: string, label: string, x: number, z: number, description: string, radius = 1.3) =>
  withPhysics(createLandObject(id, 'tree', label, x, z, radius, description, { treeVariant: 'heather-clump' }), MARKER_PHYSICS)

const thorn = (id: string, label: string, x: number, z: number, description: string) =>
  withPhysics(createLandObject(id, 'tree', label, x, z, 1.6, description), TRUNK_PHYSICS)

const greatOak = (id: string, x: number, z: number, description: string) =>
  withPhysics(createLandObject(id, 'tree', 'Great Oak', x, z, 1.9, description, { treeVariant: 'oak-giant' }), TRUNK_PHYSICS)

const marker = (id: string, label: string, x: number, z: number, description: string, markerVariant: MarkerVariant = 'default') =>
  withPhysics(
    createLandObject(id, 'reed-marker', label, x, z, markerVariant === 'fence-line' ? 2.2 : 1.8, description, { markerVariant }),
    MARKER_PHYSICS,
  )

const groundedPointAt = (point: Vector3Like): Vector3Like => ({
  x: point.x,
  y: getWindClanSurfaceHeight(point.x, point.z),
  z: point.z,
})

// The Clan buries its dead on a quiet rise outside the gorse wall, south-east
// of camp, where the cairns can be seen from the Tallrock.
const WIND_FALLEN_MARKER_ANCHORS = [
  { x: 24.0, z: -17.0 },
  { x: 26.2, z: -17.4 },
  { x: 28.4, z: -17.8 },
  { x: 30.6, z: -18.2 },
  { x: 24.4, z: -19.2 },
  { x: 26.6, z: -19.6 },
  { x: 28.8, z: -20.0 },
  { x: 31.0, z: -20.4 },
  { x: 24.8, z: -21.4 },
  { x: 27.0, z: -21.8 },
  { x: 29.2, z: -22.2 },
  { x: 31.4, z: -22.6 },
].map(({ x, z }) =>
  groundedPointAt({ x: baseScaleLayoutDistance(x * WINDCLAN_WORLD_SCALE), y: LAND_SURFACE_Y, z: baseScaleLayoutDistance(z * WINDCLAN_WORLD_SCALE) }),
)

// Camp hollow geometry in layout units; must agree with windClanTerrain.ts
// (camp centre 6,-2; hollow radii 15 x 13; heather tunnel on the south-west rim).
const CAMP_CENTER_X = 6
const CAMP_CENTER_Z = -2
const HOLLOW_RADIUS_X = 15
const HOLLOW_RADIUS_Z = 13

// The rim grows in drifts, not a fence: gorse packs together behind the dens and thins to
// heather between them. Each entry is [bearing in degrees, distance from the camp centre
// (1 = foot of the slope), size]. 'anchor' bushes have a solid core; the rest fill out a
// drift and are pass-through, so close-set bushes never form a pocket a cat can wedge into.
// The gap around 225 degrees is the camp entrance and must stay clear.
type RimPlant = readonly [bearing: number, distance: number, size: number, anchor?: 'anchor']

const RIM_GORSE: readonly RimPlant[] = [
  // Around the elders' den.
  [3, 1.1, 2.1, 'anchor'],
  [9, 1.17, 1.6],
  [15, 1.08, 1.8],
  [20, 1.2, 2.2],
  [12, 1.29, 1.4],
  // Behind the leader's den, at the far end from the tunnel.
  [40, 1.15, 1.7],
  [46, 1.23, 2.2, 'anchor'],
  [52, 1.13, 1.5],
  [57, 1.24, 1.9],
  // The nursery thicket.
  [87, 1.1, 2.0, 'anchor'],
  [93, 1.18, 1.6],
  [99, 1.07, 2.1],
  [108, 1.12, 2.4],
  [114, 1.05, 1.7],
  [120, 1.16, 2.0, 'anchor'],
  [114, 1.27, 1.3],
  // The thin west rim.
  [146, 1.08, 1.9, 'anchor'],
  [152, 1.15, 1.6],
  [148, 1.27, 1.2],
  [181, 1.1, 2.0, 'anchor'],
  [190, 1.07, 1.5],
  [186, 1.27, 1.7],
  [198, 1.16, 1.3],
  // South of the tunnel.
  [250, 1.14, 1.8, 'anchor'],
  [256, 1.08, 1.5],
  [262, 1.18, 1.7],
  [285, 1.1, 2.0, 'anchor'],
  [290, 1.2, 1.4],
  // Over the medicine den.
  [304, 1.1, 1.6],
  [309, 1.2, 2.0],
  [315, 1.11, 2.4, 'anchor'],
  [321, 1.19, 1.8],
  [327, 1.09, 1.6],
  [316, 1.31, 1.4],
  [334, 1.2, 1.3],
]

const RIM_HEATHER: readonly RimPlant[] = [
  [68, 1.08, 1.4],
  [75, 1.22, 1.7],
  [137, 1.18, 1.3],
  [163, 1.1, 1.7],
  [171, 1.24, 1.3],
  [272, 1.17, 1.6],
  [346, 1.13, 1.6],
  [354, 1.27, 1.2],
]

const TUNNEL_HEATHER: readonly RimPlant[] = [
  [213, 1.02, 1.6],
  [214, 1.2, 1.9],
  [237, 1.02, 1.6],
  [236, 1.2, 1.9],
]

const rimPosition = (bearing: number, distance: number): { x: number; z: number } => {
  const angle = (bearing / 180) * Math.PI
  return {
    x: CAMP_CENTER_X + Math.cos(angle) * HOLLOW_RADIUS_X * distance,
    z: CAMP_CENTER_Z + Math.sin(angle) * HOLLOW_RADIUS_Z * distance,
  }
}

const GORSE_WALL_DESCRIPTIONS = [
  'Tough gorse crowding the rim of the hollow, the only wall WindClan has ever wanted.',
  'A dense drift of gorse, yellow with flower and bristling with thorns.',
  'Wind-clipped gorse that breaks the gusts before they reach the sleeping cats.',
  'Old gorse with stems as thick as a tail, woven tight by seasons of weather.',
] as const

const WIND_CAMP_RIM: WorldObject[] = [
  ...RIM_GORSE.map(([bearing, distance, size, anchor], index) => {
    const { x, z } = rimPosition(bearing, distance)
    const bush = gorse(`camp-gorse-${index}`, 'Gorse Wall', x, z, GORSE_WALL_DESCRIPTIONS[index % GORSE_WALL_DESCRIPTIONS.length], size)
    return anchor ? bush : withPhysics(bush, MARKER_PHYSICS)
  }),
  ...RIM_HEATHER.map(([bearing, distance, size], index) => {
    const { x, z } = rimPosition(bearing, distance)
    return heather(`camp-heather-${index}`, 'Rim Heather', x, z, 'Thick heather filling a gap in the gorse, springy enough to sleep on.', size)
  }),
  ...TUNNEL_HEATHER.map(([bearing, distance, size], index) => {
    const { x, z } = rimPosition(bearing, distance)
    return heather(`entrance-heather-${index}`, 'Heather Tunnel', x, z, 'One side of the heather tunnel into camp, its stems rubbed smooth by generations of passing pelts.', size)
  }),
]

const WIND_CAMP_OBJECTS: WorldObject[] = [
  // Camp hollow: a sandy dip in the open moor ringed by gorse and heather. The leader,
  // queens, kits, elders and sick have dens in or under the gorse; warriors sleep in the open.
  createLandObject('leader-rock', 'lookout-rock', 'Tallrock', 8, 2, 1.9, 'The tall granite boulder that stands over the sandy meeting ground. The leader climbs it to call WindClan together.'),
  createLandObject('leader-den', 'nest', "Leader's Den", 14.5, 6.8, 2.1, 'A den beneath a gorse bush at the far end of camp from the tunnel. In fair weather Tallstar leaves it empty and sleeps under the stars.'),
  openNest('warrior-nest-east', 'East Sleeping Place', 11.8, -5, 2.3, 'A patch of tall grass trodden into nests, where warriors sleep with nothing between them and the stars.'),
  openNest('warrior-nest-west', 'West Sleeping Place', -1.5, 0.5, 2.3, 'Warriors curl here nose to tail in the long grass, close to the rim where the wind drops.'),
  openNest('warrior-nest-south', 'South Sleeping Place', 7, -10, 2.2, 'Open-air nests lined with heather and scraps of sheep\'s wool. Moor cats would rather see the sky than a den roof.'),
  createLandObject('apprentice-den', 'nest', "Apprentices' Den", -4, -4.6, 2.2, 'A gap between two boulders with a gorse bush for a roof. The wind still finds its way in, and the apprentices complain about it.'),
  createLandObject('nursery-nest', 'nest', 'Nursery', 3.5, 7.5, 2.4, 'A snug den hollowed into the thickest gorse, in the lee of an old hawthorn, where queens and kits are kept out of the weather.'),
  createLandObject('elders-den', 'nest', "Elders' Den", 17, 0.5, 2.2, 'A den worked into the gorse that rings the hollow. Old bones have earned a roof.'),
  createLandObject('hunting-stones', 'sunning-stone', 'Hunting Stones', 12.6, -1.6, 1.2, 'Smooth, low stones close to the elders\' den. Kits stalk each other round them, and they hold the sun well.'),
  createLandObject('medicine-den', 'medicine-den', 'Medicine Den', 15.5, -8.5, 2.0, 'A small cave scooped out of the bank and screened by gorse, with a flat stone inside for crushing herbs.'),
  withPhysics(
    createLandObject('herb-cache', 'herb-cache', 'Herb Cache', 11.5, -11, 1.1, 'Dried herb bundles tucked beneath a lip of turf beside the medicine den.'),
    SMALL_STORE_PHYSICS,
  ),
  withPhysics(
    createLandObject('fresh-kill-pile', 'fresh-kill-pile', 'Fresh-kill Pile', 3.5, -3.5, 1.2, 'The shared prey heap on the open sand. More often than not there is a rabbit on top.'),
    SMALL_STORE_PHYSICS,
  ),
  createLandObject('camp-dirtplace', 'dirtplace', 'Dirtplace', -13, -9.5, 1.4, 'A screened scrape outside the gorse wall, downwind of the nests.'),
  createLandObject('camp-log', 'log', 'Windbreak Branch', 9.5, 8.5, 1.5, 'A bleached branch dragged up from Fourtrees seasons ago. Kits climb it; elders lean on it.'),
  withPhysics(
    createLandObject('moss-bed', 'moss-pile', 'Bedding Store', -4, 5, 1.3, 'Dry grass, heather tips and what little moss the moor offers, heaped ready for nests.'),
    SMALL_STORE_PHYSICS,
  ),
  ...WIND_CAMP_RIM,
  thorn('nursery-hawthorn', 'Nursery Hawthorn', 1.6, 13.8, 'The only tree in camp, a hawthorn leaning over the nursery gorse and taking the worst of the wind for it.'),
  marker('camp-scent-line', 'Camp Scent Line', -9, -16, 'The scent line a few fox-lengths outside the heather tunnel, renewed every dawn.'),

  // Territory landmarks (forest-territory WindClan).
  createLandObject('outlook-rock', 'lookout-rock', 'Outlook Rock', 30, 18, 2.4, 'A granite crag toward the edge of the moor, east of camp. Apprentices are set here to keep watch over the whole territory without letting their minds wander.'),
  createLandObject('sun-stone', 'sunning-stone', 'Sunning Slab', 35, 12, 1.7, 'A flat slab below Outlook Rock that holds the heat long after the sun has moved on.'),
  createLandObject('training-hollow', 'training-hollow', 'Sandy Dip', 22, -24, 2.2, 'A sheltered sandy dip where apprentices drill sprint starts, sharp turns and the hunting crouch.'),
  marker('badger-set', 'Abandoned Badger Set', -30, -15, 'A sandy hole half hidden by heather, on the way from camp to the river. Apprentices are brought here to learn what badger smells like, and rabbits like it too.'),
  marker('gorge-rim', 'Gorge Rim', -43, 3, 'The moor simply stops here. Far below, the river roars along the RiverClan border.'),
  marker('riverclan-border', 'RiverClan Border', -42, -14, 'Scent markers above the gorge path, where WindClan ground gives way to RiverClan reeds.'),
  marker('thunderclan-border', 'ThunderClan Border', -22, -36, 'The scent line on the slope down to Fourtrees. Beyond it the trees close in.'),
  marker('highstones-trail', 'Highstones Trail', -8, 38, 'The worn path over the rise toward Highstones and Mothermouth, travelled by every leader and medicine cat.'),
  marker('farm-fence-west', 'Farm Fence', -32, 35, 'A sagging Twoleg fence at the edge of the farmland. Barley and Ravenpaw live in the barn beyond, and share its mice with polite visitors.', 'fence-line'),
  marker('farm-fence-east', 'Farm Fence', -24, 37, 'More fence line around the Twoleg fields. The air here smells of sheep and dogs.', 'fence-line'),
  createLandObject('farm-log', 'log', 'Fence Timber', -28, 32, 1.6, 'Split Twoleg timber rotting in the grass by the fence.'),
  greatOak('fourtrees-oak-ne', -36, -31, 'One of the four great oaks of Fourtrees, where the Clans gather in truce at every full moon.'),
  greatOak('fourtrees-oak-nw', -42, -31, 'The second great oak, its crown loud with moor wind.'),
  greatOak('fourtrees-oak-se', -36, -37, 'The third great oak above the Gathering hollow.'),
  greatOak('fourtrees-oak-sw', -42, -37, 'The fourth great oak, roots gripping the slope of the hollow.'),
  marker('fourtrees-hollow', 'Fourtrees Hollow', -39, -34, 'The grassy hollow between the four oaks. No Clan owns it, and no cat may fight here under the full moon.'),

  // Gorse and heather across the open moor.
  gorse('moor-gorse-1', 'Gorse Clump', -18, 8, 'A wind-flattened clump of flowering gorse.'),
  gorse('moor-gorse-2', 'Gorse Clump', 18, 16, 'Gorse crouching low against the constant wind.'),
  gorse('moor-gorse-3', 'Gorse Clump', -4, -22, 'A dense gorse island in the open grass, riddled with rabbit runs.'),
  gorse('moor-gorse-4', 'Gorse Clump', 32, -6, 'Yellow-flowered gorse on the east slope.'),
  gorse('moor-gorse-5', 'Gorse Clump', -28, -6, 'A ragged gorse stand between camp and the gorge.'),
  gorse('moor-gorse-6', 'Gorse Clump', 12, -28, 'Gorse cover on the southern grass.'),
  gorse('moor-gorse-7', 'Gorse Clump', -34, 22, 'Gorse hunched beside the way to the farm fields.'),
  gorse('moor-gorse-8', 'Gorse Clump', 40, 10, 'Sparse gorse below Outlook Rock.'),
  gorse('moor-gorse-9', 'Gorse Clump', 26, 30, 'A thorny knot of gorse on the high northern grass.'),
  gorse('moor-gorse-10', 'Gorse Clump', -10, 30, 'Gorse leaning over the stream bank.'),
  heather('moor-heather-1', 'Heather Bank', -22, 10, 'Purple heather rolling down toward the stream.'),
  heather('moor-heather-2', 'Heather Bank', 10, 24, 'Deep heather where lapwings scrape their nests in newleaf.'),
  heather('moor-heather-3', 'Heather Bank', -30, 28, 'Heather banks climbing the farm-side rise.'),
  heather('moor-heather-4', 'Heather Bank', 24, 24, 'Wind-rippled heather on the high grass.'),
  heather('moor-heather-5', 'Heather Bank', 36, -14, 'A heather stand sheltering the eastern slope.'),
  heather('moor-heather-6', 'Heather Bank', -10, -30, 'Low heather running down toward the Fourtrees corner.'),
  heather('moor-heather-7', 'Heather Bank', 4, -36, 'Heather at the southern edge of the territory.'),
  heather('moor-heather-8', 'Heather Bank', -32, -18, 'Heather and tussock grass above the gorge path.'),
  heather('moor-heather-9', 'Heather Bank', 42, 0, 'Heather thinning out toward the eastern boundary.'),
  heather('moor-heather-10', 'Heather Bank', 28, -12, 'A heather bank on the slope above the sandy dip.'),
  heather('moor-heather-11', 'Heather Bank', -19, -5, 'Springy heather just beyond the camp scent line.'),
  heather('moor-heather-12', 'Heather Bank', 16, 34, 'Heather on the shoulder of the Highstones rise.'),
  heather('moor-heather-13', 'Heather Bank', 40, 26, 'A purple sweep of heather on the far north-east grass.'),
  heather('moor-heather-14', 'Heather Bank', -38, 14, 'Heather clinging to the lip of the gorge.'),
  thorn('wind-thorn', 'Wind-Bent Thorn', -36, 31, 'A lone hawthorn bent almost flat by seasons of moor wind.'),
  thorn('boundary-thorn', 'Boundary Thorn', 42, -30, 'A stunted thorn that marks the far eastern scent line.'),

  // Water. The moor has no river of its own: a spring, a thin stream and
  // whatever the rain leaves behind.
  createWaterObject('moor-spring', 'Moor Spring', 28, 6, 2.6, 'A clear spring that wells up just east of camp. It is the nearest drinking water and never quite freezes.'),
  createWaterObject('rain-hollow', 'Rain Hollow', 26, -32, 2.4, 'A shallow pool of gathered rainwater in the southern grass.'),
  createWaterObject('peat-pool', 'Peat Pool', -22, -12, 2.2, 'Dark, cold water standing in a peat hollow on the way to the gorge.'),
  createWaterObject('moor-stream-high', 'Moor Stream', 5, 34, 2.2, 'The stream chatters down off the Highstones rise, narrow enough for a warrior to clear in one leap.'),
  createWaterObject('moor-stream-bend', 'Stream Bend', -21, 16, 2.2, 'A slow bend where the banks are soft and stitched with rabbit tracks.'),
  createWaterObject('gorge-falls', 'Gorge Falls', -40, 10, 2.2, 'The stream slides over the rim here and is gone, falling to the river far below.'),

  // Herbs.
  createHerbPatch('coltsfoot-bank', 'Coltsfoot Bank', 25, 14, 1.1, 'coltsfoot', 'Coltsfoot in the sheltered bank below Outlook Rock.'),
  createHerbPatch('dock-bend', 'Dock Bend', -26, 20, 1.1, 'dock', 'Broad dock leaves in the damp ground by the stream bend.'),
  createHerbPatch('tansy-rise', 'Tansy Rise', 18, 38, 1.1, 'tansy', 'A dry stand of tansy catching the sun on the Highstones rise.'),
  createHerbPatch('nettle-corner', 'Nettle Corner', -24, -30, 1.1, 'nettle', 'Nettles massing in the corner toward Fourtrees.'),
  createHerbPatch('comfrey-hollow', 'Comfrey Hollow', 36, -26, 1.1, 'comfrey', 'Comfrey in a cool dip near the rain hollow.'),
  createHerbPatch('marigold-slope', 'Marigold Slope', 22, -14, 1.1, 'marigold', 'Marigold on a sun-facing slope a short run from the medicine den.'),
  createHerbPatch('horsetail-bank', 'Horsetail Bank', -4, 21, 1.1, 'horsetail', 'Horsetail in the boggy ground beside the stream.'),
  createHerbPatch('burdock-warren', 'Burdock Patch', -20, -20, 1.1, 'burdock-root', 'Burdock rooted in loose soil on the way to the old badger set. The root is the best remedy there is for rat bites.'),
]

// Prey homes sit clear of the stream, the pools, the camp hollow and the
// territory edge by more than each kind's roaming radius (see behaviorByKind in
// windClanContent.ts), so nothing can wander into water or off the moor.
const WIND_INITIAL_PREY = [
  createLandPrey('rabbit-heather', 'rabbit', 'Heather Rabbit', 17, 22, 1.5),
  createLandPrey('rabbit-gorge', 'rabbit', 'Gorge-Path Rabbit', -32, -3, 2.7),
  createLandPrey('rabbit-east-slope', 'rabbit', 'East-Slope Rabbit', 34, -9, 3.8),
  createLandPrey('rabbit-highstones', 'rabbit', 'Rise Rabbit', -15, 36, 4.6),
  createLandPrey('rabbit-warren-1', 'rabbit', 'Warren Rabbit', -25, -24, 5.3),
  createLandPrey('rabbit-warren-2', 'rabbit', 'Young Warren Rabbit', -10, -24, 6.1),
  createLandPrey('rabbit-boundary', 'rabbit', 'Boundary Rabbit', 39, -20, 6.7),
  createLandPrey('rabbit-south', 'rabbit', 'South-Grass Rabbit', 10, -25, 7.4),
  createLandPrey('rabbit-gorse', 'rabbit', 'Gorse Rabbit', -18, 4, 8.2),
  createLandPrey('rabbit-far-south', 'rabbit', 'Far-Grass Rabbit', 2, -33, 8.8),
  createLandPrey('rabbit-rain-hollow', 'rabbit', 'Hollow Rabbit', 36, -34, 9.5),
  createLandPrey('rabbit-farm', 'rabbit', 'Fence-Line Rabbit', -39, 26, 10.1),
  createLandPrey('rabbit-stream', 'rabbit', 'Stream-Bank Rabbit', -20, 28, 10.9),
  createLandPrey('rabbit-north', 'rabbit', 'High-Grass Rabbit', 23, 32, 11.6),
  createLandPrey('rabbit-northeast', 'rabbit', 'Outlook Rabbit', 37, 27, 12.2),
  createLandPrey('rabbit-east', 'rabbit', 'Dawn-Side Rabbit', 41, 3, 12.9),
  createLandPrey('hare-east', 'hare', 'Long-Stride Hare', 41, 18, 4.9),
  createLandPrey('hare-fourtrees', 'hare', 'Far-Slope Hare', -31, -27, 5.8),
  createLandPrey('hare-dawn', 'hare', 'Ridge Hare', 42, -9, 6.6),
  createLandPrey('hare-gorge', 'hare', 'Gorge-Side Hare', -39, -9, 7.3),
  createLandPrey('hare-south', 'hare', 'Lean Hare', 15, -33.5, 8.1),
  createLandPrey('hare-farm', 'hare', 'Fence-Field Hare', -29, 34, 8.9),
  createLandPrey('hare-north', 'hare', 'North-Rise Hare', 31, 34, 9.6),
  createLandPrey('hare-heather', 'hare', 'Heather Hare', -4, -35, 10.4),
  createLandPrey('bird-lapwing', 'bird', 'Lapwing', -7, 32, 6.4),
  createLandPrey('bird-lapwing-2', 'bird', 'Nesting Lapwing', 1, -24, 7.0),
  createLandPrey('bird-plover', 'bird', 'Golden Plover', 32, -19, 7.2),
  createLandPrey('bird-plover-2', 'bird', 'Plover', -28, -33, 7.7),
  createLandPrey('bird-grouse', 'bird', 'Grouse', -26, 3, 7.9),
  createLandPrey('bird-grouse-2', 'bird', 'Heather Grouse', 12, 29, 8.4),
  createLandPrey('bird-skylark', 'bird', 'Skylark', 36, -2, 9.0),
  createLandPrey('bird-curlew', 'bird', 'Curlew', -37, 20, 9.4),
  createLandPrey('bird-pipit', 'bird', 'Meadow Pipit', -13, -34, 9.8),
  createLandPrey('bird-wheatear', 'bird', 'Wheatear', 22, 13, 10.3),
  createLandPrey('mouse-tussock', 'mouse', 'Tussock Mouse', -16, -19, 8.6),
  createLandPrey('mouse-south', 'mouse', 'Grass Mouse', 16, -30, 9.3),
  createLandPrey('mouse-outlook', 'mouse', 'Rock Mouse', 38, 10, 9.9),
  createLandPrey('mouse-heather', 'mouse', 'Heather Mouse', -2, 16, 10.6),
  createLandPrey('mouse-gorge', 'mouse', 'Peat Mouse', -34, -14, 11.2),
  createLandPrey('mouse-stream', 'mouse', 'Bank Mouse', 6, 24, 11.8),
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

applyDenStyles(WIND_CAMP_OBJECTS, {
  'leader-den': 'gorse-den',
  'nursery-nest': 'gorse-den',
  'elders-den': 'gorse-den',
  'medicine-den': 'burrow',
  'apprentice-den': 'boulder-den',
  'warrior-nest-east': 'open-scrape',
  'warrior-nest-west': 'open-scrape',
  'warrior-nest-south': 'open-scrape',
})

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
    cliffWalls: [WINDCLAN_GORGE_WALL],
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
    northIsPositiveZ: true,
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