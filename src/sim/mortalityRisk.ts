import type { CatState } from '../types'

/**
 * How worn down a cat is, as one number from 0 (fed, rested, healthy) to 1 (failing).
 * Every deadly event reads this, so a Clan that is looked after loses few cats, and one
 * that goes into danger hungry, tired, hurt or sick loses many.
 */
type StrainInput = Pick<CatState, 'needs' | 'condition'>

const ramp = (value: number, from: number, to: number): number => Math.min(1, Math.max(0, (value - from) / (to - from)))

export const getCatStrain = (cat: StrainInput): number => {
  const factors = [
    0.5 * ramp(cat.needs.hunger, 35, 90),
    0.35 * ramp(cat.needs.thirst, 45, 90),
    0.5 * ramp(cat.needs.fatigue, 40, 92),
    0.65 * ramp(cat.condition.injury, 8, 70),
    0.6 * ramp(cat.condition.illness, 8, 70),
  ]
  // Troubles compound: each one eats into whatever strength the others left.
  return 1 - factors.reduce((strength, factor) => strength * (1 - factor), 1)
}

/** Multiplies a base risk of death: a fifth of it for a cat in good shape, up to about ten times. */
export const getMortalityMultiplier = (strain: number): number => 0.2 + 9.8 * Math.pow(Math.min(1, Math.max(0, strain)), 1.6)

export type RaidDanger = 'fox-raid' | 'badger-raid' | 'dog-raid' | 'rat-attack'

const RAID_BASE_DEATH_CHANCE: Record<RaidDanger, number> = {
  'fox-raid': 0.006,
  'rat-attack': 0.012,
  'dog-raid': 0.014,
  'badger-raid': 0.018,
}

export const getRaidDeathChance = (kind: RaidDanger, strain: number): number =>
  Math.min(0.4, RAID_BASE_DEATH_CHANCE[kind] * getMortalityMultiplier(strain))

const GRAVE_ILLNESS_LEVEL = 85
const GRAVE_ILLNESS_DEATHS_PER_SECOND = 0.0012

/** Chance per second that greencough or wound fever kills. Zero until the sickness is grave. */
export const getIllnessDeathChancePerSecond = (cat: StrainInput): number => {
  const { illnessType, illness, treatment } = cat.condition
  if ((illnessType !== 'greencough' && illnessType !== 'fever') || illness < GRAVE_ILLNESS_LEVEL) {
    return 0
  }
  const careFactor = 1 - 0.85 * ramp(treatment, 0, 40)
  return GRAVE_ILLNESS_DEATHS_PER_SECOND * getMortalityMultiplier(getCatStrain(cat)) * careFactor
}
