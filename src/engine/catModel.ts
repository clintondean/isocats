import {
  BoxGeometry,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  SphereGeometry,
  Vector3,
} from 'three'

/**
 * The cat model: a chunky, big-headed, low-poly cat built from welded primitives.
 *
 * The model faces +x with its paws on y = 0. Everything that is posed at runtime is a joint;
 * the rest is welded onto the nearest joint by `bakeRigidParts` and drawn in the shared batch.
 *
 * The body, chest and rump are scaled spheres of fixed local radius (0.6, 0.36, 0.39). Coat
 * markings are authored in those local frames, so they keep sitting on the surface whatever
 * proportions a life stage or build gives the spheres.
 */

export type CatModelStage = 'kit' | 'apprentice' | 'adult'
export type CatModelBuild = 'broad' | 'light' | 'steady'
export type CatModelTail = 'sleek' | 'bushy' | 'plumed' | string

/** How a life stage differs from an adult. A kit is not a small adult: its head, eyes and paws stay big while the rest shrinks. */
export interface CatProportions {
  /** Uniform scale of the whole model in the world. */
  rootScale: number
  torso: number
  legs: number
  head: number
  eyes: number
  ears: number
  paws: number
  tailLength: number
  tailGirth: number
  belly: number
}

export const CAT_PROPORTIONS: Record<CatModelStage, CatProportions> = {
  kit: { rootScale: 0.6, torso: 0.74, legs: 0.78, head: 1.42, eyes: 1.14, ears: 0.96, paws: 1.2, tailLength: 0.56, tailGirth: 1.16, belly: 0.96 },
  apprentice: { rootScale: 0.82, torso: 0.93, legs: 1, head: 1.27, eyes: 1.06, ears: 1.06, paws: 1.08, tailLength: 0.92, tailGirth: 0.96, belly: 0.96 },
  adult: { rootScale: 1, torso: 1, legs: 1, head: 1.2, eyes: 1, ears: 1, paws: 1, tailLength: 1, tailGirth: 1, belly: 1 },
}

export interface CatModelMaterials {
  fur: MeshStandardMaterial
  chest: MeshStandardMaterial
  paw: MeshStandardMaterial
  muzzle: MeshStandardMaterial
  eye: MeshStandardMaterial
  pupil: MeshStandardMaterial
  nose: MeshStandardMaterial
  innerEar: MeshStandardMaterial
}

export interface CatLegRig {
  /** Pivots at the shoulder or hip. Positioned in model space every frame. */
  upper: Group
  /** Pivots at the middle joint. */
  lower: Group
  /** Pivots at the ankle and is kept level with the ground. */
  paw: Group
  upperLength: number
  lowerLength: number
  /** Which way the middle joint folds: -1 backward (the elbow of a front leg), +1 forward (the knee of a hind leg). */
  bend: 1 | -1
  side: -1 | 1
  front: boolean
  /** Shoulder or hip, relative to the chest or rump. */
  socket: Vector3
  /** Where the ankle rests when the cat stands. */
  restFoot: Vector3
}

/** Where everything sits when the cat stands square. Poses are written as offsets from these. */
export interface CatRestPose {
  bodyX: number
  bodyY: number
  chestX: number
  chestY: number
  rumpX: number
  rumpY: number
  headX: number
  headY: number
  /** Height of the body's centre when the belly rests on the ground. */
  lieY: number
  /** Tail root relative to the rump. */
  tailRoot: Vector3
  /** Height of the rump's centre when the cat sits on it. */
  sitRumpY: number
  headHalfHeight: number
  ankleHeight: number
  browY: number
}

export interface CatModel {
  proportions: CatProportions
  stage: CatModelStage
  body: Mesh
  chest: Mesh
  rump: Mesh
  head: Group
  muzzle: Mesh
  nose: Mesh
  cheeks: Mesh[]
  eyes: Mesh[]
  pupils: Mesh[]
  eyeShines: Mesh[]
  brows: Mesh[]
  earRoots: Group[]
  ears: Mesh[]
  /** Front left, front right, rear left, rear right. Left is -z. */
  legs: CatLegRig[]
  tailJoints: Group[]
  tailSegments: Mesh[]
  tailSegmentLength: number
  tailRadii: number[]
  rest: CatRestPose
  /** Every node posed at runtime, for `bakeRigidParts`. */
  joints: Object3D[]
  /** Glossy or smooth parts small enough to weld as matte. */
  glossy: Object3D[]
}

