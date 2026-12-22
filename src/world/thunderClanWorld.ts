import type { MarkerVariant, TreeVariant, Vector3Like, WorldObject } from '../types'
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
  THUNDERCLAN_AUTHORING_FLIP,
  THUNDERCLAN_BOTTOM_RADIUS,
  THUNDERCLAN_CAMP_CENTER,
  THUNDERCLAN_CAMP_NORTH_SHIFT_UNITS,
  THUNDERCLAN_CAMP_RADIUS,
  THUNDERCLAN_CLIFF_WALLS,
  THUNDERCLAN_PREDATOR_ENTRY_POINTS,
  THUNDERCLAN_TERRAIN_LANDFORM,
  THUNDERCLAN_TOP_CAP_OFFSET,
  THUNDERCLAN_TOP_INSET,
  THUNDERCLAN_TOP_RADIUS,
  THUNDERCLAN_VISITOR_APPROACH_POINT,
  THUNDERCLAN_WATER_FEATURES,
  THUNDERCLAN_WORLD_SCALE,
  clampThunderClanPointToPlayableArea,
  getThunderClanSurfaceHeight,
  getThunderClanTraversalWaypoint,
  isPointInThunderClanFishWater,
  isPointInThunderClanWater,
  projectPointToThunderClanFishWaterBand,
  projectPointToThunderClanWaterEdge,
  thunderClanEdgeRadius,
} from './thunderClanTerrain'

const CAMP_RADIUS = THUNDERCLAN_CAMP_RADIUS

const THUNDER_OBJECT_LAYOUT_PASSES = 18
const THUNDER_IMMOBILE_OBJECT_KINDS = new Set<WorldObject['kind']>(['water', 'reed-marker'])

const scaleLayoutDistance = (value: number): number => baseScaleLayoutDistance(value * THUNDERCLAN_WORLD_SCALE)

// Positions are authored with +x toward the river and +z toward the Thunderpath, then turned half a circle into
// world space (see THUNDERCLAN_AUTHORING_FLIP in thunderClanTerrain.ts). Radii use the plain world scale.
const POSITION_SCALE = THUNDERCLAN_WORLD_SCALE * THUNDERCLAN_AUTHORING_FLIP

const createLandObject = (
  id: string,
  kind: WorldObject['kind'],
  label: string,
  x: number,
  z: number,
  radius: number,
  description: string,
  options: { treeVariant?: TreeVariant; markerVariant?: MarkerVariant } = {},
): WorldObject => baseCreateLandObject(id, kind, label, x * POSITION_SCALE, z * POSITION_SCALE, radius * THUNDERCLAN_WORLD_SCALE, description, options)

const createWaterObject = (id: string, label: string, x: number, z: number, radius: number, description: string): WorldObject =>
  baseCreateWaterObject(id, label, x * POSITION_SCALE, z * POSITION_SCALE, radius * THUNDERCLAN_WORLD_SCALE, description)

const createHerbPatch = (
  id: string,
  label: string,
  x: number,
  z: number,
  radius: number,
  herbType: Parameters<typeof baseCreateHerbPatch>[5],
  description: string,
): WorldObject => baseCreateHerbPatch(id, label, x * POSITION_SCALE, z * POSITION_SCALE, radius * THUNDERCLAN_WORLD_SCALE, herbType, description)

const createLandPrey = (id: string, kind: Parameters<typeof baseCreateLandPrey>[1], label: string, x: number, z: number, motionSeed: number) =>
  baseCreateLandPrey(id, kind, label, x * POSITION_SCALE, z * POSITION_SCALE, motionSeed)

const pointAt = (x: number, z: number): Vector3Like => ({
  x: scaleLayoutDistance(x) * THUNDERCLAN_AUTHORING_FLIP + 0,
  y: LAND_SURFACE_Y,
  z: scaleLayoutDistance(z) * THUNDERCLAN_AUTHORING_FLIP + 0,
})

const tree = (id: string, label: string, x: number, z: number, description: string, treeVariant: TreeVariant = 'default') =>
  createLandObject(id, 'tree', label, x, z, 1.8, description, { treeVariant })

