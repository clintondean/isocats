import './style.css'
import { CLANS, TERRITORIES_DOCUMENT_TITLE, getClanLaunchPresentation, isClanLaunchable, type ClanId } from './data/clans'

interface PausableController {
  setPaused(paused: boolean): void
}

interface DisposableController extends PausableController {
  dispose?(): void
  saveProgress?(): { ok: boolean; message: string }
}

interface ClanMapController extends PausableController {
  setActiveClan?(clanId: ClanId | null): void
}

type MapTone = 'default' | 'ready' | 'warning'

interface MapStatusState {
  title: string
  body: string
  chipLabel: string
  tone: MapTone
  accentColor: string
}

type ClanLaunchMode = 'new' | 'continue'

interface SavedClanSummary {
  savedAt: number
  currentMoon: number
  currentSeason: string
  timeOfDay: number
}

/**
 * A launch that needs the player's confirmation before it happens:
 * - `resume`: this clan's camp is still open (paused) behind the map.
 * - `saved`: a browser save exists for this clan.
 * - `fresh`: no save exists, but another clan's camp is open and would be closed.
 */
interface PendingLaunchChoice {
  kind: 'resume' | 'saved' | 'fresh'
  clanId: ClanId
  summary: SavedClanSummary | null
}

interface LaunchClanOptions {
  launchMode?: ClanLaunchMode
  launchNotice?: string
  loadingBodyOverride?: string
}

const DEFAULT_MAP_STATUS: MapStatusState = {
  title: 'The Territories',
  body: 'Hover a clan territory to inspect it, then click it (or its name) to enter that camp.',
  chipLabel: 'Hover a territory',
  tone: 'default',
  accentColor: '#d9c98f',
}

const formatTimeOfDayLabel = (hours: number): string => {
  const wholeHours = Math.floor(hours)
  const minutes = Math.floor((hours - wholeHours) * 60)
  const suffix = wholeHours < 5 ? 'night' : wholeHours < 8 ? 'dawn' : wholeHours < 17 ? 'day' : wholeHours < 20 ? 'dusk' : 'night'
  return `${wholeHours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')} (${suffix})`
}

const formatSeasonLabel = (value: string): string => {
  return value
    .replaceAll('-', ' ')
    .replace(/(^|\s)\w/g, (letter) => letter.toUpperCase())
}

const formatMoonLabel = (currentMoon: number): string => {
  return `Moon ${Math.max(1, Math.floor(currentMoon))}`
}

const formatSavedAtLabel = (savedAt: number): string => {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(savedAt))
  } catch {
    return new Date(savedAt).toLocaleString()
  }
}

const createHoverStatus = (clanId: ClanId): MapStatusState => {
  const clan = CLANS[clanId]
  const body = isClanLaunchable(clanId)
    ? `${clan.terrain}. ${clan.detail} Click to enter ${getClanLaunchPresentation(clanId).campLabel}.`
    : `${clan.terrain}. ${clan.detail} This territory is visible on the overworld map but not playable yet.`

  return {
    title: clan.name,
    body,
    chipLabel: `${clan.name} • ${clan.availableLabel}`,
    tone: isClanLaunchable(clanId) ? 'ready' : 'default',
    accentColor: clan.map.accentColor,
  }
}

const createLaunchingStatus = (clanId: ClanId): MapStatusState => ({
  title: CLANS[clanId].name,
  body: `Launching ${getClanLaunchPresentation(clanId).campLabel}...`,
  chipLabel: `Launching ${CLANS[clanId].name}`,
  tone: 'ready',
  accentColor: CLANS[clanId].map.accentColor,
})

const createUnavailableStatus = (clanId: ClanId): MapStatusState => ({
  title: CLANS[clanId].name,
  body: `${CLANS[clanId].detail} ${CLANS[clanId].name} is visible on the overworld map, but not playable in this build.`,
  chipLabel: `${CLANS[clanId].name} • ${CLANS[clanId].availableLabel}`,
  tone: 'warning',
  accentColor: CLANS[clanId].map.accentColor,
})

const createPausedStatus = (clanId: ClanId): MapStatusState => ({
  title: 'World Map',
  body: `${CLANS[clanId].name}'s camp is paused behind the map. Click ${CLANS[clanId].name} to go back to it, or pick another clan to switch camps.`,
  chipLabel: `${CLANS[clanId].name} paused`,
  tone: isClanLaunchable(clanId) ? 'ready' : 'default',
  accentColor: CLANS[clanId].map.accentColor,
})

