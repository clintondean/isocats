import { BatchedMesh, Mesh, Object3D } from 'three'
import { BAKED_PART_MATERIAL } from './meshBake'

/**
 * Baked parts live on this layer. The camera does not see it, so they are not drawn one by one;
 * the batch draws them. They stay in the scene to carry their pose and to be clicked on, so the
 * raycaster must have this layer switched on.
 */
export const BATCHED_PART_LAYER = 1

interface BatchedPart {
  mesh: Mesh
  geometryId: number
  instanceId: number
  visible: boolean
}

/**
 * Draws every baked part of every cat and prey animal in one draw call (and one more for shadows).
 *
 * Each part keeps its own node in the scene and is posed exactly as before. Once a frame, after
 * the scene's matrices are up to date, `sync` copies each part's place and visibility into the batch.
 */
export class PartBatch {
  public readonly mesh: BatchedMesh
  private readonly partsByRoot = new Map<Object3D, BatchedPart[]>()
  private maxInstances = 1024
  private maxVertices = 160_000
  private maxIndices = 720_000

  public constructor() {
    this.mesh = new BatchedMesh(this.maxInstances, this.maxVertices, this.maxIndices, BAKED_PART_MATERIAL.clone())
    this.mesh.castShadow = true
    this.mesh.receiveShadow = true
    // The parts are spread over the whole territory; each is culled on its own instead.
    this.mesh.frustumCulled = false
    this.mesh.perObjectFrustumCulled = true
    this.mesh.sortObjects = false
    this.mesh.raycast = () => {}
  }

  /** Takes over drawing of every baked part under `root`. */
  public add(root: Object3D): void {
    if (this.partsByRoot.has(root)) {
      return
    }
    const parts: BatchedPart[] = []
    root.traverse((node) => {
      if (!(node instanceof Mesh) || node.material !== BAKED_PART_MATERIAL) {
        return
      }
      const geometryId = this.addGeometry(node)
      const instanceId = this.addInstance(geometryId)
      this.mesh.setVisibleAt(instanceId, false)
      node.layers.set(BATCHED_PART_LAYER)
      parts.push({ mesh: node, geometryId, instanceId, visible: false })
    })
    this.partsByRoot.set(root, parts)
  }

  public remove(root: Object3D): void {
    const parts = this.partsByRoot.get(root)
    if (!parts) {
      return
    }
    for (const part of parts) {
      this.mesh.deleteInstance(part.instanceId)
      this.mesh.deleteGeometry(part.geometryId)
      part.mesh.layers.set(0)
    }
    this.partsByRoot.delete(root)
  }

  /** Call once a frame, after `scene.updateMatrixWorld()` and before rendering. */
  public sync(): void {
    for (const [root, parts] of this.partsByRoot) {
      const rootVisible = isShown(root, null)
      for (const part of parts) {
        const visible = rootVisible && isShown(part.mesh, root)
        if (visible !== part.visible) {
          part.visible = visible
          this.mesh.setVisibleAt(part.instanceId, visible)
        }
        if (visible) {
          this.mesh.setMatrixAt(part.instanceId, part.mesh.matrixWorld)
        }
      }
    }
  }

  public dispose(): void {
    this.partsByRoot.clear()
    this.mesh.dispose()
  }

  private addGeometry(node: Mesh): number {
    const geometry = node.geometry
    const vertices = geometry.attributes.position.count
    const indices = geometry.index ? geometry.index.count : 0
    try {
      return this.mesh.addGeometry(geometry)
    } catch {
      // Full. Reclaim the room left by anything removed, and if that is not enough, grow.
      this.mesh.optimize()
      try {
        return this.mesh.addGeometry(geometry)
      } catch {
        this.maxVertices = Math.ceil((this.maxVertices + vertices) * 1.5)
        this.maxIndices = Math.ceil((this.maxIndices + indices) * 1.5)
        this.mesh.setGeometrySize(this.maxVertices, this.maxIndices)
        return this.mesh.addGeometry(geometry)
      }
    }
  }

  private addInstance(geometryId: number): number {
    try {
      return this.mesh.addInstance(geometryId)
    } catch {
      this.maxInstances *= 2
      this.mesh.setInstanceCount(this.maxInstances)
      return this.mesh.addInstance(geometryId)
    }
  }
}

/** Whether `node` and everything between it and `stopAt` (not included) is switched on. */
function isShown(node: Object3D, stopAt: Object3D | null): boolean {
  for (let current: Object3D | null = node; current && current !== stopAt; current = current.parent) {
    if (!current.visible) {
      return false
    }
  }
  return true
}

/**
 * `scene.updateMatrixWorld()` without the hidden parts. Every cat carries dozens of switched-off
 * effect meshes (status marks, sickness and dust puffs), and three.js recomputes all of their
 * matrices every frame. A hidden node is brought up to date on the frame it is shown again,
 * because its parents are recomputed, and so force it, every frame.
 */
export function updateVisibleWorldMatrices(node: Object3D, force = false): void {
  if (!node.visible) {
    return
  }
  if (node.matrixAutoUpdate) {
    node.updateMatrix()
  }
  if (node.matrixWorldNeedsUpdate || force) {
    if (node.matrixWorldAutoUpdate) {
      if (node.parent === null) {
        node.matrixWorld.copy(node.matrix)
      } else {
        node.matrixWorld.multiplyMatrices(node.parent.matrixWorld, node.matrix)
      }
    }
    node.matrixWorldNeedsUpdate = false
    force = true
  }
  const children = node.children
  for (let index = 0; index < children.length; index += 1) {
    updateVisibleWorldMatrices(children[index], force)
  }
}
