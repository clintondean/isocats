import type { DenStyle, MarkerVariant, TreeVariant, Vector3Like, WorldObject } from '../types'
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
  SHADOWCLAN_BOTTOM_RADIUS,
  SHADOWCLAN_CAMP_CENTER,
  SHADOWCLAN_CAMP_RADIUS,
  SHADOWCLAN_FORDS,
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

// Burial ground: a quiet rise under the pines west of the hollow, clear of the
// camp wall, the mire pool and every patrol ford.
const SHADOW_FALLEN_MARKER_ANCHORS = [
  pointAt(-30.0, -5.0),
  pointAt(-27.6, -5.4),
  pointAt(-25.2, -5.0),
  pointAt(-22.8, -5.4),
  pointAt(-30.0, -2.4),
  pointAt(-27.6, -2.0),
  pointAt(-25.2, -2.4),
  pointAt(-22.8, -2.0),
].map(groundedPointAt)

const SHADOW_CAMP_OBJECTS: WorldObject[] = [
  // Camp: a muddy clearing deep in the pines inside a wall of brambles, entered
  // through a thorn tunnel from the south. The Clanrock is at the far end.
  createLandObject('leader-rock', 'lookout-rock', 'Clanrock', -2, 10, 2.2, 'A smooth boulder blotched with lichen, at the far end of the clearing from the tunnel. The leader calls ShadowClan together from the top of it.'),
  createLandObject('leader-den', 'nest', "Leader's Den", 2.5, 12.5, 1.8, 'A dry scoop beneath the roots of the old oak behind the Clanrock, curtained with bramble, where the leader sleeps.'),
  tree('leader-oak', 'Old Oak', 4.4, 15.9, 'The one great oak in the hollow. Its roots arch over the leader\'s den and its trunk is scored with generations of claw marks.', 'default'),
  createLandObject('warrior-nest-west', 'nest', "Warriors' Den", -12, 8, 2.4, 'A wide, shallow dip under a huge bramble bush, bedded with moss and pine needles. Hardly any light gets in.'),
  createLandObject('warrior-nest-east', 'nest', 'Bramble Hollow', 5, 6.5, 2.3, 'A second sleeping dip under the same tangle of brambles, for warriors who like more room.'),
  createLandObject('warrior-nest-south', 'nest', 'Shadow Hollow', -7, 1.5, 2.3, 'A low bramble den near the thorn tunnel where the newest warriors sleep, first to hear anything at the entrance.'),
  createLandObject('apprentice-den', 'nest', "Apprentices' Den", -12, 0.5, 2.0, 'A shallow dip walled round with thorn stems woven so tightly that only a small gap is left to squeeze through.'),
  createLandObject('nursery-nest', 'nest', 'Nursery', -3.8, 15.4, 2.5, 'A deep hollow under a spreading thornbush, the best-hidden spot in camp, where queens sleep and kits are kept out of the wind.'),
  createLandObject('elders-den', 'nest', "Elders' Den", 8.6, 10.4, 2.1, 'The hollowed-out stump of a great tree, with branches pulled across the opening. New shoots grow from the broken rim.'),
  createLandObject('medicine-den', 'medicine-den', 'Medicine Den', 9, 2, 2.2, 'A small fern-screened clearing beside a boulder, a few steps from water, with soft fern nests for sick cats.'),
  createLandObject('herb-cache', 'herb-cache', 'Herb Cache', 5.5, -0.5, 1.1, 'Small holes dug in the driest earth and roofed with fern fronds, one for each kind of herb.'),
  createLandObject('fresh-kill-pile', 'fresh-kill-pile', 'Fresh-kill Pile', -1, 4.5, 1.3, 'Frogs, lizards, and dark-furred prey shared at the center of the hollow.'),
  createLandObject('camp-dirtplace', 'dirtplace', 'Dirtplace', -13, -2, 1.4, 'A screened dip behind the den line, downwind of the sleeping hollows.'),
  createLandObject('camp-stump', 'log', 'Rotting Stump', 2, 3, 1.2, 'A soft-rotted pine stump for scrambling on, with beetles under the loose bark.'),
  createLandObject('moss-bed', 'moss-pile', 'Moss Store', -8.8, 12.6, 1.4, 'Bedding moss gathered from the marsh edges and kept dry against the north wall.'),
  marker('entrance-thorn-west', 'Thorn Tunnel', -7, -7.5, 'The dark thorn tunnel that hides the camp hollow from the open pines.', 'bramble-wall'),
  marker('entrance-thorn-east', 'Thorn Tunnel', -1, -8, 'A dense curtain of thorn and bramble screening the only easy way into camp.', 'bramble-wall'),
  marker('camp-bramble-west', 'Bramble Wall', -19.5, 6, 'A thick bank of bramble knitted over the west rim of the hollow.', 'bramble-wall'),
  marker('camp-bramble-north', 'Bramble Wall', -4, 20, 'Brambles and low pine boughs close over the back of the hollow, keeping the nursery deep in shadow.', 'bramble-wall'),
  marker('camp-bramble-east', 'Bramble Wall', 13, 11, 'A wall of thorn built up along the east rim, thick enough to hide the hollow from the open pines.', 'bramble-wall'),

  // Water: the camp pool, the dark marsh pools, and the stream that drains
  // northeast below Carrionplace.
  createWaterObject('camp-seep-pool', 'Seep Pool', 1.5, -2.6, 1.9, 'Marsh water wells up through the peat at the low end of the hollow, cold and dark but clean enough to drink without leaving camp.'),
  createWaterObject('camp-drinking-pool', 'Tunnel Pool', 6, -15, 3.2, 'A dark, still pool a few fox-lengths beyond the thorn tunnel where patrols drink on their way home and frogs call at dusk.'),
  createWaterObject('mire-pool', 'Mire Pool', -24, 7.5, 3.4, 'A black-water pool in the western mire, ringed by reeds and sucking mud.'),
  createWaterObject('blackwater-pool', 'Blackwater Pool', -14, -20, 3.0, 'A cold peaty pool between camp and the Thunderpath where the marsh never quite dries.'),
  createWaterObject('carrionplace-runoff', 'Carrionplace Runoff', 30, 23, 3.0, 'A murky runoff pool below the Carrionplace fence. The water tastes sour and the Clan drinks elsewhere.'),
  createWaterObject('marsh-stream-west', 'Marsh Stream', -34, 15, 2.4, 'The slow dark stream slides in from the western bogs, barely whispering over peat.'),
  createWaterObject('marsh-stream-bend', 'Stream Bend', 4, 26, 2.3, 'A lazy bend where the marsh stream pools against pine roots north of camp.'),
  createWaterObject('carrion-run', 'Carrion Run', 36, 35, 2.4, 'The stream quickens past Carrionplace and slips away toward the river beyond the territory.'),

  // Southern border: the Thunderpath, with the small tunnel beneath it, and
  // the Burnt Sycamore training ground nearby.
  marker('thunderpath-verge-west', 'Thunderpath Verge', -16, -39, 'The acrid tang of the Thunderpath hangs over the southern border. ThunderClan territory lies beyond.'),
  marker('thunderpath-verge-east', 'Thunderpath Verge', 14, -38, 'Monsters roar past on the Thunderpath day and night, their stench soaking the verge grass.'),
  marker('thunderpath-tunnel', 'Thunderpath Tunnel', 0, -38.5, 'A low tunnel of pale stone under the Thunderpath. It is far safer than crossing above, and ShadowClan does not talk about it to other Clans.', 'fence-line'),
  tree('burnt-sycamore', 'Burnt Sycamore', 16, -28, 'What is left of a sycamore that lightning split long ago. Apprentices are brought here after dark to learn to hunt without light.', 'sycamore'),
  createLandObject('training-hollow', 'training-hollow', 'Training Clearing', 22, -23, 2.6, 'A needle-floored clearing by the Burnt Sycamore where apprentices practice night stalking and silent footwork.'),

  // Northeast: Carrionplace, the rat-haunted Twoleg dump behind its fence.
  marker('carrionplace-fence-west', 'Carrionplace Fence', 27, 34, 'A sagging Twoleg fence marks the edge of Carrionplace. Rat scent and rot drift through the wire.', 'fence-line'),
  marker('carrionplace-fence-east', 'Carrionplace Fence', 39, 31, 'The metal mesh has lifted off the ground here, leaving a gap a cat can squeeze under. Only hungry patrols use it.', 'fence-line'),
  { ...createLandObject('carrionplace-mound', 'lookout-rock', 'Carrionplace Mound', 33, 37, 2.3, 'A stinking heap of Twoleg rubbish riddled with rat holes. There is food here when the marsh is frozen, and sickness all year round.'), rockVariant: 'rubbish-heap' },
  createLandObject('carrion-heap-log', 'log', 'Carrion Timber', 28, 28.5, 1.7, 'Half-rotted Twoleg timber dumped outside the fence, reeking of crow-food and rats.'),

  marker('carrionplace-fence-north', 'Carrionplace Fence', 37.5, 40.2, 'Twoleg mesh, taller than any cat can jump, rattling whenever the wind gets up.', 'fence-line'),
  { ...createLandObject('carrionplace-heap-small', 'lookout-rock', 'Rubbish Heap', 29.5, 37, 1.6, 'A smaller, newer heap spilling out from Carrionplace. Something is always rustling inside it.'), rockVariant: 'rubbish-heap' },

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
  tree('pine-south-4', 'Shadow Pine', 13, -20, 'A pine on the main path between camp and the Burnt Sycamore.'),
  tree('pine-southeast-1', 'Shadow Pine', 34, -20, 'The southeastern pines grow sparse where the ground turns stony.'),
  tree('pine-northeast-1', 'Carrion Pine', 40, 18, 'A scraggly pine within scent of Carrionplace, avoided by most patrols.'),
  tree('tangle-oak', 'Tangle Oak', -28, -32, 'A rare crooked oak snarled with ivy near the Fourtrees path.', 'default'),

  // A rare dry basking stone in the wet territory.
  createLandObject('sun-stone', 'sunning-stone', 'Dry Stone', 20, 3, 1.7, 'A rare dry stone where a cat can warm cold paws after marsh patrols — lizards bask here too.'),

  // Herb patches.
  createHerbPatch('dock-mire', 'Dock Mire', -28, 20, 1.1, 'dock', 'Broad dock leaves cluster on a hummock above the western mire.'),
  createHerbPatch('horsetail-pool', 'Horsetail Bank', -11.5, -16.5, 1.1, 'horsetail', 'Horsetail crowds the seep-line beside the Blackwater Pool.'),
  createHerbPatch('comfrey-shade', 'Comfrey Shade', 18, 14.5, 1.1, 'comfrey', 'Comfrey grows in the cool shade of the pines east of camp.'),
  createHerbPatch('nettle-bank', 'Nettle Bank', 26, -16, 1.1, 'nettle', 'A rough bank of nettles along the eastern hunting lane.'),
  createHerbPatch('burdock-cache', 'Burdock Hollow', -32, -24, 1.1, 'burdock-root', 'Thick burdock roots grow near the Fourtrees path — first remedy for rat bites from Carrionplace.'),
]

