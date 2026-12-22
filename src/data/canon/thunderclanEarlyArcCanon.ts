import type { CatCanonProfile, MoltProfile, RelationshipState } from '../../types'
import { COMMON_CANON_SOURCE_HIERARCHY, createCanonAudit, createCanonNote, createRelationshipTable, setRelationshipPair } from './canonHelpers'

// One fixed point in time: the middle of Forest of Secrets. Sandstorm and Dustpelt already have their warrior names,
// Tigerclaw is still deputy because his plot has not been exposed, Yellowfang is medicine cat with Cinderpaw training
// under her, and Brackenpaw has not yet been made a warrior. Spottedleaf died before this and is not in the roster.
// The roster is a selection: cats such as Darkstripe, Mousefur, Frostfur, Brightpaw and Thornpaw also lived in camp.
export const CANON_SCOPE =
  'ThunderClan midway through Forest of Secrets: Bluestar leads, Tigerclaw is her trusted deputy, and Yellowfang is medicine cat.'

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
    canonNotes: [
      createCanonNote('Leader of ThunderClan throughout this window; she trained Fireheart herself.', 'textual', clanSource),
      createCanonNote('Two of her grown kits live in RiverClan. Almost nobody in ThunderClan knows, so no kin link is shown.', 'textual', clanSource),
    ],
    canonAudit: audit(
      'Bluestar is consistently depicted as a blue-gray she-cat with blue eyes and a leader’s presence.',
      'Her baseline here should read as tired but decisive, with strong Clan-first instincts.',
      'Her strongest seeded relationships at this moment are to Tigerclaw, Yellowfang, Whitestorm, and Fireheart.',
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
      distinctiveFeatures: [{ type: 'scar', label: 'old scar across the muzzle', placement: 'muzzle', side: 'center', severity: 14, rotation: 0.4 }],
      build: 'broad',
    },
    story: 'ThunderClan’s deputy. Forceful and capable, he hides how badly he wants the Clan for himself, and only Fireheart seems to have noticed.',
    tendencies: ['presses patrols hard', 'guards status', 'meets doubt with force'],
    traits: { compassion: 18, boldness: 88, patience: 42, playfulness: 8, ambition: 96, aggression: 84, sociability: 24, dutifulness: 72 },
    canonNotes: [createCanonNote('Tigerclaw is ThunderClan’s deputy here. His plot against Bluestar has not yet been exposed.', 'textual', clanSource)],
    canonAudit: audit(
      'Tigerclaw is consistently portrayed as a massive dark tabby tom with an intimidating physical presence.',
      'His baseline here should read as dangerous, disciplined, and openly power-seeking beneath formal loyalty.',
      'His seeded tension should focus on Bluestar’s authority and Fireheart’s rise rather than invented grudges.',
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
    canonNotes: [
      createCanonNote('Born a kittypet and trained by Bluestar. He was Cinderpaw’s mentor until her accident.', 'textual', clanSource),
      createCanonNote('Cloudkit is the son of Fireheart’s kittypet sister, Princess.', 'textual', clanSource),
    ],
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
      summary: 'A big, solid gray tom with a darker stripe along his spine and a friendly, open face that softens his size.',
      furColor: 'dark gray',
      markings: 'one broad darker stripe running down a thick gray coat',
      eyeColor: 'yellow',
      eyeColorHex: 0xe8cf55,
      meshColor: 0x71737a,
      accentColor: 0x9598a1,
      patternType: 'solid',
      patternColor: 0x4f5057,
      chestColor: 0xc9ccd3,
      pawColor: 0xafb2ba,
      muzzleColor: 0xd5d8de,
      markings3d: [
        { label: 'dark back stripe', zone: 'body', shape: 'stripe', color: 0x4f5057, position: { x: 0.02, y: 0.3, z: 0 }, scale: { x: 1.02, y: 0.16, z: 0.16 }, opacity: 0.86 },
      ],
      moltProfile: thunderClanMoltProfile,
      tailProfile: 'bushy',
      distinctiveFeatures: [],
      build: 'broad',
    },
    story: 'A large-hearted ThunderClan warrior who jokes his way out of trouble. Lately he slips away toward the river and neglects his apprentice, and his friends have noticed.',
    tendencies: ['jokes through tension', 'follows friends fast', 'chooses feeling over caution'],
    traits: { compassion: 72, boldness: 66, patience: 34, playfulness: 58, ambition: 32, aggression: 26, sociability: 86, dutifulness: 58 },
    canonNotes: [createCanonNote('Graystripe is Fireheart’s closest friend and Brackenpaw’s mentor. He is secretly meeting Silverstream of RiverClan.', 'textual', clanSource)],
    canonAudit: audit(
      'Graystripe is portrayed as a large gray tom with a darker stripe down his back and yellow eyes.',
      'His baseline here should read as warm, impulsive, and socially anchored rather than strategic.',
      'His seeded relationships should emphasize Fireheart and his neglected apprentice, Brackenpaw.',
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
    canonNotes: [createCanonNote('Sandstorm is a pale ginger warrior, newly named. Redtail, the deputy who died before this window, was her father.', 'textual', clanSource)],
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
      summary: 'A dark brown tabby tom with amber eyes and darker striping over a dusty coat.',
      furColor: 'dark brown tabby',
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
    canonNotes: [createCanonNote('Dustpelt is a dark brown tabby warrior, newly named. He was first apprenticed to Redtail and finished his training under Darkstripe after Redtail died.', 'textual', clanSource)],
    canonAudit: audit(
      'Dustpelt is listed as a dark brown tabby ThunderClan tom.',
      'His baseline here should read as proud, defensive, and deeply invested in status inside the Clan.',
      'His seeded tension should center on Fireheart and the young-warrior pecking order, not invented outside drama.',
    ),
  },
  {
    id: 'yellowfang',
    name: 'Yellowfang',
    role: 'medicine-cat',
    ageLabel: 'aging medicine cat',
    appearance: {
      summary: 'A battered dark gray she-cat with a broad face, a thick untidy pelt, and fierce orange eyes.',
      furColor: 'dark gray',
      markings: 'rough, matted dark gray fur crossed by old scars',
      eyeColor: 'orange',
      eyeColorHex: 0xe58a2f,
      meshColor: 0x55565c,
      accentColor: 0x74757c,
      patternType: 'smoky',
      patternColor: 0x3f4046,
      chestColor: 0x7d7e86,
      pawColor: 0x66676e,
      muzzleColor: 0x85868d,
      markings3d: [
        { label: 'unkempt back', zone: 'body', shape: 'smoke', color: 0x3f4046, position: { x: 0.02, y: 0.3, z: 0 }, scale: { x: 1.0, y: 0.22, z: 0.32 }, opacity: 0.5 },
      ],
      moltProfile: thunderClanMoltProfile,
      tailProfile: 'plumed',
      distinctiveFeatures: [{ type: 'scar', label: 'old battle scar', placement: 'flank', side: 'left', severity: 16, rotation: 0.5 }],
      build: 'steady',
    },
    story: 'Yellowfang was ShadowClan’s medicine cat until its leader drove her out. ThunderClan took her in as a prisoner, then trusted her with its sick. Her tongue is sharp, but nobody who needs her is ever turned away.',
    tendencies: ['grumbles while she works', 'remembers every herb', 'has no patience for fuss'],
    traits: { compassion: 74, boldness: 70, patience: 48, playfulness: 8, ambition: 24, aggression: 42, sociability: 28, dutifulness: 92 },
    canonNotes: [
      createCanonNote('ThunderClan’s medicine cat at this moment, having taken over after Spottedleaf’s death. She came from ShadowClan.', 'textual', clanSource),
    ],
    canonAudit: audit(
      'Yellowfang is an old, scarred dark gray she-cat with orange eyes.',
      'She should read as gruff on the surface and devoted underneath.',
      'Her key bonds are with Cinderpaw, whom she trains, Fireheart, who first fed her, and Bluestar.',
    ),
  },
  {
    id: 'cinderpaw',
    name: 'Cinderpaw',
    role: 'apprentice',
    ageLabel: 'medicine cat apprentice',
    appearance: {
      summary: 'A small dark gray she-cat with bright blue eyes and one hind leg that never healed straight.',
      furColor: 'dark gray',
      markings: 'soft, smoky dark gray fur',
      eyeColor: 'blue',
      eyeColorHex: 0x86b8ee,
      meshColor: 0x5c5e66,
      accentColor: 0x7c7e87,
      patternType: 'smoky',
      patternColor: 0x45474e,
      chestColor: 0x8d8f98,
      pawColor: 0x74767f,
      muzzleColor: 0x989aa3,
      markings3d: [
        { label: 'smoky back', zone: 'body', shape: 'smoke', color: 0x45474e, position: { x: 0.02, y: 0.29, z: 0 }, scale: { x: 0.9, y: 0.2, z: 0.28 }, opacity: 0.46 },
      ],
      moltProfile: thunderClanMoltProfile,
      tailProfile: 'bushy',
      distinctiveFeatures: [{ type: 'limp', label: 'badly healed hind leg', placement: 'rear-left-paw', appendage: 'rear-left' }],
      build: 'light',
    },
    story: 'Cinderpaw was Fireheart’s lively apprentice until a monster on the Thunderpath crushed her hind leg. She cannot be a warrior now, but in Yellowfang’s den she has found work that matters to her.',
    tendencies: ['asks what every leaf is for', 'jokes to put patients at ease', 'refuses to be pitied'],
    traits: { compassion: 90, boldness: 58, patience: 64, playfulness: 62, ambition: 34, aggression: 8, sociability: 80, dutifulness: 86 },
    canonNotes: [
      createCanonNote('Yellowfang’s apprentice after a Thunderpath accident ended her warrior training under Fireheart. Tigerclaw had meant that trap for Bluestar.', 'textual', clanSource),
      createCanonNote('Daughter of Frostfur and littermate of Brackenpaw, Brightpaw and Thornpaw.', 'textual', clanSource),
    ],
    canonAudit: audit(
      'Cinderpaw is a dark gray she-cat with blue eyes and a permanently damaged hind leg.',
      'She should read as warm and quick-witted, with new steadiness.',
      'Her key bonds are with Yellowfang, Fireheart and her brother Brackenpaw.',
    ),
  },
  {
    id: 'whitestorm',
    name: 'Whitestorm',
    role: 'warrior',
    ageLabel: 'senior warrior',
    appearance: {
      summary: 'A big white tom with yellow eyes, thick-furred and unhurried.',
      furColor: 'white',
      markings: 'plain white from nose to tail',
      eyeColor: 'yellow',
      eyeColorHex: 0xe9cd58,
      meshColor: 0xe9e8e2,
      accentColor: 0xf7f6f1,
      patternType: 'solid',
      patternColor: 0xcfcdc5,
      chestColor: 0xfaf9f5,
      pawColor: 0xf3f2ec,
      muzzleColor: 0xfaf8f4,
      markings3d: [],
      moltProfile: thunderClanMoltProfile,
      tailProfile: 'bushy',
      distinctiveFeatures: [],
      build: 'broad',
    },
    story: 'Whitestorm is the warrior others look to when tempers run high. He gives his opinion once, plainly, and Bluestar listens.',
    tendencies: ['settles quarrels with a word', 'walks the border without being asked', 'teaches by example'],
    traits: { compassion: 70, boldness: 72, patience: 82, playfulness: 18, ambition: 34, aggression: 30, sociability: 50, dutifulness: 92 },
    canonNotes: [
      createCanonNote('A senior warrior who trained Sandstorm and is now mentor to Brightpaw.', 'textual', clanSource),
      createCanonNote('Mate of Brindleface according to material outside the novels.', 'inference', clanSource),
    ],
    canonAudit: audit(
      'Whitestorm is a large white tom with yellow eyes.',
      'He should read as calm, fair and dependable.',
      'His key bonds are with Bluestar, Sandstorm and Brindleface.',
    ),
  },
  {
    id: 'longtail',
    name: 'Longtail',
    role: 'warrior',
    ageLabel: 'young warrior',
    appearance: {
      summary: 'A pale tabby tom with crisp black stripes, pale green eyes, a long tail, and a nick in one ear.',
      furColor: 'pale tabby',
      markings: 'pale silvery-cream coat with thin black stripes',
      eyeColor: 'pale green',
      eyeColorHex: 0xa9cf7a,
      meshColor: 0xc9c0ac,
      accentColor: 0xddd5c3,
      patternType: 'spotted-tabby',
      patternColor: 0x2c2a28,
      chestColor: 0xe6dfcf,
      pawColor: 0xd8cfbc,
      muzzleColor: 0xe9e2d3,
      markings3d: [
        { label: 'left flank stripes', zone: 'flank', shape: 'stripe', color: 0x2c2a28, position: { x: 0.08, y: 0.17, z: -0.28 }, scale: { x: 0.5, y: 0.13, z: 0.13 }, opacity: 0.74 },
        { label: 'right flank stripes', zone: 'flank', shape: 'stripe', color: 0x2c2a28, position: { x: 0.08, y: 0.17, z: 0.28 }, scale: { x: 0.5, y: 0.13, z: 0.13 }, opacity: 0.74 },
      ],
      moltProfile: thunderClanMoltProfile,
      tailProfile: 'sleek',
      distinctiveFeatures: [{ type: 'ear-notch', label: 'nicked ear', side: 'right', appendage: 'right-ear', severity: 0.4, permanent: true, healed: true }],
      build: 'light',
    },
    story: 'Longtail admires strength and has long taken Tigerclaw’s side. He once jeered at the kittypet who came to join the Clan, and he still carries the nick that kittypet gave him.',
    tendencies: ['looks to stronger cats for a lead', 'boasts, then thinks', 'drills his apprentice hard'],
    traits: { compassion: 36, boldness: 58, patience: 36, playfulness: 26, ambition: 60, aggression: 52, sociability: 48, dutifulness: 66 },
    canonNotes: [
      createCanonNote('Mentor to Swiftpaw and a supporter of Tigerclaw at this moment.', 'textual', clanSource),
      createCanonNote('Listed as a half-brother of Swiftpaw through Patchpelt in material outside the novels.', 'inference', clanSource),
    ],
    canonAudit: audit(
      'Longtail is a pale tabby tom with black stripes; official character art gives him pale green eyes.',
      'He should read as proud and easily led rather than wicked.',
      'His key bonds are with Tigerclaw, Swiftpaw and, uneasily, Fireheart.',
    ),
  },
  {
    id: 'brackenpaw',
    name: 'Brackenpaw',
    role: 'apprentice',
    ageLabel: 'older apprentice',
    appearance: {
      summary: 'A sturdy golden-brown tabby tom with amber eyes and a serious expression.',
      furColor: 'golden brown',
      markings: 'warm golden-brown coat with darker tabby stripes',
      eyeColor: 'amber',
      eyeColorHex: 0xe0a64a,
      meshColor: 0xb07a3f,
      accentColor: 0xcc9857,
      patternType: 'spotted-tabby',
      patternColor: 0x7d5226,
      chestColor: 0xd9ab6d,
      pawColor: 0xc48f52,
      muzzleColor: 0xdfb67c,
      markings3d: [
        { label: 'left flank stripes', zone: 'flank', shape: 'stripe', color: 0x7d5226, position: { x: 0.08, y: 0.17, z: -0.28 }, scale: { x: 0.5, y: 0.13, z: 0.13 }, opacity: 0.74 },
        { label: 'right flank stripes', zone: 'flank', shape: 'stripe', color: 0x7d5226, position: { x: 0.08, y: 0.17, z: 0.28 }, scale: { x: 0.5, y: 0.13, z: 0.13 }, opacity: 0.74 },
      ],
      moltProfile: thunderClanMoltProfile,
      tailProfile: 'bushy',
      distinctiveFeatures: [],
      build: 'steady',
    },
    story: 'Brackenpaw does everything asked of him and never complains that Graystripe keeps missing their training. Fireheart has quietly been filling the gaps.',
    tendencies: ['practises alone when nobody comes', 'notices scents others miss', 'keeps his worries to himself'],
    traits: { compassion: 74, boldness: 60, patience: 72, playfulness: 30, ambition: 40, aggression: 20, sociability: 56, dutifulness: 90 },
    canonNotes: [
      createCanonNote('Graystripe’s apprentice, much of whose training falls to Fireheart. He is close to earning his warrior name.', 'textual', clanSource),
      createCanonNote('Son of Frostfur and littermate of Cinderpaw, Brightpaw and Thornpaw.', 'textual', clanSource),
    ],
    canonAudit: audit(
      'Brackenpaw is a golden-brown tabby tom.',
      'He should read as patient, thorough and loyal.',
      'His key bonds are with Cinderpaw, Graystripe and Fireheart.',
    ),
  },
  {
    id: 'swiftpaw',
    name: 'Swiftpaw',
    role: 'apprentice',
    ageLabel: 'apprentice',
    appearance: {
      summary: 'A lean black-and-white tom with pale amber eyes who is rarely still.',
      furColor: 'black and white',
      markings: 'black coat with a white chest, belly and paws',
      eyeColor: 'amber',
      eyeColorHex: 0xe6be74,
      meshColor: 0x2a2a2d,
      accentColor: 0x46464b,
      patternType: 'mottled',
      patternColor: 0x1b1b1e,
      chestColor: 0xf1f0ec,
      pawColor: 0xefeee9,
      muzzleColor: 0xf1f0ec,
      markings3d: [
        { label: 'white flash', zone: 'chest', shape: 'patch', color: 0xf1f0ec, position: { x: 0.42, y: 0.04, z: 0 }, scale: { x: 0.3, y: 0.26, z: 0.26 }, opacity: 0.95 },
        { label: 'white flank patch', zone: 'flank', shape: 'patch', color: 0xf1f0ec, position: { x: -0.02, y: 0.0, z: 0.3 }, scale: { x: 0.4, y: 0.18, z: 0.14 }, opacity: 0.85 },
      ],
      moltProfile: thunderClanMoltProfile,
      tailProfile: 'sleek',
      distinctiveFeatures: [],
      build: 'light',
    },
    story: 'Swiftpaw is fast, eager, and sure he is ready for more than he has been given. Waiting is the one lesson Longtail has not managed to teach him.',
    tendencies: ['races everyone to everything', 'volunteers before he listens', 'counts the days to his ceremony'],
    traits: { compassion: 52, boldness: 82, patience: 16, playfulness: 64, ambition: 76, aggression: 42, sociability: 66, dutifulness: 64 },
    canonNotes: [
      createCanonNote('Longtail’s apprentice and a son of Goldenflower. He never received a warrior name in the books.', 'textual', clanSource),
    ],
    canonAudit: audit(
      'Swiftpaw is a small black-and-white tom with pale amber eyes.',
      'He should read as brave and impatient.',
      'His key bonds are with Longtail and the other apprentices.',
    ),
  },
  {
    id: 'brindleface',
    name: 'Brindleface',
    role: 'queen',
    ageLabel: 'nursery queen',
    appearance: {
      summary: 'A pale gray tabby she-cat with darker flecks and soft green eyes.',
      furColor: 'pale gray tabby',
      markings: 'pale gray coat flecked with darker gray',
      eyeColor: 'green',
      eyeColorHex: 0x8fc07a,
      meshColor: 0xa9abae,
      accentColor: 0xc3c5c7,
      patternType: 'spotted-tabby',
      patternColor: 0x6b6d72,
      chestColor: 0xdadbdc,
      pawColor: 0xc7c9cb,
      muzzleColor: 0xe0e1e1,
      markings3d: [
        { label: 'left flank flecks', zone: 'flank', shape: 'spot', color: 0x6b6d72, position: { x: 0.05, y: 0.16, z: -0.28 }, scale: { x: 0.36, y: 0.14, z: 0.13 }, opacity: 0.66 },
        { label: 'right flank flecks', zone: 'flank', shape: 'spot', color: 0x6b6d72, position: { x: -0.05, y: 0.16, z: 0.28 }, scale: { x: 0.36, y: 0.14, z: 0.13 }, opacity: 0.66 },
      ],
      moltProfile: thunderClanMoltProfile,
      tailProfile: 'bushy',
      distinctiveFeatures: [],
      build: 'steady',
    },
    story: 'When Fireheart carried a kittypet kit into camp, Brindleface made room for him at her belly without a second thought. She treats him exactly as she treats her own.',
    tendencies: ['counts kits by touch', 'hushes the nursery at moonhigh', 'speaks up for small cats'],
    traits: { compassion: 94, boldness: 38, patience: 84, playfulness: 34, ambition: 14, aggression: 14, sociability: 76, dutifulness: 82 },
    canonNotes: [
      createCanonNote('A nursery queen who is fostering Cloudkit alongside her own litter. Ashkit, her other kit, is not in this roster.', 'textual', clanSource),
      createCanonNote('Named as Sandstorm’s mother, and as a sister of Dustpelt and Frostfur, in material outside the novels.', 'inference', clanSource),
    ],
    canonAudit: audit(
      'Brindleface is a pale gray tabby she-cat with darker flecks and green eyes.',
      'She should read as generous and quietly firm.',
      'Her key bonds are with the kits, Whitestorm and Sandstorm.',
    ),
  },
  {
    id: 'cloudkit',
    name: 'Cloudkit',
    role: 'kit',
    ageLabel: 'kit',
    appearance: {
      summary: 'A fluffy white tom kit with round blue eyes.',
      furColor: 'white',
      markings: 'long, soft white fur',
      eyeColor: 'blue',
      eyeColorHex: 0x8fc4f2,
      meshColor: 0xf0efea,
      accentColor: 0xfbfaf7,
      patternType: 'solid',
      patternColor: 0xd8d6cf,
      chestColor: 0xfcfbf8,
      pawColor: 0xf7f6f2,
      muzzleColor: 0xfbfaf7,
      markings3d: [],
      moltProfile: thunderClanMoltProfile,
      tailProfile: 'plumed',
      distinctiveFeatures: [],
      build: 'light',
    },
    story: 'Cloudkit was born to Fireheart’s sister in a Twoleg nest and brought to the forest while still tiny. He remembers none of it, and he considers himself the best hunter in the nursery.',
    tendencies: ['ignores the word no', 'stalks tails', 'wants to see over the ravine'],
    traits: { compassion: 48, boldness: 82, patience: 12, playfulness: 90, ambition: 48, aggression: 32, sociability: 70, dutifulness: 30 },
    canonNotes: [
      createCanonNote('Son of the kittypet Princess and nephew of Fireheart, fostered by Brindleface.', 'textual', clanSource),
    ],
    canonAudit: audit(
      'Cloudkit is a long-haired white tom with blue eyes.',
      'He should read as cheeky, bold and careless of rules.',
      'His key bonds are with Brindleface, Fireheart and Fernkit.',
    ),
  },
  {
    id: 'fernkit',
    name: 'Fernkit',
    role: 'kit',
    ageLabel: 'young kit',
    appearance: {
      summary: 'A tiny pale gray she-kit with darker flecks and green eyes.',
      furColor: 'pale gray',
      markings: 'pale gray fur with fine darker flecks',
      eyeColor: 'green',
      eyeColorHex: 0x93c983,
      meshColor: 0xaeb0b3,
      accentColor: 0xc7c9cb,
      patternType: 'spotted-tabby',
      patternColor: 0x74767b,
      chestColor: 0xdedfdf,
      pawColor: 0xcccecf,
      muzzleColor: 0xe3e4e3,
      markings3d: [
        { label: 'back flecks', zone: 'body', shape: 'spot', color: 0x74767b, position: { x: 0, y: 0.28, z: 0 }, scale: { x: 0.6, y: 0.14, z: 0.2 }, opacity: 0.56 },
      ],
      moltProfile: thunderClanMoltProfile,
      tailProfile: 'bushy',
      distinctiveFeatures: [],
      build: 'light',
    },
    story: 'Fernkit is small and gentle, and happiest tucked against her mother. She will follow Cloudkit anywhere, so long as somebody else goes first.',
    tendencies: ['hides behind Brindleface', 'trails after Cloudkit', 'falls asleep mid-game'],
    traits: { compassion: 80, boldness: 24, patience: 46, playfulness: 70, ambition: 16, aggression: 6, sociability: 72, dutifulness: 54 },
    canonNotes: [
      createCanonNote('Daughter of Brindleface and littermate of Ashkit.', 'textual', clanSource),
      createCanonNote('Her exact age at this moment is an estimate, and Whitestorm as her father comes from material outside the novels.', 'inference', clanSource),
    ],
    canonAudit: audit(
      'Fernkit is a pale gray she-cat with darker flecks and green eyes.',
      'She should read as shy and sweet-natured.',
      'Her key bonds are with Brindleface and Cloudkit.',
    ),
  },
  {
    id: 'halftail',
    name: 'Halftail',
    role: 'elder',
    ageLabel: 'elder',
    appearance: {
      summary: 'A big dark brown tabby tom with yellow eyes and only part of a tail.',
      furColor: 'dark brown tabby',
      markings: 'dark brown coat with black-brown stripes, graying at the muzzle',
      eyeColor: 'yellow',
      eyeColorHex: 0xe2c552,
      meshColor: 0x584331,
      accentColor: 0x755b43,
      patternType: 'spotted-tabby',
      patternColor: 0x2e221a,
      chestColor: 0x846a50,
      pawColor: 0x6b533d,
      muzzleColor: 0x9b8d7d,
      markings3d: [
        { label: 'left flank stripes', zone: 'flank', shape: 'stripe', color: 0x2e221a, position: { x: 0.08, y: 0.17, z: -0.28 }, scale: { x: 0.5, y: 0.13, z: 0.13 }, opacity: 0.74 },
        { label: 'right flank stripes', zone: 'flank', shape: 'stripe', color: 0x2e221a, position: { x: 0.08, y: 0.17, z: 0.28 }, scale: { x: 0.5, y: 0.13, z: 0.13 }, opacity: 0.74 },
      ],
      moltProfile: thunderClanMoltProfile,
      tailProfile: 'bushy',
      distinctiveFeatures: [{ type: 'tail-kink', label: 'tail lost to old teeth', placement: 'tail', appendage: 'tail' }],
      build: 'broad',
    },
    story: 'Halftail was called Sparrowpelt before he lost most of his tail. He has opinions about how patrols used to be run, and he shares them.',
    tendencies: ['grumbles about soft apprentices', 'sleeps in the best patch of sun', 'trades old battle stories'],
    traits: { compassion: 56, boldness: 52, patience: 50, playfulness: 24, ambition: 16, aggression: 34, sociability: 62, dutifulness: 60 },
    canonNotes: [
      createCanonNote('An elder, once named Sparrowpelt, and One-eye’s mate.', 'textual', clanSource),
    ],
    canonAudit: audit(
      'Halftail is a large dark brown tabby tom with yellow eyes and part of his tail missing.',
      'He should read as gruff and talkative.',
      'His key bond is with One-eye.',
    ),
  },
  {
    id: 'one-eye',
    name: 'One-eye',
    role: 'elder',
    ageLabel: 'oldest elder',
    appearance: {
      summary: 'A frail pale gray she-cat with a single yellow eye.',
      furColor: 'pale gray',
      markings: 'thin pale gray fur, almost white around the face',
      eyeColor: 'yellow',
      eyeColorHex: 0xe6cf66,
      meshColor: 0xb7b8b9,
      accentColor: 0xcfd0d0,
      patternType: 'solid',
      patternColor: 0x999b9d,
      chestColor: 0xe0e0df,
      pawColor: 0xd2d3d2,
      muzzleColor: 0xe8e8e6,
      markings3d: [],
      moltProfile: thunderClanMoltProfile,
      tailProfile: 'sleek',
      distinctiveFeatures: [{ type: 'damaged-eye', label: 'blind eye', placement: 'eye', side: 'left', severity: 0.9, permanent: true, healed: true }],
      build: 'light',
    },
    story: 'One-eye is the oldest cat in the Clan. She hears little and sees less, which has never stopped her from joining a conversation.',
    tendencies: ['answers questions nobody asked', 'feels the weather in her bones', 'likes a kit to warm her nest'],
    traits: { compassion: 76, boldness: 30, patience: 80, playfulness: 28, ambition: 6, aggression: 6, sociability: 70, dutifulness: 54 },
    canonNotes: [
      createCanonNote('The oldest cat in ThunderClan at this moment, once named White-eye, and Halftail’s mate.', 'textual', clanSource),
    ],
    canonAudit: audit(
      'One-eye is a pale gray she-cat, nearly blind and deaf, with one yellow eye.',
      'She should read as vague, kind and unexpectedly sharp.',
      'Her key bond is with Halftail.',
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

  setRelationshipPair(table, 'bluestar', 'yellowfang', {
    affection: 38, trust: 74, respect: 80, tension: 10, tags: ['leadership'], lastEvent: 'Bluestar trusts Yellowfang to tell her the truth, however roughly it is put.',
  }, {
    affection: 34, trust: 72, respect: 78, tension: 12, tags: ['leadership'], lastEvent: 'Yellowfang has not forgotten that Bluestar gave her a home.',
  })

  setRelationshipPair(table, 'bluestar', 'whitestorm', {
    affection: 46, trust: 82, respect: 82, tension: 2, tags: ['clanmate'], lastEvent: 'Bluestar asks Whitestorm what he thinks when nobody else is near.',
  }, {
    affection: 44, trust: 84, respect: 88, tension: 4, tags: ['clanmate'], lastEvent: 'Whitestorm sees how tired Bluestar is and says nothing to the others.',
  })

  setRelationshipPair(table, 'bluestar', 'fireheart', {
    affection: 48, trust: 66, respect: 62, tension: 12, tags: ['clanmate'], lastEvent: 'Bluestar sees a great deal of promise in the warrior she trained.',
  }, {
    affection: 56, trust: 76, respect: 88, tension: 10, tags: ['clanmate'], lastEvent: 'Fireheart wishes Bluestar would believe his warnings.',
  })

  setRelationshipPair(table, 'yellowfang', 'cinderpaw', {
    affection: 62, trust: 72, respect: 60, tension: 8, tags: ['mentor'], lastEvent: 'Yellowfang complains about her apprentice and lets nobody else do it.',
  }, {
    affection: 60, trust: 80, respect: 82, tension: 6, tags: ['apprentice'], lastEvent: 'Cinderpaw has learned that Yellowfang grumbles most when she is pleased.',
  })

  setRelationshipPair(table, 'yellowfang', 'fireheart', {
    affection: 58, trust: 72, respect: 56, tension: 10, tags: ['clanmate'], lastEvent: 'Yellowfang remembers who first brought her food in the forest.',
  }, {
    affection: 56, trust: 78, respect: 72, tension: 8, tags: ['clanmate'], lastEvent: 'Fireheart takes his troubles to Yellowfang and braces for the answer.',
  })

  setRelationshipPair(table, 'cinderpaw', 'fireheart', {
    affection: 66, trust: 74, respect: 68, tension: 6, tags: ['clanmate'], lastEvent: 'Cinderpaw does not blame Fireheart for her leg.',
  }, {
    affection: 64, trust: 72, respect: 58, tension: 14, tags: ['clanmate'], lastEvent: 'Fireheart still blames himself for Cinderpaw’s accident.',
  })

  setRelationshipPair(table, 'cinderpaw', 'brackenpaw', {
    affection: 72, trust: 80, respect: 54, tension: 4, tags: ['littermate'], lastEvent: 'Cinderpaw makes her brother laugh when he looks too solemn.',
  }, {
    affection: 74, trust: 80, respect: 60, tension: 4, tags: ['littermate'], lastEvent: 'Brackenpaw saves his sister the best of his catch.',
  })

  setRelationshipPair(table, 'graystripe', 'brackenpaw', {
    affection: 38, trust: 48, respect: 40, tension: 14, tags: ['mentor'], lastEvent: 'Graystripe knows he owes Brackenpaw more training than he gives.',
  }, {
    affection: 42, trust: 46, respect: 50, tension: 22, tags: ['apprentice'], lastEvent: 'Brackenpaw waits for Graystripe and tries not to mind.',
  })

  setRelationshipPair(table, 'fireheart', 'brackenpaw', {
    affection: 48, trust: 66, respect: 54, tension: 4, tags: ['clanmate'], lastEvent: 'Fireheart has started taking Brackenpaw on his own patrols.',
  }, {
    affection: 54, trust: 74, respect: 74, tension: 2, tags: ['clanmate'], lastEvent: 'Brackenpaw learns more from Fireheart than from anyone.',
  })

  setRelationshipPair(table, 'longtail', 'swiftpaw', {
    affection: 46, trust: 52, respect: 44, tension: 12, tags: ['mentor'], lastEvent: 'Longtail is proud of how fast Swiftpaw is.',
  }, {
    affection: 44, trust: 56, respect: 58, tension: 20, tags: ['apprentice'], lastEvent: 'Swiftpaw wants Longtail to say he is ready.',
  })

  setRelationshipPair(table, 'longtail', 'tigerclaw', {
    affection: 38, trust: 60, respect: 86, tension: 8, tags: ['clanmate'], lastEvent: 'Longtail would follow Tigerclaw into any battle.',
  }, {
    affection: 12, trust: 38, respect: 30, tension: 8, tags: ['clanmate'], lastEvent: 'Tigerclaw finds Longtail useful.',
  })

  setRelationshipPair(table, 'longtail', 'fireheart', {
    affection: -10, trust: 14, respect: 26, tension: 38, tags: ['friction'], lastEvent: 'Longtail has never quite forgiven Fireheart for the nick in his ear.',
  }, {
    affection: -6, trust: 14, respect: 22, tension: 30, tags: ['friction'], lastEvent: 'Fireheart watches Longtail because Longtail watches Tigerclaw.',
  })

  setRelationshipPair(table, 'whitestorm', 'sandstorm', {
    affection: 48, trust: 72, respect: 64, tension: 4, tags: ['former-apprentice'], lastEvent: 'Whitestorm is pleased with the warrior Sandstorm has become.',
  }, {
    affection: 50, trust: 78, respect: 82, tension: 4, tags: ['former-mentor'], lastEvent: 'Sandstorm still hears Whitestorm’s advice when she hunts.',
  })

  setRelationshipPair(table, 'whitestorm', 'brindleface', {
    affection: 72, trust: 84, respect: 70, tension: 2, tags: ['mate'], lastEvent: 'Whitestorm stops at the nursery after every patrol.',
  }, {
    affection: 74, trust: 84, respect: 74, tension: 2, tags: ['mate'], lastEvent: 'Brindleface listens for Whitestorm’s step outside the brambles.',
  })

  setRelationshipPair(table, 'brindleface', 'sandstorm', {
    affection: 66, trust: 76, respect: 60, tension: 6, tags: ['kin'], lastEvent: 'Brindleface is proud of her grown daughter.',
  }, {
    affection: 60, trust: 74, respect: 64, tension: 6, tags: ['kin'], lastEvent: 'Sandstorm brings Brindleface the first pick of her catch.',
  })

  setRelationshipPair(table, 'brindleface', 'cloudkit', {
    affection: 82, trust: 60, respect: 30, tension: 10, tags: ['kin'], lastEvent: 'Brindleface loves Cloudkit as if she had borne him.',
  }, {
    affection: 84, trust: 88, respect: 52, tension: 8, tags: ['kin'], lastEvent: 'Cloudkit knows Brindleface will always forgive him.',
  })

  setRelationshipPair(table, 'brindleface', 'fernkit', {
    affection: 86, trust: 64, respect: 30, tension: 2, tags: ['kin'], lastEvent: 'Brindleface keeps Fernkit close on cold nights.',
  }, {
    affection: 90, trust: 94, respect: 60, tension: 0, tags: ['kin'], lastEvent: 'Fernkit feels safest beside Brindleface.',
  })

  setRelationshipPair(table, 'fireheart', 'cloudkit', {
    affection: 62, trust: 48, respect: 28, tension: 14, tags: ['kin'], lastEvent: 'Fireheart feels answerable for everything Cloudkit does.',
  }, {
    affection: 56, trust: 66, respect: 54, tension: 10, tags: ['kin'], lastEvent: 'Cloudkit wants Fireheart to notice how brave he is.',
  })

  setRelationshipPair(table, 'cloudkit', 'fernkit', {
    affection: 56, trust: 60, respect: 28, tension: 8, tags: ['denmate'], lastEvent: 'Cloudkit makes up the games and Fernkit gets to play.',
  }, {
    affection: 60, trust: 70, respect: 48, tension: 4, tags: ['denmate'], lastEvent: 'Fernkit thinks Cloudkit is afraid of nothing.',
  })

  setRelationshipPair(table, 'halftail', 'one-eye', {
    affection: 80, trust: 86, respect: 66, tension: 4, tags: ['mate'], lastEvent: 'Halftail repeats everything for One-eye, loudly.',
  }, {
    affection: 82, trust: 88, respect: 60, tension: 6, tags: ['mate'], lastEvent: 'One-eye pretends not to hear Halftail’s longer stories.',
  })

  setRelationshipPair(table, 'dustpelt', 'fireheart', {
    affection: -8, trust: 18, respect: 30, tension: 34, tags: ['friction'], lastEvent: 'Dustpelt is tired of hearing Fireheart praised.',
  }, {
    affection: 8, trust: 28, respect: 40, tension: 20, tags: ['friction'], lastEvent: 'Fireheart respects Dustpelt’s skill and avoids his temper.',
  })

  return table
}