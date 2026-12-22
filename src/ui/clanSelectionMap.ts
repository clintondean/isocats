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

// World-space bounds the camera must always keep in view (x = east, z = south).
const MAP_CONTENT_MIN_X = -108
const MAP_CONTENT_MAX_X = 100
const MAP_CONTENT_HALF_HEIGHT = 66
const MAP_CONTENT_CENTER_X = (MAP_CONTENT_MIN_X + MAP_CONTENT_MAX_X) / 2
const MAP_CONTENT_HALF_WIDTH = (MAP_CONTENT_MAX_X - MAP_CONTENT_MIN_X) / 2
const MAP_CAMERA_HEIGHT = 84
const MAP_TERRITORY_Y = 0.36
const MAP_WATER_Y = 0.14
const MAP_GLOW_Y = 0.42
const DEFAULT_SKY = new Color(0x91b0a5)

/**
 * Launcher-owned placement of each territory on the overworld map.
 *
 * The forest follows the original-series layout with north at the top: WindClan's moor in the
 * north-west, ShadowClan's pines beyond the Thunderpath in the north-east, ThunderClan's oak
 * forest in the south-east, RiverClan inside the river bend in the south-west, and Fourtrees
 * where the four borders meet. SkyClan's gorge is not part of the forest, so it is drawn as a
 * separate, distant landmass rather than as a neighbour.
 */
interface TerritoryLayout {
  centerX: number
  centerZ: number
  radiusX: number
  radiusZ: number
  rotation: number
  labelX: number
  labelZ: number
}

const TERRITORY_LAYOUT: Record<ClanId, TerritoryLayout> = {
  wind: { centerX: -8, centerZ: -32, radiusX: 25, radiusZ: 17, rotation: 0.1, labelX: -8, labelZ: -32 },
  shadow: { centerX: 58, centerZ: -34, radiusX: 23, radiusZ: 16, rotation: -0.08, labelX: 58, labelZ: -34 },
  thunder: { centerX: 56, centerZ: 23, radiusX: 26, radiusZ: 20, rotation: 0.08, labelX: 56, labelZ: 23 },
  river: { centerX: -10, centerZ: 31, radiusX: 22, radiusZ: 16, rotation: 0.16, labelX: -10, labelZ: 31 },
  sky: { centerX: -80, centerZ: -6, radiusX: 11, radiusZ: 16, rotation: -0.14, labelX: -80, labelZ: -6 },
}

const LANDMASS_POINTS = [
  new Vector2(-50, -44),
  new Vector2(-26, -60),
  new Vector2(20, -61),
  new Vector2(62, -58),
  new Vector2(88, -42),
  new Vector2(94, -5),
  new Vector2(89, 36),
  new Vector2(66, 57),
  new Vector2(20, 61),
  new Vector2(-24, 57),
  new Vector2(-45, 40),
  new Vector2(-51, 0),
]

const GORGE_LANDMASS_POINTS = [
  new Vector2(-95, -22),
  new Vector2(-83, -31),
  new Vector2(-68, -26),
  new Vector2(-63, -6),
  new Vector2(-67, 14),
  new Vector2(-79, 22),
  new Vector2(-93, 15),
  new Vector2(-98, -4),
]

// The river leaves WindClan's gorge, runs along RiverClan's northern border, then turns south
// past Sunningrocks to divide RiverClan from ThunderClan.
const RIVER_POINTS = [
  new Vector2(-54, -6),
  new Vector2(-32, 4),
  new Vector2(-8, 7),
  new Vector2(13, 10),
  new Vector2(21, 24),
  new Vector2(20, 42),
  new Vector2(14, 64),
]

// The Thunderpath cuts ShadowClan off from the rest of the forest.
const THUNDERPATH_POINTS = [
  new Vector2(97, -9),
  new Vector2(64, -9),
  new Vector2(41, -11),
  new Vector2(31, -19),
  new Vector2(27, -36),
  new Vector2(26, -64),
]

const GORGE_STREAM_POINTS = [
  new Vector2(-84, -30),
  new Vector2(-79, -14),
  new Vector2(-81, 4),
  new Vector2(-77, 22),
]

const FOURTREES_POSITION = new Vector2(19, -4)
const SUNNINGROCKS_POSITION = new Vector2(27, 17)
const HIGHSTONES_POSITION = new Vector2(-40, -47)
const TWOLEGPLACE_POSITION = new Vector2(79, 47)

interface MapLandmarkLabel {
  text: string
  x: number
  z: number
}

