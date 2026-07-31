import type { HerbKind, PreyKind, PreyState, TreeVariant, WorldObject } from '../types'
import { LAND_SURFACE_Y, SHALLOW_WATER_Y, WORLD_LAYOUT_SCALE } from './layoutConstants'
import {
  RIVERCLAN_STEPPING_STONES,
  getRiverClanNorthBankNorthEdgeZ,
  getRiverClanNorthBankSouthEdgeZ,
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

const waterObject = (id: string, label: string, x: number, z: number, radius: number, description: string): WorldObject => ({
  id,
  kind: 'water',
  label,
  description,
  position: { x: scaleLayoutDistance(x), y: LAND_SURFACE_Y, z: scaleLayoutDistance(z) },
  radius: scaleLayoutDistance(radius),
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

const northBankWaterObject = (id: string, label: string, x: number, depthBlend: number, radius: number, description: string): WorldObject => {
  const point = getNorthBankPoint(x, depthBlend)
  return worldWaterObject(id, label, point.x, point.z, radius, description)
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

export const CAMP_RADIUS = scaleLayoutDistance(70)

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

export const CAMP_OBJECTS: WorldObject[] = [
  landObject('leader-rock', 'lookout-rock', 'Leader Rock', 0, -6.4, 1.8, 'A raised stone and driftwood perch where Crookedstar surveys the island camp.'),
  landObject('warrior-nest-east', 'nest', "Warriors' Nest", 7.6, 6.8, 2.4, 'A moss-lined den tucked behind reeds and driftwood.'),
  landObject('warrior-nest-west', 'nest', 'Reed Nest', -7.4, 6.4, 2.2, 'A second sleeping hollow shielded by reed walls.'),
  landObject('nursery-nest', 'nest', 'Nursery', 0.8, 8.6, 2.5, 'A deeper, warmer hollow lined with moss where queens keep their kits close and sheltered.'),
  landObject('camp-dirtplace', 'dirtplace', 'Dirtplace', -14.8, -8.4, 1.4, 'A screened sandy hollow beyond the main sleeping area where cats make dirt and cover it, keeping the camp clean.'),
  waterObject('water-edge', 'River Edge', 15.8, -4.2, 3.1, 'A slick inner bank of clear water where RiverClan cats drink and watch fish close to camp.'),
  landObject('fresh-kill-pile', 'fresh-kill-pile', 'Fresh-kill Pile', 1.8, 0.9, 1.2, 'The shared prey pile in the center of camp.'),
  landObject('medicine-den', 'medicine-den', 'Medicine Den', 10.6, -0.4, 2, 'Mudfur’s herb den, quiet and shaded under reeds.'),
  landObject('herb-cache', 'herb-cache', 'Herb Cache', 13.2, 2.4, 1.2, 'Mudfur keeps dried, already-gathered herbs bundled here close to the den.'),
  landObject('scratch-tree', 'tree', 'Scratch Tree', -11.6, -1.2, 1.3, 'A sturdy camp-edge tree, perfect for scratching bark and scent marking.'),
  landObject('driftwood-log', 'log', 'Driftwood Log', 4.8, -6.1, 1.6, 'A sun-warmed log overlooking the shallows.'),
  landObject('warm-stone', 'sunning-stone', 'Warm Stone', 14.3, 4.2, 1.7, 'A flat river stone that catches the sun and dries damp fur fast.'),
  landObject('reed-marker', 'reed-marker', 'Reed Border', -13.4, 5.3, 1.8, 'A thick curtain of reeds where RiverClan cats renew their scent marks.'),

  waterObject('eastern-fishing-bank', 'Eastern Fishing Bank', 31.4, -2.6, 3.4, 'A broad eastern shelf of shallows where RiverClan cats can drink or watch for flashes beneath the water.'),
  waterObject('southern-shallows', 'Southern Shallows', -8.4, 31.6, 3.3, 'A quiet bend of water along the southern shore, slick with mud and easy to reach.'),
  waterObject('western-inlet', 'Western Inlet', -34.2, 6.8, 3.4, 'A slower inlet on the western side where cats can drink or wait for fish close to shore.'),
  waterObject('northeast-wash', 'Northeast Wash', 38.4, -24.6, 3.2, 'A bright northeastern wash where the current spreads thin over polished mud.'),

  herbPatch('dock-patch', 'Dock Patch', 18.6, 18.8, 1.2, 'dock', 'A low spread of dock leaves useful for sore pads and stings.'),
  herbPatch('horsetail-stand', 'Horsetail Stand', 23.8, -17.6, 1.2, 'horsetail', 'A stiff stand of horsetail used to clean and dress rough wounds.'),
  herbPatch('coltsfoot-shelf', 'Coltsfoot Shelf', 8.4, 28.6, 1.1, 'coltsfoot', 'Drying coltsfoot tucked on a sandy shelf for coughs and troubled breathing.'),
  herbPatch('catmint-screen', 'Catmint Screen', -24.2, -22.4, 1.2, 'catmint', 'A screened patch of catmint hidden behind cool northern reeds, saved for greencough.'),
  herbPatch('cobweb-willow-cache', 'Cobweb Willow Cache', 28.6, 11.8, 1.1, 'cobweb', 'A bark shelf laced with cobweb for binding bleeding wounds.'),
  herbPatch('burdock-store', 'Burdock Store', -32.4, 19.6, 1.2, 'burdock-root', 'Thick burdock roots kept for infected bites, torn skin, and foul wounds.'),
  herbPatch('tansy-clump', 'Tansy Clump', -16.2, 31.4, 1.1, 'tansy', 'A dry clump of tansy gathered for coughs and general soreness.'),
  herbPatch('comfrey-hollow', 'Comfrey Hollow', 34.8, -11.6, 1.1, 'comfrey', 'A cool hollow where comfrey grows in damp shade, useful for sprains and swelling.'),
  herbPatch('marigold-patch', 'Marigold Patch', 2.8, 36.2, 1.1, 'marigold', 'Bright marigold heads drying above the southern sun for wound poultices.'),
  herbPatch('nettle-bank', 'Nettle Bank', -38.4, -4.6, 1.1, 'nettle', 'Dry nettle gathered well away from the paths to help swelling and stiffness.'),
  waterObject('north-island-west-pool', 'North Island West Pool', -18.6, -27.8, 2.5, 'A shaded pool on the island’s north side where frogs gather and thirsty cats can stop to drink.'),
  waterObject('north-island-east-pool', 'North Island East Pool', 18.8, -29.4, 2.35, 'A reed-rimmed north-island pool tucked just south of the bridge approach, cool enough to draw frogs and drinking cats.'),
  landObject('north-island-willow', 'tree', 'North Island Willow', -27.4, -30.4, 1.3, 'A willow spreading over the west side of the northern island pools, its roots gripping damp sand and moss.', { treeVariant: 'willow' }),
  landObject('north-island-alder', 'tree', 'North Island Alder', 26.2, -26.6, 1.24, 'A dark alder on the island’s north side, standing above reeds and the eastern pool.'),
  landObject('north-island-birch', 'tree', 'North Island Birch', 9.6, -22.8, 1.22, 'A pale birch marking the northern island path that leads toward the bridge.'),
  landObject('north-island-drift-log', 'log', 'North Island Drift Log', -6.8, -24.2, 1.45, 'A drift log dropped high on the northern island side where cats can pause before crossing.'),
  landObject('north-island-reeds-west', 'reed-marker', 'North Island Reeds', -11.8, -30.8, 1.8, 'A cool fringe of reeds between the north-island pools and the bridge path.'),
  landObject('north-island-reeds-east', 'reed-marker', 'North Island Reed Screen', 24.8, -31.4, 1.75, 'A dense eastern reed screen sheltering frogs and small prey near the north-island pool.'),
  herbPatch('north-island-dock', 'North Island Dock', -22.4, -20.6, 1.05, 'dock', 'Dock leaves growing beside the north-island pools where damp soil stays soft.'),
  herbPatch('north-island-coltsfoot', 'North Island Coltsfoot', 16.8, -19.4, 1.02, 'coltsfoot', 'A cool patch of coltsfoot on the island’s northern side above the reed-fringed pools.'),

  northBankLandObject('north-bank-willow', 'tree', 'North Bank Willow', -84, 0.24, 0.98, 'A wind-bent willow standing above the stepping-stone crossing on the widened north riverbank.', { treeVariant: 'willow' }),
  northBankLandObject('northwest-root-willow', 'tree', 'Northwest Root Willow', -112, 0.3, 0.98, 'A rooted willow leaning over the colder northwest bank where floodwater leaves rough bark and claw-marked roots.', { treeVariant: 'willow' }),
  landObject('west-inlet-willow', 'tree', 'West Inlet Willow', -39.6, 10.8, 1.3, 'A reed-brushed willow rising above the western inlet where still water laps at exposed roots.', { treeVariant: 'willow' }),
  northBankLandObject('north-channel-alder', 'tree', 'North Channel Alder', -18, 0.18, 0.94, 'A dark alder gripping the north riverbank just above the cold channel and the stepping stones.'),
  landObject('south-bank-birch', 'tree', 'South Bank Birch', 8.8, 34.6, 1.3, 'A pale riverside tree with roots clawing into the damp southern soil.'),
  landObject('south-reed-willow', 'tree', 'South Reed Willow', -4.6, 26.8, 1.3, 'A low willow standing just back from the southern reedline where the ground stays soft but dry enough for roots.', { treeVariant: 'willow' }),
  landObject('southwest-bank-willow', 'tree', 'Southwest Bank Willow', -24.6, 36.8, 1.3, 'A broad willow standing above the southwest bank where the mud gives way to firmer roots and reed-shadow.', { treeVariant: 'willow' }),
  landObject('western-bank-log', 'log', 'Western Bank Log', -29.6, 10.7, 1.6, 'A half-bleached log left high on the western shore after flooding.'),
  northBankLandObject('east-bank-log', 'log', 'East Bank Log', 86, 0.3, 1.12, 'A stripped riverside log beached along the east bank where the sandy shoulder rises into firmer ground.'),
  northBankLandObject('north-drift-log', 'log', 'North Drift Log', 12, 0.28, 1.14, 'A snag of driftwood jammed into reeds on the north riverbank just beyond the stepping stones.'),
  northBankLandObject('northwest-drift-log', 'log', 'Northwest Drift Log', -100, 0.46, 1.16, 'A long flood-carried trunk lodged high on the northwest bank below the willow roots.'),
  northBankLandObject('north-reed-bed', 'reed-marker', 'North Reed Bed', 34, 0.18, 1.4, 'A thick spill of reeds and scent-marks bordering the cold north riverbank.'),
  landObject('west-reed-fringe', 'reed-marker', 'West Reed Fringe', -33.4, -8.8, 2, 'A denser western fringe where scent gathers among damp stalks and root mats.'),
  landObject('river-lookout', 'lookout-rock', 'River Lookout', 29.2, 14.6, 1.9, 'A low shelf of stone above the eastern current, useful for watching both camp and river traffic.'),
  northBankLandObject('east-shelf-birch', 'tree', 'East Shelf Birch', 74, 0.26, 0.92, 'A slim birch holding to the eastern shelf above the meandering sandy river edge.'),
  landObject('east-current-willow', 'tree', 'East Current Willow', 35.4, 6.4, 1.3, 'A river-bent willow leaning over the eastern current where the bank drops toward open water.', { treeVariant: 'willow' }),
  landObject('southern-sun-stone', 'sunning-stone', 'Southern Sun Stone', 24.8, 28.1, 1.8, 'A broad warm rock on the southern edge where damp fur dries quickly in open light.'),
  landObject('outer-moss-bed', 'moss-pile', 'Outer Moss Bed', -18.9, 27.8, 1.4, 'A patch of dry moss tucked above the southern reeds, tempting for nest-lining and bedding.'),
  northBankLandObject('north-training-ring', 'training-hollow', 'North Training Ring', -46, 0.48, 1.54, 'A rougher practice patch on the north riverbank where cats can test turns on uneven ground.'),
  landObject('far-east-willow', 'tree', 'Far East Willow', 42.1, 18.6, 1.3, 'A tall willow standing over the island’s far eastern reach and the water below it.', { treeVariant: 'willow' }),
  landObject('south-bend-willow', 'tree', 'South Bend Willow', 19.4, 34.8, 1.3, 'A sunlit willow overlooking the southern bend where warm mud and slower water gather below.', { treeVariant: 'willow' }),
  landObject('south-bend-log', 'log', 'South Bend Log', 14.2, 31.2, 1.6, 'A broad drift log settled above the southern bend where reeds and warm mud gather.'),
  landObject('southern-drift-log', 'log', 'Southern Drift Log', -12.4, 38.7, 1.6, 'A heavy trunk left high after floodwater peeled back from the southern edge.'),
  landObject('western-moss-bed', 'moss-pile', 'Western Moss Bed', -36.8, 15.4, 1.3, 'A drier western patch of moss tucked under reeds and root mats.'),
  landObject('reed-maze-marker', 'reed-marker', 'Reed Maze Marker', 35.6, -27.8, 1.9, 'A tall spill of reeds marking a narrow path through the northeastern banks.'),
  northBankLandObject('northeast-wash-willow', 'tree', 'Northeast Wash Willow', 110, 0.28, 0.96, 'A pale willow gripping the far northeast bank where polished mud gives way to higher ground.', { treeVariant: 'willow' }),
  landObject('mudflat-hollow', 'training-hollow', 'Mudflat Hollow', -26.2, 30.6, 2.1, 'A churned patch of southern mud where footing drills and pounce practice leave marks.'),
  northBankLandObject('stone-spine', 'lookout-rock', 'Stone Spine', 52, 0.62, 1.34, 'A broken rise of stone peering over the northern current and the stepping-stone crossing.'),
  landObject('water-watch-stone', 'sunning-stone', 'Water Watch Stone', -40.2, 18.4, 1.8, 'A broad western stone that stays warm and offers a clear watch over the inlet.'),
  landObject('far-west-drift-log', 'log', 'Far West Drift Log', -43.2, -5.2, 1.5, 'A weathered log half-sunk in the western reed edge where old floodwater dropped it.'),
  landObject('reed-barrow', 'reed-marker', 'Reed Barrow', -44.1, 4.8, 1.9, 'A thick western knot of reeds where scents, moss, and blown-down stems gather.'),
  northBankWaterObject('northwest-backwater-pond', 'Northwest Backwater Pond', -96, 0.62, 2.4, 'A still northwest pond tucked behind reeds and willow roots on the north bank.'),
  northBankWaterObject('north-marsh-pond', 'North Marsh Pond', -28, 0.72, 2.2, 'A marshy interior pond where soft mud and reed shadow keep the ground cool.'),
  northBankWaterObject('central-silt-pond', 'Central Silt Pond', 12, 0.76, 2.35, 'A silty pond in the interior of the north bank where floodwater lingers after the river falls.'),
  northBankWaterObject('east-silt-pond', 'East Silt Pond', 92, 0.68, 2.2, 'A broad eastern pond ringed with sand and roots where insects and frogs gather.'),
  northBankLandObject('northwest-shelf-stone', 'lookout-rock', 'Northwest Shelf Stone', -64, 0.64, 1.28, 'A slab of pale stone rising above the west half of the north bank.'),
  northBankLandObject('north-sun-stone', 'sunning-stone', 'North Sun Stone', -6, 0.8, 1.22, 'A warm stone set above the north bank ponds where damp fur dries quickly.'),
  northBankLandObject('north-pool-stone', 'sunning-stone', 'North Pool Stone', 98, 0.78, 1.18, 'A smooth stone beside the eastern pond where cats can watch ripples and insects.'),
  northBankLandObject('north-reed-fringe-west', 'reed-marker', 'North Reed Fringe', -118, 0.18, 1.32, 'A western fringe of reeds crowding the sandy edge of the north bank.'),
  northBankLandObject('north-reed-fringe-east', 'reed-marker', 'East Reed Fringe', 118, 0.18, 1.32, 'A far-eastern fringe of reeds rattling above the sandy river edge.'),
  northBankLandObject('east-bank-willow', 'tree', 'East Bank Willow', 92, 0.22, 0.94, 'A river-bent willow leaning over the eastern end of the widened north bank.', { treeVariant: 'willow' }),
  northBankLandObject('far-east-bank-willow', 'tree', 'Far East Bank Willow', 120, 0.34, 0.94, 'A tall willow standing over the far eastern north bank and its sandy outer edge.', { treeVariant: 'willow' }),
  ...RIVERCLAN_STEPPING_STONES.map((stone, index) =>
    worldLandObject(
      stone.id,
      'stepping-stone',
      `Stepping Stone ${index + 1}`,
      stone.x,
      stone.z,
      Math.max(stone.radiusX, stone.radiusZ) * 0.72,
      'A water-worn stone in the footbridge linking RiverClan’s island camp to the north riverbank.',
    ),
  ),
]

export const INITIAL_PREY: PreyState[] = [
  ...([
    ['fish-1', 'River Fish', 16.9, -4.8, 0.9],
    ['fish-2', 'Shelf Fish', 32.8, -1.1, 2.3],
    ['fish-3', 'Ripple Fish', 40.2, 10.4, 3.1],
    ['fish-4', 'Channel Fish', 7.3, -33.1, 4.6],
    ['fish-5', 'Northern Fish', 6.4, -58.4, 5.4],
    ['fish-6', 'Shallows Fish', -9.7, 32.8, 6.8],
    ['fish-7', 'Bend Fish', 19.8, 39.7, 7.5],
    ['fish-8', 'Inlet Fish', -35.4, 5.6, 8.1],
    ['fish-9', 'Backwater Fish', -41.6, -11.2, 8.9],
    ['fish-10', 'Wash Fish', 38.6, -25.8, 9.4],
  ] as Array<[string, string, number, number, number]>).map(([id, label, x, z, motionSeed]) =>
    fishAtWaterEdge(id, label, x, z, motionSeed),
  ),
  ...([
    ['fish-11', 'North Fringe Fish', -108, 0.1, 9.9],
    ['fish-12', 'Backwater Fish', -72, 0.12, 10.4],
    ['fish-13', 'Cold Channel Fish', -12, 0.08, 10.9],
    ['fish-14', 'Stone Run Fish', 36, 0.1, 11.3],
    ['fish-15', 'East Reach Fish', 88, 0.12, 11.8],
    ['fish-16', 'Far Bank Fish', 118, 0.08, 12.3],
  ] as Array<[string, string, number, number, number]>).map(([id, label, x, depthBlend, motionSeed]) => {
    const point = getNorthBankPoint(x, depthBlend)
    return worldFishAtWaterEdge(id, label, point.x, point.z, motionSeed)
  }),
  ...([
    ['frog-1', 'Camp Frog', -7.4, -5.6, 1.6],
    ['frog-2', 'Bog Frog', -15.8, 24.4, 2.7],
    ['frog-3', 'South Bank Frog', 6.2, 22.8, 3.9],
    ['frog-4', 'Marsh Frog', -28.6, 27.4, 4.8],
    ['frog-5', 'Reed Frog', 12.8, -18.8, 5.7],
    ['frog-6', 'Mud Frog', -33.2, -6.6, 6.6],
    ['frog-7', 'Shelf Frog', 30.2, 15.8, 7.8],
    ['frog-8', 'Warm Bank Frog', 20.4, 30.6, 8.7],
    ['frog-9', 'North Pool Frog', -18.2, -28.4, 9.2],
    ['frog-10', 'Reed Pool Frog', 19.6, -30.2, 9.8],
  ] as Array<[string, string, number, number, number]>).map(([id, label, x, z, motionSeed]) => preyAt(id, 'frog', label, x, z, motionSeed)),
  ...([
    ['frog-11', 'Backwater Frog', -94, 0.62, 10.3],
    ['frog-12', 'Marsh Pool Frog', -24, 0.74, 10.9],
    ['frog-13', 'Silt Pond Frog', 10, 0.78, 11.5],
    ['frog-14', 'East Pond Frog', 90, 0.7, 12.1],
    ['frog-15', 'Fringe Frog', 114, 0.26, 12.7],
  ] as Array<[string, string, number, number, number]>).map(([id, label, x, depthBlend, motionSeed]) =>
    northBankPreyAt(id, 'frog', label, x, depthBlend, motionSeed),
  ),
  ...([
    ['vole-1', 'Camp Vole', 10.4, 8.8, 1.5],
    ['vole-2', 'North Run Vole', 18.6, -12.4, 2.5],
    ['vole-3', 'Reed Vole', -14.8, 12.6, 3.5],
    ['vole-4', 'Cold Bank Vole', -24.8, -18.2, 4.5],
    ['vole-5', 'Shore Vole', 28.4, 4.6, 5.5],
    ['vole-6', 'East Run Vole', 34.8, -16.4, 6.5],
    ['vole-7', 'Inlet Vole', -32.6, 8.4, 7.5],
    ['vole-8', 'South Run Vole', 6.4, 33.8, 8.5],
    ['vole-9', 'North Pool Vole', -10.8, -23.6, 9.1],
    ['vole-10', 'North Reed Vole', 13.4, -21.8, 9.7],
  ] as Array<[string, string, number, number, number]>).map(([id, label, x, z, motionSeed]) => preyAt(id, 'water-vole', label, x, z, motionSeed)),
  ...([
    ['vole-11', 'North Fringe Vole', -112, 0.34, 10.2],
    ['vole-12', 'Ridge Vole', -58, 0.56, 10.8],
    ['vole-13', 'Pondside Vole', -4, 0.7, 11.4],
    ['vole-14', 'Stone Run Vole', 44, 0.58, 12],
    ['vole-15', 'East Bank Vole', 102, 0.42, 12.6],
  ] as Array<[string, string, number, number, number]>).map(([id, label, x, depthBlend, motionSeed]) =>
    northBankPreyAt(id, 'water-vole', label, x, depthBlend, motionSeed),
  ),
]