import './style.css'
import { CLANS, TERRITORIES_DOCUMENT_TITLE, getClanLaunchPresentation, isClanLaunchable, type ClanId } from './data/clans'

interface PausableController {
  setPaused(paused: boolean): void
}

interface DisposableController extends PausableController {
  dispose?(): void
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

interface PendingLaunchChoice {
  clanId: ClanId
  summary: {
    savedAt: number
    currentMoon: number
    currentSeason: string
    timeOfDay: number
  }
}

interface LaunchClanOptions {
  launchMode?: ClanLaunchMode
  launchNotice?: string
  loadingBodyOverride?: string
}

const DEFAULT_MAP_STATUS: MapStatusState = {
  title: 'The Territories',
  body: 'Hover a clan territory to inspect it. Click any playable clan to launch or switch camps.',
  chipLabel: 'Hover a territory',
  tone: 'default',
  accentColor: '#d9c98f',
}

const formatTimeOfDayLabel = (hours: number): string => {
  const wholeHours = Math.floor(hours)
  const minutes = Math.floor((hours - wholeHours) * 60)
  const suffix = wholeHours >= 12 ? 'night' : wholeHours >= 6 ? 'day' : 'pre-dawn'
  return `${wholeHours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')} ${suffix}`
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
  body: `${CLANS[clanId].name} is paused. Hover a territory to inspect it or click a playable clan to continue or switch camps.`,
  chipLabel: `${CLANS[clanId].name} paused`,
  tone: isClanLaunchable(clanId) ? 'ready' : 'default',
  accentColor: CLANS[clanId].map.accentColor,
})

const createSavedLaunchStatus = (choice: PendingLaunchChoice): MapStatusState => ({
  title: CLANS[choice.clanId].name,
  body: `A saved camp from ${formatSavedAtLabel(choice.summary.savedAt)} is ready. Resume from ${formatMoonLabel(choice.summary.currentMoon)} during ${formatSeasonLabel(choice.summary.currentSeason)}, or restart this clan with a fresh camp.`,
  chipLabel: `${CLANS[choice.clanId].name} save found`,
  tone: 'ready',
  accentColor: CLANS[choice.clanId].map.accentColor,
})