const LANDMARK_LABELS: MapLandmarkLabel[] = [
  { text: 'Fourtrees', x: FOURTREES_POSITION.x, z: FOURTREES_POSITION.y + 7.5 },
  { text: 'Sunningrocks', x: SUNNINGROCKS_POSITION.x + 4, z: SUNNINGROCKS_POSITION.y - 6.5 },
  { text: 'Highstones', x: HIGHSTONES_POSITION.x + 3, z: HIGHSTONES_POSITION.y - 7 },
  { text: 'Twolegplace', x: TWOLEGPLACE_POSITION.x - 2, z: TWOLEGPLACE_POSITION.y + 6 },
  { text: 'Thunderpath', x: 76, z: -12.5 },
  { text: 'The river', x: -30, z: 9.5 },
  { text: 'Far-off gorge', x: -80, z: 27 },
]

const FOREST_CANOPY_GEOMETRY = new SphereGeometry(1, 14, 14)
const ANGULAR_CROWN_GEOMETRY = new BoxGeometry(1, 1, 1)
// Flat patches are authored lying in the XZ plane so `scale.set(x, 1, z)` and `rotation.y`
// behave as ground-plane radii and heading.
const createFlatCircleGeometry = (segments: number): CircleGeometry => {
  const geometry = new CircleGeometry(1, segments)
  geometry.rotateX(-Math.PI / 2)
  return geometry
}
const FLAT_CIRCLE_GEOMETRY = createFlatCircleGeometry(36)
const MOOR_PATCH_GEOMETRY = createFlatCircleGeometry(20)
const REED_PATCH_GEOMETRY = createFlatCircleGeometry(18)
const MIST_PATCH_GEOMETRY = createFlatCircleGeometry(36)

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
    baseOpacity: 0.5,
    hoverOpacity: 0.74,
    baseGlowOpacity: 0.14,
    hoverGlowOpacity: 0.28,
    baseGlowScale: 1.03,
    hoverGlowScale: 1.1,
  },
  river: {
    baseOpacity: 0.5,
    hoverOpacity: 0.74,
    baseGlowOpacity: 0.14,
    hoverGlowOpacity: 0.3,
    baseGlowScale: 1.03,
    hoverGlowScale: 1.11,
  },
  shadow: {
    baseOpacity: 0.5,
    hoverOpacity: 0.74,
    baseGlowOpacity: 0.12,
    hoverGlowOpacity: 0.26,
    baseGlowScale: 1.03,
    hoverGlowScale: 1.09,
  },
  wind: {
    baseOpacity: 0.5,
    hoverOpacity: 0.74,
    baseGlowOpacity: 0.12,
    hoverGlowOpacity: 0.28,
    baseGlowScale: 1.03,
    hoverGlowScale: 1.1,
  },
  sky: {
    baseOpacity: 0.5,
    hoverOpacity: 0.74,
    baseGlowOpacity: 0.12,
    hoverGlowOpacity: 0.26,
    baseGlowScale: 1.03,
    hoverGlowScale: 1.08,
  },
}

/**
 * Builds a shape from map-space points (x = east, y = south/world z).
 * `ShapeGeometry` is authored in the XY plane and `rotateX(-PI / 2)` maps shape +y to world -z, so
 * the points are mirrored here. Without this every flat shape lands on the wrong side of the map
 * while hit-testing and accents use the unmirrored coordinates.
 */
const createSmoothShape = (points: Vector2[]): Shape => {
  const mirrored = points.map((point) => new Vector2(point.x, -point.y))
  const shape = new Shape()
  shape.moveTo(mirrored[0].x, mirrored[0].y)
  shape.splineThru([...mirrored.slice(1), mirrored[0]])
  shape.lineTo(mirrored[0].x, mirrored[0].y)
  return shape
}

const createFlatShapeGeometry = (points: Vector2[], curveSegments: number): ShapeGeometry => {
  const geometry = new ShapeGeometry(createSmoothShape(points), curveSegments)
  geometry.rotateX(-Math.PI / 2)
  return geometry
}

const rotatePoint = (x: number, z: number, rotation: number): Vector2 => {
  const cos = Math.cos(rotation)
  const sin = Math.sin(rotation)
  return new Vector2(x * cos - z * sin, x * sin + z * cos)
}

