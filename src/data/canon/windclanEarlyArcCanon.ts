import type { AppearanceDescriptor, CatCanonProfile, CatRole, MoltProfile, RelationshipState, TraitProfile } from '../../types'
import { COMMON_CANON_SOURCE_HIERARCHY, createCanonAudit, createCanonNote, createRelationshipTable, setRelationshipPair } from './canonHelpers'

// One fixed point in time: the opening of The Darkest Hour, before TigerClan's attack
// on the moor. Tallstar leads, Deadfoot is deputy and Barkface is medicine cat. The
// apprentices of the return from exile (Webfoot, Runningbrook, Whitetail) are warriors,
// Gorsepaw is training under Onewhisker, and Ashfoot, Morningflower and Whitetail are the
// Clan's queens. Crowfeather is not born yet: his litter is announced in Firestar's Quest.
export const CANON_SCOPE =
  'WindClan in the old forest territories at the opening of The Darkest Hour, before TigerClan attacks the moor: Tallstar leads, Deadfoot is deputy, Barkface is medicine cat, Gorsepaw is training under Onewhisker, and Ashfoot, Morningflower and Whitetail are queens.'

export const CANON_SOURCE_HIERARCHY = COMMON_CANON_SOURCE_HIERARCHY

const windClanMoltProfile: MoltProfile = {
  seasonalBias: {
    newleaf: 0.38,
    greenleaf: 0.18,
    leaffall: 0.28,
    leafbare: 0.24,
  },
  zones: ['chest', 'flank', 'rump', 'tail-base'],
  looseFurColor: 0xe2d3b2,
  maxIntensity: 0.26,
}

const clanSource = 'WindClan, first arc (opening of The Darkest Hour)'

const audit = (appearanceNote: string, behaviorNote: string, relationshipNote: string, warnings: string[] = []) =>
  createCanonAudit(
    createCanonNote(appearanceNote, 'textual', clanSource),
    createCanonNote(behaviorNote, 'textual', clanSource),
    createCanonNote(relationshipNote, 'textual', clanSource),
    warnings,
  )

type WindAppearance = Omit<AppearanceDescriptor, 'moltProfile' | 'distinctiveFeatures' | 'tailProfile' | 'build'> &
  Partial<Pick<AppearanceDescriptor, 'distinctiveFeatures' | 'tailProfile' | 'build'>>

// WindClan cats are lean, short-furred runners, so the defaults are a light
// build and a sleek tail unless a profile says otherwise.
const appearance = (descriptor: WindAppearance): AppearanceDescriptor => ({
  moltProfile: windClanMoltProfile,
  tailProfile: 'sleek',
  distinctiveFeatures: [],
  build: 'light',
  ...descriptor,
})

const traits = (
  compassion: number,
  boldness: number,
  patience: number,
  playfulness: number,
  ambition: number,
  aggression: number,
  sociability: number,
  dutifulness: number,
): TraitProfile => ({ compassion, boldness, patience, playfulness, ambition, aggression, sociability, dutifulness })

const rankNote = (name: string, role: CatRole, detail: string) =>
  createCanonNote(
    `${name} is ${role === 'leader' ? 'the leader' : role === 'deputy' ? 'the deputy' : role === 'medicine-cat' ? 'the medicine cat' : role === 'apprentice' ? 'an apprentice' : role === 'kit' ? 'a kit' : role === 'queen' ? 'a queen' : 'a warrior'} of WindClan in this window. ${detail}`,
    'textual',
    clanSource,
  )

