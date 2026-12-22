import { type BufferGeometry, DoubleSide, Float32BufferAttribute, Group, MathUtils, Mesh, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, Vector2, type WebGLProgramParametersWithUniforms } from 'three'
import type { ClanWorldTerrainProvider, TerrainCliffWallDescriptor } from '../world/clanWorld'
import { blendColors, MeshKit, type Vec3 } from './meshKit'

const SAMPLE_SPACING = 1.5
const END_TAPER_LENGTH = 3.4
/** Walls lowered out of the way keep this share of their height, as a low rim. */
const LOWERED_HEIGHT = 0.1
/** Cliffs throw shortened shadows: at true length a low sun would leave whole camps in the dark. */
const SHADOW_HEIGHT = 0.42

interface CliffPalette {
  readonly strata: readonly number[]
  readonly top: number
}

const PALETTES: Record<TerrainCliffWallDescriptor['material'], CliffPalette> = {
  sandstone: { strata: [0xbd8a55, 0xcfa069, 0xa97545, 0xd9b27c, 0xb68050, 0xc79561], top: 0xb9a468 },
  'grey-rock': { strata: [0x7d7f77, 0x8b8d84, 0x6c6f68, 0x94958b, 0x757870], top: 0x7f8f55 },
  earth: { strata: [0x775b3f, 0x86684a, 0x684e36, 0x8f7250, 0x5f5238], top: 0x71834a },
}

interface FootSample {
  readonly x: number
  readonly z: number
  readonly footY: number
  /** Unit direction from the walkable side toward the raised ground. */
  outX: number
  outZ: number
  readonly height: number
}

type Point = { readonly x: number; readonly z: number }

function resample(points: readonly Point[]): Point[] {
  const result: Point[] = []
  for (let index = 0; index < points.length - 1; index += 1) {
    const from = points[index]
    const to = points[index + 1]
    const steps = Math.max(1, Math.round(Math.hypot(to.x - from.x, to.z - from.z) / SAMPLE_SPACING))
    for (let step = 0; step < steps; step += 1) {
      result.push({ x: MathUtils.lerp(from.x, to.x, step / steps), z: MathUtils.lerp(from.z, to.z, step / steps) })
    }
  }
  result.push(points[points.length - 1])
  return result
}

const touches = (point: Point, walls: readonly TerrainCliffWallDescriptor[], self: TerrainCliffWallDescriptor): boolean =>
  walls.some(
    (wall) =>
      wall !== self &&
      [wall.points[0], wall.points[wall.points.length - 1]].some((end) => Math.hypot(end.x - point.x, end.z - point.z) < 1.6),
  )

function sampleFoot(wall: TerrainCliffWallDescriptor, walls: readonly TerrainCliffWallDescriptor[], terrain: ClanWorldTerrainProvider): FootSample[] {
  const points = resample(wall.points)
  const closed = Math.hypot(points[0].x - points[points.length - 1].x, points[0].z - points[points.length - 1].z) < 0.6
  const taperStart = !closed && !touches(points[0], walls, wall)
  const taperEnd = !closed && !touches(points[points.length - 1], walls, wall)
  const distances = [0]
  for (let index = 1; index < points.length; index += 1) {
    distances.push(distances[index - 1] + Math.hypot(points[index].x - points[index - 1].x, points[index].z - points[index - 1].z))
  }
  const total = distances[distances.length - 1]
  const taperLength = Math.min(END_TAPER_LENGTH, total * 0.3)
  const surface = points.map((point) => terrain.getSurfaceHeight(point.x, point.z))
  const sign = wall.raisedSide === 'left' ? 1 : -1

  const samples = points.map((point, index): FootSample => {
    const from = Math.max(0, index - 3)
    const to = Math.min(points.length - 1, index + 3)
    let footY = 0
    for (let probe = from; probe <= to; probe += 1) {
      footY += surface[probe]
    }
    const dx = points[to].x - points[from].x
    const dz = points[to].z - points[from].z
    const length = Math.max(0.0001, Math.hypot(dx, dz))
    const startScale = taperStart ? MathUtils.smoothstep(distances[index], -0.5, taperLength) : 1
    const endScale = taperEnd ? MathUtils.smoothstep(total - distances[index], -0.5, taperLength) : 1
    return {
      x: point.x,
      z: point.z,
      footY: footY / (to - from + 1),
      outX: (dz / length) * sign,
      outZ: (-dx / length) * sign,
      height: wall.height * Math.max(0.06, startScale * endScale),
    }
  })
  return samples
}

