import { MathUtils, Quaternion, Vector3 } from 'three'
import type { CatLegRig, CatModel } from './catModel'

/**
 * Poses the cat model every frame.
 *
 * The game says what the cat is doing (walking, stalking, asleep, washing); this turns that into
 * where the torso, head and four feet should be, then bends each leg to reach its foot. Because
 * the legs are solved from the feet, every posture gets sensible elbows and knees for free.
 *
 * Slow things (settling into a sit) are eased; fast things (footfalls, breathing, a chewing jaw)
 * are added on top without easing so they stay crisp.
 */

export interface TailPose {
  basePitch: number
  baseYaw: number
  tipPitch: number
  tipYaw: number
}

export interface CatFacePose {
  headPitch: number
  headRoll: number
  eyeOpen: number
  browTilt: number
  browLift: number
  earPitch: number
  earSplay: number
}

/** What a cat that is standing still is busy with. */
export type CatActivity =
  | 'none'
  | 'sit'
  | 'loaf'
  | 'groom-self'
  | 'groom-other'
  | 'eat'
  | 'drink'
  | 'forage'
  | 'stretch'
  | 'rub'
  | 'mark'
  | 'play'
  | 'arch'

export interface CatMotionDrivers {
  now: number
  dt: number
  /** Distance covered since the last frame, in world units. */
  moved: number
  /** Change of heading since the last frame. */
  turnDelta: number
  fallen: boolean
  swimming: boolean
  sleeping: boolean
  treeScratching: boolean
  makingDirt: boolean
  hunting: boolean
  stalking: boolean
  coiling: boolean
  chasing: boolean
  fighting: boolean
  fightAttacker: boolean
  fightPouncing: boolean
  fightHeld: boolean
  activity: CatActivity
  /** 0 to 1 through the current action. */
  activityProgress: number
  sleepStretch: number
  sleepCurl: number
  sleepBreath: number
  sleepShuffle: number
  scratchBraced: number
  scratchReach: number
  scratchLift: number
  scratchSway: number
  scratchStep: number
  dirtCrouch: number
  dirtWindow: number
  dirtScrape: number
  dirtSway: number
  /** How far the body is lowered for stalking or bracing in a fight, in model units. */
  crouch: number
  coil: number
  /** 0 to 1 over the arc of a leap. */
  lunge: number
  fightCycle: number
  fightReach: number
  fightLift: number
  fightBite: number
  fightScratchReach: number
  fightScratchLift: number
  headYaw: number
  headNod: number
  earListen: number
  face: CatFacePose
  tail: TailPose
  /** 0 by day, 1 in the dark: pupils open up at night. */
  night: number
}

export interface CatMotionState {
  seed: number
  cycle: number
  speed: number
  turn: number
  move: number
  gait: number
  still: number
  sit: number
  loaf: number
  crouch: number
  stretch: number
  arch: number
  groom: number
  blinkIn: number
  blink: number
  earTwitchIn: number
  earTwitch: number
  earTwitchSide: number
  tiltIn: number
  tilt: number
  fluff: number
  /** Roll of the whole model about its length, and the lift that keeps it on the ground: a fallen cat lies on its side. */
  rootRoll: number
  rootLift: number
  pose: Float32Array
  feet: Float32Array
  baseBodyScale: Vector3
  baseChestScale: Vector3
}

// Slots in the eased pose.
const BX = 0, BY = 1, BZ = 2, BP = 3, BR = 4
const CX = 5, CY = 6, CZ = 7, CP = 8
const RX = 9, RY = 10, RZ = 11, RP = 12
const HX = 13, HY = 14, HZ = 15, HP = 16, HW = 17, HR = 18
const POSE_SIZE = 19

const TAU = Math.PI * 2
// Where in the stride each leg is (front left, front right, rear left, rear right), for a walk, a trot and a gallop.
const WALK_PHASE = [0.25, 0.75, 0, 0.5]
const TROT_PHASE = [0.5, 1, 0, 0.5]
const GALLOP_PHASE = [0.55, 0.67, 0, 0.12]
const TROT_SPEED = 2.6
const RUN_SPEED = 5.2

const target = new Float32Array(POSE_SIZE)
const footTarget = new Float32Array(16)
const tailPitch = new Float32Array(8)
const tailYaw = new Float32Array(8)
const scratchQuaternion = new Quaternion()
const twistQuaternion = new Quaternion()
const planeQuaternion = new Quaternion()
const axis = new Vector3()
const X_AXIS = new Vector3(1, 0, 0)
const Z_AXIS = new Vector3(0, 0, 1)

function damp(current: number, goal: number, rate: number, dt: number): number {
  return current + (goal - current) * (1 - Math.exp(-rate * dt))
}

function frac(value: number): number {
  return value - Math.floor(value)
}

/** Blends three values across a 0 to 2 range. */
function tri(g: number, a: number, b: number, c: number): number {
  return g < 1 ? a + (b - a) * g : b + (c - b) * Math.min(1, g - 1)
}

function ease(value: number): number {
  const x = MathUtils.clamp(value, 0, 1)
  return x * x * (3 - 2 * x)
}

/** A repeatable pseudo-random number from 0 to 1. */
function noise(seed: number): number {
  const x = Math.sin(seed * 127.1) * 43758.5453
  return x - Math.floor(x)
}

