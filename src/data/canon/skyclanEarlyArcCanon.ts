import type { CatCanonProfile, MoltProfile, RelationshipState } from '../../types'
import { COMMON_CANON_SOURCE_HIERARCHY, createCanonAudit, createCanonNote, createRelationshipTable, setRelationshipPair } from './canonHelpers'

export const CANON_SCOPE = 'SkyClan during the early gorge-settlement window, after the Clan has been rebuilt but before later expansion changes its core camp dynamic.'

export const CANON_SOURCE_HIERARCHY = COMMON_CANON_SOURCE_HIERARCHY

const skyClanMoltProfile: MoltProfile = {
  seasonalBias: {
    newleaf: 0.42,
    greenleaf: 0.16,
    leaffall: 0.26,
    leafbare: 0.2,
  },
  zones: ['shoulder', 'flank', 'rump', 'tail-base'],
  looseFurColor: 0xd6d3c9,
  maxIntensity: 0.24,
}

const clanSource = 'SkyClan gorge-settlement window'

const audit = (appearanceNote: string, behaviorNote: string, relationshipNote: string, warnings: string[] = []) =>
  createCanonAudit(
    createCanonNote(appearanceNote, 'textual', clanSource),
    createCanonNote(behaviorNote, 'textual', clanSource),
    createCanonNote(relationshipNote, 'textual', clanSource),
    warnings,
  )

