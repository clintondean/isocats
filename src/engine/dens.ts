import { type BufferGeometry, DoubleSide, MathUtils, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import type { DenStyle } from '../types'
import { blendColors, MeshKit, type Vec3 } from './meshKit'

/**
 * Den models. Every den is built in its own frame with the way in facing +z and the nest at the
 * origin, then turned toward the camp clearing by the caller. Units are world units at scale 1,
 * with room inside for a sleeping cat.
 */

const TAU = Math.PI * 2

interface ShellOptions {
  readonly radiusX: number
  readonly radiusZ: number
  readonly height: number
  /** Half-width of the mouth, in radians either side of +z. */
  readonly mouthAngle: number
  readonly mouthHeight: number
  /** 1 is a dome; larger values give steeper sides and a flatter top. */
  readonly steepness: number
  readonly jitter: number
  readonly angleSteps?: number
  readonly heightSteps?: number
  readonly thickness?: number
  readonly innerColor: number
  /** Leaves the roof off above this fraction of the profile. */
  readonly openAbove?: number
  colorAt(height: number, angle: number): number
}

/** Angle from the mouth (+z), wrapped to -PI..PI. */
const wrap = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle))

/** A hollow with a real mouth: outer skin, dark inner skin, and a lip joining the two. */
function addShell(kit: MeshKit, options: ShellOptions): void {
  const angleSteps = options.angleSteps ?? 22
  const heightSteps = options.heightSteps ?? 7
  const thickness = options.thickness ?? 0.24
  const top = options.openAbove ?? 1
  const bumps: number[][] = []
  for (let row = 0; row <= heightSteps; row += 1) {
    bumps.push(Array.from({ length: angleSteps }, () => 1 + (kit.random() - 0.5) * 2 * options.jitter))
  }

  const pointAt = (row: number, column: number, inner: boolean): Vec3 => {
    const wrapped = ((column % angleSteps) + angleSteps) % angleSteps
    const angle = (wrapped / angleSteps) * TAU
    const t = (row / heightSteps) * top
    const elevation = t * Math.PI * 0.5
    const spread = Math.pow(Math.cos(Math.min(elevation, Math.PI * 0.5 - 0.0001)), 1 / options.steepness)
    const rise = Math.pow(Math.sin(elevation), 1 / Math.max(1, options.steepness * 0.8))
    const bump = row === heightSteps && top === 1 ? 1 : bumps[row][wrapped]
    const inset = inner ? thickness : 0
    return [
      Math.sin(angle) * Math.max(0, options.radiusX - inset) * spread * bump,
      rise * (options.height - inset) * (0.5 + bump * 0.5) - (row === 0 ? 0.12 : 0),
      Math.cos(angle) * Math.max(0, options.radiusZ - inset) * spread * bump,
    ]
  }

  const isOpen = (row: number, column: number): boolean => {
    if (row < 0 || row >= heightSteps) {
      return false
    }
    const angle = Math.abs(wrap(((column + 0.5) / angleSteps) * TAU))
    if (angle >= options.mouthAngle) {
      return false
    }
    const lower = pointAt(row, column, false)[1]
    const upper = pointAt(row + 1, column, false)[1]
    return (lower + upper) * 0.5 < options.mouthHeight * Math.sqrt(1 - Math.pow(angle / options.mouthAngle, 2) * 0.55)
  }

  for (let row = 0; row < heightSteps; row += 1) {
    for (let column = 0; column < angleSteps; column += 1) {
      if (isOpen(row, column)) {
        continue
      }
      const outer = [pointAt(row, column, false), pointAt(row, column + 1, false), pointAt(row + 1, column + 1, false), pointAt(row + 1, column, false)] as const
      const inner = [pointAt(row, column, true), pointAt(row, column + 1, true), pointAt(row + 1, column + 1, true), pointAt(row + 1, column, true)] as const
      const angle = wrap(((column + 0.5) / angleSteps) * TAU)
      const color = options.colorAt((outer[0][1] + outer[2][1]) * 0.5, angle)
      kit.quad(outer[0], outer[1], outer[2], outer[3], color)
      kit.quad(inner[1], inner[0], inner[3], inner[2], options.innerColor)
      if (isOpen(row, column - 1)) {
        kit.quad(outer[0], outer[3], inner[3], inner[0], color)
      }
      if (isOpen(row, column + 1)) {
        kit.quad(outer[2], outer[1], inner[1], inner[2], color)
      }
      if (isOpen(row - 1, column)) {
        kit.quad(outer[1], outer[0], inner[0], inner[1], color)
      }
      if (top < 1 && row === heightSteps - 1) {
        kit.quad(outer[3], outer[2], inner[2], inner[3], color)
      }
    }
  }
}

