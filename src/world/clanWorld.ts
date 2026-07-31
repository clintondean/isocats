import type { ClanId } from '../data/clans'
import type { PreyState, Vector3Like, WorldObject } from '../types'

export interface TerrainStripLandformDescriptor {
  readonly id: string
  readonly minX: number
  readonly maxX: number
  readonly renderSouthShoreline?: boolean
  getSouthEdgeZ(x: number): number
  getNorthEdgeZ(x: number): number
}

export interface TerrainStreamWaterFeatureDescriptor {
  readonly id: string
  readonly kind: 'stream'
  readonly points: ReadonlyArray<Pick<Vector3Like, 'x' | 'z'>>
  readonly halfWidth: number
  readonly bankHalfWidth: number
  readonly waterY: number
}

export interface TerrainPoolWaterFeatureDescriptor {
  readonly id: string
  readonly kind: 'pool'
  readonly center: Pick<Vector3Like, 'x' | 'z'>
  readonly radiusX: number
  readonly radiusZ: number
  readonly bankRadiusX: number
  readonly bankRadiusZ: number
  readonly waterY: number
}

export type TerrainWaterFeatureDescriptor = TerrainStreamWaterFeatureDescriptor | TerrainPoolWaterFeatureDescriptor

export interface ClanWorldLayoutProvider {
  readonly campRadius: number
  createCampObjects(): WorldObject[]
  createInitialPrey(): PreyState[]
  createFallenMarkerAnchors(): Vector3Like[]
}

export interface ClanWorldTerrainProvider {
  readonly topRadius: number
  readonly bottomRadius: number
  readonly topInset: number
  readonly topCapOffset: number
  readonly worldBaseColor?: number
  readonly worldBaseY?: number
  readonly renderWaterPlane?: boolean
  readonly renderBaseTerrainShell?: boolean
  readonly renderTerrainCap?: boolean
  readonly renderShorelineBank?: boolean
  readonly renderShorelineLap?: boolean
  readonly proceduralVegetationStyle?: 'shoreline' | 'forest' | 'moor' | 'none'
  readonly stripLandforms?: readonly TerrainStripLandformDescriptor[]
  readonly waterFeatures?: readonly TerrainWaterFeatureDescriptor[]
  getEdgeRadius(angle: number, radius: number): number
  getSurfaceHeight(x: number, z: number): number
  isPointInWater(x: number, z: number): boolean
  isPointInFishWater(x: number, z: number): boolean
  projectPointToWaterEdge(x: number, z: number): Vector3Like
  projectPointToFishWaterBand(x: number, z: number): Vector3Like
  clampPointToPlayableArea?(x: number, z: number): { x: number; z: number }
  getTraversalWaypoint?(from: Vector3Like, to: Vector3Like): Vector3Like | null
}

export interface ClanWorldInitialCameraPose {
  readonly yaw: number
  readonly pitch?: number
  readonly focus: Vector3Like
}

export interface ClanWorldCameraProvider {
  readonly cameraDistancePadding: number
  readonly focusClampInset: number
  readonly minimumZoomRadiusPadding: number
  readonly shadowExtentMultiplier: number
  readonly waterSpanMultiplier: number
  readonly initialCameraPose?: ClanWorldInitialCameraPose
}

export interface ClanWorldSpawnProvider {
  createPredatorEventTargetPosition(ringRadius: number): Vector3Like
  createVisitorEventTargetPosition(): Vector3Like
  createPredatorEntryPosition(targetPosition: Vector3Like): Vector3Like
}

export interface ClanWorldProvider {
  readonly clanId: ClanId
  readonly layout: ClanWorldLayoutProvider
  readonly terrain: ClanWorldTerrainProvider
  readonly camera: ClanWorldCameraProvider
  readonly spawn: ClanWorldSpawnProvider
}