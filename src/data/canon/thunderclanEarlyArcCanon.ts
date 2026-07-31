import type { CatCanonProfile, MoltProfile, RelationshipState } from '../../types'
import { COMMON_CANON_SOURCE_HIERARCHY, createCanonAudit, createCanonNote, createRelationshipTable, setRelationshipPair } from './canonHelpers'

export const CANON_SCOPE = 'ThunderClan during the Into the Wild window, before the Clan fractures around Tigerclaw.'

export const CANON_SOURCE_HIERARCHY = COMMON_CANON_SOURCE_HIERARCHY

const thunderClanMoltProfile: MoltProfile = {
  seasonalBias: {
    newleaf: 0.46,
    greenleaf: 0.14,
    leaffall: 0.32,
    leafbare: 0.22,
  },
  zones: ['chest', 'shoulder', 'flank', 'rump', 'tail-base'],
  looseFurColor: 0xd7c7a8,
  maxIntensity: 0.3,
}

const clanSource = 'ThunderClan first-arc novel window'

const audit = (appearanceNote: string, behaviorNote: string, relationshipNote: string, warnings: string[] = []) =>
  createCanonAudit(
    createCanonNote(appearanceNote, 'textual', clanSource),
    createCanonNote(behaviorNote, 'textual', clanSource),
    createCanonNote(relationshipNote, 'textual', clanSource),
    warnings,
  )

