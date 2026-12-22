import type { HerbKind, PreyKind, PreyState, TreeVariant, WorldObject } from '../types'
import { LAND_SURFACE_Y, SHALLOW_WATER_Y, WORLD_LAYOUT_SCALE } from './layoutConstants'
import {
  ISLAND_TOP_RADIUS,
  RIVERCLAN_INLAND_POOLS,
  RIVERCLAN_STEPPING_STONES,
  getRiverClanNorthBankNorthEdgeZ,
  getRiverClanNorthBankSouthEdgeZ,
  projectPointToIslandWaterEdge,
  projectPointToRiverClanFishWaterBand,
} from './terrain'

export { LAND_SURFACE_Y, SHALLOW_WATER_Y, WORLD_LAYOUT_SCALE } from './layoutConstants'

const scaleLayoutDistance = (value: number): number => value * WORLD_LAYOUT_SCALE

interface LandObjectOptions {
  treeVariant?: TreeVariant
}

export const FALLEN_MARKER_ANCHORS = [
  { x: scaleLayoutDistance(-18.2), y: LAND_SURFACE_Y, z: scaleLayoutDistance(-14.8) },
  { x: scaleLayoutDistance(-15.4), y: LAND_SURFACE_Y, z: scaleLayoutDistance(-14.6) },
  { x: scaleLayoutDistance(-12.6), y: LAND_SURFACE_Y, z: scaleLayoutDistance(-14.4) },
  { x: scaleLayoutDistance(-9.8), y: LAND_SURFACE_Y, z: scaleLayoutDistance(-14.2) },
  { x: scaleLayoutDistance(-18.1), y: LAND_SURFACE_Y, z: scaleLayoutDistance(-11.7) },
  { x: scaleLayoutDistance(-15.3), y: LAND_SURFACE_Y, z: scaleLayoutDistance(-11.5) },
  { x: scaleLayoutDistance(-12.5), y: LAND_SURFACE_Y, z: scaleLayoutDistance(-11.3) },
  { x: scaleLayoutDistance(-9.7), y: LAND_SURFACE_Y, z: scaleLayoutDistance(-11.1) },
]

const landObject = (
  id: string,
  kind: WorldObject['kind'],
  label: string,
  x: number,
  z: number,
  radius: number,
  description: string,
  options: LandObjectOptions = {},
): WorldObject => ({
  id,
  kind,
  label,
  description,
  position: { x: scaleLayoutDistance(x), y: LAND_SURFACE_Y, z: scaleLayoutDistance(z) },
  radius: scaleLayoutDistance(radius),
  ...(kind === 'tree' && options.treeVariant ? { treeVariant: options.treeVariant } : {}),
  ...(kind === 'nest' ? { nestDegradation: 0 } : {}),
})

const worldLandObject = (
  id: string,
  kind: WorldObject['kind'],
  label: string,
  x: number,
  z: number,
  radius: number,
  description: string,
  options: LandObjectOptions = {},
): WorldObject => ({
  id,
  kind,
  label,
  description,
  position: { x, y: LAND_SURFACE_Y, z },
  radius,
  ...(kind === 'tree' && options.treeVariant ? { treeVariant: options.treeVariant } : {}),
  ...(kind === 'nest' ? { nestDegradation: 0 } : {}),
})

const worldWaterObject = (id: string, label: string, x: number, z: number, radius: number, description: string): WorldObject => ({
  id,
  kind: 'water',
  label,
  description,
  position: { x, y: LAND_SURFACE_Y, z },
  radius,
})

const herbPatch = (id: string, label: string, x: number, z: number, radius: number, herbType: HerbKind, description: string): WorldObject => ({
  ...landObject(id, 'herb-patch', label, x, z, radius, description),
  herbType,
  herbRegrowthMs: 0,
})

const preyRadius = (kind: PreyKind): number => {
  switch (kind) {
    case 'fish':
      return 0.5
    case 'frog':
      return 0.45
    case 'water-vole':
      return 0.4
    case 'shrew':
      return 0.34
    default:
      return 0.4
  }
}