const BUILD_SHAPES: Record<CatModelBuild, { girth: number; depth: number; length: number; head: number; chest: number }> = {
  broad: { girth: 1.1, depth: 1.07, length: 1.04, head: 1.04, chest: 1.1 },
  light: { girth: 0.88, depth: 0.93, length: 0.97, head: 0.97, chest: 0.9 },
  steady: { girth: 1, depth: 1, length: 1, head: 1, chest: 1 },
}

const TAIL_SEGMENTS = 5
const EYE_TURN = 0.4
const TAIL_RADII: Record<string, readonly number[]> = {
  sleek: [0.078, 0.073, 0.067, 0.059, 0.05],
  bushy: [0.1, 0.122, 0.128, 0.118, 0.094],
  plumed: [0.086, 0.104, 0.124, 0.134, 0.116],
}

function shadowed<T extends Mesh>(mesh: T): T {
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

export function getCatModelStage(role: string, lifeStage: string): CatModelStage {
  if (role === 'kit' || lifeStage === 'kit') {
    return 'kit'
  }
  if (role === 'apprentice' || lifeStage === 'apprentice') {
    return 'apprentice'
  }
  return 'adult'
}

export function buildCatModel(
  root: Group,
  stage: CatModelStage,
  build: CatModelBuild,
  tailProfile: CatModelTail,
  materials: CatModelMaterials,
): CatModel {
  const p = CAT_PROPORTIONS[stage]
  const shape = BUILD_SHAPES[build] ?? BUILD_SHAPES.steady
  const joints: Object3D[] = []
  const glossy: Object3D[] = []

  // Shoulders and hips sit well up inside the torso, and the legs are a little longer than the
  // drop to the ground, so a standing cat has a slight bend at elbow and knee and room to stride.
  const ankleHeight = 0.055 * p.paws
  const jointHeight = 0.68 * p.legs
  const frontLength = (jointHeight - ankleHeight) / 0.93
  const rearLength = (jointHeight - ankleHeight) / 0.9
  const frontUpper = frontLength * 0.515
  const frontLower = frontLength * 0.485
  const rearUpper = rearLength * 0.52
  const rearLower = rearLength * 0.48
  const torsoLength = p.torso * shape.length

  const rest: CatRestPose = {
    bodyX: -0.05 * torsoLength,
    bodyY: jointHeight + 0.17,
    chestX: 0.42 * torsoLength,
    chestY: jointHeight + 0.14,
    rumpX: -0.5 * torsoLength,
    rumpY: jointHeight + 0.12,
    headX: 0.42 * torsoLength + 0.36 + 0.06 * p.head,
    headY: jointHeight + 0.4 + 0.25 * p.head,
    lieY: 0.47 * p.belly * shape.depth,
    sitRumpY: 0.38 * shape.depth,
    headHalfHeight: 0.36 * p.head * shape.head,
    tailRoot: new Vector3(-0.36, 0.16, 0),
    ankleHeight,
    browY: 0.125 * p.eyes,
  }

  // --- Torso -------------------------------------------------------------------------------
  const body = shadowed(new Mesh(new SphereGeometry(0.6, 14, 10), materials.fur))
  body.scale.set(1.2 * torsoLength, 0.8 * p.belly * shape.depth, 0.82 * p.belly * shape.girth)
  body.position.set(rest.bodyX, rest.bodyY, 0)
  body.rotation.order = 'YZX'
  root.add(body)

  const chest = shadowed(new Mesh(new SphereGeometry(0.36, 12, 9), materials.chest))
  chest.scale.set(1.14 * shape.chest, 1.24 * shape.depth, 1.12 * shape.girth)
  chest.position.set(rest.chestX, rest.chestY, 0)
  chest.rotation.order = 'YZX'
  root.add(chest)

  // A ruff of longer fur where the neck meets the chest. It rides on the chest so it follows every pose.
  const ruff = shadowed(new Mesh(new SphereGeometry(0.2, 9, 7), materials.chest))
  ruff.position.set(0.2, 0.2, 0)
  ruff.scale.set(1.05, 1.1, 1.24)
  chest.add(ruff)

  const rump = shadowed(new Mesh(new SphereGeometry(0.39, 12, 9), materials.fur))
  rump.scale.set(1.2, 1.12 * shape.depth, 1.16 * shape.girth)
  rump.position.set(rest.rumpX, rest.rumpY, 0)
  rump.rotation.order = 'YZX'
  root.add(rump)
  joints.push(body, chest, rump)

  // --- Head --------------------------------------------------------------------------------
  // Built at a fixed size and scaled as a whole, so everything pinned to it (scars, status
  // marks, the sickness cloud) keeps its place on kits and adults alike.
  const head = new Group()
  head.position.set(rest.headX, rest.headY, 0)
  head.scale.setScalar(p.head * shape.head)
  head.rotation.order = 'YZX'
  root.add(head)
  joints.push(head)

  const skull = shadowed(new Mesh(new SphereGeometry(0.39, 14, 10), materials.fur))
  skull.scale.set(1, 0.9, 1.14)
  head.add(skull)

  const cheeks = [-1, 1].map((side) => {
    const cheek = shadowed(new Mesh(new SphereGeometry(0.15, 8, 6), materials.fur))
    cheek.position.set(0.12, -0.14, side * 0.27)
    cheek.scale.set(1.12, 0.84, 1.02)
    head.add(cheek)

    // A tuft of fur at the jaw gives the wide, soft outline of a cat's face.
    const tuft = shadowed(new Mesh(new ConeGeometry(0.085, 0.2, 4), materials.fur))
    tuft.position.set(0.04, -0.19, side * 0.4)
    tuft.rotation.x = side * (Math.PI / 2 + 0.55)
    tuft.scale.set(0.7, 1, 1)
    head.add(tuft)
    return cheek
  })

  const muzzle = new Mesh(new SphereGeometry(0.18, 10, 7), materials.muzzle)
  muzzle.position.set(0.31, -0.13, 0)
  muzzle.scale.set(0.72, 0.56, 0.92)
  head.add(muzzle)

  const nose = new Mesh(new SphereGeometry(0.046, 6, 5), materials.nose)
  nose.position.set(0.432, -0.078, 0)
  nose.scale.set(0.8, 0.62, 1.12)
  head.add(nose)

  const whiskerMaterial = new MeshStandardMaterial({ color: 0xf2efe6, roughness: 1, flatShading: true })
  for (const side of [-1, 1]) {
    for (const [index, lift] of [0.1, -0.16].entries()) {
      const whisker = new Mesh(new BoxGeometry(0.012, 0.008, 0.27), whiskerMaterial)
      whisker.position.set(0.36, -0.125 - index * 0.03, side * 0.25)
      whisker.rotation.set(side * lift, side * -0.28, 0)
      head.add(whisker)
    }
  }

  const eyeRadius = 0.125 * p.eyes
  const eyes = [-1, 1].map((side) => {
    const eye = new Mesh(new SphereGeometry(eyeRadius, 10, 8), materials.eye)
    eye.position.set(0.292, -0.015, side * 0.195)
    // Turned out a little to lie along the curve of the skull, so it reads as an eye from the side too.
    eye.rotation.y = -side * EYE_TURN
    eye.scale.set(0.5, 1, 1.02)
    head.add(eye)
    return eye
  })

  const pupils = [-1, 1].map((side) => {
    const pupil = new Mesh(new SphereGeometry(0.078 * p.eyes, 8, 7), materials.pupil)
    // Centred in the eye and only a touch deeper, so it shows through the front as a flat dark oval.
    pupil.position.set(0.292, -0.018, side * 0.195)
    pupil.rotation.y = -side * EYE_TURN
    pupil.scale.set(0.88, 1.24, 0.9)
    head.add(pupil)
    return pupil
  })

  // The glint that makes an eye look wet and alive.
  const shineMaterial = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, emissive: 0x666666, flatShading: true })
  const eyeShines = [-1, 1].map((side) => {
    const shine = new Mesh(new SphereGeometry(0.026 * p.eyes, 5, 4), shineMaterial)
    shine.position.set(0.292 + Math.cos(EYE_TURN) * eyeRadius * 0.5, 0.034 * p.eyes, side * (0.195 + Math.sin(EYE_TURN) * eyeRadius * 0.5) + 0.026 * p.eyes)
    shine.scale.set(0.5, 1, 1)
    head.add(shine)
    return shine
  })

  const browMaterial = materials.fur.clone()
  browMaterial.color.lerp(new Color(0x000000), 0.2)
  const brows = [-1, 1].map((side) => {
    const brow = new Mesh(new BoxGeometry(0.024, 0.02, 0.13), browMaterial)
    brow.position.set(0.318, rest.browY, side * 0.2)
    brow.rotation.y = -side * EYE_TURN
    head.add(brow)
    return brow
  })
  joints.push(...eyes, ...pupils, ...eyeShines, ...brows)
  glossy.push(...eyes, ...pupils, ...eyeShines)

  const ears: Mesh[] = []
  const earRoots = [-1, 1].map((side) => {
    const earRoot = new Group()
    earRoot.position.set(-0.02, 0.22, side * 0.27)
    earRoot.scale.setScalar(p.ears)

    // A four-sided cone squeezed front to back: a broad triangle from the front, thin from the side.
    const ear = shadowed(new Mesh(new ConeGeometry(0.19, 0.4, 4), materials.fur))
    ear.position.y = 0.17
    ear.scale.set(0.46, 1, 1)
    earRoot.add(ear)
    ears.push(ear)

    const innerEar = new Mesh(new ConeGeometry(0.125, 0.29, 4), materials.innerEar)
    innerEar.position.set(0.034, 0.14, 0)
    innerEar.scale.set(0.46, 1, 1)
    earRoot.add(innerEar)

    head.add(earRoot)
    return earRoot
  })
  joints.push(...earRoots)

  // --- Legs --------------------------------------------------------------------------------
  const makeLeg = (front: boolean, side: -1 | 1): CatLegRig => {
    const upperLength = front ? frontUpper : rearUpper
    const lowerLength = front ? frontLower : rearLower
    const girth = (front ? 1 : 1.08) * shape.girth
    const upper = new Group()
    const lower = new Group()
    const paw = new Group()
    lower.position.y = -upperLength
    paw.position.y = -lowerLength
    upper.add(lower)
    lower.add(paw)

    const upperMesh = shadowed(new Mesh(new CylinderGeometry(0.105 * girth, 0.088 * girth, upperLength, 7), materials.fur))
    upperMesh.position.y = -upperLength / 2
    upper.add(upperMesh)

    if (front) {
      const shoulder = shadowed(new Mesh(new SphereGeometry(0.13 * girth, 8, 6), materials.fur))
      shoulder.scale.set(1.05, 1.2, 0.9)
      upper.add(shoulder)
    } else {
      // The haunch: the big thigh muscle that gives a cat its rounded hindquarters.
      const haunch = shadowed(new Mesh(new SphereGeometry(0.24, 9, 7), materials.fur))
      haunch.position.set(0.02, -0.1, side * -0.03)
      haunch.scale.set(1.02 * girth, 1.16, 0.62 * girth)
      upper.add(haunch)
    }

    const lowerMesh = shadowed(new Mesh(new CylinderGeometry(0.085 * girth, 0.074 * girth, lowerLength, 7), materials.fur))
    lowerMesh.position.y = -lowerLength / 2
    lower.add(lowerMesh)
    const knee = shadowed(new Mesh(new SphereGeometry(0.088 * girth, 7, 5), materials.fur))
    lower.add(knee)

    const pawMesh = shadowed(new Mesh(new SphereGeometry(0.105 * p.paws * (front ? 1 : 1.05), 8, 6), materials.paw))
    pawMesh.position.set(0.04, 0, 0)
    pawMesh.scale.set(1.32, 0.74, 1.14)
    paw.add(pawMesh)

    const anchorX = front ? 0.36 * torsoLength : -0.5 * torsoLength
    const z = side * (front ? 0.235 : 0.265) * shape.girth
    root.add(upper)
    joints.push(upper, lower, paw)
    return {
      upper,
      lower,
      paw,
      upperLength,
      lowerLength,
      bend: front ? -1 : 1,
      side,
      front,
      socket: new Vector3(anchorX - (front ? rest.chestX : rest.rumpX), jointHeight - (front ? rest.chestY : rest.rumpY), z),
      restFoot: new Vector3(anchorX + (front ? 0.03 : -0.07), ankleHeight, z * (front ? 1 : 1.04)),
    }
  }
  const legs = [makeLeg(true, -1), makeLeg(true, 1), makeLeg(false, -1), makeLeg(false, 1)]

  // --- Tail --------------------------------------------------------------------------------
  const tailRadii = (TAIL_RADII[tailProfile] ?? TAIL_RADII.sleek).map((radius) => radius * p.tailGirth)
  const tailSegmentLength = 0.3 * p.tailLength
  const tailJoints: Group[] = []
  const tailSegments: Mesh[] = []
  let tailParent: Object3D = root
  for (let index = 0; index < TAIL_SEGMENTS; index += 1) {
    const joint = new Group()
    joint.rotation.order = 'YZX'
    if (index === 0) {
      joint.position.set(rest.rumpX + rest.tailRoot.x, rest.rumpY + rest.tailRoot.y, 0)
    } else {
      joint.position.x = -tailSegmentLength
    }
    // Round ends overlap at each joint, so the tail bends without showing gaps.
    const segment = shadowed(new Mesh(new CapsuleGeometry(tailRadii[index], tailSegmentLength, 2, 7), materials.fur))
    segment.rotation.z = Math.PI / 2
    segment.position.x = -tailSegmentLength / 2
    joint.add(segment)
    tailParent.add(joint)
    tailParent = joint
    tailJoints.push(joint)
    tailSegments.push(segment)
  }
  joints.push(...tailJoints, ...tailSegments)

  return {
    proportions: p,
    stage,
    body,
    chest,
    rump,
    head,
    muzzle,
    nose,
    cheeks,
    eyes,
    pupils,
    eyeShines,
    brows,
    earRoots,
    ears,
    legs,
    tailJoints,
    tailSegments,
    tailSegmentLength,
    tailRadii,
    rest,
    joints,
    glossy,
  }
}