export const skyClanCanonProfiles: CatCanonProfile[] = [
  {
    id: 'leafstar',
    name: 'Leafstar',
    role: 'leader',
    ageLabel: 'rebuilding leader',
    appearance: {
      summary: 'A pale brown she-cat with green eyes and a light, agile frame suited to ledges and leaps.',
      furColor: 'pale brown',
      markings: 'light brown coat with darker spine shading and pale chest fur',
      eyeColor: 'green',
      eyeColorHex: 0x8dca6b,
      meshColor: 0xae8d6f,
      accentColor: 0xd1b092,
      patternType: 'solid',
      patternColor: 0x846950,
      chestColor: 0xe3cfbb,
      pawColor: 0xd7c0a7,
      muzzleColor: 0xe9d8c7,
      markings3d: [{ label: 'ridge-dark spine', zone: 'body', shape: 'smoke', color: 0x846950, position: { x: 0.02, y: 0.28, z: 0 }, scale: { x: 0.84, y: 0.18, z: 0.22 }, opacity: 0.3 }],
      moltProfile: skyClanMoltProfile,
      tailProfile: 'sleek',
      distinctiveFeatures: [],
      build: 'light',
    },
    story: 'SkyClan’s leader in the gorge-settlement slice. Flexible, resilient, and always balancing risk against the need to keep a rebuilt Clan together.',
    tendencies: ['reframes obstacles quickly', 'keeps cats climbing', 'protects hard-won belonging'],
    traits: { compassion: 82, boldness: 70, patience: 72, playfulness: 18, ambition: 62, aggression: 18, sociability: 54, dutifulness: 92 },
    canonNotes: [createCanonNote('Leafstar leads SkyClan in the selected gorge-settlement era.', 'textual', clanSource)],
    canonAudit: audit(
      'Leafstar is consistently portrayed as a light brown SkyClan she-cat.',
      'Her baseline should read as adaptable, steady, and protective of a Clan still defining itself.',
      'Her seeded relationships should center on Sharpclaw, Echosong, and the warriors helping her stabilize the new camp.',
    ),
  },
  {
    id: 'sharpclaw',
    name: 'Sharpclaw',
    role: 'deputy',
    ageLabel: 'hard deputy',
    appearance: {
      summary: 'A large dark tabby tom with amber eyes, scar-scored confidence, and the posture of a cat built to fight uphill.',
      furColor: 'dark tabby',
      markings: 'heavy dark tabby striping over a broad brown coat',
      eyeColor: 'amber',
      eyeColorHex: 0xe0a85a,
      meshColor: 0x6f563d,
      accentColor: 0x8d6d4b,
      patternType: 'spotted-tabby',
      patternColor: 0x34261c,
      chestColor: 0x8f7254,
      pawColor: 0x7d6248,
      muzzleColor: 0xa08262,
      markings3d: [{ label: 'shoulder stripe band', zone: 'body', shape: 'stripe', color: 0x34261c, position: { x: 0.32, y: 0.18, z: 0 }, scale: { x: 0.66, y: 0.14, z: 0.2 }, opacity: 0.72 }],
      moltProfile: skyClanMoltProfile,
      tailProfile: 'bushy',
      distinctiveFeatures: [{ type: 'scar', label: 'old shoulder scar', placement: 'shoulder', side: 'left', severity: 20, rotation: 0.32 }],
      build: 'broad',
    },
    story: 'SkyClan’s deputy in the chosen slice. Fierce, suspicious, and utterly committed to keeping the rebuilt Clan defensible.',
    tendencies: ['tests every edge', 'keeps ledges secure', 'treats weakness as a risk to everyone'],
    traits: { compassion: 30, boldness: 88, patience: 38, playfulness: 8, ambition: 74, aggression: 68, sociability: 22, dutifulness: 84 },
    canonNotes: [createCanonNote('Sharpclaw serves as SkyClan deputy in the selected gorge-settlement window.', 'textual', clanSource)],
    canonAudit: audit(
      'Sharpclaw should read as a large, dark, battle-capable SkyClan tom.',
      'His baseline should emphasize forceful protection and territorial suspicion.',
      'His seeded ties should revolve around Leafstar’s rule and the warriors who trust his severity.',
    ),
  },
  {
    id: 'echosong',
    name: 'Echosong',
    role: 'medicine-cat',
    ageLabel: 'thoughtful medicine cat',
    appearance: {
      summary: 'A soft brown she-cat with pale green eyes and a quiet coat that seems made for dim pine light.',
      furColor: 'soft brown',
      markings: 'soft brown coat with darker ears and a pale throat',
      eyeColor: 'green',
      eyeColorHex: 0x95c27a,
      meshColor: 0x8e765f,
      accentColor: 0xb49474,
      patternType: 'solid',
      patternColor: 0x6d5947,
      chestColor: 0xd6c0a7,
      pawColor: 0xc6af95,
      muzzleColor: 0xe0ccb8,
      markings3d: [{ label: 'ear-dark shading', zone: 'head', shape: 'patch', color: 0x6d5947, position: { x: 0.02, y: 0.18, z: 0 }, scale: { x: 0.38, y: 0.18, z: 0.16 }, opacity: 0.28 }],
      moltProfile: skyClanMoltProfile,
      tailProfile: 'plumed',
      distinctiveFeatures: [],
      build: 'light',
    },
    story: 'SkyClan’s medicine cat in the selected slice. Gentle, steady, and acutely aware that rebuilt Clans break differently than old ones do.',
    tendencies: ['moves softly through dens', 'keeps watch on strain', 'gives calm advice before panic can spread'],
    traits: { compassion: 92, boldness: 34, patience: 88, playfulness: 12, ambition: 18, aggression: 6, sociability: 48, dutifulness: 96 },
    canonNotes: [createCanonNote('Echosong serves as SkyClan’s medicine cat in the chosen gorge-settlement window.', 'textual', clanSource)],
    canonAudit: audit(
      'Echosong should read visually as soft-toned and composed rather than flashy.',
      'Her baseline should emphasize gentleness, insight, and stabilizing presence.',
      'Her seeded relationships should support Leafstar’s leadership core and the rebuilt Clan’s emotional fragility.',
    ),
  },
  {
    id: 'cherrytail',
    name: 'Cherrytail',
    role: 'warrior',
    ageLabel: 'young warrior',
    appearance: {
      summary: 'A bright ginger she-cat with pale fur at the throat and the springy confidence of a natural climber.',
      furColor: 'bright ginger',
      markings: 'bright ginger coat with pale chest fur and warmer tail shading',
      eyeColor: 'amber',
      eyeColorHex: 0xe5aa5c,
      meshColor: 0xcc7d46,
      accentColor: 0xed9e69,
      patternType: 'solid',
      patternColor: 0xa86434,
      chestColor: 0xf2c79c,
      pawColor: 0xe0a97b,
      muzzleColor: 0xf4cfaa,
      markings3d: [{ label: 'tail warmth', zone: 'tail-base', shape: 'patch', color: 0xed9e69, position: { x: -0.42, y: 0, z: 0 }, scale: { x: 0.48, y: 0.2, z: 0.18 }, opacity: 0.32 }],
      moltProfile: skyClanMoltProfile,
      tailProfile: 'plumed',
      distinctiveFeatures: [],
      build: 'light',
    },
    story: 'A bright, eager SkyClan warrior who treats height and movement as invitations rather than risks.',
    tendencies: ['springs up ledges eagerly', 'keeps camp energy high', 'turns fear into motion'],
    traits: { compassion: 58, boldness: 80, patience: 42, playfulness: 62, ambition: 48, aggression: 18, sociability: 74, dutifulness: 62 },
    canonNotes: [createCanonNote('Cherrytail is part of SkyClan’s younger gorge-settlement warrior line.', 'textual', clanSource)],
    canonAudit: audit(
      'Cherrytail should read as bright, agile, and visually distinct against the rock-heavy camp.',
      'Her baseline should emphasize mobility, optimism, and fast social warmth.',
      'Her seeded ties should help keep SkyClan from reading as only hard-edged and defensive.',
    ),
  },
  {
    id: 'sparrowpelt',
    name: 'Sparrowpelt',
    role: 'warrior',
    ageLabel: 'steady warrior',
    appearance: {
      summary: 'A brown-gray tom with pale belly fur and quick eyes suited to cliff paths and sudden leaps.',
      furColor: 'brown-gray',
      markings: 'brown-gray coat with pale belly fur and darker back shading',
      eyeColor: 'green',
      eyeColorHex: 0x8cbc76,
      meshColor: 0x7e7063,
      accentColor: 0xa49586,
      patternType: 'solid',
      patternColor: 0x63574d,
      chestColor: 0xc9bbb0,
      pawColor: 0xb6a89a,
      muzzleColor: 0xd9cec3,
      markings3d: [{ label: 'back shade', zone: 'body', shape: 'smoke', color: 0x63574d, position: { x: 0.02, y: 0.28, z: 0 }, scale: { x: 0.76, y: 0.18, z: 0.2 }, opacity: 0.32 }],
      moltProfile: skyClanMoltProfile,
      tailProfile: 'sleek',
      distinctiveFeatures: [],
      build: 'steady',
    },
    story: 'A reliable SkyClan warrior who reads ledges, angles, and escape paths before he says much at all.',
    tendencies: ['checks footing first', 'keeps to high routes', 'avoids pointless noise'],
    traits: { compassion: 46, boldness: 58, patience: 70, playfulness: 18, ambition: 30, aggression: 20, sociability: 30, dutifulness: 78 },
    canonNotes: [createCanonNote('Sparrowpelt is part of SkyClan’s rebuilt warrior core.', 'textual', clanSource)],
    canonAudit: audit(
      'Sparrowpelt should read as agile, quiet, and cliff-adapted.',
      'His baseline should stress reliability and terrain sense over showmanship.',
      'His seeded relationships should reinforce the practical work of keeping a ledge camp livable.',
    ),
  },
  {
    id: 'ebonyclaw',
    name: 'Ebonyclaw',
    role: 'warrior',
    ageLabel: 'hard warrior',
    appearance: {
      summary: 'A black she-cat with amber eyes and a compact, hard-muscled build made for sudden bursts across stone.',
      furColor: 'black',
      markings: 'solid black coat with a faint charcoal sheen',
      eyeColor: 'amber',
      eyeColorHex: 0xe0a85b,
      meshColor: 0x25262b,
      accentColor: 0x4b4c54,
      patternType: 'solid',
      patternColor: 0x1d1e23,
      chestColor: 0x656771,
      pawColor: 0x565860,
      muzzleColor: 0x7c7e88,
      markings3d: [{ label: 'charcoal sheen', zone: 'body', shape: 'smoke', color: 0x4b4c54, position: { x: 0.02, y: 0.28, z: 0 }, scale: { x: 0.78, y: 0.18, z: 0.18 }, opacity: 0.22 }],
      moltProfile: skyClanMoltProfile,
      tailProfile: 'sleek',
      distinctiveFeatures: [],
      build: 'steady',
    },
    story: 'A hard SkyClan warrior who treats every climb and border path like work that should already have been done right.',
    tendencies: ['cuts across ledges fast', 'expects precision', 'shows care through protection rather than softness'],
    traits: { compassion: 34, boldness: 74, patience: 46, playfulness: 10, ambition: 52, aggression: 44, sociability: 20, dutifulness: 80 },
    canonNotes: [createCanonNote('Ebonyclaw is part of SkyClan’s gorge-settlement warrior line.', 'textual', clanSource)],
    canonAudit: audit(
      'Ebonyclaw should read as sharp, dark, and physically precise.',
      'Her baseline should emphasize competence, edge, and defended care.',
      'Her seeded ties should help support SkyClan’s harsher protective side.',
    ),
  },
  {
    id: 'petalfall',
    name: 'Petalfall',
    role: 'warrior',
    ageLabel: 'young warrior',
    appearance: {
      summary: 'A pale tabby she-cat with green eyes and a light, airy coat that makes her look made for sunlight on stone.',
      furColor: 'pale tabby',
      markings: 'pale cream tabby striping over a light stone-colored coat',
      eyeColor: 'green',
      eyeColorHex: 0x90c978,
      meshColor: 0xc8b59d,
      accentColor: 0xe3d1bc,
      patternType: 'spotted-tabby',
      patternColor: 0x9b8570,
      chestColor: 0xf1e5d7,
      pawColor: 0xe4d6c6,
      muzzleColor: 0xf5ebdf,
      markings3d: [{ label: 'left flank tabby', zone: 'rump', shape: 'stripe', color: 0x9b8570, position: { x: -0.12, y: 0.18, z: -0.22 }, scale: { x: 0.38, y: 0.14, z: 0.12 }, opacity: 0.48 }],
      moltProfile: skyClanMoltProfile,
      tailProfile: 'plumed',
      distinctiveFeatures: [],
      build: 'light',
    },
    story: 'A young SkyClan warrior whose grace over broken ground comes with an equally strong need to belong to the Clan that rebuilt itself.',
    tendencies: ['takes the higher route', 'keeps spirits from dropping', 'turns nerves into motion'],
    traits: { compassion: 62, boldness: 68, patience: 42, playfulness: 56, ambition: 40, aggression: 16, sociability: 70, dutifulness: 64 },
    canonNotes: [createCanonNote('Petalfall is part of SkyClan’s young gorge-settlement warrior group.', 'textual', clanSource)],
    canonAudit: audit(
      'Petalfall should read as pale, agile, and distinctly suited to a ledge camp.',
      'Her baseline should emphasize springy energy and social warmth.',
      'Her seeded ties should keep SkyClan’s rebuilt camp emotionally legible rather than all grit and vigilance.',
    ),
  },
]