const marker = (id: string, label: string, x: number, z: number, description: string, markerVariant: MarkerVariant = 'default') =>
  createLandObject(id, 'reed-marker', label, x, z, markerVariant === 'fence-line' ? 2.2 : 1.8, description, { markerVariant })

const campZ = (z: number): number => z + THUNDERCLAN_CAMP_NORTH_SHIFT_UNITS

const createCampLandObject = (
  id: string,
  kind: WorldObject['kind'],
  label: string,
  x: number,
  z: number,
  radius: number,
  description: string,
  options: { treeVariant?: TreeVariant; markerVariant?: MarkerVariant } = {},
): WorldObject => createLandObject(id, kind, label, x, campZ(z), radius, description, options)

const campMarker = (id: string, label: string, x: number, z: number, description: string, markerVariant: MarkerVariant = 'default') =>
  marker(id, label, x, campZ(z), description, markerVariant)

const getThunderObjectClearanceRadius = (object: WorldObject): number => {
  switch (object.kind) {
    case 'tree':
      return Math.max(1.1, object.radius * 0.6)
    case 'herb-patch':
      return Math.max(0.85, object.radius * 0.72)
    case 'lookout-rock':
    case 'sunning-stone':
      return Math.max(1, object.radius * 0.74)
    default:
      return Math.max(0.9, object.radius * 0.8)
  }
}

const normalizeThunderObjectLayout = (objects: WorldObject[]): WorldObject[] => {
  const normalized = structuredClone(objects)

  for (let pass = 0; pass < THUNDER_OBJECT_LAYOUT_PASSES; pass += 1) {
    let moved = false

    for (let leftIndex = 0; leftIndex < normalized.length; leftIndex += 1) {
      const left = normalized[leftIndex]
      for (let rightIndex = leftIndex + 1; rightIndex < normalized.length; rightIndex += 1) {
        const right = normalized[rightIndex]
        if (THUNDER_IMMOBILE_OBJECT_KINDS.has(left.kind) && THUNDER_IMMOBILE_OBJECT_KINDS.has(right.kind)) {
          continue
        }

        const dx = right.position.x - left.position.x
        const dz = right.position.z - left.position.z
        let distance = Math.hypot(dx, dz)
        const minDistance = getThunderObjectClearanceRadius(left) + getThunderObjectClearanceRadius(right)
        if (distance >= minDistance) {
          continue
        }

        if (distance < 0.0001) {
          distance = 1
        }

        const overlap = minDistance - distance
        const normalX = distance > 0.0001 ? dx / distance : leftIndex < rightIndex ? 1 : -1
        const normalZ = distance > 0.0001 ? dz / distance : 0
        const leftFixed = THUNDER_IMMOBILE_OBJECT_KINDS.has(left.kind)
        const rightFixed = THUNDER_IMMOBILE_OBJECT_KINDS.has(right.kind)
        const leftPush = leftFixed ? 0 : rightFixed ? overlap : overlap * 0.5
        const rightPush = rightFixed ? 0 : leftFixed ? overlap : overlap * 0.5

        if (leftPush > 0) {
          const clamped = clampThunderClanPointToPlayableArea(left.position.x - normalX * leftPush, left.position.z - normalZ * leftPush)
          left.position.x = clamped.x
          left.position.z = clamped.z
        }

        if (rightPush > 0) {
          const clamped = clampThunderClanPointToPlayableArea(right.position.x + normalX * rightPush, right.position.z + normalZ * rightPush)
          right.position.x = clamped.x
          right.position.z = clamped.z
        }

        moved = true
      }
    }

    if (!moved) {
      break
    }
  }

  return normalized
}

const groundedPointAt = (point: Vector3Like): Vector3Like => ({
  x: point.x,
  y: getThunderClanSurfaceHeight(point.x, point.z),
  z: point.z,
})

// The burial glade lies west of the ravine under the beeches, well away from the dens and the fresh-kill pile.
const THUNDER_FALLEN_MARKER_ANCHORS = [
  pointAt(-33, 10),
  pointAt(-30, 10.4),
  pointAt(-27, 10),
  pointAt(-24, 10.4),
  pointAt(-33, 13.2),
  pointAt(-30, 13.6),
  pointAt(-27, 13.2),
  pointAt(-24, 13.6),
].map(groundedPointAt)