/**
 * Tail markings are authored along a straight tail of the old two-piece model. Moves each one
 * onto the segment of the jointed tail that covers the same stretch, and sizes it to wrap that
 * segment so it shows as a band.
 */
export function fitTailMarkings(model: CatModel, baseAnchor: Object3D, tipAnchor: Object3D): void {
  const authoredLength = 1.72
  const authoredTipStart = 0.94
  const place = (mesh: Object3D, authoredX: number): void => {
    const along = Math.min(0.999, Math.max(0, -authoredX / authoredLength)) * model.tailJoints.length
    const index = Math.floor(along)
    const radius = model.tailRadii[index] * 1.14
    const geometry = (mesh as Mesh).geometry
    const isBand = geometry instanceof BoxGeometry
    mesh.position.set(-(along - index) * model.tailSegmentLength, 0, 0)
    mesh.rotation.set(0, 0, 0)
    mesh.scale.x *= (model.tailSegmentLength * model.tailJoints.length) / authoredLength
    mesh.scale.y = isBand ? (radius * 2) / 0.035 : radius / 0.14
    mesh.scale.z = isBand ? (radius * 2) / 0.045 : radius / 0.14
    model.tailJoints[index].add(mesh)
  }
  const keep = new Set<Object3D>([...model.tailJoints, ...model.tailSegments])
  for (const child of [...baseAnchor.children]) {
    if (!keep.has(child) && child !== tipAnchor) {
      place(child, child.position.x)
    }
  }
  for (const child of [...tipAnchor.children]) {
    place(child, child.position.x - authoredTipStart)
  }
}