export const thunderClanCanonProfiles: CatCanonProfile[] = [
  {
    id: 'bluestar',
    name: 'Bluestar',
    role: 'leader',
    ageLabel: 'seasoned leader',
    appearance: {
      summary: 'A blue-gray she-cat with a pale muzzle, cold blue eyes, and the collected stillness of a cat who has led through too many crises.',
      furColor: 'blue-gray',
      markings: 'smoky blue-gray coat with a paler muzzle and chest',
      eyeColor: 'blue',
      eyeColorHex: 0x95c9ff,
      meshColor: 0x6d7585,
      accentColor: 0x939db0,
      patternType: 'smoky',
      patternColor: 0x535a67,
      chestColor: 0xc6cdd8,
      pawColor: 0xa9b2be,
      muzzleColor: 0xd3d9e2,
      markings3d: [
        { label: 'blue-gray mantle', zone: 'body', shape: 'smoke', color: 0x535a67, position: { x: 0.02, y: 0.3, z: 0 }, scale: { x: 1.06, y: 0.24, z: 0.34 }, opacity: 0.56 },
        { label: 'storm-dark shoulder shade', zone: 'shoulder', shape: 'patch', color: 0x818a99, position: { x: 0.34, y: 0.18, z: -0.22 }, scale: { x: 0.46, y: 0.18, z: 0.18 }, rotation: { z: -0.1 }, opacity: 0.42 },
      ],
      moltProfile: thunderClanMoltProfile,
      tailProfile: 'bushy',
      distinctiveFeatures: [],
      build: 'steady',
    },
    story: 'ThunderClan’s leader in the chosen slice. She is measured, burdened, and still resolutely protective of her Clan’s identity.',
    tendencies: ['weighs every choice', 'watches apprentices closely', 'protects ThunderClan pride'],
    traits: { compassion: 84, boldness: 72, patience: 78, playfulness: 14, ambition: 68, aggression: 22, sociability: 44, dutifulness: 94 },
    canonNotes: [createCanonNote('Leader of ThunderClan in the first-arc forest-clan window.', 'textual', clanSource)],
    canonAudit: audit(
      'Bluestar is consistently depicted as a blue-gray she-cat with blue eyes and a leader’s presence.',
      'Her baseline here should read as tired but decisive, with strong Clan-first instincts.',
      'Her strongest seeded relationships in this slice are to Tigerclaw, Spottedleaf, and the rising younger warriors.',
    ),
  },
  {
    id: 'tigerclaw',
    name: 'Tigerclaw',
    role: 'deputy',
    ageLabel: 'powerful deputy',
    appearance: {
      summary: 'A huge dark tabby tom with amber eyes, a broad head, and a heavy-striped pelt built for intimidation.',
      furColor: 'dark brown tabby',
      markings: 'bold black-brown stripes over a heavy dark tabby coat',
      eyeColor: 'amber',
      eyeColorHex: 0xe2a145,
      meshColor: 0x6d5237,
      accentColor: 0x8e6b49,
      patternType: 'spotted-tabby',
      patternColor: 0x312317,
      chestColor: 0x8f7151,
      pawColor: 0x816347,
      muzzleColor: 0x9a7957,
      markings3d: [
        { label: 'left shoulder stripe', zone: 'body', shape: 'stripe', color: 0x312317, position: { x: 0.36, y: 0.14, z: -0.36 }, scale: { x: 0.6, y: 0.14, z: 0.14 }, rotation: { y: -0.38 }, opacity: 0.88 },
        { label: 'right shoulder stripe', zone: 'body', shape: 'stripe', color: 0x312317, position: { x: 0.34, y: 0.14, z: 0.34 }, scale: { x: 0.6, y: 0.14, z: 0.14 }, rotation: { y: 0.4 }, opacity: 0.88 },
        { label: 'back stripe band', zone: 'body', shape: 'stripe', color: 0x3d2d1f, position: { x: 0.02, y: 0.3, z: 0 }, scale: { x: 0.96, y: 0.18, z: 0.22 }, opacity: 0.72 },
      ],
      moltProfile: thunderClanMoltProfile,
      tailProfile: 'bushy',
      distinctiveFeatures: [],
      build: 'broad',
    },
    story: 'ThunderClan’s deputy in the selected window. Forceful, competent, and already carrying too much hunger for control.',
    tendencies: ['presses patrols hard', 'guards status', 'meets doubt with force'],
    traits: { compassion: 18, boldness: 88, patience: 42, playfulness: 8, ambition: 96, aggression: 84, sociability: 24, dutifulness: 72 },
    canonNotes: [createCanonNote('Tigerclaw serves as ThunderClan deputy before his later betrayal.', 'textual', clanSource)],
    canonAudit: audit(
      'Tigerclaw is consistently portrayed as a massive dark tabby tom with an intimidating physical presence.',
      'His baseline here should read as dangerous, disciplined, and openly power-seeking beneath formal loyalty.',
      'His seeded tension should focus on Bluestar’s authority and Fireheart’s rise rather than invented grudges.',
    ),
  },
  {
    id: 'spottedleaf',
    name: 'Spottedleaf',
    role: 'medicine-cat',
    ageLabel: 'young medicine cat',
    appearance: {
      summary: 'A tortoiseshell medicine cat with warm amber eyes and a soft dappled pelt that stands out even in shadow.',
      furColor: 'tortoiseshell',
      markings: 'warm mottled black, ginger, and brown patches',
      eyeColor: 'amber',
      eyeColorHex: 0xe1aa4d,
      meshColor: 0x5a3d2f,
      accentColor: 0xc78249,
      patternType: 'mottled',
      patternColor: 0x2f2420,
      chestColor: 0xa87045,
      pawColor: 0x6c4b34,
      muzzleColor: 0xb07a52,
      markings3d: [
        { label: 'left ember patch', zone: 'body', shape: 'patch', color: 0xc78249, position: { x: 0.18, y: 0.18, z: -0.3 }, scale: { x: 0.52, y: 0.24, z: 0.18 }, opacity: 0.78 },
        { label: 'right ember patch', zone: 'rump', shape: 'patch', color: 0x99603c, position: { x: -0.18, y: 0.18, z: 0.28 }, scale: { x: 0.48, y: 0.22, z: 0.18 }, opacity: 0.74 },
      ],
      moltProfile: thunderClanMoltProfile,
      tailProfile: 'sleek',
      distinctiveFeatures: [],
      build: 'light',
    },
    story: 'ThunderClan’s medicine cat in the earliest first-arc slice. Gentle, perceptive, and already marked by unusual stillness.',
    tendencies: ['greets pain gently', 'studies omens in silence', 'moves softly through camp'],
    traits: { compassion: 92, boldness: 42, patience: 86, playfulness: 14, ambition: 18, aggression: 6, sociability: 52, dutifulness: 94 },
    canonNotes: [createCanonNote('Spottedleaf serves as ThunderClan’s medicine cat in the earliest first-arc camp slice.', 'textual', clanSource)],
    canonAudit: audit(
      'Spottedleaf is repeatedly described as a beautiful tortoiseshell medicine cat with amber eyes.',
      'Her baseline should read as warm, intuitive, and emotionally clear-eyed rather than dramatic.',
      'Her seeded relationship gravity belongs around Bluestar and the younger ThunderClan cats who trust her immediately.',
    ),
  },
  {
    id: 'fireheart',
    name: 'Fireheart',
    role: 'warrior',
    ageLabel: 'young warrior',
    appearance: {
      summary: 'A bright flame-colored tom with green eyes and a vivid coat that catches every shaft of forest light.',
      furColor: 'flame orange',
      markings: 'solid bright orange coat with a lighter chest and muzzle',
      eyeColor: 'green',
      eyeColorHex: 0x7dc85a,
      meshColor: 0xcc7a38,
      accentColor: 0xf0a152,
      patternType: 'solid',
      patternColor: 0xa15e29,
      chestColor: 0xf1c58a,
      pawColor: 0xe0a864,
      muzzleColor: 0xf2c892,
      markings3d: [{ label: 'shoulder glow', zone: 'shoulder', shape: 'patch', color: 0xf0a152, position: { x: 0.34, y: 0.18, z: -0.12 }, scale: { x: 0.4, y: 0.16, z: 0.16 }, opacity: 0.3 }],
      moltProfile: thunderClanMoltProfile,
      tailProfile: 'sleek',
      distinctiveFeatures: [],
      build: 'steady',
    },
    story: 'A young ThunderClan warrior still learning how much responsibility his conscience will force onto him.',
    tendencies: ['questions unfair orders', 'checks on friends', 'throws himself into danger quickly'],
    traits: { compassion: 88, boldness: 72, patience: 52, playfulness: 38, ambition: 58, aggression: 28, sociability: 74, dutifulness: 82 },
    canonNotes: [createCanonNote('Fireheart stands out as ThunderClan’s rising young warrior and moral center in the first arc.', 'textual', clanSource)],
    canonAudit: audit(
      'Fireheart is consistently a bright ginger tom with green eyes.',
      'His baseline here should read as loyal, empathetic, and quick to act when Clanmates are threatened.',
      'His core seeded bonds in this slice run through Bluestar, Graystripe, and the cats distrustful of Tigerclaw.',
    ),
  },
  {
    id: 'graystripe',
    name: 'Graystripe',
    role: 'warrior',
    ageLabel: 'young warrior',
    appearance: {
      summary: 'A large dark gray tom with broad stripes and a friendly open face that softens his size.',
      furColor: 'dark gray',
      markings: 'dark tabby striping over a smoke-gray coat',
      eyeColor: 'amber',
      eyeColorHex: 0xe6b05c,
      meshColor: 0x71737a,
      accentColor: 0x9598a1,
      patternType: 'spotted-tabby',
      patternColor: 0x4f5057,
      chestColor: 0xc9ccd3,
      pawColor: 0xafb2ba,
      muzzleColor: 0xd5d8de,
      markings3d: [
        { label: 'left flank stripe', zone: 'rump', shape: 'stripe', color: 0x4f5057, position: { x: -0.16, y: 0.18, z: -0.26 }, scale: { x: 0.44, y: 0.14, z: 0.14 }, rotation: { y: -0.34 }, opacity: 0.8 },
        { label: 'right flank stripe', zone: 'rump', shape: 'stripe', color: 0x4f5057, position: { x: -0.16, y: 0.18, z: 0.28 }, scale: { x: 0.44, y: 0.14, z: 0.14 }, rotation: { y: 0.36 }, opacity: 0.8 },
      ],
      moltProfile: thunderClanMoltProfile,
      tailProfile: 'bushy',
      distinctiveFeatures: [],
      build: 'broad',
    },
    story: 'A large-hearted ThunderClan warrior whose humor and appetite for closeness often pull him into conflict and loyalty at once.',
    tendencies: ['jokes through tension', 'follows friends fast', 'chooses feeling over caution'],
    traits: { compassion: 72, boldness: 66, patience: 34, playfulness: 58, ambition: 32, aggression: 26, sociability: 86, dutifulness: 58 },
    canonNotes: [createCanonNote('Graystripe is a broad dark gray warrior and Fireheart’s closest friend in the first arc.', 'textual', clanSource)],
    canonAudit: audit(
      'Graystripe is portrayed as a large dark gray tabby tom.',
      'His baseline here should read as warm, impulsive, and socially anchored rather than strategic.',
      'His seeded relationships should emphasize Fireheart, Sandstorm, and the authority figures trying to rein him in.',
    ),
  },
  {
    id: 'sandstorm',
    name: 'Sandstorm',
    role: 'warrior',
    ageLabel: 'young warrior',
    appearance: {
      summary: 'A pale ginger she-cat with green eyes, wind-light paws, and a clean sandy coat.',
      furColor: 'pale ginger',
      markings: 'light sandy coat with soft tabby warmth through the spine',
      eyeColor: 'green',
      eyeColorHex: 0x8ecf68,
      meshColor: 0xd4a56e,
      accentColor: 0xf0c08b,
      patternType: 'solid',
      patternColor: 0xb88455,
      chestColor: 0xf3d9b1,
      pawColor: 0xe1be93,
      muzzleColor: 0xf3d8b4,
      markings3d: [{ label: 'spine warmth', zone: 'body', shape: 'smoke', color: 0xb88455, position: { x: 0.02, y: 0.28, z: 0 }, scale: { x: 0.84, y: 0.2, z: 0.26 }, opacity: 0.3 }],
      moltProfile: thunderClanMoltProfile,
      tailProfile: 'sleek',
      distinctiveFeatures: [],
      build: 'light',
    },
    story: 'A sharp, athletic ThunderClan warrior who measures others quickly and refuses to be dismissed.',
    tendencies: ['pushes herself hard', 'answers slights immediately', 'settles only after the work is done'],
    traits: { compassion: 52, boldness: 76, patience: 44, playfulness: 42, ambition: 62, aggression: 46, sociability: 48, dutifulness: 72 },
    canonNotes: [createCanonNote('Sandstorm appears in the first arc as a pale ginger ThunderClan warrior.', 'textual', clanSource)],
    canonAudit: audit(
      'Sandstorm is presented as a light ginger she-cat with green eyes.',
      'Her baseline here should read as quick, proud, and intensely capable rather than carefree.',
      'Her seeded relationships should focus on Fireheart, Dustpelt, and the young-warrior social tangle around them.',
    ),
  },
  {
    id: 'dustpelt',
    name: 'Dustpelt',
    role: 'warrior',
    ageLabel: 'young warrior',
    appearance: {
      summary: 'A dark brown tom with amber eyes and a dust-dry pelt marked by darker tabby striping.',
      furColor: 'dark brown',
      markings: 'dust-brown coat with darker tabby striping',
      eyeColor: 'amber',
      eyeColorHex: 0xe0ab52,
      meshColor: 0x6a5038,
      accentColor: 0x8a6a4b,
      patternType: 'spotted-tabby',
      patternColor: 0x3f2f22,
      chestColor: 0x8b6e50,
      pawColor: 0x7a5e45,
      muzzleColor: 0x977758,
      markings3d: [
        { label: 'left shoulder stripe', zone: 'body', shape: 'stripe', color: 0x3f2f22, position: { x: 0.32, y: 0.16, z: -0.26 }, scale: { x: 0.42, y: 0.14, z: 0.12 }, rotation: { y: -0.26 }, opacity: 0.74 },
        { label: 'right shoulder stripe', zone: 'body', shape: 'stripe', color: 0x3f2f22, position: { x: 0.32, y: 0.16, z: 0.26 }, scale: { x: 0.42, y: 0.14, z: 0.12 }, rotation: { y: 0.26 }, opacity: 0.74 },
      ],
      moltProfile: thunderClanMoltProfile,
      tailProfile: 'bushy',
      distinctiveFeatures: [],
      build: 'steady',
    },
    story: 'A fierce young ThunderClan warrior who channels insecurity into work, loyalty, and easily-stoked rivalry.',
    tendencies: ['takes offense quickly', 'pushes patrols hard', 'tries to prove himself every day'],
    traits: { compassion: 34, boldness: 74, patience: 38, playfulness: 24, ambition: 78, aggression: 58, sociability: 40, dutifulness: 74 },
    canonNotes: [createCanonNote('Dustpelt is a dark brown ThunderClan warrior in the selected first-arc slice.', 'textual', clanSource)],
    canonAudit: audit(
      'Dustpelt is consistently described as a brown tabby ThunderClan tom.',
      'His baseline here should read as proud, defensive, and deeply invested in status inside the Clan.',
      'His seeded tension should center on Fireheart and the young-warrior pecking order, not invented outside drama.',
    ),
  },
]

