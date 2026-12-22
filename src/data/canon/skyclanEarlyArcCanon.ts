import type { AppearanceDescriptor, CatCanonProfile, CatRole, CoatMarkingDescriptor, DistinctiveFeature, MoltProfile, RelationshipState, TraitProfile } from '../../types'
import { COMMON_CANON_SOURCE_HIERARCHY, createCanonAudit, createCanonNote, createRelationshipTable, setRelationshipPair } from './canonHelpers'

// Point in time: the opening of the SkyClan's Destiny period, several moons after
// the Clan was rebuilt in the gorge and the rats were beaten.
// Leafstar leads, Sharpclaw is deputy, Echosong is medicine cat. Clovertail's first
// litter (Rockshade, Bouncefire, Tinycloud), who arrived with her as kits, are brand-new
// warriors, and she is back in the nursery expecting Patchfoot's kits. Fallowfern is
// nursing her litter by Waspwhisker. Petalnose's kits (Sagepaw, Mintpaw) are apprentices,
// and daylight warriors (kittypets who go home at dusk) are part of the Clan.
// Left out of the starting roster although present in the books: Shrewtooth, Tangle,
// Harveymoon, Macgyver, Frecklepaw and Snookpaw.
export const CANON_SCOPE =
  'SkyClan in the gorge several moons after the Clan was rebuilt: the rats are beaten, Clovertail\u2019s first litter have just become warriors, two queens fill the nursery, and daylight warriors share the patrols.'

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

const clanSource = 'SkyClan gorge era (Firestar\u2019s Quest / SkyClan\u2019s Destiny)'

const APPEARANCE_WARNING = 'Eye colour and build are gameplay choices or unconfirmed; no reachable source settled them.'
const COAT_WARNING = 'Coat, eye colour and build are from memory or gameplay choices; no reachable source confirmed them.'

interface SkyProfileSpec {
  id: string
  name: string
  role: CatRole
  ageLabel: string
  summary: string
  furColor: string
  markings: string
  eyeColor: string
  eyeColorHex: number
  meshColor: number
  accentColor: number
  patternType: AppearanceDescriptor['patternType']
  patternColor: number
  chestColor: number
  pawColor: number
  muzzleColor: number
  markings3d: CoatMarkingDescriptor[]
  tailProfile: AppearanceDescriptor['tailProfile']
  build: AppearanceDescriptor['build']
  distinctiveFeatures?: DistinctiveFeature[]
  story: string
  tendencies: string[]
  traits: TraitProfile
  roleNote: string
  appearanceNote: string
  behaviorNote: string
  relationshipNote: string
  warnings?: string[]
}

const profile = (spec: SkyProfileSpec): CatCanonProfile => ({
  id: spec.id,
  name: spec.name,
  role: spec.role,
  ageLabel: spec.ageLabel,
  appearance: {
    summary: spec.summary,
    furColor: spec.furColor,
    markings: spec.markings,
    eyeColor: spec.eyeColor,
    eyeColorHex: spec.eyeColorHex,
    meshColor: spec.meshColor,
    accentColor: spec.accentColor,
    patternType: spec.patternType,
    patternColor: spec.patternColor,
    chestColor: spec.chestColor,
    pawColor: spec.pawColor,
    muzzleColor: spec.muzzleColor,
    markings3d: spec.markings3d,
    moltProfile: skyClanMoltProfile,
    tailProfile: spec.tailProfile,
    distinctiveFeatures: spec.distinctiveFeatures ?? [],
    build: spec.build,
  },
  story: spec.story,
  tendencies: spec.tendencies,
  traits: spec.traits,
  canonNotes: [createCanonNote(spec.roleNote, 'textual', clanSource)],
  canonAudit: createCanonAudit(
    createCanonNote(spec.appearanceNote, 'textual', clanSource),
    createCanonNote(spec.behaviorNote, 'inference', clanSource),
    createCanonNote(spec.relationshipNote, 'textual', clanSource),
    spec.warnings ?? [],
  ),
})

const stripe = (label: string, color: number, opacity = 0.6): CoatMarkingDescriptor => ({
  label,
  zone: 'body',
  shape: 'stripe',
  color,
  position: { x: 0.32, y: 0.18, z: 0 },
  scale: { x: 0.66, y: 0.14, z: 0.2 },
  opacity,
})

const rumpStripe = (label: string, color: number, opacity = 0.5): CoatMarkingDescriptor => ({
  label,
  zone: 'rump',
  shape: 'stripe',
  color,
  position: { x: -0.12, y: 0.18, z: -0.22 },
  scale: { x: 0.38, y: 0.14, z: 0.12 },
  opacity,
})

const backShade = (label: string, color: number, opacity = 0.3): CoatMarkingDescriptor => ({
  label,
  zone: 'body',
  shape: 'smoke',
  color,
  position: { x: 0.02, y: 0.28, z: 0 },
  scale: { x: 0.8, y: 0.18, z: 0.2 },
  opacity,
})

const bodyPatch = (label: string, color: number, opacity = 0.85): CoatMarkingDescriptor => ({
  label,
  zone: 'body',
  shape: 'patch',
  color,
  position: { x: 0.18, y: 0.2, z: 0.12 },
  scale: { x: 0.46, y: 0.2, z: 0.22 },
  opacity,
})

const rumpPatch = (label: string, color: number, opacity = 0.85): CoatMarkingDescriptor => ({
  label,
  zone: 'rump',
  shape: 'patch',
  color,
  position: { x: -0.16, y: 0.2, z: -0.14 },
  scale: { x: 0.4, y: 0.2, z: 0.2 },
  opacity,
})

const headPatch = (label: string, color: number, opacity = 0.8): CoatMarkingDescriptor => ({
  label,
  zone: 'head',
  shape: 'patch',
  color,
  position: { x: 0.02, y: 0.18, z: 0 },
  scale: { x: 0.38, y: 0.18, z: 0.16 },
  opacity,
})

