import type { CatCanonProfile, MoltProfile, RelationshipState } from '../../types'
import { COMMON_CANON_SOURCE_HIERARCHY, createCanonAudit, createCanonNote, createRelationshipTable, setRelationshipPair } from './canonHelpers'

export const CANON_SCOPE = 'WindClan during the first-arc forest-clan window, after the Clan has returned to the moor but before later leadership turnover.'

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

const clanSource = 'WindClan first-arc moorland window'

const audit = (appearanceNote: string, behaviorNote: string, relationshipNote: string, warnings: string[] = []) =>
  createCanonAudit(
    createCanonNote(appearanceNote, 'textual', clanSource),
    createCanonNote(behaviorNote, 'textual', clanSource),
    createCanonNote(relationshipNote, 'textual', clanSource),
    warnings,
  )

export const windClanCanonProfiles: CatCanonProfile[] = [
  {
    id: 'tallstar',
    name: 'Tallstar',
    role: 'leader',
    ageLabel: 'seasoned leader',
    appearance: {
      summary: 'A black-and-white tom with a long frame, sharp eyes, and the spare confidence of a moorland leader.',
      furColor: 'black-and-white',
      markings: 'long black-and-white coat with a dark mantle and pale chest',
      eyeColor: 'amber',
      eyeColorHex: 0xe0b562,
      meshColor: 0x3d3d43,
      accentColor: 0xcfc9bc,
      patternType: 'smoky',
      patternColor: 0x222328,
      chestColor: 0xe4ddd0,
      pawColor: 0xd6cfbf,
      muzzleColor: 0xf0ebe2,
      markings3d: [{ label: 'dark mantle', zone: 'body', shape: 'smoke', color: 0x222328, position: { x: 0.02, y: 0.3, z: 0 }, scale: { x: 1.02, y: 0.22, z: 0.3 }, opacity: 0.58 }],
      moltProfile: windClanMoltProfile,
      tailProfile: 'sleek',
      distinctiveFeatures: [],
      build: 'light',
    },
    story: 'WindClan’s leader in the chosen slice. Calm, strategic, and fiercely aware that the Clan survives by discipline and speed.',
    tendencies: ['thinks beyond the camp edge', 'reads danger early', 'protects WindClan autonomy'],
    traits: { compassion: 76, boldness: 70, patience: 82, playfulness: 12, ambition: 58, aggression: 18, sociability: 42, dutifulness: 94 },
    canonNotes: [createCanonNote('Tallstar leads WindClan in the selected first-arc moorland slice.', 'textual', clanSource)],
    canonAudit: audit(
      'Tallstar is consistently characterized as a lean black-and-white WindClan tom.',
      'His baseline should read as thoughtful, independent, and quietly formidable.',
      'His key seeded relationships belong around Deadfoot, Barkface, and the younger fast-moving warriors.',
    ),
  },
  {
    id: 'deadfoot',
    name: 'Deadfoot',
    role: 'deputy',
    ageLabel: 'respected deputy',
    appearance: {
      summary: 'A lean dark tom with yellow eyes and a twisted paw that never blunts the force of his work.',
      furColor: 'dark gray',
      markings: 'dark gray coat with lighter chest fur and a twisted front paw',
      eyeColor: 'yellow',
      eyeColorHex: 0xe3c458,
      meshColor: 0x565860,
      accentColor: 0x7b7d87,
      patternType: 'solid',
      patternColor: 0x3d3f46,
      chestColor: 0xbec2cb,
      pawColor: 0xa5aab5,
      muzzleColor: 0xd4d8df,
      markings3d: [{ label: 'shoulder smoke', zone: 'shoulder', shape: 'smoke', color: 0x3d3f46, position: { x: 0.34, y: 0.18, z: -0.1 }, scale: { x: 0.42, y: 0.18, z: 0.16 }, opacity: 0.34 }],
      moltProfile: windClanMoltProfile,
      tailProfile: 'sleek',
      distinctiveFeatures: [{ type: 'limp', label: 'twisted paw', placement: 'front-left', appendage: 'front-left' }],
      build: 'steady',
    },
    story: 'WindClan’s deputy in the selected slice. Practical, hardworking, and respected because he never asks more than he will do himself.',
    tendencies: ['keeps patrols moving', 'shrugs off pain', 'trusts competence over charm'],
    traits: { compassion: 60, boldness: 74, patience: 62, playfulness: 8, ambition: 52, aggression: 30, sociability: 28, dutifulness: 90 },
    canonNotes: [createCanonNote('Deadfoot serves as WindClan deputy in the first-arc moorland period.', 'textual', clanSource)],
    canonAudit: audit(
      'Deadfoot is recognized by his twisted paw and lean dark frame.',
      'His baseline should read as durable, grounded, and quietly demanding.',
      'His seeded relationships should emphasize Tallstar and the warriors who trust him to get them home.',
    ),
  },
  {
    id: 'barkface',
    name: 'Barkface',
    role: 'medicine-cat',
    ageLabel: 'older medicine cat',
    appearance: {
      summary: 'A brown tabby tom with a weathered face, pale eyes, and the rough coat of a cat who lives in all weathers.',
      furColor: 'brown tabby',
      markings: 'brown tabby striping over a pale earth-brown coat',
      eyeColor: 'amber',
      eyeColorHex: 0xe0b56a,
      meshColor: 0x82664a,
      accentColor: 0xaa8561,
      patternType: 'spotted-tabby',
      patternColor: 0x5a4736,
      chestColor: 0xc4a485,
      pawColor: 0xb5906c,
      muzzleColor: 0xd0b093,
      markings3d: [{ label: 'back stripe wash', zone: 'body', shape: 'stripe', color: 0x5a4736, position: { x: 0.04, y: 0.28, z: 0 }, scale: { x: 0.84, y: 0.16, z: 0.22 }, opacity: 0.48 }],
      moltProfile: windClanMoltProfile,
      tailProfile: 'bushy',
      distinctiveFeatures: [],
      build: 'steady',
    },
    story: 'WindClan’s medicine cat in the chosen slice. Dry-humored, resilient, and used to patching up a Clan that lives in the open.',
    tendencies: ['keeps herbs dry', 'answers pain quickly', 'endures weather without complaint'],
    traits: { compassion: 90, boldness: 30, patience: 88, playfulness: 10, ambition: 14, aggression: 8, sociability: 44, dutifulness: 96 },
    canonNotes: [createCanonNote('Barkface serves as WindClan’s medicine cat in the selected window.', 'textual', clanSource)],
    canonAudit: audit(
      'Barkface is consistently presented as an older brown WindClan tabby.',
      'His baseline should read as patient, pragmatic, and weathered rather than mystical.',
      'His seeded relationships should reinforce Tallstar’s leadership core and WindClan’s exposed daily life.',
    ),
  },
  {
    id: 'morningflower',
    name: 'Morningflower',
    role: 'warrior',
    ageLabel: 'experienced warrior',
    appearance: {
      summary: 'A golden tabby she-cat with green eyes and a sun-warmed pelt that stands out against the pale moor.',
      furColor: 'golden tabby',
      markings: 'warm golden tabby striping over a pale yellow-brown coat',
      eyeColor: 'green',
      eyeColorHex: 0x8fca66,
      meshColor: 0xd0a36a,
      accentColor: 0xf0c38f,
      patternType: 'spotted-tabby',
      patternColor: 0xa3754d,
      chestColor: 0xf0d7b2,
      pawColor: 0xe2bf95,
      muzzleColor: 0xf3dbb8,
      markings3d: [{ label: 'flank striping', zone: 'rump', shape: 'stripe', color: 0xa3754d, position: { x: -0.12, y: 0.18, z: 0.24 }, scale: { x: 0.44, y: 0.14, z: 0.14 }, opacity: 0.56 }],
      moltProfile: windClanMoltProfile,
      tailProfile: 'plumed',
      distinctiveFeatures: [],
      build: 'light',
    },
    story: 'A dependable WindClan warrior with a strong protective streak and the patience to endure long exposed patrols.',
    tendencies: ['keeps to the open ridges', 'checks on younger cats', 'stays steady in wind and stress'],
    traits: { compassion: 72, boldness: 58, patience: 70, playfulness: 18, ambition: 30, aggression: 20, sociability: 56, dutifulness: 80 },
    canonNotes: [createCanonNote('Morningflower is part of WindClan’s experienced first-arc warrior core.', 'textual', clanSource)],
    canonAudit: audit(
      'Morningflower should read as a warm-coated, visibly WindClan she-cat rather than river- or forest-toned.',
      'Her baseline should emphasize endurance, care, and adult steadiness.',
      'Her seeded ties should support WindClan’s family-minded side without softening the Clan’s exposed living conditions.',
    ),
  },
  {
    id: 'onewhisker',
    name: 'Onewhisker',
    role: 'warrior',
    ageLabel: 'young warrior',
    appearance: {
      summary: 'A brown tabby tom with pale whisker markings, quick eyes, and the restless poise of a born runner.',
      furColor: 'brown tabby',
      markings: 'light brown tabby coat with darker striping and pale muzzle highlights',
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
      moltProfile: windClanMoltProfile,
      tailProfile: 'sleek',
      distinctiveFeatures: [],
      build: 'light',
    },
    story: 'A fast, observant WindClan warrior who carries ambition lightly enough to pass for ease until the work starts.',
    tendencies: ['moves first', 'likes the high ground', 'watches authority closely'],
    traits: { compassion: 46, boldness: 72, patience: 44, playfulness: 36, ambition: 58, aggression: 24, sociability: 52, dutifulness: 68 },
    canonNotes: [createCanonNote('Onewhisker is one of WindClan’s younger first-arc warriors.', 'textual', clanSource)],
    canonAudit: audit(
      'Onewhisker should read as lean, mobile, and moor-adapted.',
      'His baseline should balance charm, speed, and rising authority hunger.',
      'His seeded relationships should keep him inside Tallstar’s circle without flattening him into a generic loyalist.',
    ),
  },
  {
    id: 'webfoot',
    name: 'Webfoot',
    role: 'warrior',
    ageLabel: 'steady warrior',
    appearance: {
      summary: 'A gray-brown tom with pale paws and a practical, weather-cut face.',
      furColor: 'gray-brown',
      markings: 'gray-brown coat with darker shoulders and pale paws',
      eyeColor: 'green',
      eyeColorHex: 0x8dbb78,
      meshColor: 0x7a6a58,
      accentColor: 0x9b876f,
      patternType: 'solid',
      patternColor: 0x605244,
      chestColor: 0xbeaa91,
      pawColor: 0xd8c6ad,
      muzzleColor: 0xd1bea4,
      markings3d: [{ label: 'shoulder shade', zone: 'shoulder', shape: 'patch', color: 0x605244, position: { x: 0.3, y: 0.18, z: 0.12 }, scale: { x: 0.38, y: 0.16, z: 0.16 }, opacity: 0.34 }],
      moltProfile: windClanMoltProfile,
      tailProfile: 'sleek',
      distinctiveFeatures: [],
      build: 'steady',
    },
    story: 'A practical WindClan warrior who treats open ground and long-distance work as the most ordinary thing in the world.',
    tendencies: ['stays out on patrol', 'covers long ground without complaint', 'keeps work ahead of drama'],
    traits: { compassion: 42, boldness: 56, patience: 66, playfulness: 14, ambition: 28, aggression: 18, sociability: 30, dutifulness: 78 },
    canonNotes: [createCanonNote('Webfoot is part of WindClan’s broader first-arc warrior line.', 'textual', clanSource)],
    canonAudit: audit(
      'Webfoot should read as a durable, pale-footed moor warrior rather than a camp showpiece.',
      'His baseline should emphasize reliability and range-covered competence.',
      'His seeded relationships should support WindClan’s patrol-centered social structure.',
    ),
  },
  {
    id: 'tornear',
    name: 'Tornear',
    role: 'warrior',
    ageLabel: 'experienced warrior',
    appearance: {
      summary: 'A rangy brown tabby tom with hard yellow eyes and a coat bleached lighter across the back by wind and sun.',
      furColor: 'brown tabby',
      markings: 'lean brown tabby coat with sun-lightened back fur',
      eyeColor: 'yellow',
      eyeColorHex: 0xe6c35c,
      meshColor: 0x8b6d50,
      accentColor: 0xb28d69,
      patternType: 'spotted-tabby',
      patternColor: 0x604936,
      chestColor: 0xd0b08d,
      pawColor: 0xbd9975,
      muzzleColor: 0xddc1a2,
      markings3d: [{ label: 'sun-bleached spine', zone: 'body', shape: 'smoke', color: 0xb28d69, position: { x: 0.02, y: 0.28, z: 0 }, scale: { x: 0.8, y: 0.18, z: 0.22 }, opacity: 0.26 }],
      moltProfile: windClanMoltProfile,
      tailProfile: 'bushy',
      distinctiveFeatures: [],
      build: 'steady',
    },
    story: 'An experienced WindClan warrior whose patience ends the moment someone underestimates what the moor demands.',
    tendencies: ['holds ridge lines stubbornly', 'cuts arguments short', 'expects competence without noise'],
    traits: { compassion: 34, boldness: 64, patience: 58, playfulness: 8, ambition: 34, aggression: 30, sociability: 24, dutifulness: 74 },
    canonNotes: [createCanonNote('Tornear is part of WindClan’s experienced first-arc warrior group.', 'textual', clanSource)],
    canonAudit: audit(
      'Tornear should read as rangy, weathered, and suited to exposed territory.',
      'His baseline should be pragmatic and exacting rather than theatrical.',
      'His seeded ties should help carry WindClan’s stern patrol culture.',
    ),
  },
]

