import type { CatCanonProfile, MoltProfile, RelationshipState } from '../../types'
import { COMMON_CANON_SOURCE_HIERARCHY, createCanonAudit, createCanonNote, createRelationshipTable, setRelationshipPair } from './canonHelpers'

export const CANON_SCOPE = 'ShadowClan during the Nightstar and Brokenstar aftermath, when the Clan is still recovering its footing.'

export const CANON_SOURCE_HIERARCHY = COMMON_CANON_SOURCE_HIERARCHY

const shadowClanMoltProfile: MoltProfile = {
  seasonalBias: {
    newleaf: 0.34,
    greenleaf: 0.12,
    leaffall: 0.4,
    leafbare: 0.28,
  },
  zones: ['shoulder', 'flank', 'rump', 'tail-base'],
  looseFurColor: 0xcbbda8,
  maxIntensity: 0.28,
}

const clanSource = 'ShadowClan early first-arc recovery window'

const audit = (appearanceNote: string, behaviorNote: string, relationshipNote: string, warnings: string[] = []) =>
  createCanonAudit(
    createCanonNote(appearanceNote, 'textual', clanSource),
    createCanonNote(behaviorNote, 'textual', clanSource),
    createCanonNote(relationshipNote, 'textual', clanSource),
    warnings,
  )

