import type { HerbInventory, HerbKind } from '../types'

export interface HerbMeta {
  label: string
  storageLimit: number
  gatherAmount: number
  regrowTimeMs: number
  colors: [number, number, number]
}

export const HERB_DISPLAY_ORDER: HerbKind[] = [
  'catmint',
  'coltsfoot',
  'tansy',
  'cobweb',
  'marigold',
  'horsetail',
  'dock',
  'burdock-root',
  'comfrey',
  'nettle',
]

export const HERB_METADATA: Record<HerbKind, HerbMeta> = {
  catmint: {
    label: 'Catmint',
    storageLimit: 3,
    gatherAmount: 1,
    regrowTimeMs: 96_000,
    colors: [0x75ad61, 0x8acb73, 0x5f944e],
  },
  coltsfoot: {
    label: 'Coltsfoot',
    storageLimit: 4,
    gatherAmount: 2,
    regrowTimeMs: 84_000,
    colors: [0xcab45b, 0xe2d07a, 0x8f9954],
  },
  cobweb: {
    label: 'Cobweb',
    storageLimit: 6,
    gatherAmount: 2,
    regrowTimeMs: 68_000,
    colors: [0xd9d7cd, 0xefede7, 0xc0bdb2],
  },
  horsetail: {
    label: 'Horsetail',
    storageLimit: 4,
    gatherAmount: 2,
    regrowTimeMs: 88_000,
    colors: [0x667c44, 0x7f9656, 0x4e6332],
  },
  marigold: {
    label: 'Marigold',
    storageLimit: 4,
    gatherAmount: 2,
    regrowTimeMs: 82_000,
    colors: [0xd17c2f, 0xefaa47, 0xa95d1e],
  },
  dock: {
    label: 'Dock',
    storageLimit: 3,
    gatherAmount: 1,
    regrowTimeMs: 92_000,
    colors: [0x5b8b49, 0x74a85c, 0x456838],
  },
  'burdock-root': {
    label: 'Burdock Root',
    storageLimit: 3,
    gatherAmount: 1,
    regrowTimeMs: 118_000,
    colors: [0x70573e, 0x8b6d4d, 0x54402d],
  },
  tansy: {
    label: 'Tansy',
    storageLimit: 3,
    gatherAmount: 1,
    regrowTimeMs: 86_000,
    colors: [0xb99840, 0xd7bd63, 0x798146],
  },
  nettle: {
    label: 'Nettle',
    storageLimit: 3,
    gatherAmount: 1,
    regrowTimeMs: 94_000,
    colors: [0x4e6a36, 0x67894b, 0x395127],
  },
  comfrey: {
    label: 'Comfrey',
    storageLimit: 3,
    gatherAmount: 1,
    regrowTimeMs: 104_000,
    colors: [0x726998, 0x8d83b4, 0x585175],
  },
}

const EMPTY_HERB_STORES: HerbInventory = {
  catmint: 0,
  coltsfoot: 0,
  cobweb: 0,
  horsetail: 0,
  marigold: 0,
  dock: 0,
  'burdock-root': 0,
  tansy: 0,
  nettle: 0,
  comfrey: 0,
}

export function createHerbInventory(overrides: Partial<HerbInventory> = {}): HerbInventory {
  return {
    ...EMPTY_HERB_STORES,
    ...overrides,
  }
}

export const INITIAL_HERB_STORES = createHerbInventory({
  catmint: 1,
  coltsfoot: 2,
  cobweb: 3,
  horsetail: 1,
  marigold: 2,
  dock: 1,
  'burdock-root': 1,
  tansy: 1,
  nettle: 1,
  comfrey: 1,
})

export function getTotalHerbBundles(stores: HerbInventory): number {
  return Object.values(stores).reduce((sum, count) => sum + count, 0)
}