/** Spots around the den wall, leaving the mouth clear. `t` runs 0..1 from one side of the mouth to the other. */
function wallAngles(count: number, mouthAngle: number): number[] {
  return Array.from({ length: count }, (_, index) => mouthAngle + ((TAU - mouthAngle * 2) * index) / Math.max(1, count - 1))
}

function domePoint(angle: number, elevation: number, radius: number, height: number): Vec3 {
  return [Math.sin(angle) * Math.cos(elevation) * radius, Math.sin(elevation) * height, Math.cos(angle) * Math.cos(elevation) * radius]
}

function addGrassTuft(kit: MeshKit, base: Vec3, height: number, colors: readonly number[], blades = 5): void {
  for (let index = 0; index < blades; index += 1) {
    const lean = kit.between(-0.45, 0.45)
    kit.cone(
      [base[0] + kit.between(-0.16, 0.16), base[1] - 0.05, base[2] + kit.between(-0.16, 0.16)],
      [lean, 1, kit.between(-0.45, 0.45)],
      height * kit.between(0.65, 1.15),
      0.055,
      kit.pick(colors),
      3,
    )
  }
}

function addMossPatch(kit: MeshKit, center: Vec3, size: number): void {
  kit.blob(center, [size, size * 0.32, size * 0.85], kit.pick([0x6f8748, 0x64803f, 0x7b9150]), 0.16)
}

const buildBrambleThicket = (kit: MeshKit): void => {
  const stems = [0x5d4632, 0x6b4f39, 0x4c3a2b]
  const leaves = [0x47602f, 0x53703a, 0x3c5329, 0x617c42]
  addShell(kit, {
    radiusX: 2.08, radiusZ: 1.98, height: 1.72, mouthAngle: 0.62, mouthHeight: 1.25, steepness: 1.25, jitter: 0.09,
    innerColor: 0x2c2a1c, colorAt: () => kit.pick([0x3f4d2a, 0x4a4630, 0x38482a]),
  })
  // Long canes that leap from one side of the thicket to the other.
  for (let index = 0; index < 26; index += 1) {
    const start = kit.between(0.75, TAU - 0.75)
    const sweep = kit.between(0.9, 2.3) * (kit.random() > 0.5 ? 1 : -1)
    const lift = kit.between(0.55, 1.3)
    const points: Vec3[] = []
    for (let step = 0; step <= 5; step += 1) {
      const t = step / 5
      const reach = 2.42 - Math.sin(t * Math.PI) * kit.between(0.3, 0.75)
      points.push([Math.sin(start + sweep * t) * reach, Math.sin(t * Math.PI) * (1.35 + lift * 0.62), Math.cos(start + sweep * t) * reach])
    }
    kit.path(points, 0.07, 0.035, kit.pick(stems), 4)
    for (const point of points.slice(1, -1)) {
      kit.cone(point, [kit.between(-1, 1), kit.between(0, 1), kit.between(-1, 1)], 0.24, 0.035, 0x8c6b4d, 3)
    }
  }
  for (let index = 0; index < 46; index += 1) {
    const angle = kit.between(0.72, TAU - 0.72)
    const point = domePoint(angle, kit.between(0.08, 1.4), 2.16, 1.86)
    const size = kit.between(0.2, 0.42)
    kit.blob(point, [size, size * 0.6, size], kit.pick(leaves), 0.24, 0)
  }
  for (let index = 0; index < 9; index += 1) {
    kit.blob(domePoint(kit.between(0.9, TAU - 0.9), kit.between(0.4, 1.3), 2.34, 2), [0.07, 0.07, 0.07], 0x3b1f3a, 0.05, 0)
  }
}

const buildBushCanopy = (kit: MeshKit): void => {
  const leaves = [0x5f7f3d, 0x6d8d47, 0x54733a, 0x7a9a50]
  for (const angle of wallAngles(7, 0.7)) {
    const foot: Vec3 = [Math.sin(angle) * 1.95, 0, Math.cos(angle) * 1.85]
    kit.path([foot, [foot[0] * 0.95, 0.7, foot[2] * 0.95], [foot[0] * 0.45, 1.55, foot[2] * 0.45]], 0.11, 0.06, 0x6a5038, 5)
  }
  // Low boughs that sweep out and down over the sleeping hollow; the camp side stays clear.
  for (const angle of wallAngles(13, 0.78)) {
    const size = kit.between(0.74, 0.96)
    kit.blob([Math.sin(angle) * 2.1, kit.between(0.58, 0.8), Math.cos(angle) * 2], [size, size * 0.8, size], kit.pick(leaves), 0.16)
  }
  for (let index = 0; index < 9; index += 1) {
    const angle = (index / 9) * TAU + 0.2
    const size = kit.between(0.78, 1.02)
    kit.blob([Math.sin(angle) * 1.25, kit.between(1.72, 1.98), Math.cos(angle) * 1.2], [size, size * 0.52, size], kit.pick(leaves), 0.16)
  }
  kit.blob([0, 2.18, -0.15], [1.25, 0.62, 1.2], 0x7a9a50, 0.14)
  for (let index = 0; index < 18; index += 1) {
    const point = domePoint(kit.between(0, TAU), kit.between(0.6, 1.35), 2.35, 2.5)
    kit.blob(point, [0.2, 0.12, 0.2], kit.pick([0x8cab5d, 0x86a556]), 0.2, 0)
  }
}

