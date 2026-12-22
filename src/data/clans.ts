export type ClanId = 'thunder' | 'river' | 'shadow' | 'wind' | 'sky'

export interface ClanMapRegion {
  centerX: number
  centerZ: number
  radiusX: number
  radiusZ: number
  rotation: number
  labelX: number
  labelZ: number
  color: number
  accentColor: string
}

export interface ClanSummary {
  name: string
  terrain: string
  detail: string
  implemented: boolean
  availableLabel: string
  map: ClanMapRegion
}

export interface ClanLaunchPresentation {
  campLabel: string
  documentTitle: string
  loadingTitle: string
  loadingBody: string
}

export const CLAN_ORDER: ClanId[] = ['thunder', 'river', 'shadow', 'wind', 'sky']

export const CLANS: Record<ClanId, ClanSummary> = {
  thunder: {
    name: 'ThunderClan',
    terrain: 'Oak forest and ravines',
    detail: 'Dense woodland trails, training clearings, and the heart of the forest.',
    implemented: true,
    availableLabel: 'Playable now',
    map: {
      centerX: -30,
      centerZ: -15,
      radiusX: 18,
      radiusZ: 14,
      rotation: -0.32,
      labelX: -30,
      labelZ: -15,
      color: 0x5c7b3b,
      accentColor: '#ecf4b7',
    },
  },
  river: {
    name: 'RiverClan',
    terrain: 'Reeds, streams, and island camp',
    detail: 'An island camp ringed by reeds, with fish-rich shallows and stepping stones to the far bank.',
    implemented: true,
    availableLabel: 'Playable now',
    map: {
      centerX: 29,
      centerZ: 15,
      radiusX: 20,
      radiusZ: 15,
      rotation: 0.28,
      labelX: 29,
      labelZ: 16,
      color: 0x3f8ea8,
      accentColor: '#c9f7ff',
    },
  },
  shadow: {
    name: 'ShadowClan',
    terrain: 'Pine forest and marsh edge',
    detail: 'Dark cover, marshy ground, and the cold northern pines.',
    implemented: true,
    availableLabel: 'Playable now',
    map: {
      centerX: 25,
      centerZ: -26,
      radiusX: 17,
      radiusZ: 12,
      rotation: 0.15,
      labelX: 25,
      labelZ: -24,
      color: 0x4a564d,
      accentColor: '#dfe9df',
    },
  },
  wind: {
    name: 'WindClan',
    terrain: 'Open moorland and gorse',
    detail: 'Wide, exposed territory built around speed and clear sightlines.',
    implemented: true,
    availableLabel: 'Playable now',
    map: {
      centerX: -25,
      centerZ: 27,
      radiusX: 19,
      radiusZ: 13,
      rotation: 0.24,
      labelX: -25,
      labelZ: 26,
      color: 0xb9aa4b,
      accentColor: '#ffefab',
    },
  },
  sky: {
    name: 'SkyClan',
    terrain: 'Sandstone gorge and cliff caves',
    detail: 'A far-off sandstone gorge with a river rising at its head, cave dens in the cliffs, and trees for leaping hunters above.',
    implemented: true,
    availableLabel: 'Playable now',
    map: {
      centerX: -55,
      centerZ: 3,
      radiusX: 12,
      radiusZ: 10,
      rotation: -0.18,
      labelX: -55,
      labelZ: 3,
      color: 0x6a7363,
      accentColor: '#d7dfd0',
    },
  },
}

export const TERRITORIES_DOCUMENT_TITLE = 'Warrior Cats Territories'

export function isClanLaunchable(clanId: ClanId): boolean {
  return CLANS[clanId].implemented
}

export function getClanLaunchPresentation(clanId: ClanId): ClanLaunchPresentation {
  const clan = CLANS[clanId]
  const campLabel = `${clan.name} Camp`

  return {
    campLabel,
    documentTitle: `${campLabel} Simulator`,
    loadingTitle: campLabel,
    loadingBody: isClanLaunchable(clanId)
      ? `Loading ${campLabel}. ${clan.detail}`
      : `${clan.detail} ${clan.name} is not playable in this build.`,
  }
}