import type { MarkerVariant, PreyState, TreeVariant, Vector3Like, WorldObject } from '../types'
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
import { resolveWorldObjectPhysics } from './spatial'
import {
  SKYCLAN_BOTTOM_RADIUS,
  SKYCLAN_CAMP_CENTER,
  SKYCLAN_CAMP_RADIUS,
  SKYCLAN_CLIFF_TRAIL_POINTS,
  SKYCLAN_CLIFF_WALLS,
  SKYCLAN_PREDATOR_ENTRY_POINTS,
  SKYCLAN_RIVER_CROSSINGS,
  SKYCLAN_ROCKPILE_LAYOUT_POINT,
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
  isSkyClanLineOpen,
  isPointInSkyClanWater,
  projectPointToSkyClanFishWaterBand,
  projectPointToSkyClanWaterEdge,
  setSkyClanRouteObstacles,
  skyClanEdgeRadius,
} from './skyClanTerrain'

const CAMP_RADIUS = SKYCLAN_CAMP_RADIUS

// Layout coordinates in this file are authored with +x = east and +z = north.
// The engine treats -z as north, so the helpers below flip z as they build objects.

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
  baseCreateLandObject(id, kind, label, x * SKYCLAN_WORLD_SCALE, -z * SKYCLAN_WORLD_SCALE, radius * SKYCLAN_WORLD_SCALE, description, options)

const createWaterObject = (id: string, label: string, x: number, z: number, radius: number, description: string): WorldObject =>
  baseCreateWaterObject(id, label, x * SKYCLAN_WORLD_SCALE, -z * SKYCLAN_WORLD_SCALE, radius * SKYCLAN_WORLD_SCALE, description)

const createHerbPatch = (
  id: string,
  label: string,
  x: number,
  z: number,
  radius: number,
  herbType: Parameters<typeof baseCreateHerbPatch>[5],
  description: string,
): WorldObject =>
  baseCreateHerbPatch(id, label, x * SKYCLAN_WORLD_SCALE, -z * SKYCLAN_WORLD_SCALE, radius * SKYCLAN_WORLD_SCALE, herbType, description)

const createLandPrey = (id: string, kind: Parameters<typeof baseCreateLandPrey>[1], label: string, x: number, z: number, motionSeed: number) =>
  baseCreateLandPrey(id, kind, label, x * SKYCLAN_WORLD_SCALE, -z * SKYCLAN_WORLD_SCALE, motionSeed)

const tree = (id: string, label: string, x: number, z: number, description: string, variant?: TreeVariant) =>
  createLandObject(id, 'tree', label, x, z, 1.8, description, variant ? { treeVariant: variant } : {})

const marker = (id: string, label: string, x: number, z: number, description: string, markerVariant: MarkerVariant = 'default') =>
  createLandObject(id, 'reed-marker', label, x, z, markerVariant === 'fence-line' ? 2.2 : 1.8, description, { markerVariant })

const groundedPointAt = (point: Vector3Like): Vector3Like => ({
  x: point.x,
  y: getSkyClanSurfaceHeight(point.x, point.z),
  z: point.z,
})

// SkyClan lays its dead to rest on the open rim north of Skyrock, under the sky.
const SKY_FALLEN_MARKER_ANCHORS = [
  { x: 15.0, z: 17.0 },
  { x: 17.2, z: 17.3 },
  { x: 19.4, z: 17.6 },
  { x: 21.6, z: 17.9 },
  { x: 15.2, z: 19.6 },
  { x: 17.4, z: 19.9 },
  { x: 19.6, z: 20.2 },
  { x: 21.8, z: 20.5 },
].map(({ x, z }) =>
  groundedPointAt({ x: baseScaleLayoutDistance(x * SKYCLAN_WORLD_SCALE), y: LAND_SURFACE_Y, z: baseScaleLayoutDistance(-z * SKYCLAN_WORLD_SCALE) }),
)