const createChoiceStatus = (choice: PendingLaunchChoice): MapStatusState => {
  const clan = CLANS[choice.clanId]
  const body =
    choice.kind === 'resume'
      ? `${clan.name}'s camp is still open. Choose how to go back in.`
      : choice.kind === 'saved' && choice.summary
        ? `A saved camp from ${formatSavedAtLabel(choice.summary.savedAt)} is ready: ${formatMoonLabel(choice.summary.currentMoon)}, ${formatSeasonLabel(choice.summary.currentSeason)}.`
        : `${clan.terrain}. ${clan.detail}`

  return {
    title: clan.name,
    body,
    chipLabel: choice.kind === 'resume' ? `${clan.name} paused` : choice.kind === 'saved' ? `${clan.name} save found` : `${clan.name} • ${clan.availableLabel}`,
    tone: 'ready',
    accentColor: clan.map.accentColor,
  }
}

const renderAppShell = (): string => {
  return `
    <div class="app-shell">
      <section class="world-map-screen" data-world-map>
        <div class="world-map-shell">
          <header class="world-map-header">
            <div>
              <div class="eyebrow">The Clan territories</div>
              <h1>Choose a Clan</h1>
            </div>
            <p>The forest territories, seen from above with north at the top. Pick a Clan to walk into its camp. You can come back to this map at any time from the in-camp Menu.</p>
          </header>
          <div class="world-map-layout">
            <section class="world-map-stage" aria-label="Clan territory map">
              <div class="world-map-canvas" data-world-map-canvas></div>
              <div class="world-map-overlay">
                <div class="world-map-chip-row">
                  <div class="map-float-chip">North ↑</div>
                  <div class="map-float-chip map-float-chip-accent" data-map-chip>Hover a territory</div>
                </div>
              </div>
            </section>
            <aside class="world-map-info-stack">
              <section class="map-card map-status" data-map-status-card data-tone="default" aria-live="polite">
                <div class="eyebrow">Selection</div>
                <h2 data-map-status-title>The Territories</h2>
                <p data-map-status-body>Hover a territory to learn about its Clan. Click one to enter its camp.</p>
              </section>
              <section class="map-card map-launch-choice hidden" data-launch-choice-card>
                <div class="eyebrow" data-launch-choice-eyebrow>Saved Clan</div>
                <h2 data-launch-choice-title>Continue this clan?</h2>
                <p data-launch-choice-body>A previous camp save is available in this browser.</p>
                <div class="map-launch-note hidden" data-launch-choice-note>
                  <p data-launch-choice-note-body></p>
                  <button type="button" class="launch-choice-button" data-launch-save-open>Save first</button>
                </div>
                <div class="map-launch-actions">
                  <button type="button" class="launch-choice-button launch-choice-button-primary" data-launch-continue>Continue Save</button>
                  <button type="button" class="launch-choice-button" data-launch-restart>Restart Clan</button>
                  <button type="button" class="launch-choice-button launch-choice-button-ghost" data-launch-cancel>Cancel</button>
                </div>
              </section>
            </aside>
          </div>
        </div>
      </section>
      <section class="clan-screen hidden" data-clan-screen>
        <div class="clan-game-root" data-clan-root></div>
        <div class="clan-loading" data-clan-loading>
          <div class="clan-loading-card">
            <div class="eyebrow">Launching</div>
            <h2 data-clan-loading-title>Camp View</h2>
            <p data-clan-loading-body>Preparing the active clan.</p>
          </div>
        </div>
      </section>
    </div>
  `
}

const app = document.querySelector<HTMLDivElement>('#app')

if (!app) {
  throw new Error('Unable to find the root application element.')
}

app.innerHTML = renderAppShell()

const mustFind = <T extends Element>(selector: string): T => {
  const element = app.querySelector<T>(selector)
  if (!element) {
    throw new Error(`Unable to find required element: ${selector}`)
  }
  return element
}