const buildFernHollow = (kit: MeshKit): void => {
  const greens = [0x5b7d3c, 0x6b8f47, 0x4d6d34, 0x7da052]
  for (const angle of wallAngles(17, 0.6)) {
    const base: Vec3 = [Math.sin(angle) * 1.9, 0, Math.cos(angle) * 1.8]
    // Inner fronds lean over the nest, outer ones spill away from it.
    kit.frond(base, angle + Math.PI + kit.between(-0.35, 0.35), kit.between(1.3, 1.75), kit.between(1.45, 1.95), 0.62, kit.pick(greens))
    kit.frond(base, angle + kit.between(-0.5, 0.5), kit.between(1.05, 1.45), kit.between(0.95, 1.4), 0.58, kit.pick(greens))
    kit.frond(base, angle + Math.PI * 0.5 + kit.between(-0.4, 0.4), kit.between(0.9, 1.3), kit.between(1, 1.5), 0.5, kit.pick(greens))
  }
  for (const angle of wallAngles(9, 0.75)) {
    kit.blob([Math.sin(angle) * 1.95, 0.08, Math.cos(angle) * 1.85], [0.36, 0.2, 0.34], kit.pick([0x5a5236, 0x64803f]), 0.2, 0)
  }
}

/** A standing slab with a rough, faceted face. */
function addRockSlab(kit: MeshKit, center: Vec3, size: Vec3, lean: number, yaw: number, colors: readonly number[]): void {
  const rows = 5
  const columns = 9
  const rings: Vec3[][] = []
  for (let row = 0; row <= rows; row += 1) {
    const t = row / rows
    const taper = 1 - t * 0.34 - (row === rows ? 0.22 : 0)
    rings.push(Array.from({ length: columns }, (_, column) => {
      const angle = (column / columns) * TAU
      const rough = kit.between(0.88, 1.12)
      const localX = Math.sin(angle) * size[0] * taper * rough + lean * t * size[1]
      const localZ = Math.cos(angle) * size[2] * taper * rough
      return [
        center[0] + localX * Math.cos(yaw) + localZ * Math.sin(yaw),
        center[1] + t * size[1] + (row > 0 ? kit.between(-0.09, 0.09) : -0.15),
        center[2] - localX * Math.sin(yaw) + localZ * Math.cos(yaw),
      ] as Vec3
    }))
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const next = (column + 1) % columns
      kit.quad(rings[row][column], rings[row][next], rings[row + 1][next], rings[row + 1][column], kit.pick(colors), 0.09)
    }
  }
  const crown = rings[rows]
  const peak: Vec3 = [
    crown.reduce((sum, point) => sum + point[0], 0) / columns,
    Math.max(...crown.map((point) => point[1])) + 0.1,
    crown.reduce((sum, point) => sum + point[2], 0) / columns,
  ]
  for (let column = 0; column < columns; column += 1) {
    kit.triangle(crown[column], crown[(column + 1) % columns], peak, colors[0], 0.09)
  }
}

const buildRockCleft = (kit: MeshKit): void => {
  const stone = [0x85877c, 0x777a70, 0x92938a, 0x6b6f66]
  // One great rock split top to bottom; the nest lies in the crack.
  addRockSlab(kit, [-1.95, 0, -0.55], [0.98, 3.5, 1.75], 0.07, 0.24, stone)
  addRockSlab(kit, [1.95, 0, -0.6], [0.94, 2.95, 1.65], -0.08, -0.26, stone)
  addRockSlab(kit, [0.1, 0, -2.25], [1.25, 2.1, 0.72], 0, 0.1, [0x5d6159, 0x676b62])
  kit.blob([-1.6, 0.16, 1.45], [0.5, 0.36, 0.44], 0x7f8177, 0.16)
  kit.blob([1.95, 0.12, 1.25], [0.4, 0.3, 0.36], 0x74776d, 0.16)
  addMossPatch(kit, [-1.75, 3.42, -0.5], 0.62)
  addMossPatch(kit, [1.75, 2.92, -0.6], 0.5)
  for (const [x, z, yaw] of [[-2.7, 0.9, -0.9], [2.7, 0.8, 0.9], [-1.1, -2.6, -2.6], [1.4, -2.5, 2.7]] as const) {
    for (let index = 0; index < 4; index += 1) {
      kit.frond([x, 0, z], yaw + kit.between(-0.8, 0.8), kit.between(0.6, 0.9), kit.between(0.6, 0.95), 0.36, kit.pick([0x5b7d3c, 0x6b8f47]), 5)
    }
  }
}