const preyHeight = (kind: PreyKind): number => (kind === 'fish' ? SHALLOW_WATER_Y : LAND_SURFACE_Y)

const preyAt = (id: string, kind: PreyKind, label: string, x: number, z: number, motionSeed: number): PreyState => ({
  id,
  kind,
  label,
  position: { x: scaleLayoutDistance(x), y: preyHeight(kind), z: scaleLayoutDistance(z) },
  home: { x: scaleLayoutDistance(x), y: preyHeight(kind), z: scaleLayoutDistance(z) },
  radius: preyRadius(kind),
  available: true,
  respawnMs: 0,
  motionSeed,
  reaction: {
    state: 'calm',
    elapsedMs: 0,
    missOutcome: null,
  },
})

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))

const getNorthBankPoint = (x: number, depthBlend: number): { x: number; z: number } => {
  const clampedBlend = clamp01(depthBlend)
  const southEdgeZ = getRiverClanNorthBankSouthEdgeZ(x)
  const northEdgeZ = getRiverClanNorthBankNorthEdgeZ(x)

  return {
    x,
    z: southEdgeZ + (northEdgeZ - southEdgeZ) * clampedBlend,
  }
}

const northBankLandObject = (
  id: string,
  kind: WorldObject['kind'],
  label: string,
  x: number,
  depthBlend: number,
  radius: number,
  description: string,
  options: LandObjectOptions = {},
): WorldObject => {
  const point = getNorthBankPoint(x, depthBlend)
  return worldLandObject(id, kind, label, point.x, point.z, radius, description, options)
}