const projectClanLocalPoint = (clanId: ClanId, localX: number, localZ: number): Vector2 => {
  const layout = TERRITORY_LAYOUT[clanId]
  const rotated = rotatePoint(localX * layout.radiusX, localZ * layout.radiusZ, layout.rotation)
  return new Vector2(layout.centerX + rotated.x, layout.centerZ + rotated.y)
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

const createRibbonGeometry = (points: Vector2[], startWidth: number, endWidth: number, curveSegments: number): ShapeGeometry => {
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

  return createFlatShapeGeometry([...leftEdge, ...rightEdge.reverse()], curveSegments)
}

const createClanRibbonGeometry = (
  clanId: ClanId,
  points: Array<[number, number]>,
  startWidth: number,
  endWidth: number,
): ShapeGeometry => {
  const layout = TERRITORY_LAYOUT[clanId]
  const widthScale = Math.min(layout.radiusX, layout.radiusZ)
  return createRibbonGeometry(
    points.map(([localX, localZ]) => projectClanLocalPoint(clanId, localX, localZ)),
    startWidth * widthScale,
    endWidth * widthScale,
    26,
  )
}

export class ClanSelectionMap {
  private readonly root: HTMLElement
  private readonly scene = new Scene()
  private readonly renderer = new WebGLRenderer({ antialias: true, alpha: false })
  private readonly camera = new OrthographicCamera(-MAP_CONTENT_HALF_WIDTH, MAP_CONTENT_HALF_WIDTH, MAP_CONTENT_HALF_HEIGHT, -MAP_CONTENT_HALF_HEIGHT, 0.1, 220)
  private readonly raycaster = new Raycaster()
  private readonly mapPlane = new Plane(new Vector3(0, 1, 0), 0)
  private readonly pointer = new Vector2()
  private readonly pointerWorld = new Vector3()
  private readonly callbacks: ClanSelectionMapCallbacks
  private readonly territoryHitAreas = new Map<ClanId, Vector2[]>()
  private readonly territoryVisuals = new Map<ClanId, TerritoryVisual>()
  private readonly animatedWaterMaterials: MeshStandardMaterial[] = []
  private readonly ambientMotionVisuals: AmbientMotionVisual[] = []
  private readonly labelLayer = document.createElement('div')
  private readonly territoryLabels = new Map<ClanId, HTMLButtonElement>()
  private readonly landmarkLabels: Array<{ element: HTMLElement; x: number; z: number }> = []
  private readonly projectionProbe = new Vector3()
  private hoveredClanId: ClanId | null = null
  private paused = false
  private disposed = false
  private animationFrameHandle: number | null = null
  private resizeObserver: ResizeObserver | null = null
  private lastFrame = performance.now()

  public constructor(root: HTMLElement, callbacks: ClanSelectionMapCallbacks) {
    this.root = root
    this.callbacks = callbacks

    this.configureRenderer()
    this.configureCamera()
    this.buildScene()
    this.buildLabels()
    this.setupInput()
    this.handleResize()
    this.animate()
  }

  public dispose(): void {
    if (this.disposed) {
      return
    }

    this.disposed = true
    if (this.animationFrameHandle !== null) {
      cancelAnimationFrame(this.animationFrameHandle)
      this.animationFrameHandle = null
    }
    window.removeEventListener('resize', this.handleResize)
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
    this.scene.traverse((object) => {
      if (!(object instanceof Mesh)) {
        return
      }
      object.geometry.dispose()
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach((material) => material.dispose())
    })
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.root.replaceChildren()
  }

  public setPaused(paused: boolean): void {
    this.paused = paused
    this.lastFrame = performance.now()

    if (paused) {
      this.setHoveredClan(null)
      return
    }

    this.handleResize()
    this.renderer.render(this.scene, this.camera)
  }

  /** Marks the camp that is currently open (paused) behind the map, or clears the marker. */
  public setActiveClan(clanId: ClanId | null): void {
    for (const [labelClanId, label] of this.territoryLabels) {
      label.classList.toggle('is-active-camp', labelClanId === clanId)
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
    // The stage is sized by CSS grid, so it can change without a window resize (sidebar wrap,
    // choice card appearing, screen switches). Track the host itself as well.
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize())
      this.resizeObserver.observe(this.root)
    }
  }

  private configureCamera(): void {
    this.camera.position.set(MAP_CONTENT_CENTER_X, MAP_CAMERA_HEIGHT, 0)
    this.camera.up.set(0, 0, -1)
    this.camera.lookAt(MAP_CONTENT_CENTER_X, 0, 0)
  }

  private buildLabels(): void {
    this.labelLayer.className = 'world-map-label-layer'

    for (const landmark of LANDMARK_LABELS) {
      const element = document.createElement('span')
      element.className = 'map-landmark-label'
      element.textContent = landmark.text
      this.labelLayer.append(element)
      this.landmarkLabels.push({ element, x: landmark.x, z: landmark.z })
    }

    for (const clanId of CLAN_ORDER) {
      const clan = CLANS[clanId]
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'map-territory-label'
      button.dataset.mapClanLabel = clanId
      button.style.setProperty('--territory-accent', clan.map.accentColor)
      const name = document.createElement('strong')
      name.textContent = clan.name
      const terrain = document.createElement('span')
      terrain.textContent = clan.terrain
      const activeBadge = document.createElement('em')
      activeBadge.textContent = 'Camp open'
      button.append(name, terrain, activeBadge)
      button.setAttribute('aria-label', `${clan.name}: ${clan.terrain}`)

      button.addEventListener('pointerenter', () => {
        if (!this.paused) {
          this.setHoveredClan(clanId)
        }
      })
      button.addEventListener('pointerleave', () => {
        if (this.hoveredClanId === clanId) {
          this.setHoveredClan(null)
        }
      })
      button.addEventListener('focus', () => {
        if (!this.paused) {
          this.setHoveredClan(clanId)
        }
      })
      button.addEventListener('blur', () => {
        if (this.hoveredClanId === clanId) {
          this.setHoveredClan(null)
        }
      })
      button.addEventListener('click', () => {
        if (!this.paused) {
          this.callbacks.onSelect(clanId)
        }
      })

      this.labelLayer.append(button)
      this.territoryLabels.set(clanId, button)
    }

    this.root.append(this.labelLayer)
  }

  private positionLabels(width: number, height: number): void {
    const place = (element: HTMLElement, x: number, z: number): void => {
      this.projectionProbe.set(x, 0, z).project(this.camera)
      // Labels are centred on their anchor; keep the whole label inside the stage.
      const halfWidth = element.offsetWidth / 2 + 6
      const halfHeight = element.offsetHeight / 2 + 6
      const left = MathUtils.clamp((this.projectionProbe.x * 0.5 + 0.5) * width, halfWidth, Math.max(halfWidth, width - halfWidth))
      const top = MathUtils.clamp((-this.projectionProbe.y * 0.5 + 0.5) * height, halfHeight, Math.max(halfHeight, height - halfHeight))
      element.style.left = `${left.toFixed(1)}px`
      element.style.top = `${top.toFixed(1)}px`
    }

    this.labelLayer.classList.toggle('is-compact', width < 760 || height < 460)
    this.camera.updateMatrixWorld()
    for (const [clanId, label] of this.territoryLabels) {
      const layout = TERRITORY_LAYOUT[clanId]
      place(label, layout.labelX, layout.labelZ)
    }
    for (const landmark of this.landmarkLabels) {
      place(landmark.element, landmark.x, landmark.z)
    }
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
      new PlaneGeometry(1200, 1200),
      new MeshStandardMaterial({
        color: 0x32453b,
        roughness: 1,
        metalness: 0,
      }),
    )
    backdrop.rotation.x = -Math.PI / 2
    backdrop.position.y = -1.2

    this.scene.add(backdrop)
  }

  private addLandmass(): void {
    const land = new Mesh(
      createFlatShapeGeometry(LANDMASS_POINTS, 42),
      new MeshStandardMaterial({
        color: 0x6f845c,
        roughness: 0.94,
        metalness: 0.04,
      }),
    )
    land.position.y = 0

    const innerWash = new Mesh(
      FLAT_CIRCLE_GEOMETRY,
      new MeshBasicMaterial({
        color: 0xa3b270,
        transparent: true,
        opacity: 0.1,
        depthWrite: false,
      }),
    )
    innerWash.position.set(22, 0.06, 0)
    innerWash.scale.set(58, 1, 46)

    // SkyClan's gorge lies far from the forest: a separate, rockier landmass.
    const gorgeLand = new Mesh(
      createFlatShapeGeometry(GORGE_LANDMASS_POINTS, 32),
      new MeshStandardMaterial({
        color: 0x7d806a,
        roughness: 0.96,
        metalness: 0.03,
      }),
    )
    gorgeLand.position.y = 0

    this.scene.add(land, innerWash, gorgeLand)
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

    const river = new Mesh(createRibbonGeometry(RIVER_POINTS, 2.6, 4.6, 56), deepWaterMaterial)
    river.position.y = MAP_WATER_Y

    const gorgeStream = new Mesh(createRibbonGeometry(GORGE_STREAM_POINTS, 1.2, 1.8, 30), shallowWaterMaterial)
    gorgeStream.position.y = MAP_WATER_Y + 0.02

    const thunderpath = new Mesh(
      createRibbonGeometry(THUNDERPATH_POINTS, 1.5, 1.5, 48),
      new MeshStandardMaterial({ color: 0x34383a, roughness: 0.9, metalness: 0.02 }),
    )
    thunderpath.position.y = MAP_WATER_Y + 0.01

    this.animatedWaterMaterials.push(deepWaterMaterial, shallowWaterMaterial)

    this.scene.add(river, gorgeStream, thunderpath)
  }

  private addTerritories(): void {
    for (const clanId of CLAN_ORDER) {
      const clan = CLANS[clanId]
      const style = TERRITORY_STYLES[clanId]
      const points = buildOrganicTerritoryPoints(clanId)
      this.territoryHitAreas.set(clanId, buildTerritoryHitPoints(clanId))
      const geometry = createFlatShapeGeometry(points, 32)

      const fillMaterial = new MeshStandardMaterial({
        color: clan.map.color,
        transparent: true,
        opacity: style.baseOpacity,
        roughness: 0.88,
        metalness: 0.04,
        emissive: clan.map.color,
        emissiveIntensity: 0.08,
      })
      // Geometry is authored around the territory centre so the glow and shadow scale in place
      // instead of sliding away from the world origin.
      const layout = TERRITORY_LAYOUT[clanId]
      geometry.translate(-layout.centerX, 0, -layout.centerZ)
      const fill = new Mesh(geometry, fillMaterial)
      fill.position.set(layout.centerX, MAP_TERRITORY_Y, layout.centerZ)
      fill.renderOrder = 2

      const glowMaterial = new MeshBasicMaterial({
        color: clan.map.accentColor,
        transparent: true,
        opacity: style.baseGlowOpacity,
        depthWrite: false,
      })
      const glow = new Mesh(geometry, glowMaterial)
      glow.position.set(layout.centerX, MAP_GLOW_Y, layout.centerZ)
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
      shadow.position.set(layout.centerX, MAP_TERRITORY_Y - 0.06, layout.centerZ)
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
    const { thunder, shadow, wind, river, sky } = TERRITORY_LAYOUT
    this.addCanopyCluster(thunder.centerX, thunder.centerZ, 15, 19, 0x4b6a3a, 1.9)
    this.addCanopyCluster(shadow.centerX, shadow.centerZ, 12, 15, 0x39463c, 1.5)
    this.addMoorCluster(wind.centerX, wind.centerZ, 18, 20, 0xc4bb71)
    this.addReedCluster(river.centerX, river.centerZ, 19, 15, 0x8fb48b)
    this.addCanopyCluster(sky.centerX, sky.centerZ, 5, 9, 0x4d5d44, 0.9)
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
      patch.position.set(centerX + Math.cos(angle) * radius, 0.26, centerZ + Math.sin(angle) * radius)
      const scale = 0.8 + ((Math.cos(index * 1.57) + 1) * 0.5) * 1.6
      patch.scale.set(scale * 0.72, 1, scale * 1.2)
      this.scene.add(patch)
    }
  }

  private addAmbientMotionLayers(): void {
    this.addAmbientMist(-10, -34, 26, 12, 0xdce6d2, 0.05, 2.4, 1.3, 0.1, 0.035, 0.7)
    this.addAmbientMist(48, 34, 24, 12, 0xe3ebdb, 0.05, 2.3, 1.5, 0.09, 0.035, 1.4)
    this.addAmbientMist(-80, -4, 14, 16, 0xf1f3e4, 0.06, 1.4, 1.1, 0.08, 0.03, 2.2)

    this.addAmbientGlint(-30, 4.4, 5.2, 1.3, 0xb8edf6, 0.18, 0.9, 0.5, 0.06, 0.08, 0.4)
    this.addAmbientGlint(4, 8.6, 5.6, 1.4, 0xc8f6ff, 0.16, 0.9, 0.5, 0.05, 0.09, 1.2)
    this.addAmbientGlint(20.4, 34, 1.6, 5.4, 0xd9fbff, 0.18, 0.4, 1.2, 0.05, 0.08, 1.8)
  }

  private addLandmarks(): void {
    this.addFourtrees(FOURTREES_POSITION.x, FOURTREES_POSITION.y)
    this.addRockCluster(SUNNINGROCKS_POSITION.x, SUNNINGROCKS_POSITION.y, 0xb6a27a, 5, 3.4, 0.62)
    this.addRockCluster(HIGHSTONES_POSITION.x, HIGHSTONES_POSITION.y, 0xbdb9a9, 5, 5, 0.8)
    this.addRockCluster(TWOLEGPLACE_POSITION.x, TWOLEGPLACE_POSITION.y, 0xb27f62, 6, 5.5, 0.9)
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
    const layout = TERRITORY_LAYOUT[clanId]
    const position = projectClanLocalPoint(clanId, localX, localZ)
    const ellipse = new Mesh(
      FLAT_CIRCLE_GEOMETRY,
      new MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
      }),
    )
    // Map headings turn +x toward +z, which is a negative rotation about world Y.
    ellipse.rotation.y = -(layout.rotation + rotationOffset)
    ellipse.position.set(position.x, y, position.y)
    ellipse.scale.set(scaleX * layout.radiusX, 1, scaleZ * layout.radiusZ)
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
    const layout = TERRITORY_LAYOUT[clanId]
    const position = projectClanLocalPoint(clanId, localX, localZ)
    const geometry = shape === 'angular' ? ANGULAR_CROWN_GEOMETRY : FOREST_CANOPY_GEOMETRY
    const crown = new Mesh(
      geometry,
      new MeshStandardMaterial({
        color,
        roughness: 0.92,
        metalness: 0.02,
      }),
    )
    crown.position.set(position.x, y, position.y)
    crown.rotation.y = -(layout.rotation + rotationOffset)
    crown.scale.set(scaleX * layout.radiusX, heightScale, scaleZ * layout.radiusZ * (shape === 'droop' ? 1.14 : 1))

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
      [-2.4, -2.1],
      [2.3, -2.3],
      [-2.2, 2.2],
      [2.1, 2.4],
    ]

    for (const [offsetX, offsetZ] of trunkOffsets) {
      const canopy = new Mesh(FOREST_CANOPY_GEOMETRY, canopyMaterial)
      canopy.position.set(centerX + offsetX, 1.6, centerZ + offsetZ)
      canopy.scale.set(2.1, 1.9, 2.1)
      group.add(canopy)
    }

    group.position.y = 0.18
    this.scene.add(group)
  }

  private addRockCluster(centerX: number, centerZ: number, color: number, count: number, spread: number, sizeScale = 1): void {
    const material = new MeshStandardMaterial({
      color,
      roughness: 0.94,
      metalness: 0.02,
    })

    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2 + 0.45
      const radius = spread * (0.28 + ((Math.cos(index * 1.27) + 1) * 0.5) * 0.6)
      const rock = new Mesh(ANGULAR_CROWN_GEOMETRY, material)
      rock.position.set(centerX + Math.cos(angle) * radius, 0.9, centerZ + Math.sin(angle) * radius)
      rock.scale.set((2.2 + index * 0.15) * sizeScale, 1.2 + (index % 3) * 0.42, (1.8 + ((index + 1) % 2) * 0.6) * sizeScale)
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

      const layout = TERRITORY_LAYOUT[clanId]
      const deltaX = point.x - layout.centerX
      const deltaZ = point.y - layout.centerZ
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
    for (const [labelClanId, label] of this.territoryLabels) {
      label.classList.toggle('is-hovered', labelClanId === clanId)
    }
    this.callbacks.onHover(clanId)
  }

  private readonly handleResize = (): void => {
    if (this.disposed) {
      return
    }

    const width = this.root.clientWidth
    const height = this.root.clientHeight
    if (width < 2 || height < 2) {
      // Hidden (display: none) while a camp is open; keep the last good size.
      return
    }

    const aspect = width / height
    // Contain-fit: every territory stays on screen at any aspect ratio, wide or tall.
    const halfHeight = Math.max(MAP_CONTENT_HALF_HEIGHT, MAP_CONTENT_HALF_WIDTH / aspect)

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(width, height, false)
    this.camera.left = -halfHeight * aspect
    this.camera.right = halfHeight * aspect
    this.camera.top = halfHeight
    this.camera.bottom = -halfHeight
    this.camera.updateProjectionMatrix()
    this.positionLabels(width, height)
    if (this.paused) {
      return
    }
    this.renderer.render(this.scene, this.camera)
  }

  private readonly animate = (): void => {
    if (this.disposed) {
      return
    }

    this.animationFrameHandle = requestAnimationFrame(this.animate)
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
    const hoveredVisualClanId = this.hoveredClanId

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