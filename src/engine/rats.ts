import { type BufferGeometry, DoubleSide, Group, MathUtils, Mesh, MeshStandardMaterial, RingGeometry, Vector3 } from 'three'
import type { PredatorRaidState } from '../types'
import { createSeededRandom, MeshKit, type Vec3 } from './meshKit'

/** Rats run low and long: hunched back, pointed snout, round bare ears and a naked whip of a tail. */

const FUR = [0x5d5148, 0x554940, 0x665a4f] as const
const SKIN = 0xc08d86
const PACK_SIZE = 8

export interface RatParts {
  readonly root: Group
  readonly body: Mesh
  readonly head: Group
  readonly tail: Group
  readonly legs: Group[]
}

interface RatGeometries {
  readonly body: BufferGeometry
  readonly head: BufferGeometry
  readonly tailBase: BufferGeometry
  readonly tailTip: BufferGeometry
  readonly leg: BufferGeometry
}

function createRatGeometries(): RatGeometries {
  const body = new MeshKit(41)
  body.blob([0, 0.24, -0.14], [0.21, 0.2, 0.32], FUR[0], 0.05)
  body.blob([0, 0.21, 0.16], [0.155, 0.145, 0.26], FUR[2], 0.05)
  body.blob([0, 0.13, 0.0], [0.15, 0.09, 0.32], 0x8b7d6e, 0.04, 0)
  for (let index = 0; index < 9; index += 1) {
    body.cone([body.between(-0.07, 0.07), 0.38, -0.34 + index * 0.06], [0, 0.55, -1], 0.13, 0.03, FUR[1], 3)
  }

  const head = new MeshKit(42)
  head.blob([0, 0, 0.02], [0.115, 0.1, 0.15], FUR[2], 0.04)
  head.path([[0, -0.01, 0.1], [0, -0.03, 0.22], [0, -0.035, 0.3]], 0.085, 0.028, 0x74675b, 6)
  head.blob([0, -0.03, 0.31], [0.026, 0.024, 0.026], 0xa66f6a, 0, 0)
  for (const side of [-1, 1]) {
    head.blob([side * 0.095, 0.1, -0.03], [0.062, 0.068, 0.02], SKIN, 0.02)
    head.blob([side * 0.078, 0.028, 0.12], [0.02, 0.022, 0.02], 0x130d0b, 0, 0)
    head.cone([side * 0.022, -0.055, 0.28], [0, -1, 0.1], 0.05, 0.012, 0xe8dfc4, 3)
    for (const lift of [-0.12, 0.12]) {
      head.cone([side * 0.03, -0.03, 0.26], [side, lift, 0.2], 0.17, 0.005, 0xcfc4b5, 3)
    }
  }

  const bend = (points: readonly Vec3[], start: number, end: number, seed: number): BufferGeometry => {
    const kit = new MeshKit(seed)
    kit.path(points, start, end, SKIN, 5)
    return kit.build()
  }

  const leg = new MeshKit(45)
  leg.tube([0, 0.04, 0], [0, -0.08, 0.015], 0.05, 0.026, FUR[1], 5)
  leg.blob([0, -0.1, 0.045], [0.032, 0.016, 0.062], SKIN, 0.04, 0)

  return {
    body: body.build(),
    head: head.build(),
    tailBase: bend([[0, 0, 0], [0, -0.05, -0.16], [0, -0.09, -0.32]], 0.042, 0.029, 43),
    tailTip: bend([[0, 0, 0], [0, -0.015, -0.18], [0, 0.03, -0.38]], 0.029, 0.008, 44),
    leg: leg.build(),
  }
}