export const skyClanCanonProfiles: CatCanonProfile[] = [
  profile({
    id: 'leafstar',
    name: 'Leafstar',
    role: 'leader',
    ageLabel: 'first leader of the new SkyClan',
    summary: 'A brown-and-cream tabby she-cat with amber eyes and the long, strong hind legs of her Clan.',
    furColor: 'brown-and-cream tabby',
    markings: 'warm brown tabby stripes over a cream chest, belly and paws',
    eyeColor: 'amber',
    eyeColorHex: 0xe0a44e,
    meshColor: 0x9a7350,
    accentColor: 0xe6d3b0,
    patternType: 'spotted-tabby',
    patternColor: 0x5e432c,
    chestColor: 0xeedfc2,
    pawColor: 0xe6d3b0,
    muzzleColor: 0xf0e2c8,
    markings3d: [stripe('shoulder tabby bars', 0x5e432c), rumpStripe('haunch tabby bars', 0x5e432c)],
    tailProfile: 'sleek',
    build: 'light',
    story:
      'Leafstar was a loner called Leaf, then a warrior called Leafdapple, and she is the first cat to lead it in its new home. Loner life left her independent, and with no older leader to copy she listens hard, decides for herself, and worries afterwards about whether a Clan made of rogues, loners and kittypets will hold together.',
    tendencies: ['hears every side before deciding', 'checks on the nursery and the elders herself', 'climbs to Skyrock when she needs to think'],
    traits: { compassion: 82, boldness: 68, patience: 74, playfulness: 20, ambition: 56, aggression: 20, sociability: 58, dutifulness: 92 },
    roleNote: 'Leafstar, once the loner Leaf and then the warrior Leafdapple, is the leader of the rebuilt SkyClan.',
    appearanceNote: 'Leafstar is a brown-and-cream tabby she-cat with amber eyes.',
    behaviorNote: 'Her sliders favour fairness, care and duty over force; she leads by consent more than by command.',
    relationshipNote: 'She relies on Sharpclaw as deputy and Echosong as medicine cat, and is close to the daylight warrior Billystorm.',
  }),
  profile({
    id: 'sharpclaw',
    name: 'Sharpclaw',
    role: 'deputy',
    ageLabel: 'exacting deputy',
    summary: 'A broad-shouldered dark ginger tabby tom with powerful haunches, green eyes and a stare that misses very little.',
    furColor: 'dark ginger tabby',
    markings: 'deep ginger coat with darker tabby bars and a slightly paler muzzle',
    eyeColor: 'green',
    eyeColorHex: 0x7fbf5e,
    meshColor: 0xa9552a,
    accentColor: 0xc46f3d,
    patternType: 'spotted-tabby',
    patternColor: 0x7c3b1b,
    chestColor: 0xc98450,
    pawColor: 0xb96a3a,
    muzzleColor: 0xd39a6c,
    markings3d: [stripe('dark ginger bars', 0x7c3b1b, 0.42), backShade('dark ginger spine', 0x7c3b1b, 0.34)],
    tailProfile: 'sleek',
    build: 'broad',
    distinctiveFeatures: [{ type: 'scar', label: 'rat-bite scar', placement: 'shoulder', side: 'left', severity: 18, rotation: 0.3 }],
    story:
      'Sharpclaw was the rogue Scratch until the Clan gave him a name and a purpose. As deputy he runs the patrols and the training hard, because he believes a Clan this new cannot afford to be soft. He has little patience for cats who keep one paw in Twolegplace.',
    tendencies: ['drills the fighting moves until they are right', 'counts who turned up for the dawn patrol', 'says what he thinks of daylight warriors'],
    traits: { compassion: 34, boldness: 88, patience: 34, playfulness: 10, ambition: 80, aggression: 66, sociability: 30, dutifulness: 86 },
    roleNote: 'Sharpclaw, formerly the rogue Scratch, is deputy of SkyClan.',
    appearanceNote: 'Sharpclaw is a dark ginger tabby tom with green eyes.',
    behaviorNote: 'His sliders stress drive, bluntness and ambition, with real loyalty underneath.',
    relationshipNote: 'He supports Leafstar while disagreeing with her openly about the daylight warriors; he trained Cherrytail, who is his mate in later seasons, which is not seeded here.',
  }),
  profile({
    id: 'echosong',
    name: 'Echosong',
    role: 'medicine-cat',
    ageLabel: 'medicine cat',
    summary: 'A small silver tabby she-cat with wide green eyes and soft, fine fur.',
    furColor: 'silver tabby',
    markings: 'pale silver coat with fine darker gray tabby stripes and a white chest',
    eyeColor: 'green',
    eyeColorHex: 0x86c96f,
    meshColor: 0xb9bec4,
    accentColor: 0xdfe3e6,
    patternType: 'spotted-tabby',
    patternColor: 0x7b828a,
    chestColor: 0xf0f2f3,
    pawColor: 0xdfe3e6,
    muzzleColor: 0xeef0f1,
    markings3d: [stripe('fine silver tabby bars', 0x7b828a, 0.5), rumpStripe('haunch bars', 0x7b828a, 0.42)],
    tailProfile: 'plumed',
    build: 'light',
    story:
      'Echosong was a kittypet named Echo who dreamed of starry cats long before she knew what they were. She had only a few borrowed lessons and her dreams to learn from, with no medicine cat living in the gorge to teach her, which leaves her gentle with others and hard on herself. She goes to the Whispering Cave when she needs an answer.',
    tendencies: ['sorts the herb cracks every morning', 'slips away to the Whispering Cave', 'notices who is limping before they admit it'],
    traits: { compassion: 92, boldness: 36, patience: 86, playfulness: 16, ambition: 16, aggression: 6, sociability: 50, dutifulness: 94 },
    roleNote: 'Echosong, formerly the kittypet Echo, is SkyClan\u2019s medicine cat.',
    appearanceNote: 'Echosong is a silver tabby she-cat with green eyes.',
    behaviorNote: 'Her sliders stress care, patience and self-doubt rather than authority.',
    relationshipNote: 'She is Leafstar\u2019s closest adviser and feels the lack of a medicine-cat mentor of her own.',
  }),
  profile({
    id: 'patchfoot',
    name: 'Patchfoot',
    role: 'warrior',
    ageLabel: 'senior warrior',
    summary: 'A sturdy black-and-white tom with amber eyes and one conspicuously white forepaw.',
    furColor: 'black-and-white',
    markings: 'black coat broken by white patches on the chest, face and paws',
    eyeColor: 'amber',
    eyeColorHex: 0xdfa650,
    meshColor: 0x26272b,
    accentColor: 0xf1f0ec,
    patternType: 'mottled',
    patternColor: 0xf1f0ec,
    chestColor: 0xf4f3ef,
    pawColor: 0xf1f0ec,
    muzzleColor: 0xf4f3ef,
    markings3d: [bodyPatch('white flank patch', 0xf1f0ec), headPatch('white face blaze', 0xf1f0ec, 0.7)],
    tailProfile: 'sleek',
    build: 'steady',
    story:
      'Patchfoot was the rogue Patch before he answered the call to rebuild the Clan, and he has been a dependable part of every patrol since. He is easygoing in camp and stubborn in a fight, and these days he spends a good deal of time near the nursery with Clovertail.',
    tendencies: ['volunteers for the patrol nobody wants', 'brings the first catch to the nursery', 'keeps tempers from boiling over'],
    traits: { compassion: 62, boldness: 64, patience: 66, playfulness: 30, ambition: 28, aggression: 30, sociability: 60, dutifulness: 82 },
    roleNote: 'Patchfoot, formerly the rogue Patch, is one of the founding warriors of the rebuilt SkyClan.',
    appearanceNote: 'Patchfoot is a black-and-white tom.',
    behaviorNote: 'His sliders describe a steady, good-humoured senior warrior.',
    relationshipNote: 'Clovertail is his mate and is expecting his kits. He trained her son Bouncefire.',
    warnings: [APPEARANCE_WARNING],
  }),
  profile({
    id: 'petalnose',
    name: 'Petalnose',
    role: 'warrior',
    ageLabel: 'warrior and mother',
    summary: 'A slender pale gray she-cat with blue eyes and a quiet, watchful manner.',
    furColor: 'pale gray',
    markings: 'smooth pale gray coat, a shade lighter on the chest and muzzle',
    eyeColor: 'blue',
    eyeColorHex: 0x7fb4dc,
    meshColor: 0xb3b8be,
    accentColor: 0xd2d6da,
    patternType: 'solid',
    patternColor: 0x8d939a,
    chestColor: 0xdfe2e5,
    pawColor: 0xcfd3d7,
    muzzleColor: 0xe4e6e8,
    markings3d: [backShade('soft gray back', 0x8d939a, 0.24)],
    tailProfile: 'sleek',
    build: 'light',
    story:
      'Petalnose was Petal, shut up hungry with her two small kits by a cruel Twoleg until her mate Rainfur begged SkyClan to get them out. Rainfur died soon after in the battle with the rats. She has raised Sagepaw and Mintpaw in the gorge and has never forgotten who came for them.',
    tendencies: ['watches her kits train from the cliff trail', 'speaks up for newcomers', 'hunts alone along the rim at dawn'],
    traits: { compassion: 80, boldness: 52, patience: 78, playfulness: 22, ambition: 24, aggression: 16, sociability: 52, dutifulness: 80 },
    roleNote: 'Petalnose, formerly Petal, was rescued from a neglectful Twoleg and is a SkyClan warrior and the mother of Sagepaw and Mintpaw.',
    appearanceNote: 'Petalnose is a pale gray she-cat.',
    behaviorNote: 'Her sliders describe a calm, grateful, protective warrior.',
    relationshipNote: 'Sagepaw, whom she also mentors, and Mintpaw are her kits by Rainfur, who died in the battle with the rats.',
    warnings: [APPEARANCE_WARNING],
  }),
  profile({
    id: 'sparrowpelt',
    name: 'Sparrowpelt',
    role: 'warrior',
    ageLabel: 'warrior',
    summary: 'A dark brown tabby tom with amber eyes, broad shoulders and a slightly battered look.',
    furColor: 'dark brown tabby',
    markings: 'dark brown coat with near-black tabby stripes and a lighter brown chest',
    eyeColor: 'amber',
    eyeColorHex: 0xd9a04c,
    meshColor: 0x5c4330,
    accentColor: 0x7d5e44,
    patternType: 'spotted-tabby',
    patternColor: 0x2e2118,
    chestColor: 0x8c6c50,
    pawColor: 0x6f543e,
    muzzleColor: 0x9a7a5e,
    markings3d: [stripe('dark tabby bars', 0x2e2118, 0.7), rumpStripe('haunch bars', 0x2e2118, 0.6)],
    tailProfile: 'sleek',
    build: 'steady',
    story:
      'Sparrowpelt and his sister Cherrytail were kittypets called Boris and Cherry who were teased for jumping too high. They were the first young cats to join the new Clan. He is the more cautious of the two, proud of being Clanborn in everything but birth and quick to bristle at cats who only stay for the day.',
    tendencies: ['follows his sister into trouble, then gets her out', 'takes the high branch on a hunt', 'grumbles about kittypet scent'],
    traits: { compassion: 50, boldness: 66, patience: 54, playfulness: 36, ambition: 44, aggression: 34, sociability: 48, dutifulness: 78 },
    roleNote: 'Sparrowpelt, once the kittypet Boris, was among the first apprentices of the rebuilt Clan.',
    appearanceNote: 'Sparrowpelt is a dark brown tabby tom.',
    behaviorNote: 'His sliders make him loyal and a little prickly, steadier than his littermate.',
    relationshipNote: 'Cherrytail is his littermate. Leafstar trained him, and he trained Tinycloud.',
    warnings: [APPEARANCE_WARNING],
  }),
  profile({
    id: 'cherrytail',
    name: 'Cherrytail',
    role: 'warrior',
    ageLabel: 'warrior',
    summary: 'A lively tortoiseshell-and-white she-cat with green eyes and a tail that is never still.',
    furColor: 'tortoiseshell-and-white',
    markings: 'black and ginger tortoiseshell patches over a white chest, belly and paws',
    eyeColor: 'green',
    eyeColorHex: 0x86c468,
    meshColor: 0x3a2c25,
    accentColor: 0xc9773a,
    patternType: 'mottled',
    patternColor: 0xc9773a,
    chestColor: 0xf3efe8,
    pawColor: 0xf0ebe3,
    muzzleColor: 0xf3efe8,
    markings3d: [bodyPatch('ginger shoulder patch', 0xc9773a), rumpPatch('ginger haunch patch', 0xd08a4c), headPatch('ginger brow patch', 0xc9773a, 0.7)],
    tailProfile: 'plumed',
    build: 'light',
    story:
      'Cherrytail was the kittypet Cherry, and she threw herself into Clan life without a backward glance. She talks fast, leaps first, and has an opinion on everything, including how the deputy runs his patrols. She is one of the best tree-hunters the Clan has.',
    tendencies: ['is first up any tree', 'argues with the deputy and enjoys it', 'tells the apprentices how it was in the beginning'],
    traits: { compassion: 58, boldness: 84, patience: 30, playfulness: 68, ambition: 46, aggression: 30, sociability: 80, dutifulness: 66 },
    roleNote: 'Cherrytail, once the kittypet Cherry, was among the first apprentices of the rebuilt Clan.',
    appearanceNote: 'Cherrytail is a tortoiseshell-and-white she-cat.',
    behaviorNote: 'Her sliders make her quick, outspoken and sociable.',
    relationshipNote: 'Sparrowpelt is her littermate. Sharpclaw trained her, and she trained Rockshade.',
    warnings: [APPEARANCE_WARNING],
  }),
  profile({
    id: 'waspwhisker',
    name: 'Waspwhisker',
    role: 'warrior',
    ageLabel: 'warrior',
    summary: 'A gray-and-white tom with yellow-amber eyes and a restless, springy way of moving.',
    furColor: 'gray-and-white',
    markings: 'mid-gray back and tail over white legs, chest and muzzle',
    eyeColor: 'amber',
    eyeColorHex: 0xe2b356,
    meshColor: 0x8a8f96,
    accentColor: 0xf0f0ee,
    patternType: 'mottled',
    patternColor: 0xf0f0ee,
    chestColor: 0xf3f3f1,
    pawColor: 0xf0f0ee,
    muzzleColor: 0xf3f3f1,
    markings3d: [bodyPatch('white side patch', 0xf0f0ee, 0.8)],
    tailProfile: 'bushy',
    build: 'steady',
    story:
      'Waspwhisker arrived as a loner after the Clan had already settled and took to its rules as if he had been waiting for them. He is energetic, a little anxious to do things properly, and divides himself between training Mintpaw and checking on Fallowfern and their four kits.',
    tendencies: ['double-checks the scent markers', 'takes Mintpaw out before the sun is over the cliff', 'paces when the patrol is late back'],
    traits: { compassion: 60, boldness: 62, patience: 48, playfulness: 40, ambition: 40, aggression: 28, sociability: 62, dutifulness: 84 },
    roleNote: 'Waspwhisker is a SkyClan warrior who joined after the Clan was rebuilt.',
    appearanceNote: 'Waspwhisker is a gray-and-white tom.',
    behaviorNote: 'His sliders describe a keen, conscientious warrior.',
    relationshipNote: 'He mentors Mintpaw. Fallowfern is his mate, and Nettlekit, Plumkit, Rabbitkit and Creekkit are their kits.',
    warnings: [COAT_WARNING],
  }),
  profile({
    id: 'clovertail',
    name: 'Clovertail',
    role: 'queen',
    ageLabel: 'mature nursery cat',
    summary: 'A light brown she-cat with a white belly and white legs, soft-furred and round-faced.',
    furColor: 'light brown',
    markings: 'light brown back and tail over a white belly and four white legs',
    eyeColor: 'green',
    eyeColorHex: 0x8cc272,
    meshColor: 0xb08a63,
    accentColor: 0xf2ece2,
    patternType: 'solid',
    patternColor: 0x8a6846,
    chestColor: 0xf5f0e7,
    pawColor: 0xf2ece2,
    muzzleColor: 0xefe4d3,
    markings3d: [backShade('brown saddle', 0x8a6846, 0.26)],
    tailProfile: 'bushy',
    build: 'steady',
    story:
      'Clovertail was the loner Clover, who came to the gorge with three small kits, looking for somewhere safe to raise them. They have just become the warriors Rockshade, Bouncefire and Tinycloud. She runs the nursery with cheerful firmness and is expecting a second litter, this time with Patchfoot.',
    tendencies: ['keeps the nursery moss fresh', 'fusses over her grown kits', 'has a sharp word for anyone who wakes the nursery'],
    traits: { compassion: 78, boldness: 46, patience: 64, playfulness: 34, ambition: 22, aggression: 24, sociability: 72, dutifulness: 70 },
    roleNote: 'Clovertail, formerly the loner Clover, is the Clan\u2019s senior queen.',
    appearanceNote: 'Clovertail is a light brown she-cat with a white belly and legs and green eyes.',
    behaviorNote: 'Her sliders describe a warm, practical queen who joined for safety and stayed out of loyalty.',
    relationshipNote: 'She is the mother of Rockshade, Bouncefire and Tinycloud, and is expecting kits by her mate Patchfoot, who is not the father of the first litter.',
  }),
  profile({
    id: 'ebonyclaw',
    name: 'Ebonyclaw',
    role: 'warrior',
    ageLabel: 'daylight warrior',
    summary: 'A long-legged, lithe, strikingly black she-cat with green eyes and a well-fed shine to her coat.',
    furColor: 'black',
    markings: 'glossy solid black coat',
    eyeColor: 'green',
    eyeColorHex: 0x84c46c,
    meshColor: 0x1f2024,
    accentColor: 0x3d3f46,
    patternType: 'solid',
    patternColor: 0x15161a,
    chestColor: 0x33353b,
    pawColor: 0x2a2b30,
    muzzleColor: 0x3d3f46,
    markings3d: [backShade('glossy black sheen', 0x3d3f46, 0.2)],
    tailProfile: 'sleek',
    build: 'light',
    story:
      'Ebonyclaw is a daylight warrior: she lives with her Twolegs at night and climbs the fence at dawn to hunt and patrol with the Clan. She is calm, capable, and long past minding the remarks. Her apprentice Frecklepaw, another daylight cat, is not in camp today.',
    tendencies: ['arrives with the first light over the fence', 'works twice as hard to settle the argument', 'heads for Twolegplace at dusk'],
    traits: { compassion: 60, boldness: 66, patience: 68, playfulness: 24, ambition: 40, aggression: 26, sociability: 50, dutifulness: 76 },
    roleNote: 'Ebonyclaw is a daylight warrior, a kittypet who trains and serves with SkyClan by day.',
    appearanceNote: 'Ebonyclaw is a lithe black she-cat with green eyes.',
    behaviorNote: 'Her sliders describe an even-tempered, capable warrior used to being doubted.',
    relationshipNote: 'She is on good terms with Billystorm and mentors the daylight apprentice Frecklepaw, who is not part of this starting roster.',
  }),
  profile({
    id: 'billystorm',
    name: 'Billystorm',
    role: 'warrior',
    ageLabel: 'daylight warrior',
    summary: 'A solid ginger-and-white tom with green eyes and an open, friendly face.',
    furColor: 'ginger-and-white',
    markings: 'bright ginger back, head and tail over a white chest, belly and legs',
    eyeColor: 'green',
    eyeColorHex: 0x7fc066,
    meshColor: 0xcf7f3c,
    accentColor: 0xf4efe6,
    patternType: 'mottled',
    patternColor: 0xf4efe6,
    chestColor: 0xf6f2ea,
    pawColor: 0xf4efe6,
    muzzleColor: 0xf6f2ea,
    markings3d: [bodyPatch('white flank patch', 0xf4efe6, 0.8)],
    tailProfile: 'bushy',
    build: 'broad',
    story:
      'Billystorm is the daylight warrior the others measure themselves against: reliable, brave, and entirely without embarrassment about where he sleeps. He thinks a cat can be loyal to two homes at once, and he says so. Leafstar finds him easy to talk to.',
    tendencies: ['brings news from Twolegplace', 'offers to take the far border', 'stays later than he should'],
    traits: { compassion: 70, boldness: 72, patience: 62, playfulness: 38, ambition: 34, aggression: 28, sociability: 70, dutifulness: 78 },
    roleNote: 'Billystorm is a daylight warrior, a kittypet who trains and serves with SkyClan by day.',
    appearanceNote: 'Billystorm is a ginger-and-white tom.',
    behaviorNote: 'His sliders describe a confident, warm, steady cat.',
    relationshipNote: 'He grows close to Leafstar; Sharpclaw distrusts his divided life. He mentors the daylight apprentice Snookpaw, who is not part of this starting roster.',
    warnings: [COAT_WARNING],
  }),
  profile({
    id: 'rockshade',
    name: 'Rockshade',
    role: 'warrior',
    ageLabel: 'young warrior',
    summary: 'A long-legged black tom with amber eyes and the lanky frame of a cat not quite finished growing.',
    furColor: 'black',
    markings: 'solid black coat with a dull, dusty finish',
    eyeColor: 'amber',
    eyeColorHex: 0xd89e4a,
    meshColor: 0x2a2a2e,
    accentColor: 0x47474d,
    patternType: 'solid',
    patternColor: 0x1b1b1f,
    chestColor: 0x3c3c42,
    pawColor: 0x323237,
    muzzleColor: 0x47474d,
    markings3d: [backShade('dusty black back', 0x47474d, 0.22)],
    tailProfile: 'sleek',
    build: 'steady',
    story:
      'Rockshade is one of Clovertail\u2019s first litter, brought to the gorge as a kit just as the Clan was finding its paws. He is a brand-new warrior with something to prove, and he tends to take his cue from Sharpclaw on what a real warrior looks like.',
    tendencies: ['copies the deputy\u2019s fighting stance', 'needles the daylight warriors', 'races his littermates up the cliff trail'],
    traits: { compassion: 40, boldness: 76, patience: 34, playfulness: 46, ambition: 66, aggression: 50, sociability: 50, dutifulness: 70 },
    roleNote: 'Rockshade is a young SkyClan warrior, one of Clovertail\u2019s first litter.',
    appearanceNote: 'Rockshade is a black tom.',
    behaviorNote: 'His sliders describe a proud, competitive young warrior.',
    relationshipNote: 'Clovertail is his mother; Bouncefire and Tinycloud are his littermates. Cherrytail was his mentor.',
    warnings: [APPEARANCE_WARNING],
  }),
  profile({
    id: 'bouncefire',
    name: 'Bouncefire',
    role: 'warrior',
    ageLabel: 'young warrior',
    summary: 'A wiry ginger tom with green eyes who seems to be mid-leap even when standing still.',
    furColor: 'ginger',
    markings: 'bright ginger coat with faintly darker rings on the tail',
    eyeColor: 'green',
    eyeColorHex: 0x88c56a,
    meshColor: 0xd27c38,
    accentColor: 0xe89c58,
    patternType: 'solid',
    patternColor: 0xa85c24,
    chestColor: 0xeab07a,
    pawColor: 0xdd9450,
    muzzleColor: 0xedbb8c,
    markings3d: [backShade('deeper ginger back', 0xa85c24, 0.26)],
    tailProfile: 'bushy',
    build: 'light',
    story:
      'Bouncefire earned the first half of his name as a kit and has not slowed down since. He is the best jumper of Clovertail\u2019s litter and the most likely to try a leap before checking where it lands.',
    tendencies: ['jumps for birds other cats would stalk', 'turns chores into contests', 'lands on his littermates'],
    traits: { compassion: 52, boldness: 82, patience: 26, playfulness: 78, ambition: 44, aggression: 30, sociability: 72, dutifulness: 60 },
    roleNote: 'Bouncefire is a young SkyClan warrior, one of Clovertail\u2019s first litter.',
    appearanceNote: 'Bouncefire is a ginger tom.',
    behaviorNote: 'His sliders describe a bold, playful, impatient young warrior.',
    relationshipNote: 'Clovertail is his mother; Rockshade and Tinycloud are his littermates. Patchfoot was his mentor.',
    warnings: [APPEARANCE_WARNING],
  }),
  profile({
    id: 'tinycloud',
    name: 'Tinycloud',
    role: 'warrior',
    ageLabel: 'young warrior',
    summary: 'A very small white she-cat with blue eyes, neat paws and a surprisingly loud voice.',
    furColor: 'white',
    markings: 'pure white coat',
    eyeColor: 'blue',
    eyeColorHex: 0x86b9e0,
    meshColor: 0xf0efec,
    accentColor: 0xffffff,
    patternType: 'solid',
    patternColor: 0xdad8d3,
    chestColor: 0xfafaf8,
    pawColor: 0xf6f5f2,
    muzzleColor: 0xf7ebe6,
    markings3d: [backShade('soft cream shadow', 0xdad8d3, 0.16)],
    tailProfile: 'plumed',
    build: 'light',
    story:
      'Tinycloud is the smallest of Clovertail\u2019s first litter and has spent her life making sure nobody treats her that way. She is quick, neat on a narrow ledge, and fond of her mother\u2019s nursery gossip.',
    tendencies: ['takes the ledges too narrow for anyone else', 'visits the nursery to see her mother', 'refuses help she does not need'],
    traits: { compassion: 66, boldness: 70, patience: 46, playfulness: 58, ambition: 48, aggression: 24, sociability: 74, dutifulness: 68 },
    roleNote: 'Tinycloud is a young SkyClan warrior, one of Clovertail\u2019s first litter.',
    appearanceNote: 'Tinycloud is a small white she-cat.',
    behaviorNote: 'Her sliders describe a spirited, sociable young warrior.',
    relationshipNote: 'Clovertail is her mother; Rockshade and Bouncefire are her littermates. Sparrowpelt was her mentor.',
    warnings: [APPEARANCE_WARNING],
  }),
  profile({
    id: 'sagepaw',
    name: 'Sagepaw',
    role: 'apprentice',
    ageLabel: 'apprentice',
    summary: 'A pale gray tom with blue eyes, the image of his mother but stockier.',
    furColor: 'pale gray',
    markings: 'pale gray coat with a slightly darker tail and ears',
    eyeColor: 'blue',
    eyeColorHex: 0x82b2d8,
    meshColor: 0xa9aeb4,
    accentColor: 0xc8ccd0,
    patternType: 'solid',
    patternColor: 0x858b92,
    chestColor: 0xd6d9dc,
    pawColor: 0xc4c8cc,
    muzzleColor: 0xdcdee0,
    markings3d: [backShade('gray back', 0x858b92, 0.24)],
    tailProfile: 'sleek',
    build: 'steady',
    story:
      'Sagepaw was carried into the gorge as a tiny kit and does not remember living anywhere else. He is eager and a bit reckless on the cliff trails, and he will take the warrior name Sagenose if he gets through his training in one piece.',
    tendencies: ['takes the cliff trail faster than he should', 'practises the high leap after everyone has stopped', 'sticks close to his sister'],
    traits: { compassion: 54, boldness: 72, patience: 36, playfulness: 64, ambition: 54, aggression: 26, sociability: 64, dutifulness: 66 },
    roleNote: 'Sagepaw is a SkyClan apprentice, son of Petalnose, who later becomes Sagenose.',
    appearanceNote: 'Sagepaw is a pale gray tom.',
    behaviorNote: 'His sliders describe a keen, slightly reckless apprentice.',
    relationshipNote: 'Petalnose is his mother and Mintpaw is his littermate. Petalnose is also his mentor.',
    warnings: [APPEARANCE_WARNING],
  }),
  profile({
    id: 'mintpaw',
    name: 'Mintpaw',
    role: 'apprentice',
    ageLabel: 'apprentice',
    summary: 'A gray tabby she-cat with blue eyes and neat darker stripes down her sides.',
    furColor: 'gray tabby',
    markings: 'mid-gray coat with darker gray tabby stripes and a pale chin',
    eyeColor: 'blue',
    eyeColorHex: 0x84b4da,
    meshColor: 0x8f949a,
    accentColor: 0xb4b9be,
    patternType: 'spotted-tabby',
    patternColor: 0x5b6067,
    chestColor: 0xc6cace,
    pawColor: 0xaeb3b8,
    muzzleColor: 0xd0d3d6,
    markings3d: [stripe('gray tabby bars', 0x5b6067, 0.6), rumpStripe('haunch bars', 0x5b6067, 0.5)],
    tailProfile: 'sleek',
    build: 'light',
    story:
      'Mintpaw is the more careful of Petalnose\u2019s two kits. She asks a great many questions, remembers the answers, and is already a tidy hunter of mice along the rim. Her warrior name will be Mintfur.',
    tendencies: ['asks why before she asks how', 'keeps an eye on her brother', 'is first awake in the apprentices\u2019 den'],
    traits: { compassion: 66, boldness: 54, patience: 62, playfulness: 52, ambition: 46, aggression: 18, sociability: 66, dutifulness: 76 },
    roleNote: 'Mintpaw is a SkyClan apprentice, daughter of Petalnose, who later becomes Mintfur.',
    appearanceNote: 'Mintpaw is a gray tabby she-cat with blue eyes.',
    behaviorNote: 'Her sliders describe a thoughtful, diligent apprentice.',
    relationshipNote: 'Petalnose is her mother and Sagepaw is her littermate. Waspwhisker is her mentor.',
  }),
  profile({
    id: 'fallowfern',
    name: 'Fallowfern',
    role: 'queen',
    ageLabel: 'nursing queen',
    summary: 'A pale brown she-cat with green eyes, soft fur and the patient look of a cat being climbed on.',
    furColor: 'pale brown',
    markings: 'plain pale brown coat, creamier on the chest and muzzle',
    eyeColor: 'green',
    eyeColorHex: 0x90c274,
    meshColor: 0xb99a76,
    accentColor: 0xdcc8aa,
    patternType: 'solid',
    patternColor: 0x94754f,
    chestColor: 0xe6d6bd,
    pawColor: 0xd2ba98,
    muzzleColor: 0xe8dac4,
    markings3d: [backShade('fawn back', 0x94754f, 0.24)],
    tailProfile: 'bushy',
    build: 'steady',
    story:
      'Fallowfern lived as a loner until she joined the rebuilt Clan, where she and Waspwhisker became mates. Their four kits are the busiest thing in the gorge, and she has given up expecting to finish a meal or a nap in one go.',
    tendencies: ['counts four tails before she sleeps', 'sends Waspwhisker out for softer moss', 'keeps the kits back from the cave lip'],
    traits: { compassion: 80, boldness: 42, patience: 78, playfulness: 36, ambition: 18, aggression: 16, sociability: 64, dutifulness: 74 },
    roleNote: 'Fallowfern is a SkyClan queen who joined the Clan as a loner after it was rebuilt.',
    appearanceNote: 'Fallowfern is a pale brown she-cat.',
    behaviorNote: 'Her sliders describe a patient, protective nursing queen.',
    relationshipNote: 'Waspwhisker is her mate, and Nettlekit, Plumkit, Rabbitkit and Creekkit are their kits.',
    warnings: [COAT_WARNING],
  }),
  profile({
    id: 'lichenfur',
    name: 'Lichenfur',
    role: 'elder',
    ageLabel: 'elder',
    summary: 'A mottled gray she-cat with amber eyes, thin-furred along the spine and stiff in the hips.',
    furColor: 'mottled gray',
    markings: 'patchy light and dark gray, like lichen on old stone',
    eyeColor: 'amber',
    eyeColorHex: 0xd6a552,
    meshColor: 0x8b8f8c,
    accentColor: 0xb9bdb6,
    patternType: 'mottled',
    patternColor: 0x5f6462,
    chestColor: 0xc3c6c0,
    pawColor: 0xa4a8a3,
    muzzleColor: 0xd0d2cd,
    markings3d: [bodyPatch('dark gray flank mottling', 0x5f6462, 0.6), rumpPatch('pale gray haunch mottling', 0xb9bdb6, 0.6)],
    tailProfile: 'sleek',
    build: 'light',
    story:
      'Lichenfur was already old when she joined the rebuilt Clan, at a time when feeding herself had stopped being easy. She is still slightly surprised to be brought fresh-kill, and pays for it with sharp advice and an eye on the kits.',
    tendencies: ['finds the first patch of sun every morning', 'tells the kits stories that end badly for foxes', 'grumbles about the climb and refuses help with it'],
    traits: { compassion: 58, boldness: 54, patience: 52, playfulness: 18, ambition: 10, aggression: 30, sociability: 46, dutifulness: 62 },
    roleNote: 'Lichenfur is one of the elders of the rebuilt SkyClan and joined after it was founded.',
    appearanceNote: 'Lichenfur is a mottled gray she-cat.',
    behaviorNote: 'Her sliders describe a tart, watchful elder who came late to Clan life.',
    relationshipNote: 'No kin of hers were found in the reachable sources.',
    warnings: [COAT_WARNING],
  }),
  profile({
    id: 'nettlekit',
    name: 'Nettlekit',
    role: 'kit',
    ageLabel: 'young kit',
    summary: 'A sturdy pale brown tom kit with green eyes and his mother\u2019s coloring.',
    furColor: 'pale brown',
    markings: 'pale brown fluff, darker down the back',
    eyeColor: 'green',
    eyeColorHex: 0x8fc573,
    meshColor: 0xb8966c,
    accentColor: 0xdac3a0,
    patternType: 'solid',
    patternColor: 0x8f6f49,
    chestColor: 0xe4d3b8,
    pawColor: 0xcfb58f,
    muzzleColor: 0xe6d7c0,
    markings3d: [backShade('brown back', 0x8f6f49, 0.24)],
    tailProfile: 'bushy',
    build: 'steady',
    story:
      'Nettlekit is usually the one who had the idea. He has already been fetched back from the cliff trail twice and considers this unfair.',
    tendencies: ['leads the escape from the nursery', 'argues with his bedtime', 'pounces on passing tails'],
    traits: { compassion: 48, boldness: 72, patience: 24, playfulness: 82, ambition: 46, aggression: 30, sociability: 66, dutifulness: 40 },
    roleNote: 'Nettlekit is a SkyClan kit who later becomes Nettlesplash.',
    appearanceNote: 'Nettlekit is a pale brown tom.',
    behaviorNote: 'Personality sliders for this kit are gameplay choices.',
    relationshipNote: 'Fallowfern is his mother and Waspwhisker his father; Plumkit, Rabbitkit and Creekkit are his littermates.',
  }),
  profile({
    id: 'plumkit',
    name: 'Plumkit',
    role: 'kit',
    ageLabel: 'young kit',
    summary: 'A neat dark gray she-kit with amber eyes and very upright ears.',
    furColor: 'dark gray',
    markings: 'even dark gray fluff with a smoky chest',
    eyeColor: 'amber',
    eyeColorHex: 0xdba450,
    meshColor: 0x565b63,
    accentColor: 0x7b818a,
    patternType: 'solid',
    patternColor: 0x3d4148,
    chestColor: 0x868c95,
    pawColor: 0x676d76,
    muzzleColor: 0x8f959d,
    markings3d: [backShade('smoky back', 0x3d4148, 0.26)],
    tailProfile: 'bushy',
    build: 'light',
    story:
      'Plumkit watches first and jumps second, which is why she so often lands where her brothers did not. She is fond of anyone who will tell her a story.',
    tendencies: ['sits with the elders for stories', 'jumps from the high end of the nursery ledge', 'shares her moss-ball, once'],
    traits: { compassion: 66, boldness: 58, patience: 44, playfulness: 74, ambition: 38, aggression: 18, sociability: 72, dutifulness: 54 },
    roleNote: 'Plumkit is a SkyClan kit who later becomes Plumwillow.',
    appearanceNote: 'Plumkit is a dark gray she-cat.',
    behaviorNote: 'Personality sliders for this kit are gameplay choices.',
    relationshipNote: 'Fallowfern is her mother and Waspwhisker her father; Nettlekit, Rabbitkit and Creekkit are her littermates.',
  }),
  profile({
    id: 'rabbitkit',
    name: 'Rabbitkit',
    role: 'kit',
    ageLabel: 'young kit',
    summary: 'A long-legged brown tom kit with green eyes who is rarely on the ground.',
    furColor: 'brown',
    markings: 'warm brown fluff with a pale tail-tip',
    eyeColor: 'green',
    eyeColorHex: 0x86bd68,
    meshColor: 0x84603f,
    accentColor: 0xb08a62,
    patternType: 'solid',
    patternColor: 0x5f432b,
    chestColor: 0xc4a27a,
    pawColor: 0x997350,
    muzzleColor: 0xcdb08d,
    markings3d: [backShade('brown back', 0x5f432b, 0.26)],
    tailProfile: 'bushy',
    build: 'light',
    story:
      'Rabbitkit is all back legs. He practises jumping off his mother, his father and any warrior who sits still for long enough.',
    tendencies: ['bounces when he is meant to walk', 'falls asleep in the middle of games', 'follows Waspwhisker to the gorge trail'],
    traits: { compassion: 56, boldness: 66, patience: 28, playfulness: 86, ambition: 34, aggression: 20, sociability: 74, dutifulness: 46 },
    roleNote: 'Rabbitkit is a SkyClan kit who later becomes Rabbitleap.',
    appearanceNote: 'Rabbitkit is a brown tom.',
    behaviorNote: 'Personality sliders for this kit are gameplay choices.',
    relationshipNote: 'Fallowfern is his mother and Waspwhisker his father; Nettlekit, Plumkit and Creekkit are his littermates.',
    warnings: [COAT_WARNING],
  }),
  profile({
    id: 'creekkit',
    name: 'Creekkit',
    role: 'kit',
    ageLabel: 'young kit',
    summary: 'A gray tabby tom kit with amber eyes and a serious face.',
    furColor: 'gray tabby',
    markings: 'gray fluff with darker tabby stripes',
    eyeColor: 'amber',
    eyeColorHex: 0xd9a856,
    meshColor: 0x8b9096,
    accentColor: 0xb3b8bd,
    patternType: 'spotted-tabby',
    patternColor: 0x595e65,
    chestColor: 0xc8ccd0,
    pawColor: 0xa9aeb3,
    muzzleColor: 0xd2d5d8,
    markings3d: [stripe('kit tabby bars', 0x595e65, 0.5)],
    tailProfile: 'bushy',
    build: 'steady',
    story:
      'Creekkit is the quiet one of the four, which mostly means he is found last. He likes the sound of the river and has been told very firmly to like it from a distance.',
    tendencies: ['listens to the river from the nursery mouth', 'hides where nobody has looked yet', 'copies whatever Plumkit does'],
    traits: { compassion: 60, boldness: 50, patience: 48, playfulness: 68, ambition: 30, aggression: 16, sociability: 56, dutifulness: 58 },
    roleNote: 'Creekkit is a SkyClan kit who later becomes Creekfeather.',
    appearanceNote: 'Creekkit is a gray tabby tom.',
    behaviorNote: 'Personality sliders for this kit are gameplay choices.',
    relationshipNote: 'Fallowfern is his mother and Waspwhisker his father; Nettlekit, Plumkit and Rabbitkit are his littermates.',
    warnings: [APPEARANCE_WARNING],
  }),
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
  const pair = (leftId: string, rightId: string, leftToRight: RelationshipState, rightToLeft: RelationshipState): void => {
    if (known.has(leftId) && known.has(rightId)) {
      setRelationshipPair(table, leftId, rightId, leftToRight, rightToLeft)
    }
  }

  // Leadership.
  pair(
    'leafstar',
    'sharpclaw',
    bond(24, 66, 82, 20, ['leadership'], 'Leafstar trusts Sharpclaw with the patrols and wishes he would stop testing her in front of the Clan.'),
    bond(22, 58, 74, 26, ['leadership'], 'Sharpclaw follows Leafstar\u2019s orders and tells her plainly when he thinks they are wrong.'),
  )
  pair(
    'leafstar',
    'echosong',
    bond(62, 82, 80, 4, ['leadership'], 'Leafstar brings Echosong the worries she cannot say aloud on the Rockpile.'),
    bond(60, 80, 82, 4, ['leadership'], 'Echosong tells Leafstar the truth even when a softer answer would be easier.'),
  )
  pair(
    'sharpclaw',
    'echosong',
    bond(20, 54, 62, 12, ['leadership'], 'Sharpclaw wants plain answers from Echosong, not dreams.'),
    bond(22, 50, 60, 16, ['leadership'], 'Echosong respects Sharpclaw\u2019s loyalty and is wary of how badly he wants things done his way.'),
  )
  pair(
    'leafstar',
    'billystorm',
    bond(52, 68, 66, 6, ['clanmate'], 'Leafstar finds she can talk to Billystorm without choosing every word first.'),
    bond(54, 70, 78, 4, ['clanmate'], 'Billystorm would follow Leafstar anywhere, as long as he is home by dark.'),
  )

  // The deputy and the daylight warriors.
  pair(
    'sharpclaw',
    'billystorm',
    bond(6, 26, 40, 46, ['friction'], 'Sharpclaw does not see how a cat with a food bowl waiting can be counted on.'),
    bond(8, 34, 56, 38, ['friction'], 'Billystorm has stopped expecting a kind word from the deputy and does the work anyway.'),
  )
  pair(
    'sharpclaw',
    'ebonyclaw',
    bond(8, 32, 46, 36, ['friction'], 'Sharpclaw admits Ebonyclaw hunts well, which makes her going home at dusk more irritating.'),
    bond(8, 36, 54, 34, ['friction'], 'Ebonyclaw lets Sharpclaw\u2019s remarks slide off her fur and outhunts his patrol.'),
  )
  pair(
    'ebonyclaw',
    'billystorm',
    bond(48, 66, 62, 4, ['patrol'], 'Ebonyclaw and Billystorm walk up from the fence together most mornings.'),
    bond(50, 66, 62, 4, ['patrol'], 'Billystorm counts on Ebonyclaw to say the sensible thing when tempers rise.'),
  )
  pair(
    'sparrowpelt',
    'billystorm',
    bond(10, 30, 42, 34, ['friction'], 'Sparrowpelt gave up his Twolegs for the Clan and does not see why Billystorm should not.'),
    bond(18, 36, 50, 26, ['friction'], 'Billystorm remembers that Sparrowpelt was a kittypet once too, and is too polite to say it often.'),
  )
  pair(
    'rockshade',
    'ebonyclaw',
    bond(8, 26, 36, 34, ['friction'], 'Rockshade repeats the deputy\u2019s opinion of daylight warriors a little too loudly near Ebonyclaw.'),
    bond(14, 30, 34, 26, ['friction'], 'Ebonyclaw treats Rockshade\u2019s jibes as something he will grow out of.'),
  )

  // Kin: the first kittypet apprentices.
  pair(
    'cherrytail',
    'sparrowpelt',
    bond(74, 84, 64, 10, ['kin', 'littermate'], 'Cherrytail still dares Sparrowpelt into things, the way she did on the garden fence.'),
    bond(72, 84, 66, 12, ['kin', 'littermate'], 'Sparrowpelt complains about Cherrytail\u2019s ideas and goes along with every one.'),
  )

  // Kin: Clovertail's family.
  pair(
    'clovertail',
    'patchfoot',
    bond(78, 82, 70, 4, ['mate'], 'Clovertail saves the sunniest spot outside the nursery for Patchfoot.'),
    bond(80, 82, 70, 4, ['mate'], 'Patchfoot brings Clovertail the plumpest thing he catches.'),
  )
  for (const kitId of ['rockshade', 'bouncefire', 'tinycloud']) {
    const kitName = kitId.charAt(0).toUpperCase() + kitId.slice(1)
    pair(
      'clovertail',
      kitId,
      bond(84, 80, 58, 8, ['kin', 'offspring'], `Clovertail still checks ${kitName} over for scratches after every patrol.`),
      bond(76, 82, 66, 10, ['kin', 'parent'], `${kitName} pretends to mind Clovertail\u2019s fussing.`),
    )
  }
  pair(
    'rockshade',
    'bouncefire',
    bond(64, 74, 56, 18, ['kin', 'littermate'], 'Rockshade thinks Bouncefire should take being a warrior more seriously.'),
    bond(66, 74, 54, 16, ['kin', 'littermate'], 'Bouncefire thinks Rockshade should take it less seriously.'),
  )
  pair(
    'rockshade',
    'tinycloud',
    bond(62, 74, 54, 12, ['kin', 'littermate'], 'Rockshade forgets Tinycloud is not a kit any more until she reminds him.'),
    bond(62, 72, 56, 16, ['kin', 'littermate'], 'Tinycloud will not let Rockshade win an argument just because he is bigger.'),
  )
  pair(
    'bouncefire',
    'tinycloud',
    bond(70, 78, 56, 8, ['kin', 'littermate'], 'Bouncefire and Tinycloud race each other to the top of the cliff trail.'),
    bond(70, 78, 58, 8, ['kin', 'littermate'], 'Tinycloud knows exactly how to make Bouncefire try something foolish.'),
  )
  pair(
    'patchfoot',
    'rockshade',
    bond(40, 56, 50, 12, ['clanmate'], 'Patchfoot tries to be someone Clovertail\u2019s grown kits can come to.'),
    bond(34, 50, 60, 14, ['clanmate'], 'Rockshade respects Patchfoot and is still deciding what to make of him and Clovertail.'),
  )

  // Kin: Petalnose's family.
  pair(
    'petalnose',
    'sagepaw',
    bond(84, 80, 52, 10, ['kin', 'offspring', 'mentor'], 'Petalnose has to remind herself to train Sagepaw as a mentor and not hover as a mother.'),
    bond(78, 84, 74, 12, ['kin', 'parent', 'mentor'], 'Sagepaw wants Petalnose to see him land the high leap cleanly.'),
  )
  pair(
    'petalnose',
    'mintpaw',
    bond(84, 82, 56, 6, ['kin', 'offspring'], 'Petalnose sees Rainfur in the way Mintpaw tilts her head to listen.'),
    bond(80, 84, 74, 6, ['kin', 'parent'], 'Mintpaw saves up the day\u2019s questions for Petalnose.'),
  )
  pair(
    'sagepaw',
    'mintpaw',
    bond(76, 82, 56, 12, ['kin', 'littermate'], 'Sagepaw would rather show Mintpaw a new move than admit she spotted the flaw in it.'),
    bond(76, 80, 54, 12, ['kin', 'littermate'], 'Mintpaw keeps count of how many times Sagepaw has slipped on the trail.'),
  )
  pair(
    'waspwhisker',
    'mintpaw',
    bond(46, 66, 52, 8, ['mentor'], 'Waspwhisker is quietly proud of how fast Mintpaw learns.'),
    bond(48, 70, 76, 8, ['mentor'], 'Mintpaw trusts Waspwhisker to answer the question she actually asked.'),
  )
  pair(
    'petalnose',
    'clovertail',
    bond(60, 72, 62, 6, ['clanmate'], 'Petalnose and Clovertail raised their litters side by side in the same nursery.'),
    bond(62, 72, 62, 6, ['clanmate'], 'Clovertail tells Petalnose things she would not tell the warriors\u2019 den.'),
  )
  pair(
    'petalnose',
    'leafstar',
    bond(46, 72, 80, 4, ['clanmate'], 'Petalnose has not forgotten who came to fetch her and her kits out of that Twoleg nest.'),
    bond(46, 72, 68, 4, ['clanmate'], 'Leafstar counts Petalnose among the cats who will always speak for a newcomer.'),
  )

  // Kin: Fallowfern's family.
  pair(
    'fallowfern',
    'waspwhisker',
    bond(80, 84, 68, 4, ['mate'], 'Fallowfern hands Waspwhisker the liveliest kit the moment he is back from patrol.'),
    bond(80, 84, 72, 4, ['mate'], 'Waspwhisker looks in at the nursery before he has even dropped his fresh-kill.'),
  )
  const fallowfernLitter = ['nettlekit', 'plumkit', 'rabbitkit', 'creekkit']
  for (const [index, kitId] of fallowfernLitter.entries()) {
    const kitName = kitId.charAt(0).toUpperCase() + kitId.slice(1)
    pair(
      'fallowfern',
      kitId,
      bond(90, 78, 44, 6, ['kin', 'offspring'], `Fallowfern knows without looking which paw on her tail is ${kitName}\u2019s.`),
      bond(88, 90, 70, 6, ['kin', 'parent'], `${kitName} sleeps best squashed against Fallowfern\u2019s side.`),
    )
    pair(
      'waspwhisker',
      kitId,
      bond(84, 74, 42, 4, ['kin', 'offspring'], `Waspwhisker lets ${kitName} win, and pretends it was a hard fight.`),
      bond(80, 84, 72, 4, ['kin', 'parent'], `${kitName} wants to hear everything Waspwhisker did on patrol.`),
    )
    for (const siblingId of fallowfernLitter.slice(index + 1)) {
      const siblingName = siblingId.charAt(0).toUpperCase() + siblingId.slice(1)
      pair(
        kitId,
        siblingId,
        bond(70, 74, 44, 14, ['kin', 'littermate'], `${kitName} and ${siblingName} have an unfinished argument about a moss-ball.`),
        bond(70, 74, 44, 14, ['kin', 'littermate'], `${siblingName} goes wherever ${kitName} goes, and complains about it.`),
      )
    }
  }
  pair(
    'clovertail',
    'fallowfern',
    bond(56, 68, 56, 8, ['clanmate'], 'Clovertail has a great deal of advice for Fallowfern, some of it asked for.'),
    bond(56, 70, 64, 8, ['clanmate'], 'Fallowfern is glad of Clovertail\u2019s company on the nights when nobody sleeps.'),
  )
  pair(
    'lichenfur',
    'fallowfern',
    bond(46, 62, 52, 6, ['clanmate'], 'Lichenfur minds the kits while Fallowfern eats, and denies enjoying it.'),
    bond(48, 66, 66, 4, ['clanmate'], 'Fallowfern has noticed that the kits behave for Lichenfur and nobody else.'),
  )
  pair(
    'lichenfur',
    'leafstar',
    bond(36, 62, 64, 8, ['clanmate'], 'Lichenfur tells Leafstar what she thinks, having never learned to do otherwise.'),
    bond(40, 64, 66, 4, ['clanmate'], 'Leafstar goes to Lichenfur when she wants an answer from outside the warriors\u2019 den.'),
  )

  // Former mentors.
  pair(
    'cherrytail',
    'rockshade',
    bond(42, 62, 50, 16, ['mentor'], 'Cherrytail trained Rockshade and still corrects his take-offs.'),
    bond(40, 62, 66, 16, ['mentor'], 'Rockshade wishes Cherrytail would stop calling him her apprentice.'),
  )
  pair(
    'patchfoot',
    'bouncefire',
    bond(52, 64, 50, 8, ['mentor'], 'Patchfoot trained Bouncefire and is quietly amazed that he survived it.'),
    bond(52, 68, 68, 6, ['mentor'], 'Bouncefire is glad it is Patchfoot his mother chose.'),
  )
  pair(
    'sparrowpelt',
    'tinycloud',
    bond(48, 66, 60, 6, ['mentor'], 'Sparrowpelt trained Tinycloud and learned quickly not to call her small.'),
    bond(50, 68, 70, 6, ['mentor'], 'Tinycloud still looks for Sparrowpelt\u2019s nod after a clean kill.'),
  )
  pair(
    'leafstar',
    'sparrowpelt',
    bond(44, 66, 60, 6, ['mentor'], 'Leafstar trained Sparrowpelt before she was anyone\u2019s leader.'),
    bond(44, 70, 76, 8, ['mentor'], 'Sparrowpelt expects the best of Leafstar, having seen it.'),
  )

  // Warriors' den.
  pair(
    'sharpclaw',
    'cherrytail',
    bond(30, 48, 54, 24, ['patrol'], 'Sharpclaw would not say so, but he puts Cherrytail on his own patrol more often than chance explains.'),
    bond(34, 50, 62, 26, ['patrol'], 'Cherrytail answers Sharpclaw back and notices that he lets her.'),
  )
  pair(
    'sharpclaw',
    'rockshade',
    bond(26, 50, 48, 10, ['patrol'], 'Sharpclaw sees a warrior worth shaping in Rockshade.'),
    bond(36, 60, 82, 8, ['patrol'], 'Rockshade watches how Sharpclaw stands and tries to stand the same way.'),
  )
  pair(
    'sharpclaw',
    'sparrowpelt',
    bond(24, 54, 56, 12, ['patrol'], 'Sharpclaw relies on Sparrowpelt to hold a border line without being told twice.'),
    bond(26, 56, 72, 12, ['patrol'], 'Sparrowpelt agrees with the deputy about more than he says in front of Leafstar.'),
  )
  pair(
    'patchfoot',
    'waspwhisker',
    bond(42, 62, 58, 6, ['patrol'], 'Patchfoot likes patrolling with Waspwhisker, who never needs chivvying.'),
    bond(42, 64, 66, 6, ['patrol'], 'Waspwhisker asks Patchfoot how things were done when the Clan was new.'),
  )
  pair(
    'echosong',
    'petalnose',
    bond(44, 66, 60, 4, ['clanmate'], 'Echosong sat up with Petalnose through the worst nights after Rainfur died.'),
    bond(48, 72, 70, 4, ['clanmate'], 'Petalnose brings Echosong herbs from the rim without being asked.'),
  )
  pair(
    'echosong',
    'clovertail',
    bond(40, 62, 54, 8, ['clanmate'], 'Echosong has learned that Clovertail will follow advice if it is put as a suggestion.'),
    bond(42, 66, 66, 8, ['clanmate'], 'Clovertail wants Echosong close by whenever there are kits on the way.'),
  )
  pair(
    'cherrytail',
    'tinycloud',
    bond(44, 58, 48, 6, ['clanmate'], 'Cherrytail has taken Tinycloud under her wing as a fellow climber.'),
    bond(46, 60, 66, 6, ['clanmate'], 'Tinycloud wants to be able to go up a tree the way Cherrytail does.'),
  )

  return table
}
