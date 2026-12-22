import type { BufferGeometry } from 'three'
import { MeshKit, type Vec3 } from './meshKit'

const TAU = Math.PI * 2
/** Matches the plain rock, so a cat ordered onto the heap still stands on its top. */
const CROWN_HEIGHT = 1.62
const GRIME = [0x5d5546, 0x66604f, 0x534f45, 0x6e6450, 0x5a5c4c] as const
const BAGS = [0x2f3336, 0x3a3d3b, 0x4a5257, 0x6d6f68] as const
const CARD = [0x8a7452, 0x7b684b, 0x958264] as const
const TIN = [0x7f8481, 0x7a5a48, 0x68727a] as const

/** Twoleg rubbish heap. `radius` is the outer footprint; the crown is roughly level. */
export function createRubbishHeapGeometry(radius: number, seed: number): BufferGeometry {
  const kit = new MeshKit(seed)
  const phase = kit.random() * TAU
  const heightAt = (x: number, z: number): number => {
    const t = Math.min(1, Math.hypot(x, z) / radius)
    const lump = Math.sin(x * 2.1 + phase) * Math.cos(z * 1.8 - phase) * 0.14
    const slope = t < 0.45 ? 1 : 1 - Math.pow((t - 0.45) / 0.55, 1.25)
    return slope * (CROWN_HEIGHT - 0.12 + lump * Math.min(1, t * 2))
  }

  // Compacted dirt and scraps underneath.
  const rings = 6
  const sides = 18
  const rim = Array.from({ length: sides }, () => kit.between(0.86, 1.02))
  const at = (ring: number, side: number): Vec3 => {
    const angle = ((side % sides) / sides) * TAU
    const distance = (ring / rings) * radius * (1 + (rim[side % sides] - 1) * (ring / rings))
    const x = Math.cos(angle) * distance
    const z = Math.sin(angle) * distance
    return [x, ring === rings ? -0.15 : heightAt(x, z), z]
  }
  for (let ring = 0; ring < rings; ring += 1) {
    for (let side = 0; side < sides; side += 1) {
      const color = kit.pick(GRIME)
      if (ring === 0) {
        kit.triangle(at(0, 0), at(1, side + 1), at(1, side), color, 0.12)
      } else {
        kit.quad(at(ring, side), at(ring, side + 1), at(ring + 1, side + 1), at(ring + 1, side), color, 0.12)
      }
    }
  }

  const slot = (index: number, count: number, min: number, max: number): { x: number; y: number; z: number; angle: number } => {
    const angle = phase + (index / count) * TAU + kit.between(-0.22, 0.22)
    const distance = radius * kit.between(min, max)
    const x = Math.cos(angle) * distance
    const z = Math.sin(angle) * distance
    return { x, y: heightAt(x, z), z, angle }
  }

  // Slumped bags, some split with pale scraps spilling downhill.
  const bagCount = Math.round(5 + radius * 1.6)
  for (let index = 0; index < bagCount; index += 1) {
    const { x, y, z, angle } = slot(index, bagCount, 0.5, 0.82)
    const size = kit.between(0.34, 0.54)
    const color = kit.pick(BAGS)
    kit.blob([x, y + size * 0.3, z], [size, size * 0.68, size * 0.9], color, 0.16)
    kit.cone([x, y + size * 0.85, z], [kit.between(-0.4, 0.4), 1, kit.between(-0.4, 0.4)], 0.2, 0.07, color)
    if (index % 3 === 0) {
      for (let scrap = 0; scrap < 5; scrap += 1) {
        const out = size * kit.between(0.8, 1.4)
        const turn = angle + kit.between(-0.6, 0.6)
        const px = x + Math.cos(turn) * out
        const pz = z + Math.sin(turn) * out
        kit.blob([px, heightAt(px, pz) + 0.04, pz], [0.1, 0.05, 0.08], kit.pick([0xa39b83, 0x8c6f4e, 0x7d8a62]), 0.3, 0)
      }
    }
  }

  // Crushed boxes, half sunk and tilted.
  const boxCount = Math.round(2 + radius)
  for (let index = 0; index < boxCount; index += 1) {
    const { x, y, z } = slot(index + 0.5, boxCount, 0.3, 0.72)
    const yaw = kit.random() * TAU
    const [w, h, d] = [kit.between(0.26, 0.42), kit.between(0.12, 0.22), kit.between(0.2, 0.32)]
    const tilt = kit.between(-0.35, 0.35)
    const crush = kit.between(0.45, 0.9)
    const corner = (sx: number, sy: number, sz: number): Vec3 => {
      const lx = sx * w * (sy > 0 ? 0.94 : 1)
      const ly = sy * h * (sy > 0 && sx > 0 ? crush : 1) + sx * tilt * w
      const lz = sz * d
      return [x + Math.cos(yaw) * lx + Math.sin(yaw) * lz, y + 0.06 + ly, z - Math.sin(yaw) * lx + Math.cos(yaw) * lz]
    }
    const color = kit.pick(CARD)
    kit.quad(corner(-1, 1, 1), corner(1, 1, 1), corner(1, 1, -1), corner(-1, 1, -1), color)
    kit.quad(corner(-1, -1, 1), corner(1, -1, 1), corner(1, 1, 1), corner(-1, 1, 1), color)
    kit.quad(corner(1, -1, -1), corner(-1, -1, -1), corner(-1, 1, -1), corner(1, 1, -1), color)
    kit.quad(corner(1, -1, 1), corner(1, -1, -1), corner(1, 1, -1), corner(1, 1, 1), color)
    kit.quad(corner(-1, -1, -1), corner(-1, -1, 1), corner(-1, 1, 1), corner(-1, 1, -1), color)
  }

  // A tyre leaning on the slope: a closed ring of short segments.
  const tyre = slot(0.35, 1, 0.7, 0.76)
  const outward = Math.atan2(tyre.z, tyre.x)
  const tyrePoints: Vec3[] = Array.from({ length: 13 }, (_, step) => {
    const angle = (step / 12) * TAU
    const across = Math.cos(angle) * 0.42
    const up = Math.sin(angle) * 0.42
    return [
      tyre.x - Math.sin(outward) * across - Math.cos(outward) * up * 0.62,
      tyre.y + 0.26 + up * 0.78,
      tyre.z + Math.cos(outward) * across - Math.sin(outward) * up * 0.62,
    ]
  })
  kit.path(tyrePoints, 0.14, 0.14, 0x26282a, 6)

  // Dented cans near the foot, and dark rat holes between the bags.
  for (let index = 0; index < 4; index += 1) {
    const can = slot(index + 0.2, 4, 0.78, 0.9)
    const lean = kit.random() * TAU
    kit.tube([can.x, can.y + 0.1, can.z], [can.x + Math.cos(lean) * 0.3, can.y + 0.16, can.z + Math.sin(lean) * 0.3], 0.1, 0.095, kit.pick(TIN), 7)
  }
  for (let index = 0; index < 3; index += 1) {
    const hole = slot(index + 0.65, 3, 0.62, 0.8)
    kit.blob([hole.x, hole.y + 0.02, hole.z], [0.2, 0.17, 0.2], 0x1c1916, 0.08)
  }
  return kit.build()
}
