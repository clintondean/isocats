import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, Group, IcosahedronGeometry, Matrix3, Mesh, MeshStandardMaterial, Vector3 } from 'three'

export type Vec3 = readonly [number, number, number]

const TAU = Math.PI * 2

/** Small deterministic generator, so a den or cliff looks the same every time its camp is opened. */
export function createSeededRandom(seed: number): () => number {
  let state = (seed * 2654435761) >>> 0 || 1
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

export const blendColors = (from: number, to: number, amount: number): number => new Color(from).lerp(new Color(to), amount).getHex()

const blobTemplates = new Map<number, Float32Array>()

function getBlobTemplate(detail: number): Float32Array {
  const cached = blobTemplates.get(detail)
  if (cached) {
    return cached
  }
  const geometry = new IcosahedronGeometry(1, detail)
  const positions = new Float32Array(geometry.attributes.position.array)
  geometry.dispose()
  blobTemplates.set(detail, positions)
  return positions
}

/**
 * Collects low-poly pieces into one flat-shaded, vertex-coloured geometry, so a model made of a
 * hundred twigs still costs a single draw call.
 */
export class MeshKit {
  public readonly random: () => number
  private readonly positions: number[] = []
  private readonly colors: number[] = []
  private readonly scratch = new Color()

  public constructor(seed: number) {
    this.random = createSeededRandom(seed)
  }

  public get vertexCount(): number {
    return this.positions.length / 3
  }

  public between(min: number, max: number): number {
    return min + (max - min) * this.random()
  }

  public pick<T>(values: readonly T[]): T {
    return values[Math.floor(this.random() * values.length) % values.length]
  }

  public triangle(a: Vec3, b: Vec3, c: Vec3, color: number, variation = 0.07): void {
    this.scratch.setHex(color).multiplyScalar(1 + (this.random() - 0.5) * 2 * variation)
    for (const point of [a, b, c]) {
      this.positions.push(point[0], point[1], point[2])
      this.colors.push(this.scratch.r, this.scratch.g, this.scratch.b)
    }
  }

  public quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, color: number, variation = 0.07): void {
    this.triangle(a, b, c, color, variation)
    this.triangle(a, c, d, color, variation)
  }

  /** A tapered stem through a list of points. */
  public path(points: readonly Vec3[], startRadius: number, endRadius: number, color: number, sides = 5): void {
    let previousRing: Vec3[] | null = null
    for (let index = 0; index < points.length; index += 1) {
      const before = points[Math.max(0, index - 1)]
      const after = points[Math.min(points.length - 1, index + 1)]
      const direction = new Vector3(after[0] - before[0], after[1] - before[1], after[2] - before[2]).normalize()
      const reference = Math.abs(direction.y) > 0.92 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)
      const right = new Vector3().crossVectors(reference, direction).normalize()
      const up = new Vector3().crossVectors(direction, right)
      const radius = startRadius + (endRadius - startRadius) * (index / Math.max(1, points.length - 1))
      const ring: Vec3[] = []
      for (let side = 0; side < sides; side += 1) {
        const angle = (side / sides) * TAU
        const x = Math.cos(angle) * radius
        const y = Math.sin(angle) * radius
        ring.push([
          points[index][0] + right.x * x + up.x * y,
          points[index][1] + right.y * x + up.y * y,
          points[index][2] + right.z * x + up.z * y,
        ])
      }
      if (previousRing) {
        for (let side = 0; side < sides; side += 1) {
          const next = (side + 1) % sides
          this.quad(previousRing[side], previousRing[next], ring[next], ring[side], color)
        }
      }
      previousRing = ring
    }
    if (previousRing && endRadius > 0.05) {
      const tip = points[points.length - 1]
      for (let side = 0; side < sides; side += 1) {
        this.triangle(previousRing[side], previousRing[(side + 1) % sides], tip, color)
      }
    }
  }

  public tube(from: Vec3, to: Vec3, startRadius: number, endRadius: number, color: number, sides = 5): void {
    this.path([from, to], startRadius, endRadius, color, sides)
  }

  /** A spike from `base` along `direction`: grass blades, thorns, gorse spines, pine tiers. */
  public cone(base: Vec3, direction: Vec3, length: number, radius: number, color: number, sides = 4): void {
    const unit = new Vector3(direction[0], direction[1], direction[2]).normalize()
    this.path([base, [base[0] + unit.x * length, base[1] + unit.y * length, base[2] + unit.z * length]], radius, 0.001, color, sides)
  }

  /** A lumpy faceted ball: foliage clumps, moss, boulders. */
  public blob(center: Vec3, scale: Vec3, color: number, jitter = 0.14, detail = 1, variation = 0.08): void {
    const template = getBlobTemplate(detail)
    const seed = this.random() * 1000
    const place = (offset: number): Vec3 => {
      const x = template[offset]
      const y = template[offset + 1]
      const z = template[offset + 2]
      const noise = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed) * 43758.5453
      const bump = 1 + (noise - Math.floor(noise) - 0.5) * 2 * jitter
      return [center[0] + x * scale[0] * bump, center[1] + y * scale[1] * bump, center[2] + z * scale[2] * bump]
    }
    for (let offset = 0; offset < template.length; offset += 9) {
      this.triangle(place(offset), place(offset + 3), place(offset + 6), color, variation)
    }
  }

  /** An arching fern frond with a stepped, leafy outline. */
  public frond(base: Vec3, yaw: number, length: number, rise: number, width: number, color: number, segments = 6): void {
    const forward: Vec3 = [Math.sin(yaw), 0, Math.cos(yaw)]
    const side: Vec3 = [Math.cos(yaw), 0, -Math.sin(yaw)]
    const at = (t: number): Vec3 => {
      const out = length * t
      const y = rise * Math.sin(Math.min(1, t * 1.06) * Math.PI * 0.78) * 1.12
      return [base[0] + forward[0] * out, base[1] + y, base[2] + forward[2] * out]
    }
    for (let index = 0; index < segments; index += 1) {
      const start = at(index / segments)
      const end = at((index + 1) / segments)
      const wide = width * Math.sin(((index + 0.9) / (segments + 0.6)) * Math.PI) * 0.5 + 0.02
      const narrow = wide * 0.45
      for (const sign of [-1, 1]) {
        this.quad(
          start,
          [start[0] + side[0] * wide * sign, start[1] - wide * 0.35, start[2] + side[2] * wide * sign],
          [end[0] + side[0] * narrow * sign, end[1] - narrow * 0.35, end[2] + side[2] * narrow * sign],
          end,
          color,
          0.1,
        )
      }
    }
  }

  public build(): BufferGeometry {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
    return geometry
  }
}

