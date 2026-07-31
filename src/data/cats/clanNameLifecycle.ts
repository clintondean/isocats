import type { CatNameProfile, CatState } from '../../types'
import { createClanNameProfile } from '../../sim/lifecycle'

const KIT_SUFFIX = 'kit'
const APPRENTICE_SUFFIX = 'paw'

const GENERIC_PREFIXES = [
  'Reed',
  'Minnow',
  'Ripple',
  'Mist',
  'Stone',
  'Brook',
  'Otter',
  'Willow',
  'Pebble',
  'Rain',
  'Mallow',
  'Foam',
  'Shell',
  'Sedge',
  'Cress',
  'Dapple',
  'Frost',
  'Heron',
  'Drift',
  'Mink',
] as const

const GENERIC_SUFFIXES = [
  'stream',
  'pool',
  'reed',
  'current',
  'wave',
  'tail',
  'fur',
  'whisker',
  'foot',
  'claw',
  'song',
  'watch',
  'rush',
  'shine',
  'splash',
  'drift',
  'step',
  'frost',
] as const

const stripToLetters = (raw: string): string => raw.replace(/[^a-zA-Z]/g, '')

const titleCase = (raw: string): string => raw.slice(0, 1).toUpperCase() + raw.slice(1).toLowerCase()

const uniquePreservingOrder = (values: string[]): string[] => {
  const seen = new Set<string>()
  const unique: string[] = []

  for (const value of values) {
    if (!value || seen.has(value)) {
      continue
    }
    seen.add(value)
    unique.push(value)
  }

  return unique
}

const appearancePrefixes = (cat: CatState): string[] => {
  const fur = `${cat.appearance.furColor} ${cat.appearance.markings}`.toLowerCase()
  const prefixes: string[] = []

  if (fur.includes('silver')) {
    prefixes.push('Silver')
  }
  if (fur.includes('gray') || fur.includes('grey') || fur.includes('smok')) {
    prefixes.push('Mist', 'Stone')
  }
  if (fur.includes('black') || fur.includes('shadow') || fur.includes('charcoal')) {
    prefixes.push('Black', 'Shade')
  }
  if (fur.includes('brown') || fur.includes('mud')) {
    prefixes.push('Mud', 'Cedar')
  }
  if (fur.includes('gold') || fur.includes('pale') || fur.includes('sun')) {
    prefixes.push('Sun', 'Leopard')
  }
  if (fur.includes('white') || fur.includes('pale')) {
    prefixes.push('Frost', 'Shell')
  }
  if (fur.includes('spot')) {
    prefixes.push('Dapple', 'Speckle')
  }
  if (fur.includes('mottle')) {
    prefixes.push('Mallow', 'Patch')
  }
  if (fur.includes('stripe') || fur.includes('tabby')) {
    prefixes.push('Reed', 'Ripple')
  }

  if (cat.appearance.eyeColor.toLowerCase().includes('blue')) {
    prefixes.push('Brook')
  }
  if (cat.appearance.eyeColor.toLowerCase().includes('green')) {
    prefixes.push('Willow')
  }
  if (cat.appearance.tailProfile === 'plumed') {
    prefixes.push('Feather')
  }

  return prefixes
}

const warriorSuffixes = (cat: CatState): string[] => {
  const fur = `${cat.appearance.furColor} ${cat.appearance.markings}`.toLowerCase()
  const suffixes: string[] = []

  if (fur.includes('silver') || fur.includes('white')) {
    suffixes.push('shine', 'frost')
  }
  if (fur.includes('gray') || fur.includes('stream') || fur.includes('mist')) {
    suffixes.push('stream', 'wave')
  }
  if (fur.includes('spot')) {
    suffixes.push('splash', 'foot')
  }
  if (fur.includes('mottle') || fur.includes('mud')) {
    suffixes.push('fur', 'reed')
  }
  if (cat.traits.boldness > 70 || cat.traits.aggression > 68) {
    suffixes.push('claw', 'rush')
  }
  if (cat.traits.compassion > 72 || cat.traits.sociability > 68) {
    suffixes.push('song', 'tail')
  }
  if (cat.traits.patience > 72 || cat.traits.dutifulness > 74) {
    suffixes.push('watch', 'step')
  }

  return uniquePreservingOrder([...suffixes, ...GENERIC_SUFFIXES])
}

const prefixCandidates = (cat: CatState): string[] => uniquePreservingOrder([...appearancePrefixes(cat), ...GENERIC_PREFIXES])

export function normalizeKitNameInput(raw: string): CatNameProfile | null {
  const trimmed = raw.trim()
  if (trimmed.length === 0) {
    return null
  }

  let cleaned = stripToLetters(trimmed)
  if (cleaned.length === 0) {
    return null
  }

  const lowered = cleaned.toLowerCase()
  if (lowered.endsWith(KIT_SUFFIX)) {
    cleaned = cleaned.slice(0, -KIT_SUFFIX.length)
  } else if (lowered.endsWith(APPRENTICE_SUFFIX)) {
    cleaned = cleaned.slice(0, -APPRENTICE_SUFFIX.length)
  }

  cleaned = stripToLetters(cleaned)
  if (cleaned.length < 2) {
    return null
  }

  return createClanNameProfile(titleCase(cleaned), KIT_SUFFIX)
}

export function createAutoKitNameProfile(cat: CatState, existingNames: Iterable<string>): CatNameProfile {
  const takenNames = new Set(existingNames)

  for (const prefix of prefixCandidates(cat)) {
    const candidate = `${prefix}${KIT_SUFFIX}`
    if (!takenNames.has(candidate)) {
      return createClanNameProfile(prefix, KIT_SUFFIX)
    }
  }

  return createClanNameProfile(prefixCandidates(cat)[0] ?? 'Reed', KIT_SUFFIX)
}

export function createApprenticeNameProfile(cat: CatState): CatNameProfile {
  const prefix = cat.lifecycle.name.style === 'clan' ? cat.lifecycle.name.prefix : titleCase(stripToLetters(cat.name.replace(/kit$/i, '')) || 'Reed')
  return createClanNameProfile(prefix, APPRENTICE_SUFFIX)
}

export function createWarriorNameProfile(cat: CatState, existingNames: Iterable<string>): CatNameProfile {
  const prefix = cat.lifecycle.name.style === 'clan' ? cat.lifecycle.name.prefix : titleCase(stripToLetters(cat.name) || 'Reed')
  const takenNames = new Set(existingNames)

  for (const suffix of warriorSuffixes(cat)) {
    const candidate = `${prefix}${suffix}`
    if (!takenNames.has(candidate)) {
      return createClanNameProfile(prefix, suffix)
    }
  }

  return createClanNameProfile(prefix, warriorSuffixes(cat)[0] ?? 'stream')
}

export function createLeaderNameProfile(cat: CatState): CatNameProfile {
  const prefix = cat.lifecycle.name.style === 'clan' ? cat.lifecycle.name.prefix : titleCase(stripToLetters(cat.name) || 'Reed')
  return createClanNameProfile(prefix, 'star')
}