export function createCanonRelationshipMap(catIds: string[]): Record<string, Record<string, RelationshipState>> {
  const table = createRelationshipTable(catIds)

  setRelationshipPair(table, 'leafstar', 'sharpclaw', {
    affection: 22, trust: 68, respect: 84, tension: 12, tags: ['leadership'], lastEvent: 'Leafstar trusts Sharpclaw to defend the camp even when his severity grates.',
  }, {
    affection: 18, trust: 62, respect: 82, tension: 16, tags: ['leadership'], lastEvent: 'Sharpclaw follows Leafstar because she refuses to let the Clan become someone else’s shadow.',
  })

  setRelationshipPair(table, 'leafstar', 'echosong', {
    affection: 34, trust: 74, respect: 76, tension: 6, tags: ['leadership'], lastEvent: 'Leafstar slows down enough to listen when Echosong says the camp is starting to fray.',
  }, {
    affection: 38, trust: 72, respect: 74, tension: 6, tags: ['leadership'], lastEvent: 'Echosong believes Leafstar can keep a rebuilt Clan from hardening into fear.',
  })

  setRelationshipPair(table, 'sharpclaw', 'cherrytail', {
    affection: 14, trust: 30, respect: 50, tension: 18, tags: ['clanmate'], lastEvent: 'Sharpclaw expects Cherrytail’s energy to be useful, not careless.',
  }, {
    affection: 20, trust: 24, respect: 42, tension: 22, tags: ['clanmate'], lastEvent: 'Cherrytail tries not to bristle whenever Sharpclaw turns another correction into a command bark.',
  })

  setRelationshipPair(table, 'sparrowpelt', 'petalfall', {
    affection: 28, trust: 38, respect: 36, tension: 8, tags: ['clanmate'], lastEvent: 'Sparrowpelt trusts Petalfall to keep pace when the ledges get tight and the path drops away below them.',
  }, {
    affection: 30, trust: 34, respect: 32, tension: 10, tags: ['clanmate'], lastEvent: 'Petalfall gravitates toward Sparrowpelt when she wants steadier footing in more than one sense.',
  })

  setRelationshipPair(table, 'ebonyclaw', 'sharpclaw', {
    affection: 16, trust: 34, respect: 52, tension: 16, tags: ['clanmate'], lastEvent: 'Ebonyclaw respects Sharpclaw when his severity protects the camp instead of only bruising it.',
  }, {
    affection: 12, trust: 30, respect: 48, tension: 18, tags: ['clanmate'], lastEvent: 'Sharpclaw sees Ebonyclaw as one of the few warriors who already understands how easily a ledge path turns fatal.',
  })

  return table
}