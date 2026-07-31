import type { ClanId } from '../data/clans'
import type { ClanWorldProvider } from './clanWorld'
import { riverClanWorld } from './riverClanWorld'
import { shadowClanWorld } from './shadowClanWorld'
import { skyClanWorld } from './skyClanWorld'
import { thunderClanWorld } from './thunderClanWorld'
import { windClanWorld } from './windClanWorld'

export function getClanWorldProvider(clanId: ClanId): ClanWorldProvider {
  switch (clanId) {
    case 'thunder':
      return thunderClanWorld
    case 'river':
      return riverClanWorld
    case 'shadow':
      return shadowClanWorld
    case 'wind':
      return windClanWorld
    case 'sky':
      return skyClanWorld
  }
}