// The Rockpile spans the spring, so cats step up onto it rather than stopping at its foot.
const rockpile: WorldObject = {
  ...createLandObject(
    'leader-rock',
    'lookout-rock',
    'Rockpile',
    SKYCLAN_ROCKPILE_LAYOUT_POINT.x,
    SKYCLAN_ROCKPILE_LAYOUT_POINT.z,
    3.4,
    'A heap of tumbled boulders against the cliff at the head of the gorge. The river comes out from under the rock wall and bubbles between the stones, and Leafstar calls the Clan together from the top.',
  ),
  physics: { interactionRadiusScale: 0.24, interactionPadding: 0.2 },
}

const createSteppingStones = (): WorldObject[] =>
  SKYCLAN_RIVER_CROSSINGS.filter((crossing) => crossing.id !== 'rockpile').flatMap((crossing) =>
    [0.26, 0.5, 0.74].map((blend, index): WorldObject => {
      const x = crossing.east.x + (crossing.west.x - crossing.east.x) * blend
      const z = crossing.east.z + (crossing.west.z - crossing.east.z) * blend
      return {
        id: `${crossing.id}-${index + 1}`,
        kind: 'stepping-stone',
        label: crossing.id === 'training-stones' ? 'Training Stones' : 'Lower Stepping Stones',
        description:
          crossing.id === 'training-stones'
            ? 'Flat-topped stones just upstream of the training strip. Apprentices are made to cross them at a run before they are trusted on the cliff trails.'
            : 'A broken line of stones where the gorge widens toward its mouth, the last dry crossing inside the border.',
        position: { x, y: LAND_SURFACE_Y, z },
        radius: 0.95,
      }
    }),
  )

