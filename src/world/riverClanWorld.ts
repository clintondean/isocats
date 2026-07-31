import type { Vector3Like } from '../types'
import type { ClanWorldProvider } from './clanWorld'
import { CAMP_OBJECTS, CAMP_RADIUS, FALLEN_MARKER_ANCHORS, INITIAL_PREY } from './campLayout'
import { RIVERCLAN_WATER_SPAN_MULTIPLIER } from './layoutConstants'
import {
  ISLAND_BOTTOM_RADIUS,
  ISLAND_TOP_CAP_OFFSET,
  ISLAND_TOP_INSET,
  ISLAND_TOP_RADIUS,
  RIVERCLAN_LAND_BRIDGE_LANDFORM,
  RIVERCLAN_NORTH_BANK_LANDFORM,
  clampRiverClanPointToPlayableArea,
  getRiverClanSurfaceHeight,
  getRiverClanTraversalWaypoint,
  islandEdgeRadius,
  isPointInRiverClanFishWater,
  isPointInRiverClanWater,
  projectPointToRiverClanFishWaterBand,
  projectPointToRiverClanWaterEdge,
} from './terrain'

const RIVER_CAMERA_DISTANCE_PADDING = 4
const RIVER_FOCUS_CLAMP_INSET = 1.6
const RIVER_MINIMUM_ZOOM_RADIUS_PADDING = 1.4
const RIVER_SHADOW_EXTENT_MULTIPLIER = 1.55
const RIVER_INITIAL_CAMERA_YAW = Math.PI / 4
const RIVER_INITIAL_CAMERA_PITCH = 0.68
const RIVER_INITIAL_CAMERA_FOCUS: Vector3Like = { x: 0, y: 0.8, z: -ISLAND_TOP_RADIUS * 0.36 }

const createPredatorEventTargetPosition = (ringRadius: number) => {
  const angle = Math.random() * Math.PI * 2
  const edgeMargin = Math.max(ringRadius * 1.6, CAMP_RADIUS * 0.16)
  const maxRadius = Math.max(CAMP_RADIUS * 0.18, islandEdgeRadius(angle, ISLAND_TOP_RADIUS) - edgeMargin)
  const radius = Math.sqrt(Math.random()) * maxRadius
  const x = Math.cos(angle) * radius
  const z = Math.sin(angle) * radius
  return { x, y: getRiverClanSurfaceHeight(x, z), z }
}

const createVisitorEventTargetPosition = () => {
  const angle = -Math.PI * 0.62
  const radius = CAMP_RADIUS * 0.72
  const x = Math.cos(angle) * radius
  const z = Math.sin(angle) * radius
  return {
    x,
    y: getRiverClanSurfaceHeight(x, z),
    z,
  }
}

const createPredatorEntryPosition = (targetPosition: Vector3Like) => {
  const targetAngle = Math.atan2(targetPosition.z, targetPosition.x)
  const entryAngle = targetAngle + (Math.random() - 0.5) * Math.PI * 0.44
  const anchor = projectPointToRiverClanWaterEdge(Math.cos(entryAngle), Math.sin(entryAngle))
  return {
    x: anchor.x,
    y: getRiverClanSurfaceHeight(anchor.x, anchor.z),
    z: anchor.z,
  }
}

export const riverClanWorld: ClanWorldProvider = {
  clanId: 'river',
  layout: {
    campRadius: CAMP_RADIUS,
    createCampObjects: () => structuredClone(CAMP_OBJECTS),
    createInitialPrey: () => structuredClone(INITIAL_PREY),
    createFallenMarkerAnchors: () => structuredClone(FALLEN_MARKER_ANCHORS),
  },
  terrain: {
    topRadius: ISLAND_TOP_RADIUS,
    bottomRadius: ISLAND_BOTTOM_RADIUS,
    topInset: ISLAND_TOP_INSET,
    topCapOffset: ISLAND_TOP_CAP_OFFSET,
    stripLandforms: [RIVERCLAN_LAND_BRIDGE_LANDFORM, RIVERCLAN_NORTH_BANK_LANDFORM],
    getEdgeRadius: islandEdgeRadius,
    getSurfaceHeight: getRiverClanSurfaceHeight,
    isPointInWater: isPointInRiverClanWater,
    isPointInFishWater: isPointInRiverClanFishWater,
    projectPointToWaterEdge: projectPointToRiverClanWaterEdge,
    projectPointToFishWaterBand: projectPointToRiverClanFishWaterBand,
    clampPointToPlayableArea: clampRiverClanPointToPlayableArea,
    getTraversalWaypoint: getRiverClanTraversalWaypoint,
  },
  camera: {
    cameraDistancePadding: RIVER_CAMERA_DISTANCE_PADDING,
    focusClampInset: RIVER_FOCUS_CLAMP_INSET,
    minimumZoomRadiusPadding: RIVER_MINIMUM_ZOOM_RADIUS_PADDING,
    shadowExtentMultiplier: RIVER_SHADOW_EXTENT_MULTIPLIER,
    waterSpanMultiplier: RIVERCLAN_WATER_SPAN_MULTIPLIER,
    initialCameraPose: {
      yaw: RIVER_INITIAL_CAMERA_YAW,
      pitch: RIVER_INITIAL_CAMERA_PITCH,
      focus: RIVER_INITIAL_CAMERA_FOCUS,
    },
  },
  spawn: {
    createPredatorEventTargetPosition,
    createVisitorEventTargetPosition,
    createPredatorEntryPosition,
  },
}