const worldMapScreen = mustFind<HTMLElement>('[data-world-map]')
const clanScreen = mustFind<HTMLElement>('[data-clan-screen]')
const clanRoot = mustFind<HTMLElement>('[data-clan-root]')
const worldMapCanvas = mustFind<HTMLElement>('[data-world-map-canvas]')
const mapStatusCard = mustFind<HTMLElement>('[data-map-status-card]')
const mapStatusTitle = mustFind<HTMLElement>('[data-map-status-title]')
const mapStatusBody = mustFind<HTMLElement>('[data-map-status-body]')
const mapChip = mustFind<HTMLElement>('[data-map-chip]')
const launchChoiceCard = mustFind<HTMLElement>('[data-launch-choice-card]')
const launchChoiceEyebrow = mustFind<HTMLElement>('[data-launch-choice-eyebrow]')
const launchChoiceNote = mustFind<HTMLElement>('[data-launch-choice-note]')
const launchChoiceNoteBody = mustFind<HTMLElement>('[data-launch-choice-note-body]')
const saveOpenCampButton = mustFind<HTMLButtonElement>('[data-launch-save-open]')
const launchChoiceTitle = mustFind<HTMLElement>('[data-launch-choice-title]')
const launchChoiceBody = mustFind<HTMLElement>('[data-launch-choice-body]')
const continueLaunchButton = mustFind<HTMLButtonElement>('[data-launch-continue]')
const restartLaunchButton = mustFind<HTMLButtonElement>('[data-launch-restart]')
const cancelLaunchButton = mustFind<HTMLButtonElement>('[data-launch-cancel]')
const clanLoading = mustFind<HTMLElement>('[data-clan-loading]')
const clanLoadingTitle = mustFind<HTMLElement>('[data-clan-loading-title]')
const clanLoadingBody = mustFind<HTMLElement>('[data-clan-loading-body]')

let activeScreen: 'map' | 'clan' = 'map'
let hoveredClanId: ClanId | null = null
let mapStatusOverride: MapStatusState | null = null
let pendingLaunchChoice: PendingLaunchChoice | null = null
let activeClanGame: DisposableController | null = null
let activeClanGameId: ClanId | null = null
let activeClanGamePromise: Promise<DisposableController> | null = null
let clanSelectionMap: ClanMapController | null = null
let clanSelectionMapPromise: Promise<ClanMapController> | null = null
let launchInFlight = false

const setDocumentTitle = (title = TERRITORIES_DOCUMENT_TITLE): void => {
  document.title = title
}

const setActiveScreen = (screen: 'map' | 'clan'): void => {
  activeScreen = screen
  worldMapScreen.classList.toggle('hidden', screen !== 'map')
  clanScreen.classList.toggle('hidden', screen !== 'clan')
  clanSelectionMap?.setPaused(screen !== 'map')
}

const applyMapStatus = (status: MapStatusState): void => {
  mapStatusCard.dataset.tone = status.tone
  mapStatusCard.style.setProperty('--map-accent', status.accentColor)
  mapChip.style.setProperty('--map-chip-accent', status.accentColor)
  mapStatusTitle.textContent = status.title
  mapStatusBody.textContent = status.body
  mapChip.textContent = status.chipLabel
}

const renderMapStatus = (): void => {
  if (mapStatusOverride) {
    applyMapStatus(mapStatusOverride)
    return
  }

  if (hoveredClanId) {
    applyMapStatus(createHoverStatus(hoveredClanId))
    return
  }

  applyMapStatus(DEFAULT_MAP_STATUS)
}

const setMapStatusOverride = (status: MapStatusState | null): void => {
  mapStatusOverride = status
  renderMapStatus()
}

const setPendingLaunchChoice = (choice: PendingLaunchChoice | null): void => {
  pendingLaunchChoice = choice
  launchChoiceCard.classList.toggle('hidden', !choice)

  if (!choice) {
    return
  }

  const clan = CLANS[choice.clanId]
  const openClanId = activeClanGameId && activeClanGameId !== choice.clanId ? activeClanGameId : null

  if (choice.kind === 'resume') {
    launchChoiceEyebrow.textContent = 'Camp still open'
    launchChoiceTitle.textContent = `Return to ${clan.name}?`
    launchChoiceBody.textContent = `${clan.name}'s camp is paused exactly as you left it. Resume it, or abandon it and restart ${clan.name} with a fresh camp (this also clears its browser save).`
    continueLaunchButton.textContent = `Resume ${clan.name}`
    restartLaunchButton.textContent = `Restart ${clan.name}`
    restartLaunchButton.classList.remove('hidden')
  } else if (choice.kind === 'saved' && choice.summary) {
    launchChoiceEyebrow.textContent = 'Saved clan'
    launchChoiceTitle.textContent = `Continue ${clan.name}?`
    launchChoiceBody.textContent = `Saved ${formatSavedAtLabel(choice.summary.savedAt)} during ${formatMoonLabel(choice.summary.currentMoon)} in ${formatSeasonLabel(choice.summary.currentSeason)} at ${formatTimeOfDayLabel(choice.summary.timeOfDay)}. Continue from that save or clear it and restart ${clan.name}.`
    continueLaunchButton.textContent = `Continue ${clan.name}`
    restartLaunchButton.textContent = `Restart ${clan.name}`
    restartLaunchButton.classList.remove('hidden')
  } else {
    launchChoiceEyebrow.textContent = 'Switch camps'
    launchChoiceTitle.textContent = `Enter ${clan.name}?`
    launchChoiceBody.textContent = `Start a fresh ${clan.name} camp.`
    continueLaunchButton.textContent = `Start ${clan.name}`
    restartLaunchButton.classList.add('hidden')
  }

  launchChoiceNote.classList.toggle('hidden', !openClanId)
  if (openClanId) {
    launchChoiceNoteBody.textContent = `${CLANS[openClanId].name}'s camp is still open. Switching closes it, and anything not saved there is lost.`
    saveOpenCampButton.textContent = `Save ${CLANS[openClanId].name} first`
    saveOpenCampButton.disabled = false
  }
}