const SKY_CAMP_OBJECTS = applyDenStyles([
  // Camp: the head of the gorge, where the floor widens into a sandy basin under the east cliff.
  // Dens are caves along the foot of the cliff, spaced so every one can be walked around.
  rockpile,
  // Listed first on purpose: the simulation homes newly joined cats in the first nest it finds,
  // and a newcomer belongs in the Daylight Hollow, not in the leader's den.
  // The hollow sits in the middle of camp on the way to the river, the dirtplace and
  // the apprentices' den, so it only blocks a small core and cats can brush past its rim.
  {
    ...createLandObject('warrior-nest-west', 'nest', 'Daylight Hollow', 0.0, 0.5, 2.2, 'A scoop of soft sand near the water where the daylight warriors rest between patrols before heading home at dusk.'),
    physics: { solidRadiusScale: 0.25 },
  },
  createLandObject('leader-den', 'nest', "Leafstar's Den", 4.5, 12.5, 2.0, 'A small cave a few tail-lengths up the cliff beside the Rockpile, floored with sand and a single mossy nest.'),
  createLandObject('medicine-den', 'medicine-den', "Echosong's Den", 10.0, 10.0, 2.0, 'The medicine cat\u2019s cave: a light outer chamber for patients and a cool inner hollow where herbs keep. A flat stone by the entrance catches the early sun.'),
  createLandObject('herb-cache', 'herb-cache', 'Herb Cache', 13.0, 7.0, 1.1, 'Cracks in the back wall of the medicine cave, each one packed with a different dried herb.'),
  createLandObject('nursery-nest', 'nest', 'Nursery', 14.0, 2.5, 2.4, 'The roomiest and most sheltered cave, low on the cliff so kits cannot tumble far. Queens line it thickly with moss and feathers.'),
  createLandObject('elders-den', 'nest', "Elders' Den", 13.0, -3.0, 2.2, 'A shallow cave that faces the afternoon sun, an easy climb for stiff legs.'),
  createLandObject('warrior-nest-east', 'nest', "Warriors' Cave", 9.0, -6.5, 2.3, 'The big cave where most of the warriors sleep, its mouth scuffed smooth by generations of paws.'),
  createLandObject('warrior-nest-south', 'nest', "Lower Warriors' Cave", 3.5, -7.8, 2.3, 'An overflow den scraped out under an overhang once the Clan outgrew a single warriors\u2019 cave.'),
  createLandObject('apprentice-den', 'nest', "Apprentices' Den", -2.2, -6.6, 2.2, 'A snug cave near the gorge trail, close enough to the training strip that no apprentice has an excuse for being late.'),
  createLandObject('fresh-kill-pile', 'fresh-kill-pile', 'Fresh-kill Pile', 4.5, 2.5, 1.2, 'The prey heap on the open sand in the middle of camp, where every patrol drops its catch.'),
  createLandObject('moss-bed', 'moss-pile', 'Moss Store', 9.5, 4.5, 1.3, 'Moss peeled from the damp rocks by the spring and spread out to dry for bedding.'),
  createLandObject('camp-log', 'log', 'Fallen Branch', 8.5, -1.5, 1.5, 'A bleached bough that came down off the rim in a storm. Half the Clan sharpens its claws on it.'),
  createLandObject('sun-stone', 'sunning-stone', 'Sunwarm Slab', 1.0, 6.5, 1.7, 'A flat slab below the Rockpile that soaks up heat all day and gives it back at dusk.'),
  createLandObject('camp-dirtplace', 'dirtplace', 'Dirtplace', -7.2, -9.0, 1.4, 'A sandy corner downstream of the dens, screened by a spur of rock.'),
  createLandObject('training-hollow', 'training-hollow', 'Training Strip', -11.5, -14.2, 2.4, 'A long stretch of soft sand on the gorge floor where mentors drill the high SkyClan leap and safe landings.'),
  createLandObject('whispering-cave', 'lookout-rock', 'Whispering Cave', -9.0, 13.3, 1.7, 'A dark gap among the tumbled rocks across the river. Inside it is bitterly cold, moss glows blue-green on the walls, and wind and dripping water sound like voices. Echosong comes here to listen for StarClan.'),

  // Territory landmarks.
  createLandObject('skyrock', 'lookout-rock', 'Skyrock', 19, 9, 2.4, 'A great flat rock jutting from the cliff edge above the dens, with a deep cleft to be jumped before a cat can stand on it. The Clan gathers here at full moon, and the old and the very young watch from the trail.'),
  marker('twoleg-fence-south', 'Twoleg Fence', 29, -36, 'A sagging wooden fence at the edge of Twolegplace. The daylight warriors come and go over it.', 'fence-line'),
  marker('twoleg-fence-east', 'Twoleg Fence', 39.5, -32, 'More leaning fence, its boards loose enough to rattle in the wind.', 'fence-line'),
  {
    ...createLandObject('abandoned-twoleg-nest', 'reed-marker', 'Old Twoleg Barn', 33, -26, 5.2, 'A derelict barn at the edge of Twolegplace. This is where the rats that destroyed the first gorge Clan had their nest, and where SkyClan beat them. A few still skulk under the boards.', { markerVariant: 'twoleg-barn' }),
    // Solid out to the walls; visitors stop just outside them.
    physics: { solidRadiusScale: 0.75, interactionRadiusScale: 0.86 },
  },
  { ...createLandObject('twoleg-dump', 'lookout-rock', 'Twoleg Rubbish Heap', 41.5, -19.5, 2.1, 'A reeking spill of Twoleg rubbish just inside the border. Rats breed in it, and a patrol comes by most days to keep their numbers down.'), rockVariant: 'rubbish-heap' },
  marker('gorge-mouth', 'Gorge Mouth', -33.5, -39, 'The scent line where the cliffs fall away and the river leaves SkyClan\u2019s care.'),
  marker('upstream-border', 'Scrubland Border', 22, 39, 'The northern scent line, where the trees thin into open scrub.'),

  // Woodland on the cliff tops. This is where SkyClan hunts.
  tree('rim-pine', 'Rim Pine', 24, 20, 'A tall pine set a little back from the cliff edge.', 'pine'),
  tree('tall-pine', 'Tall Pine', 32, 28, 'The tallest tree in the territory. Getting to the top is an unofficial test for new warriors.', 'pine'),
  tree('south-pine', 'South Pine', 12, -30, 'A wind-bent pine leaning over the lower gorge.', 'pine'),
  tree('great-sky-oak', 'Great Oak', 26, -6, 'A wide old oak with branches spaced just right for leaping between.', 'oak-giant'),
  tree('leaning-sycamore', 'Leaning Sycamore', 20, 33, 'A sycamore that grew sideways toward the light.', 'sycamore'),
  tree('gorge-sycamore', 'Fence Sycamore', 37, -16, 'A broad sycamore halfway between the cliffs and the Twoleg fence.', 'sycamore'),
  tree('rim-birch', 'Rim Birch', 29, 10, 'A pale birch on the open ground east of Skyrock.'),
  tree('beech-stand', 'Beech Stand', 17, -24, 'A clump of young beech, busy with squirrels when the mast falls.'),
  tree('scored-thorn', 'Wind-Scored Thorn', 35, 16, 'A thorn tree combed flat on one side by the wind off the gorge.'),
  tree('garden-apple', 'Garden Apple', 24.5, -26, 'An apple tree gone wild at the edge of the old Twoleg garden.'),
  tree('north-oak', 'Moonrise Oak', 9.5, 27.5, 'One of a pair of old oaks at the head of the gorge. At moonrise the moon seems to hang between their branches.', 'oak-giant'),
  tree('north-oak-west', 'Moonrise Oak', -3, 25, 'The second of the two old oaks above the head of the gorge, an easy first climb for apprentices.', 'oak-giant'),
  tree('hazel-thicket', 'Hazel Thicket', 40, 3, 'A dense tangle of hazel stems where mice run under the leaf litter.'),
  tree('east-beech', 'East Beech', 41, 25, 'A smooth-barked beech near the eastern scent line.'),
  tree('cliff-ash', 'Cliff Ash', 5, -21, 'An ash rooted right on the lip of the gorge, half its roots in the air.'),
  tree('high-elm', 'High Elm', -9, 27, 'A lone elm on the rise north-west of the Rockpile.'),
  tree('far-bank-oak', 'Far Bank Oak', -30, 20, 'A solitary oak on the plateau across the river.', 'oak-giant'),
  tree('west-rim-pine', 'West Rim Pine', -35, -10, 'A dark pine marking the far cliff top.', 'pine'),
  tree('bank-rowan', 'Rowan', -24, 33, 'A rowan heavy with berries that draw thrushes in leaf-fall.'),
  tree('west-birch', 'West Birch', -19, 9, 'A slim birch above the far wall of the gorge.'),
  tree('west-beech', 'West Beech', -40, 8, 'A spreading beech near the western scent line.'),

  // Water: the Clan drinks from the river but does not fish or swim in it.
  createWaterObject('river-rockpile', 'Rockpile Pool', -5, 6.5, 2.4, 'The calm pool just below the Rockpile, where the newly risen river is cold and clear. The camp drinks here.'),
  createWaterObject('gorge-river-camp', 'Camp Shallows', -9, -1, 2.4, 'A shallow gravel edge beside the gorge trail.'),
  createWaterObject('gorge-river-south', 'Lower Gorge River', -25, -21, 2.4, 'The river running quick and narrow between the lower cliffs.'),
  ...createSteppingStones(),

  // Herbs.
  createHerbPatch('twoleg-catmint', 'Garden Catmint', 36, -19.6, 1.2, 'catmint', 'Catmint run wild in the overgrown Twoleg garden. Echosong counts every stem.'),
  createHerbPatch('marigold-rim', 'Rim Marigold', 23, 14, 1.1, 'marigold', 'Marigold growing in full sun on the thin soil east of Skyrock.'),
  createHerbPatch('dock-shelf', 'Dock Shelf', 21, -13, 1.1, 'dock', 'Dock rooted in a soil-filled crack on the cliff top.'),
  createHerbPatch('burdock-hollow', 'Burdock Hollow', 28, 2, 1.1, 'burdock-root', 'Burdock in a dip of deeper earth. Its root is the Clan\u2019s first answer to rat bites.'),
  createHerbPatch('coltsfoot-ledge', 'Coltsfoot Ledge', 10, -35, 1.1, 'coltsfoot', 'Coltsfoot on a broad ledge above the lower gorge.'),
  createHerbPatch('horsetail-bank', 'Horsetail Bank', -9.0, -11.4, 1.1, 'horsetail', 'Horsetail in the damp sand at the foot of the cliff, near the training strip.'),
  createHerbPatch('tansy-rise', 'Tansy Rise', 9, 22.5, 1.1, 'tansy', 'Tansy on the sunny slope above the head of the gorge.'),
  createHerbPatch('comfrey-shade', 'Comfrey Shade', -15, 19, 1.1, 'comfrey', 'Comfrey in the cool ground under the far-bank trees.'),
  createHerbPatch('nettle-fence', 'Fence Nettles', 40, -9, 1.1, 'nettle', 'A bank of nettles along the path to the Twoleg fence.'),
  createHerbPatch('cobweb-overhang', 'Cobweb Overhang', 13, -16, 1.1, 'cobweb', 'A dry overhang on the gorge rim, thick with old spider webs.'),
], {
  'warrior-nest-west': 'open-scrape',
  'leader-den': 'sandstone-cave',
  'medicine-den': 'sandstone-cave',
  'nursery-nest': 'sandstone-cave',
  'elders-den': 'sandstone-cave',
  'warrior-nest-east': 'sandstone-cave',
  'warrior-nest-south': 'sandstone-cave',
  'apprentice-den': 'sandstone-cave',
})