export const shadowClanCanonProfiles: CatCanonProfile[] = [
  {
    id: 'nightstar',
    name: 'Nightstar',
    role: 'leader',
    ageLabel: 'weary leader',
    appearance: {
      summary: 'A black tom with amber eyes, a worn pelt, and the thin, stubborn dignity of a cat carrying a damaged Clan uphill.',
      furColor: 'black',
      markings: 'smoky black coat with a paler muzzle and weathered shoulders',
      eyeColor: 'amber',
      eyeColorHex: 0xe0ab53,
      meshColor: 0x2d2d32,
      accentColor: 0x55545c,
      patternType: 'smoky',
      patternColor: 0x1c1c20,
      chestColor: 0x65636d,
      pawColor: 0x4e4d56,
      muzzleColor: 0x7b7882,
      markings3d: [{ label: 'weathered shoulder haze', zone: 'shoulder', shape: 'smoke', color: 0x55545c, position: { x: 0.3, y: 0.18, z: -0.16 }, scale: { x: 0.48, y: 0.18, z: 0.18 }, opacity: 0.38 }],
      moltProfile: shadowClanMoltProfile,
      tailProfile: 'bushy',
      distinctiveFeatures: [],
      build: 'steady',
    },
    story: 'ShadowClan’s leader in the aftermath of Brokenstar’s ruin. He is trying to hold legitimacy together faster than the Clan can heal.',
    tendencies: ['keeps moving through exhaustion', 'mistrusts easy hope', 'puts Clan survival ahead of comfort'],
    traits: { compassion: 54, boldness: 68, patience: 62, playfulness: 6, ambition: 58, aggression: 34, sociability: 24, dutifulness: 92 },
    canonNotes: [createCanonNote('Nightstar leads ShadowClan during its first-arc recovery from Brokenstar.', 'textual', clanSource)],
    canonAudit: audit(
      'Nightstar is described as a black ShadowClan tom.',
      'His baseline should read as tired, pragmatic, and determined to keep the Clan standing.',
      'His core seeded relationships belong around Blackfoot, Runningnose, and the warriors still choosing between loyalty and fear.',
    ),
  },
  {
    id: 'blackfoot',
    name: 'Blackfoot',
    role: 'deputy',
    ageLabel: 'hard deputy',
    appearance: {
      summary: 'A stocky dark brown tom with black paws and cold blue eyes, all severity and guarded strength.',
      furColor: 'dark brown',
      markings: 'dark brown coat with black paws and darker shoulder striping',
      eyeColor: 'blue',
      eyeColorHex: 0x92c6ff,
      meshColor: 0x5a4132,
      accentColor: 0x7e5b45,
      patternType: 'spotted-tabby',
      patternColor: 0x2a211b,
      chestColor: 0x7b5e49,
      pawColor: 0x1f1d20,
      muzzleColor: 0x8d6a53,
      markings3d: [
        { label: 'left shoulder shadow stripe', zone: 'body', shape: 'stripe', color: 0x2a211b, position: { x: 0.3, y: 0.18, z: -0.24 }, scale: { x: 0.42, y: 0.14, z: 0.12 }, rotation: { y: -0.28 }, opacity: 0.78 },
        { label: 'right shoulder shadow stripe', zone: 'body', shape: 'stripe', color: 0x2a211b, position: { x: 0.3, y: 0.18, z: 0.24 }, scale: { x: 0.42, y: 0.14, z: 0.12 }, rotation: { y: 0.28 }, opacity: 0.78 },
      ],
      moltProfile: shadowClanMoltProfile,
      tailProfile: 'bushy',
      distinctiveFeatures: [],
      build: 'broad',
    },
    story: 'ShadowClan’s deputy in the recovery slice. Hardened by the old regime, he protects the Clan through force and brutal persistence.',
    tendencies: ['holds the line physically', 'tests weakness fast', 'keeps old loyalties buried under work'],
    traits: { compassion: 22, boldness: 86, patience: 44, playfulness: 4, ambition: 74, aggression: 72, sociability: 18, dutifulness: 80 },
    canonNotes: [createCanonNote('Blackfoot serves as ShadowClan deputy in this selected window.', 'textual', clanSource)],
    canonAudit: audit(
      'Blackfoot is characterized as a dark tom with distinct black paws.',
      'His baseline here should read as hard, formidable, and still marked by Brokenstar-era damage.',
      'His seeded relationships should emphasize Nightstar, Runningnose, and the Clanmates who still fear him.',
    ),
  },
  {
    id: 'runningnose',
    name: 'Runningnose',
    role: 'medicine-cat',
    ageLabel: 'younger medicine cat',
    appearance: {
      summary: 'A mottled gray-brown tom with pale eyes and a perpetually worn, thoughtful look.',
      furColor: 'gray-brown',
      markings: 'soft mottled gray-brown coat with darker ears and back',
      eyeColor: 'pale amber',
      eyeColorHex: 0xd3b37a,
      meshColor: 0x6d6054,
      accentColor: 0x8d7d6c,
      patternType: 'mottled',
      patternColor: 0x4f463d,
      chestColor: 0xa18f7d,
      pawColor: 0x857766,
      muzzleColor: 0xb09a86,
      markings3d: [{ label: 'back mottle', zone: 'body', shape: 'mottle', color: 0x4f463d, position: { x: 0.04, y: 0.28, z: 0 }, scale: { x: 0.9, y: 0.22, z: 0.28 }, opacity: 0.6 }],
      moltProfile: shadowClanMoltProfile,
      tailProfile: 'sleek',
      distinctiveFeatures: [],
      build: 'light',
    },
    story: 'ShadowClan’s medicine cat in a period when every injury and cough still feels like proof that the Clan might not recover in time.',
    tendencies: ['triages quietly', 'worries in silence', 'keeps herbs close at paw'],
    traits: { compassion: 88, boldness: 24, patience: 84, playfulness: 10, ambition: 16, aggression: 8, sociability: 34, dutifulness: 96 },
    canonNotes: [createCanonNote('Runningnose serves as ShadowClan’s medicine cat during the first-arc recovery period.', 'textual', clanSource)],
    canonAudit: audit(
      'Runningnose is consistently portrayed as ShadowClan’s anxious but reliable medicine cat.',
      'His baseline should read as dutiful, fretful, and overextended rather than passive.',
      'His seeded relationship gravity belongs with Nightstar and the Clanmates who depend on him when the camp is strained.',
    ),
  },
  {
    id: 'cinderfur',
    name: 'Cinderfur',
    role: 'warrior',
    ageLabel: 'seasoned warrior',
    appearance: {
      summary: 'A smoky dark tom with yellow eyes and a coat dark enough to disappear into pine shade.',
      furColor: 'charcoal gray',
      markings: 'smoky charcoal coat with darker spine shading',
      eyeColor: 'yellow',
      eyeColorHex: 0xe0c257,
      meshColor: 0x47484d,
      accentColor: 0x6b6c73,
      patternType: 'smoky',
      patternColor: 0x2b2c30,
      chestColor: 0x82838b,
      pawColor: 0x666770,
      muzzleColor: 0x93959e,
      markings3d: [{ label: 'charcoal mantle', zone: 'body', shape: 'smoke', color: 0x2b2c30, position: { x: 0.02, y: 0.28, z: 0 }, scale: { x: 0.92, y: 0.22, z: 0.28 }, opacity: 0.54 }],
      moltProfile: shadowClanMoltProfile,
      tailProfile: 'bushy',
      distinctiveFeatures: [],
      build: 'steady',
    },
    story: 'A seasoned ShadowClan warrior who values discipline, survival, and not showing weakness in front of an already-damaged camp.',
    tendencies: ['keeps camp moving', 'measures strangers coldly', 'follows pressure with action'],
    traits: { compassion: 32, boldness: 70, patience: 52, playfulness: 6, ambition: 52, aggression: 48, sociability: 20, dutifulness: 78 },
    canonNotes: [createCanonNote('Cinderfur is one of the harder-edged ShadowClan warriors in the first arc.', 'textual', clanSource)],
    canonAudit: audit(
      'Cinderfur is a dark ShadowClan tom associated with the Clan’s harsher edge.',
      'His baseline should read as disciplined and suspicious rather than chaotic.',
      'His seeded ties should reinforce ShadowClan’s survival-first internal tone.',
    ),
  },
  {
    id: 'stumpytail',
    name: 'Stumpytail',
    role: 'warrior',
    ageLabel: 'rough warrior',
    appearance: {
      summary: 'A dark tabby tom with a thick neck, amber eyes, and a short blunt tail that changes his whole silhouette.',
      furColor: 'dark tabby',
      markings: 'dark mottled tabby striping over a coarse brown coat',
      eyeColor: 'amber',
      eyeColorHex: 0xe2aa59,
      meshColor: 0x654e3b,
      accentColor: 0x88664a,
      patternType: 'spotted-tabby',
      patternColor: 0x392b21,
      chestColor: 0x8e6e51,
      pawColor: 0x745a42,
      muzzleColor: 0xa07f60,
      markings3d: [{ label: 'rump striping', zone: 'rump', shape: 'stripe', color: 0x392b21, position: { x: -0.08, y: 0.18, z: 0 }, scale: { x: 0.5, y: 0.16, z: 0.26 }, opacity: 0.7 }],
      moltProfile: shadowClanMoltProfile,
      tailProfile: 'sleek',
      distinctiveFeatures: [{ type: 'tail-kink', label: 'short blunt tail', placement: 'tail' }],
      build: 'broad',
    },
    story: 'A hard-bitten ShadowClan warrior who reads every challenge as a contest of survival and rank.',
    tendencies: ['leans into conflict', 'crowds weaker voices', 'answers fear with more force'],
    traits: { compassion: 16, boldness: 78, patience: 28, playfulness: 4, ambition: 66, aggression: 82, sociability: 14, dutifulness: 62 },
    canonNotes: [createCanonNote('Stumpytail is remembered as one of ShadowClan’s rougher warriors in the first arc.', 'textual', clanSource)],
    canonAudit: audit(
      'Stumpytail’s recognizable silhouette comes from his shortened tail and rough physical presence.',
      'His baseline should read as confrontational and status-minded.',
      'His seeded relationships should sharpen ShadowClan’s internal tension rather than invent outside softness.',
    ),
  },
  {
    id: 'tangleburr',
    name: 'Tangleburr',
    role: 'warrior',
    ageLabel: 'older warrior',
    appearance: {
      summary: 'A dark brindled she-cat with narrowed eyes and a coarse coat roughened by marsh damp.',
      furColor: 'dark brindled brown',
      markings: 'brindled brown and black mottling through a rough marsh-dark coat',
      eyeColor: 'amber',
      eyeColorHex: 0xd7a45d,
      meshColor: 0x5f4737,
      accentColor: 0x7f6148,
      patternType: 'mottled',
      patternColor: 0x352820,
      chestColor: 0x85644a,
      pawColor: 0x6e543d,
      muzzleColor: 0x97725a,
      markings3d: [
        { label: 'left brindle patch', zone: 'body', shape: 'mottle', color: 0x352820, position: { x: 0.2, y: 0.18, z: -0.3 }, scale: { x: 0.52, y: 0.22, z: 0.18 }, opacity: 0.62 },
        { label: 'right brindle patch', zone: 'rump', shape: 'mottle', color: 0x4a382b, position: { x: -0.14, y: 0.18, z: 0.24 }, scale: { x: 0.48, y: 0.2, z: 0.18 }, opacity: 0.58 },
      ],
      moltProfile: shadowClanMoltProfile,
      tailProfile: 'bushy',
      distinctiveFeatures: [],
      build: 'steady',
    },
    story: 'An older ShadowClan warrior with a sharp tongue, long memory, and no appetite for sentimentality.',
    tendencies: ['remembers every slight', 'keeps camp gossip brutal', 'expects the young to harden fast'],
    traits: { compassion: 20, boldness: 62, patience: 48, playfulness: 4, ambition: 44, aggression: 54, sociability: 18, dutifulness: 68 },
    canonNotes: [createCanonNote('Tangleburr is part of ShadowClan’s older, harsher warrior generation in the first arc.', 'textual', clanSource)],
    canonAudit: audit(
      'Tangleburr should read visually as older, rougher, and marsh-dark rather than sleek.',
      'Her behavior baseline should emphasize suspicion, severity, and institutional memory.',
      'Her seeded ties should support the Clan’s strained recovery atmosphere.',
    ),
  },
  {
    id: 'wetfoot',
    name: 'Wetfoot',
    role: 'warrior',
    ageLabel: 'quiet warrior',
    appearance: {
      summary: 'A dark gray tom with a lighter chest and paws darkened by mud and marsh water.',
      furColor: 'dark gray',
      markings: 'dark smoke-gray coat with lighter chest and muddy paws',
      eyeColor: 'green',
      eyeColorHex: 0x8dbb76,
      meshColor: 0x5b5d63,
      accentColor: 0x7c7f86,
      patternType: 'solid',
      patternColor: 0x43454b,
      chestColor: 0xa9adb4,
      pawColor: 0x463f3c,
      muzzleColor: 0xbbbec5,
      markings3d: [{ label: 'shoulder smoke', zone: 'shoulder', shape: 'smoke', color: 0x43454b, position: { x: 0.32, y: 0.18, z: 0.1 }, scale: { x: 0.42, y: 0.18, z: 0.18 }, opacity: 0.34 }],
      moltProfile: shadowClanMoltProfile,
      tailProfile: 'sleek',
      distinctiveFeatures: [],
      build: 'light',
    },
    story: 'A quieter ShadowClan warrior who survives by noticing where the rest of camp is about to put its claws.',
    tendencies: ['keeps out of the loudest fights', 'reads camp mood fast', 'stays moving on difficult patrols'],
    traits: { compassion: 40, boldness: 48, patience: 62, playfulness: 12, ambition: 28, aggression: 24, sociability: 22, dutifulness: 70 },
    canonNotes: [createCanonNote('Wetfoot is one of the steadier ShadowClan warriors present in the first-arc recovery window.', 'textual', clanSource)],
    canonAudit: audit(
      'Wetfoot should read visually as damp-dark, wary, and marsh-adapted.',
      'His behavior baseline should be quiet competence rather than bravado.',
      'His seeded relationships should balance ShadowClan’s louder, harsher personalities.',
    ),
  },
]

