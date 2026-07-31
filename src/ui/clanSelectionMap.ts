import {
  AmbientLight,
  BoxGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  DirectionalLight,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  Plane,
  PlaneGeometry,
  Raycaster,
  Scene,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'

import { CLANS, CLAN_ORDER, type ClanId } from '../data/clans'

interface ClanSelectionMapCallbacks {
  onHover(clanId: ClanId | null): void
  onSelect(clanId: ClanId): void
}

interface TerritoryVisual {
  fill: Mesh
  fillMaterial: MeshStandardMaterial
  glow: Mesh
  glowMaterial: MeshBasicMaterial
  ambientPhase: number
}

interface AmbientMotionVisual {
  mesh: Mesh
  material: MeshBasicMaterial | MeshStandardMaterial
  basePosition: Vector3
  baseScale: Vector3
  driftX: number
  driftZ: number
  lift: number
  scaleSwing: number
  phase: number
  speed: number
  baseOpacity: number
  opacitySwing: number
}

interface TerritoryStyle {
  labelScale: number
  labelHeight: number
  labelY: number
  labelFontSize: number
  labelPadding: number
  labelBackground: string
  baseOpacity: number
  hoverOpacity: number
  baseGlowOpacity: number
  hoverGlowOpacity: number
  baseGlowScale: number
  hoverGlowScale: number
}

interface TerritoryHitScale {
  x: number
  z: number
}

const MAP_VIEW_SIZE = 68
const MAP_CAMERA_HEIGHT = 84
const MAP_TERRITORY_Y = 0.36
const MAP_WATER_Y = 0.14
const MAP_GLOW_Y = 0.42
const DEFAULT_SKY = new Color(0x91b0a5)

const LANDMASS_POINTS = [
  new Vector2(-66, -54),
  new Vector2(-31, -64),
  new Vector2(11, -60),
  new Vector2(53, -42),
  new Vector2(66, -5),
  new Vector2(58, 41),
  new Vector2(19, 63),
  new Vector2(-30, 59),
  new Vector2(-63, 35),
  new Vector2(-71, 4),
]

const RIVER_POINTS = [
  new Vector2(9, -68),
  new Vector2(14, -42),
  new Vector2(10, -15),
  new Vector2(5, 8),
  new Vector2(8, 34),
  new Vector2(16, 70),
]

const TRIBUTARY_POINTS = [
  new Vector2(-27, -5),
  new Vector2(-15, -1),
  new Vector2(-4, 2),
  new Vector2(7, 7),
]

const NORTH_POOL_POSITION = new Vector3(16, MAP_WATER_Y + 0.03, 46)
const LAKE_POSITION = new Vector3(12, MAP_WATER_Y + 0.03, 24)

const FOREST_CANOPY_GEOMETRY = new SphereGeometry(1, 14, 14)
const MOOR_PATCH_GEOMETRY = new CircleGeometry(1, 20)
const REED_PATCH_GEOMETRY = new CircleGeometry(1, 18)
const MIST_PATCH_GEOMETRY = new CircleGeometry(1, 36)

const TERRITORY_LOCAL_POINTS: Record<ClanId, Array<[number, number]>> = {
  thunder: [
    [-1.04, -0.18],
    [-0.98, -0.72],
    [-0.72, -1.02],
    [-0.22, -1.08],
    [0.32, -0.98],
    [0.86, -0.7],
    [1.02, -0.22],
    [0.88, 0.1],
    [0.68, 0.52],
    [0.2, 0.92],
    [-0.3, 1.02],
    [-0.76, 0.72],
    [-1.02, 0.28],
  ],
  river: [
    [-0.94, -0.46],
    [-0.82, -0.96],
    [-0.28, -1.08],
    [0.24, -0.98],
    [0.68, -0.82],
    [1.02, -0.42],
    [1.06, 0.18],
    [0.8, 0.72],
    [0.32, 1.02],
    [-0.28, 1.08],
    [-0.8, 0.82],
    [-1.04, 0.24],
  ],
  shadow: [
    [-1.02, -0.1],
    [-0.92, -0.64],
    [-0.56, -1.02],
    [0.02, -1.08],
    [0.58, -0.92],
    [1, -0.42],
    [1.08, 0.12],
    [0.88, 0.58],
    [0.42, 0.94],
    [-0.14, 1.02],
    [-0.68, 0.84],
    [-0.98, 0.36],
  ],
  wind: [
    [-1.12, -0.28],
    [-1, -0.82],
    [-0.44, -1.06],
    [0.22, -0.96],
    [0.84, -0.78],
    [1.04, -0.3],
    [0.96, 0.12],
    [0.66, 0.56],
    [0.12, 0.94],
    [-0.5, 1.04],
    [-0.96, 0.74],
    [-1.12, 0.24],
  ],
  sky: [
    [-1.04, -0.18],
    [-0.88, -0.78],
    [-0.44, -1.02],
    [0.12, -0.92],
    [0.72, -0.56],
    [1.02, -0.06],
    [0.96, 0.48],
    [0.54, 0.9],
    [-0.1, 1.06],
    [-0.68, 0.78],
    [-1.02, 0.26],
  ],
}

const TERRITORY_STYLES: Record<ClanId, TerritoryStyle> = {
  thunder: {
    labelScale: 23.2,
    labelHeight: 5.6,
    labelY: 4.5,
    labelFontSize: 110,
    labelPadding: 104,
    labelBackground: 'rgba(11, 21, 12, 0.94)',
    baseOpacity: 0.34,
    hoverOpacity: 0.54,
    baseGlowOpacity: 0.14,
    hoverGlowOpacity: 0.28,
    baseGlowScale: 1.03,
    hoverGlowScale: 1.1,
  },
  river: {
    labelScale: 24.2,
    labelHeight: 5.8,
    labelY: 4.45,
    labelFontSize: 112,
    labelPadding: 102,
    labelBackground: 'rgba(7, 18, 20, 0.94)',
    baseOpacity: 0.34,
    hoverOpacity: 0.56,
    baseGlowOpacity: 0.14,
    hoverGlowOpacity: 0.3,
    baseGlowScale: 1.03,
    hoverGlowScale: 1.11,
  },
  shadow: {
    labelScale: 22.6,
    labelHeight: 5.45,
    labelY: 4.45,
    labelFontSize: 106,
    labelPadding: 102,
    labelBackground: 'rgba(12, 18, 14, 0.95)',
    baseOpacity: 0.3,
    hoverOpacity: 0.5,
    baseGlowOpacity: 0.12,
    hoverGlowOpacity: 0.26,
    baseGlowScale: 1.03,
    hoverGlowScale: 1.09,
  },
  wind: {
    labelScale: 22.2,
    labelHeight: 5.25,
    labelY: 4.4,
    labelFontSize: 104,
    labelPadding: 100,
    labelBackground: 'rgba(24, 22, 10, 0.94)',
    baseOpacity: 0.3,
    hoverOpacity: 0.52,
    baseGlowOpacity: 0.12,
    hoverGlowOpacity: 0.28,
    baseGlowScale: 1.03,
    hoverGlowScale: 1.1,
  },
  sky: {
    labelScale: 21.2,
    labelHeight: 5.1,
    labelY: 4.35,
    labelFontSize: 100,
    labelPadding: 100,
    labelBackground: 'rgba(18, 22, 18, 0.95)',
    baseOpacity: 0.28,
    hoverOpacity: 0.5,
    baseGlowOpacity: 0.12,
    hoverGlowOpacity: 0.26,
    baseGlowScale: 1.03,
    hoverGlowScale: 1.08,
  },
}

const createSmoothShape = (points: Vector2[]): Shape => {
  const shape = new Shape()
  shape.moveTo(points[0].x, points[0].y)
  shape.splineThru([...points.slice(1), points[0]])
  shape.lineTo(points[0].x, points[0].y)
  return shape
}

const rotatePoint = (x: number, z: number, rotation: number): Vector2 => {
  const cos = Math.cos(rotation)
  const sin = Math.sin(rotation)
  return new Vector2(x * cos - z * sin, x * sin + z * cos)
}

const projectClanLocalPoint = (clanId: ClanId, localX: number, localZ: number): Vector2 => {
  const clan = CLANS[clanId]
  const rotated = rotatePoint(localX * clan.map.radiusX, localZ * clan.map.radiusZ, clan.map.rotation)
  return new Vector2(clan.map.centerX + rotated.x, clan.map.centerZ + rotated.y)
}

const buildOrganicTerritoryPoints = (clanId: ClanId): Vector2[] => {
  return TERRITORY_LOCAL_POINTS[clanId].map(([localX, localZ]) => projectClanLocalPoint(clanId, localX, localZ))
}

const TERRITORY_HIT_SCALE: Record<ClanId, TerritoryHitScale> = {
  thunder: { x: 1.18, z: 1.14 },
  river: { x: 1.18, z: 1.16 },
  shadow: { x: 1.28, z: 1.2 },
  wind: { x: 1.18, z: 1.16 },
  sky: { x: 1.28, z: 1.2 },
}

const buildTerritoryHitPoints = (clanId: ClanId): Vector2[] => {
  const hitScale = TERRITORY_HIT_SCALE[clanId]
  return TERRITORY_LOCAL_POINTS[clanId].map(([localX, localZ]) => projectClanLocalPoint(clanId, localX * hitScale.x, localZ * hitScale.z))
}

const TERRITORY_HOVER_VISUALS: Record<ClanId, ClanId> = {
  thunder: 'wind',
  river: 'shadow',
  shadow: 'river',
  wind: 'thunder',
  sky: 'sky',
}

const isPointInPolygon = (point: Vector2, polygon: Vector2[]): boolean => {
  let inside = false

  for (let currentIndex = 0, previousIndex = polygon.length - 1; currentIndex < polygon.length; previousIndex = currentIndex, currentIndex += 1) {
    const current = polygon[currentIndex]
    const previous = polygon[previousIndex]
    const intersects = ((current.y > point.y) !== (previous.y > point.y))
      && (point.x < ((previous.x - current.x) * (point.y - current.y)) / (previous.y - current.y) + current.x)

    if (intersects) {
      inside = !inside
    }
  }

  return inside
}

const lerpPointWidth = (startWidth: number, endWidth: number, t: number): number => {
  return MathUtils.lerp(startWidth, endWidth, t)
}

const createRibbonShape = (points: Vector2[], startWidth: number, endWidth: number): Shape => {
  const curve = new CatmullRomCurve3(points.map((point) => new Vector3(point.x, 0, point.y)), false, 'centripetal')
  const samples = 52
  const leftEdge: Vector2[] = []
  const rightEdge: Vector2[] = []

  for (let index = 0; index <= samples; index += 1) {
    const t = index / samples
    const current = curve.getPointAt(t)
    const previous = curve.getPointAt(Math.max(0, t - 1 / samples))
    const next = curve.getPointAt(Math.min(1, t + 1 / samples))
    const tangent = new Vector2(next.x - previous.x, next.z - previous.z).normalize()
    const normal = new Vector2(-tangent.y, tangent.x)
    const width = lerpPointWidth(startWidth, endWidth, t)
    const position = new Vector2(current.x, current.z)

    leftEdge.push(position.clone().addScaledVector(normal, width))
    rightEdge.push(position.clone().addScaledVector(normal, -width))
  }

  return createSmoothShape([...leftEdge, ...rightEdge.reverse()])
}

const createClanRibbonGeometry = (
  clanId: ClanId,
  points: Array<[number, number]>,
  startWidth: number,
  endWidth: number,
): ShapeGeometry => {
  const clan = CLANS[clanId]
  const widthScale = Math.min(clan.map.radiusX, clan.map.radiusZ)
  const geometry = new ShapeGeometry(
    createRibbonShape(
      points.map(([localX, localZ]) => projectClanLocalPoint(clanId, localX, localZ)),
      startWidth * widthScale,
      endWidth * widthScale,
    ),
    26,
  )
  geometry.rotateX(-Math.PI / 2)
  return geometry
}

export class ClanSelectionMap {
  private readonly root: HTMLElement
  private readonly scene = new Scene()
  private readonly renderer = new WebGLRenderer({ antialias: true, alpha: false })
  private readonly camera = new OrthographicCamera(-MAP_VIEW_SIZE, MAP_VIEW_SIZE, MAP_VIEW_SIZE, -MAP_VIEW_SIZE, 0.1, 220)
  private readonly raycaster = new Raycaster()
  private readonly mapPlane = new Plane(new Vector3(0, 1, 0), 0)
  private readonly pointer = new Vector2()
  private readonly pointerWorld = new Vector3()
  private readonly callbacks: ClanSelectionMapCallbacks
  private readonly territoryHitAreas = new Map<ClanId, Vector2[]>()
  private readonly territoryVisuals = new Map<ClanId, TerritoryVisual>()
  private readonly animatedWaterMaterials: MeshStandardMaterial[] = []
  private readonly ambientMotionVisuals: AmbientMotionVisual[] = []
  private hoveredClanId: ClanId | null = null
  private paused = false
  private lastFrame = performance.now()

  public constructor(root: HTMLElement, callbacks: ClanSelectionMapCallbacks) {
    this.root = root
    this.callbacks = callbacks

    this.configureRenderer()
    this.configureCamera()
    this.buildScene()
    this.setupInput()
    this.handleResize()
    this.animate()
  }

  public setPaused(paused: boolean): void {
    this.paused = paused
    this.lastFrame = performance.now()

    if (!paused) {
      this.handleResize()
      this.renderer.render(this.scene, this.camera)
    }
  }

  private configureRenderer(): void {
    this.root.replaceChildren()
    this.root.classList.add('world-map-canvas-host')
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.domElement.className = 'world-map-canvas-element'
    this.root.append(this.renderer.domElement)
    this.scene.background = DEFAULT_SKY

    window.addEventListener('resize', this.handleResize)
  }

  private configureCamera(): void {
    this.camera.position.set(0, MAP_CAMERA_HEIGHT, 0)
    this.camera.up.set(0, 0, -1)
    this.camera.lookAt(0, 0, 0)
  }

  private buildScene(): void {
    const ambientLight = new AmbientLight(0xe5eee0, 1.45)
    const sunLight = new DirectionalLight(0xfff1ce, 1.3)
    sunLight.position.set(-24, 48, -18)

    this.scene.add(ambientLight, sunLight)
    this.addBackdrop()
    this.addLandmass()
    this.addWaterways()
    this.addTerritories()
    this.addBiomeClusters()
    this.addAmbientMotionLayers()
    this.addLandmarks()
  }

  private addBackdrop(): void {
    const backdrop = new Mesh(
      new PlaneGeometry(220, 220),
      new MeshStandardMaterial({
        color: 0x32453b,
        roughness: 1,
        metalness: 0,
      }),
    )
    backdrop.rotation.x = -Math.PI / 2
    backdrop.position.y = -1.2

    const vignette = new Mesh(
      new CircleGeometry(96, 72),
      new MeshBasicMaterial({
        color: 0x0a120f,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    )
    vignette.rotation.x = -Math.PI / 2
    vignette.position.y = -1.15
    vignette.scale.set(1.48, 1, 1.26)

    this.scene.add(backdrop, vignette)
  }

  private addLandmass(): void {
    const landShape = createSmoothShape(LANDMASS_POINTS)
    const landGeometry = new ShapeGeometry(landShape, 42)
    landGeometry.rotateX(-Math.PI / 2)

    const land = new Mesh(
      landGeometry,
      new MeshStandardMaterial({
        color: 0x6f845c,
        roughness: 0.94,
        metalness: 0.04,
      }),
    )
    land.position.y = 0

    const innerWash = new Mesh(
      new CircleGeometry(1, 72),
      new MeshBasicMaterial({
        color: 0xa3b270,
        transparent: true,
        opacity: 0.1,
        depthWrite: false,
      }),
    )
    innerWash.rotation.x = -Math.PI / 2
    innerWash.position.y = 0.06
    innerWash.scale.set(88, 1, 56)

    this.scene.add(land, innerWash)
  }

  private addWaterways(): void {
    const deepWaterMaterial = new MeshStandardMaterial({
      color: 0x45819a,
      roughness: 0.38,
      metalness: 0.12,
      emissive: 0x5fa7b7,
      emissiveIntensity: 0.18,
      transparent: true,
      opacity: 0.96,
    })
    const shallowWaterMaterial = deepWaterMaterial.clone()
    shallowWaterMaterial.color = new Color(0x6da7b2)
    shallowWaterMaterial.emissive = new Color(0x7cc6d1)
    shallowWaterMaterial.opacity = 0.88

    const river = new Mesh(new ShapeGeometry(createRibbonShape(RIVER_POINTS, 7.4, 10.4), 56), deepWaterMaterial)
    river.geometry.rotateX(-Math.PI / 2)
    river.position.y = MAP_WATER_Y

    const tributary = new Mesh(new ShapeGeometry(createRibbonShape(TRIBUTARY_POINTS, 3.6, 4.6), 34), shallowWaterMaterial)
    tributary.geometry.rotateX(-Math.PI / 2)
    tributary.position.y = MAP_WATER_Y + 0.02

    const lake = new Mesh(new CircleGeometry(1, 54), shallowWaterMaterial.clone())
    lake.rotation.x = -Math.PI / 2
    lake.position.copy(LAKE_POSITION)
    lake.scale.set(11.5, 1, 8.2)

    const northPool = new Mesh(new CircleGeometry(1, 48), shallowWaterMaterial.clone())
    northPool.rotation.x = -Math.PI / 2
    northPool.position.copy(NORTH_POOL_POSITION)
    northPool.scale.set(7.8, 1, 5.2)

    this.animatedWaterMaterials.push(
      deepWaterMaterial,
      shallowWaterMaterial,
      lake.material as MeshStandardMaterial,
      northPool.material as MeshStandardMaterial,
    )

    this.scene.add(river, tributary, lake, northPool)
  }

  private addTerritories(): void {
    for (const clanId of CLAN_ORDER) {
      const clan = CLANS[clanId]
      const style = TERRITORY_STYLES[clanId]
      const points = buildOrganicTerritoryPoints(clanId)
      this.territoryHitAreas.set(clanId, buildTerritoryHitPoints(clanId))
      const shape = createSmoothShape(points)
      const geometry = new ShapeGeometry(shape, 32)
      geometry.rotateX(-Math.PI / 2)

      const fillMaterial = new MeshStandardMaterial({
        color: clan.map.color,
        transparent: true,
        opacity: style.baseOpacity,
        roughness: 0.88,
        metalness: 0.04,
        emissive: clan.map.color,
        emissiveIntensity: 0.08,
      })
      const fill = new Mesh(geometry, fillMaterial)
      fill.position.y = MAP_TERRITORY_Y
      fill.renderOrder = 2

      const glowMaterial = new MeshBasicMaterial({
        color: clan.map.accentColor,
        transparent: true,
        opacity: style.baseGlowOpacity,
        depthWrite: false,
      })
      const glow = new Mesh(geometry, glowMaterial)
      glow.position.y = MAP_GLOW_Y
      glow.scale.set(style.baseGlowScale, 1, style.baseGlowScale)
      glow.renderOrder = 3

      const shadow = new Mesh(
        geometry,
        new MeshBasicMaterial({
          color: 0x08100d,
          transparent: true,
          opacity: 0.16,
          depthWrite: false,
        }),
      )
      shadow.position.y = MAP_TERRITORY_Y - 0.06
      shadow.scale.set(1.02, 1, 1.02)
      shadow.renderOrder = 1

      this.addTerritoryAccents(clanId)
      this.territoryVisuals.set(clanId, {
        fill,
        fillMaterial,
        glow,
        glowMaterial,
        ambientPhase: CLAN_ORDER.indexOf(clanId) * 0.9 + 0.4,
      })

      this.scene.add(shadow, fill, glow)
    }
  }

  private addTerritoryAccents(clanId: ClanId): void {
    switch (clanId) {
      case 'thunder':
        this.addAccentRibbon(clanId, [[-0.86, -0.44], [-0.34, -0.14], [0.08, 0.08], [0.62, 0.3]], 0.07, 0.12, 0x263026, 0.34)
        this.addAccentRibbon(clanId, [[-0.72, 0.28], [-0.26, 0.12], [0.18, -0.06], [0.66, -0.28]], 0.052, 0.09, 0x334036, 0.26)
        this.addAccentRibbon(clanId, [[-0.68, -0.7], [-0.16, -0.46], [0.26, -0.28]], 0.032, 0.05, 0xd8ca9a, 0.22, MAP_TERRITORY_Y + 0.06)
        this.addAccentEllipse(clanId, 0.06, 0.3, 0.24, 0.13, 0xc4cb95, 0.2, 0.18)
        this.addOakGrove(clanId, [
          [-0.48, 0.02, 0.17],
          [-0.22, -0.16, 0.15],
          [0.02, 0.04, 0.13],
          [0.22, -0.08, 0.16],
          [0.46, 0.02, 0.13],
          [0.16, 0.42, 0.12],
        ])
        return
      case 'river':
        this.addAccentRibbon(clanId, [[-0.92, -0.5], [-0.54, -0.24], [-0.2, -0.02], [0.12, 0.24], [0.56, 0.56]], 0.082, 0.118, 0x7be1f0, 0.36, MAP_TERRITORY_Y + 0.07)
        this.addAccentRibbon(clanId, [[-0.78, -0.82], [-0.42, -0.42], [-0.12, -0.06], [0.18, 0.26], [0.46, 0.58]], 0.052, 0.082, 0x9ceffc, 0.32, MAP_TERRITORY_Y + 0.08)
        this.addAccentRibbon(clanId, [[-0.34, -0.82], [-0.12, -0.42], [0.06, -0.1], [0.22, 0.16], [0.42, 0.42]], 0.042, 0.066, 0xc0f6ff, 0.28, MAP_TERRITORY_Y + 0.09)
        this.addAccentEllipse(clanId, 0.02, 0.04, 0.48, 0.3, 0x93cddb, 0.34, 0.16, MAP_TERRITORY_Y + 0.09)
        this.addAccentEllipse(clanId, 0.02, 0.04, 0.34, 0.22, 0xe8efe0, 0.52, 0.16, MAP_TERRITORY_Y + 0.11)
        this.addAccentEllipse(clanId, 0.02, 0.04, 0.28, 0.18, 0xd0dcaa, 0.88, 0.16, MAP_TERRITORY_Y + 0.12)
        this.addAccentEllipse(clanId, 0.02, 0.04, 0.22, 0.14, 0x91ad72, 0.64, 0.16, MAP_TERRITORY_Y + 0.13)
        this.addCampMarker(clanId, 0.02, 0.04)
        this.addWillowBank(clanId, [
          [-0.14, -0.14, 0.18, 0.2],
          [0.18, 0.16, 0.16, 0.18],
          [0.42, -0.08, 0.14, 0.16],
          [0.5, 0.24, 0.13, 0.15],
        ])
        this.addReedBank(clanId, [
          [-0.34, 0.46, 0.15, 0.08, -0.32],
          [0.48, 0.54, 0.12, 0.07, 0.26],
          [0.58, -0.24, 0.11, 0.06, 0.38],
          [-0.5, -0.12, 0.12, 0.06, -0.22],
          [0.12, -0.42, 0.12, 0.06, 0.16],
        ])
        return
      case 'shadow':
        this.addAccentEllipse(clanId, 0.18, 0.18, 0.52, 0.3, 0x2f3a34, 0.4, 0.08)
        this.addAccentEllipse(clanId, -0.24, 0.48, 0.22, 0.14, 0x4a5d54, 0.28, -0.18)
        this.addAccentEllipse(clanId, 0.56, 0.22, 0.18, 0.12, 0x5c7064, 0.24, 0.18)
        this.addAccentRibbon(clanId, [[-0.84, 0.44], [-0.38, 0.58], [0.12, 0.62], [0.64, 0.5]], 0.07, 0.1, 0x8f9c88, 0.16)
        this.addPineStand(clanId, [
          [-0.46, -0.16, 0.12],
          [-0.26, -0.34, 0.1],
          [-0.04, -0.22, 0.11],
          [0.18, -0.1, 0.12],
          [0.36, -0.3, 0.1],
          [0.04, 0.12, 0.09],
          [0.28, 0.06, 0.1],
          [0.5, -0.04, 0.09],
        ])
        this.addReedBank(clanId, [
          [-0.52, 0.48, 0.11, 0.05, -0.12],
          [-0.12, 0.6, 0.12, 0.05, 0.1],
          [0.34, 0.5, 0.1, 0.05, 0.28],
          [0.6, 0.34, 0.08, 0.04, 0.24],
        ], 0x8f9b7d, 0.16)
        return
      case 'wind':
        this.addAccentEllipse(clanId, -0.02, 0.02, 0.74, 0.42, 0xd7cf8e, 0.2, 0.18)
        this.addAccentRibbon(clanId, [[-0.92, -0.18], [-0.28, -0.04], [0.28, 0.08], [0.88, 0.2]], 0.026, 0.04, 0xf6efc7, 0.24)
        this.addAccentRibbon(clanId, [[-0.84, 0.28], [-0.16, 0.42], [0.58, 0.58]], 0.02, 0.034, 0xf2e5ab, 0.2)
        this.addAccentRibbon(clanId, [[-0.62, -0.7], [-0.08, -0.48], [0.34, -0.28]], 0.018, 0.03, 0xe8dfb2, 0.16)
        this.addGorsePatch(clanId, [
          [-0.62, 0.34, 0.1],
          [-0.4, 0.14, 0.08],
          [0.48, 0.3, 0.09],
          [0.62, -0.12, 0.1],
          [0.2, -0.42, 0.08],
          [-0.26, -0.46, 0.08],
          [0.02, 0.48, 0.08],
          [-0.68, -0.04, 0.08],
        ])
        return
      case 'sky':
        this.addAccentRibbon(clanId, [[-0.82, 0.42], [-0.2, 0.18], [0.36, -0.06], [0.86, -0.22]], 0.08, 0.12, 0x4b5147, 0.34)
        this.addAccentRibbon(clanId, [[-0.74, -0.3], [-0.14, -0.08], [0.34, 0.08], [0.78, 0.22]], 0.056, 0.086, 0x666f61, 0.26)
        this.addAccentRibbon(clanId, [[-0.6, 0.66], [-0.08, 0.4], [0.46, 0.08]], 0.024, 0.034, 0xe0d8c5, 0.24, MAP_TERRITORY_Y + 0.07)
        this.addAccentEllipse(clanId, 0.08, -0.18, 0.26, 0.14, 0x909b88, 0.18, 0.12)
        this.addPineStand(clanId, [
          [-0.42, -0.12, 0.09],
          [-0.16, -0.28, 0.08],
          [0.18, -0.16, 0.08],
          [0.36, 0.02, 0.08],
        ])
        return
    }
  }

  private addBiomeClusters(): void {
    this.addCanopyCluster(-30, -16, 13, 16, 0x4b6a3a, 1.9)
    this.addCanopyCluster(25, -27, 11, 13, 0x465145, 1.7)
    this.addMoorCluster(-25, 27, 18, 20, 0xc4bb71)
    this.addReedCluster(31, 17, 19, 17, 0x8fb48b)
    this.addCanopyCluster(-55, 4, 5, 7, 0x4d5d44, 1.1)
  }

  private addOakGrove(clanId: ClanId, crowns: Array<[number, number, number]>): void {
    for (const [localX, localZ, scale] of crowns) {
      this.addAccentCrown(clanId, localX, localZ, scale, scale * 0.94, 0x5d7d42, 'round', 1.22, 0, 0.8)
      this.addAccentCrown(clanId, localX + 0.03, localZ + 0.03, scale * 0.52, scale * 0.48, 0x89a85a, 'round', 1.36, 0, 0.56)
    }
  }

  private addWillowBank(clanId: ClanId, crowns: Array<[number, number, number, number]>): void {
    for (const [localX, localZ, scaleX, scaleZ] of crowns) {
      this.addAccentCrown(clanId, localX, localZ, scaleX, scaleZ, 0x6b8d60, 'droop', 1.14, 0, 0.58)
      this.addAccentEllipse(clanId, localX, localZ + 0.06, scaleX * 0.82, scaleZ * 0.4, 0x8dad79, 0.14, 0.04, MAP_TERRITORY_Y + 0.07)
    }
  }

  private addPineStand(clanId: ClanId, crowns: Array<[number, number, number]>): void {
    for (const [localX, localZ, scale] of crowns) {
      this.addAccentCrown(clanId, localX, localZ, scale * 0.82, scale * 0.82, 0x2d3b30, 'angular', 1.28, 0.2, 1.02)
      this.addAccentCrown(clanId, localX + 0.02, localZ - 0.02, scale * 0.38, scale * 0.38, 0x4f6250, 'angular', 1.42, 0.1, 0.7)
    }
  }

  private addGorsePatch(clanId: ClanId, shrubs: Array<[number, number, number]>): void {
    for (const [localX, localZ, scale] of shrubs) {
      this.addAccentCrown(clanId, localX, localZ, scale, scale * 0.88, 0xbaa83d, 'angular', 0.86, 0.08, 0.4)
      this.addAccentEllipse(clanId, localX, localZ, scale * 0.9, scale * 0.5, 0xf2e5a1, 0.18, 0.14, MAP_TERRITORY_Y + 0.07)
    }
  }

  private addReedBank(
    clanId: ClanId,
    reeds: Array<[number, number, number, number, number]>,
    color = 0x90b47c,
    opacity = 0.18,
  ): void {
    for (const [localX, localZ, scaleX, scaleZ, rotationOffset] of reeds) {
      this.addAccentEllipse(clanId, localX, localZ, scaleX, scaleZ, color, opacity, rotationOffset, MAP_TERRITORY_Y + 0.08)
      this.addAccentEllipse(clanId, localX + 0.03, localZ - 0.03, scaleX * 0.72, scaleZ * 0.68, 0xa6c78e, opacity * 0.84, rotationOffset + 0.08, MAP_TERRITORY_Y + 0.09)
    }
  }

  private addCampMarker(clanId: ClanId, localX: number, localZ: number): void {
    const offsets: Array<[number, number, number, number]> = [
      [0, 0, 0.06, 0.04],
      [0.1, 0.04, 0.05, 0.035],
      [-0.1, 0.05, 0.05, 0.035],
      [0.08, -0.08, 0.048, 0.032],
      [-0.08, -0.08, 0.048, 0.032],
    ]

    for (const [offsetX, offsetZ, scaleX, scaleZ] of offsets) {
      this.addAccentEllipse(clanId, localX + offsetX, localZ + offsetZ, scaleX, scaleZ, 0xc3834a, 0.62, 0.08, MAP_TERRITORY_Y + 0.16)
      this.addAccentEllipse(clanId, localX + offsetX, localZ + offsetZ, scaleX * 0.64, scaleZ * 0.6, 0xdfb47a, 0.36, 0.04, MAP_TERRITORY_Y + 0.17)
    }
  }

  private addCanopyCluster(centerX: number, centerZ: number, count: number, spread: number, color: number, maxScale: number): void {
    const material = new MeshStandardMaterial({
      color,
      roughness: 0.9,
      metalness: 0.02,
    })

    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2 + count * 0.13
      const radius = spread * (0.25 + ((Math.sin(index * 1.37) + 1) * 0.5) * 0.7)
      const canopy = new Mesh(FOREST_CANOPY_GEOMETRY, material)
      canopy.position.set(centerX + Math.cos(angle) * radius, 1.08, centerZ + Math.sin(angle) * radius)
      const scale = 0.9 + ((Math.cos(index * 1.71) + 1) * 0.5) * maxScale
      canopy.scale.set(scale, scale * 0.78, scale)
      this.scene.add(canopy)
    }
  }

  private addMoorCluster(centerX: number, centerZ: number, count: number, spread: number, color: number): void {
    const material = new MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    })

    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2 + 0.2
      const radius = spread * (0.22 + ((Math.cos(index * 1.11) + 1) * 0.5) * 0.78)
      const patch = new Mesh(MOOR_PATCH_GEOMETRY, material)
      patch.rotation.x = -Math.PI / 2
      patch.position.set(centerX + Math.cos(angle) * radius, 0.22, centerZ + Math.sin(angle) * radius)
      const scale = 1.2 + ((Math.sin(index * 1.84) + 1) * 0.5) * 2.4
      patch.scale.set(scale, 1, scale * 0.66)
      this.scene.add(patch)
    }
  }

  private addReedCluster(centerX: number, centerZ: number, count: number, spread: number, color: number): void {
    const material = new MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    })

    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2 + 0.35
      const radius = spread * (0.18 + ((Math.sin(index * 0.98) + 1) * 0.5) * 0.8)
      const patch = new Mesh(REED_PATCH_GEOMETRY, material)
      patch.rotation.x = -Math.PI / 2
      patch.position.set(centerX + Math.cos(angle) * radius, 0.26, centerZ + Math.sin(angle) * radius)
      const scale = 0.8 + ((Math.cos(index * 1.57) + 1) * 0.5) * 1.6
      patch.scale.set(scale * 0.72, 1, scale * 1.2)
      this.scene.add(patch)
    }
  }

  private addAmbientMotionLayers(): void {
    this.addAmbientMist(-8, -34, 28, 14, 0xdce6d2, 0.04, 2.4, 1.3, 0.1, 0.035, 0.7)
    this.addAmbientMist(20, 34, 24, 14, 0xe3ebdb, 0.045, 2.3, 1.5, 0.09, 0.035, 1.4)
    this.addAmbientMist(-40, 8, 18, 11, 0xf1f3e4, 0.03, 1.8, 1.1, 0.08, 0.03, 2.2)

    this.addAmbientGlint(11, -36, 8.8, 2.2, 0xb8edf6, 0.16, 0.7, 1.8, 0.06, 0.08, 0.4)
    this.addAmbientGlint(10, 1, 10.6, 2.6, 0xc8f6ff, 0.14, 0.8, 2.2, 0.05, 0.09, 1.2)
    this.addAmbientGlint(12, 39, 8.2, 2.3, 0xd9fbff, 0.16, 0.6, 1.6, 0.05, 0.08, 1.8)
  }

  private addLandmarks(): void {
    this.addFourtrees(-5, -2)
    this.addRockCluster(17, 22, 0x9f8a62, 6, 6)
    this.addRockCluster(-54, 38, 0xbdb9a9, 5, 10)
  }

  private addAccentRibbon(
    clanId: ClanId,
    points: Array<[number, number]>,
    startWidth: number,
    endWidth: number,
    color: number,
    opacity: number,
    y = MAP_TERRITORY_Y + 0.05,
  ): void {
    const material = new MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
    })
    const ribbon = new Mesh(createClanRibbonGeometry(clanId, points, startWidth, endWidth), material)
    ribbon.position.y = y
    ribbon.renderOrder = 4
    this.scene.add(ribbon)
  }

  private addAccentEllipse(
    clanId: ClanId,
    localX: number,
    localZ: number,
    scaleX: number,
    scaleZ: number,
    color: number,
    opacity: number,
    rotationOffset: number,
    y = MAP_TERRITORY_Y + 0.05,
  ): void {
    const clan = CLANS[clanId]
    const position = projectClanLocalPoint(clanId, localX, localZ)
    const ellipse = new Mesh(
      new CircleGeometry(1, 30),
      new MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
      }),
    )
    ellipse.rotation.x = -Math.PI / 2
    ellipse.rotation.y = clan.map.rotation + rotationOffset
    ellipse.position.set(position.x, y, position.y)
    ellipse.scale.set(scaleX * clan.map.radiusX, 1, scaleZ * clan.map.radiusZ)
    ellipse.renderOrder = 4
    this.scene.add(ellipse)
  }

  private addAccentCrown(
    clanId: ClanId,
    localX: number,
    localZ: number,
    scaleX: number,
    scaleZ: number,
    color: number,
    shape: 'round' | 'angular' | 'droop',
    y: number,
    rotationOffset: number,
    heightScale: number,
  ): void {
    const clan = CLANS[clanId]
    const position = projectClanLocalPoint(clanId, localX, localZ)
    const geometry = shape === 'angular' ? new BoxGeometry(1, 1, 1) : FOREST_CANOPY_GEOMETRY
    const crown = new Mesh(
      geometry,
      new MeshStandardMaterial({
        color,
        roughness: 0.92,
        metalness: 0.02,
      }),
    )
    crown.position.set(position.x, y, position.y)
    crown.rotation.y = clan.map.rotation + rotationOffset

    if (shape === 'droop') {
      crown.scale.set(scaleX * clan.map.radiusX, heightScale, scaleZ * clan.map.radiusZ * 1.14)
    } else if (shape === 'angular') {
      crown.scale.set(scaleX * clan.map.radiusX, heightScale, scaleZ * clan.map.radiusZ)
    } else {
      crown.scale.set(scaleX * clan.map.radiusX, heightScale, scaleZ * clan.map.radiusZ)
    }

    this.scene.add(crown)
  }

  private addAmbientMist(
    x: number,
    z: number,
    scaleX: number,
    scaleZ: number,
    color: number,
    opacity: number,
    driftX: number,
    driftZ: number,
    lift: number,
    scaleSwing: number,
    phase: number,
  ): void {
    const material = new MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
    })
    const mist = new Mesh(MIST_PATCH_GEOMETRY, material)
    mist.rotation.x = -Math.PI / 2
    mist.position.set(x, 0.18, z)
    mist.scale.set(scaleX, 1, scaleZ)
    mist.renderOrder = 2
    this.registerAmbientMotion(mist, material, driftX, driftZ, lift, scaleSwing, phase, 0.5, opacity, opacity * 0.5)
    this.scene.add(mist)
  }

  private addAmbientGlint(
    x: number,
    z: number,
    scaleX: number,
    scaleZ: number,
    color: number,
    opacity: number,
    driftX: number,
    driftZ: number,
    lift: number,
    scaleSwing: number,
    phase: number,
  ): void {
    const material = new MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
    })
    const glint = new Mesh(MIST_PATCH_GEOMETRY, material)
    glint.rotation.x = -Math.PI / 2
    glint.position.set(x, MAP_WATER_Y + 0.04, z)
    glint.scale.set(scaleX, 1, scaleZ)
    glint.renderOrder = 4
    this.registerAmbientMotion(glint, material, driftX, driftZ, lift, scaleSwing, phase, 0.85, opacity, opacity * 0.45)
    this.scene.add(glint)
  }

  private registerAmbientMotion(
    mesh: Mesh,
    material: MeshBasicMaterial | MeshStandardMaterial,
    driftX: number,
    driftZ: number,
    lift: number,
    scaleSwing: number,
    phase: number,
    speed: number,
    baseOpacity: number,
    opacitySwing: number,
  ): void {
    this.ambientMotionVisuals.push({
      mesh,
      material,
      basePosition: mesh.position.clone(),
      baseScale: mesh.scale.clone(),
      driftX,
      driftZ,
      lift,
      scaleSwing,
      phase,
      speed,
      baseOpacity,
      opacitySwing,
    })
  }

  private addFourtrees(centerX: number, centerZ: number): void {
    const group = new Group()
    const canopyMaterial = new MeshStandardMaterial({
      color: 0x60784a,
      roughness: 0.92,
      metalness: 0.01,
    })

    const trunkOffsets = [
      [-2.8, -2.2],
      [2.5, -2.6],
      [-2.4, 2.4],
      [2.3, 2.8],
    ]

    for (const [offsetX, offsetZ] of trunkOffsets) {
      const canopy = new Mesh(FOREST_CANOPY_GEOMETRY, canopyMaterial)
      canopy.position.set(centerX + offsetX, 1.6, centerZ + offsetZ)
      canopy.scale.set(2.3, 1.9, 2.3)
      group.add(canopy)
    }

    group.position.y = 0.18
    this.scene.add(group)
  }

  private addRockCluster(centerX: number, centerZ: number, color: number, count: number, spread: number): void {
    const material = new MeshStandardMaterial({
      color,
      roughness: 0.94,
      metalness: 0.02,
    })

    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2 + 0.45
      const radius = spread * (0.28 + ((Math.cos(index * 1.27) + 1) * 0.5) * 0.6)
      const rock = new Mesh(new BoxGeometry(1, 1, 1), material)
      rock.position.set(centerX + Math.cos(angle) * radius, 0.9, centerZ + Math.sin(angle) * radius)
      rock.scale.set(2.2 + index * 0.15, 1.2 + (index % 3) * 0.42, 1.8 + ((index + 1) % 2) * 0.6)
      rock.rotation.y = angle * 0.82
      this.scene.add(rock)
    }
  }

  private setupInput(): void {
    const canvas = this.renderer.domElement

    canvas.addEventListener('pointermove', (event: PointerEvent) => {
      if (this.paused) {
        return
      }

      const hoveredClanId = this.pickClan(event.clientX, event.clientY)
      this.setHoveredClan(hoveredClanId)
    })

    canvas.addEventListener('pointerleave', () => {
      this.setHoveredClan(null)
    })

    canvas.addEventListener('click', (event: MouseEvent) => {
      if (this.paused) {
        return
      }

      const clanId = this.pickClan(event.clientX, event.clientY)
      if (clanId) {
        this.callbacks.onSelect(clanId)
      }
    })
  }

  private pickClan(clientX: number, clientY: number): ClanId | null {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1
    this.raycaster.setFromCamera(this.pointer, this.camera)

    const mapPoint = this.raycaster.ray.intersectPlane(this.mapPlane, this.pointerWorld)
    if (!mapPoint) {
      return null
    }

    const point = new Vector2(mapPoint.x, mapPoint.z)
    let hoveredClanId: ClanId | null = null
    let closestDistanceSquared = Number.POSITIVE_INFINITY

    for (const clanId of CLAN_ORDER) {
      const hitArea = this.territoryHitAreas.get(clanId)
      if (!hitArea || !isPointInPolygon(point, hitArea)) {
        continue
      }

      const clan = CLANS[clanId]
      const deltaX = point.x - clan.map.centerX
      const deltaZ = point.y - clan.map.centerZ
      const distanceSquared = deltaX * deltaX + deltaZ * deltaZ

      if (distanceSquared < closestDistanceSquared) {
        closestDistanceSquared = distanceSquared
        hoveredClanId = clanId
      }
    }

    return hoveredClanId
  }

  private setHoveredClan(clanId: ClanId | null): void {
    if (this.hoveredClanId === clanId) {
      return
    }

    this.hoveredClanId = clanId
    this.renderer.domElement.style.cursor = clanId ? 'pointer' : 'default'
    this.callbacks.onHover(clanId)
  }

  private readonly handleResize = (): void => {
    const width = Math.max(this.root.clientWidth, 1)
    const height = Math.max(this.root.clientHeight, 1)
    const aspect = width / height

    this.renderer.setSize(width, height)
    this.camera.left = -MAP_VIEW_SIZE * aspect
    this.camera.right = MAP_VIEW_SIZE * aspect
    this.camera.top = MAP_VIEW_SIZE
    this.camera.bottom = -MAP_VIEW_SIZE
    this.camera.updateProjectionMatrix()
  }

  private readonly animate = (): void => {
    requestAnimationFrame(this.animate)
    const now = performance.now()

    if (this.paused) {
      this.lastFrame = now
      return
    }

    const deltaMs = Math.min(40, now - this.lastFrame)
    this.lastFrame = now
    this.updateWaterMaterials(now)
    this.updateAmbientMovement(now)
    this.updateTerritoryHighlights(now, deltaMs)
    this.renderer.render(this.scene, this.camera)
  }

  private updateWaterMaterials(now: number): void {
    const shimmer = 0.18 + (Math.sin(now * 0.0021) * 0.5 + 0.5) * 0.22
    for (const material of this.animatedWaterMaterials) {
      material.emissiveIntensity = shimmer
    }
  }

  private updateAmbientMovement(now: number): void {
    for (const visual of this.ambientMotionVisuals) {
      const xWave = Math.sin(now * 0.00025 * visual.speed + visual.phase)
      const zWave = Math.cos(now * 0.00021 * visual.speed + visual.phase * 1.3)
      const liftWave = Math.sin(now * 0.0005 * visual.speed + visual.phase * 1.6)
      const opacityWave = Math.sin(now * 0.00042 * visual.speed + visual.phase * 0.8) * 0.5 + 0.5
      const scaleWave = Math.cos(now * 0.00037 * visual.speed + visual.phase * 1.1) * 0.5 + 0.5

      visual.mesh.position.x = visual.basePosition.x + xWave * visual.driftX
      visual.mesh.position.z = visual.basePosition.z + zWave * visual.driftZ
      visual.mesh.position.y = visual.basePosition.y + liftWave * visual.lift
      visual.mesh.scale.x = visual.baseScale.x * (1 + scaleWave * visual.scaleSwing)
      visual.mesh.scale.z = visual.baseScale.z * (1 + scaleWave * visual.scaleSwing * 0.72)
      visual.material.opacity = visual.baseOpacity + opacityWave * visual.opacitySwing
    }
  }

  private updateTerritoryHighlights(now: number, deltaMs: number): void {
    const blend = 1 - Math.exp(-deltaMs / 110)
    const hoveredVisualClanId = this.hoveredClanId ? TERRITORY_HOVER_VISUALS[this.hoveredClanId] : null

    for (const clanId of CLAN_ORDER) {
      const style = TERRITORY_STYLES[clanId]
      const visual = this.territoryVisuals.get(clanId)
      if (!visual) {
        continue
      }

      const isHovered = hoveredVisualClanId === clanId
      const pulse = 0.5 + Math.sin(now * 0.006 + visual.ambientPhase) * 0.5
      const ambient = 0.5 + Math.sin(now * 0.0016 + visual.ambientPhase) * 0.5
      const targetFillOpacity = isHovered ? style.hoverOpacity : style.baseOpacity + ambient * 0.02
      const targetGlowOpacity = isHovered ? style.hoverGlowOpacity + pulse * 0.06 : style.baseGlowOpacity + ambient * 0.03
      const targetGlowScale = isHovered ? style.hoverGlowScale + pulse * 0.035 : style.baseGlowScale + ambient * 0.02
      const targetEmissiveIntensity = isHovered ? 0.24 + pulse * 0.05 : 0.1 + ambient * 0.04
      const targetFillY = isHovered ? MAP_TERRITORY_Y + 0.03 + pulse * 0.012 : MAP_TERRITORY_Y + ambient * 0.02
      const targetGlowY = isHovered ? MAP_GLOW_Y + 0.025 + pulse * 0.01 : MAP_GLOW_Y + ambient * 0.015

      visual.fillMaterial.opacity = MathUtils.lerp(visual.fillMaterial.opacity, targetFillOpacity, blend)
      visual.fillMaterial.emissiveIntensity = MathUtils.lerp(visual.fillMaterial.emissiveIntensity, targetEmissiveIntensity, blend)
      visual.glowMaterial.opacity = MathUtils.lerp(visual.glowMaterial.opacity, targetGlowOpacity, blend)
      visual.fill.position.y = MathUtils.lerp(visual.fill.position.y, targetFillY, blend)
      visual.glow.position.y = MathUtils.lerp(visual.glow.position.y, targetGlowY, blend)
      visual.glow.scale.x = MathUtils.lerp(visual.glow.scale.x, targetGlowScale, blend)
      visual.glow.scale.z = MathUtils.lerp(visual.glow.scale.z, targetGlowScale, blend)
    }
  }
}