export function createCanonRelationshipMap(catIds: string[]): Record<string, Record<string, RelationshipState>> {
  const table = createRelationshipTable(catIds)

  setRelationshipPair(table, 'bluestar', 'tigerclaw', {
    affection: 18, trust: 42, respect: 84, tension: 18, tags: ['leadership'], lastEvent: 'Bluestar still leans on Tigerclaw’s competence, even while watching his ambition carefully.',
  }, {
    affection: 10, trust: 30, respect: 70, tension: 26, tags: ['leadership'], lastEvent: 'Tigerclaw obeys Bluestar while measuring every weakness in her rule.',
  })

  setRelationshipPair(table, 'bluestar', 'spottedleaf', {
    affection: 42, trust: 78, respect: 84, tension: 4, tags: ['leadership'], lastEvent: 'Bluestar listens closely when Spottedleaf speaks quietly at the den mouth.',
  }, {
    affection: 40, trust: 82, respect: 76, tension: 4, tags: ['leadership'], lastEvent: 'Spottedleaf carries Bluestar’s burdens gently, even when the leader says little.',
  })

  setRelationshipPair(table, 'fireheart', 'graystripe', {
    affection: 78, trust: 82, respect: 52, tension: 10, tags: ['clanmate'], lastEvent: 'Fireheart trusts Graystripe to stand beside him when things turn ugly.',
  }, {
    affection: 82, trust: 80, respect: 48, tension: 12, tags: ['clanmate'], lastEvent: 'Graystripe drifts toward Fireheart whenever the camp tightens with stress.',
  })

  setRelationshipPair(table, 'fireheart', 'tigerclaw', {
    affection: -18, trust: -24, respect: 30, tension: 52, tags: ['friction'], lastEvent: 'Fireheart cannot shake the sense that Tigerclaw’s orders hide something darker.',
  }, {
    affection: -30, trust: -34, respect: 18, tension: 64, tags: ['friction'], lastEvent: 'Tigerclaw treats Fireheart as an obstacle that keeps refusing to disappear.',
  })

  setRelationshipPair(table, 'sandstorm', 'dustpelt', {
    affection: 24, trust: 34, respect: 46, tension: 18, tags: ['clanmate'], lastEvent: 'Sandstorm and Dustpelt keep pace with each other whenever patrol work turns serious.',
  }, {
    affection: 30, trust: 28, respect: 44, tension: 22, tags: ['clanmate'], lastEvent: 'Dustpelt expects Sandstorm to keep up with any challenge set in front of her.',
  })

  setRelationshipPair(table, 'sandstorm', 'fireheart', {
    affection: 16, trust: 22, respect: 38, tension: 22, tags: ['clanmate'], lastEvent: 'Sandstorm still sizes Fireheart up, even when she catches herself watching for him.',
  }, {
    affection: 24, trust: 28, respect: 40, tension: 18, tags: ['clanmate'], lastEvent: 'Fireheart sees Sandstorm’s sharpness long before he understands the warmth under it.',
  })

  return table
}