const THUNDER_CAMP_OBJECTS = [
  // --- Water. Cats choose among the first few water sources, so the ones nearest camp are listed first. ---
  createWaterObject('camp-drinking-pool', 'Rain Pool', -5.2, -9.4, 2.2, 'Rainwater seeps down the ravine wall and collects in a sandy dip beside the gorse tunnel. It is shallow, cold, and close enough for elders and queens to reach.'),
  createWaterObject('stream-ford', 'Stream Ford', 0, -22.0, 1.9, 'The forest stream runs shallow over gravel just below the camp entrance. ThunderClan cats drink here and cross with a grimace and wet paws.'),
  createWaterObject('ravine-run', 'Hazel Bend', 21.6, -6.0, 1.9, 'The stream curls round the outside of the ravine under leaning hazel, clear enough to count the pebbles.'),
  createWaterObject('sunningrocks-stream', 'Stream Shelf', 22.6, 12.0, 2.0, 'A shallow run where water slips past roots before turning away below Sunningrocks.'),
  createWaterObject('snakerocks-pool', 'Adder Pond', 24.6, 23.2, 2.2, 'A dark, still pond under Snakerocks. Cats drink quickly here and keep one eye on the crevices.'),
  createWaterObject('upper-stream', 'Forest Stream', 36.6, 29.8, 2.0, 'The stream enters ThunderClan ground here, narrow and quick between mossy stones.'),
  createWaterObject('tallpines-run', 'Tallpines Run', -22.0, -18.6, 1.9, 'The stream slows as it nears the pines, brown with needles and smelling faintly of Twolegplace.'),
  createWaterObject('twoleg-runoff', 'Fence Pond', -34.8, -12.4, 2.3, 'The stream ends in a muddy pond near the fence line. The water tastes of rust and garden soil, so cats drink here only when they must.'),

  // --- The ravine camp ---
  createCampLandObject('highrock', 'lookout-rock', 'Highrock', 3.6, -6.4, 2.4, 'A smooth grey boulder at the head of the clearing. The leader calls the Clan together from the top of it.'),
  createCampLandObject('leader-den', 'nest', "Leader's Den", 7.4, -7.8, 1.8, 'A dry hollow worn into the base of Highrock by some long-gone stream, screened by a curtain of lichen.'),
  createCampLandObject('fresh-kill-pile', 'fresh-kill-pile', 'Fresh-kill Pile', -1.4, -1.2, 1.3, 'Patrols drop their catch here in the middle of the sandy clearing. Elders, queens, and kits are fed before anyone else eats.'),
  createCampLandObject('warrior-den-west', 'nest', "Warriors' Den", -7.5, 3.5, 2.5, 'A broad bush whose low branches roof a ring of moss nests. Senior warriors sleep nearest the middle where it is warmest.'),
  createCampLandObject('warrior-den-east', 'nest', "Warriors' Den Annex", 5.5, 4.0, 2.4, 'The newer side of the warriors\' den, where the youngest warriors have scraped out nests under the outer branches.'),
  createCampLandObject('apprentice-den', 'nest', "Apprentices' Den", -10.2, -3.2, 2.1, 'A patch of thick ferns beside the old tree stump. Apprentices sleep in a heap here and gossip long after moonhigh.'),
  createCampLandObject('camp-stump', 'log', 'Tree Stump', -7.0, -6.4, 1.3, 'A mossy stump outside the apprentices\' den. Apprentices eat here, and kits use it as a mountain to conquer.'),
  createCampLandObject('nursery-nest', 'nest', 'Nursery', -1.0, 9.0, 2.7, 'A bramble thicket woven so tightly that only a narrow gap lets a queen squeeze through. It is the best-defended den in camp.'),
  createCampLandObject('elders-den', 'nest', "Elders' Den", 9.5, 7.8, 2.2, 'Soft grass and moss in the shelter of a fallen tree, where the oldest cats doze and keep the Clan\'s stories.'),
  createCampLandObject('elders-fallen-tree', 'log', 'Fallen Tree', 12.2, 4.6, 1.5, 'A great trunk that came down in a storm many seasons ago. Its hollow side roofs the elders\' den.'),
  createCampLandObject('medicine-den', 'medicine-den', 'Medicine Den', 11.4, -1.4, 2.3, 'A fern tunnel opens onto a small clearing and a split rock. Herbs are stored in the cool crack, out of the damp.'),
  createCampLandObject('herb-cache', 'herb-cache', 'Herb Store', 8.4, 0.9, 1.2, 'Leaf-wrapped bundles laid out to dry at the mouth of the fern tunnel, sorted by what they cure.'),
  createCampLandObject('moss-bed', 'moss-pile', 'Moss Heap', -12.2, 2.6, 1.5, 'Fresh moss from the tree roots above the ravine is piled here to air before it goes into the nests.'),
  createCampLandObject('camp-dirtplace', 'dirtplace', 'Dirtplace', -16.5, -12.5, 1.5, 'A screened scrape beyond the ravine wall, downwind of the dens.'),
  campMarker('entrance-gorse-west', 'Gorse Tunnel', -3.4, -14.9, 'Gorse grows thick across the only easy way into the ravine. Cats flatten their ears and push through the tunnel worn into it.', 'bramble-wall'),
  campMarker('entrance-gorse-east', 'Gorse Tunnel', 3.4, -14.9, 'The far side of the gorse barrier. Tufts of fur on the thorns show how many pelts squeeze past each day.', 'bramble-wall'),
  campMarker('camp-bramble-west', 'Bramble Wall', -14.6, 0, 'Brambles grow thick along the foot of the eastern ravine side, where the sandy earth is always crumbling.', 'bramble-wall'),
  campMarker('camp-bramble-north', 'Bramble Wall', 2.6, 12.1, 'Ferns and brambles crowd the foot of the slope behind the nursery.', 'bramble-wall'),
  campMarker('camp-bramble-east', 'Bramble Wall', 14.8, 1.8, 'Thorn and bracken along the foot of the western side, a second barrier for anything that slides down.', 'bramble-wall'),
  campMarker('camp-bramble-northwest', 'Bramble Wall', -12.0, 7.4, 'A bank of bramble below the steep path, the scramble cats use when the gorse tunnel is the long way round.', 'bramble-wall'),
  campMarker('camp-bramble-southeast', 'Gorse Bank', 10.9, -8.7, 'Gorse spills down the slope behind Highrock, yellow-flowered in newleaf and sharp all year.', 'bramble-wall'),

  // --- Close woodland around the ravine ---
  tree('great-sycamore', 'Great Sycamore', 0, 20.6, 'A huge old sycamore above the ravine. Apprentices learn to climb on its lower branches and squirrels raid it all greenleaf.', 'sycamore'),
  tree('sycamore-lip', 'Sycamore Sapling', -6.2, 21, 'Seedlings of the Great Sycamore crowd together in its shade.', 'sycamore'),
  tree('maple-rise', 'Maple Rise', -4, 25, 'A maple on a low rise where leaf litter drifts deep and holds scent well.'),
  tree('fern-shade', 'Fern Shade', 7, 23, 'Low branches over a carpet of ferns. Prey feels safe here, which makes it good hunting.'),
  tree('oak-run', 'Oak Run', 16, 18.5, 'An oak at the head of a long run of roots, leaf mould, and mouse trails.'),
  tree('oak-watch', 'Rim Oak', -23, -3, 'A thick oak on the eastern lip of the ravine. A cat in its branches can see the whole camp.', 'oak-giant'),
  tree('beech-stand', 'Beech Stand', -18, 16, 'Beeches stand close here, and their fallen mast brings mice out in the evening.'),
  tree('beech-fringe', 'Beech Fringe', -24, 4, 'Smooth grey trunks and fern shade. The quiet glade beyond is where ThunderClan buries its dead.'),
  tree('west-hollow-oak', 'Hollow Oak', -22, -12.4, 'An old oak with a rotted heart. Something small is always rustling inside it.'),
  tree('northern-oak', 'Ford Oak', 4.5, -29, 'A heavy-limbed oak across the stream from camp. Dawn patrols gather beneath it.'),
  tree('slope-maple', 'Slope Maple', -17, -28, 'A maple leaning out over the path to the training hollow.'),
  tree('sun-birch', 'Sun Birch', 28, -12, 'Pale bark bright in one of the few open patches of ThunderClan ground.'),
  tree('forest-pine-west', 'Lone Pine', 13, -30, 'A single pine that seeded itself far from the Tallpines.', 'pine'),
  tree('forest-pine-south', 'Forest Pine', 19.5, 20.5, 'A pine among the oaks below Snakerocks.', 'pine'),
  createLandObject('sandy-hollow', 'training-hollow', 'Sandy Hollow', -8, -31, 2.6, 'A dip of soft red sand ringed by trees, a short run from camp. Mentors bring apprentices here to learn fighting moves without losing fur.'),

  // --- Owl Tree and Snakerocks, toward the Thunderpath ---
  tree('owl-tree', 'Owl Tree', 13.5, 27, 'A tall oak with a hollow halfway up where a tawny owl roosts. The ground beneath is littered with pellets, and prey here is wary.', 'oak-giant'),
  createLandObject('snakerocks-main', 'lookout-rock', 'Snakerocks', 24.8, 29.6, 2.2, 'A jumble of sun-warmed boulders riddled with holes. Adders shelter in them, so apprentices are told to stay clear.'),
  createLandObject('snakerocks-ridge', 'lookout-rock', 'Adder Ridge', 21.0, 33.2, 1.7, 'The broken upper ledge of Snakerocks, cracked by frost.'),
  createLandObject('snakerocks-log', 'log', 'Bleached Log', 16.6, 31.4, 1.4, 'A dry, barkless log near Snakerocks. Shed snakeskin sometimes catches on it.'),
  tree('north-ridge-oak', 'Ridge Oak', 3, 36, 'A broad oak on the rise before the ground drops toward the Thunderpath.', 'oak-giant'),
  createLandObject('north-watch-stone', 'lookout-rock', 'Watch Stone', 12, 38.5, 1.9, 'A rough stone where border patrols stop to listen for monsters on the Thunderpath.'),
  marker('thunderpath-verge-west', 'Thunderpath Verge', 6, 41.5, 'The trees end at a strip of oily grass. Beyond it lies the hard black Thunderpath, and beyond that, ShadowClan.'),
  marker('thunderpath-verge-east', 'Thunderpath Verge', 28, 40.5, 'The ground trembles here whenever a monster roars past. The stink clings to fur for the rest of the day.'),
  tree('high-cedar', 'High Cedar', 37, 37, 'A tall dark conifer above the place where the stream enters the territory.', 'pine'),
  createLandObject('ridge-fall-log', 'log', 'Ridgefall Log', 31, 35, 1.6, 'A narrow fallen trunk on the slope above Snakerocks.'),

  // --- Sunningrocks and the river border ---
  createLandObject('sunningrocks-main', 'sunning-stone', 'Sunningrocks', 31, 8, 2.5, 'Wide flat rocks that hold the sun\'s heat long after dusk. ThunderClan and RiverClan have both bled for them.'),
  createLandObject('sunningrocks-east', 'lookout-rock', 'Sunningrocks Shelf', 36.2, 11.4, 2.0, 'The highest slab, looking down the wooded bank toward the river and RiverClan scent markers.'),
  createLandObject('sunningrocks-south', 'sunning-stone', 'Sunningrocks Ledge', 29.4, 13.6, 1.8, 'A lower ledge whose cracks are full of voles and warm dust.'),
  tree('east-watch-pine', 'Border Pine', 43, 3, 'A pine near the river border, scent-marked on every patrol.', 'pine'),
  tree('southeast-oak', 'Riverside Oak', 33, -22, 'A heavy oak where the forest begins to slope down toward the river.', 'oak-giant'),
  tree('sun-slope-birch', 'Slope Birch', 27, -30, 'A birch on the open south-western slope.'),
  tree('east-run-beech', 'River Run Beech', 38, -32, 'Beech cover along the far south-western hunting run.'),

  // --- Tallpines, Treecut Place and the Twolegplace edge ---
  tree('tallpine-1', 'Tallpines', -28, -27, 'Straight pines in rows, with bare needle-covered ground between them. There is almost nowhere to hide.', 'pine'),
  tree('tallpine-2', 'Tallpines', -32.5, -23.5, 'The pines here are close enough to Twolegplace to carry a whiff of kittypet.', 'pine'),
  tree('tallpine-3', 'Tallpines', -35, -28.5, 'A pine scarred where a Twoleg monster scraped past it.', 'pine'),
  tree('tallpine-4', 'Tallpines', -26, -32, 'Wind hisses through the needles overhead even on still days.', 'pine'),
  tree('tallpine-5', 'Tallpines', -30.5, -35, 'Needles lie so thick here that pawsteps make no sound at all.', 'pine'),
  tree('tallpine-6', 'Tallpines', -37.5, -33, 'A pine at the edge of the cleared ground, sticky with sap.', 'pine'),
  tree('tallpine-7', 'Tallpines', -24, -24.5, 'A younger pine growing up between the older trunks.', 'pine'),
  tree('tallpine-8', 'Tallpines', -21.5, -29.5, 'The last pine before the oaks and undergrowth take over again.', 'pine'),
  createLandObject('treecut-place', 'log', 'Treecut Place', -42, -35, 2.4, 'Stumps, sawdust, and stacked trunks where Twolegs cut the pines. Silent now, but the ground is rutted by their monsters.'),
  createLandObject('southwest-fall-log', 'log', 'Cut Trunk', -35, -38.5, 1.6, 'A felled pine left to rot at the edge of the cleared ground.'),
  marker('twoleg-fence-line', 'Twolegplace Fence', -41, -17, 'Tall wooden fences mark the end of the forest. Kittypets sometimes sit on top and stare into the trees.', 'fence-line'),
  marker('twoleg-fence-north', 'Twolegplace Fence', -43, -9.5, 'A sagging stretch of fence with a gap underneath just wide enough for a cat.', 'fence-line'),
  marker('twoleg-fence-south', 'Twolegplace Fence', -39, -23.5, 'Fence posts lean where the pines come closest to the Twoleg nests.', 'fence-line'),
  createLandObject('old-badger-log', 'log', 'Old Badger Log', -42, -1, 1.7, 'A cracked trunk over an abandoned badger set. The smell has faded, mostly.'),
  tree('far-west-beech', 'Fringe Beech', -44, 6, 'A wind-bent beech near the eastern edge of the territory.'),

  // --- Toward Fourtrees ---
  marker('fourtrees-path', 'Fourtrees Path', 46, 24, 'A worn trail climbing toward the hollow of the four great oaks, where the Clans meet in truce under the full moon.'),
  tree('northwest-oak', 'Gathering Oak', 44, 19, 'An oak beside the Fourtrees trail. Cats on their way to a Gathering brush past it and leave fur on the bark.'),
  createLandObject('western-fall-log', 'log', 'Windfall Log', -39, 23, 1.8, 'A heavy trunk lying across the north-eastern hunting grounds.'),
  tree('far-sycamore', 'Young Sycamore', -30, 19, 'A sycamore spreading over the hunting trails north-east of camp.', 'sycamore'),
  tree('dock-birch', 'Dock Birch', -14, 34, 'A pale birch above a patch of damp ground where dock grows.'),

  // --- Southern fringe ---
  tree('south-ash-stand', 'Ash Stand', -22, -41, 'Ash saplings and bramble crowd the southern fringe.'),
  tree('south-beech-stand', 'South Beeches', -14, -40, 'Beech and fern thicken along the southern edge beyond the training hollow.'),
  createLandObject('south-ridge-stone', 'lookout-rock', 'South Stone', -3, -40, 1.8, 'A low stone hump that apprentices race to from the Sandy Hollow.'),
  tree('south-run-pine', 'South Run Pine', 18, -40, 'A pine at the end of the long southern hunting run.', 'pine'),
  tree('stormfall-oak', 'Stormfall Oak', -44, -41.5, 'A broad oak with one great limb torn off by lightning.', 'oak-giant'),

  // --- Herbs ---
  createHerbPatch('marigold-clearing', 'Marigold Clearing', 5, 16.6, 1.1, 'marigold', 'Marigold grows in a sunny gap just above the ravine, close at paw for treating scratches.'),
  createHerbPatch('catmint-bank', 'Catmint Patch', -38.5, -5.5, 1.2, 'catmint', 'Catmint has seeded itself out of a Twoleg garden and under the fence. Medicine cats guard the knowledge of it carefully.'),
  createHerbPatch('coltsfoot-shelf', 'Coltsfoot Bank', 26, -20, 1.1, 'coltsfoot', 'Coltsfoot on a bright bank above the stream.'),
  createHerbPatch('horsetail-run', 'Horsetail Run', 30.5, -2.5, 1.1, 'horsetail', 'Horsetail thrives in the damp ground between the stream and Sunningrocks.'),
  createHerbPatch('dock-fringe', 'Dock Fringe', -18, 23, 1.1, 'dock', 'Broad dock leaves along a muddy stretch of the northern trails.'),
]

