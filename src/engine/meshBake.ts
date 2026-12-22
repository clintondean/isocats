import { BufferGeometry, Float32BufferAttribute, FrontSide, Matrix3, Matrix4, Mesh, MeshStandardMaterial, Object3D, Vector3 } from 'three'

/**
 * One material for every baked part in the game. Colour comes from the vertices, so a whole cat
 * (and every other cat) can be drawn without switching material.
 */
export const BAKED_PART_MATERIAL = new MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true })

interface BakePiece {
  geometry: BufferGeometry
  matrix: Matrix4
  material: MeshStandardMaterial
}

/** A plain matte, flat-shaded, opaque material: the only kind whose look survives being baked into vertex colours. */
function isBakeable(mesh: Mesh, anyFinish = false): boolean {
  const material = mesh.material
  if (Array.isArray(material) || !(material instanceof MeshStandardMaterial) || mesh.geometry.attributes.position === undefined) {
    return false
  }
  if ((mesh as { isInstancedMesh?: boolean }).isInstancedMesh || (mesh as { isSkinnedMesh?: boolean }).isSkinnedMesh) {
    return false
  }
  return (
    (material.flatShading || anyFinish) &&
    !material.transparent &&
    material.opacity === 1 &&
    material.map === null &&
    material.side === FrontSide &&
    !material.vertexColors &&
    (anyFinish ||
      (material.metalness === 0 &&
        material.roughness >= 0.75 &&
        (material.emissiveIntensity === 0 || material.emissive.r + material.emissive.g + material.emissive.b === 0)))
  )
}

