import type { ClanId } from '../clans'
import type { ClanContentProvider } from './contract'
import { riverClanContent } from './riverClanContent'
import { shadowClanContent } from './shadowClanContent'
import { skyClanContent } from './skyClanContent'
import { thunderClanContent } from './thunderClanContent'
import { windClanContent } from './windClanContent'

const CLAN_CONTENT_PROVIDERS: Record<ClanId, ClanContentProvider> = {
  thunder: thunderClanContent,
  river: riverClanContent,
  shadow: shadowClanContent,
  wind: windClanContent,
  sky: skyClanContent,
}

export function getClanContentProvider(clanId: ClanId): ClanContentProvider {
  return CLAN_CONTENT_PROVIDERS[clanId]
}

export const CLAN_CONTENT_REGISTRY = CLAN_CONTENT_PROVIDERS