// Bramble thickets and close-set pines ring the rim of the hollow so the camp
// reads as hidden; the gap to the south is the thorn tunnel.
const SHADOW_RIM_BRAMBLE_ANGLES = [40, 122, 150, 207, 240, 300, 328] as const
// [angle in degrees, distance as a multiple of the hollow radius]. The north
// side is pulled in because the marsh stream runs close behind the camp.
const SHADOW_RIM_PINES = [[30, 1.38], [56, 1.2], [135, 1.2], [164, 1.38], [198, 1.38], [248, 1.38], [312, 1.38], [344, 1.38]] as const
const rimPoint = (angleDegrees: number, rimScale: number): { x: number; z: number } => {
  const angle = (angleDegrees * Math.PI) / 180
  return { x: -4 + Math.cos(angle) * 15 * rimScale, z: 6 + Math.sin(angle) * 12.5 * rimScale }
}

const SHADOW_RIM_OBJECTS: WorldObject[] = [
  ...SHADOW_RIM_BRAMBLE_ANGLES.map((angle, index) => {
    const { x, z } = rimPoint(angle, 1.06)
    return marker(`camp-bramble-rim-${index}`, 'Bramble Thicket', x, z, 'Tangled bramble knitted along the rim of the hollow. From outside, the camp is only a darker patch of undergrowth.', 'bramble-wall')
  }),
  ...SHADOW_RIM_PINES.map(([angle, rimScale], index) => {
    const { x, z } = rimPoint(angle, rimScale)
    return tree(`rim-pine-${index}`, 'Rim Pine', x, z, 'A pine crowding the edge of the hollow, its low boughs keeping the camp in shade all day.')
  }),
]

