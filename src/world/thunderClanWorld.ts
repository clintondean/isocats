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
  THUNDERCLAN_BOTTOM_RADIUS,
  THUNDERCLAN_CAMP_CENTER,
  THUNDERCLAN_CAMP_NORTH_SHIFT_UNITS,
  THUNDERCLAN_CAMP_RADIUS,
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

const createLandObject = (
  id: string,
  kind: WorldObject['kind'],
  label: string,
  x: number,
  z: number,
  radius: number,
  description: string,
  options: { treeVariant?: TreeVariant; markerVariant?: MarkerVariant } = {},
): WorldObject => baseCreateLandObject(id, kind, label, x * THUNDERCLAN_WORLD_SCALE, z * THUNDERCLAN_WORLD_SCALE, radius * THUNDERCLAN_WORLD_SCALE, description, options)

const createWaterObject = (id: string, label: string, x: number, z: number, radius: number, description: string): WorldObject =>
  baseCreateWaterObject(id, label, x * THUNDERCLAN_WORLD_SCALE, z * THUNDERCLAN_WORLD_SCALE, radius * THUNDERCLAN_WORLD_SCALE, description)

const createHerbPatch = (
  id: string,
  label: string,
  x: number,
  z: number,
  radius: number,
  herbType: Parameters<typeof baseCreateHerbPatch>[5],
  description: string,
): WorldObject => baseCreateHerbPatch(id, label, x * THUNDERCLAN_WORLD_SCALE, z * THUNDERCLAN_WORLD_SCALE, radius * THUNDERCLAN_WORLD_SCALE, herbType, description)

const createLandPrey = (id: string, kind: Parameters<typeof baseCreateLandPrey>[1], label: string, x: number, z: number, motionSeed: number) =>
  baseCreateLandPrey(id, kind, label, x * THUNDERCLAN_WORLD_SCALE, z * THUNDERCLAN_WORLD_SCALE, motionSeed)

const pointAt = (x: number, z: number): Vector3Like => ({ x: scaleLayoutDistance(x), y: LAND_SURFACE_Y, z: scaleLayoutDistance(z) })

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

const campPointAt = (x: number, z: number): Vector3Like => pointAt(x, campZ(z))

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

const THUNDER_FALLEN_MARKER_ANCHORS = [
  campPointAt(-15.8, -4.8),
  campPointAt(-12.8, -4.2),
  campPointAt(-9.8, -3.8),
  campPointAt(-6.8, -3.4),
  campPointAt(-15.0, -1.8),
  campPointAt(-12.0, -1.4),
  campPointAt(-9.0, -1.0),
  campPointAt(-6.0, -0.6),
].map(groundedPointAt)