const buildBoulderDen = (kit: MeshKit): void => {
  const stone = [0x8b8c83, 0x7c7e75, 0x989990]
  addShell(kit, {
    radiusX: 2.4, radiusZ: 2.2, height: 2.65, mouthAngle: 0.68, mouthHeight: 1.35, steepness: 1.75, jitter: 0.075,
    angleSteps: 18, heightSteps: 6, thickness: 0.4, innerColor: 0x34342f, colorAt: (height) => (height > 2.2 ? 0x9d9e92 : kit.pick(stone)),
  })
  kit.blob([-2.1, 0.32, 1.35], [0.66, 0.58, 0.58], 0x7f8178, 0.16)
  kit.blob([2.2, 0.26, 1.2], [0.54, 0.46, 0.5], 0x86887f, 0.16)
  addMossPatch(kit, [-0.5, 2.6, -0.3], 0.78)
  addMossPatch(kit, [1.15, 2.2, -0.9], 0.52)
  // Lichen hangs over the way in like a curtain.
  for (let index = 0; index < 11; index += 1) {
    const x = -1.05 + index * 0.21
    const length = kit.between(0.28, 0.62)
    kit.cone([x, 1.72 - Math.abs(x) * 0.26, 1.96 - Math.abs(x) * 0.2], [0, -1, 0.06], length, 0.09, kit.pick([0x7f9160, 0x8b9a6b, 0x70844f]), 3)
  }
}

const buildRootHollow = (kit: MeshKit): void => {
  const bark = [0x6b5138, 0x5d4631, 0x775b40]
  addShell(kit, {
    radiusX: 2.2, radiusZ: 2.1, height: 1.5, mouthAngle: 0.74, mouthHeight: 1.2, steepness: 1.4, jitter: 0.06,
    innerColor: 0x2b2118, colorAt: (height) => (height > 1.3 ? kit.pick([0x66743f, 0x5d6a3a]) : kit.pick([0x644f38, 0x584530])),
  })
  // Roots grip the mound on their way down from the trunk.
  for (const [angle, reach] of [[0.8, 2.7], [1.45, 2.8], [2.1, 2.6], [2.75, 2.5], [-0.8, 2.75], [-1.5, 2.7], [-2.2, 2.6], [0.3, 2.35], [-0.34, 2.3]] as const) {
    const foot = Math.abs(angle) < 0.5 ? 1.3 : -0.1
    const points: Vec3[] = [
      [Math.sin(angle) * 0.35, 2.25, -0.95 + Math.cos(angle) * 0.35],
      [Math.sin(angle) * 1.15, 1.72, -0.5 + Math.cos(angle) * 1.05],
      [Math.sin(angle) * reach * 0.8, Math.max(foot, 0.95), Math.cos(angle) * reach * 0.76],
      [Math.sin(angle) * reach, foot, Math.cos(angle) * reach],
    ]
    kit.path(points, 0.3, Math.abs(angle) < 0.5 ? 0.05 : 0.1, kit.pick(bark), 6)
  }
  kit.path([[0, 1.1, -1], [0.04, 2.6, -1.05], [-0.05, 4.2, -1.15]], 0.78, 0.46, 0x6b5138, 8)
  kit.path([[0, 3.7, -1.1], [-0.9, 4.6, -0.9]], 0.2, 0.1, 0x5d4631)
  kit.path([[0, 3.8, -1.15], [0.85, 4.7, -1.5]], 0.2, 0.1, 0x5d4631)
  for (const [x, y, z, size] of [[0, 5.2, -1.2, 1.35], [-1.15, 4.75, -0.9, 0.95], [1.1, 4.8, -1.6, 1]] as const) {
    kit.blob([x, y, z], [size, size * 0.68, size], kit.pick([0x5f7a42, 0x6b874b, 0x557039]), 0.14)
  }
}

