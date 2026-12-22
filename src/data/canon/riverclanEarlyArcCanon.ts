import type { AppearanceDescriptor, CatCanonProfile, CoatMarkingDescriptor, DistinctiveFeature, MoltProfile, RelationshipState } from '../../types'
import { COMMON_CANON_SOURCE_HIERARCHY, createCanonAudit, createCanonNote, createRelationshipTable, setRelationshipPair } from './canonHelpers'

/**
 * One fixed point in time, so ranks and kin never contradict each other:
 * RiverClan's forest camp early in Forest of Secrets, before the river floods. Crookedstar leads, Leopardfur
 * is deputy (Oakheart and Whiteclaw are both dead), Mudfur is medicine cat, Silverstream is a warrior,
 * Mistyfoot is a queen with four kits, Graypool is an elder, and Stonefur and Blackclaw each have an
 * apprentice. The kits' ages and how far the two apprentices' training has got are estimates.
 */
export const CANON_SCOPE =
  'RiverClan in the forest territories early in Forest of Secrets, before the flood: Crookedstar leads, Leopardfur is deputy, Mudfur is medicine cat, and Mistyfoot is nursing four kits.'

export const CANON_SOURCE_HIERARCHY = COMMON_CANON_SOURCE_HIERARCHY

// Checked against reference pages that summarize the novels, not against the novels' own text.
const SOURCE = 'The Prophecies Begin era novels, as summarized by online reference pages'

// RiverClan coats are thick, glossy, and water-shedding, so seasonal molt stays light.
const riverClanMoltProfile: MoltProfile = {
  seasonalBias: {
    newleaf: 0.58,
    greenleaf: 0.12,
    leaffall: 0.34,
    leafbare: 0.18,
  },
  zones: ['chest', 'shoulder', 'flank', 'rump', 'tail-base'],
  looseFurColor: 0xd8d1c4,
  maxIntensity: 0.34,
}

interface CoatSpec {
  summary: string
  furColor: string
  markings: string
  eyeColor: string
  eye: number
  base: number
  accent: number
  pattern: number
  chest: number
  muzzle: number
  paws: number
  patternType: AppearanceDescriptor['patternType']
  tailProfile: AppearanceDescriptor['tailProfile']
  build: AppearanceDescriptor['build']
  markings3d: CoatMarkingDescriptor[]
  distinctiveFeatures?: DistinctiveFeature[]
}

const coat = (spec: CoatSpec): AppearanceDescriptor => ({
  summary: spec.summary,
  furColor: spec.furColor,
  markings: spec.markings,
  eyeColor: spec.eyeColor,
  eyeColorHex: spec.eye,
  palette: {
    base: spec.base,
    accent: spec.accent,
    markings: spec.pattern,
    chest: spec.chest,
    muzzle: spec.muzzle,
    paws: spec.paws,
    eye: spec.eye,
  },
  meshColor: spec.base,
  accentColor: spec.accent,
  patternType: spec.patternType,
  patternColor: spec.pattern,
  chestColor: spec.chest,
  pawColor: spec.paws,
  muzzleColor: spec.muzzle,
  markings3d: spec.markings3d,
  moltProfile: riverClanMoltProfile,
  tailProfile: spec.tailProfile,
  distinctiveFeatures: spec.distinctiveFeatures ?? [],
  build: spec.build,
})

const tabbyStripes = (color: number, opacity = 0.7): CoatMarkingDescriptor[] => [
  { label: 'shoulder stripe', zone: 'body', shape: 'stripe', color, position: { x: 0.4, y: 0.24, z: 0 }, scale: { x: 0.12, y: 0.24, z: 0.44 }, opacity },
  { label: 'mid-back stripe', zone: 'body', shape: 'stripe', color, position: { x: 0.1, y: 0.27, z: 0 }, scale: { x: 0.12, y: 0.24, z: 0.46 }, opacity },
  { label: 'flank stripe', zone: 'body', shape: 'stripe', color, position: { x: -0.2, y: 0.26, z: 0 }, scale: { x: 0.12, y: 0.24, z: 0.44 }, opacity },
  { label: 'tail ring', zone: 'tail-base', shape: 'stripe', color, position: { x: -0.42, y: 0, z: 0 }, scale: { x: 0.14, y: 0.22, z: 0.22 }, opacity },
]

