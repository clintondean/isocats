import type { CatState } from '../../types'
import type { GeneratedNarrativeData, GeneratedOrigin, WarriorNameProfile } from '../clanContent/contract'

export interface GeneratedNarrativeProfile {
  ageLabel: string
  story: string
  backstory: string
  tendencies: string[]
  recentThought: string
}

function pickVariant<T>(pool: readonly T[], index: number, stride: number, offset = 0): T {
  return pool[(index * stride + offset) % pool.length]
}

function pickDistinctVariants<T>(pool: readonly T[], index: number, count: number, stride: number, offset = 0): T[] {
  const picks: T[] = []

  for (let attempt = 0; picks.length < count && attempt < pool.length * 2; attempt += 1) {
    const value = pool[(index * stride + offset + attempt * 5) % pool.length]
    if (!picks.includes(value)) {
      picks.push(value)
    }
  }

  return picks
}

function uniquePreservingOrder(values: string[]): string[] {
  const seen = new Set<string>()
  const uniqueValues: string[] = []

  for (const value of values) {
    if (seen.has(value)) {
      continue
    }

    seen.add(value)
    uniqueValues.push(value)
  }

  return uniqueValues
}

function extractGeneratedIndex(catId: string): number {
  const match = /(\d+)$/.exec(catId)
  return match ? Number.parseInt(match[1] ?? '0', 10) : 0
}

function includesAny(value: string, needles: readonly string[]): boolean {
  return needles.some((needle) => value.includes(needle))
}

export function getPrefixCandidates(cat: CatState, profile: WarriorNameProfile): string[] {
  const prefixes: string[] = []
  const furColor = cat.appearance.furColor.toLowerCase()
  const eyeColor = cat.appearance.eyeColor.toLowerCase()
  const clanReadyKittypetPrefixes = new Set(profile.clanReadyKittypetPrefixes)

  if (cat.origin === 'outsider') {
    prefixes.push(cat.name)
  } else if (clanReadyKittypetPrefixes.has(cat.name)) {
    prefixes.push(cat.name)
  }

  if (includesAny(furColor, ['gray', 'grey', 'silver'])) {
    prefixes.push(...profile.furColorPrefixes.gray)
  }
  if (includesAny(furColor, ['dark', 'black', 'smok'])) {
    prefixes.push(...profile.furColorPrefixes.dark)
  }
  if (includesAny(furColor, ['brown', 'mottled', 'tabby'])) {
    prefixes.push(...profile.furColorPrefixes.brown)
  }
  if (includesAny(furColor, ['white', 'pale', 'ivory'])) {
    prefixes.push(...profile.furColorPrefixes.white)
  }
  if (includesAny(furColor, ['gold', 'amber', 'ginger', 'tawny'])) {
    prefixes.push(...profile.furColorPrefixes.gold)
  }

  prefixes.push(...profile.patternPrefixes[cat.appearance.patternType])

  if (eyeColor.includes('green')) {
    prefixes.push(...profile.eyeColorPrefixes.green)
  }
  if (eyeColor.includes('blue')) {
    prefixes.push(...profile.eyeColorPrefixes.blue)
  }
  if (eyeColor.includes('amber') || eyeColor.includes('yellow')) {
    prefixes.push(...profile.eyeColorPrefixes.amber)
  }

  prefixes.push(...profile.buildPrefixes[cat.appearance.build])

  return uniquePreservingOrder([...prefixes, ...profile.genericPrefixes])
}

export function getSuffixCandidates(cat: CatState, profile: WarriorNameProfile): string[] {
  const suffixes: string[] = [...profile.genericSuffixes]

  suffixes.unshift(...profile.tailSuffixes[cat.appearance.tailProfile])
  suffixes.unshift(...profile.buildSuffixes[cat.appearance.build])

  if (cat.traits.boldness >= 55) {
    suffixes.unshift(...profile.boldSuffixes)
  }
  if (cat.traits.patience >= 50) {
    suffixes.unshift(...profile.patientSuffixes)
  }
  if (cat.traits.playfulness >= 60) {
    suffixes.unshift(...profile.playfulSuffixes)
  }
  if (cat.traits.compassion >= 55 || cat.traits.sociability >= 65) {
    suffixes.unshift(...profile.socialSuffixes)
  }

  return uniquePreservingOrder(suffixes)
}

export function getGeneratedName(
  origin: GeneratedOrigin,
  index: number,
  generatedNarrativeData: Record<GeneratedOrigin, GeneratedNarrativeData>,
): string {
  const data = generatedNarrativeData[origin]
  return pickVariant(data.names, index, origin === 'kittypet' ? 11 : 7, origin === 'kittypet' ? 3 : 1)
}

export function createGeneratedNarrative(
  origin: GeneratedOrigin,
  name: string,
  index: number,
  generatedNarrativeData: Record<GeneratedOrigin, GeneratedNarrativeData>,
): GeneratedNarrativeProfile {
  const data = generatedNarrativeData[origin]

  const ageLabel = pickVariant(data.ageLabels, index, 5)
  const story = `${name} arrives ${pickVariant(data.arrivalSummaries, index, 7, 2)}`
  const backstory = [
    `${name} ${pickVariant(data.backstoryPast, index, 11, 1)}`,
    pickVariant(data.backstoryCatalysts, index, 13, 2),
    pickVariant(data.backstoryHabits, index, 17, 3),
    pickVariant(data.backstoryGoals, index, 19, 4),
  ].join(' ')

  return {
    ageLabel,
    story,
    backstory,
    tendencies: pickDistinctVariants(data.tendencies, index, 3, 23, 5),
    recentThought: `${name} ${pickVariant(data.thoughts, index, 29, 6)}`,
  }
}

export function createClanWarriorName(cat: CatState, existingNames: Iterable<string>, warriorNames: WarriorNameProfile): string {
  const takenNames = new Set(existingNames)
  const seed = extractGeneratedIndex(cat.id) + cat.name.length + cat.appearance.furColor.length
  const prefixes = getPrefixCandidates(cat, warriorNames)
  const suffixes = getSuffixCandidates(cat, warriorNames)

  for (let attempt = 0; attempt < prefixes.length * suffixes.length; attempt += 1) {
    const prefix = prefixes[(seed + attempt * 3) % prefixes.length]
    const suffix = suffixes[(seed * 2 + attempt * 5) % suffixes.length]
    const candidate = `${prefix}${suffix}`
    if (!takenNames.has(candidate)) {
      return candidate
    }
  }

  return `${prefixes[seed % prefixes.length]}${suffixes[seed % suffixes.length]}`
}