const renderAppShell = (): string => {
  return `
    <div class="app-shell">
      <section class="world-map-screen" data-world-map>
        <div class="world-map-shell">
          <header class="world-map-header">
            <div>
              <div class="eyebrow">Warrior Cats Lands</div>
              <h1>Choose A Clan</h1>
            </div>
            <p>A fixed birds-eye map of the territories. Hover a clan area to highlight it, then click to enter a playable camp. Returning to the map lets you relaunch the same camp or switch to another clan.</p>
          </header>
          <div class="world-map-layout">
            <section class="world-map-stage" aria-label="3D clan territory map">
              <div class="world-map-canvas" data-world-map-canvas></div>
              <div class="world-map-overlay">
                <div class="world-map-chip-row">
                  <div class="map-float-chip">Fixed Aerial View</div>
                  <div class="map-float-chip map-float-chip-accent" data-map-chip>Hover a territory</div>
                </div>
                <div class="world-map-info-stack">
                  <section class="map-card map-status" data-map-status-card data-tone="default" aria-live="polite">
                    <div class="eyebrow">Selection</div>
                    <h2 data-map-status-title>The Territories</h2>
                    <p data-map-status-body>Hover a clan territory to inspect it. Click a playable clan to launch its camp.</p>
                  </section>
                  <section class="map-card map-launch-choice hidden" data-launch-choice-card>
                    <div class="eyebrow">Saved Clan</div>
                    <h2 data-launch-choice-title>Continue this clan?</h2>
                    <p data-launch-choice-body>A previous camp save is available in this browser.</p>
                    <div class="map-launch-actions">
                      <button type="button" class="launch-choice-button launch-choice-button-primary" data-launch-continue>Continue Save</button>
                      <button type="button" class="launch-choice-button" data-launch-restart>Restart Clan</button>
                      <button type="button" class="launch-choice-button launch-choice-button-ghost" data-launch-cancel>Cancel</button>
                    </div>
                  </section>
                </div>
              </div>
            </section>
          </div>
        </div>
      </section>
      <section class="clan-screen hidden" data-clan-screen>
        <div class="clan-game-root" data-clan-root></div>
        <div class="clan-view-overlay">
          <div class="clan-view-chip" data-clan-label>Camp View</div>
        </div>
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
const launchChoiceTitle = mustFind<HTMLElement>('[data-launch-choice-title]')
const launchChoiceBody = mustFind<HTMLElement>('[data-launch-choice-body]')
const continueLaunchButton = mustFind<HTMLButtonElement>('[data-launch-continue]')
const restartLaunchButton = mustFind<HTMLButtonElement>('[data-launch-restart]')
const cancelLaunchButton = mustFind<HTMLButtonElement>('[data-launch-cancel]')
const clanLabel = mustFind<HTMLElement>('[data-clan-label]')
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
let clanSelectionMap: PausableController | null = null
let clanSelectionMapPromise: Promise<PausableController> | null = null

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
  launchChoiceTitle.textContent = `Continue ${clan.name}?`
  launchChoiceBody.textContent = `Saved ${formatSavedAtLabel(choice.summary.savedAt)} during ${formatMoonLabel(choice.summary.currentMoon)} in ${formatSeasonLabel(choice.summary.currentSeason)} at ${formatTimeOfDayLabel(choice.summary.timeOfDay)}. Continue from that save or clear it and restart ${clan.name}.`
  continueLaunchButton.textContent = `Continue ${clan.name}`
  restartLaunchButton.textContent = `Restart ${clan.name}`
}

const handleMapHover = (clanId: ClanId | null): void => {
  if (hoveredClanId === clanId) {
    return
  }

  hoveredClanId = clanId
  mapStatusOverride = null
  renderMapStatus()
}

const handleMapSelect = (clanId: ClanId): void => {
  const clan = CLANS[clanId]
  if (!clan) {
    return
  }

  if (!isClanLaunchable(clanId)) {
    setPendingLaunchChoice(null)
    setMapStatusOverride(createUnavailableStatus(clanId))
    return
  }

  void (async () => {
    try {
      const { Simulation } = await import('./sim/simulation')
      const saveInfo = Simulation.getSavedClanStateInfo(clanId)

      if (saveInfo.status === 'available' && saveInfo.summary) {
        const choice: PendingLaunchChoice = { clanId, summary: saveInfo.summary }
        setPendingLaunchChoice(choice)
        setMapStatusOverride(createSavedLaunchStatus(choice))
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
      const message = error instanceof Error ? error.message : 'Unknown launch preparation error.'
      setPendingLaunchChoice(null)
      setMapStatusOverride({
        title: clan.name,
        body: `Could not prepare ${clan.name}. ${message}`,
        chipLabel: `${clan.name} unavailable`,
        tone: 'warning',
        accentColor: clan.map.accentColor,
      })
    }
  })()
}

const setClanLoading = (loading: boolean, clanId: ClanId, loadingBodyOverride?: string): void => {
  const presentation = getClanLaunchPresentation(clanId)
  clanLabel.textContent = presentation.campLabel
  clanLoadingTitle.textContent = presentation.loadingTitle
  clanLoadingBody.textContent = loadingBodyOverride ?? presentation.loadingBody
  clanLoading.classList.toggle('hidden', !loading)
}

const loadLatestSavedClan = async (clanId: ClanId): Promise<void> => {
  await disposeActiveClanGame()
  await launchClan(clanId, {
    launchMode: 'continue',
    launchNotice: `Loaded ${CLANS[clanId].name}'s saved camp.`,
    loadingBodyOverride: `Loading the latest saved ${CLANS[clanId].name} camp from this browser.`,
  })
}

const ensureClanSelectionMap = async (): Promise<PausableController> => {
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

  activeClanGame?.setPaused(true)
  activeClanGame?.dispose?.()
  activeClanGame = null
  activeClanGamePromise = null
  activeClanGameId = null
  clanRoot.innerHTML = ''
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

  void launchClan(pendingLaunchChoice.clanId, {
    launchMode: 'continue',
    launchNotice: `Loaded ${CLANS[pendingLaunchChoice.clanId].name}'s saved camp.`,
  })
})

restartLaunchButton.addEventListener('click', () => {
  if (!pendingLaunchChoice) {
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
      const message = error instanceof Error ? error.message : 'Unknown restart error.'
      setPendingLaunchChoice(null)
      setMapStatusOverride({
        title: CLANS[choice.clanId].name,
        body: `Could not restart ${CLANS[choice.clanId].name}. ${message}`,
        chipLabel: `${CLANS[choice.clanId].name} unavailable`,
        tone: 'warning',
        accentColor: CLANS[choice.clanId].map.accentColor,
      })
    }
  })()
})

cancelLaunchButton.addEventListener('click', () => {
  setPendingLaunchChoice(null)
  setMapStatusOverride(null)
})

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