type PreySeed = [id: string, label: string, x: number, z: number]

const BIRD_SEEDS: PreySeed[] = [
  ['bird-thrush', 'Thrush', 22, 25],
  ['bird-sparrow', 'Sparrow', 31, -12],
  ['bird-starling', 'Starling', 25, 31],
  ['bird-blackbird', 'Blackbird', 25, -1],
  ['bird-finch', 'Finch', 33, 8],
  ['bird-wren', 'Wren', 12, 26],
  ['bird-robin', 'Robin', 39, 20],
  ['bird-dove', 'Dove', 21, -19],
  ['bird-pigeon', 'Wood Pigeon', 34, 33],
  ['bird-chaffinch', 'Chaffinch', 0, 32],
  ['bird-magpie', 'Magpie', 41, -4],
  ['bird-garden-sparrow', 'Garden Sparrow', 24, -32],
  ['bird-rim-thrush', 'Rim Thrush', 8, -27],
  ['bird-far-starling', 'Far Bank Starling', -26, 25],
  ['bird-far-blackbird', 'Far Bank Blackbird', -34, 3],
  ['bird-rowan-thrush', 'Rowan Thrush', -19, 30],
]

const SQUIRREL_SEEDS: PreySeed[] = [
  ['squirrel-pine', 'Pine Squirrel', 27, 18],
  ['squirrel-oak', 'Oak Squirrel', 29, -4],
  ['squirrel-tall-pine', 'Tall Pine Squirrel', 35, 25],
  ['squirrel-north-oak', 'Moonrise Oak Squirrel', 12, 31],
  ['squirrel-sycamore', 'Sycamore Squirrel', 34, -15.5],
  ['squirrel-ash', 'Ash Squirrel', 8, -18],
  ['squirrel-far-oak', 'Far Bank Squirrel', -27, 17],
  ['squirrel-west-beech', 'West Beech Squirrel', -37, 11],
]