export const windClanCanonProfiles: CatCanonProfile[] = [
  {
    id: 'tallstar',
    name: 'Tallstar',
    role: 'leader',
    ageLabel: 'seasoned leader',
    appearance: appearance({
      summary: 'A black-and-white tom with amber eyes, a rangy frame and a tail so long it gave him his name.',
      furColor: 'black-and-white',
      markings: 'black coat broken by white patches on the chest, muzzle and paws, with a very long tail',
      eyeColor: 'amber',
      eyeColorHex: 0xe0b562,
      meshColor: 0x2e2e33,
      accentColor: 0xe6e1d6,
      patternType: 'smoky',
      patternColor: 0x1c1d21,
      chestColor: 0xf0ece3,
      pawColor: 0xe9e4da,
      muzzleColor: 0xf3efe8,
      markings3d: [
        { label: 'white flank patch', zone: 'flank', shape: 'patch', color: 0xf0ece3, position: { x: -0.08, y: 0.16, z: 0.26 }, scale: { x: 0.4, y: 0.2, z: 0.12 }, opacity: 0.9 },
        { label: 'white face blaze', zone: 'head', shape: 'blaze', color: 0xf3efe8, position: { x: 0.02, y: 0.08, z: 0 }, scale: { x: 0.2, y: 0.22, z: 0.14 }, opacity: 0.9 },
      ],
      tailProfile: 'plumed',
    }),
    story:
      'Leader of WindClan. He brought his Clan home after ShadowClan drove them from the moor, and he has not forgotten which cats helped and which did not.',
    backstory:
      'Born the son of a moor-runner and a tunneller in the days when WindClan still dug beneath the heather, Tallstar spent part of his youth wandering far from the Clans before he came back to lead. He guards WindClan\'s independence fiercely because he has seen the camp stand empty.',
    tendencies: ['weighs every alliance twice', 'climbs the Tallrock before speaking', 'keeps one ear on the border at all times'],
    traits: traits(78, 68, 84, 14, 52, 16, 46, 94),
    canonNotes: [rankNote('Tallstar', 'leader', 'He led the Clan through its exile and its return.')],
    canonAudit: audit(
      'Black-and-white tom with a notably long tail and amber eyes.',
      'Thoughtful, proud and fair; slow to anger but immovable once WindClan\'s survival is at stake.',
      'Relies on Deadfoot and Barkface, and holds a lasting regard for the ThunderClan cats who escorted his Clan home. Half-brother of the late mother of Onewhisker, Ashfoot and Morningflower.',
    ),
  },
  {
    id: 'deadfoot',
    name: 'Deadfoot',
    role: 'deputy',
    ageLabel: 'respected deputy',
    appearance: appearance({
      summary: 'A small, lean black tom whose twisted left forepaw gives him a lurching gait and has never once kept him off a patrol.',
      furColor: 'black',
      markings: 'plain black coat and a misshapen left forepaw',
      eyeColor: 'green',
      eyeColorHex: 0x8fbf6e,
      meshColor: 0x26262b,
      accentColor: 0x3a3b42,
      patternType: 'solid',
      patternColor: 0x1a1a1e,
      chestColor: 0x303137,
      pawColor: 0x2a2a2f,
      muzzleColor: 0x34353b,
      markings3d: [],
      distinctiveFeatures: [{ type: 'limp', label: 'twisted forepaw', placement: 'front-left', appendage: 'front-left' }],
    }),
    story: 'WindClan\'s deputy. He organises the patrols, runs on three good paws as fast as most cats manage on four, and expects no allowances.',
    backstory:
      'Deadfoot was born with the twisted paw and was called Hopkit for it, until his apprentice name put the matter more bluntly. He earned the deputy\'s place by outworking every warrior around him, and he held the Clan together on the long road back from exile.',
    tendencies: ['sets the dawn patrols himself', 'ignores his own limp', 'judges cats by what they finish'],
    traits: traits(62, 74, 66, 8, 44, 28, 32, 92),
    canonNotes: [rankNote('Deadfoot', 'deputy', 'He is Ashfoot\'s mate; their surviving son is not born until after this window.')],
    canonAudit: audit(
      'Small black tom with a twisted left forepaw.',
      'Gruff, practical and utterly loyal to Tallstar.',
      'Mate of Ashfoot; works closely with Tallstar.',
      ['Reference sources disagree on his eye colour: green is used here, but blue has also been given.'],
    ),
  },
  {
    id: 'barkface',
    name: 'Barkface',
    role: 'medicine-cat',
    ageLabel: 'older medicine cat',
    appearance: appearance({
      summary: 'A dark brown tom with a stub of a tail and a muzzle going grey, his face as weathered as old bark.',
      furColor: 'dark brown',
      markings: 'plain dark brown coat, a greying muzzle and a short stump of a tail',
      eyeColor: 'yellow',
      eyeColorHex: 0xe3c458,
      meshColor: 0x5c4430,
      accentColor: 0x785b41,
      patternType: 'solid',
      patternColor: 0x443224,
      chestColor: 0x7d6148,
      pawColor: 0x654c37,
      muzzleColor: 0xa39a90,
      markings3d: [],
      tailProfile: 'bushy',
      distinctiveFeatures: [{ type: 'tail-kink', label: 'short tail', placement: 'tail', appendage: 'tail' }],
      build: 'steady',
    }),
    story: 'WindClan\'s medicine cat. Plain-spoken and unhurried, he treats wrenched legs and wind-chill with the same dry patience.',
    backstory:
      'Barkface has tended WindClan since before Tallstar led it, and kept its sick and its kits alive through the exile. He reads omens carefully and reports them without decoration.',
    tendencies: ['keeps the herb store bone dry', 'checks the elders before anyone asks', 'says hard things gently'],
    traits: traits(90, 34, 88, 10, 12, 8, 48, 96),
    canonNotes: [rankNote('Barkface', 'medicine-cat', 'He is known for his short tail.')],
    canonAudit: audit(
      'Short-tailed dark brown tom with a greying muzzle and yellow eyes.',
      'Steady, pragmatic and kind beneath a gruff manner.',
      'Tallstar\'s trusted adviser; on good terms with the other Clans\' medicine cats. Brother of the late father of Mudclaw and Tornear.',
    ),
  },
  {
    id: 'mudclaw',
    name: 'Mudclaw',
    role: 'warrior',
    ageLabel: 'senior warrior',
    appearance: appearance({
      summary: 'A wiry, mottled dark brown tom with hard amber eyes and a habit of standing as though he is about to spring.',
      furColor: 'mottled dark brown',
      markings: 'dark brown tabby coat broken up by darker blotches',
      eyeColor: 'amber',
      eyeColorHex: 0xd9a84e,
      meshColor: 0x4f3b2b,
      accentColor: 0x6a503a,
      patternType: 'mottled',
      patternColor: 0x32251b,
      chestColor: 0x6f5640,
      pawColor: 0x5a4432,
      muzzleColor: 0x7a6049,
      markings3d: [{ label: 'dark mottling', zone: 'body', shape: 'mottle', color: 0x32251b, position: { x: 0.04, y: 0.26, z: 0 }, scale: { x: 0.8, y: 0.18, z: 0.26 }, opacity: 0.5 }],
    }),
    story: 'A formidable senior warrior with a short temper for outsiders. He would defend the moor against all four Clans at once and half hopes he gets the chance.',
    backstory:
      'Mudclaw came through the exile angrier than he went into it. He trained Webfoot hard after the return, and he bristles whenever WindClan is asked to feel grateful to another Clan.',
    tendencies: ['challenges strangers first and asks later', 'pushes for stronger borders', 'trains others without mercy'],
    traits: traits(30, 84, 34, 8, 82, 66, 30, 74),
    canonNotes: [rankNote('Mudclaw', 'warrior', 'He mentored Webfoot and is Tornear\'s littermate.')],
    canonAudit: audit(
      'Wiry, mottled dark brown tabby tom with amber eyes.',
      'Aggressive, ambitious and suspicious of other Clans, but a committed WindClan warrior.',
      'Littermate of Tornear and former mentor of Webfoot; often at odds with Onewhisker\'s friendlier view of ThunderClan.',
    ),
  },
  {
    id: 'tornear',
    name: 'Tornear',
    role: 'warrior',
    ageLabel: 'experienced warrior',
    appearance: appearance({
      summary: 'A wiry grey tabby tom with a ragged right ear, cool blue eyes and the wary stare of a cat who expects trouble from every direction.',
      furColor: 'gray tabby',
      markings: 'grey tabby stripes and a badly torn right ear',
      eyeColor: 'blue',
      eyeColorHex: 0x86b3d6,
      meshColor: 0x7b7b78,
      accentColor: 0x9c9c98,
      patternType: 'spotted-tabby',
      patternColor: 0x4c4c4a,
      chestColor: 0xb4b4ae,
      pawColor: 0x9a9a95,
      muzzleColor: 0xbdbdb7,
      markings3d: [{ label: 'tabby back stripes', zone: 'body', shape: 'stripe', color: 0x4c4c4a, position: { x: 0.02, y: 0.28, z: 0 }, scale: { x: 0.8, y: 0.16, z: 0.22 }, opacity: 0.5 }],
      distinctiveFeatures: [{ type: 'torn-ear', label: 'torn right ear', placement: 'right-ear', appendage: 'right-ear', side: 'right' }],
    }),
    story: 'An experienced warrior who holds a border the way gorse holds a hillside. He says little, forgives slowly and never leaves a patrol short.',
    backstory:
      'Tornear got his name as a kit and has lived up to its toughness since. He mentored Runningbrook after the Clan came home and still checks her hunting crouch when he thinks she is not looking.',
    tendencies: ['holds the ridge line stubbornly', 'cuts arguments short', 'distrusts easy friendliness'],
    traits: traits(36, 68, 56, 8, 36, 44, 24, 80),
    canonNotes: [rankNote('Tornear', 'warrior', 'He mentored Runningbrook and is Mudclaw\'s littermate.')],
    canonAudit: audit(
      'Wiry grey tabby tom with a torn right ear and blue eyes.',
      'Blunt, wary and dependable.',
      'Littermate of Mudclaw and former mentor of Runningbrook.',
    ),
  },
  {
    id: 'onewhisker',
    name: 'Onewhisker',
    role: 'warrior',
    ageLabel: 'warrior',
    appearance: appearance({
      summary: 'A small, quick brown tabby tom with bright amber eyes and an open, friendly face.',
      furColor: 'brown tabby',
      markings: 'light brown tabby coat with darker stripes',
      eyeColor: 'amber',
      eyeColorHex: 0xe1b565,
      meshColor: 0x9a7c5d,
      accentColor: 0xbc9973,
      patternType: 'spotted-tabby',
      patternColor: 0x6c533d,
      chestColor: 0xd5b494,
      pawColor: 0xc5a07c,
      muzzleColor: 0xe0c5a6,
      markings3d: [{ label: 'back stripe band', zone: 'body', shape: 'stripe', color: 0x6c533d, position: { x: 0.02, y: 0.28, z: 0 }, scale: { x: 0.76, y: 0.14, z: 0.18 }, opacity: 0.46 }],
    }),
    story: 'A cheerful, fleet-footed warrior, mentor to his sister\'s son Gorsepaw and father of the two kits in the nursery. He makes friends across borders more easily than some of his Clanmates like.',
    backstory:
      'Onewhisker walked home from exile beside the ThunderClan cats who came to fetch the Clan, and he has counted one of them a friend ever since. Tallstar thinks well of him; Mudclaw thinks he is soft.',
    tendencies: ['is first away on any chase', 'greets border patrols politely', 'teaches by running alongside'],
    traits: traits(70, 66, 56, 46, 38, 18, 78, 76),
    canonNotes: [rankNote('Onewhisker', 'warrior', 'He is mentor to Gorsepaw, was mentor to Whitetail, and is littermate to Ashfoot and Morningflower.')],
    canonAudit: audit(
      'Brown tabby tom.',
      'Friendly, loyal and quick; not yet the hard-edged cat he becomes much later.',
      'Littermate of Ashfoot and Morningflower, mentor of his nephew Gorsepaw, former mentor and now mate of Whitetail.',
      [
        'His kinship to Ashfoot and Morningflower comes from later-published books rather than the first arc.',
        'References disagree on whether he and Whitetail were already mates at this point; the kits listed for the forest years are the reason they are paired here.',
      ],
    ),
  },
  {
    id: 'webfoot',
    name: 'Webfoot',
    role: 'warrior',
    ageLabel: 'young warrior',
    appearance: appearance({
      summary: 'A wiry dark grey tabby tom with orange eyes, serious by habit, who watches his old mentor for cues before he speaks.',
      furColor: 'dark gray tabby',
      markings: 'dark grey coat with black tabby stripes',
      eyeColor: 'orange',
      eyeColorHex: 0xdf8f3a,
      meshColor: 0x55575c,
      accentColor: 0x74777d,
      patternType: 'spotted-tabby',
      patternColor: 0x2f3034,
      chestColor: 0x8a8d93,
      pawColor: 0x6d7076,
      muzzleColor: 0x95989e,
      markings3d: [{ label: 'dark tabby stripes', zone: 'body', shape: 'stripe', color: 0x2f3034, position: { x: 0.02, y: 0.28, z: 0 }, scale: { x: 0.78, y: 0.15, z: 0.2 }, opacity: 0.52 }],
    }),
    story: 'A recently named warrior trained by Mudclaw. Solid on patrol and tireless over distance, he is still working out which of his opinions are his own.',
    backstory:
      'Webfoot began his apprenticeship as the Clan was resettling the moor, with Mudclaw as his mentor. He learned to fight before he learned to relax.',
    tendencies: ['volunteers for the long patrols', 'echoes Mudclaw when unsure', 'never complains about weather'],
    traits: traits(44, 60, 60, 20, 40, 36, 38, 80),
    canonNotes: [rankNote('Webfoot', 'warrior', 'He was Mudclaw\'s apprentice.')],
    canonAudit: audit(
      'Wiry dark grey tabby tom with orange eyes.',
      'Dutiful and somewhat in his former mentor\'s shadow.',
      'Trained by Mudclaw; denmate of Whitetail and Runningbrook.',
    ),
  },
  {
    id: 'runningbrook',
    name: 'Runningbrook',
    role: 'warrior',
    ageLabel: 'young warrior',
    appearance: appearance({
      summary: 'A slender light grey tabby she-cat who moves over rough ground like water over stones.',
      furColor: 'light gray tabby',
      markings: 'pale grey coat with soft darker stripes',
      eyeColor: 'green',
      eyeColorHex: 0x8dbb78,
      meshColor: 0xa9adb1,
      accentColor: 0xc6cace,
      patternType: 'spotted-tabby',
      patternColor: 0x7c8085,
      chestColor: 0xd9dcdf,
      pawColor: 0xc3c7cb,
      muzzleColor: 0xe0e3e6,
      markings3d: [{ label: 'soft grey stripes', zone: 'flank', shape: 'stripe', color: 0x7c8085, position: { x: -0.06, y: 0.2, z: 0.24 }, scale: { x: 0.5, y: 0.14, z: 0.14 }, opacity: 0.44 }],
    }),
    story: 'A young warrior trained by Tornear, and one of the fastest cats in the Clan over a short burst. Rabbits rarely get a second chance with her.',
    backstory:
      'Runningbrook was apprenticed after the return from exile. Tornear taught her to keep her mouth shut and her eyes open; the speed she was born with.',
    tendencies: ['hunts alone at dawn', 'takes the steepest line downhill', 'listens more than she talks'],
    traits: traits(58, 62, 68, 30, 32, 20, 46, 78),
    canonNotes: [rankNote('Runningbrook', 'warrior', 'She was Tornear\'s apprentice.')],
    canonAudit: audit(
      'Light grey tabby she-cat with green eyes.',
      'Quiet, quick and reliable; a personality the books leave largely open.',
      'Trained by Tornear; denmate of Webfoot and Whitetail.',
      ['Personality beyond her rank and mentor is a gameplay inference.'],
    ),
  },
  {
    id: 'ashfoot',
    name: 'Ashfoot',
    role: 'queen',
    ageLabel: 'senior queen',
    appearance: appearance({
      summary: 'A slim grey she-cat with clear blue eyes and a calm that settles the cats around her.',
      furColor: 'gray',
      markings: 'smooth grey coat with slightly darker paws',
      eyeColor: 'blue',
      eyeColorHex: 0x7fb4d8,
      meshColor: 0x86898e,
      accentColor: 0xa6a9ae,
      patternType: 'solid',
      patternColor: 0x65686d,
      chestColor: 0xb7babf,
      pawColor: 0x6e7176,
      muzzleColor: 0xc1c4c8,
      markings3d: [],
    }),
    story: 'A level-headed queen and Deadfoot\'s mate, who keeps the nursery in order. Cats twice her size lower their voices when she asks them to.',
    backstory:
      'Ashfoot nursed a kit through the exile, when there was barely milk or prey to go round. She has made the nursery her place since, and the younger queens lean on her. She thinks before she speaks and is seldom wrong, which the Clan will remember one day.',
    tendencies: ['settles nursery quarrels with a look', 'asks the question nobody else will', 'watches the tunnel when Deadfoot is out'],
    traits: traits(82, 56, 86, 18, 34, 12, 62, 90),
    canonNotes: [rankNote('Ashfoot', 'queen', 'She is Deadfoot\'s mate. No kit of hers is in the nursery at this moment.')],
    canonAudit: audit(
      'Grey she-cat with blue eyes.',
      'Calm, wise and fair-minded.',
      'Mate of Deadfoot, littermate of Onewhisker and Morningflower.',
      [
        'Her kinship to Onewhisker and Morningflower comes from later-published books rather than the first arc.',
        'Her earlier son Eaglekit is not seeded because his fate after the exile is not settled by the sources checked.',
      ],
    ),
  },
  {
    id: 'morningflower',
    name: 'Morningflower',
    role: 'queen',
    ageLabel: 'queen',
    appearance: appearance({
      summary: 'A tortoiseshell she-cat with warm amber eyes, her coat a patchwork of black, russet and gold.',
      furColor: 'tortoiseshell',
      markings: 'black coat mottled with russet and gold patches',
      eyeColor: 'amber',
      eyeColorHex: 0xe0a94e,
      meshColor: 0x3d3029,
      accentColor: 0xc27f3e,
      patternType: 'mottled',
      patternColor: 0xc27f3e,
      chestColor: 0xd9a865,
      pawColor: 0x4a3a31,
      muzzleColor: 0xd29a58,
      markings3d: [
        { label: 'russet shoulder patch', zone: 'shoulder', shape: 'patch', color: 0xb5652e, position: { x: 0.3, y: 0.2, z: -0.12 }, scale: { x: 0.36, y: 0.18, z: 0.16 }, opacity: 0.8 },
        { label: 'gold rump patch', zone: 'rump', shape: 'patch', color: 0xd9a865, position: { x: -0.3, y: 0.2, z: 0.14 }, scale: { x: 0.34, y: 0.16, z: 0.16 }, opacity: 0.74 },
      ],
      tailProfile: 'plumed',
    }),
    story: 'A gentle, steadfast queen and Gorsepaw\'s mother. She carried him out of exile as a tiny kit and has not stopped counting heads since.',
    backstory:
      'Morningflower lost her mate Cloudrunner when ShadowClan drove the Clan from the moor, and bore their litter in exile. Only one kit lived, and a ThunderClan warrior helped carry him home across the Thunderpath. She has never forgotten that kindness, whatever the borders say.',
    tendencies: ['watches Gorsepaw leave on every patrol', 'speaks up for old debts', 'shares her prey with the elders first'],
    traits: traits(88, 50, 74, 22, 20, 14, 70, 84),
    canonNotes: [rankNote('Morningflower', 'queen', 'She is the mother of Gorsepaw and stays on in the nursery now that he is apprenticed.')],
    canonAudit: audit(
      'Tortoiseshell she-cat with amber eyes.',
      'Warm, protective and grateful to those who helped her kit.',
      'Mother of Gorsepaw; his father Cloudrunner died when ShadowClan drove the Clan out. Littermate of Onewhisker and Ashfoot.',
      ['Her kinship to Onewhisker and Ashfoot comes from later-published books rather than the first arc.'],
    ),
  },
  {
    id: 'whitetail',
    name: 'Whitetail',
    role: 'queen',
    ageLabel: 'young queen',
    appearance: appearance({
      summary: 'A small, neat white she-cat who shows up against the heather like a patch of late snow and hunts well regardless.',
      furColor: 'white',
      markings: 'pure white coat',
      eyeColor: 'green',
      eyeColorHex: 0x9cc57a,
      meshColor: 0xf0eee8,
      accentColor: 0xffffff,
      patternType: 'solid',
      patternColor: 0xdddad2,
      chestColor: 0xffffff,
      pawColor: 0xf6f4ee,
      muzzleColor: 0xfaf8f3,
      markings3d: [],
    }),
    story: 'The youngest queen in the nursery, with a first litter by Onewhisker, who once trained her. Small, tidy and far tougher than she looks.',
    backstory:
      'Whitetail was among the first apprentices named after WindClan came home. Onewhisker taught her to use the dips in the ground, because a white pelt on a green moor gets no second chances.',
    tendencies: ['itches to run the moor again', 'keeps the nursery bedding fresh', 'counts her kits twice before she sleeps'],
    traits: traits(74, 54, 66, 34, 28, 14, 66, 82),
    canonNotes: [rankNote('Whitetail', 'queen', 'She was Onewhisker\'s apprentice and is the mother of Emberkit and Willowkit.')],
    canonAudit: audit(
      'Small white she-cat with green eyes.',
      'Conscientious and quietly determined.',
      'Trained by Onewhisker, now his mate; mother of Emberkit and Willowkit.',
      ['The books list her as a queen without naming the litter; Emberkit and Willowkit as that litter comes from background material published outside the novels.'],
    ),
  },
  {
    id: 'crowfur',
    name: 'Crowfur',
    role: 'elder',
    ageLabel: 'elder',
    appearance: appearance({
      summary: 'A gaunt old black tom with a silver muzzle, a scarred flank and patchy short fur, who still sits where he can see the whole sweep of the moor.',
      furColor: 'black',
      markings: 'thin, patchy black coat, silver muzzle and an old scar along one flank',
      eyeColor: 'blue',
      eyeColorHex: 0x8db4d2,
      meshColor: 0x2c2c30,
      accentColor: 0x55565b,
      patternType: 'solid',
      patternColor: 0x1e1e21,
      chestColor: 0x3a3a3f,
      pawColor: 0x303034,
      muzzleColor: 0xb4b6ba,
      markings3d: [{ label: 'old flank scar', zone: 'flank', shape: 'stripe', color: 0x77706f, position: { x: -0.04, y: 0.18, z: 0.26 }, scale: { x: 0.34, y: 0.05, z: 0.08 }, opacity: 0.7 }],
      distinctiveFeatures: [{ type: 'scar', label: 'scarred flank' }],
    }),
    story: 'The Clan\'s elder. He remembers leaders before Tallstar and winters before most of the warriors were born, and he will tell you about both.',
    backstory:
      'Crowfur made the whole journey into exile and back on old legs. He has opinions about how the moor was run in his day and enough sense to know the young cats saved it.',
    tendencies: ['claims the sunniest patch by the elders\' den', 'tells the kits the old stories', 'grumbles about the prey and eats it anyway'],
    traits: traits(60, 40, 72, 16, 10, 22, 64, 70),
    canonNotes: [
      createCanonNote('Crowfur appears as a WindClan elder at a Gathering in Forest of Secrets. Nothing records his death, so he is kept in the elders\' den for this slightly later window.', 'inference', clanSource),
    ],
    canonAudit: audit(
      'Old black tom with a silver muzzle, scarred flank and blue eyes.',
      'An old cat\'s mix of pride, complaint and loyalty; his voice in the books is brief.',
      'No kin are seeded for him; the novels name none.',
      ['He is never in the printed Clan lists, so his presence at this exact moment is an inference.'],
    ),
  },
  {
    id: 'gorsepaw',
    name: 'Gorsepaw',
    role: 'apprentice',
    ageLabel: 'apprentice',
    appearance: appearance({
      summary: 'A small ginger-and-white tabby tom, all legs and eagerness, with his mother\'s warm colouring.',
      furColor: 'ginger-and-white tabby',
      markings: 'ginger tabby coat with white chest and paws',
      eyeColor: 'amber',
      eyeColorHex: 0xe3b25a,
      meshColor: 0xc9803f,
      accentColor: 0xe6a866,
      patternType: 'spotted-tabby',
      patternColor: 0x9b5a26,
      chestColor: 0xf3ede2,
      pawColor: 0xf0e9dd,
      muzzleColor: 0xf2e6d4,
      markings3d: [{ label: 'ginger tabby stripes', zone: 'body', shape: 'stripe', color: 0x9b5a26, position: { x: 0.02, y: 0.28, z: 0 }, scale: { x: 0.7, y: 0.14, z: 0.18 }, opacity: 0.5 }],
    }),
    story: 'Morningflower\'s son and Onewhisker\'s apprentice. He was the kit carried home from exile, and he is determined to be worth the trouble.',
    backstory:
      'Gorsepaw was born while WindClan was hiding far from the moor, and was the only one of his litter to live to see the camp. He has grown up on the story of how he got home.',
    tendencies: ['races Onewhisker to every ridge', 'asks about the journey home', 'brings his mother the first rabbit he catches'],
    traits: traits(66, 70, 40, 72, 44, 20, 74, 72),
    canonNotes: [rankNote('Gorsepaw', 'apprentice', 'He is Morningflower\'s son and Onewhisker\'s apprentice.')],
    canonAudit: audit(
      'Ginger-and-white tabby tom.',
      'Keen, brave and young.',
      'Son of Morningflower and the late Cloudrunner; apprentice and nephew of Onewhisker.',
    ),
  },
  {
    id: 'emberkit',
    name: 'Emberkit',
    role: 'kit',
    ageLabel: 'young kit',
    appearance: appearance({
      summary: 'A sturdy little grey tom with two dark paws and amber eyes, usually caked in sand.',
      furColor: 'gray',
      markings: 'plain grey coat with two dark paws',
      eyeColor: 'amber',
      eyeColorHex: 0xe0a94e,
      meshColor: 0x7d8085,
      accentColor: 0x9a9da2,
      patternType: 'solid',
      patternColor: 0x5d6065,
      chestColor: 0xa6a9ae,
      pawColor: 0x7d8085,
      muzzleColor: 0xb0b3b7,
      markings3d: [
        { label: 'dark left front paw', zone: 'front-left-paw', shape: 'sock', color: 0x3c3e42, position: { x: 0.02, y: 0, z: 0 }, scale: { x: 1.1, y: 0.8, z: 0.9 }, opacity: 1 },
        { label: 'dark right front paw', zone: 'front-right-paw', shape: 'sock', color: 0x3c3e42, position: { x: 0.02, y: 0, z: 0 }, scale: { x: 1.1, y: 0.8, z: 0.9 }, opacity: 1 },
      ],
    }),
    story: 'One of Whitetail\'s first litter. He has already found every way into the gorse and only some of the ways back out.',
    backstory: 'Emberkit was born in the camp nursery to Whitetail and Onewhisker. He has never known the Clan to be anywhere but home, which is exactly what the older cats wanted.',
    tendencies: ['charges first and squeaks later', 'stalks Crowfur\'s tail', 'digs where he has been told not to'],
    traits: traits(52, 68, 34, 82, 42, 26, 66, 54),
    canonNotes: [
      createCanonNote('Emberkit is a real WindClan cat, seen in later books as a warrior. Placing him in this litter follows background material published outside the novels.', 'inference', clanSource),
    ],
    canonAudit: audit(
      'Grey tom with two dark paws and amber eyes.',
      'Nothing is recorded of this kithood, so the personality is invented.',
      'Kit of Whitetail and Onewhisker; littermate of Willowkit.',
      ['Parentage and birth in the forest territories come from background material outside the novels.'],
    ),
  },
  {
    id: 'willowkit',
    name: 'Willowkit',
    role: 'kit',
    ageLabel: 'young kit',
    appearance: appearance({
      summary: 'A slight grey she-kit with green eyes and very clean paws.',
      furColor: 'gray',
      markings: 'soft, even grey coat',
      eyeColor: 'green',
      eyeColorHex: 0x93bf7c,
      meshColor: 0x94989d,
      accentColor: 0xb0b4b8,
      patternType: 'solid',
      patternColor: 0x72767b,
      chestColor: 0xc0c3c7,
      pawColor: 0xa0a4a9,
      muzzleColor: 0xc9cccf,
      markings3d: [],
    }),
    story: 'Emberkit\'s littermate, and the one who works out how the game should go before he ruins it.',
    backstory: 'Willowkit was born in the camp nursery to Whitetail and Onewhisker. She watches the warriors leave each dawn and wants to know where every one of them is going.',
    tendencies: ['asks where the patrol is going', 'washes without being told', 'wins by waiting'],
    traits: traits(62, 54, 58, 66, 38, 16, 60, 64),
    canonNotes: [
      createCanonNote('Willowkit is a real WindClan cat, seen in later books as a warrior. Placing her in this litter follows background material published outside the novels.', 'inference', clanSource),
    ],
    canonAudit: audit(
      'Grey she-cat with green eyes.',
      'Nothing is recorded of this kithood, so the personality is invented.',
      'Kit of Whitetail and Onewhisker; littermate of Emberkit.',
      ['Parentage and birth in the forest territories come from background material outside the novels.'],
    ),
  },
]