const handleMapHover = (clanId: ClanId | null): void => {
  if (hoveredClanId === clanId) {
    return
  }

  hoveredClanId = clanId
  // Keep a pending continue/restart question on screen while the pointer wanders.
  if (!pendingLaunchChoice) {
    mapStatusOverride = null
  }
  renderMapStatus()
}

const showLaunchError = (clanId: ClanId, verb: string, error: unknown): void => {
  const clan = CLANS[clanId]
  const message = error instanceof Error ? error.message : 'Unknown error.'
  setPendingLaunchChoice(null)
  setMapStatusOverride({
    title: clan.name,
    body: `Could not ${verb} ${clan.name}. ${message}`,
    chipLabel: `${clan.name} unavailable`,
    tone: 'warning',
    accentColor: clan.map.accentColor,
  })
}

const handleMapSelect = (clanId: ClanId): void => {
  const clan = CLANS[clanId]
  if (!clan || launchInFlight || activeScreen !== 'map') {
    return
  }

  if (!isClanLaunchable(clanId)) {
    setPendingLaunchChoice(null)
    setMapStatusOverride(createUnavailableStatus(clanId))
    return
  }

  // The camp for this clan is still alive behind the map: never silently replace it.
  if (activeClanGame && activeClanGameId === clanId) {
    const choice: PendingLaunchChoice = { kind: 'resume', clanId, summary: null }
    setPendingLaunchChoice(choice)
    setMapStatusOverride(createChoiceStatus(choice))
    return
  }

  void (async () => {
    try {
      const { Simulation } = await import('./sim/simulation')
      const saveInfo = Simulation.getSavedClanStateInfo(clanId)

      if (saveInfo.status === 'available' && saveInfo.summary) {
        const choice: PendingLaunchChoice = { kind: 'saved', clanId, summary: saveInfo.summary }
        setPendingLaunchChoice(choice)
        setMapStatusOverride(createChoiceStatus(choice))
        return
      }

      if (saveInfo.status === 'invalid') {
        // Unreadable or incompatible data can never be continued; drop it before any launch path.
        Simulation.clearSavedClanState(clanId, true)
      }

      // Another clan's camp is open: confirm before closing it for a fresh camp.
      if (activeClanGameId && activeClanGameId !== clanId) {
        const choice: PendingLaunchChoice = { kind: 'fresh', clanId, summary: null }
        setPendingLaunchChoice(choice)
        setMapStatusOverride(createChoiceStatus(choice))
        return
      }

      setPendingLaunchChoice(null)
      if (saveInfo.status === 'invalid') {
        Simulation.clearSavedClanState(clanId, true)
        await launchClan(clanId, {
          launchMode: 'new',
          launchNotice: `${clan.name} save data was incompatible and was cleared.`,
          loadingBodyOverride: 'Saved data was incompatible. Starting a fresh camp instead.',
        })
        return
      }

      await launchClan(clanId, { launchMode: 'new' })
    } catch (error) {
      showLaunchError(clanId, 'prepare', error)
    }
  })()
}

const setClanLoading = (loading: boolean, clanId: ClanId, loadingBodyOverride?: string): void => {
  const presentation = getClanLaunchPresentation(clanId)
  clanLoadingTitle.textContent = presentation.loadingTitle
  clanLoadingBody.textContent = loadingBodyOverride ?? presentation.loadingBody
  clanLoading.classList.toggle('hidden', !loading)
}