export function createCanonRelationshipMap(catIds: string[]): Record<string, Record<string, RelationshipState>> {
  const table = createRelationshipTable(catIds)

  setRelationshipPair(table, 'nightstar', 'blackfoot', {
    affection: 16, trust: 52, respect: 82, tension: 18, tags: ['leadership'], lastEvent: 'Nightstar leans on Blackfoot because the Clan still needs strength more than grace.',
  }, {
    affection: 12, trust: 44, respect: 74, tension: 22, tags: ['leadership'], lastEvent: 'Blackfoot obeys Nightstar, though obedience still sits awkwardly on him.',
  })

  setRelationshipPair(table, 'nightstar', 'runningnose', {
    affection: 30, trust: 74, respect: 70, tension: 8, tags: ['leadership'], lastEvent: 'Nightstar listens when Runningnose warns that the Clan is still too brittle to take another blow.',
  }, {
    affection: 36, trust: 70, respect: 64, tension: 10, tags: ['leadership'], lastEvent: 'Runningnose sees how little room Nightstar has left for mistakes.',
  })

  setRelationshipPair(table, 'blackfoot', 'runningnose', {
    affection: 6, trust: 22, respect: 40, tension: 24, tags: ['clanmate'], lastEvent: 'Blackfoot trusts Runningnose to keep cats alive, even when he dislikes how often that means waiting.',
  }, {
    affection: 10, trust: 18, respect: 42, tension: 28, tags: ['clanmate'], lastEvent: 'Runningnose braces whenever Blackfoot’s patience runs thin.',
  })

  setRelationshipPair(table, 'blackfoot', 'stumpytail', {
    affection: 18, trust: 40, respect: 58, tension: 14, tags: ['clanmate'], lastEvent: 'Blackfoot trusts Stumpytail to be brutal when a patrol needs brute force.',
  }, {
    affection: 20, trust: 36, respect: 54, tension: 18, tags: ['clanmate'], lastEvent: 'Stumpytail follows Blackfoot because he knows what a hard order sounds like.',
  })

  setRelationshipPair(table, 'tangleburr', 'wetfoot', {
    affection: 8, trust: 20, respect: 34, tension: 20, tags: ['clanmate'], lastEvent: 'Tangleburr treats Wetfoot’s caution as useful only when it produces results.',
  }, {
    affection: 12, trust: 18, respect: 28, tension: 16, tags: ['clanmate'], lastEvent: 'Wetfoot keeps Tangleburr informed just enough to stay out of her claws.',
  })

  setRelationshipPair(table, 'cinderfur', 'stumpytail', {
    affection: 10, trust: 32, respect: 44, tension: 22, tags: ['friction'], lastEvent: 'Cinderfur and Stumpytail work together well until both decide they should lead the fight.',
  }, {
    affection: 6, trust: 28, respect: 40, tension: 26, tags: ['friction'], lastEvent: 'Stumpytail respects Cinderfur’s hardness but hates taking a step back for him.',
  })

  return table
}