const buildFallenTree = (kit: MeshKit): void => {
  const bark = 0x755a40
  kit.path([[-3.5, 0.78, -1.35], [-1.2, 0.9, -1.25], [1.2, 0.86, -1.2], [3.5, 0.62, -1.45]], 0.8, 0.48, bark, 9)
  // The torn-up root plate at the thick end.
  for (let index = 0; index < 9; index += 1) {
    const angle = (index / 9) * TAU
    kit.path([[-3.35, 0.8, -1.35], [-3.7, 0.8 + Math.sin(angle) * 0.75, -1.35 + Math.cos(angle) * 0.75], [-3.85, 0.8 + Math.sin(angle) * 1.3, -1.35 + Math.cos(angle) * 1.2]], 0.24, 0.05, kit.pick([0x654c35, 0x59422e]), 5)
  }
  kit.blob([-3.5, 0.8, -1.35], [0.26, 0.92, 0.9], 0x5a4632, 0.14)
  // Limbs lean out over the nest and hold up a thatch of dead leaves and moss.
  for (const x of [-1.9, -0.95, 0, 0.95, 1.9]) {
    kit.path([[x, 1.35, -1.15], [x * 1.04, 1.78, -0.1], [x * 1.1, Math.abs(x) > 1.5 ? 0.05 : 1.62, 0.75]], 0.13, 0.05, 0x6a5038)
    kit.path([[x, 1.4, -1.3], [x + 0.25, 2.35, -1.75]], 0.1, 0.03, 0x6a5038, 4)
  }
  for (let row = 0; row < 3; row += 1) {
    for (let index = 0; index < 6; index += 1) {
      const x = -1.95 + index * 0.78 + kit.between(-0.12, 0.12)
      kit.blob([x, 1.72 + Math.sin(row * 1.1) * 0.16, -0.85 + row * 0.5], [0.52, 0.16, 0.4], kit.pick([0x7d6a42, 0x8a7449, 0x6f7f45, 0x66783f]), 0.24, 0)
    }
  }
  for (const [x, z] of [[-2.5, -0.6], [2.6, -0.7], [-2, -2.3], [0.6, -2.3], [2.2, -2.2]] as const) {
    addGrassTuft(kit, [x, 0, z], 0.8, [0x7c9052, 0x6c8046, 0x8c9c5e], 6)
  }
  addMossPatch(kit, [-1.4, 1.62, -1.35], 0.6)
  addMossPatch(kit, [1.7, 1.48, -1.35], 0.5)
}

const buildTreeStump = (kit: MeshKit): void => {
  const bark = [0x6e553c, 0x614a34, 0x7a6046]
  addShell(kit, {
    radiusX: 2.02, radiusZ: 1.95, height: 1.95, mouthAngle: 0.66, mouthHeight: 1.18, steepness: 3.6, jitter: 0.05,
    angleSteps: 20, heightSteps: 5, thickness: 0.34, openAbove: 0.62, innerColor: 0x4a3625, colorAt: () => kit.pick(bark),
  })
  // A splintered rim where the trunk snapped.
  for (const angle of wallAngles(19, 0.35)) {
    kit.cone([Math.sin(angle) * 1.8, 1.5, Math.cos(angle) * 1.74], [Math.sin(angle) * 0.12, 1, Math.cos(angle) * 0.12], kit.between(0.45, 1.05), 0.24, kit.pick([0x8b6f50, 0x7a6046]), 4)
  }
  for (const angle of wallAngles(7, 0.95)) {
    kit.path([[Math.sin(angle) * 1.75, 0.75, Math.cos(angle) * 1.7], [Math.sin(angle) * 2.35, 0.24, Math.cos(angle) * 2.3], [Math.sin(angle) * 2.95, -0.1, Math.cos(angle) * 2.85]], 0.36, 0.09, kit.pick(bark), 6)
  }
  for (const [angle, height] of [[1.6, 0.8], [2.5, 1], [-1.8, 0.7], [-2.7, 0.9]] as const) {
    const base = [Math.sin(angle) * 2.05, height, Math.cos(angle) * 2] as const
    kit.blob(base, [0.34, 0.1, 0.34], kit.pick([0xb8925d, 0xa7824f]), 0.12, 0)
    addMossPatch(kit, [Math.sin(angle + 0.3) * 1.95, 0.3, Math.cos(angle + 0.3) * 1.9], 0.44)
  }
}