const THUNDER_CAMP_OBJECTS = [
  createCampLandObject('highrock', 'lookout-rock', 'Highrock', 4.6, -2.4, 2.4, 'A tall boulder rising from the ravine floor where ThunderClan leaders call the Clan together.'),
  createCampLandObject('leader-den', 'nest', "Leader's Den", 8.4, -4.4, 1.8, 'A small hollow tucked beneath Highrock where the leader sleeps between ceremonies and patrol reports.'),
  createCampLandObject('warrior-den-west', 'nest', "Warriors' Brambles", -7.2, 8.6, 2.5, 'A woven bramble den warmed by moss, fern cover, and the scent of Clanmates sharing tongues after patrols.'),
  createCampLandObject('warrior-den-east', 'nest', 'Bramble Nest', 6.2, 8.2, 2.4, 'A second warrior sleeping hollow woven into thick brambles and rooted ferns.'),
  createCampLandObject('apprentice-den', 'nest', "Apprentices' Den", -10.4, 3.6, 2.1, 'A sheltered nest tucked beside a stump under fern and thorn cover.'),
  createCampLandObject('nursery-nest', 'nest', 'Nursery', -2.2, 12.2, 2.7, 'The thickest bramble walls in camp shelter ThunderClan queens and kits from wind and prowling eyes.'),
  createCampLandObject('elders-den', 'nest', "Elders' Den", 11.2, 10.8, 2.2, 'A cozy den beneath fallen timber and root-shadow where the elders trade stories of the old forest.'),
  createCampLandObject('medicine-den', 'medicine-den', 'Medicine Den', 12.6, 1.6, 2.3, 'A cool stone-lined crack off the ravine wall where Spottedleaf stores herbs in dry fern bundles.'),
  createCampLandObject('herb-cache', 'herb-cache', 'Herb Cache', 11.0, 4.6, 1.2, 'Neat bundles of marigold, catmint, and cobweb tucked beside the medicine den on the ravine floor.'),
  createCampLandObject('fresh-kill-pile', 'fresh-kill-pile', 'Fresh-kill Pile', 0.6, 4.6, 1.3, 'Forest prey lies in the sandy center of camp where the Clan can share what patrols bring home.'),
  createCampLandObject('camp-dirtplace', 'dirtplace', 'Dirtplace', -13.0, -6.8, 1.5, 'A screened hollow beyond the main camp traffic where dirt and stale scent stay away from the dens.'),
  createCampLandObject('camp-stump', 'log', 'Camp Stump', -8.8, 2.2, 1.3, 'A worn stump and roots where kits scramble and apprentices spring during quick lessons.'),
  campMarker('entrance-gorse-west', 'Gorse Tunnel', -3.2, -10.6, 'The thorny entrance tunnel that hides the ravine from passing eyes.', 'bramble-wall'),
  campMarker('entrance-gorse-east', 'Gorse Tunnel', 0.8, -11.0, 'A dense curtain of thorn and fern that breaks the wind at the camp entrance.', 'bramble-wall'),
  campMarker('camp-bramble-west', 'Bramble Wall', -14.6, 5.6, 'A thick wall of bramble and old roots that keeps the ravine den shadows screened from open forest.', 'bramble-wall'),
  campMarker('camp-bramble-north', 'Bramble Wall', -2.4, 15.0, 'Fern-backed brambles knit the upper ravine into a sheltered bowl of dens and sandy paths.', 'bramble-wall'),
  campMarker('camp-bramble-east', 'Bramble Wall', 15.4, 7.8, 'A thorn-and-root wall built up against the ravine edge where scents drift toward the stream.', 'bramble-wall'),
  createCampLandObject('moss-bed', 'moss-pile', 'Moss Bed', 8.2, 13.2, 1.5, 'A dry rise where moss is gathered for nests and poultices.'),
  createWaterObject('camp-drinking-pool', 'Camp Drinking Pool', 10.8, -2.0, 3.5, 'A shaded drinking pool just below the medicine-den shelf where ThunderClan cats can stop without leaving the ravine.'),
  createWaterObject('ravine-run', 'Ravine Run', 15.2, 4.2, 2.7, 'A clear stream thread slipping along the ravine wall for quick drinks and cool paws.'),
  createWaterObject('ravine-pool', 'Ravine Pond', 14.2, 6.8, 2.6, 'A fern-rimmed ravine pond where frogs gather beside the stream bend.'),
  tree('great-sycamore', 'Great Sycamore', 0, 18, 'A towering old tree north of the ravine used to teach climbing and to watch squirrels among the roots.', 'sycamore'),
  tree('owl-tree', 'Owl-Tree', 14, 26, 'A mighty oak between the Great Sycamore and Snakerocks where owls roost and the forest grows quieter beneath the branches.', 'oak-giant'),
  tree('tallpine-1', 'Tallpines', -28, -27, 'A planted pine standing over a drier patch of forest where cover thins and every pawstep matters.', 'pine'),
  tree('tallpine-2', 'Tallpines', -32, -23, 'Another of the Tallpines that mark the sparser, sharper-smelling edge nearest Twolegplace.', 'pine'),
  tree('tallpine-3', 'Tallpines', -35, -28, 'A tall pine overlooking the fence lines where the forest gives way to Twolegplace.', 'pine'),
  tree('tallpine-4', 'Tallpines', -26, -31, 'A wind-combed pine standing guard over the harsher Tallpines hunting lanes.', 'pine'),
  tree('tallpine-5', 'Tallpines', -30, -34, 'Its needles catch every breeze from the edges of the forest.', 'pine'),
  tree('tallpine-6', 'Tallpines', -37, -32, 'This pine leans toward the old treecut clearing and smells sharply of sap.', 'pine'),
  tree('tallpine-7', 'Tallpines', -24, -24, 'A younger pine growing under the older Tallpines crowns.', 'pine'),
  tree('tallpine-8', 'Tallpines', -22, -29, 'A long-trunked pine that marks the driest side of the Tallpines stand.', 'pine'),
  tree('far-west-beech', 'West Fringe Beech', -43, -8, 'A wind-bent beech marking ThunderClan’s broader western fringe.'),
  tree('north-ridge-oak', 'North Ridge Oak', 4, 36, 'A large oak that helps anchor the northern stretch of forest beyond camp.', 'oak-giant'),
  tree('east-watch-pine', 'East Watch Pine', 42, 6, 'A taller pine overlooking the longer eastern run of the stream.', 'pine'),
  tree('south-ash-stand', 'Ash Stand', -24, -40, 'Ash and bramble crowd together on the widened southern forest fringe.'),
  tree('south-beech-stand', 'South Beech Stand', -16, -39, 'A stand of beech and fern thickens the southern fringe below camp.'),
  tree('far-sycamore', 'Fringe Sycamore', -30, 18, 'A younger sycamore spread over the western hunting lanes toward Fourtrees.', 'sycamore'),
  tree('stormfall-oak', 'Stormfall Oak', -43, -39, 'A broad oak roots the widened southwestern fringe where storms sweep across the open forest.', 'oak-giant'),
  createLandObject('southwest-fall-log', 'log', 'Southwest Fall Log', -35, -36, 1.6, 'A mossy log rests in the damp leaf litter along the widened southwestern edge.'),
  createLandObject('south-ridge-stone', 'lookout-rock', 'South Ridge Stone', -4, -39, 1.8, 'A low stone rise anchors the expanded southern lane below camp.'),
  tree('south-run-pine', 'South Run Pine', 17, -39, 'A pine marks the longer southern hunting run below the ravine.', 'pine'),
  createLandObject('old-badger-log', 'log', 'Old Badger Log', -41, -20, 1.7, 'A cracked fallen trunk lies deep in the western undergrowth.'),
  createLandObject('western-fall-log', 'log', 'Westfall Log', -39, 24, 1.8, 'A heavy fallen trunk lying across the western forest fringe.'),
  tree('northwest-oak', 'Northwest Oak', -41, 34, 'A heavier oak spreads over the widened northwestern fringe.'),
  tree('dock-birch', 'Dock Birch', -14, 34, 'A pale birch brightens the northwestern edge above the dock-fringe herbs.'),
  createLandObject('north-watch-stone', 'lookout-rock', 'North Watch Stone', 14, 37, 1.9, 'A rough stone rise that gives the northern edge a clearer landmark.'),
  tree('high-cedar', 'High Cedar', 36, 36, 'A tall cedar marks the far northeastern edge above the upper stream.', 'pine'),
  createLandObject('ridge-fall-log', 'log', 'Ridgefall Log', 32, 33, 1.6, 'A narrow log lies along the northeastern ridge above Snakerocks.'),
  createLandObject('sandy-hollow', 'training-hollow', 'Sandy Hollow', -8, -30, 2.6, 'A red-sand hollow used for sparring, pounce drills, and the rougher part of apprentice training.'),
  createLandObject('sunningrocks-main', 'sunning-stone', 'Sunningrocks', 30, 8, 2.5, 'Broad warm rocks on the river side of the territory, long fought over with RiverClan.'),
  createLandObject('sunningrocks-east', 'lookout-rock', 'Sunningrocks Shelf', 35.4, 11.2, 2.0, 'A higher rock shelf above the main sunning stones.'),
  createLandObject('sunningrocks-south', 'sunning-stone', 'Sunningrocks Ledge', 28, 12, 1.8, 'A lower gray ledge where the sun lingers on cool days.'),
  createWaterObject('sunningrocks-stream', 'Stream Shelf', 22.0, 12.0, 2.0, 'A shallow run where water slips past roots before turning toward Sunningrocks.'),
  createLandObject('snakerocks-main', 'lookout-rock', 'Snakerocks', 24.8, 28.8, 2.2, 'Jagged rock crevices where adders hide and the air always smells a little dangerous.'),
  createLandObject('snakerocks-ridge', 'lookout-rock', 'Adder Ridge', 21.4, 32.2, 1.7, 'A broken ridge above the main snake-haunted rocks.'),
  createLandObject('snakerocks-log', 'log', 'Snakefallen Log', 17.6, 29.8, 1.4, 'A dry log near Snakerocks where scent and shed snakeskin linger.'),
  createWaterObject('snakerocks-pool', 'Adder Pond', 24.6, 23.2, 2.2, 'A darker pond below Snakerocks where frogs and insects gather beside the stream.'),
  marker('twoleg-fence-line', 'Twolegplace Edge', -40, -16, 'The sharp-smelling edge of ThunderClan territory nearest the old fence lines and kittypet scents.', 'fence-line'),
  marker('twoleg-fence-north', 'Fence Line', -42, -10, 'A weathered boundary line of old posts and rails along the Twoleg edge.', 'fence-line'),
  marker('twoleg-fence-south', 'Fence Line', -38, -22, 'Old fence posts lean together where kittypet scent reaches the Tallpines fringe.', 'fence-line'),
  createWaterObject('twoleg-runoff', 'Fence Pond', -34.8, -12.4, 2.3, 'Runoff gathers into a muddy pond near the fence line where frogs hide under weed-choked banks.'),
  createLandObject('treecut-place', 'log', 'Treecut Place', -42, -34, 2.4, 'Old cut stumps and fallen trunks mark the harsher edge where the Tallpines meet Twolegplace.'),
  marker('fourtrees-path', 'Fourtrees Path', -44, 38, 'The forest slopes away northwest toward Fourtrees, where all four Clans gather in truce at the full moon.'),
  marker('thunderpath-verge-west', 'Thunderpath Verge', 6, 40, 'Acrid Thunderpath scent drifts across the northern boundary where ShadowClan territory begins.'),
  marker('thunderpath-verge-east', 'Thunderpath Verge', 28, 39, 'The rumble of monsters carries from the Thunderpath beyond the northern trees.'),
  tree('oak-watch', 'Oak Watch', -18, -2, 'A thick oak whose roots knot into the forest floor above the ravine lip.', 'oak-giant'),
  tree('beech-stand', 'Beech Stand', -18, 16, 'Beeches and ferns crowd together here, making prey rustle before they break cover.'),
  tree('maple-rise', 'Maple Rise', -4, 24, 'A maple above the camp where leaf litter gathers in thick, scent-holding drifts.'),
  tree('fern-shade', 'Fern Shade', 6, 22, 'Low branches and ferns make this patch of forest feel sheltered and still.'),
  tree('oak-run', 'Oak Run', 16, 18, 'A hunting lane of roots, leaf mould, and hidden mouse runs.'),
  tree('northern-oak', 'Northern Oak', 9, -20, 'A heavy-limbed oak marking a quieter lane back toward camp.'),
  tree('slope-maple', 'Slope Maple', -17, -24, 'A maple leaning over a dry shoulder of forest above the ravine.'),
  tree('sun-birch', 'Sun Birch', 18, -10, 'Paler bark catches the light in a rare open patch of ThunderClan ground.'),
  tree('sycamore-lip', 'Sycamore Lip', -3, 13, 'Young sycamore growth crowds the larger landmark roots.', 'sycamore'),
  tree('west-hollow-oak', 'West Hollow Oak', -22, -13, 'A broad oak shades the quiet western hollow between camp and the fence lines.'),
  tree('southeast-oak', 'Southeast Oak', 33, -22, 'A heavy oak spreads where the forest runs down toward the river border.', 'oak-giant'),
  tree('sun-slope-birch', 'Sun-Slope Birch', 28, -29, 'A pale birch catches light on the open southeastern slope.'),
  tree('east-run-beech', 'East Run Beech', 38, -31, 'Beech cover thickens the far southeastern hunting lane.'),
  tree('forest-pine-west', 'Forest Pine', 12, -28, 'A lone pine stands away from the Tallpines in a quieter hunting lane.', 'pine'),
  tree('forest-pine-south', 'Forest Pine', 19, 19, 'A pine that breaks up the lower forest near Snakerocks.', 'pine'),
  tree('beech-fringe', 'Beech Fringe', -24, 4, 'Beech trunks and fern shade make this part of the forest thick with cover.'),
  createWaterObject('upper-stream', 'Forest Stream', 36.6, 29.8, 2.4, 'The stream slips down past Snakerocks and drops away northeast toward the river.'),
  createWaterObject('mid-stream', 'Creek Bend', 4.0, -2.2, 2.3, 'A slower bend where leaves gather in quiet eddies before the stream turns toward Sunningrocks.'),
  createWaterObject('lower-stream', 'Fourtrees Run', -24.0, 8.2, 1.8, 'The stream rises near the Fourtrees slope and threads east between roots and stones.'),
  createHerbPatch('catmint-bank', 'Catmint Bank', 14, -8, 1.2, 'catmint', 'A cool shaded patch of catmint kept near enough to the ravine for emergencies.'),
  createHerbPatch('coltsfoot-shelf', 'Coltsfoot Shelf', 20, -16, 1.1, 'coltsfoot', 'Coltsfoot grows on a brighter shelf beyond the ravine lip.'),
  createHerbPatch('horsetail-run', 'Horsetail Run', 30.8, -1.8, 1.1, 'horsetail', 'Horsetail grows where stream spray dampens the earth.'),
  createHerbPatch('dock-fringe', 'Dock Fringe', -18, 22, 1.1, 'dock', 'Dock leaves cluster along a muddier forest fringe.'),
  createHerbPatch('marigold-clearing', 'Marigold Clearing', 4, 18, 1.1, 'marigold', 'A bright break in the trees where marigold can dry well.'),
]