const loadLatestSavedClan = async (clanId: ClanId): Promise<void> => {
  if (launchInFlight) {
    return
  }

  await disposeActiveClanGame()
  await launchClan(clanId, {
    launchMode: 'continue',
    launchNotice: `Loaded ${CLANS[clanId].name}'s saved camp.`,
    loadingBodyOverride: `Loading the latest saved ${CLANS[clanId].name} camp from this browser.`,
  })
}

const ensureClanSelectionMap = async (): Promise<ClanMapController> => {
  if (clanSelectionMap) {
    return clanSelectionMap
  }

  if (!clanSelectionMapPromise) {
    clanSelectionMapPromise = import('./ui/clanSelectionMap').then(({ ClanSelectionMap }) => {
      const map = new ClanSelectionMap(worldMapCanvas, {
        onHover: handleMapHover,
        onSelect: handleMapSelect,
      })

      clanSelectionMap = map
      map.setActiveClan(activeClanGameId)
      if (activeScreen !== 'map') {
        map.setPaused(true)
      }
      return map
    })
  }

  return clanSelectionMapPromise
}

const disposeActiveClanGame = async (): Promise<void> => {
  if (activeClanGamePromise && !activeClanGame) {
    try {
      activeClanGame = await activeClanGamePromise
    } catch {
      activeClanGamePromise = null
      activeClanGameId = null
    }
  }

  try {
    activeClanGame?.setPaused(true)
    activeClanGame?.dispose?.()
  } catch (error) {
    // A failed teardown must not block the next launch.
    console.error('Failed to dispose the previous clan camp cleanly.', error)
  }
  activeClanGame = null
  activeClanGamePromise = null
  activeClanGameId = null
  clanRoot.innerHTML = ''
  clanSelectionMap?.setActiveClan?.(null)
}

const ensureClanGame = async (clanId: ClanId, options: Required<Pick<LaunchClanOptions, 'launchMode'>> & Pick<LaunchClanOptions, 'launchNotice'>): Promise<DisposableController> => {
  if (activeClanGame) {
    if (activeClanGameId !== clanId) {
      throw new Error(`Tried to reuse the active clan runtime for ${CLANS[clanId].name} without clearing the old camp first.`)
    }
    return activeClanGame
  }

  if (activeClanGamePromise) {
    if (activeClanGameId !== clanId) {
      throw new Error(`Tried to reuse the active clan load for ${CLANS[clanId].name} without clearing the old camp first.`)
    }
    return activeClanGamePromise
  }

  activeClanGameId = clanId
  activeClanGamePromise = import('./engine/game')
    .then(({ IsoCatsGame }) => {
      const game = new IsoCatsGame(clanRoot, clanId, {
        launchMode: options.launchMode,
        launchNotice: options.launchNotice,
        onReturnToWorldMap: () => {
          returnToWorldMap()
        },
        onLoadLatestSave: async () => {
          await loadLatestSavedClan(clanId)
        },
      })
      activeClanGame = game
      if (activeScreen !== 'clan') {
        game.setPaused(true)
      }
      return game
    })
    .catch((error) => {
      activeClanGamePromise = null
      activeClanGameId = null
      throw error
    })

  return activeClanGamePromise
}

const launchClan = async (clanId: ClanId, options: LaunchClanOptions = {}): Promise<void> => {
  if (launchInFlight) {
    return
  }

  launchInFlight = true
  try {
    await runClanLaunch(clanId, options)
  } finally {
    launchInFlight = false
  }
}