const THUNDER_DEN_STYLES = {
  'leader-den': 'boulder-den',
  'warrior-den-west': 'bush-canopy',
  'warrior-den-east': 'bush-canopy',
  'apprentice-den': 'fern-hollow',
  'nursery-nest': 'bramble-thicket',
  'elders-den': 'fallen-tree',
  'medicine-den': 'rock-cleft',
} as const

const THUNDER_INITIAL_PREY = [
  createLandPrey('mouse-beech', 'mouse', 'Beech Mouse', -19.5, 11, 1.1),
  createLandPrey('mouse-fern-shade', 'mouse', 'Fern Mouse', 9.5, 26.5, 1.9),
  createLandPrey('mouse-sycamore', 'mouse', 'Sycamore Mouse', -2.4, 22.5, 2.6),
  createLandPrey('mouse-sun-slope', 'mouse', 'Sun Slope Mouse', 32, -15.5, 3.2),
  createLandPrey('mouse-twoleg-edge', 'mouse', 'Fence Mouse', -36.5, -25.5, 3.9),
  createLandPrey('mouse-owl-tree', 'mouse', 'Owl Tree Mouse', 9, 32, 4.1),
  createLandPrey('mouse-hollow-oak', 'mouse', 'Hollow Oak Mouse', -28, -4.5, 4.3),
  createLandPrey('mouse-ford-oak', 'mouse', 'Root Mouse', 8.5, -33, 4.7),
  createLandPrey('shrew-leaf-1', 'shrew', 'Leaf-Litter Shrew', -21.5, 19.5, 4.4),
  createLandPrey('shrew-sandy', 'shrew', 'Sandy Hollow Shrew', -12.5, -35, 5.2),
  createLandPrey('shrew-snake', 'shrew', 'Stone Shrew', 16, 35.5, 5.9),
  createLandPrey('shrew-sunningrocks', 'shrew', 'Sunningrocks Shrew', 34, 16.5, 6.1),
  createLandPrey('squirrel-sycamore', 'squirrel', 'Great Sycamore Squirrel', 3.4, 22, 6.6),
  createLandPrey('squirrel-owl', 'squirrel', 'Owl Tree Squirrel', 16.5, 24.5, 7.2),
  createLandPrey('squirrel-tallpines', 'squirrel', 'Tallpines Squirrel', -29.4, -30.6, 7.8),
  createLandPrey('squirrel-east', 'squirrel', 'Oak Run Squirrel', 16.8, 16.6, 8.3),
  createLandPrey('squirrel-fringe', 'squirrel', 'Beech Squirrel', -27, 22.5, 8.6),
  createLandPrey('bird-sycamore', 'bird', 'Thrush', -1, 29.5, 8.8),
  createLandPrey('bird-ravine-lip', 'bird', 'Sparrow', 16.5, -27, 9.4),
  createLandPrey('bird-west', 'bird', 'Starling', -33, 2, 9.7),
  createLandPrey('bird-sunningrocks', 'bird', 'Blackbird', 37, 19, 9.9),
  createLandPrey('bird-east', 'bird', 'Wood Pigeon', 35, -8, 10.0),
  createLandPrey('rabbit-sandy-run', 'rabbit', 'Forest Rabbit', -2.8, -35.5, 10.1),
  createLandPrey('rabbit-twoleg-edge', 'rabbit', 'Bramble Rabbit', -40.5, -28.5, 10.8),
  createLandPrey('rabbit-east', 'rabbit', 'Slope Rabbit', 30, -36, 11.3),
]