export function createCanonRelationshipMap(catIds: string[]): Record<string, Record<string, RelationshipState>> {
  const table = createRelationshipTable(catIds)

  setRelationshipPair(table, 'tallstar', 'deadfoot', {
    affection: 28, trust: 78, respect: 86, tension: 8, tags: ['leadership'], lastEvent: 'Tallstar trusts Deadfoot to do the hard work without wasting breath on display.',
  }, {
    affection: 24, trust: 74, respect: 84, tension: 10, tags: ['leadership'], lastEvent: 'Deadfoot follows Tallstar because he trusts the leader to keep WindClan itself intact.',
  })

  setRelationshipPair(table, 'tallstar', 'barkface', {
    affection: 36, trust: 72, respect: 76, tension: 6, tags: ['leadership'], lastEvent: 'Tallstar listens when Barkface turns dry humor into hard truth.',
  }, {
    affection: 34, trust: 68, respect: 74, tension: 8, tags: ['leadership'], lastEvent: 'Barkface sees how much Tallstar carries for cats who rarely stop moving long enough to admit they are tired.',
  })

  setRelationshipPair(table, 'onewhisker', 'deadfoot', {
    affection: 18, trust: 34, respect: 52, tension: 14, tags: ['clanmate'], lastEvent: 'Onewhisker measures himself against Deadfoot whenever patrols turn difficult.',
  }, {
    affection: 12, trust: 30, respect: 48, tension: 16, tags: ['clanmate'], lastEvent: 'Deadfoot sees the hunger in Onewhisker and keeps him working where that hunger becomes useful.',
  })

  setRelationshipPair(table, 'morningflower', 'webfoot', {
    affection: 28, trust: 42, respect: 44, tension: 10, tags: ['clanmate'], lastEvent: 'Morningflower trusts Webfoot to hold pace when the whole patrol has gone quiet with effort.',
  }, {
    affection: 24, trust: 40, respect: 40, tension: 10, tags: ['clanmate'], lastEvent: 'Webfoot sees Morningflower as one of the cats who never lets the open ground make them careless.',
  })

  setRelationshipPair(table, 'tornear', 'onewhisker', {
    affection: 6, trust: 18, respect: 32, tension: 24, tags: ['friction'], lastEvent: 'Tornear thinks Onewhisker moves too fast to learn what the moor is trying to teach him.',
  }, {
    affection: 8, trust: 16, respect: 28, tension: 20, tags: ['friction'], lastEvent: 'Onewhisker chafes whenever Tornear turns another correction into a lecture.',
  })

  return table
}