export const riverClanCanonProfiles: CatCanonProfile[] = [
  {
    id: 'crookedstar',
    name: 'Crookedstar',
    role: 'leader',
    ageLabel: 'aging leader',
    appearance: coat({
      summary: 'A huge, pale brown tabby tom with green eyes and a jaw that sits badly twisted to one side.',
      furColor: 'light brown tabby',
      markings: 'darker brown tabby stripes over a pale brown coat, with a twisted jaw',
      eyeColor: 'green',
      eye: 0x7fbf5a,
      base: 0xb39368,
      accent: 0xdcc8a4,
      pattern: 0x6f5334,
      chest: 0xdcc8a4,
      muzzle: 0xe4d2b2,
      paws: 0xc9ab80,
      patternType: 'spotted-tabby',
      tailProfile: 'bushy',
      build: 'broad',
      markings3d: tabbyStripes(0x6f5334, 0.72),
      distinctiveFeatures: [{ type: 'crooked-jaw', label: 'twisted jaw', placement: 'muzzle' }],
    }),
    story:
      'RiverClan’s leader. He has led the Clan through many seasons, has outlived most of the cats he grew up beside, and now guards his daughter Silverstream and his Clan with the same stubborn care.',
    backstory:
      'He broke his jaw in an accident as a kit and carried the name it earned him all the way to leadership. His brother Oakheart served as his deputy until falling in the fight over Sunningrocks; Crookedstar named Leopardfur in his place.',
    tendencies: ['steadies disputes before they sour', 'keeps an eye on Silverstream', 'puts the Clan’s hunting grounds first'],
    traits: {
      compassion: 80,
      boldness: 74,
      patience: 68,
      playfulness: 24,
      ambition: 74,
      aggression: 38,
      sociability: 56,
      dutifulness: 92,
    },
    canonNotes: [createCanonNote('Leader of RiverClan throughout the first arc; Silverstream is his daughter and Oakheart was his brother.', 'textual', SOURCE)],
    canonAudit: createCanonAudit(
      createCanonNote('A huge light brown tabby with green eyes and a twisted jaw.', 'textual', SOURCE),
      createCanonNote('Shown as a proud, protective leader who is deeply attached to his kin.', 'textual', SOURCE),
      createCanonNote('Father of Silverstream by Willowbreeze; brother of the late deputy Oakheart; relies on Mudfur’s counsel.', 'textual', SOURCE),
    ),
  },
  {
    id: 'leopardfur',
    name: 'Leopardfur',
    role: 'deputy',
    ageLabel: 'deputy',
    appearance: coat({
      summary: 'A sleek golden tabby she-cat with amber eyes and unusual dark spots dappling her coat.',
      furColor: 'spotted golden tabby',
      markings: 'dark leopard-like spots across a glossy golden coat',
      eyeColor: 'amber',
      eye: 0xe0a23c,
      base: 0xd5b06a,
      accent: 0x7c5730,
      pattern: 0x6a4522,
      chest: 0xf0ddb0,
      muzzle: 0xf1ddb7,
      paws: 0xe1c78a,
      patternType: 'spotted-tabby',
      tailProfile: 'sleek',
      build: 'light',
      markings3d: [
        { label: 'left shoulder spot', zone: 'body', shape: 'spot', color: 0x5f3d1e, position: { x: 0.44, y: 0.14, z: -0.42 }, scale: { x: 0.58, y: 0.3, z: 0.22 }, rotation: { y: -0.34 }, opacity: 0.88 },
        { label: 'right shoulder spot', zone: 'body', shape: 'spot', color: 0x5f3d1e, position: { x: 0.48, y: 0.1, z: 0.38 }, scale: { x: 0.62, y: 0.28, z: 0.22 }, rotation: { y: 0.38 }, opacity: 0.88 },
        { label: 'mid-back spot', zone: 'body', shape: 'spot', color: 0x6a4522, position: { x: 0.04, y: 0.26, z: 0.04 }, scale: { x: 0.68, y: 0.3, z: 0.18 }, rotation: { z: 0.18 }, opacity: 0.82 },
        { label: 'left flank spot', zone: 'rump', shape: 'spot', color: 0x5a3719, position: { x: -0.08, y: 0.16, z: -0.28 }, scale: { x: 0.46, y: 0.24, z: 0.18 }, rotation: { y: -0.4 }, opacity: 0.86 },
        { label: 'right flank spot', zone: 'rump', shape: 'spot', color: 0x5a3719, position: { x: -0.08, y: 0.18, z: 0.3 }, scale: { x: 0.42, y: 0.24, z: 0.18 }, rotation: { y: 0.36 }, opacity: 0.86 },
        { label: 'tail spots', zone: 'tail-base', shape: 'spot', color: 0x5f3d1e, position: { x: -0.38, y: 0, z: 0 }, scale: { x: 0.4, y: 0.2, z: 0.2 }, opacity: 0.84 },
      ],
    }),
    story:
      'Crookedstar’s deputy since Oakheart fell. Proud, exacting, and fierce about RiverClan’s standing among the Clans, she drives patrols hard and expects every warrior to keep up.',
    backstory:
      'Mudfur’s daughter, born while he was still a warrior. Her mother Brightsky died soon after the kitting, and another queen nursed her. She was made deputy after Oakheart was killed at Sunningrocks and means to prove the choice was right.',
    tendencies: ['takes patrols seriously', 'expects discipline', 'bristles at any slight to RiverClan'],
    traits: {
      compassion: 40,
      boldness: 82,
      patience: 52,
      playfulness: 18,
      ambition: 91,
      aggression: 60,
      sociability: 36,
      dutifulness: 90,
    },
    canonNotes: [createCanonNote('Named deputy after Oakheart’s death; Mudfur is her father.', 'textual', SOURCE)],
    canonAudit: createCanonAudit(
      createCanonNote('Listed as an unusually spotted golden tabby she-cat; with amber eyes.', 'textual', SOURCE),
      createCanonNote('Shown as proud, demanding, and hostile toward anything she reads as a threat to RiverClan.', 'textual', SOURCE),
      createCanonNote('Daughter of Mudfur and Brightsky. Friction with individual warriors is a gameplay inference from her strict manner.', 'inference', SOURCE),
    ),
  },
  {
    id: 'mudfur',
    name: 'Mudfur',
    role: 'medicine-cat',
    ageLabel: 'older medicine cat',
    appearance: coat({
      summary: 'A long-furred, light brown tom with amber eyes and a shaggy mottled coat, paler underneath.',
      furColor: 'light brown',
      markings: 'long mottled light brown fur with a darker spine',
      eyeColor: 'amber',
      eye: 0xe5ad45,
      base: 0xa98562,
      accent: 0xcdb08c,
      pattern: 0x7a5c40,
      chest: 0xcdb08c,
      muzzle: 0xd6bd9c,
      paws: 0xb9976f,
      patternType: 'mottled',
      tailProfile: 'bushy',
      build: 'steady',
      markings3d: [
        { label: 'darker spine mottle', zone: 'body', shape: 'mottle', color: 0x7a5c40, position: { x: 0.08, y: 0.26, z: 0 }, scale: { x: 1.0, y: 0.28, z: 0.32 }, opacity: 0.66 },
        { label: 'left flank mottle', zone: 'body', shape: 'mottle', color: 0x8c6b4a, position: { x: 0.22, y: 0.12, z: -0.34 }, scale: { x: 0.62, y: 0.28, z: 0.24 }, rotation: { y: -0.24 }, opacity: 0.54 },
        { label: 'right flank mottle', zone: 'body', shape: 'mottle', color: 0x8c6b4a, position: { x: -0.18, y: 0.18, z: 0.3 }, scale: { x: 0.7, y: 0.34, z: 0.22 }, rotation: { y: 0.28 }, opacity: 0.54 },
        { label: 'shaggy tail band', zone: 'tail-base', shape: 'patch', color: 0x7a5c40, position: { x: -0.48, y: 0, z: 0 }, scale: { x: 0.58, y: 0.22, z: 0.22 }, opacity: 0.6 },
      ],
    }),
    story:
      'RiverClan’s medicine cat. Calm, watchful, and plain-spoken, he tends the Clan from his reed den and reads the river for signs from StarClan.',
    backstory:
      'He fought as a warrior for many seasons before giving up his claws to walk the medicine cat’s path. Leopardfur is his daughter from those earlier days.',
    tendencies: ['checks coughs and scrapes early', 'keeps to the den edge', 'answers distress without fuss'],
    traits: {
      compassion: 88,
      boldness: 44,
      patience: 86,
      playfulness: 12,
      ambition: 20,
      aggression: 16,
      sociability: 44,
      dutifulness: 95,
    },
    canonNotes: [createCanonNote('Medicine cat of RiverClan in the first arc; a former warrior and the father of Leopardfur by Brightsky.', 'textual', SOURCE)],
    canonAudit: createCanonAudit(
      createCanonNote('Listed as a long-haired light brown tom.', 'textual', SOURCE),
      createCanonNote('Shown as a steady, practical healer.', 'textual', SOURCE),
      createCanonNote('Father of Leopardfur; advises Crookedstar. He is not kin to Silverstream.', 'textual', SOURCE),
    ),
  },
  {
    id: 'blackclaw',
    name: 'Blackclaw',
    role: 'warrior',
    ageLabel: 'warrior',
    appearance: coat({
      summary: 'A lean, smoky black tom with green eyes, long legs, broad shoulders, and a torn ear-tip.',
      furColor: 'smoky black',
      markings: 'smoke-black coat with a slightly paler charcoal underside',
      eyeColor: 'green',
      eye: 0x84c062,
      base: 0x24282e,
      accent: 0x525760,
      pattern: 0x3a3f47,
      chest: 0x43484f,
      muzzle: 0x585e67,
      paws: 0x4a5058,
      patternType: 'smoky',
      tailProfile: 'sleek',
      build: 'steady',
      markings3d: [
        { label: 'charcoal underside', zone: 'chest', shape: 'patch', color: 0x43484f, position: { x: 0.02, y: 0.1, z: 0 }, scale: { x: 0.58, y: 0.28, z: 0.36 }, opacity: 0.66 },
        { label: 'black spine shadow', zone: 'body', shape: 'smoke', color: 0x13161a, position: { x: 0.02, y: 0.28, z: 0 }, scale: { x: 1.0, y: 0.18, z: 0.3 }, opacity: 0.5 },
        { label: 'tail shadow', zone: 'tail-base', shape: 'smoke', color: 0x13161a, position: { x: -0.42, y: 0, z: 0 }, scale: { x: 0.56, y: 0.18, z: 0.18 }, opacity: 0.52 },
      ],
      distinctiveFeatures: [{ type: 'ear-notch', label: 'torn ear-tip', side: 'left', appendage: 'left-ear', severity: 0.35, permanent: true, healed: true }],
    }),
    story:
      'A hard-bitten RiverClan warrior who meets pressure with his claws out. He is training Heavypaw, and he is the father of Mistyfoot’s kits, though he is gruff about showing it.',
    tendencies: ['tests boundaries', 'grumbles first', 'pushes his apprentice hard'],
    traits: {
      compassion: 28,
      boldness: 79,
      patience: 26,
      playfulness: 22,
      ambition: 64,
      aggression: 80,
      sociability: 30,
      dutifulness: 68,
    },
    canonNotes: [createCanonNote('A RiverClan warrior of this period and mentor to Heavypaw.', 'textual', SOURCE)],
    canonAudit: createCanonAudit(
      createCanonNote('A lean smoky black tom with green eyes and a torn ear-tip.', 'textual', SOURCE),
      createCanonNote('Portrayed as one of the Clan’s more aggressive warriors.', 'textual', SOURCE),
      createCanonNote('Mentor of Heavypaw. Named as the father of Mistyfoot’s kits in later material. Seeded friction with Stonefur is a gameplay inference.', 'inference', SOURCE),
    ),
  },
  {
    id: 'stonefur',
    name: 'Stonefur',
    role: 'warrior',
    ageLabel: 'warrior',
    appearance: coat({
      summary: 'A stocky, thick-furred blue-gray tom with blue eyes, broad shoulders, and battle-scarred ears, one of them shredded.',
      furColor: 'blue-gray',
      markings: 'thick blue-gray coat with a darker back and battle-scarred ears',
      eyeColor: 'blue',
      eye: 0x9dd3f5,
      base: 0x697b90,
      accent: 0xc0ccd9,
      pattern: 0x556574,
      chest: 0xcfd9e4,
      muzzle: 0xdde5ee,
      paws: 0xbdc9d5,
      patternType: 'smoky',
      tailProfile: 'bushy',
      build: 'broad',
      markings3d: [
        { label: 'stone-dark back', zone: 'body', shape: 'smoke', color: 0x4f5f70, position: { x: -0.02, y: 0.3, z: 0 }, scale: { x: 1.2, y: 0.24, z: 0.42 }, opacity: 0.78 },
        { label: 'broad ruff', zone: 'chest', shape: 'patch', color: 0x74879a, position: { x: 0.08, y: 0.18, z: 0 }, scale: { x: 0.56, y: 0.26, z: 0.32 }, opacity: 0.52 },
        { label: 'thick tail shadow', zone: 'tail-base', shape: 'smoke', color: 0x4f5f70, position: { x: -0.44, y: 0, z: 0 }, scale: { x: 0.68, y: 0.22, z: 0.22 }, opacity: 0.74 },
      ],
      distinctiveFeatures: [
        { type: 'ear-notch', label: 'battle-nicked left ear', side: 'left', appendage: 'left-ear', severity: 0.6, permanent: true, healed: true },
        { type: 'torn-ear', label: 'shredded right ear', side: 'right', appendage: 'right-ear', severity: 0.8, permanent: true, healed: true },
      ],
    }),
    story:
      'A steady, honorable warrior who would rather stand his ground than start a fight. He is Mistyfoot’s littermate and Shadepaw’s mentor.',
    backstory:
      'He and Mistyfoot were raised in the nursery by Graypool, and Oakheart was their father. The warrior code matters to him more than any cat’s approval.',
    tendencies: ['stands his ground', 'watches over his apprentice', 'holds to the warrior code'],
    traits: {
      compassion: 62,
      boldness: 78,
      patience: 66,
      playfulness: 30,
      ambition: 48,
      aggression: 46,
      sociability: 50,
      dutifulness: 88,
    },
    canonNotes: [createCanonNote('RiverClan warrior, littermate of Mistyfoot, raised by Graypool; mentor to Shadepaw.', 'textual', SOURCE)],
    canonAudit: createCanonAudit(
      createCanonNote('Listed as a gray tom with battle-scarred ears; reference pages agree on a blue-gray coat and blue eyes.', 'textual', SOURCE),
      createCanonNote('Shown as loyal, level-headed, and principled.', 'textual', SOURCE),
      createCanonNote('Littermate of Mistyfoot; son of Oakheart; fostered by Graypool; mentor of Shadepaw.', 'textual', SOURCE),
    ),
  },
  {
    id: 'loudbelly',
    name: 'Loudbelly',
    role: 'warrior',
    ageLabel: 'warrior',
    appearance: coat({
      summary: 'A solid dark brown tom with amber eyes and a glossy, well-fed coat.',
      furColor: 'dark brown',
      markings: 'plain dark brown coat with a slightly paler chest',
      eyeColor: 'amber',
      eye: 0xd9a441,
      base: 0x5a4331,
      accent: 0x8a6748,
      pattern: 0x473424,
      chest: 0x7b5d44,
      muzzle: 0x8a684d,
      paws: 0x6b4f3a,
      patternType: 'solid',
      tailProfile: 'sleek',
      build: 'steady',
      markings3d: [
        { label: 'dark spine', zone: 'body', shape: 'smoke', color: 0x3f2d20, position: { x: 0.04, y: 0.28, z: 0 }, scale: { x: 1.04, y: 0.2, z: 0.32 }, opacity: 0.5 },
        { label: 'paler chest', zone: 'chest', shape: 'patch', color: 0x8a6748, position: { x: 0.04, y: 0.12, z: 0 }, scale: { x: 0.5, y: 0.26, z: 0.32 }, opacity: 0.5 },
      ],
    }),
    story:
      'A dependable RiverClan warrior who is happiest with a full fresh-kill pile and a quiet border. He trained Silverstream when she was an apprentice, and was himself trained by Oakheart.',
    tendencies: ['fishes patiently', 'keeps an ear on camp talk', 'checks in on his former apprentice'],
    traits: {
      compassion: 58,
      boldness: 60,
      patience: 70,
      playfulness: 40,
      ambition: 34,
      aggression: 40,
      sociability: 66,
      dutifulness: 74,
    },
    canonNotes: [createCanonNote('RiverClan warrior of this period; Silverstream’s mentor while she was Silverpaw.', 'textual', SOURCE)],
    canonAudit: createCanonAudit(
      createCanonNote('A dark brown tom with amber eyes.', 'textual', SOURCE),
      createCanonNote('He has little page time in the early books; his easygoing temperament here is a gameplay inference.', 'inference', SOURCE),
      createCanonNote('Former mentor of Silverstream; once Oakheart’s apprentice.', 'textual', SOURCE),
    ),
  },
  {
    id: 'mistyfoot',
    name: 'Mistyfoot',
    role: 'queen',
    ageLabel: 'queen',
    appearance: coat({
      summary: 'A slender blue-gray she-cat with clear blue eyes and a sleek, glossy coat.',
      furColor: 'blue-gray',
      markings: 'sleek blue-gray coat with a paler chest and muzzle',
      eyeColor: 'blue',
      eye: 0x8fc9f2,
      base: 0x7f93a8,
      accent: 0xd5e0eb,
      pattern: 0x65788c,
      chest: 0xdde6ee,
      muzzle: 0xe6edf4,
      paws: 0xc9d5e0,
      patternType: 'smoky',
      tailProfile: 'sleek',
      build: 'steady',
      markings3d: [
        { label: 'darker back', zone: 'body', shape: 'smoke', color: 0x65788c, position: { x: 0.08, y: 0.28, z: 0 }, scale: { x: 1.14, y: 0.22, z: 0.38 }, opacity: 0.6 },
        { label: 'pale shoulder sheen', zone: 'shoulder', shape: 'smoke', color: 0xd3dee9, position: { x: 0.42, y: 0.18, z: -0.26 }, scale: { x: 0.44, y: 0.18, z: 0.16 }, opacity: 0.44 },
        { label: 'tail shading', zone: 'tail-base', shape: 'smoke', color: 0x65788c, position: { x: -0.46, y: 0, z: 0 }, scale: { x: 0.62, y: 0.2, z: 0.2 }, opacity: 0.6 },
      ],
    }),
    story:
      'A clear-headed, loyal warrior who has moved to the nursery to raise her four kits. She is Stonefur’s littermate and Silverstream’s closest friend.',
    backstory:
      'She and Stonefur were raised in the nursery by Graypool, and Oakheart was their father. She has never had reason to wonder about anything more than that.',
    tendencies: ['counts her kits twice', 'keeps them back from the water', 'covers for Silverstream'],
    traits: {
      compassion: 74,
      boldness: 68,
      patience: 72,
      playfulness: 44,
      ambition: 46,
      aggression: 34,
      sociability: 66,
      dutifulness: 84,
    },
    canonNotes: [createCanonNote('RiverClan warrior, nursing a litter of four at this moment; littermate of Stonefur, raised by Graypool; close friend of Silverstream.', 'textual', SOURCE)],
    canonAudit: createCanonAudit(
      createCanonNote('Sources disagree between dark gray and blue-gray; blue-gray with blue eyes is used here.', 'textual', SOURCE),
      createCanonNote('Shown as sensible, loyal, and protective of her friends.', 'textual', SOURCE),
      createCanonNote('Littermate of Stonefur; daughter of Oakheart; fostered by Graypool; friend of Silverstream; mother of Reedkit, Primrosekit, Pikekit, and Perchkit.', 'textual', SOURCE),
    ),
  },
  {
    id: 'silverstream',
    name: 'Silverstream',
    role: 'warrior',
    ageLabel: 'young warrior',
    appearance: coat({
      summary: 'A slender, pretty silver tabby she-cat with bright blue eyes and a glossy coat that sheds river water in beads.',
      furColor: 'silver tabby',
      markings: 'dark, near-black tabby stripes over a bright silver coat',
      eyeColor: 'blue',
      eye: 0x8ecfff,
      base: 0xd2d9e0,
      accent: 0xa6b7ce,
      pattern: 0x3f4751,
      chest: 0xf2f5f8,
      muzzle: 0xf7f9fb,
      paws: 0xe6ebf2,
      patternType: 'spotted-tabby',
      tailProfile: 'sleek',
      build: 'light',
      markings3d: tabbyStripes(0x3f4751, 0.62),
    }),
    story:
      'Crookedstar’s daughter and a young warrior. Warm, quick-witted, and stubborn, she follows her heart harder than her father would like.',
    backstory:
      'Greencough took her mother Willowbreeze and both her sisters when she was a kit, and Crookedstar has watched over her closely ever since. Loudbelly trained her as Silverpaw.',
    tendencies: ['seeks out close bonds', 'acts from the heart', 'slips off alone along the river'],
    traits: {
      compassion: 78,
      boldness: 76,
      patience: 34,
      playfulness: 72,
      ambition: 42,
      aggression: 26,
      sociability: 82,
      dutifulness: 50,
    },
    canonNotes: [createCanonNote('Daughter of Crookedstar; a young warrior in this period, trained by Loudbelly as Silverpaw.', 'textual', SOURCE)],
    canonAudit: createCanonAudit(
      createCanonNote('A slender silver-and-black tabby with blue eyes.', 'textual', SOURCE),
      createCanonNote('Shown as spirited, affectionate, and willing to bend rules for the cats she loves.', 'textual', SOURCE),
      createCanonNote('Daughter of Crookedstar and Willowbreeze; friend of Mistyfoot. Ties outside RiverClan are deliberately out of scope for this camp slice.', 'textual', SOURCE),
    ),
  },
  {
    id: 'shadepaw',
    name: 'Shadepaw',
    role: 'apprentice',
    ageLabel: 'apprentice',
    appearance: coat({
      summary: 'A very dark gray she-cat with green eyes, still leggy and half-grown.',
      furColor: 'dark gray',
      markings: 'plain, very dark gray coat with a faintly paler belly',
      eyeColor: 'green',
      eye: 0x86c96a,
      base: 0x474d55,
      accent: 0x6c737c,
      pattern: 0x363b42,
      chest: 0x5d646d,
      muzzle: 0x6c737c,
      paws: 0x545a62,
      patternType: 'solid',
      tailProfile: 'sleek',
      build: 'light',
      markings3d: [
        { label: 'dark back', zone: 'body', shape: 'smoke', color: 0x363b42, position: { x: 0.04, y: 0.28, z: 0 }, scale: { x: 1.0, y: 0.2, z: 0.32 }, opacity: 0.5 },
      ],
    }),
    story: 'Stonefur’s apprentice and Heavypaw’s littermate: quiet, observant, and determined to get the fishing scoop right before anyone sees her miss.',
    tendencies: ['watches before she tries', 'practices alone', 'follows Stonefur’s lead'],
    traits: {
      compassion: 60,
      boldness: 50,
      patience: 68,
      playfulness: 56,
      ambition: 54,
      aggression: 28,
      sociability: 46,
      dutifulness: 72,
    },
    canonNotes: [createCanonNote('RiverClan apprentice of this period, mentored by Stonefur.', 'textual', SOURCE)],
    canonAudit: createCanonAudit(
      createCanonNote('Listed as a very dark gray she-cat. Eye color is a gameplay choice.', 'inference', SOURCE),
      createCanonNote('She has very little page time; her temperament here is a gameplay inference.', 'inference', SOURCE),
      createCanonNote('Apprentice of Stonefur; littermate of Heavypaw. Their mother is Lilystem, who is not in this roster.', 'textual', SOURCE),
    ),
  },
  {
    id: 'heavypaw',
    name: 'Heavypaw',
    role: 'apprentice',
    ageLabel: 'apprentice',
    appearance: coat({
      summary: 'A thickset, broad-shouldered brown tabby tom with yellow eyes and big paws he has not grown into yet.',
      furColor: 'brown tabby',
      markings: 'broad dark tabby stripes over a stocky brown coat',
      eyeColor: 'yellow',
      eye: 0xe3cf4e,
      base: 0x8a6a48,
      accent: 0xb89a74,
      pattern: 0x56402a,
      chest: 0xb89a74,
      muzzle: 0xc4a985,
      paws: 0x9c7c58,
      patternType: 'spotted-tabby',
      tailProfile: 'bushy',
      build: 'broad',
      markings3d: tabbyStripes(0x56402a, 0.7),
    }),
    story: 'Blackclaw’s apprentice: sturdy, good-natured, and stronger in the water than he is quick on land.',
    tendencies: ['throws his weight into every task', 'eats well', 'tries to keep up with Blackclaw’s temper'],
    traits: {
      compassion: 56,
      boldness: 64,
      patience: 48,
      playfulness: 62,
      ambition: 50,
      aggression: 44,
      sociability: 60,
      dutifulness: 76,
    },
    canonNotes: [createCanonNote('RiverClan apprentice of this period, mentored by Blackclaw.', 'textual', SOURCE)],
    canonAudit: createCanonAudit(
      createCanonNote('A thickset brown tabby tom with yellow eyes.', 'textual', SOURCE),
      createCanonNote('He has very little page time; his temperament here is a gameplay inference.', 'inference', SOURCE),
      createCanonNote('Apprentice of Blackclaw; littermate of Shadepaw.', 'textual', SOURCE),
    ),
  },
  {
    id: 'graypool',
    name: 'Graypool',
    role: 'elder',
    ageLabel: 'elder',
    appearance: coat({
      summary: 'A thin, dark gray she-cat with pale yellow eyes, patchy fur, and a scarred muzzle turning white.',
      furColor: 'dark gray',
      markings: 'soft, patchy dark gray coat with a white-flecked, scarred muzzle',
      eyeColor: 'pale yellow',
      eye: 0xe6dc86,
      base: 0x5a6068,
      accent: 0x8a9098,
      pattern: 0x42474e,
      chest: 0x767c84,
      muzzle: 0xc9cccf,
      paws: 0x686e76,
      patternType: 'mottled',
      tailProfile: 'sleek',
      build: 'light',
      markings3d: [
        { label: 'thin flank patch', zone: 'body', shape: 'mottle', color: 0x7c828a, position: { x: -0.1, y: 0.16, z: 0.3 }, scale: { x: 0.5, y: 0.26, z: 0.2 }, opacity: 0.5 },
        { label: 'thin shoulder patch', zone: 'body', shape: 'mottle', color: 0x7c828a, position: { x: 0.34, y: 0.16, z: -0.32 }, scale: { x: 0.42, y: 0.24, z: 0.2 }, opacity: 0.5 },
      ],
      distinctiveFeatures: [{ type: 'scar', label: 'scarred muzzle', placement: 'muzzle', permanent: true, healed: true }],
    }),
    story:
      'RiverClan’s elder. Names and days slip away from her now, but she has never lost track of Mistyfoot and Stonefur, the two kits she raised as her own.',
    backstory:
      'She lost her own kits and took in the two that Oakheart brought to the nursery one leaf-bare. What he told her about where they came from is something she keeps to herself.',
    tendencies: ['loses the thread of a story', 'calls for Mistyfoot', 'warms her bones in the sun'],
    traits: {
      compassion: 82,
      boldness: 34,
      patience: 72,
      playfulness: 26,
      ambition: 8,
      aggression: 14,
      sociability: 64,
      dutifulness: 58,
    },
    canonNotes: [createCanonNote('RiverClan elder of this period; foster mother of Mistyfoot and Stonefur.', 'textual', SOURCE)],
    canonAudit: createCanonAudit(
      createCanonNote('A thin dark gray she-cat with patchy fur, a scarred muzzle, and pale yellow eyes.', 'textual', SOURCE),
      createCanonNote('Shown as frail, forgetful, and devoted to the kits she raised.', 'textual', SOURCE),
      createCanonNote('Fostered Mistyfoot and Stonefur. She is recorded through relationships, not as their birth mother.', 'textual', SOURCE),
    ),
  },
  {
    id: 'reedkit',
    name: 'Reedkit',
    role: 'kit',
    ageLabel: 'kit',
    appearance: coat({
      summary: 'A long-legged little black tom with blue eyes and a tail that never stays still.',
      furColor: 'black',
      markings: 'plain black coat, still kit-soft',
      eyeColor: 'blue',
      eye: 0x86bfe8,
      base: 0x2b2f35,
      accent: 0x4c525a,
      pattern: 0x1c1f24,
      chest: 0x3a3f46,
      muzzle: 0x4c525a,
      paws: 0x33383f,
      patternType: 'solid',
      tailProfile: 'sleek',
      build: 'light',
      markings3d: [],
    }),
    story: 'Mistyfoot’s bold son. He has already been fetched back from the waterline twice and is planning a third try.',
    tendencies: ['heads straight for the water', 'copies the warriors’ walk', 'looks after his littermates'],
    traits: {
      compassion: 60,
      boldness: 72,
      patience: 40,
      playfulness: 76,
      ambition: 60,
      aggression: 34,
      sociability: 66,
      dutifulness: 64,
    },
    canonNotes: [createCanonNote('Kit of Mistyfoot who later becomes the warrior Reedwhisker.', 'textual', SOURCE)],
    canonAudit: createCanonAudit(
      createCanonNote('The official character profile shows a black coat. Kit-blue eyes are a gameplay choice; the same profile shows dark gray eyes for the adult.', 'textual', SOURCE),
      createCanonNote('Kits of this litter get almost no page time; the temperament is a gameplay inference.', 'inference', SOURCE),
      createCanonNote('Kit of Mistyfoot. Blackclaw was named as the father outside this first arc, in later material.', 'textual', SOURCE),
    ),
  },
  {
    id: 'primrosekit',
    name: 'Primrosekit',
    role: 'kit',
    ageLabel: 'kit',
    appearance: coat({
      summary: 'A small, pale gray she-kit with blue eyes and a neat white-gray chest.',
      furColor: 'pale gray',
      markings: 'soft pale gray coat with a lighter chest',
      eyeColor: 'blue',
      eye: 0x8fc9f2,
      base: 0xa3afbb,
      accent: 0xd5dde5,
      pattern: 0x84919e,
      chest: 0xdfe6ec,
      muzzle: 0xe6ebf0,
      paws: 0xc6d0d9,
      patternType: 'smoky',
      tailProfile: 'sleek',
      build: 'light',
      markings3d: [],
    }),
    story: 'The quietest of Mistyfoot’s litter, happiest tucked against Graypool while the old cat tells a story.',
    tendencies: ['listens to every story', 'keeps her fur clean', 'watches before she joins in'],
    traits: {
      compassion: 74,
      boldness: 42,
      patience: 62,
      playfulness: 60,
      ambition: 34,
      aggression: 16,
      sociability: 64,
      dutifulness: 62,
    },
    canonNotes: [createCanonNote('Kit of Mistyfoot who later becomes an apprentice.', 'textual', SOURCE)],
    canonAudit: createCanonAudit(
      createCanonNote('No coat or eye description was found, so the colors here are gameplay choices drawn from the parents.', 'inference', SOURCE),
      createCanonNote('Kits of this litter get almost no page time; the temperament is a gameplay inference.', 'inference', SOURCE),
      createCanonNote('Kit of Mistyfoot. Blackclaw was named as the father outside this first arc, in later material.', 'textual', SOURCE),
    ),
  },
  {
    id: 'pikekit',
    name: 'Pikekit',
    role: 'kit',
    ageLabel: 'kit',
    appearance: coat({
      summary: 'A sturdy dark gray tabby tom-kit with amber eyes and a loud mew.',
      furColor: 'dark gray tabby',
      markings: 'darker stripes over a dark gray coat',
      eyeColor: 'amber',
      eye: 0xdca544,
      base: 0x59626c,
      accent: 0x838d97,
      pattern: 0x343b43,
      chest: 0x838d97,
      muzzle: 0x929ba4,
      paws: 0x6b747e,
      patternType: 'spotted-tabby',
      tailProfile: 'sleek',
      build: 'light',
      markings3d: tabbyStripes(0x343b43, 0.6),
    }),
    story: 'Mistyfoot’s noisiest kit, convinced that one good pounce would be enough to catch a fish.',
    tendencies: ['pounces on tails', 'boasts to Heavypaw', 'hates bedtime'],
    traits: {
      compassion: 48,
      boldness: 74,
      patience: 28,
      playfulness: 82,
      ambition: 62,
      aggression: 48,
      sociability: 68,
      dutifulness: 50,
    },
    canonNotes: [createCanonNote('Kit of Mistyfoot, carried off by floodwater and pulled out by ThunderClan warriors; later an apprentice.', 'textual', SOURCE)],
    canonAudit: createCanonAudit(
      createCanonNote('No coat or eye description was found, so the colors here are gameplay choices drawn from the parents.', 'inference', SOURCE),
      createCanonNote('Kits of this litter get almost no page time; the temperament is a gameplay inference.', 'inference', SOURCE),
      createCanonNote('Kit of Mistyfoot. Blackclaw was named as the father outside this first arc, in later material.', 'textual', SOURCE),
    ),
  },
  {
    id: 'perchkit',
    name: 'Perchkit',
    role: 'kit',
    ageLabel: 'kit',
    appearance: coat({
      summary: 'A tiny black tom-kit with blue eyes and fluff that will not lie flat.',
      furColor: 'black',
      markings: 'plain black coat, fluffier than his brother’s',
      eyeColor: 'blue',
      eye: 0x86bfe8,
      base: 0x30343a,
      accent: 0x535961,
      pattern: 0x1f2227,
      chest: 0x41464d,
      muzzle: 0x535961,
      paws: 0x383d44,
      patternType: 'solid',
      tailProfile: 'sleek',
      build: 'light',
      markings3d: [],
    }),
    story: 'The smallest of the litter, who follows Reedkit everywhere and is usually the first to need rescuing.',
    tendencies: ['tags after Reedkit', 'naps in odd places', 'squeaks at frogs'],
    traits: {
      compassion: 66,
      boldness: 46,
      patience: 36,
      playfulness: 78,
      ambition: 26,
      aggression: 18,
      sociability: 76,
      dutifulness: 50,
    },
    canonNotes: [createCanonNote('Kit of Mistyfoot, carried off by floodwater and pulled out by ThunderClan warriors.', 'textual', SOURCE)],
    canonAudit: createCanonAudit(
      createCanonNote('Fan reference summaries describe a small black tom with green or blue eyes; blue is used. Not checked against the books.', 'inference', SOURCE),
      createCanonNote('Kits of this litter get almost no page time; the temperament is a gameplay inference.', 'inference', SOURCE),
      createCanonNote('Kit of Mistyfoot. Blackclaw was named as the father outside this first arc, in later material.', 'textual', SOURCE),
    ),
  },
]