/** Builds one wall. Every vertex remembers its foot height, so the shader can lower the wall. */
function createCliffGeometry(
  wall: TerrainCliffWallDescriptor,
  walls: readonly TerrainCliffWallDescriptor[],
  terrain: ClanWorldTerrainProvider,
  seed: number,
): BufferGeometry {
  const kit = new MeshKit(seed * 17 + 5)
  const palette = PALETTES[wall.material]
  const strata = wall.faceColor === undefined ? palette.strata : palette.strata.map((color) => blendColors(color, wall.faceColor!, 0.7))
  const topColor = wall.topColor ?? palette.top
  const samples = sampleFoot(wall, walls, terrain)
  const worldBaseY = Math.min(terrain.worldBaseY ?? 0, ...samples.map((sample) => sample.footY)) - 0.3
  const feet: number[] = []
  const bases: number[] = []
  const outs: number[] = []
  /** Tags everything added since the last call. `baseY` is where a plant is rooted; ground passes null. */
  const tag = (sample: FootSample, baseY: number | null): void => {
    const start = feet.length
    for (let vertex = start; vertex < kit.vertexCount; vertex += 1) {
      feet.push(sample.footY)
      bases.push(baseY ?? Number.NaN)
      outs.push(sample.outX, sample.outZ)
    }
  }

  // Face profile: alternating steep bands and shallow ledges, leaning back as it climbs.
  const rows = MathUtils.clamp(Math.round(wall.height / 0.85), 3, 10)
  const batter = wall.material === 'earth' ? 0.42 : wall.material === 'sandstone' ? 0.16 : 0.22
  const jitter = wall.material === 'earth' ? 0.2 : 0.34
  const bandBreaks = Array.from({ length: rows + 1 }, (_, row) => (row === 0 || row === rows ? row / rows : (row + kit.between(-0.26, 0.26)) / rows))
  let setback = 0
  const setbacks = bandBreaks.map((_, row) => {
    if (row > 0) {
      setback += (wall.height / rows) * batter * (row % 2 === 0 ? 1.6 : 0.4)
    }
    return setback
  })
  const face = samples.map((sample) =>
    bandBreaks.map((t, row): Vec3 => {
      const scale = sample.height / wall.height
      const out = setbacks[row] * scale + (row === 0 ? -0.1 : kit.between(-jitter, jitter)) + (row === 0 ? 0 : 0.12)
      return [
        sample.x + sample.outX * out,
        row === 0 ? sample.footY - 0.7 : sample.footY + t * sample.height + kit.between(-0.12, 0.12),
        sample.z + sample.outZ * out,
      ]
    }),
  )
  const topRows = [0.22, 0.6, 1]
  const plateau = samples.map((sample, index) => {
    const lip = face[index][rows]
    const scale = MathUtils.lerp(0.35, 1, sample.height / wall.height)
    return topRows.map((t): Vec3 => [
      lip[0] + sample.outX * wall.topDepth * t * scale,
      lip[1] + (t === 1 ? -0.1 : kit.between(0.05, 0.32)) * scale,
      lip[2] + sample.outZ * wall.topDepth * t * scale,
    ])
  })

  for (let index = 0; index < samples.length - 1; index += 1) {
    // Quads share a foot tag per column, so neighbours are tagged per vertex column below.
    for (let row = 0; row < rows; row += 1) {
      const color = strata[(row + (kit.random() > 0.86 ? 1 : 0)) % strata.length]
      kit.quad(face[index][row], face[index + 1][row], face[index + 1][row + 1], face[index][row + 1], color, 0.085)
    }
    kit.quad(face[index][rows], face[index + 1][rows], plateau[index + 1][0], plateau[index][0], blendColors(topColor, strata[0], 0.3))
    for (let row = 0; row < topRows.length - 1; row += 1) {
      kit.quad(plateau[index][row], plateau[index + 1][row], plateau[index + 1][row + 1], plateau[index][row + 1], topColor, 0.05)
    }
    // The far side drops away to the surrounding country.
    const a = plateau[index][topRows.length - 1]
    const b = plateau[index + 1][topRows.length - 1]
    const slopeA: Vec3 = [a[0] + samples[index].outX * 2.4, worldBaseY, a[2] + samples[index].outZ * 2.4]
    const slopeB: Vec3 = [b[0] + samples[index + 1].outX * 2.4, worldBaseY, b[2] + samples[index + 1].outZ * 2.4]
    kit.quad(a, b, slopeB, slopeA, blendColors(topColor, strata[2], 0.4), 0.06)
    tag(samples[index], null)
  }
  for (const [index, side] of [[0, 0], [samples.length - 1, 1]] as const) {
    // Close the tapered ends so the wall never looks hollow.
    const lip = face[index][rows]
    const back = plateau[index][topRows.length - 1]
    const ground: Vec3 = [back[0], worldBaseY, back[2]]
    if (side === 0) {
      kit.quad(face[index][0], lip, back, ground, strata[1])
    } else {
      kit.quad(lip, face[index][0], ground, back, strata[1])
    }
    tag(samples[index], null)
  }

  // Tumbled blocks along the foot.
  for (const [index, sample] of samples.entries()) {
    if (sample.height < wall.height * 0.4 || kit.random() > (wall.material === 'earth' ? 0.2 : 0.42)) {
      continue
    }
    const size = kit.between(0.26, 0.68)
    kit.blob([face[index][0][0] + sample.outX * 0.1, sample.footY + size * 0.2, face[index][0][2] + sample.outZ * 0.1], [size, size * 0.72, size * 0.9], kit.pick(strata), 0.2, size > 0.5 ? 1 : 0)
    tag(sample, sample.footY)
  }

  addTopVegetation(kit, wall, samples, plateau, tag)

  const geometry = kit.build()
  geometry.setAttribute('aFootY', new Float32BufferAttribute(feet, 1))
  const positions = geometry.attributes.position
  geometry.setAttribute('aBaseY', new Float32BufferAttribute(bases.map((base, vertex) => (Number.isNaN(base) ? positions.getY(vertex) : base)), 1))
  geometry.setAttribute('aOut', new Float32BufferAttribute(outs, 2))
  smoothSharedTags(geometry)
  return geometry
}