const runClanLaunch = async (clanId: ClanId, options: LaunchClanOptions): Promise<void> => {
  const launchMode = options.launchMode ?? 'new'
  setPendingLaunchChoice(null)

  if (activeClanGameId && (activeClanGameId !== clanId || launchMode === 'new')) {
    await disposeActiveClanGame()
  }

  setMapStatusOverride(createLaunchingStatus(clanId))
  setActiveScreen('clan')
  setClanLoading(true, clanId, options.loadingBodyOverride)
  setDocumentTitle(getClanLaunchPresentation(clanId).documentTitle)

  try {
    const game = await ensureClanGame(clanId, {
      launchMode,
      launchNotice: options.launchNotice,
    })

    if (activeScreen !== 'clan') {
      game.setPaused(true)
      setClanLoading(false, clanId)
      return
    }

    setClanLoading(false, clanId)
    game.setPaused(false)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown loading error.'
    console.error(`Failed to launch ${CLANS[clanId].name}.`, error)
    // A camp that failed half-way through construction must not linger behind the map.
    activeClanGame = null
    activeClanGamePromise = null
    activeClanGameId = null
    clanRoot.innerHTML = ''
    clanSelectionMap?.setActiveClan?.(null)
    setClanLoading(false, clanId)
    setActiveScreen('map')
    setDocumentTitle()
    setMapStatusOverride({
      title: CLANS[clanId].name,
      body: `Failed to launch ${CLANS[clanId].name}. ${message}`,
      chipLabel: `${CLANS[clanId].name} unavailable`,
      tone: 'warning',
      accentColor: CLANS[clanId].map.accentColor,
    })
  }
}

const returnToWorldMap = (): void => {
  activeClanGame?.setPaused(true)
  hoveredClanId = null
  setPendingLaunchChoice(null)
  setActiveScreen('map')
  setDocumentTitle()

  clanSelectionMap?.setActiveClan?.(activeClanGameId)

  if (!activeClanGameId) {
    setMapStatusOverride(null)
    return
  }

  setMapStatusOverride(createPausedStatus(activeClanGameId))
}

continueLaunchButton.addEventListener('click', () => {
  if (!pendingLaunchChoice) {
    return
  }

  const choice = pendingLaunchChoice
  const clan = CLANS[choice.clanId]
  if (choice.kind === 'resume') {
    // Reuses the live runtime; nothing is reloaded.
    void launchClan(choice.clanId, { launchMode: 'continue' })
    return
  }

  if (choice.kind === 'fresh') {
    void launchClan(choice.clanId, { launchMode: 'new' })
    return
  }

  void launchClan(choice.clanId, {
    launchMode: 'continue',
    launchNotice: `Loaded ${clan.name}'s saved camp.`,
  })
})

restartLaunchButton.addEventListener('click', () => {
  if (!pendingLaunchChoice || launchInFlight) {
    return
  }

  const choice = pendingLaunchChoice
  void (async () => {
    try {
      const { Simulation } = await import('./sim/simulation')
      Simulation.clearSavedClanState(choice.clanId, true)
      await launchClan(choice.clanId, {
        launchMode: 'new',
        launchNotice: `Started a fresh ${CLANS[choice.clanId].name} camp. Previous save cleared.`,
      })
    } catch (error) {
      showLaunchError(choice.clanId, 'restart', error)
    }
  })()
})

saveOpenCampButton.addEventListener('click', () => {
  if (!activeClanGame || !activeClanGameId) {
    return
  }

  const openClan = CLANS[activeClanGameId]
  let result: { ok: boolean; message: string }
  try {
    result = activeClanGame.saveProgress?.() ?? { ok: false, message: `${openClan.name} cannot be saved from the map.` }
  } catch (error) {
    result = { ok: false, message: error instanceof Error ? error.message : `${openClan.name} could not be saved.` }
  }

  launchChoiceNoteBody.textContent = result.ok
    ? `${openClan.name}'s camp was saved to this browser. It is safe to switch.`
    : `${result.message} Switching will lose unsaved ${openClan.name} progress.`
  saveOpenCampButton.disabled = result.ok
  if (result.ok) {
    saveOpenCampButton.textContent = `${openClan.name} saved`
  }
})

cancelLaunchButton.addEventListener('click', () => {
  setPendingLaunchChoice(null)
  setMapStatusOverride(activeClanGameId ? createPausedStatus(activeClanGameId) : null)
})

if (import.meta.env.DEV) {
  // Dev-only inspection hook for browser smoke checks; never present in production builds.
  Object.defineProperty(window, '__isoCats', {
    configurable: true,
    value: {
      get game() {
        return activeClanGame
      },
      get map() {
        return clanSelectionMap
      },
      get activeClanId() {
        return activeClanGameId
      },
    },
  })
}

renderMapStatus()
setDocumentTitle()

void ensureClanSelectionMap().catch((error) => {
  const message = error instanceof Error ? error.message : 'Unknown map loading error.'
  setMapStatusOverride({
    title: 'World Map',
    body: `Failed to load the overworld map. ${message}`,
    chipLabel: 'Map unavailable',
    tone: 'warning',
    accentColor: DEFAULT_MAP_STATUS.accentColor,
  })
})