const northBankPreyAt = (id: string, kind: PreyKind, label: string, x: number, depthBlend: number, motionSeed: number): PreyState => {
  const point = getNorthBankPoint(x, depthBlend)
  return {
    id,
    kind,
    label,
    position: { x: point.x, y: preyHeight(kind), z: point.z },
    home: { x: point.x, y: preyHeight(kind), z: point.z },
    radius: preyRadius(kind),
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

// The camp is the island: anything that scales with "camp radius" (frog roaming, raid rings, ambient
// river sound anchors) should stay on or just inside the island's meadow edge.
export const CAMP_RADIUS = ISLAND_TOP_RADIUS

export const FOX_RAID_ENTRY_ANCHORS = [
  { x: scaleLayoutDistance(10.8), y: LAND_SURFACE_Y, z: scaleLayoutDistance(-24.8) },
  { x: scaleLayoutDistance(-25.2), y: LAND_SURFACE_Y, z: scaleLayoutDistance(-6.4) },
  { x: scaleLayoutDistance(26.4), y: LAND_SURFACE_Y, z: scaleLayoutDistance(-20.2) },
]

const fishAtWaterEdge = (id: string, label: string, angleAnchorX: number, angleAnchorZ: number, motionSeed: number): PreyState => {
  const projectedEdge = projectPointToRiverClanFishWaterBand(scaleLayoutDistance(angleAnchorX), scaleLayoutDistance(angleAnchorZ))

  return {
    id,
    kind: 'fish',
    label,
    position: { x: projectedEdge.x, y: projectedEdge.y, z: projectedEdge.z },
    home: { x: projectedEdge.x, y: projectedEdge.y, z: projectedEdge.z },
    radius: preyRadius('fish'),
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

const worldFishAtWaterEdge = (id: string, label: string, x: number, z: number, motionSeed: number): PreyState => {
  const projectedEdge = projectPointToRiverClanFishWaterBand(x, z)

  return {
    id,
    kind: 'fish',
    label,
    position: { x: projectedEdge.x, y: projectedEdge.y, z: projectedEdge.z },
    home: { x: projectedEdge.x, y: projectedEdge.y, z: projectedEdge.z },
    radius: preyRadius('fish'),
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

const INLAND_POOL_COPY: Record<string, { label: string; description: string }> = {
  'camp-reed-pool': {
    label: 'Camp Reed Pool',
    description: 'A clear backwater the river feeds through the reed bed, close enough to the dens that a thirsty cat never has far to walk.',
  },
  'north-island-west-pool': {
    label: 'North Island West Pool',
    description: 'A shaded pool on the island’s north side where frogs gather and thirsty cats can stop to drink.',
  },
  'north-island-east-pool': {
    label: 'North Island East Pool',
    description: 'A reed-rimmed pool tucked just south of the stepping-stone crossing, cool enough to draw frogs and drinking cats.',
  },
  'south-sedge-pool': {
    label: 'South Sedge Pool',
    description: 'A still pool left behind the southern reeds when the river drops, ringed with sedge and soft mud.',
  },
  'west-alder-pool': {
    label: 'West Alder Pool',
    description: 'A slow, root-shaded pool on the island’s western side where the water stays cold through greenleaf.',
  },
  'north-marsh-pond': {
    label: 'North Marsh Pond',
    description: 'A marshy pond on the far bank where soft mud and reed shadow keep the ground cool.',
  },
  'east-silt-pond': {
    label: 'East Silt Pond',
    description: 'A silty pond on the far bank where floodwater lingers after the river falls.',
  },
}

const inlandPoolObjects = (): WorldObject[] =>
  RIVERCLAN_INLAND_POOLS.map((pool) =>
    worldWaterObject(
      pool.id,
      INLAND_POOL_COPY[pool.id]?.label ?? 'Reed Pool',
      pool.x,
      pool.z,
      pool.radius,
      INLAND_POOL_COPY[pool.id]?.description ?? 'A still pool among the reeds.',
    ),
  )

// River drinking and fishing spots sit on the true shoreline, so the place a cat is sent to is the
// place the marker stands. The direction is authored; the distance comes from the island outline.
const shoreWaterObject = (id: string, label: string, directionX: number, directionZ: number, radius: number, description: string): WorldObject => {
  const shore = projectPointToIslandWaterEdge(directionX, directionZ)
  return worldWaterObject(id, label, shore.x, shore.z, scaleLayoutDistance(radius), description)
}

export const CAMP_OBJECTS: WorldObject[] = [
  // --- Heart of camp. Dens are woven from reeds and willow so they can ride out a flood; the warriors'
  // --- dens stand around a fallen tree, and the leader sleeps among an old willow's roots. ---
  landObject('leader-rock', 'lookout-rock', 'Leader Rock', 0, -6.4, 1.8, 'A raised stone and driftwood perch where RiverClan’s leader stands to call the Clan together.'),
  landObject('warrior-nest-east', 'nest', "Warriors' Den", 7.6, 6.8, 2.4, 'One of several small dens woven from reeds and willow stems beside the fallen tree, its walls tucked with feathers and bright river shells.'),
  landObject('warrior-nest-west', 'nest', "Senior Warriors' Den", -7.4, 6.4, 2.2, 'A second woven den on the far side of the fallen tree, light enough to float if the river ever climbs this high.'),
  landObject('nursery-nest', 'nest', 'Nursery', 0.8, 9.6, 2.5, 'A snug woven den set deep into a wall of sedge, where queens keep their kits warm, dry, and well away from the current.'),
  landObject('leader-den', 'nest', "Leader's Den", -3.6, -10.4, 1.9, 'A den of plaited willow branches fitted between the roots of an ancient willow, just behind the Leader Rock.'),
  landObject('apprentice-nest', 'nest', "Apprentices' Den", -3.2, 14.8, 2, 'A reed den packed with moss to keep out the river chill, where the apprentices whisper after dark.'),
  landObject('elders-nest', 'nest', "Elders' Den", 9.8, 12.6, 2, 'A woven den on the higher ground above the others, the last in camp that floodwater would reach.'),
  landObject('camp-dirtplace', 'dirtplace', 'Dirtplace', -14.8, -8.4, 1.4, 'A screened sandy hollow beyond the sleeping dens where cats make dirt and cover it, keeping the camp clean.'),
  landObject('fresh-kill-pile', 'fresh-kill-pile', 'Fresh-kill Pile', 1.8, 0.9, 1.2, 'The shared prey pile in the center of camp, mostly silver with fish.'),
  landObject('medicine-den', 'medicine-den', 'Medicine Den', 10.6, -0.4, 2, 'Mudfur’s den, a quiet space screened by thick walls of sedge, with a hollow at the side where he sleeps.'),
  landObject('herb-cache', 'herb-cache', 'Herb Cache', 13.2, 2.4, 1.2, 'Mudfur keeps dried, already-gathered herbs bundled here close to the den.'),
  landObject('scratch-tree', 'tree', 'Scratch Willow', -11.6, -1.2, 1.3, 'A sturdy camp-edge willow, perfect for scratching bark and scent marking.', { treeVariant: 'willow' }),
  landObject('driftwood-log', 'log', 'Fallen Tree', 0, 4.4, 1.6, 'An old fallen tree lying across the clearing, with the warriors’ dens gathered around it. It is a favorite place to sit and share tongues.'),
  landObject('warm-stone', 'sunning-stone', 'Warm Stone', 16.4, 6.8, 1.7, 'A flat river stone that catches the sun and dries damp fur fast.'),
  landObject('reed-marker', 'reed-marker', 'Reed Border', -13.4, 5.3, 1.8, 'A thick curtain of reeds where RiverClan cats renew their scent marks.'),
  landObject('sedge-tunnel', 'reed-marker', 'Sedge Tunnel', 4.2, -17.2, 1.7, 'The way into camp from the stepping stones, a path pushed through sedge so thick that a cat brushes both sides.'),
  landObject('camp-moss-bed', 'moss-pile', 'Camp Moss Bed', -9.6, 12.8, 1.3, 'A heap of dry moss and soft reed-down kept near the dens for relining nests.'),

  // --- Water. Order matters here: when several targets score the same, autonomous cats favor the
  // --- earliest entries. The river-fed camp pool comes first so a thirsty cat has a short walk, then
  // --- the open river edge. Pool positions come from the terrain's pool registry. ---
  ...inlandPoolObjects().slice(0, 1),
  shoreWaterObject('water-edge', 'River Edge', 0.86, -0.5, 3.1, 'The nearest stretch of riverbank to camp, where RiverClan cats lap from the current and watch for fish.'),
  ...inlandPoolObjects().slice(1),

  // More river shoreline for drinking and bank fishing.
  shoreWaterObject('eastern-fishing-bank', 'Eastern Fishing Bank', 0.97, 0.26, 3.4, 'A broad eastern shelf of shallows where a patient cat can hook fish out with one paw.'),
  shoreWaterObject('southern-shallows', 'Southern Shallows', 0.12, 1, 3.3, 'A quiet bend of water along the southern shore, slick with mud and easy to wade.'),
  shoreWaterObject('western-inlet', 'Western Inlet', -1, -0.3, 3.4, 'A slower inlet on the western side where fish idle close to shore.'),

  // --- Herbs ---
  herbPatch('dock-patch', 'Dock Patch', 18.6, 18.8, 1.2, 'dock', 'A low spread of dock leaves chewed and rubbed on scratches and sore pads.'),
  herbPatch('horsetail-stand', 'Horsetail Stand', 23.8, -17.6, 1.2, 'horsetail', 'A stiff stand of horsetail packed onto wounds that have turned bad.'),
  herbPatch('coltsfoot-shelf', 'Coltsfoot Shelf', 8.4, 28.6, 1.1, 'coltsfoot', 'Coltsfoot growing on a sandy shelf, gathered for coughs and troubled breathing.'),
  herbPatch('catmint-screen', 'Catmint Screen', -24.2, -22.4, 1.2, 'catmint', 'A screened patch of catmint hidden behind cool northern reeds, saved for greencough.'),
  herbPatch('cobweb-willow-cache', 'Cobweb Willow', 28.6, 11.8, 1.1, 'cobweb', 'A bark shelf laced with cobweb for binding bleeding wounds.'),
  herbPatch('burdock-store', 'Burdock Stand', -30.4, 19.6, 1.2, 'burdock-root', 'Thick burdock dug for infected bites, torn skin, and foul wounds.'),
  herbPatch('tansy-clump', 'Tansy Clump', -16.2, 33.4, 1.1, 'tansy', 'A dry clump of tansy gathered to ease coughs.'),
  herbPatch('comfrey-hollow', 'Comfrey Hollow', 34.8, -11.6, 1.1, 'comfrey', 'A cool hollow where comfrey grows in damp shade, its roots chewed into a poultice for sprains and broken bones.'),
  herbPatch('marigold-patch', 'Marigold Patch', 2.8, 37.6, 1.1, 'marigold', 'Bright marigold growing along the sunny southern edge, picked for wound poultices.'),
  herbPatch('nettle-bank', 'Nettle Bank', -38.4, -4.6, 1.1, 'nettle', 'Nettle growing well away from the paths, gathered to help swelling and stiffness.'),
  herbPatch('north-island-dock', 'North Island Dock', -22.4, -18.6, 1.05, 'dock', 'Dock leaves growing beside the north-island pools where damp soil stays soft.'),
  herbPatch('north-island-coltsfoot', 'North Island Coltsfoot', 16.8, -19.4, 1.02, 'coltsfoot', 'A cool patch of coltsfoot on the island’s northern side above the reed-fringed pools.'),

  // --- Island outskirts ---
  landObject('north-island-willow', 'tree', 'North Island Willow', -27.4, -30.4, 1.3, 'A willow spreading over the west side of the northern island pools, its roots gripping damp sand and moss.', { treeVariant: 'willow' }),
  landObject('north-island-alder', 'tree', 'North Island Alder', 27.2, -24.6, 1.24, 'A dark alder on the island’s north side, standing above reeds and the eastern pool.'),
  landObject('north-island-birch', 'tree', 'North Island Birch', 9.6, -22.8, 1.22, 'A pale birch marking the northern island path that leads toward the stepping stones.'),
  landObject('north-island-drift-log', 'log', 'North Island Drift Log', -6.8, -24.2, 1.45, 'A drift log dropped high on the northern island side where cats can pause before crossing.'),
  landObject('north-island-reeds-west', 'reed-marker', 'North Island Reeds', -10.4, -33.6, 1.8, 'A cool fringe of reeds between the north-island pools and the crossing path.'),
  landObject('north-island-reeds-east', 'reed-marker', 'North Island Reed Screen', 26.8, -33.4, 1.75, 'A dense eastern reed screen sheltering frogs and small prey near the north-island pool.'),
  landObject('west-inlet-willow', 'tree', 'West Inlet Willow', -40.6, 12.4, 1.3, 'A reed-brushed willow rising above the western inlet where still water laps at exposed roots.', { treeVariant: 'willow' }),
  landObject('south-bank-birch', 'tree', 'South Bank Birch', 9.6, 33.2, 1.3, 'A pale riverside tree with roots clawing into the damp southern soil.'),
  landObject('south-reed-willow', 'tree', 'South Reed Willow', -2.2, 24.6, 1.3, 'A low willow standing just back from the southern reedline where the ground stays soft but dry enough for roots.', { treeVariant: 'willow' }),
  landObject('southwest-bank-willow', 'tree', 'Southwest Bank Willow', -24.6, 36.8, 1.3, 'A broad willow standing above the southwest bank where the mud gives way to firmer roots and reed-shadow.', { treeVariant: 'willow' }),
  landObject('western-bank-log', 'log', 'Western Bank Log', -27.6, 13.4, 1.6, 'A half-bleached log left high on the western shore after flooding.'),
  landObject('west-reed-fringe', 'reed-marker', 'West Reed Fringe', -33.4, -10.8, 2, 'A denser western fringe where scent gathers among damp stalks and root mats.'),
  landObject('river-lookout', 'lookout-rock', 'River Lookout', 29.2, 16.6, 1.9, 'A low shelf of stone above the eastern current, useful for watching both camp and river traffic.'),
  landObject('east-current-willow', 'tree', 'East Current Willow', 35.4, 6.4, 1.3, 'A river-bent willow leaning over the eastern current where the bank drops toward open water.', { treeVariant: 'willow' }),
  landObject('southern-sun-stone', 'sunning-stone', 'Southern Sun Stone', 24.8, 28.1, 1.8, 'A broad warm rock on the southern edge where damp fur dries quickly in open light.'),
  landObject('outer-moss-bed', 'moss-pile', 'Outer Moss Bed', -18.9, 25.8, 1.4, 'A patch of dry moss tucked above the southern reeds, tempting for nest-lining and bedding.'),
  landObject('western-moss-bed', 'moss-pile', 'Western Moss Bed', -33.4, 24.6, 1.3, 'A drier western patch of moss tucked under reeds and root mats.'),
  landObject('far-east-willow', 'tree', 'Far East Willow', 40.6, 19.2, 1.3, 'A tall willow standing over the island’s far eastern reach and the water below it.', { treeVariant: 'willow' }),
  landObject('south-bend-willow', 'tree', 'South Bend Willow', 19.4, 36.8, 1.3, 'A sunlit willow overlooking the southern bend where warm mud and slower water gather below.', { treeVariant: 'willow' }),
  landObject('south-bend-log', 'log', 'South Bend Log', 14.2, 31.2, 1.6, 'A broad drift log settled above the southern bend where reeds and warm mud gather.'),
  landObject('southern-drift-log', 'log', 'Southern Drift Log', -12.4, 38.7, 1.6, 'A heavy trunk left high after floodwater peeled back from the southern edge.'),
  landObject('reed-maze-marker', 'reed-marker', 'Reed Maze Marker', 36.6, -24.8, 1.9, 'A tall spill of reeds marking a narrow path through the northeastern banks.'),
  landObject('mudflat-hollow', 'training-hollow', 'Mudflat Hollow', -27.2, 29.6, 2.1, 'A churned patch of southern mud where apprentices drill their footing and practice the fishing scoop.'),
  landObject('water-watch-stone', 'sunning-stone', 'Water Watch Stone', -36.6, 18.1, 1.8, 'A broad western stone that stays warm and offers a clear watch over the inlet.'),
  landObject('far-west-drift-log', 'log', 'Far West Drift Log', -43.2, -3.2, 1.5, 'A weathered log half-sunk in the western reed edge where old floodwater dropped it.'),
  landObject('reed-barrow', 'reed-marker', 'Reed Barrow', -44.1, 6.8, 1.9, 'A thick western knot of reeds where scents, moss, and blown-down stems gather.'),

  // --- Far bank, reached by the stepping stones. Kept within a short run of the crossing so a cat
  // --- that wanders over can still get home for water and prey. ---
  northBankLandObject('north-bank-willow', 'tree', 'Far Bank Willow', -42, 0.24, 0.98, 'A wind-bent willow standing above the stepping-stone crossing on the far riverbank.', { treeVariant: 'willow' }),
  northBankLandObject('north-channel-alder', 'tree', 'Channel Alder', -16, 0.18, 0.94, 'A dark alder gripping the far bank just above the cold channel and the stepping stones.'),
  northBankLandObject('beech-copse', 'tree', 'Beech Copse', -28, 0.62, 1.1, 'The tallest of a little stand of beeches on the high ground beyond the crossing. Mentors bring apprentices here to train on dry land.'),
  northBankLandObject('beech-copse-west', 'tree', 'Beech Copse', -35, 0.7, 1, 'A smooth-barked beech at the edge of the copse, looking out toward the marsh and the moor beyond.'),
  northBankLandObject('beech-copse-north', 'tree', 'Beech Copse', -27, 0.8, 1, 'A beech at the back of the copse, its fallen leaves deep enough to hide a crouching apprentice.'),
  northBankLandObject('east-shelf-birch', 'tree', 'East Shelf Birch', 38, 0.26, 0.92, 'A slim birch holding to the eastern shelf above the meandering sandy river edge.'),
  northBankLandObject('east-bank-willow', 'tree', 'East Bank Willow', 56, 0.22, 0.94, 'A river-bent willow leaning over the far bank where the sand rises into firmer ground.', { treeVariant: 'willow' }),
  northBankLandObject('north-drift-log', 'log', 'Far Bank Drift Log', 12, 0.28, 1.14, 'A snag of driftwood jammed into reeds on the far bank just beyond the stepping stones.'),
  northBankLandObject('northwest-drift-log', 'log', 'Flood Trunk', -54, 0.4, 1.16, 'A long flood-carried trunk lodged high on the far bank below the willow roots.'),
  northBankLandObject('north-reed-bed', 'reed-marker', 'Far Bank Reed Bed', 26, 0.16, 1.4, 'A thick spill of reeds and scent marks bordering the cold far bank.'),
  northBankLandObject('north-reed-fringe-west', 'reed-marker', 'West Reed Fringe', -60, 0.18, 1.32, 'A fringe of reeds crowding the sandy edge of the far bank.'),
  northBankLandObject('stone-spine', 'lookout-rock', 'Stone Spine', 30, 0.46, 1.34, 'A broken rise of stone peering over the northern current and the stepping-stone crossing.'),
  northBankLandObject('north-sun-stone', 'sunning-stone', 'Far Bank Sun Stone', -8, 0.44, 1.22, 'A warm stone set above the far bank where damp fur dries quickly.'),
  ...RIVERCLAN_STEPPING_STONES.map((stone, index) =>
    worldLandObject(
      stone.id,
      'stepping-stone',
      `Stepping Stone ${index + 1}`,
      stone.x,
      stone.z,
      Math.max(stone.radiusX, stone.radiusZ) * 0.72,
      'A water-worn stone in the crossing that links RiverClan’s island camp to the far riverbank.',
    ),
  ),
]

export const INITIAL_PREY: PreyState[] = [
  // Fish hold in the fish-only band around the island...
  ...([
    ['fish-1', 'River Fish', 16.9, -9.8, 0.9],
    ['fish-2', 'Shelf Fish', 32.8, 8.6, 2.3],
    ['fish-3', 'Ripple Fish', 34.2, 22.4, 3.1],
    ['fish-4', 'Channel Fish', 14.3, -33.1, 4.6],
    ['fish-5', 'Minnow Shoal', -10.4, -38.4, 5.4],
    ['fish-6', 'Shallows Fish', 4.7, 32.8, 6.8],
    ['fish-7', 'Bend Fish', 19.8, 39.7, 7.5],
    ['fish-8', 'Inlet Fish', -35.4, -10.6, 8.1],
    ['fish-9', 'Backwater Fish', -41.6, 11.2, 8.9],
    ['fish-10', 'Wash Fish', 38.6, -25.8, 9.4],
    ['fish-11', 'Reed-shadow Fish', -22.6, 34.2, 9.9],
    ['fish-12', 'Deep-bend Fish', -38.2, 26.4, 10.4],
    // A second fish off each bank-fishing spot, so one catch does not empty the spot for the next cat.
    ['fish-17', 'Edge Fish', 26.7, -13.6, 12.9],
    ['fish-18', 'Sunlit Fish', 28.4, 9.5, 13.4],
    ['fish-19', 'Gravel Fish', 1.8, 29.9, 13.8],
    ['fish-20', 'Slow-water Fish', -28.2, -10.3, 14.3],
  ] as Array<[string, string, number, number, number]>).map(([id, label, x, z, motionSeed]) =>
    fishAtWaterEdge(id, label, x, z, motionSeed),
  ),
  // ...and along the far bank near the crossing.
  ...([
    ['fish-13', 'Cold Channel Fish', -22, 0.08, 10.9],
    ['fish-14', 'Stone Run Fish', 24, 0.1, 11.3],
    ['fish-15', 'East Reach Fish', 52, 0.12, 11.8],
    ['fish-16', 'Far Bank Fish', -50, 0.08, 12.3],
  ] as Array<[string, string, number, number, number]>).map(([id, label, x, depthBlend, motionSeed]) => {
    const point = getNorthBankPoint(x, depthBlend)
    return worldFishAtWaterEdge(id, label, point.x, point.z, motionSeed)
  }),
  // Frogs keep to the island's still pools (the simulation homes each one on its nearest pool).
  ...([
    ['frog-1', 'Camp Frog', 13.6, -5.4, 1.6],
    ['frog-2', 'Bog Frog', -10.2, 30.4, 2.7],
    ['frog-4', 'Marsh Frog', -8.6, 29.6, 4.8],
    ['frog-5', 'Reed Frog', 17.2, -28.2, 5.7],
    ['frog-6', 'Mud Frog', -33.2, 5.6, 6.6],
    ['frog-8', 'Root Frog', -32.8, 8.4, 8.7],
    ['frog-9', 'North Pool Frog', -18.2, -28.4, 9.2],
    ['frog-10', 'Reed Pool Frog', 19.6, -30.2, 9.8],
  ] as Array<[string, string, number, number, number]>).map(([id, label, x, z, motionSeed]) => preyAt(id, 'frog', label, x, z, motionSeed)),
  // Water voles work the reed margins.
  ...([
    ['vole-1', 'Camp Vole', 12.4, 16.8, 1.5],
    ['vole-2', 'North Run Vole', 18.6, -12.4, 2.5],
    ['vole-3', 'Reed Vole', -16.8, 12.6, 3.5],
    ['vole-4', 'Cold Bank Vole', -24.8, -16.2, 4.5],
    ['vole-5', 'Shore Vole', 28.4, 4.6, 5.5],
    ['vole-6', 'East Run Vole', 32.8, -16.4, 6.5],
    ['vole-8', 'South Run Vole', 6.4, 31.8, 8.5],
    ['vole-10', 'North Reed Vole', 13.4, -21.8, 9.7],
  ] as Array<[string, string, number, number, number]>).map(([id, label, x, z, motionSeed]) => preyAt(id, 'water-vole', label, x, z, motionSeed)),
  ...([
    ['vole-11', 'Far Bank Vole', -30, 0.34, 10.2],
    ['vole-12', 'Stone Run Vole', 22, 0.4, 12],
  ] as Array<[string, string, number, number, number]>).map(([id, label, x, depthBlend, motionSeed]) =>
    northBankPreyAt(id, 'water-vole', label, x, depthBlend, motionSeed),
  ),
  // Water shrews hunt grubs along the bank.
  ...([
    ['shrew-1', 'Water Shrew', -36.6, -2.4, 7.5],
    ['shrew-2', 'Water Shrew', -10.8, -23.6, 9.1],
    ['shrew-3', 'Water Shrew', 14.4, 27.6, 3.9],
    ['shrew-4', 'Water Shrew', 24.2, 8.8, 7.8],
  ] as Array<[string, string, number, number, number]>).map(([id, label, x, z, motionSeed]) => preyAt(id, 'shrew', label, x, z, motionSeed)),
  // Water birds dabble in the reeds a little way back from the shore.
  ...([
    ['bird-1', 'Moorhen', 24.6, -6.4, 3.3],
    ['bird-2', 'Coot', -20.4, 22.6, 5.1],
    ['bird-3', 'Reed Warbler', -28.2, -12.8, 7.2],
    ['bird-4', 'Young Mallard', 22.4, 24.2, 9.6],
    ['bird-5', 'Moorhen', 2.4, -28.6, 11.1],
  ] as Array<[string, string, number, number, number]>).map(([id, label, x, z, motionSeed]) => preyAt(id, 'bird', label, x, z, motionSeed)),
]