function mergePieces(pieces: readonly BakePiece[]): BufferGeometry {
  let vertexCount = 0
  let indexCount = 0
  for (const piece of pieces) {
    const count = piece.geometry.attributes.position.count
    vertexCount += count
    indexCount += piece.geometry.index ? piece.geometry.index.count : count
  }

  const positions = new Float32Array(vertexCount * 3)
  const normals = new Float32Array(vertexCount * 3)
  const colors = new Float32Array(vertexCount * 3)
  const indices: number[] = new Array(indexCount)
  const point = new Vector3()
  const normalMatrix = new Matrix3()
  let vertexOffset = 0
  let indexOffset = 0

  for (const piece of pieces) {
    const position = piece.geometry.attributes.position
    const normal = piece.geometry.attributes.normal
    const index = piece.geometry.index
    const color = piece.material.color
    normalMatrix.getNormalMatrix(piece.matrix)

    for (let vertex = 0; vertex < position.count; vertex += 1) {
      const at = (vertexOffset + vertex) * 3
      point.fromBufferAttribute(position, vertex).applyMatrix4(piece.matrix)
      positions[at] = point.x
      positions[at + 1] = point.y
      positions[at + 2] = point.z
      if (normal) {
        point.fromBufferAttribute(normal, vertex).applyMatrix3(normalMatrix).normalize()
        normals[at] = point.x
        normals[at + 1] = point.y
        normals[at + 2] = point.z
      } else {
        normals[at + 1] = 1
      }
      colors[at] = color.r
      colors[at + 1] = color.g
      colors[at + 2] = color.b
    }

    // A mirrored piece (negative scale) would otherwise come out inside-out.
    const flipped = piece.matrix.determinant() < 0
    const count = index ? index.count : position.count
    for (let corner = 0; corner < count; corner += 3) {
      const a = (index ? index.getX(corner) : corner) + vertexOffset
      const b = (index ? index.getX(corner + 1) : corner + 1) + vertexOffset
      const c = (index ? index.getX(corner + 2) : corner + 2) + vertexOffset
      indices[indexOffset + corner] = a
      indices[indexOffset + corner + 1] = flipped ? c : b
      indices[indexOffset + corner + 2] = flipped ? b : c
    }

    vertexOffset += position.count
    indexOffset += count
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeBoundingSphere()
  geometry.computeBoundingBox()
  return geometry
}

/**
 * Welds the parts of a model that never move against each other into single meshes.
 *
 * A model is a tree of nodes. Only some of them are ever posed after it is built (a head, a paw,
 * a blinking eye); those are the `joints`. Every plain matte mesh hanging between two joints is
 * rigid relative to the joint above it, so all of them are merged into one vertex-coloured mesh
 * on that joint. A joint that is itself such a mesh absorbs its rigid parts into its own geometry.
 *
 * `leaveAlone` subtrees (effects, overlays, anything switched on and off or faded) are skipped,
 * as are hidden parts and any material that is not plain matte. `acceptFinish` names meshes whose
 * slight gloss, glow or smooth shading is small enough to give up (a cat's eyes), so they are welded as matte, faceted parts too.
 *
 * Returns the number of meshes removed.
 */
export function bakeRigidParts(
  root: Object3D,
  joints: Iterable<Object3D | null | undefined>,
  leaveAlone: Iterable<Object3D | null | undefined> = [],
  acceptFinish: Iterable<Object3D | null | undefined> = [],
): number {
  const jointSet = new Set<Object3D>([root])
  for (const joint of joints) {
    if (joint) {
      jointSet.add(joint)
    }
  }
  const skipSet = new Set<Object3D>()
  for (const node of leaveAlone) {
    if (node) {
      skipSet.add(node)
      jointSet.delete(node)
    }
  }

  const glossy = new Set<Object3D | null | undefined>(acceptFinish)
  const bakeable = (mesh: Mesh): boolean => isBakeable(mesh, glossy.has(mesh))

  let removed = 0
  const identity = new Matrix4()

  const collect = (node: Object3D, parentMatrix: Matrix4, pieces: BakePiece[]): void => {
    for (const child of [...node.children]) {
      if (skipSet.has(child)) {
        continue
      }
      if (jointSet.has(child)) {
        bakeJoint(child)
        continue
      }
      if (!child.visible) {
        continue
      }

      child.updateMatrix()
      const matrix = new Matrix4().multiplyMatrices(parentMatrix, child.matrix)
      collect(child, matrix, pieces)

      if (child instanceof Mesh) {
        if (child.children.length === 0 && bakeable(child)) {
          pieces.push({ geometry: child.geometry, matrix, material: child.material as MeshStandardMaterial })
          castShadow ||= child.castShadow
          receiveShadow ||= child.receiveShadow
          node.remove(child)
          removed += 1
        }
      } else if (child.children.length === 0 && (child as { isGroup?: boolean }).isGroup) {
        node.remove(child)
      }
    }
  }

  // Shadow flags of the joint being baked; a welded mesh casts or receives if any of its parts did.
  let castShadow = false
  let receiveShadow = false

  const bakeJoint = (joint: Object3D): void => {
    const outerCast = castShadow
    const outerReceive = receiveShadow
    castShadow = false
    receiveShadow = false

    const pieces: BakePiece[] = []
    collect(joint, identity, pieces)

    if (joint instanceof Mesh && joint.visible && bakeable(joint)) {
      // The joint itself stays and absorbs its rigid parts.
      if (pieces.length > 0) {
        const own = joint.geometry
        joint.geometry = mergePieces([{ geometry: own, matrix: identity, material: joint.material as MeshStandardMaterial }, ...pieces])
        joint.castShadow ||= castShadow
        joint.receiveShadow ||= receiveShadow
        own.dispose()
      } else {
        const own = joint.geometry
        joint.geometry = mergePieces([{ geometry: own, matrix: identity, material: joint.material as MeshStandardMaterial }])
        own.dispose()
      }
      joint.material = BAKED_PART_MATERIAL
    } else if (pieces.length > 0) {
      const welded = new Mesh(mergePieces(pieces), BAKED_PART_MATERIAL)
      welded.castShadow = castShadow
      welded.receiveShadow = receiveShadow
      joint.add(welded)
      removed -= 1
    }
    for (const piece of pieces) {
      piece.geometry.dispose()
    }

    castShadow = outerCast
    receiveShadow = outerReceive
  }

  bakeJoint(root)
  return removed
}