const buildReedWeave = (kit: MeshKit): void => {
  const reeds = [0xb2a263, 0xa0935a, 0xc0b074, 0x8c8c50]
  addShell(kit, {
    radiusX: 1.95, radiusZ: 1.88, height: 1.75, mouthAngle: 0.66, mouthHeight: 1.22, steepness: 1.35, jitter: 0.025,
    innerColor: 0x51492c, colorAt: (height) => (Math.floor(height * 5) % 2 === 0 ? 0xa3955c : 0x8d824d),
  })
  // Woven bands: each hoop dips in and out around the uprights.
  for (let band = 0; band < 6; band += 1) {
    const elevation = 0.1 + band * 0.22
    const open = band < 4 ? 0.7 : 0
    const steps = 26
    const points: Vec3[] = []
    for (let step = 0; step <= steps; step += 1) {
      const angle = open + ((TAU - open * 2) * step) / steps
      const weave = (step + band) % 2 === 0 ? 2.12 : 1.97
      points.push(domePoint(angle, elevation, weave, 1.95))
    }
    kit.path(points, 0.06, 0.06, kit.pick(reeds), 4)
  }
  for (const angle of wallAngles(19, 0.7)) {
    kit.path([domePoint(angle, 0, 2.05, 1.9), domePoint(angle, 0.55, 2.1, 1.95), domePoint(angle, 1.1, 1.95, 1.98), [Math.sin(angle) * 0.6, 2.35 + kit.between(0, 0.35), Math.cos(angle) * 0.6]], 0.05, 0.025, kit.pick(reeds), 4)
  }
  // Living reeds still rooted at the back, with a few seed heads.
  for (const angle of wallAngles(15, 1.1)) {
    const x = Math.sin(angle) * kit.between(2.15, 2.5)
    const z = Math.cos(angle) * kit.between(2.1, 2.45)
    const height = kit.between(1.7, 2.8)
    const tip: Vec3 = [x * 1.05 + kit.between(-0.15, 0.15), height, z * 1.05]
    kit.tube([x, -0.05, z], tip, 0.045, 0.025, kit.pick([0x6f8748, 0x7f9452, 0x617a40]), 4)
    if (kit.random() > 0.5) {
      kit.tube([tip[0], tip[1] - 0.12, tip[2]], [tip[0], tip[1] + 0.32, tip[2]], 0.075, 0.06, 0x6b4a2e, 5)
    }
  }
}

const buildGorseDen = (kit: MeshKit): void => {
  const greens = [0x4b5e33, 0x40522c, 0x586c3b]
  addShell(kit, {
    radiusX: 2.12, radiusZ: 2.02, height: 1.7, mouthAngle: 0.64, mouthHeight: 1.2, steepness: 1.35, jitter: 0.1,
    innerColor: 0x2b2a1b, colorAt: () => kit.pick(greens),
  })
  for (let index = 0; index < 150; index += 1) {
    const angle = kit.between(0.66, TAU - 0.66)
    const elevation = kit.between(0.02, 1.5)
    const base = domePoint(angle, elevation, 2.02, 1.72)
    kit.cone(base, [base[0] + kit.between(-0.5, 0.5), base[1] * 0.9 + 0.5, base[2] + kit.between(-0.5, 0.5)], kit.between(0.3, 0.58), 0.08, kit.pick([0x5d7340, 0x6b814a, 0x4b5e33]), 3)
  }
  for (let index = 0; index < 62; index += 1) {
    const point = domePoint(kit.between(0.6, TAU - 0.6), kit.between(0.2, 1.5), 2.34, 2)
    const size = kit.between(0.075, 0.13)
    kit.blob(point, [size, size, size], kit.pick([0xe6c13c, 0xf0cf4c, 0xd4a92c]), 0.1, 0)
  }
}

const buildBurrow = (kit: MeshKit): void => {
  addShell(kit, {
    radiusX: 2.65, radiusZ: 2.35, height: 1.62, mouthAngle: 0.56, mouthHeight: 1.12, steepness: 1.1, jitter: 0.045,
    angleSteps: 26, thickness: 0.42, innerColor: 0x241a12,
    colorAt: (height, angle) => (Math.abs(angle) < 0.95 || height < 0.24 ? kit.pick([0x7b6042, 0x6d5439]) : kit.pick([0x87914f, 0x7b864a, 0x929b59])),
  })
  // Spoil kicked out in front of the entrance.
  for (const [x, z, size] of [[-1.55, 2.2, 0.42], [1.6, 2.15, 0.38], [-0.95, 2.65, 0.26], [1.15, 2.6, 0.28]] as const) {
    kit.blob([x, 0.04, z], [size, size * 0.42, size * 0.8], 0x7f6446, 0.2)
  }
  for (let index = 0; index < 22; index += 1) {
    const point = domePoint(kit.between(1, TAU - 1), kit.between(0.25, 1.45), 2.3, 1.6)
    addGrassTuft(kit, point, kit.between(0.3, 0.5), [0x9aa35f, 0x87914f, 0xa9ae6b], 3)
  }
}

const buildOpenScrape = (kit: MeshKit): void => {
  // Just a dip in the turf with grass along the windward side: no roof at all.
  for (const angle of wallAngles(15, 0.85)) {
    const size = kit.between(0.36, 0.5)
    kit.blob([Math.sin(angle) * 1.92, 0.04, Math.cos(angle) * 1.82], [size, 0.24, size], kit.pick([0x86804c, 0x7d864a, 0x8f8a55]), 0.18)
  }
  for (const angle of wallAngles(17, 1.05)) {
    const back = 0.5 + Math.max(0, -Math.cos(angle)) * 0.5
    addGrassTuft(kit, [Math.sin(angle) * 2.05, 0.1, Math.cos(angle) * 1.95], 0.95 * back, [0x9aa35f, 0x87914f, 0xb0b070], 5)
  }
  for (const angle of [2.3, 2.9, 3.6, 4.1]) {
    kit.blob([Math.sin(angle) * 2.4, 0.16, Math.cos(angle) * 2.3], [0.42, 0.28, 0.38], kit.pick([0x7a6386, 0x6d5779]), 0.2, 0)
  }
}