export function createCatMotionState(model: CatModel, seed: number): CatMotionState {
  const pose = new Float32Array(POSE_SIZE)
  const R = model.rest
  pose[BX] = R.bodyX
  pose[BY] = R.bodyY
  pose[CX] = R.chestX
  pose[CY] = R.chestY
  pose[RX] = R.rumpX
  pose[RY] = R.rumpY
  pose[HX] = R.headX
  pose[HY] = R.headY
  const feet = new Float32Array(16)
  for (const [index, leg] of model.legs.entries()) {
    feet[index * 4] = leg.restFoot.x
    feet[index * 4 + 1] = leg.restFoot.y
    feet[index * 4 + 2] = leg.restFoot.z
  }
  return {
    seed,
    cycle: noise(seed),
    speed: 0,
    turn: 0,
    move: 0,
    gait: 0,
    still: 0,
    sit: 0,
    loaf: 0,
    crouch: 0,
    stretch: 0,
    arch: 0,
    groom: 0,
    blinkIn: 1 + noise(seed + 1) * 4,
    blink: 0,
    earTwitchIn: 2 + noise(seed + 2) * 5,
    earTwitch: 0,
    earTwitchSide: 0,
    tiltIn: 3 + noise(seed + 3) * 6,
    tilt: 0,
    fluff: 0,
    rootRoll: 0,
    rootLift: 0,
    pose,
    feet,
    baseBodyScale: model.body.scale.clone(),
    baseChestScale: model.chest.scale.clone(),
  }
}

/**
 * Bends a two-part leg so its ankle reaches the given point. If that would push the elbow or
 * knee into the ground (a cat lying down), the leg is swung outward instead, the way a
 * crouching cat's elbows stick out.
 */
function solveLeg(leg: CatLegRig, hipX: number, hipY: number, hipZ: number, footX: number, footY: number, footZ: number, pawPitch: number, floorY: number): void {
  const dx = footX - hipX
  const dy = footY - hipY
  const dz = footZ - hipZ
  const a = leg.upperLength
  const b = leg.lowerLength
  const drop = Math.hypot(dy, dz)
  // The leg works in a plane through the hip that is tipped sideways just enough to hold the foot.
  const below = dy <= 0
  const lean = below ? Math.atan2(-dz, -dy) : Math.atan2(dz, dy)
  const down = below ? drop : -drop
  const reach = MathUtils.clamp(Math.hypot(dx, down), Math.abs(a - b) + 0.02, (a + b) * 0.999)
  const aim = Math.atan2(dx, down)
  const hipAngle = Math.acos(MathUtils.clamp((a * a + reach * reach - b * b) / (2 * a * reach), -1, 1))
  const kneeAngle = Math.acos(MathUtils.clamp((a * a + b * b - reach * reach) / (2 * a * b), -1, 1))
  const upperAngle = aim + leg.bend * hipAngle
  const lowerAngle = -leg.bend * (Math.PI - kneeAngle)

  leg.upper.position.set(hipX, hipY, hipZ)
  planeQuaternion.setFromAxisAngle(X_AXIS, lean)
  scratchQuaternion.setFromAxisAngle(Z_AXIS, upperAngle)
  leg.upper.quaternion.copy(planeQuaternion).multiply(scratchQuaternion)

  // Height of the middle joint; if it is under the floor, swing the leg out around the hip-to-foot line.
  const kneeY = hipY - a * Math.cos(upperAngle) * Math.cos(lean)
  if (kneeY < floorY) {
    const length = Math.hypot(dx, dy, dz) || 1
    axis.set(dx / length, dy / length, dz / length)
    const along = a * Math.cos(hipAngle)
    const baseY = hipY + axis.y * along
    const offsetY = kneeY - baseY
    const swing = offsetY < -0.0001 ? Math.acos(MathUtils.clamp((floorY - baseY) / offsetY, 0, 1)) : 0
    // Outward is away from the body's midline.
    const outward = leg.side * leg.bend * (dx >= 0 ? 1 : -1) >= 0 ? 1 : -1
    twistQuaternion.setFromAxisAngle(axis, swing * outward * (below ? 1 : -1))
    leg.upper.quaternion.premultiply(twistQuaternion)
  }

  leg.lower.rotation.z = lowerAngle
  // The paw undoes the leg's rotation so it stays flat on the ground, then tips by its own pitch.
  scratchQuaternion.setFromAxisAngle(Z_AXIS, lowerAngle)
  leg.paw.quaternion.copy(leg.upper.quaternion).multiply(scratchQuaternion).invert()
  scratchQuaternion.setFromAxisAngle(Z_AXIS, pawPitch)
  leg.paw.quaternion.multiply(scratchQuaternion)
}