/** One rat, facing +z. Rats built from the same `kit` share its geometry and material. */
export class RatKit {
  private readonly geometries = createRatGeometries()
  private readonly material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.94, flatShading: true, side: DoubleSide })

  public create(): RatParts {
    const part = (geometry: BufferGeometry): Mesh => {
      const mesh = new Mesh(geometry, this.material)
      mesh.castShadow = true
      return mesh
    }
    const root = new Group()
    const body = part(this.geometries.body)
    root.add(body)

    const head = new Group()
    head.position.set(0, 0.24, 0.42)
    head.add(part(this.geometries.head))
    root.add(head)

    const tail = new Group()
    tail.position.set(0, 0.2, -0.42)
    tail.add(part(this.geometries.tailBase))
    const tailTip = new Group()
    tailTip.position.set(0, -0.09, -0.32)
    tailTip.add(part(this.geometries.tailTip))
    tail.add(tailTip)
    root.add(tail)

    const legs = ([[-0.12, 0.2], [0.12, 0.2], [-0.16, -0.24], [0.16, -0.24]] as const).map(([x, z]) => {
      const leg = new Group()
      leg.position.set(x, 0.12, z)
      leg.add(part(this.geometries.leg))
      root.add(leg)
      return leg
    })
    return { root, body, head, tail, legs }
  }
}

/**
 * Scurry pose shared by prey rats and the raiding pack. `effort` is 0 at rest and 1 at a full run;
 * `rear` lifts the front end for a snap or a wary look round.
 */
export function poseRat(rat: RatParts, gaitPhase: number, effort: number, rear: number, crouch: number, now: number, seed: number): void {
  const stride = Math.sin(gaitPhase)
  const bound = Math.abs(stride) * effort
  rat.body.position.y = bound * 0.05 - crouch * 0.07 + rear * 0.05
  rat.body.rotation.x = -rear * 0.5 + stride * effort * 0.07
  rat.body.scale.set(1 + crouch * 0.08, 1 - crouch * 0.16, 1 + bound * 0.12)
  const sniff = (1 - effort) * Math.sin(now * 0.011 + seed * 3) * 0.05
  rat.head.position.set(0, 0.24 + bound * 0.04 - crouch * 0.08 + rear * 0.24, 0.42 - rear * 0.07)
  rat.head.rotation.x = 0.1 - rear * 0.35 + sniff
  rat.head.rotation.y = (1 - effort) * Math.sin(now * 0.0021 + seed * 5) * 0.4
  // The tail drags in a lazy S at rest and streams out behind at a run.
  rat.tail.rotation.x = MathUtils.lerp(-0.06, 0.2, effort) + rear * 0.2
  rat.tail.rotation.y = Math.sin(gaitPhase * 0.5 + seed) * MathUtils.lerp(0.32, 0.18, effort)
  rat.tail.children[1].rotation.y = Math.sin(gaitPhase * 0.5 + seed - 1.1) * MathUtils.lerp(0.75, 0.4, effort)
  for (const [index, leg] of rat.legs.entries()) {
    const hind = index >= 2
    const diagonal = index === 0 || index === 3 ? 1 : -1
    leg.rotation.x = stride * diagonal * effort * (hind ? 0.95 : 0.85) - (hind ? 0 : rear * 0.9)
    leg.position.y = 0.12 - crouch * 0.05 + (hind ? 0 : rear * 0.2)
  }
}

interface PackMember {
  readonly rat: RatParts
  readonly seed: number
  readonly slotAngle: number
  readonly slotRadius: number
  readonly scale: number
  readonly position: Vector3
  facing: number
  gaitPhase: number
  dartAt: number
}

/** The rat raid: one predator state in the simulation, drawn as a pack that swarms the defenders. */
export class RatPackVisual {
  public readonly root = new Group()
  public readonly highlight: Mesh
  private readonly members: PackMember[] = []
  private readonly target = new Vector3()
  private started = false

  public constructor(kit: RatKit) {
    const random = createSeededRandom(77)
    for (let index = 0; index < PACK_SIZE; index += 1) {
      const rat = kit.create()
      // Raiders are big, bold rats: well above prey size, still far smaller than a warrior.
      const scale = 1.25 + random() * 0.35
      rat.root.scale.setScalar(scale)
      this.root.add(rat.root)
      this.members.push({
        rat,
        seed: random() * 10,
        slotAngle: (index / PACK_SIZE) * Math.PI * 2 + random() * 0.5,
        slotRadius: index === 0 ? 0.15 : 0.75 + random() * 0.95,
        scale,
        position: new Vector3(),
        facing: 0,
        gaitPhase: random() * Math.PI * 2,
        dartAt: random() * 1400,
      })
    }
    this.highlight = new Mesh(
      new RingGeometry(1.7, 2.1, 32),
      new MeshStandardMaterial({ color: 0xf0d189, emissive: 0x3f2f14, side: DoubleSide, forceSinglePass: true, transparent: true, opacity: 0, depthWrite: false }),
    )
    this.highlight.rotation.x = -Math.PI / 2
    this.highlight.position.y = 0.05
    this.root.add(this.highlight)
  }