const MOUSE_SEEDS: PreySeed[] = [
  ['mouse-bracken', 'Bracken Mouse', 14, -29],
  ['mouse-wall', 'Fence Mouse', 33, -33.5],
  ['mouse-rim', 'Rim Mouse', 24, 5],
  ['mouse-hazel', 'Hazel Mouse', 42, 8],
  ['mouse-root', 'Root Mouse', 18, 22],
  ['mouse-scrub', 'Scrub Mouse', 28, 36],
  ['mouse-garden', 'Garden Mouse', 38.5, -27],
  ['mouse-ledge', 'Ledge Mouse', 20, -9],
  ['mouse-thorn', 'Thorn Mouse', 38, 13],
  ['mouse-tansy', 'Rise Mouse', 2, 25],
  ['mouse-south', 'South Rim Mouse', 2, -31],
  ['mouse-far-bank', 'Far Bank Mouse', -22, 14],
  ['mouse-west', 'West Rim Mouse', -39, -4],
  ['mouse-rowan', 'Rowan Mouse', -29, 31],
]

// Rats keep to the old barn and the rubbish heap at the edge of Twolegplace.
const RAT_SEEDS: PreySeed[] = [
  ['rat-barn', 'Barn Rat', 27.5, -20.5],
  ['rat-barn-boards', 'Barn Rat', 31, -18.5],
  ['rat-dump', 'Heap Rat', 40.5, -25],
  ['rat-dump-far', 'Heap Rat', 41.5, -15],
]