const THUNDER_INITIAL_PREY = [
  createLandPrey('mouse-camp-1', 'mouse', 'Camp Mouse', 4.8, 9.8, 1.1),
  createLandPrey('mouse-ravine-2', 'mouse', 'Ravine Mouse', -6.6, 11.4, 1.9),
  createLandPrey('mouse-sycamore', 'mouse', 'Sycamore Mouse', -2.4, 16.4, 2.6),
  createLandPrey('mouse-stream', 'mouse', 'Creek Mouse', 23.4, -8.8, 3.2),
  createLandPrey('mouse-twoleg-edge', 'mouse', 'Fence Mouse', -36.2, -16.8, 3.9),
  createLandPrey('shrew-leaf-1', 'shrew', 'Leaf-Litter Shrew', -18.2, 17.4, 4.4),
  createLandPrey('shrew-sandy', 'shrew', 'Sandy Hollow Shrew', -6.2, -28.4, 5.2),
  createLandPrey('shrew-snake', 'shrew', 'Needle Shrew', 19.6, 26.8, 5.9),
  createLandPrey('squirrel-sycamore', 'squirrel', 'Great Sycamore Squirrel', 2.6, 15.8, 6.6),
  createLandPrey('squirrel-owl', 'squirrel', 'Owl-Tree Squirrel', 13.2, 24.2, 7.2),
  createLandPrey('squirrel-tallpines', 'squirrel', 'Tallpines Squirrel', -29.4, -27.6, 7.8),
  createLandPrey('squirrel-east', 'squirrel', 'Streamside Squirrel', 18.4, 16.4, 8.3),
  createLandPrey('bird-sycamore', 'bird', 'Thrush', -0.8, 21.2, 8.8),
  createLandPrey('bird-ravine-lip', 'bird', 'Robin', 5.4, -17.2, 9.4),
  createLandPrey('rabbit-sandy-run', 'rabbit', 'Forest Rabbit', -2.8, -34.8, 10.1),
  createLandPrey('rabbit-twoleg-edge', 'rabbit', 'Bramble Rabbit', -30.8, -19.2, 10.8),
  createLandPrey('fish-upper-run', 'fish', 'Stream Minnow', 37.4, 30.2, 11.4),
  createLandPrey('fish-ravine-run', 'fish', 'Ravine Dace', 15.4, 4.2, 12.1),
  createLandPrey('fish-creek-bend', 'fish', 'Creek Chub', 3.6, -2.0, 12.8),
  createLandPrey('fish-stone-run', 'fish', 'Stone Run Minnow', -23.0, 7.8, 13.4),
  createLandPrey('frog-ravine-pond-1', 'frog', 'Ravine Pond Frog', 15.2, 8.0, 14.1),
  createLandPrey('frog-ravine-pond-2', 'frog', 'Fern Pond Frog', 12.8, 6.4, 14.8),
  createLandPrey('frog-adder-pond-1', 'frog', 'Adder Pond Frog', 24.8, 23.6, 15.5),
  createLandPrey('frog-adder-pond-2', 'frog', 'Snakerocks Frog', 22.8, 21.4, 16.2),
  createLandPrey('frog-fence-pond-1', 'frog', 'Fence Pond Frog', -35.6, -11.6, 16.9),
  createLandPrey('frog-fence-pond-2', 'frog', 'Runoff Frog', -33.8, -13.6, 17.6),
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
    createCampObjects: () => normalizeThunderObjectLayout(THUNDER_CAMP_OBJECTS),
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
      focus: { x: THUNDERCLAN_CAMP_CENTER.x, y: 0.8, z: THUNDERCLAN_CAMP_CENTER.z - scaleLayoutDistance(2.4) },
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