  public update(raid: PredatorRaidState, now: number, deltaSeconds: number, surfaceHeight: (x: number, z: number) => number): void {
    const center = raid.predatorPosition
    this.root.position.set(center.x, center.y, center.z)
    const entering = raid.phase === 'entering'
    const defenders = raid.participantStates
    const backX = -Math.sin(raid.predatorFacing)
    const backZ = -Math.cos(raid.predatorFacing)

    for (const [index, member] of this.members.entries()) {
      let snap = 0
      if (entering) {
        // They come in as a ragged stream behind the leader.
        const trail = index * 0.62
        const weave = Math.sin(now * 0.004 + member.seed * 4) * 0.42
        this.target.set(center.x + backX * trail + backZ * weave, 0, center.z + backZ * trail - backX * weave)
      } else {
        const orbit = member.slotAngle + now * 0.00035
        this.target.set(center.x + Math.sin(orbit) * member.slotRadius, 0, center.z + Math.cos(orbit) * member.slotRadius)
        const defender = defenders.length > 0 ? defenders[index % defenders.length] : null
        const strikeTarget = index < 3 && raid.predatorAttackPhase === 'lunging' ? raid.predatorAttackTargetPosition : undefined
        const cycle = (now + member.dartAt) % (1500 + member.seed * 60)
        const goal = strikeTarget ?? (defender && cycle < 520 ? defender.targetPosition : null)
        if (goal) {
          // Dash at a defender's paws, stop a whisker short, then dart back to the pack.
          const dx = goal.x - center.x
          const dz = goal.z - center.z
          const distance = Math.max(0.001, Math.hypot(dx, dz))
          const reach = Math.max(0, distance - 0.75)
          const spread = (index - 1) * 0.22
          this.target.set(center.x + (dx / distance) * reach - (dz / distance) * spread, 0, center.z + (dz / distance) * reach + (dx / distance) * spread)
          snap = strikeTarget ? 1 : MathUtils.smoothstep(cycle, 260, 420) * (1 - MathUtils.smoothstep(cycle, 420, 520))
        }
      }

      if (!this.started) {
        member.position.copy(this.target)
        member.facing = raid.predatorFacing
      }
      const dx = this.target.x - member.position.x
      const dz = this.target.z - member.position.z
      const distance = Math.hypot(dx, dz)
      const speed = Math.min(distance / Math.max(deltaSeconds, 0.001), entering ? 13 : 6.5, 2 + distance * 6)
      if (distance > 0.02) {
        member.position.x += (dx / distance) * speed * deltaSeconds
        member.position.z += (dz / distance) * speed * deltaSeconds
      }
      const effort = MathUtils.clamp(speed / 3.6, 0, 1)
      const facing = distance > 0.12 ? Math.atan2(dx, dz) : raid.predatorFacing
      const turn = Math.atan2(Math.sin(facing - member.facing), Math.cos(facing - member.facing))
      member.facing += turn * (1 - Math.exp(-deltaSeconds * 11))
      member.gaitPhase += deltaSeconds * (3 + effort * 20)

      member.rat.root.position.set(
        member.position.x - center.x,
        surfaceHeight(member.position.x, member.position.z) - center.y,
        member.position.z - center.z,
      )
      member.rat.root.rotation.y = member.facing
      const wary = effort < 0.15 && !entering ? Math.max(0, Math.sin(now * 0.0016 + member.seed * 7) - 0.7) * 2 : 0
      poseRat(member.rat, member.gaitPhase, effort, Math.max(snap * 0.7, wary), effort < 0.2 ? 0.25 : 0.05, now, member.seed)
    }
    this.started = true
  }
}