const SKY_INITIAL_PREY: PreyState[] = [
  ...BIRD_SEEDS.map(([id, label, x, z], index) => createLandPrey(id, 'bird', label, x, z, 0.9 + index * 0.7)),
  ...SQUIRREL_SEEDS.map(([id, label, x, z], index) => createLandPrey(id, 'squirrel', label, x, z, 1.3 + index * 0.8)),
  ...MOUSE_SEEDS.map(([id, label, x, z], index) => createLandPrey(id, 'mouse', label, x, z, 1.7 + index * 0.6)),
  ...RAT_SEEDS.map(([id, label, x, z], index) => createLandPrey(id, 'rat', label, x, z, 2.1 + index * 0.9)),
].map((prey) => {
  const y = getSkyClanSurfaceHeight(prey.position.x, prey.position.z)
  return { ...prey, position: { ...prey.position, y }, home: { ...prey.home, y } }
})

// Cats walk in straight lines and are only pushed radially out of solid objects, so
// the route finder is told where the dens, trees and rocks are and walks cats round them.
const CAT_BODY_RADIUS = 0.34
setSkyClanRouteObstacles(
  SKY_CAMP_OBJECTS.map((object) => ({ object, physics: resolveWorldObjectPhysics(object) }))
    .filter(({ physics }) => physics.behavior === 'blocking' && physics.solidRadius > 0)
    .map(({ object, physics }) => ({ x: object.position.x, z: object.position.z, radius: physics.solidRadius + CAT_BODY_RADIUS })),
)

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

// Raiders run at their target in a straight line, so they are started somewhere that line
// comes down a cliff trail or along the gorge floor instead of through solid rock.
const PREDATOR_APPROACH_DISTANCE = scaleLayoutDistance(15)
const createPredatorEntryPosition = (target: Vector3Like): Vector3Like => {
  const trailEntries = SKYCLAN_CLIFF_TRAIL_POINTS.flatMap((trail) =>
    [0.35, 0.5, 0.65].map((blend) => {
      const x = trail.foot.x + (trail.top.x - trail.foot.x) * blend - target.x
      const z = trail.foot.z + (trail.top.z - trail.foot.z) * blend - target.z
      const reach = (Math.hypot(x, z) + PREDATOR_APPROACH_DISTANCE) / Math.max(Math.hypot(x, z), 0.001)
      return { x: target.x + x * reach, z: target.z + z * reach }
    }),
  )
  const openEntries = [...trailEntries, ...SKYCLAN_PREDATOR_ENTRY_POINTS].filter((entry) => isSkyClanLineOpen(entry, target))
  const choices = openEntries.length > 0 ? openEntries : SKYCLAN_PREDATOR_ENTRY_POINTS
  return groundedPointAt({ ...choices[Math.floor(Math.random() * choices.length)], y: LAND_SURFACE_Y })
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
    cliffWalls: SKYCLAN_CLIFF_WALLS,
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
    createPredatorEntryPosition: (targetPosition) => createPredatorEntryPosition(targetPosition),
  },
}