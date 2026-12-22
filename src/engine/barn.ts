import type { BufferGeometry } from 'three'
import { MeshKit, type Vec3 } from './meshKit'

const BOARDS = [0x7a6a58, 0x6c5d4d, 0x84735f, 0x625547] as const
const ROOF = [0x6d5a52, 0x5f4f49, 0x76625a] as const
const DARK = 0x1d1916
const BEAM = 0x4a3c30

/**
 * A derelict Twoleg barn: leaning board walls with gaps, a sagging roof with a hole in it, and a
 * dark doorway on the +z side. `radius` is the authored object radius; the walls stay inside it.
 */
export function createDerelictBarnGeometry(radius: number, seed: number): BufferGeometry {
  const kit = new MeshKit(seed)
  const halfX = radius * 0.72
  const halfZ = radius * 0.54
  const eaves = radius * 0.68
  const ridge = radius * 1.12

  const board = (a: Vec3, b: Vec3, topA: number, topB: number): void => {
    kit.quad(a, b, [b[0], topB, b[2]], [a[0], topA, a[2]], kit.pick(BOARDS), 0.1)
  }
  const wall = (from: readonly [number, number], to: readonly [number, number], topAt: (t: number) => number, isOpen: (t: number) => boolean): void => {
    const count = Math.max(6, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.34))
    for (let index = 0; index < count; index += 1) {
      const start = index / count
      const end = (index + 0.94) / count
      const middle = (start + end) / 2
      if (isOpen(middle) || kit.random() < 0.05) {
        continue
      }
      const at = (t: number): Vec3 => [from[0] + (to[0] - from[0]) * t, -0.1, from[1] + (to[1] - from[1]) * t]
      const broken = kit.random() < 0.12 ? kit.between(0.45, 0.8) : 1
      board(at(start), at(end), topAt(start) * broken, topAt(end) * broken)
    }
  }

  const level = (): number => eaves
  const gable = (t: number): number => eaves + (ridge - eaves) * (1 - Math.abs(t - 0.5) * 2)
  const closed = (): boolean => false
  wall([-halfX, halfZ], [halfX, halfZ], level, (t) => t > 0.36 && t < 0.64)
  wall([-halfX, -halfZ], [halfX, -halfZ], level, closed)
  wall([-halfX, -halfZ], [-halfX, halfZ], gable, closed)
  wall([halfX, -halfZ], [halfX, halfZ], gable, closed)

  // Darkness inside, so the doorway and the gaps between boards read as openings.
  const inset = 0.12
  const x = halfX - inset
  const z = halfZ - inset
  const shade = (a: Vec3, b: Vec3): void => kit.quad(a, b, [b[0], eaves * 0.96, b[2]], [a[0], eaves * 0.96, a[2]], DARK, 0)
  shade([-x, -0.1, z], [x, -0.1, z])
  shade([-x, -0.1, -z], [x, -0.1, -z])
  shade([-x, -0.1, -z], [-x, -0.1, z])
  shade([x, -0.1, -z], [x, -0.1, z])

  // Roof in strips: the ridge sags in the middle and one strip has fallen in.
  const strips = 7
  const overhang = 0.22
  const ridgeAt = (t: number): number => ridge + 0.06 - Math.sin(t * Math.PI) * radius * 0.09
  const roofX = (t: number): number => (t * 2 - 1) * (halfX + overhang)
  for (let index = 0; index < strips; index += 1) {
    const start = index / strips
    const end = (index + 1) / strips
    for (const side of [1, -1]) {
      if (side === 1 && index === 4) {
        continue
      }
      const low = eaves - 0.08
      const edge = side * (halfZ + overhang)
      kit.quad([roofX(start), low, edge], [roofX(end), low, edge], [roofX(end), ridgeAt(end), 0], [roofX(start), ridgeAt(start), 0], kit.pick(ROOF), 0.1)
    }
  }

  // Door posts and lintel.
  const doorX = halfX * 0.29
  const post = 0.09
  for (const side of [-1, 1]) {
    const px = side * doorX
    kit.quad([px - post, -0.1, halfZ + 0.05], [px + post, -0.1, halfZ + 0.05], [px + post, eaves, halfZ + 0.05], [px - post, eaves, halfZ + 0.05], BEAM, 0.05)
  }
  kit.quad([-doorX, eaves * 0.86, halfZ + 0.06], [doorX, eaves * 0.8, halfZ + 0.06], [doorX, eaves, halfZ + 0.06], [-doorX, eaves, halfZ + 0.06], BEAM, 0.05)

  return kit.build()
}