const createCampEventTargetPosition = (): Vector3Like => {
  const angle = Math.random() * Math.PI * 2
  const radius = Math.sqrt(Math.random()) * scaleLayoutDistance(8.8)
  const x = THUNDERCLAN_CAMP_CENTER.x + Math.cos(angle) * radius
  const z = THUNDERCLAN_CAMP_CENTER.z + Math.sin(angle) * radius
  return {
    x,
    y: getThunderClanSurfaceHeight(x, z),
    z,
  }
}

const createPredatorEntryPosition = (): Vector3Like => {
  const anchor = THUNDERCLAN_PREDATOR_ENTRY_POINTS[Math.floor(Math.random() * THUNDERCLAN_PREDATOR_ENTRY_POINTS.length)]
  return {
    x: anchor.x,
    y: getThunderClanSurfaceHeight(anchor.x, anchor.z),
    z: anchor.z,
  }
}

export const thunderClanWorld: ClanWorldProvider = {
  clanId: 'thunder',
  layout: {
    campRadius: CAMP_RADIUS,
    createCampObjects: () => applyDenStyles(normalizeThunderObjectLayout(THUNDER_CAMP_OBJECTS), THUNDER_DEN_STYLES),
    createInitialPrey: () => structuredClone(THUNDER_INITIAL_PREY),
    createFallenMarkerAnchors: () => structuredClone(THUNDER_FALLEN_MARKER_ANCHORS),
  },
  terrain: {
    topRadius: THUNDERCLAN_TOP_RADIUS,
    bottomRadius: THUNDERCLAN_BOTTOM_RADIUS,
    topInset: THUNDERCLAN_TOP_INSET,
    topCapOffset: THUNDERCLAN_TOP_CAP_OFFSET,
    worldBaseColor: 0x3f392d,
    worldBaseY: LAND_SURFACE_Y - 1.72,
    renderWaterPlane: false,
    renderBaseTerrainShell: false,
    renderTerrainCap: false,
    renderShorelineBank: false,
    renderShorelineLap: false,
    proceduralVegetationStyle: 'forest',
    stripLandforms: [THUNDERCLAN_TERRAIN_LANDFORM],
    waterFeatures: THUNDERCLAN_WATER_FEATURES,
    cliffWalls: THUNDERCLAN_CLIFF_WALLS,
    getEdgeRadius: thunderClanEdgeRadius,
    getSurfaceHeight: getThunderClanSurfaceHeight,
    isPointInWater: isPointInThunderClanWater,
    isPointInFishWater: isPointInThunderClanFishWater,
    projectPointToWaterEdge: projectPointToThunderClanWaterEdge,
    projectPointToFishWaterBand: projectPointToThunderClanFishWaterBand,
    clampPointToPlayableArea: clampThunderClanPointToPlayableArea,
    getTraversalWaypoint: getThunderClanTraversalWaypoint,
  },
  camera: {
    cameraDistancePadding: 6.2,
    focusClampInset: 2.4,
    minimumZoomRadiusPadding: 1.55,
    shadowExtentMultiplier: 1.72,
    waterSpanMultiplier: 3.5,
    initialCameraPose: {
      yaw: Math.PI / 4,
      pitch: 0.72,
      focus: { x: THUNDERCLAN_CAMP_CENTER.x, y: 0.8, z: THUNDERCLAN_CAMP_CENTER.z - scaleLayoutDistance(1.2) },
    },
  },
  spawn: {
    createPredatorEventTargetPosition: () => createCampEventTargetPosition(),
    createVisitorEventTargetPosition: () => ({
      x: THUNDERCLAN_VISITOR_APPROACH_POINT.x,
      y: getThunderClanSurfaceHeight(THUNDERCLAN_VISITOR_APPROACH_POINT.x, THUNDERCLAN_VISITOR_APPROACH_POINT.z),
      z: THUNDERCLAN_VISITOR_APPROACH_POINT.z,
    }),
    createPredatorEntryPosition: () => createPredatorEntryPosition(),
  },
}