export function poseCat(model: CatModel, state: CatMotionState, d: CatMotionDrivers): void {
  const R = model.rest
  const P = model.proportions
  const dt = Math.min(Math.max(d.dt, 0.0001), 0.1)
  const t = d.now * 0.001 + state.seed * 7.3
  const kit = model.stage === 'kit'
  const legScale = P.legs
  const lying = d.sleeping || d.fallen
  const special = lying || d.swimming || d.treeScratching || d.makingDirt
  const busy = special || d.hunting || d.fighting

  // --- How fast, and in which gait ------------------------------------------------------------
  state.speed = damp(state.speed, d.moved / dt / P.rootScale, 9, dt)
  state.turn = damp(state.turn, d.turnDelta / dt, 8, dt)
  const wantsMove = state.speed > 0.22 && !lying
  state.move = damp(state.move, wantsMove ? 1 : 0, wantsMove ? 12 : 7, dt)
  state.still = wantsMove ? 0 : state.still + dt
  const move = state.move
  const gaitGoal = d.swimming || d.stalking || d.coiling ? 0 : d.chasing || d.fightPouncing || state.speed > RUN_SPEED ? 2 : state.speed > TROT_SPEED ? 1 : 0
  state.gait = damp(state.gait, gaitGoal, 5, dt)
  const g = state.gait
  // Short legs take short, quick steps.
  const strideScale = 0.4 + 0.6 * legScale
  const cycleLength = (d.stalking ? 0.95 : tri(g, 1.25, 1.7, 2.6)) * strideScale
  state.cycle = frac(state.cycle + (d.swimming ? 1.5 * dt : (state.speed / cycleLength) * dt))
  const cycle = state.cycle
  const duty = tri(g, 0.62, 0.5, 0.4)
  const stride = Math.min(cycleLength * duty, (0.62 + 0.2 * g) * strideScale)
  const stepLift = (d.stalking ? 0.07 : tri(g, 0.1, 0.14, 0.2)) * legScale * (kit ? 1.25 : 1)

  // --- Which resting posture ------------------------------------------------------------------
  const calm = !busy && !wantsMove
  const activity = d.activity
  const sitGoal = calm && (activity === 'sit' || activity === 'groom-self' || activity === 'groom-other' || (activity === 'none' && state.still > 1.3)) ? 1 : 0
  const loafGoal = calm && activity === 'loaf' ? 1 : 0
  const crouchGoal = calm && (activity === 'eat' || activity === 'drink' || activity === 'forage') ? 1 : 0
  state.sit = damp(state.sit, sitGoal, sitGoal ? 4 : 7, dt)
  state.loaf = damp(state.loaf, loafGoal, loafGoal ? 3.4 : 6, dt)
  state.crouch = damp(state.crouch, crouchGoal, 5, dt)
  state.stretch = damp(state.stretch, calm && activity === 'stretch' ? 1 : 0, 5, dt)
  state.arch = damp(state.arch, !special && activity === 'arch' ? 1 : 0, 7, dt)
  state.groom = damp(state.groom, calm && activity === 'groom-self' ? 1 : 0, 4, dt)
  state.fluff = damp(state.fluff, activity === 'arch' || d.fightHeld ? 1 : d.fighting ? 0.55 : 0, 6, dt)
  const sit = state.sit
  const loaf = state.loaf
  const frontDown = state.crouch
  const stretch = state.stretch
  const arch = state.arch
  const groom = state.groom

  // --- Slow targets: start from standing square -----------------------------------------------
  target.fill(0)
  target[BX] = R.bodyX
  target[BY] = R.bodyY
  target[CX] = R.chestX
  target[CY] = R.chestY
  target[RX] = R.rumpX
  target[RY] = R.rumpY
  target[HX] = R.headX
  target[HY] = R.headY
  target[HP] = d.face.headPitch
  target[HW] = d.headYaw
  target[HR] = d.face.headRoll
  for (const [index, leg] of model.legs.entries()) {
    footTarget[index * 4] = leg.restFoot.x
    footTarget[index * 4 + 1] = leg.restFoot.y
    footTarget[index * 4 + 2] = leg.restFoot.z
    footTarget[index * 4 + 3] = 0
  }
  const joints = model.tailJoints.length
  // The game's tail poses were written for a stiff two-piece tail held high. Spread over five
  // joints they are eased off: carried a little above level and curving up toward the tip.
  tailPitch[0] = d.tail.basePitch * 0.6 + 0.14
  tailYaw[0] = d.tail.baseYaw
  for (let index = 1; index < joints; index += 1) {
    tailPitch[index] = d.tail.tipPitch * 0.3
    tailYaw[index] = d.tail.tipYaw * 0.42
  }
  if (d.chasing || d.lunge > 0.05) {
    // Flat out: the tail streams straight behind as a balance.
    tailPitch[0] = -0.04
    for (let index = 1; index < joints; index += 1) {
      tailPitch[index] = -0.03
    }
  }
  if (kit && !lying && !d.hunting) {
    // A kitten carries its tail straight up like a flag.
    tailPitch[0] = Math.min(tailPitch[0], -1.2)
    for (let index = 1; index < joints; index += 1) {
      tailPitch[index] *= 0.4
    }
  }
  let rootRoll = 0
  let rootLift = 0
  let earFlat = d.fightHeld ? 0.8 : arch
  let fastHeadX = 0
  let fastHeadY = 0
  let fastHeadPitch = d.headNod
  let stretchBody = 0
  const floorBodyY = R.lieY + 0.02

  // Wraps the tail forward along the ground on the +z side, for sitting and lying.
  const wrapTail = (weight: number, basePitch: number, baseYaw: number, bend: number): void => {
    if (weight <= 0.001) {
      return
    }
    tailPitch[0] = MathUtils.lerp(tailPitch[0], basePitch, weight)
    tailYaw[0] = MathUtils.lerp(tailYaw[0], baseYaw, weight)
    for (let index = 1; index < joints; index += 1) {
      tailPitch[index] = MathUtils.lerp(tailPitch[index], index === 1 ? -basePitch * 0.75 : -basePitch * 0.1, weight)
      tailYaw[index] = MathUtils.lerp(tailYaw[index], bend, weight)
    }
  }

  if (d.fallen) {
    rootRoll = 1.38
    rootLift = 0.3
    target[HP] = -0.2
    target[HX] -= 0.04
    for (let index = 0; index < 4; index += 1) {
      footTarget[index * 4] += index < 2 ? 0.14 : -0.1
      footTarget[index * 4 + 1] += 0.06
    }
    wrapTail(1, 0.1, 0.2, 0.12)
  } else if (d.swimming) {
    // Only the head and the line of the back show above the water; the legs paddle underneath.
    target[BY] -= 0.3
    target[CY] -= 0.24
    target[RY] -= 0.32
    target[HY] -= 0.12
    target[HP] += 0.16
    for (let index = 0; index < 4; index += 1) {
      const stroke = cycle * TAU + (index % 2) * Math.PI + (index < 2 ? 0 : Math.PI * 0.7)
      footTarget[index * 4] += Math.sin(stroke) * 0.16
      footTarget[index * 4 + 1] = R.ankleHeight - 0.2 + Math.max(0, Math.cos(stroke)) * 0.1
      footTarget[index * 4 + 3] = -0.5
    }
  } else if (d.sleeping) {
    // First a long stretch, then down and round into a curl with nose toward tail.
    const curl = d.sleepCurl
    const down = ease(curl * 2.2)
    const reach = d.sleepStretch
    target[BY] = MathUtils.lerp(R.bodyY - 0.05, R.lieY, down) + reach * 0.03
    target[CY] = MathUtils.lerp(R.chestY - reach * 0.24, R.lieY * 0.93, down)
    target[RY] = MathUtils.lerp(R.rumpY + reach * 0.05, R.lieY * 0.9, down)
    target[BP] = -reach * 0.24 * (1 - down)
    target[BR] = curl * 0.22 + d.sleepShuffle * 1.4
    target[CX] -= curl * 0.12 - reach * 0.06
    target[RX] += curl * 0.14
    target[CZ] = curl * 0.17
    target[RZ] = curl * 0.2
    target[BZ] = -curl * 0.04
    target[HX] = R.headX + reach * 0.16 - curl * 0.46
    target[HY] = MathUtils.lerp(R.headY - reach * 0.34, R.headHalfHeight + 0.1, down)
    target[HZ] = curl * 0.36
    target[HW] = d.sleepShuffle * 0.8 - curl * 1.05
    target[HR] += curl * 0.18
    for (let index = 0; index < 4; index += 1) {
      const side = index % 2 === 0 ? -1 : 1
      if (index < 2) {
        footTarget[index * 4] = R.chestX + 0.1 + reach * 0.3 * (1 - down) + down * 0.06 - curl * 0.1
        footTarget[index * 4 + 2] = side * MathUtils.lerp(0.22, 0.13, down) + curl * 0.16
      } else {
        footTarget[index * 4] = MathUtils.lerp(model.legs[index].restFoot.x, R.rumpX + 0.3, down) + curl * 0.08
        footTarget[index * 4 + 2] = side * MathUtils.lerp(0.27, 0.3, down) + curl * 0.18
      }
    }
    wrapTail(down, 0.62, 0.7 + curl * 0.3, 0.42 + curl * 0.22)
  } else if (d.treeScratching) {
    // Reared up against the trunk, front paws raking down the bark in turn.
    const braced = d.scratchBraced
    target[BX] += braced * 0.14
    target[BY] += 0.05 + d.scratchLift * 0.6
    target[BP] = braced * 0.62
    target[CX] += braced * 0.22
    target[CY] += braced * 0.46 + d.scratchLift
    target[CP] = braced * 0.7
    target[RY] -= braced * 0.08
    target[RP] = braced * 0.2
    target[HX] += braced * 0.2
    target[HY] += braced * 0.42 + d.scratchLift * 1.2
    target[HZ] = d.scratchSway * 1.1
    target[HW] = d.scratchSway * 0.9
    for (let index = 0; index < 2; index += 1) {
      const rake = Math.sin(d.scratchStep + index * Math.PI) * braced
      footTarget[index * 4] += braced * 0.42 + Math.max(0, rake) * 0.05
      footTarget[index * 4 + 1] += braced * (0.86 + rake * 0.2)
      footTarget[index * 4 + 2] *= 0.8
      footTarget[index * 4 + 3] = braced * 1.1
    }
    footTarget[8] -= braced * 0.04
    footTarget[12] -= braced * 0.04
  } else if (d.makingDirt) {
    // A low squat, then front paws raking earth over the spot.
    const squat = d.dirtCrouch
    target[BY] -= squat * 0.2
    target[CY] -= squat * 0.12
    target[RY] -= squat * 0.26
    target[BP] = squat * 0.26
    target[BZ] = d.dirtSway * 0.4
    target[HY] -= squat * 0.2
    target[HP] -= 0.18 + squat * 0.08
    target[HZ] = d.dirtSway * 1.2
    for (let index = 0; index < 2; index += 1) {
      const scrape = Math.sin(d.dirtScrape + index * Math.PI) * d.dirtWindow
      footTarget[index * 4] += -0.08 + Math.max(0, scrape) * 0.2
      footTarget[index * 4 + 1] += Math.max(0, scrape) * 0.1
      footTarget[index * 4 + 2] += (index === 0 ? -1 : 1) * scrape * 0.08
    }
    footTarget[8] -= squat * 0.1
    footTarget[12] -= squat * 0.1
    tailPitch[0] = -1.25
  } else {
    // --- Standing, and everything layered on standing -----------------------------------------
    // Stalking and bracing: the whole cat sinks between its shoulders.
    const low = Math.min(d.crouch, R.bodyY - floorBodyY)
    target[BY] -= low
    target[CY] -= low * 0.86
    target[RY] -= low * 0.8
    target[HY] -= low * 1.05
    target[HX] += (d.hunting || d.fighting ? 0.07 : 0) + d.coil * 0.05
    // Coiled to spring: haunches up, and the wiggle that comes before every pounce.
    target[RY] += d.coil * 0.07
    target[RZ] += Math.sin(t * 19) * 0.045 * d.coil
    target[BP] -= d.coil * 0.1

    // The leap itself: stretched out in the air, front paws leading.
    const leap = d.lunge
    target[BY] += leap * 0.3
    target[CY] += leap * 0.34
    target[RY] += leap * 0.24
    target[HY] += leap * 0.34
    target[HX] += leap * 0.2
    target[CX] += leap * 0.08
    target[RX] -= leap * 0.06
    stretchBody = leap * 0.14
    for (let index = 0; index < 4; index += 1) {
      footTarget[index * 4] += index < 2 ? leap * 0.34 : -leap * 0.3
      footTarget[index * 4 + 1] += leap * (index < 2 ? 0.42 : 0.3)
      footTarget[index * 4 + 3] = index < 2 ? leap * 0.5 : -leap * 0.8
    }

    if (d.fightAttacker) {
      // Up on the hind legs, front paws striking in turn.
      target[BX] += 0.06 + d.fightReach * 0.08
      target[CX] += 0.1 + d.fightReach * 0.12
      target[CY] += d.fightLift * 0.5
      target[BP] += d.fightLift * 0.9
      target[HX] += d.fightBite
      target[HY] += d.fightLift * 0.4
      for (let index = 0; index < 2; index += 1) {
        const strike = Math.sin(d.fightCycle + index * Math.PI * 0.9)
        const out = Math.max(0, strike)
        footTarget[index * 4] += 0.06 + d.fightReach * 0.3 + out * (0.14 + d.fightScratchReach)
        footTarget[index * 4 + 1] += d.fightLift * (0.5 + d.fightScratchLift) + out * (0.2 + d.fightScratchLift)
        footTarget[index * 4 + 2] *= 0.8
        footTarget[index * 4 + 3] = out * 0.7
      }
      footTarget[8] -= 0.06
      footTarget[12] -= 0.06
    }

    // Sitting: rump on the ground, front legs straight, tail curled round the paws.
    if (sit > 0.001) {
      target[RY] = MathUtils.lerp(target[RY], R.sitRumpY, sit)
      target[RX] += sit * 0.1
      target[RP] += sit * 0.5
      target[BY] -= sit * 0.13
      target[BX] += sit * 0.03
      target[BP] += sit * 0.52
      target[CX] -= sit * 0.07
      target[CY] += sit * 0.02
      target[CP] += sit * 0.3
      target[HX] -= sit * 0.17
      target[HY] += sit * 0.04
      for (let index = 0; index < 4; index += 1) {
        const side = index % 2 === 0 ? -1 : 1
        if (index < 2) {
          footTarget[index * 4] = MathUtils.lerp(footTarget[index * 4], R.chestX - 0.02, sit)
          footTarget[index * 4 + 2] = MathUtils.lerp(footTarget[index * 4 + 2], side * 0.15, sit)
        } else {
          footTarget[index * 4] = MathUtils.lerp(footTarget[index * 4], R.rumpX + 0.42, sit)
          footTarget[index * 4 + 2] = MathUtils.lerp(footTarget[index * 4 + 2], side * 0.33, sit)
        }
      }
      wrapTail(sit, 0.7, 0.62, 0.5)
    }

    // Lying like a loaf: belly down, paws tucked under the chest.
    if (loaf > 0.001) {
      target[BY] = MathUtils.lerp(target[BY], R.lieY, loaf)
      target[CY] = MathUtils.lerp(target[CY], R.lieY * 0.95, loaf)
      target[RY] = MathUtils.lerp(target[RY], R.lieY * 0.9, loaf)
      target[HY] = MathUtils.lerp(target[HY], R.lieY + 0.16 + R.headHalfHeight, loaf)
      target[HX] -= loaf * 0.05
      for (let index = 0; index < 4; index += 1) {
        const side = index % 2 === 0 ? -1 : 1
        if (index < 2) {
          footTarget[index * 4] = MathUtils.lerp(footTarget[index * 4], R.chestX + 0.12, loaf)
          footTarget[index * 4 + 2] = MathUtils.lerp(footTarget[index * 4 + 2], side * 0.13, loaf)
        } else {
          footTarget[index * 4] = MathUtils.lerp(footTarget[index * 4], R.rumpX + 0.34, loaf)
          footTarget[index * 4 + 2] = MathUtils.lerp(footTarget[index * 4 + 2], side * 0.34, loaf)
        }
      }
      wrapTail(loaf, 0.6, 0.66, 0.46)
    }

    // Front end down for eating, drinking and nosing through herbs.
    if (frontDown > 0.001) {
      const headLow = R.headHalfHeight + 0.08
      target[CY] -= frontDown * 0.24 * legScale
      target[BY] -= frontDown * 0.12 * legScale
      target[BP] -= frontDown * 0.2
      target[CP] -= frontDown * 0.3
      target[RY] -= frontDown * 0.03
      target[HX] += frontDown * 0.1
      target[HY] = MathUtils.lerp(target[HY], headLow, frontDown)
      target[HP] -= frontDown * 0.42
      if (activity === 'eat') {
        fastHeadY += Math.max(0, Math.sin(t * 9.5)) * 0.035 * frontDown
        fastHeadPitch += Math.sin(t * 9.5) * 0.06 * frontDown
      } else if (activity === 'drink') {
        fastHeadY += Math.sin(t * 15) * 0.012 * frontDown
        fastHeadX += Math.sin(t * 15) * 0.012 * frontDown
      } else {
        // Sorting through things with one paw, then the other.
        for (let index = 0; index < 2; index += 1) {
          const dab = Math.max(0, Math.sin(t * 4.2 + index * Math.PI)) * frontDown
          footTarget[index * 4] += dab * 0.14
          footTarget[index * 4 + 1] += dab * 0.1
        }
        target[HW] += Math.sin(t * 2.1) * 0.22 * frontDown
      }
    }

    // A long bow of a stretch: chest to the ground, then forward over the paws.
    if (stretch > 0.001) {
      const bow = Math.sin(Math.min(1, d.activityProgress * 1.8) * Math.PI) * stretch
      const forward = ease((d.activityProgress - 0.55) * 3) * (1 - ease((d.activityProgress - 0.88) * 8)) * stretch
      target[CY] -= bow * 0.34 * legScale
      target[CX] += bow * 0.06 + forward * 0.16
      target[BP] -= bow * 0.34
      target[BX] += forward * 0.12
      target[RY] += bow * 0.06 - forward * 0.05
      target[HX] += bow * 0.1 + forward * 0.16
      target[HY] -= bow * 0.3 * legScale
      target[HP] += bow * 0.3 + forward * 0.12
      for (let index = 0; index < 4; index += 1) {
        footTarget[index * 4] += index < 2 ? bow * 0.3 : -forward * 0.26
        footTarget[index * 4 + 3] = index < 2 ? 0 : -forward * 0.5
      }
      tailPitch[0] = MathUtils.lerp(tailPitch[0], -1.2, bow)
      stretchBody += (bow + forward) * 0.08
    }

    // Back arched, fur on end.
    if (arch > 0.001) {
      target[BY] += arch * 0.13
      target[CY] -= arch * 0.03
      target[RY] -= arch * 0.02
      target[HY] -= arch * 0.14
      target[HX] -= arch * 0.05
      target[HP] -= arch * 0.12
      tailPitch[0] = MathUtils.lerp(tailPitch[0], -1.3, arch)
    }

    if (activity === 'rub' && !wantsMove) {
      // Leaning along a friend's flank, tail held high.
      const lean = Math.sin(t * 2.3)
      target[BZ] += lean * 0.07
      target[CZ] += lean * 0.09
      target[HZ] += lean * 0.1
      target[BR] += lean * 0.12
      target[HR] += lean * 0.2
      tailPitch[0] = -1.35
    } else if (activity === 'mark' && !wantsMove) {
      tailPitch[0] = -1.5
      tailYaw[1] += Math.sin(t * 38) * 0.05
      target[HP] -= 0.14
      target[HX] += 0.06
    } else if (activity === 'play' && !wantsMove) {
      // Bouncing on the spot and batting with the front paws.
      const hop = Math.abs(Math.sin(t * 5.4))
      target[BY] += hop * 0.08
      target[CY] += hop * 0.14
      target[HY] += hop * 0.1
      target[BP] += hop * 0.16
      for (let index = 0; index < 2; index += 1) {
        const bat = Math.max(0, Math.sin(t * 7.2 + index * Math.PI))
        footTarget[index * 4] += bat * 0.24
        footTarget[index * 4 + 1] += bat * 0.36
        footTarget[index * 4 + 3] = bat * 0.6
      }
    } else if (activity === 'groom-other' && !wantsMove) {
      // Long licks, the head working forward and back.
      const lick = Math.sin(t * 6.4)
      target[HP] -= 0.24
      fastHeadX += lick * 0.045
      fastHeadY += Math.cos(t * 6.4) * 0.03
      fastHeadPitch += lick * 0.08
    }

    // Washing: a paw lifted and licked, then a turn to do the flank.
    if (groom > 0.001) {
      const turn = frac(t / 7.5)
      const pawWash = ease(turn * 9) * (1 - ease((turn - 0.5) * 9))
      const flankWash = ease((turn - 0.58) * 9) * (1 - ease((turn - 0.93) * 12))
      const lick = Math.sin(t * 7.6)
      const washing = pawWash * groom
      footTarget[0] = MathUtils.lerp(footTarget[0], R.headX - 0.08 * P.head, washing)
      footTarget[1] = MathUtils.lerp(footTarget[1], R.headY - R.headHalfHeight - 0.2 + lick * 0.03, washing)
      footTarget[2] = MathUtils.lerp(footTarget[2], -0.06, washing)
      footTarget[3] = washing * 1.2
      target[HP] -= washing * 0.46
      target[HY] -= washing * 0.1
      target[HW] += washing * 0.16
      fastHeadPitch += lick * 0.07 * washing
      const flank = flankWash * groom
      target[HW] -= flank * 1.5
      target[HP] -= flank * 0.3
      target[HX] -= flank * 0.16
      target[HZ] += flank * 0.16
      target[HR] += flank * 0.22
      fastHeadPitch += lick * 0.08 * flank
    }
  }

  // --- Ease the slow pose ---------------------------------------------------------------------
  const pose = state.pose
  for (let index = 0; index < POSE_SIZE; index += 1) {
    pose[index] = damp(pose[index], target[index], index >= HP ? 11 : 9, dt)
  }
  const feet = state.feet
  for (let index = 0; index < 16; index += 1) {
    feet[index] = damp(feet[index], footTarget[index], 12, dt)
  }
  state.rootRoll = damp(state.rootRoll, rootRoll, 5, dt)
  state.rootLift = damp(state.rootLift, rootLift, 5, dt)

  // --- Fast motion on top: breathing and footfalls ---------------------------------------------
  const breath = d.fallen ? 0 : d.sleeping ? d.sleepBreath * 1.4 : Math.sin(t * (kit ? 3.1 : 2.2)) * (0.012 + move * 0.006)
  const stepWave = Math.cos(cycle * TAU * 2)
  const boundWave = Math.sin(cycle * TAU + 0.6)
  const gallop = Math.max(0, g - 1)
  const stepping = special ? 0 : move
  const bob = stepping * (tri(g, 0.016, 0.034, 0.01) * (kit ? 1.8 : 1) * -stepWave + gallop * 0.09 * boundWave)
  const rock = stepping * gallop * 0.17 * Math.cos(cycle * TAU + 0.6)
  const sway = stepping * tri(g, 0.03, 0.016, 0) * Math.sin(cycle * TAU)
  const lean = MathUtils.clamp(-state.turn * 0.045, -0.2, 0.2) * stepping

  const bodyY = Math.max(pose[BY] + bob, special ? 0 : floorBodyY)
  model.body.position.set(pose[BX], bodyY + breath * 0.5, pose[BZ])
  model.body.rotation.set(pose[BR] + lean, 0, pose[BP] + rock * 0.5)
  model.body.scale.set(state.baseBodyScale.x * (1 + stretchBody), state.baseBodyScale.y * (1 + breath * 0.8 - stretchBody * 0.4), state.baseBodyScale.z * (1 + breath))
  const chestX = pose[CX]
  const chestY = pose[CY] + bob * 0.9 + rock * 0.42
  const chestZ = pose[CZ] + sway
  model.chest.position.set(chestX, chestY, chestZ)
  model.chest.rotation.set(lean * 0.8, 0, pose[CP])
  model.chest.scale.set(state.baseChestScale.x, state.baseChestScale.y * (1 + breath), state.baseChestScale.z * (1 + breath * 1.4))
  const rumpX = pose[RX]
  const rumpY = pose[RY] + bob * 0.9 - rock * 0.42
  const rumpZ = pose[RZ] - sway
  model.rump.position.set(rumpX, rumpY, rumpZ)
  model.rump.rotation.set(lean, 0, pose[RP])

  // The head rides the body but soaks up most of the bounce, as a real cat's does.
  const curious = kit ? 1.6 : 1
  state.tiltIn -= dt
  if (state.tiltIn <= 0) {
    state.tiltIn = 4 + noise(t) * 9
    state.tilt = calm && !lying ? (noise(t + 5) - 0.5) * 0.5 * curious : 0
  }
  state.tilt = damp(state.tilt, 0, 0.5, dt)
  model.head.position.set(pose[HX] + fastHeadX + gallop * stepping * 0.03 * boundWave, pose[HY] + fastHeadY + bob * 0.4 + breath * 0.3, pose[HZ] + sway * 0.4)
  model.head.rotation.set(pose[HR] + state.tilt + lean * 0.5, pose[HW], pose[HP] + fastHeadPitch - rock * 0.3)

  // --- Feet and legs --------------------------------------------------------------------------
  const kneeFloor = R.ankleHeight + 0.035
  for (const [index, leg] of model.legs.entries()) {
    let x = feet[index * 4]
    let y = feet[index * 4 + 1]
    let z = feet[index * 4 + 2]
    let pawPitch = feet[index * 4 + 3]
    if (stepping > 0.001) {
      const phase = frac(cycle + tri(g, WALK_PHASE[index], TROT_PHASE[index], GALLOP_PHASE[index]))
      let stepX: number
      let stepY = 0
      let stepPitch = 0
      if (phase < duty) {
        // Planted: the foot stays on the ground while the body travels over it.
        const through = phase / duty
        stepX = stride * (0.5 - through)
        stepPitch = through > 0.78 ? -(through - 0.78) * 2.2 : 0
      } else {
        // Swinging forward: lifted, toes trailing, then reaching for the ground.
        const through = (phase - duty) / (1 - duty)
        stepX = stride * (-0.5 + ease(through))
        stepY = stepLift * Math.sin(Math.PI * Math.pow(through, 0.8))
        stepPitch = -0.9 * Math.sin(Math.PI * through) * (1 - through) + through * through * 0.3
      }
      x += stepping * (stepX + (leg.front ? gallop * 0.06 : 0))
      y += stepping * stepY
      z *= 1 - stepping * g * 0.08
      pawPitch += stepping * stepPitch
    }
    const front = leg.front
    const partX = front ? chestX : rumpX
    const partY = front ? chestY : rumpY
    const partZ = front ? chestZ : rumpZ
    const pitch = front ? pose[CP] : pose[RP]
    const cos = Math.cos(pitch)
    const sin = Math.sin(pitch)
    const hipX = partX + leg.socket.x * cos - leg.socket.y * sin
    const hipY = partY + leg.socket.x * sin + leg.socket.y * cos
    solveLeg(leg, hipX, hipY, partZ + leg.socket.z, x, Math.max(y, d.swimming ? -1 : R.ankleHeight), z, pawPitch, d.swimming || d.fallen ? -10 : kneeFloor)
  }

  // --- Tail -----------------------------------------------------------------------------------
  // Each joint follows the one before a little late, so a flick travels down to the tip.
  const tailRoot = model.tailJoints[0]
  const rumpCos = Math.cos(pose[RP])
  const rumpSin = Math.sin(pose[RP])
  tailRoot.position.set(rumpX + R.tailRoot.x * rumpCos - R.tailRoot.y * rumpSin, rumpY + R.tailRoot.x * rumpSin + R.tailRoot.y * rumpCos, rumpZ)
  const wagStrength = lying ? 0.012 : 0.04 + stepping * 0.05 + (kit ? 0.03 : 0)
  const drag = MathUtils.clamp(state.turn * 0.05, -0.3, 0.3)
  for (const [index, joint] of model.tailJoints.entries()) {
    const wave = Math.sin(t * 2.4 - index * 0.85 + cycle * TAU * stepping) * wagStrength * (0.5 + index * 0.3)
    const goalYaw = tailYaw[index] + wave + drag * (index === 0 ? 0.5 : 0.35)
    const goalPitch = tailPitch[index] + (index > 0 ? Math.sin(t * 1.3 - index * 0.6) * 0.02 : bob * -0.6)
    const rate = 10 - index * 1.3
    joint.rotation.z = damp(joint.rotation.z, goalPitch, rate, dt)
    joint.rotation.y = damp(joint.rotation.y, goalYaw, rate, dt)
    const girth = 1 + state.fluff * 0.6
    model.tailSegments[index].scale.set(girth, 1, girth)
  }

  // --- Face -----------------------------------------------------------------------------------
  state.blinkIn -= dt
  if (state.blinkIn <= 0) {
    state.blinkIn = 1.6 + noise(t + 11) * 4.6
    state.blink = 1
  }
  state.blink = Math.max(0, state.blink - dt * 7.5)
  const blinkClose = state.blink > 0 ? Math.sin(state.blink * Math.PI) : 0
  const open = MathUtils.clamp(d.face.eyeOpen, 0, 1.05) * (1 - blinkClose * 0.94)
  const eyeOpen = Math.max(0.07, open * (kit ? 1.06 : 1))
  // Pupils: round and dark at night and in the moment before a pounce, narrow in bright light or anger.
  const excited = Math.max(d.coil, d.lunge, activity === 'play' ? 0.8 : 0)
  const pupilWidth = MathUtils.clamp(0.56 + d.night * 0.42 + excited * 0.4 + (kit ? 0.16 : 0) - (d.fighting ? 0.2 : 0) - arch * 0.2, 0.3, 1.12)
  const eyeRate = 1 - Math.exp(-dt * 22)
  for (const [index, eye] of model.eyes.entries()) {
    eye.scale.y += (eyeOpen - eye.scale.y) * eyeRate
    // A narrowed eye also flattens into the head, or it would stand out like a shelf.
    const depth = 0.3 + 0.7 * Math.min(1, eye.scale.y)
    eye.scale.x = 0.5 * depth
    model.pupils[index].scale.x = 0.88 * depth
    const pupil = model.pupils[index]
    pupil.scale.y += (Math.max(0.07, eyeOpen * 1.2) - pupil.scale.y) * eyeRate
    pupil.scale.z = damp(pupil.scale.z, pupilWidth, 5, dt)
    // The glint sits high in the eye, so it drops with the lid and goes out when the eye narrows.
    const shine = model.eyeShines[index]
    shine.scale.setScalar(eye.scale.y > 0.62 ? 1 : 0.001)
    shine.position.y = 0.034 * P.eyes * eye.scale.y
    const side = index === 0 ? -1 : 1
    const brow = model.brows[index]
    brow.position.y = damp(brow.position.y, R.browY + d.face.browLift * 1.4 - (1 - Math.min(1, eyeOpen)) * 0.05, 10, dt)
    brow.rotation.x = damp(brow.rotation.x, side * d.face.browTilt * 1.2, 12, dt)
  }

  state.earTwitchIn -= dt
  if (state.earTwitchIn <= 0) {
    state.earTwitchIn = (d.sleeping ? 5 : 1.8) + noise(t + 21) * 6
    state.earTwitch = d.fallen ? 0 : 1
    state.earTwitchSide = noise(t + 31) > 0.5 ? 1 : -1
  }
  state.earTwitch = Math.max(0, state.earTwitch - dt * 6)
  const twitch = state.earTwitch > 0 ? Math.sin(state.earTwitch * Math.PI) : 0
  for (const [index, earRoot] of model.earRoots.entries()) {
    const side = index === 0 ? -1 : 1
    const flick = side === state.earTwitchSide ? twitch : 0
    const splay = 0.2 + d.face.earSplay * 1.2 + earFlat * 0.85 + flick * 0.12 + (kit ? 0.08 : 0)
    earRoot.rotation.x = damp(earRoot.rotation.x, side * splay, 12, dt)
    earRoot.rotation.z = damp(earRoot.rotation.z, d.face.earPitch * 1.5 + earFlat * 0.7 - flick * 0.3, 12, dt)
    earRoot.rotation.y = damp(earRoot.rotation.y, MathUtils.clamp(d.headYaw * 0.5 + side * d.earListen * 1.6 + side * flick * 0.4, -0.6, 0.6), 12, dt)
  }
}