const bond = (affection: number, trust: number, respect: number, tension: number, tags: string[], lastEvent: string): RelationshipState => ({
  affection,
  trust,
  respect,
  tension,
  tags,
  lastEvent,
})

export function createCanonRelationshipMap(catIds: string[]): Record<string, Record<string, RelationshipState>> {
  const table = createRelationshipTable(catIds)
  const known = new Set(catIds)
  const setPair = (first: string, second: string, firstToSecond: RelationshipState, secondToFirst: RelationshipState): void => {
    if (known.has(first) && known.has(second)) {
      setRelationshipPair(table, first, second, firstToSecond, secondToFirst)
    }
  }

  // Kin
  setPair(
    'crookedstar',
    'silverstream',
    bond(80, 72, 78, 12, ['kin'], 'Keeps a close fatherly eye on Silverstream.'),
    bond(82, 70, 84, 12, ['kin'], 'Loves her father, and wishes he would worry a little less.'),
  )
  setPair(
    'mudfur',
    'leopardfur',
    bond(70, 76, 80, 10, ['kin'], 'Is quietly proud of the deputy his daughter has become.'),
    bond(62, 80, 82, 8, ['kin'], 'Listens to her father more readily than to any other cat.'),
  )
  setPair(
    'mistyfoot',
    'stonefur',
    bond(80, 84, 76, 6, ['kin'], 'Moves in easy step with her brother.'),
    bond(80, 84, 78, 6, ['kin'], 'Keeps his sister within sight whenever tempers rise.'),
  )

  setPair(
    'graypool',
    'mistyfoot',
    bond(84, 82, 66, 6, ['kin'], 'Still thinks of Mistyfoot as the kit she tucked against her belly.'),
    bond(80, 78, 70, 8, ['kin'], 'Loves the cat who raised her, and worries as Graypool grows frail.'),
  )
  setPair(
    'graypool',
    'stonefur',
    bond(82, 82, 68, 6, ['kin'], 'Is proud of the warrior her foster son became.'),
    bond(76, 78, 72, 6, ['kin'], 'Brings Graypool the first fish of the day when he can.'),
  )
  const litter = ['reedkit', 'primrosekit', 'pikekit', 'perchkit']
  for (const kitId of litter) {
    setPair('mistyfoot', kitId, bond(90, 70, 30, 4, ['kin'], 'Never lets this kit out of her sight for long.'), bond(92, 94, 70, 2, ['kin'], 'Feels safest beside Mistyfoot.'))
    setPair('blackclaw', kitId, bond(62, 48, 28, 8, ['kin'], 'Is prouder of this kit than he lets on.'), bond(60, 64, 78, 12, ['kin'], 'Wants to be as fierce as Blackclaw.'))
    setPair('stonefur', kitId, bond(54, 48, 28, 4, ['kin'], 'Puts up with having his tail pounced on.'), bond(56, 66, 70, 2, ['kin'], 'Thinks Stonefur is the biggest cat in the world.'))
  }
  for (const [index, kitId] of litter.entries()) {
    for (const littermateId of litter.slice(index + 1)) {
      setPair(kitId, littermateId, bond(74, 70, 24, 12, ['kin'], 'Tumbles about the nursery with a littermate.'), bond(74, 70, 24, 12, ['kin'], 'Tumbles about the nursery with a littermate.'))
    }
  }

  // Leadership
  setPair(
    'crookedstar',
    'leopardfur',
    bond(34, 76, 84, 18, ['leadership'], 'Trusts his deputy’s drive, and watches where it points.'),
    bond(30, 74, 92, 14, ['leadership'], 'Means to prove Crookedstar chose well.'),
  )
  setPair(
    'crookedstar',
    'mudfur',
    bond(52, 88, 88, 8, ['leadership'], 'Values Mudfur’s calm judgment.'),
    bond(48, 84, 86, 8, ['leadership'], 'Tells Crookedstar what he needs to hear, without dramatics.'),
  )

  // Mentors and apprentices
  setPair(
    'stonefur',
    'shadepaw',
    bond(46, 60, 44, 6, ['apprentice'], 'Is patient with Shadepaw’s careful way of learning.'),
    bond(54, 72, 86, 6, ['mentor'], 'Tries to match Stonefur’s steadiness.'),
  )
  setPair(
    'blackclaw',
    'heavypaw',
    bond(22, 44, 30, 22, ['apprentice'], 'Pushes Heavypaw harder than the apprentice enjoys.'),
    bond(30, 52, 78, 24, ['mentor'], 'Wants Blackclaw’s approval and rarely gets it.'),
  )
  setPair(
    'loudbelly',
    'silverstream',
    bond(50, 62, 56, 8, ['clanmate'], 'Still thinks of Silverstream as the apprentice he trained.'),
    bond(52, 64, 70, 8, ['clanmate'], 'Remembers every fishing trick Loudbelly taught her.'),
  )
  setPair(
    'shadepaw',
    'heavypaw',
    bond(70, 70, 44, 14, ['kin'], 'Shares a den, and most of her complaints, with her brother.'),
    bond(72, 68, 50, 14, ['kin'], 'Likes having his sister to grumble to after training.'),
  )

  // Friendships and friction
  setPair(
    'silverstream',
    'mistyfoot',
    bond(70, 74, 60, 8, ['clanmate'], 'Tells Mistyfoot the things she cannot tell her father.'),
    bond(68, 66, 54, 12, ['clanmate'], 'Listens to Silverstream more than she judges.'),
  )
  setPair(
    'silverstream',
    'stonefur',
    bond(38, 46, 52, 10, ['clanmate'], 'Knows Stonefur will never abandon kin or Clan.'),
    bond(36, 46, 48, 12, ['clanmate'], 'Likes Silverstream, and wishes she were more careful.'),
  )
  setPair(
    'leopardfur',
    'blackclaw',
    bond(12, 48, 60, 28, ['patrol'], 'Finds Blackclaw useful when he follows orders.'),
    bond(10, 44, 72, 26, ['leadership'], 'Respects Leopardfur more than he likes her.'),
  )
  setPair(
    'blackclaw',
    'stonefur',
    bond(-8, 4, 24, 40, ['friction'], 'Keeps testing Stonefur’s patience.'),
    bond(-6, 10, 28, 34, ['friction'], 'Watches Blackclaw carefully when tempers turn.'),
  )
  setPair(
    'blackclaw',
    'mistyfoot',
    bond(58, 56, 58, 18, ['mate'], 'Drops the best of his catch at the nursery and says little about it.'),
    bond(54, 54, 48, 20, ['mate'], 'Sees a gentler side of Blackclaw than most of the Clan does.'),
  )
  setPair(
    'loudbelly',
    'mudfur',
    bond(40, 58, 62, 6, ['clanmate'], 'Brings Mudfur the camp’s gossip along with his aches.'),
    bond(36, 54, 48, 6, ['clanmate'], 'Lets Loudbelly talk while he sorts herbs.'),
  )

  return table
}