interface BakeBucket {
  positions: number[]
  normals: number[]
  colors: number[]
  castShadow: boolean
  receiveShadow: boolean
}

// Every baked piece of scenery looks the same to the renderer apart from its vertices, so they
// share materials; switching material is most of the cost of drawing a small mesh. Whether a mesh
// receives shadows is built into its shader, so a material must not be shared across that.
const bakedMaterials = new Map<string, MeshStandardMaterial>()
function getBakedMaterial(flatShading: boolean, receiveShadow: boolean): MeshStandardMaterial {
  const key = `${flatShading}|${receiveShadow}`
  let material = bakedMaterials.get(key)
  if (!material) {
    material = new MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading })
    bakedMaterials.set(key, material)
  }
  return material
}

/**
 * Collapses a group of never-moving, single-material meshes into a few vertex-coloured ones, split
 * into map cells so off-screen scenery is still culled. Scattered undergrowth is thousands of
 * little meshes; drawn one by one it used most of the frame. The originals are disposed.
 */
export function bakeStaticGroup(source: Group, cellSize = 26): Group {
  source.updateMatrixWorld(true)
  const inverse = source.matrixWorld.clone().invert()
  const buckets = new Map<string, BakeBucket>()
  const baked = new Group()
  baked.position.copy(source.position)
  baked.quaternion.copy(source.quaternion)
  baked.scale.copy(source.scale)
  const point = new Vector3()
  const normal = new Vector3()
  const normalMatrix = new Matrix3()

  source.traverse((node) => {
    if (!(node instanceof Mesh) || !(node.material instanceof MeshStandardMaterial)) {
      return
    }
    const geometry = node.geometry as BufferGeometry
    const material = node.material
    const matrix = inverse.clone().multiply(node.matrixWorld)
    normalMatrix.getNormalMatrix(matrix)
    const cell = Number.isFinite(cellSize) ? `${Math.floor(matrix.elements[12] / cellSize)}:${Math.floor(matrix.elements[14] / cellSize)}` : 'all'
    const key = `${material.flatShading}|${node.castShadow}|${node.receiveShadow}|${cell}`
    let bucket = buckets.get(key)
    if (!bucket) {
      bucket = { positions: [], normals: [], colors: [], castShadow: node.castShadow, receiveShadow: node.receiveShadow }
      buckets.set(key, bucket)
    }
    const position = geometry.attributes.position
    const normals = geometry.attributes.normal
    const index = geometry.index
    const count = index ? index.count : position.count
    for (let step = 0; step < count; step += 1) {
      const vertex = index ? index.getX(step) : step
      point.fromBufferAttribute(position as BufferAttribute, vertex).applyMatrix4(matrix)
      normal.fromBufferAttribute(normals as BufferAttribute, vertex).applyMatrix3(normalMatrix).normalize()
      bucket.positions.push(point.x, point.y, point.z)
      bucket.normals.push(normal.x, normal.y, normal.z)
      bucket.colors.push(material.color.r, material.color.g, material.color.b)
    }
    geometry.dispose()
    material.dispose()
  })

  for (const [key, bucket] of buckets) {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(bucket.positions, 3))
    geometry.setAttribute('normal', new Float32BufferAttribute(bucket.normals, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(bucket.colors, 3))
    const mesh = new Mesh(geometry, getBakedMaterial(key.startsWith('true'), bucket.receiveShadow))
    mesh.castShadow = bucket.castShadow
    mesh.receiveShadow = bucket.receiveShadow
    baked.add(mesh)
  }
  return baked
}