const rel = (affection: number, trust: number, respect: number, tension: number, tags: string[], lastEvent: string): RelationshipState => ({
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

  // Leadership core.
  pair(
    'tallstar',
    'deadfoot',
    rel(40, 82, 86, 6, ['leadership'], 'Tallstar leaves the patrols to Deadfoot and has never had cause to check them.'),
    rel(36, 80, 88, 8, ['leadership'], 'Deadfoot would follow Tallstar off the moor again if he had to, and bring every cat back.'),
  )
  pair(
    'tallstar',
    'barkface',
    rel(46, 78, 78, 6, ['leadership'], 'Tallstar hears Barkface out even when the news is unwelcome.'),
    rel(44, 74, 80, 8, ['leadership'], 'Barkface knows how much the exile cost Tallstar and does not mention it.'),
  )
  pair(
    'deadfoot',
    'barkface',
    rel(30, 66, 70, 8, ['leadership'], 'Deadfoot lets Barkface look at his paw only when ordered to.'),
    rel(34, 68, 72, 10, ['leadership'], 'Barkface has stopped telling Deadfoot to rest and started leaving herbs by his nest instead.'),
  )
  pair(
    'tallstar',
    'onewhisker',
    rel(44, 64, 58, 8, ['clanmate'], 'Tallstar sees something worth encouraging in Onewhisker\'s easy way with other cats.'),
    rel(48, 76, 88, 4, ['clanmate'], 'Onewhisker would run to Highstones and back on Tallstar\'s word.'),
  )
  pair(
    'tallstar',
    'mudclaw',
    rel(18, 48, 60, 30, ['friction'], 'Tallstar values Mudclaw\'s claws and keeps a close eye on his temper.'),
    rel(16, 44, 62, 32, ['friction'], 'Mudclaw thinks Tallstar is too ready to thank other Clans.'),
  )
  pair(
    'deadfoot',
    'mudclaw',
    rel(20, 54, 64, 22, ['patrol'], 'Deadfoot sends Mudclaw to the borders that most need holding.'),
    rel(18, 50, 60, 26, ['patrol'], 'Mudclaw respects that Deadfoot works harder than he orders others to.'),
  )

  // Family.
  pair(
    'deadfoot',
    'ashfoot',
    rel(84, 86, 82, 4, ['mate'], 'Deadfoot stops at the nursery on his way out with every dawn patrol.'),
    rel(86, 88, 84, 4, ['mate'], 'Ashfoot can tell how bad the paw is today from the sound of his step.'),
  )
  pair(
    'onewhisker',
    'whitetail',
    rel(82, 84, 70, 4, ['mate'], 'Onewhisker looks in at the nursery before and after every patrol.'),
    rel(84, 86, 78, 4, ['mate'], 'Whitetail learned the moor from Onewhisker and has long since stopped agreeing with everything he says about it.'),
  )
  pair(
    'whitetail',
    'emberkit',
    rel(94, 70, 30, 4, ['kin', 'offspring'], 'Whitetail hauls Emberkit out of the gorse by his scruff, again.'),
    rel(92, 92, 70, 6, ['kin', 'parent'], 'Emberkit sleeps best against his mother\'s flank and will not admit it.'),
  )
  pair(
    'onewhisker',
    'emberkit',
    rel(88, 62, 28, 4, ['kin', 'offspring'], 'Onewhisker lets Emberkit catch his tail and pretends to be astonished.'),
    rel(84, 86, 88, 4, ['kin', 'parent'], 'Emberkit is certain nobody on the moor runs faster than his father.'),
  )
  pair(
    'whitetail',
    'willowkit',
    rel(94, 70, 30, 4, ['kin', 'offspring'], 'Whitetail finds Willowkit easier to mind than her brother, and watches her more closely for it.'),
    rel(92, 92, 70, 6, ['kin', 'parent'], 'Willowkit asks her mother about everything the wind brings in.'),
  )
  pair(
    'onewhisker',
    'willowkit',
    rel(88, 62, 28, 4, ['kin', 'offspring'], 'Onewhisker answers all of Willowkit\'s questions about the borders, even the awkward ones.'),
    rel(84, 86, 88, 4, ['kin', 'parent'], 'Willowkit waits by the heather tunnel until her father\'s patrol is back.'),
  )
  pair(
    'emberkit',
    'willowkit',
    rel(78, 70, 40, 14, ['kin', 'littermate'], 'Emberkit wants Willowkit in every game, mostly so there is someone to pounce on.'),
    rel(76, 66, 34, 16, ['kin', 'littermate'], 'Willowkit lets Emberkit go first into anything with thorns.'),
  )
  pair(
    'morningflower',
    'gorsepaw',
    rel(96, 72, 46, 8, ['kin', 'offspring'], 'Morningflower still washes Gorsepaw\'s ears when he comes in from training.'),
    rel(88, 92, 74, 12, ['kin', 'parent'], 'Gorsepaw wishes his mother would stop telling every cat how small he once was.'),
  )
  pair(
    'ashfoot',
    'morningflower',
    rel(80, 82, 70, 6, ['kin', 'littermate'], 'Ashfoot and Morningflower share the nursery as easily as they once shared a nest.'),
    rel(82, 84, 74, 6, ['kin', 'littermate'], 'Morningflower trusts her sister\'s judgement over her own.'),
  )
  pair(
    'onewhisker',
    'ashfoot',
    rel(76, 82, 78, 6, ['kin', 'littermate'], 'Onewhisker takes his worries to Ashfoot, who usually had them first.'),
    rel(78, 78, 62, 8, ['kin', 'littermate'], 'Ashfoot still thinks her brother needs looking after.'),
  )
  pair(
    'ashfoot',
    'whitetail',
    rel(56, 64, 54, 4, ['clanmate'], 'Ashfoot has shown Whitetail every trick for settling a nursery at night.'),
    rel(60, 74, 76, 4, ['clanmate'], 'Whitetail turns to Ashfoot first when a kit will not settle.'),
  )
  pair(
    'ashfoot',
    'emberkit',
    rel(66, 46, 20, 6, ['kin'], 'Ashfoot stops Emberkit at the nursery entrance with one look.'),
    rel(60, 72, 66, 6, ['kin'], 'Emberkit has not yet found a way past Ashfoot.'),
  )
  pair(
    'ashfoot',
    'willowkit',
    rel(68, 52, 26, 4, ['kin'], 'Ashfoot sees a good head on Willowkit\'s small shoulders.'),
    rel(64, 76, 68, 4, ['kin'], 'Willowkit copies the way Ashfoot sits.'),
  )
  pair(
    'morningflower',
    'emberkit',
    rel(70, 48, 20, 4, ['kin'], 'Morningflower minds the kits whenever Whitetail needs to stretch her legs.'),
    rel(62, 70, 48, 4, ['kin'], 'Emberkit knows Morningflower is the soft one.'),
  )
  pair(
    'morningflower',
    'willowkit',
    rel(70, 50, 22, 4, ['kin'], 'Morningflower tells Willowkit about the long walk home.'),
    rel(64, 72, 54, 4, ['kin'], 'Willowkit has asked for the story of the Thunderpath crossing three nights running.'),
  )
  pair(
    'mudclaw',
    'tornear',
    rel(62, 72, 62, 14, ['kin', 'littermate'], 'Mudclaw expects his brother at his shoulder in every border fight.'),
    rel(58, 66, 58, 18, ['kin', 'littermate'], 'Tornear would trust Mudclaw with his life and not with a decision.'),
  )
  pair(
    'barkface',
    'tornear',
    rel(44, 62, 56, 6, ['kin'], 'Barkface sees his own brother in Tornear\'s scowl.'),
    rel(42, 68, 70, 6, ['kin'], 'Tornear lets his uncle treat him without argument, which no other cat can claim.'),
  )
  pair(
    'barkface',
    'mudclaw',
    rel(38, 48, 46, 18, ['kin'], 'Barkface worries that Mudclaw has his father\'s temper.'),
    rel(34, 58, 64, 16, ['kin'], 'Mudclaw hears his uncle out, then does as he meant to.'),
  )
  pair(
    'ashfoot',
    'gorsepaw',
    rel(66, 56, 34, 4, ['kin'], 'Ashfoot has always had a soft spot for her sister\'s son.'),
    rel(62, 72, 70, 4, ['kin'], 'Gorsepaw brings his aunt the softest moss he can find for the nursery.'),
  )

  // Mentors and former apprentices.
  pair(
    'onewhisker',
    'gorsepaw',
    rel(76, 68, 44, 6, ['apprentice', 'kin'], 'Onewhisker is teaching Gorsepaw to pick the rabbit\'s line before it runs.'),
    rel(82, 86, 88, 4, ['mentor', 'kin'], 'Gorsepaw thinks nobody on the moor is faster than Onewhisker.'),
  )
  pair(
    'mudclaw',
    'webfoot',
    rel(36, 60, 50, 14, ['clanmate'], 'Mudclaw expects Webfoot to back him without being asked.'),
    rel(40, 70, 82, 16, ['clanmate'], 'Webfoot is not sure when he stopped needing Mudclaw\'s approval, or whether he has.'),
  )
  pair(
    'tornear',
    'runningbrook',
    rel(40, 64, 56, 8, ['clanmate'], 'Tornear will not say so, but Runningbrook is the best apprentice he ever trained.'),
    rel(44, 74, 78, 8, ['clanmate'], 'Runningbrook can read Tornear\'s silences better than anyone.'),
  )

  // Warriors' scrapes.
  pair(
    'mudclaw',
    'onewhisker',
    rel(8, 30, 34, 42, ['friction'], 'Mudclaw thinks Onewhisker would share prey with ThunderClan if they asked nicely.'),
    rel(12, 40, 52, 36, ['friction'], 'Onewhisker lets Mudclaw\'s jibes pass, mostly.'),
  )
  pair(
    'tornear',
    'onewhisker',
    rel(16, 44, 40, 20, ['clanmate'], 'Tornear thinks Onewhisker talks too much on patrol.'),
    rel(22, 50, 54, 16, ['clanmate'], 'Onewhisker has made it a private game to get one laugh a moon out of Tornear.'),
  )
  pair(
    'webfoot',
    'whitetail',
    rel(46, 58, 48, 8, ['clanmate'], 'Webfoot and Whitetail were apprentices together, and he misses having her on patrol.'),
    rel(48, 60, 50, 8, ['clanmate'], 'Whitetail can talk Webfoot out of his worse moods.'),
  )
  pair(
    'webfoot',
    'runningbrook',
    rel(42, 56, 52, 10, ['clanmate'], 'Webfoot has never once beaten Runningbrook to Outlook Rock.'),
    rel(40, 54, 46, 10, ['clanmate'], 'Runningbrook lets Webfoot think he might win next time.'),
  )
  pair(
    'whitetail',
    'runningbrook',
    rel(56, 64, 54, 6, ['clanmate'], 'Whitetail and Runningbrook shared an apprentices\' scrape through their first leaf-bare at home.'),
    rel(54, 62, 52, 6, ['clanmate'], 'Runningbrook tells Whitetail the things she tells nobody else.'),
  )
  pair(
    'morningflower',
    'onewhisker',
    rel(80, 84, 68, 4, ['kin', 'littermate'], 'Morningflower sleeps easier knowing it is her own brother who has her son\'s training.'),
    rel(76, 78, 66, 4, ['kin', 'littermate'], 'Onewhisker reports Gorsepaw\'s progress to his sister before she can ask.'),
  )

  // The elder and the medicine cat.
  pair(
    'crowfur',
    'barkface',
    rel(44, 68, 62, 10, ['clanmate'], 'Crowfur complains about Barkface\'s herbs and takes every one of them.'),
    rel(46, 60, 58, 10, ['clanmate'], 'Barkface checks Crowfur\'s joints at every change of weather.'),
  )
  pair(
    'crowfur',
    'tallstar',
    rel(40, 66, 70, 8, ['clanmate'], 'Crowfur remembers Tallstar as an apprentice and says so only in private.'),
    rel(44, 60, 64, 8, ['clanmate'], 'Tallstar asks Crowfur what the old leaders would have done, and sometimes listens.'),
  )
  pair(
    'crowfur',
    'gorsepaw',
    rel(48, 40, 24, 8, ['clanmate'], 'Crowfur saves his best stories for when Gorsepaw is clearing the old bedding.'),
    rel(50, 58, 66, 6, ['clanmate'], 'Gorsepaw has heard about the great leaf-bare storm four times and would hear it again.'),
  )
  pair(
    'barkface',
    'ashfoot',
    rel(44, 66, 70, 4, ['clanmate'], 'Barkface trusts Ashfoot to tell him plainly when a kit is ailing.'),
    rel(46, 80, 78, 4, ['clanmate'], 'Ashfoot sends for Barkface early rather than late.'),
  )

  return table
}