/** Vertices at the same spot must be lowered alike or the wall would tear along column edges. */
function smoothSharedTags(geometry: BufferGeometry): void {
  const position = geometry.attributes.position
  const foot = geometry.attributes.aFootY
  const out = geometry.attributes.aOut
  const groups = new Map<string, number[]>()
  for (let index = 0; index < position.count; index += 1) {
    const key = `${position.getX(index).toFixed(3)}|${position.getY(index).toFixed(3)}|${position.getZ(index).toFixed(3)}`
    const group = groups.get(key)
    if (group) {
      group.push(index)
    } else {
      groups.set(key, [index])
    }
  }
  for (const group of groups.values()) {
    if (group.length < 2) {
      continue
    }
    let footY = 0
    let outX = 0
    let outZ = 0
    for (const index of group) {
      footY += foot.getX(index)
      outX += out.getX(index)
      outZ += out.getY(index)
    }
    const length = Math.max(0.0001, Math.hypot(outX, outZ))
    for (const index of group) {
      foot.setX(index, footY / group.length)
      out.setXY(index, outX / length, outZ / length)
    }
  }
}

function addTopVegetation(
  kit: MeshKit,
  wall: TerrainCliffWallDescriptor,
  samples: readonly FootSample[],
  plateau: readonly (readonly Vec3[])[],
  tag: (sample: FootSample, baseY: number | null) => void,
): void {
  const kind = wall.topVegetation ?? 'none'
  if (kind === 'none') {
    return
  }
  const dry = wall.material === 'sandstone'
  const grasses = dry ? [0xa89f5c, 0x97924f, 0xb5aa68] : [0x7c9052, 0x6c8046, 0x8c9c5e]
  const shrubs = dry ? [0x7f8548, 0x6f773f, 0x8b8f52] : [0x55703a, 0x486231, 0x637d45]

  for (const [index, sample] of samples.entries()) {
    if (sample.height < wall.height * 0.55) {
      continue
    }
    const spot = (depth: number): Vec3 => {
      const row = depth < 0.6 ? 0 : 1
      const from = plateau[index][row]
      const to = plateau[index][row + 1]
      const t = row === 0 ? (depth - 0.22) / 0.38 : (depth - 0.6) / 0.4
      return [MathUtils.lerp(from[0], to[0], t), MathUtils.lerp(from[1], to[1], t) - 0.04, MathUtils.lerp(from[2], to[2], t)]
    }
    for (let count = 0; count < 2; count += 1) {
      const base = spot(kit.between(0.22, 0.55))
      for (let blade = 0; blade < 4; blade += 1) {
        kit.cone([base[0] + kit.between(-0.2, 0.2), base[1], base[2] + kit.between(-0.2, 0.2)], [kit.between(-0.4, 0.4), 1, kit.between(-0.4, 0.4)], kit.between(0.35, 0.7), 0.06, kit.pick(grasses), 3)
      }
      tag(sample, base[1])
    }
    if (kind !== 'grass' && kit.random() < (kind === 'scrub' ? 0.6 : 0.4)) {
      const base = spot(kit.between(0.3, 0.8))
      const size = kit.between(0.45, 0.9)
      kit.blob([base[0], base[1] + size * 0.4, base[2]], [size, size * 0.66, size], kit.pick(shrubs), 0.18)
      kit.blob([base[0] + size * 0.6, base[1] + size * 0.24, base[2] + size * 0.3], [size * 0.6, size * 0.44, size * 0.6], kit.pick(shrubs), 0.18)
      tag(sample, base[1])
    }
    if (kind === 'trees' && index % 2 === 0) {
      const base = spot(kit.between(0.4, 0.95))
      const height = kit.between(3, 4.8)
      kit.tube(base, [base[0], base[1] + height * 0.66, base[2]], 0.24, 0.14, 0x64492f, 6)
      if (kit.random() > 0.5) {
        for (let tier = 0; tier < 3; tier += 1) {
          kit.cone([base[0], base[1] + height * (0.34 + tier * 0.24), base[2]], [0, 1, 0], height * 0.42, 1.35 - tier * 0.32, kit.pick([0x4f6d3c, 0x587843, 0x466236]), 7)
        }
      } else {
        const size = kit.between(1.1, 1.5)
        kit.blob([base[0], base[1] + height * 0.86, base[2]], [size, size * 0.86, size], kit.pick([0x6f8f4c, 0x638344, 0x7b9a55]), 0.12)
        kit.blob([base[0] + size * 0.6, base[1] + height * 0.7, base[2] - size * 0.3], [size * 0.66, size * 0.56, size * 0.66], kit.pick([0x6f8f4c, 0x638344]), 0.12)
      }
      tag(sample, base[1])
    }
  }
}

