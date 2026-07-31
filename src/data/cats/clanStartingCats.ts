import type { ClanId } from '../clans'
import type { CatState } from '../../types'
import { createInitialCats as createRiverClanStartingCats } from './riverclanEarlyArc'
import { createShadowClanStartingCats } from './shadowclanEarlyArc'
import { createSkyClanStartingCats } from './skyclanEarlyArc'
import { createThunderClanStartingCats } from './thunderclanEarlyArc'
import { createWindClanStartingCats } from './windclanEarlyArc'

type StartingCatFactory = () => CatState[]

const STARTING_CAT_FACTORIES: Partial<Record<ClanId, StartingCatFactory>> = {
  thunder: createThunderClanStartingCats,
  river: createRiverClanStartingCats,
  shadow: createShadowClanStartingCats,
  wind: createWindClanStartingCats,
  sky: createSkyClanStartingCats,
}

export function createClanStartingCats(clanId: ClanId): CatState[] {
  const factory = STARTING_CAT_FACTORIES[clanId]
  if (!factory) {
    throw new Error(`Starting-cat factory for clan "${clanId}" is not implemented in this build.`)
  }

  return factory()
}