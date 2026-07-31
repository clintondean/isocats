import type { CanonAudit, CanonNote, RelationshipState } from '../../types'

export const COMMON_CANON_SOURCE_HIERARCHY = [
  'Primary: the novels themselves for role, appearance, and relationship baselines.',
  'Secondary: official field-guide style material only when the novels are silent.',
  'Discovery only: fan-maintained reference pages, never treated as authoritative without cross-checking.',
] as const

const DEFAULT_INFERENCE_WARNING =
  'Exact numeric trait sliders and default relationship numbers remain gameplay inferences anchored to novel-described behavior and still need direct text audit.'

export function createCanonNote(note: string, confidence: CanonNote['confidence'] = 'textual', source = 'Warriors canon reference set'): CanonNote {
  return {
    source,
    confidence,
    note,
  }
}

export function createCanonAudit(
  appearance: CanonNote,
  behavior: CanonNote,
  relationships: CanonNote,
  extraWarnings: string[] = [],
): CanonAudit {
  return {
    appearance: [appearance],
    behavior: [behavior],
    relationships: [relationships],
    inferenceWarnings: [DEFAULT_INFERENCE_WARNING, ...extraWarnings],
  }
}

export function createNeutralRelationship(): RelationshipState {
  return {
    affection: 0,
    trust: 0,
    respect: 0,
    tension: 0,
    tags: [],
    lastEvent: 'No strong feeling is seeded yet.',
  }
}

export function createRelationshipTable(catIds: string[]): Record<string, Record<string, RelationshipState>> {
  const table: Record<string, Record<string, RelationshipState>> = {}

  for (const catId of catIds) {
    table[catId] = {}
    for (const otherId of catIds) {
      if (catId === otherId) {
        continue
      }
      table[catId][otherId] = createNeutralRelationship()
    }
  }

  return table
}

export function setRelationshipPair(
  table: Record<string, Record<string, RelationshipState>>,
  leftId: string,
  rightId: string,
  leftToRight: RelationshipState,
  rightToLeft: RelationshipState,
): void {
  table[leftId][rightId] = leftToRight
  table[rightId][leftId] = rightToLeft
}