/**
 * All of a camp's cliff walls. Walls standing between the camera and the camp sink to a low rim,
 * so the clearing is visible from every side. They are never registered for picking.
 */
export class CliffWalls {
  public readonly root = new Group()
  private readonly cameraDirection = { value: new Vector2(1, 0) }
  private placed = false

  public constructor(terrain: ClanWorldTerrainProvider) {
    const walls = (terrain.cliffWalls ?? []).filter((wall) => wall.points.length >= 2 && wall.height > 0)
    if (walls.length === 0) {
      return
    }

    const attributes = 'attribute float aFootY;\nattribute float aBaseY;\nattribute vec2 aOut;\n'
    const lower = (keep: string, plants: string): string => `#include <begin_vertex>
      {
        float cliffKeep = ${keep};
        float cliffBase = min(aBaseY, aFootY + (aBaseY - aFootY) * cliffKeep);
        transformed.y = cliffBase + (position.y - aBaseY) * ${plants};
      }`

    const material = new MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, side: DoubleSide })
    material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
      shader.uniforms.uCliffCamera = this.cameraDirection
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${attributes}uniform vec2 uCliffCamera;`)
        .replace(
          '#include <begin_vertex>',
          `float cliffFacing = smoothstep(-0.12, 0.34, dot(aOut, uCliffCamera));\n${lower(`mix(1.0, ${LOWERED_HEIGHT.toFixed(2)}, cliffFacing)`, 'mix(1.0, 0.16, cliffFacing)')}`,
        )
    }
    material.customProgramCacheKey = () => 'cliff-wall'

    const depthMaterial = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide })
    depthMaterial.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${attributes}`)
        .replace('#include <begin_vertex>', lower(SHADOW_HEIGHT.toFixed(2), '0.5'))
    }
    depthMaterial.customProgramCacheKey = () => 'cliff-wall-depth'

    for (const [index, wall] of walls.entries()) {
      const mesh = new Mesh(createCliffGeometry(wall, walls, terrain, index + 1), material)
      mesh.name = `cliff-${wall.id}`
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.customDepthMaterial = depthMaterial
      this.root.add(mesh)
    }
  }

  public update(cameraYaw: number, deltaSeconds: number): void {
    const direction = this.cameraDirection.value
    const x = Math.cos(cameraYaw)
    const z = Math.sin(cameraYaw)
    const blend = this.placed ? 1 - Math.exp(-deltaSeconds * 7) : 1
    this.placed = true
    direction.set(MathUtils.lerp(direction.x, x, blend), MathUtils.lerp(direction.y, z, blend))
    if (direction.lengthSq() < 0.0001) {
      direction.set(x, z)
    }
    direction.normalize()
  }
}