const SANDSTONE_STRATA = [0xc69a63, 0xb78650, 0xd3ad78, 0xa97745, 0xcda36b]

/** A buttress of layered sandstone, its beds level from one block to the next. */
function addSandstoneBlock(kit: MeshKit, center: Vec3, size: Vec3, strata: readonly number[]): void {
  const columns = 9
  const outline = Array.from({ length: columns }, () => kit.between(0.84, 1.14))
  const rows = Math.max(4, Math.round(size[1] / 0.42))
  const rings = Array.from({ length: rows + 1 }, (_, row) => {
    const t = row / rows
    // Hard beds stand proud, soft ones are worn back; the whole block narrows and tilts at the top.
    const bed = (row % 3 === 1 ? 1.07 : row % 3 === 2 ? 0.95 : 1) * (1 - t * t * 0.42)
    return Array.from({ length: columns }, (_, column): Vec3 => {
      const angle = (column / columns) * TAU
      const reach = outline[column] * bed * kit.between(0.96, 1.04)
      const crown = row === rows ? kit.between(-0.36, 0.12) : 0
      return [center[0] + Math.sin(angle) * size[0] * reach, center[1] - (row === 0 ? 0.15 : 0) + t * size[1] + crown, center[2] + Math.cos(angle) * size[2] * reach]
    })
  })
  for (let row = 0; row < rows; row += 1) {
    const color = strata[Math.floor(((row + 0.5) / rows) * size[1] * 2.3) % strata.length]
    for (let column = 0; column < columns; column += 1) {
      const next = (column + 1) % columns
      kit.quad(rings[row][column], rings[row][next], rings[row + 1][next], rings[row + 1][column], color, 0.09)
    }
  }
  const peak: Vec3 = [center[0] + kit.between(-0.3, 0.3) * size[0], center[1] + size[1] + 0.16, center[2] - size[2] * 0.25]
  for (let column = 0; column < columns; column += 1) {
    kit.triangle(rings[rows][column], rings[rows][(column + 1) % columns], peak, strata[2], 0.08)
  }
}

const buildSandstoneCave = (kit: MeshKit, rockTint?: number): void => {
  const strata = rockTint === undefined ? SANDSTONE_STRATA : SANDSTONE_STRATA.map((color) => blendColors(color, rockTint, 0.62))
  // The cave itself is low; the cliff it is worn into rises in broken buttresses behind it.
  addShell(kit, {
    radiusX: 2.45, radiusZ: 2.1, height: 2.2, mouthAngle: 0.72, mouthHeight: 1.45, steepness: 1.7, jitter: 0.09,
    angleSteps: 20, heightSteps: 7, thickness: 0.45, innerColor: 0x4f3322,
    colorAt: (height) => strata[Math.abs(Math.floor(height * 2.3)) % strata.length],
  })
  addSandstoneBlock(kit, [-0.75, 0, -2.05], [1.7, 3.9, 1.15], strata)
  addSandstoneBlock(kit, [1.35, 0, -1.8], [1.45, 3.1, 1.15], strata)
  addSandstoneBlock(kit, [-2.35, 0, -0.75], [0.95, 2.7, 1.35], strata)
  addSandstoneBlock(kit, [2.45, 0, -0.45], [0.85, 1.95, 1.2], strata)
  for (const [x, z, size] of [[-2.35, 1.35, 0.46], [2.45, 1.3, 0.5], [2.95, 0.6, 0.32], [-2.9, 0.75, 0.34], [-1.9, 1.95, 0.24]] as const) {
    kit.blob([x, 0.12, z], [size, size * 0.72, size * 0.86], kit.pick(strata), 0.2)
  }
  for (const [x, y, z] of [[-0.8, 3.7, -2], [1.4, 2.95, -1.8], [-2.3, 2.55, -0.8], [0.4, 2.12, -0.3]] as const) {
    addGrassTuft(kit, [x, y, z], 0.5, [0xa89f5c, 0x97924f, 0x8b9150], 5)
  }
}