const SHADOW_FORD_LABELS = ['Mire Ford', 'Pine Ford', 'Carrion Ford'] as const

const SHADOW_FORD_OBJECTS: WorldObject[] = SHADOWCLAN_FORDS.flatMap((ford, fordIndex) =>
  [-1, 0, 1].map((step): WorldObject => {
    const x = ford.center.x + ford.normal.x * step * scaleLayoutDistance(1.25)
    const z = ford.center.z + ford.normal.z * step * scaleLayoutDistance(1.25)
    return {
      id: `ford-${fordIndex}-stone-${step + 1}`,
      kind: 'stepping-stone',
      label: SHADOW_FORD_LABELS[fordIndex],
      description: 'Flat stones bedded in gravel where the marsh stream runs shallow. ShadowClan patrols cross here rather than wade the peat-dark channel.',
      position: { x, y: LAND_SURFACE_Y, z },
      radius: scaleLayoutDistance(0.95),
    }
  }),
)

const SHADOW_INITIAL_PREY = [
  // Rats never stray far from the rubbish heaps of Carrionplace.
  createLandPrey('rat-heap', 'rat', 'Carrionplace Rat', 33.2, 39.4, 14.8),
  createLandPrey('rat-fence', 'rat', 'Fence Rat', 27.6, 38.4, 15.2),
  createLandPrey('rat-timber', 'rat', 'Timber Rat', 24.8, 25.6, 15.7),
  createLandPrey('rat-runoff', 'rat', 'Runoff Rat', 36.4, 25.6, 16.1),

  // Frogs: every pool and slow reach of the stream has its chorus.
  createLandPrey('frog-mire', 'frog', 'Mire Frog', -22.5, 6, 1.2),
  createLandPrey('frog-mire-2', 'frog', 'Reed Frog', -25.5, 9, 1.7),
  createLandPrey('frog-blackwater', 'frog', 'Blackwater Frog', -12.5, -18, 2.1),
  createLandPrey('frog-blackwater-2', 'frog', 'Marsh Toad', -17.8, -20.5, 2.5),
  createLandPrey('frog-camp-pool', 'frog', 'Tunnel Pool Frog', 7.5, -16.5, 2.9),
  createLandPrey('frog-camp-pool-2', 'frog', 'Dusk Frog', 4.5, -14, 3.3),
  createLandPrey('frog-stream', 'frog', 'Stream Frog', 3, 25, 3.6),
  createLandPrey('frog-stream-west', 'frog', 'Bog Toad', -33, 11.5, 4.0),
  createLandPrey('frog-runoff', 'frog', 'Runoff Frog', 29, 22, 4.3),
  createLandPrey('frog-carrion-run', 'frog', 'Sedge Frog', 35, 34, 4.7),

  // Lizards (and the small snakes ShadowClan also takes): dry stone, verge
  // gravel, sun-warmed timber.
  createLandPrey('lizard-verge', 'lizard', 'Verge Lizard', 10, -34, 4.4),
  createLandPrey('lizard-verge-west', 'lizard', 'Gravel Lizard', -10, -27, 4.9),
  createLandPrey('lizard-carrion', 'lizard', 'Fence Lizard', 38, 24, 5.1),
  createLandPrey('lizard-drystone', 'lizard', 'Dry Stone Lizard', 21.5, 5.5, 5.8),
  createLandPrey('lizard-sycamore', 'lizard', 'Bark Lizard', 13.5, -25.5, 6.1),
  createLandPrey('lizard-east', 'lizard', 'Needle Lizard', 33, -6, 6.6),
  createLandPrey('lizard-west', 'lizard', 'Hummock Lizard', -37, -14, 6.9),
  createLandPrey('lizard-timber', 'lizard', 'Timber Lizard', 22, 22, 7.3),

  // Mice and shrews under the pine roots and marsh grass.
  createLandPrey('mouse-pine', 'mouse', 'Pine Mouse', -22, -27, 6.4),
  createLandPrey('mouse-camp', 'mouse', 'Needle Mouse', -34, -1, 7.2),
  createLandPrey('mouse-carrion', 'mouse', 'Rat-Run Mouse', 40, 27, 7.9),
  createLandPrey('mouse-east', 'mouse', 'Root Mouse', 26, 12, 8.2),
  createLandPrey('mouse-south', 'mouse', 'Verge Mouse', 2, -26, 8.6),
  createLandPrey('mouse-north', 'mouse', 'Bank Mouse', -14, 34, 9.0),
  createLandPrey('mouse-southeast', 'mouse', 'Stone Mouse', 36, -27, 9.4),
  createLandPrey('mouse-west', 'mouse', 'Sedge Mouse', -40, 6, 9.7),
  createLandPrey('mouse-oak', 'mouse', 'Ivy Mouse', -31, -30, 10.1),
  createLandPrey('shrew-marsh', 'shrew', 'Marsh Shrew', -31, 5, 8.5),
  createLandPrey('shrew-needle', 'shrew', 'Needle Shrew', 15, 19, 9.2),
  createLandPrey('shrew-south', 'shrew', 'Peat Shrew', -5, -22, 10.4),
  createLandPrey('shrew-east', 'shrew', 'Pine Shrew', 30, 2, 10.8),
  createLandPrey('shrew-north', 'shrew', 'Bog Shrew', -24, 27, 11.2),
  createLandPrey('shrew-far-west', 'shrew', 'Reed Shrew', -42, -22, 11.5),

  // Birds: marsh birds along the wet ground, crows and starlings by Carrionplace.
  createLandPrey('bird-pine', 'bird', 'Crow', 14, 37, 9.9),
  createLandPrey('bird-verge', 'bird', 'Magpie', -24, -33, 10.6),
  createLandPrey('bird-marsh', 'bird', 'Moorhen', -36, 25, 11.9),
  createLandPrey('bird-snipe', 'bird', 'Snipe', -29, -9, 12.3),
  createLandPrey('bird-starling', 'bird', 'Starling', 23.5, 37, 12.7),
  createLandPrey('bird-thrush', 'bird', 'Thrush', 12, -9, 13.1),
  createLandPrey('bird-wagtail', 'bird', 'Wagtail', 20, -14, 13.5),
  createLandPrey('bird-east', 'bird', 'Blackbird', 40, 8, 13.9),
  createLandPrey('bird-far-south', 'bird', 'Pigeon', 30, -34, 14.3),
]

// What each den is made of.
const SHADOW_DEN_STYLES = {
  'leader-den': 'root-hollow',
  'warrior-nest-west': 'bramble-thicket',
  'warrior-nest-east': 'bramble-thicket',
  'warrior-nest-south': 'bramble-thicket',
  'apprentice-den': 'bramble-thicket',
  'nursery-nest': 'bush-canopy',
  'elders-den': 'tree-stump',
  'medicine-den': 'fern-hollow',
} as const satisfies Record<string, DenStyle>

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
    createCampObjects: () => applyDenStyles(structuredClone([...SHADOW_CAMP_OBJECTS, ...SHADOW_RIM_OBJECTS, ...SHADOW_FORD_OBJECTS]), SHADOW_DEN_STYLES),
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
    northIsPositiveZ: true,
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