const DEN_BUILDERS: Record<DenStyle, (kit: MeshKit, rockTint?: number) => void> = {
  'bramble-thicket': buildBrambleThicket,
  'bush-canopy': buildBushCanopy,
  'fern-hollow': buildFernHollow,
  'rock-cleft': buildRockCleft,
  'boulder-den': buildBoulderDen,
  'root-hollow': buildRootHollow,
  'fallen-tree': buildFallenTree,
  'tree-stump': buildTreeStump,
  'reed-weave': buildReedWeave,
  'gorse-den': buildGorseDen,
  burrow: buildBurrow,
  'open-scrape': buildOpenScrape,
  'sandstone-cave': buildSandstoneCave,
}

/**
 * The rim of a nest: loose coils of twig, grass and feather. Built upright in the XY plane like a
 * torus, in near-white shades, so the nest's own material can tint it as the bedding wears out.
 */
export function createNestRingGeometry(): BufferGeometry {
  const kit = new MeshKit(7)
  for (let coil = 0; coil < 7; coil += 1) {
    const radius = 1.02 + (coil % 4) * 0.13
    const depth = -0.02 - Math.floor(coil / 4) * 0.13 - kit.between(0, 0.06)
    const phase = kit.between(0, TAU)
    const points: Vec3[] = []
    for (let step = 0; step <= 16; step += 1) {
      const angle = (step / 16) * TAU
      const wobble = radius + Math.sin(angle * 3 + phase) * 0.045 + (step === 16 ? 0 : kit.between(-0.02, 0.02))
      points.push([Math.cos(angle) * wobble, Math.sin(angle) * wobble, depth + Math.sin(angle * 4 + phase) * 0.035])
    }
    points[16] = points[0]
    kit.path(points, 0.115, 0.115, kit.pick([0xf4ead6, 0xe2d3b8, 0xffffff, 0xcfc0a4]), 5)
  }
  for (let index = 0; index < 30; index += 1) {
    const angle = kit.between(0, TAU)
    const radius = kit.between(1.05, 1.42)
    const lean = angle + Math.PI / 2 + kit.between(-0.6, 0.6)
    kit.cone([Math.cos(angle) * radius, Math.sin(angle) * radius, -0.18], [Math.cos(lean), Math.sin(lean), kit.between(-0.45, 0.1)], kit.between(0.3, 0.6), 0.035, kit.pick([0xffffff, 0xe8ddb8, 0xd6c79a]), 3)
  }
  return kit.build()
}

/** Height below which a cut-away den keeps its walls, so its footprint stays readable. */
const CUTAWAY_KEEP_HEIGHT = 0.34

/** `rockTint` ties cave dens to the colour of the territory's own cliffs. */
export function createDenGeometry(style: DenStyle, rockTint?: number): BufferGeometry {
  const kit = new MeshKit(Object.keys(DEN_BUILDERS).indexOf(style) + 11)
  DEN_BUILDERS[style](kit, rockTint)
  return kit.build()
}

/** A den's walls. `setCutaway` opens whatever stands between the camera and the nest, from any angle. */
export class DenShelter {
  public readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>
  private readonly center = { value: new Vector3() }
  private readonly amount = { value: 0 }

  public constructor(geometry: BufferGeometry) {
    const material = new MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, side: DoubleSide })
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uDenCenter = this.center
      shader.uniforms.uDenCutaway = this.amount
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vDenHeight;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDenHeight = position.y;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uDenCenter;\nuniform float uDenCutaway;\nvarying float vDenHeight;')
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
          if (uDenCutaway > 0.001) {
            float denFront = -vViewPosition.z - uDenCenter.z;
            // Only what overlaps the nest on screen goes; the rest keeps the den's outline.
            float denSpread = length((-vViewPosition.xy - uDenCenter.xy) * vec2(1.0, 1.12));
            float denCut = uDenCutaway * (1.0 - smoothstep(1.75, 2.15, denSpread)) * smoothstep(-0.25, 0.35, denFront) * smoothstep(${CUTAWAY_KEEP_HEIGHT.toFixed(2)}, ${(CUTAWAY_KEEP_HEIGHT + 0.16).toFixed(2)}, vDenHeight);
            float denDither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
            if (denCut > denDither * 0.98 + 0.01) discard;
          }`,
        )
    }
    // One compiled program serves every den; only the uniforms differ.
    material.customProgramCacheKey = () => 'den-shelter'
    this.mesh = new Mesh(geometry, material)
    this.mesh.castShadow = true
    this.mesh.receiveShadow = true
  }

  public get cutaway(): number {
    return this.amount.value
  }

  /** Eases toward `target` and tracks where the nest sits in view space. */
  public update(target: number, deltaSeconds: number, nestCenter: Vector3): void {
    this.amount.value = MathUtils.damp(this.amount.value, target, 7, deltaSeconds)
    this.center.value.copy(nestCenter)
    // Clicks pass through walls that have been opened up, to the cat behind them.
    this.mesh.userData.clickThrough = this.amount.value > 0.4
  }
}
