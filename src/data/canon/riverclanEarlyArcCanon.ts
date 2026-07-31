import type { CanonAudit, CanonNote, CatCanonProfile, MoltProfile, RelationshipState } from '../../types'

export const CANON_SCOPE = 'RiverClan during the Into the Wild / Fire and Ice window.'

export const CANON_SOURCE_HIERARCHY = [
  'Primary: the novels themselves for role, appearance, and relationship baselines.',
  'Secondary: official field-guide style material only when the novels are silent.',
  'Discovery only: fan-maintained reference pages, never treated as authoritative without cross-checking.',
]

const inferenceWarning =
  'Exact numeric trait sliders and default relationship numbers remain gameplay inferences anchored to novel-described behavior and still need direct text audit.'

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

const audit = (
  appearance: CanonNote,
  behavior: CanonNote,
  relationships: CanonNote,
  extraWarnings: string[] = [],
): CanonAudit => ({
  appearance: [appearance],
  behavior: [behavior],
  relationships: [relationships],
  inferenceWarnings: [inferenceWarning, ...extraWarnings],
})

export const riverClanCanonProfiles: CatCanonProfile[] = [
  {
    id: 'crookedstar',
    name: 'Crookedstar',
    role: 'leader',
    ageLabel: 'elder leader',
    appearance: {
      summary: 'A large dark gray tom with blue eyes, a weathered river-worn coat, and the unmistakable sideways bend of his jaw.',
      furColor: 'dark gray',
      markings: 'solid river-dark coat, pale muzzle, and a twisted jawline',
      eyeColor: 'blue',
      eyeColorHex: 0x84c9ff,
      palette: {
        base: 0x5f6874,
        accent: 0xa2adba,
        markings: 0x505966,
        chest: 0xaeb6c1,
        muzzle: 0xc1cad2,
        paws: 0x9aa3ad,
        eye: 0x84c9ff,
      },
      meshColor: 0x6e7682,
      accentColor: 0xa2adba,
      patternType: 'solid',
      patternColor: 0x59616d,
      chestColor: 0xaeb6c1,
      pawColor: 0x9aa3ad,
      muzzleColor: 0xc1cad2,
      markings3d: [
        { label: 'river-dark back shading', zone: 'body', shape: 'smoke', color: 0x505966, position: { x: -0.04, y: 0.3, z: 0 }, scale: { x: 1.08, y: 0.2, z: 0.34 }, opacity: 0.54 },
        { label: 'weathered shoulder shading', zone: 'shoulder', shape: 'patch', color: 0x87919d, position: { x: 0.34, y: 0.2, z: -0.28 }, scale: { x: 0.48, y: 0.18, z: 0.16 }, rotation: { z: -0.16 }, opacity: 0.46 },
      ],
      moltProfile: riverClanMoltProfile,
      tailProfile: 'bushy',
      distinctiveFeatures: [{ type: 'crooked-jaw', label: 'crooked jaw', placement: 'muzzle' }],
      build: 'broad',
    },
    story:
      'RiverClan’s leader in this timeframe. He carries authority worn smooth by hardship and still watches his Clan with a protective, family-minded eye.',
    tendencies: ['steadies disputes', 'checks on kin', 'leans toward decisive action'],
    traits: {
      compassion: 84,
      boldness: 76,
      patience: 70,
      playfulness: 26,
      ambition: 72,
      aggression: 35,
      sociability: 58,
      dutifulness: 92,
    },
    canonNotes: [
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'Leader of RiverClan in the selected timeframe; depicted as protective and deeply tied to Clan and family.',
      },
    ],
    canonAudit: audit(
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'Crookedstar is consistently identified as a gray tom with a distinctive crooked jaw.',
      },
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'His baseline here should read as seasoned, protective, and Clan-first rather than impulsive.',
      },
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'His strongest named relationship baseline in this slice is toward Silverstream and his leadership circle.',
      },
      ['Mesh colors and exact eye color treatment should be rechecked against locked-source descriptions before final art pass.'],
    ),
  },
  {
    id: 'leopardfur',
    name: 'Leopardfur',
    role: 'deputy',
    ageLabel: 'senior warrior',
    appearance: {
      summary: 'A sleek pale golden tabby she-cat with green eyes and dark leopard-like spotting.',
      furColor: 'pale golden tabby',
      markings: 'dark leopard-like spots across a sleek golden coat',
      eyeColor: 'green',
      eyeColorHex: 0x86cf62,
      palette: {
        base: 0xd5b06a,
        accent: 0x7c5730,
        markings: 0x5f3d1e,
        chest: 0xf0ddb0,
        muzzle: 0xf1ddb7,
        paws: 0xe1c78a,
        eye: 0x86cf62,
      },
      meshColor: 0xd5b06a,
      accentColor: 0x7c5730,
      patternType: 'spotted-tabby',
      patternColor: 0x6a4522,
      chestColor: 0xf0ddb0,
      pawColor: 0xe1c78a,
      muzzleColor: 0xf1ddb7,
      markings3d: [
        { label: 'left shoulder leopard spot', zone: 'body', shape: 'spot', color: 0x5f3d1e, position: { x: 0.44, y: 0.14, z: -0.42 }, scale: { x: 0.58, y: 0.3, z: 0.22 }, rotation: { y: -0.34 }, opacity: 0.88 },
        { label: 'right shoulder leopard spot', zone: 'body', shape: 'spot', color: 0x5f3d1e, position: { x: 0.48, y: 0.1, z: 0.38 }, scale: { x: 0.62, y: 0.28, z: 0.22 }, rotation: { y: 0.38 }, opacity: 0.88 },
        { label: 'mid-back leopard spot', zone: 'body', shape: 'spot', color: 0x6a4522, position: { x: 0.04, y: 0.26, z: 0.04 }, scale: { x: 0.68, y: 0.3, z: 0.18 }, rotation: { z: 0.18 }, opacity: 0.82 },
        { label: 'left flank leopard spot', zone: 'rump', shape: 'spot', color: 0x5a3719, position: { x: -0.08, y: 0.16, z: -0.28 }, scale: { x: 0.46, y: 0.24, z: 0.18 }, rotation: { y: -0.4 }, opacity: 0.86 },
        { label: 'right flank leopard spot', zone: 'rump', shape: 'spot', color: 0x5a3719, position: { x: -0.08, y: 0.18, z: 0.3 }, scale: { x: 0.42, y: 0.24, z: 0.18 }, rotation: { y: 0.36 }, opacity: 0.86 },
        { label: 'small facial spots', zone: 'head', shape: 'spot', color: 0x6a4522, position: { x: 0.08, y: 0.1, z: -0.18 }, scale: { x: 0.28, y: 0.16, z: 0.1 }, opacity: 0.72 },
        { label: 'small facial spots', zone: 'head', shape: 'spot', color: 0x6a4522, position: { x: 0.08, y: 0.1, z: 0.18 }, scale: { x: 0.28, y: 0.16, z: 0.1 }, opacity: 0.72 },
        { label: 'dark tail spots', zone: 'tail-base', shape: 'spot', color: 0x5f3d1e, position: { x: -0.38, y: 0, z: 0 }, scale: { x: 0.4, y: 0.2, z: 0.2 }, opacity: 0.84 },
      ],
      moltProfile: riverClanMoltProfile,
      tailProfile: 'sleek',
      distinctiveFeatures: [],
      build: 'light',
    },
    story:
      'Crookedstar’s deputy during this slice. Proud, exacting, and fiercely protective of RiverClan’s standing.',
    tendencies: ['takes patrols seriously', 'expects discipline', 'bristles at weakness'],
    traits: {
      compassion: 40,
      boldness: 82,
      patience: 58,
      playfulness: 18,
      ambition: 91,
      aggression: 56,
      sociability: 36,
      dutifulness: 90,
    },
    canonNotes: [
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'Deputy in this period, with a proud and exacting temperament.',
      },
    ],
    canonAudit: audit(
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'Leopardfur is portrayed as a sleek golden tabby RiverClan warrior and deputy in this timeframe.',
      },
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'Her behavior baseline should skew proud, demanding, and highly protective of RiverClan status.',
      },
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'inference',
        note: 'Her seeded tension with harsher warriors is a gameplay inference built from her strict leadership posture, not a directly enumerated score in text.',
      },
    ),
  },
  {
    id: 'mudfur',
    name: 'Mudfur',
    role: 'medicine-cat',
    ageLabel: 'older medicine cat',
    appearance: {
      summary: 'A dark brown tom with amber eyes and a dense mud-dark coat.',
      furColor: 'dark brown',
      markings: 'mottled mud-brown coat with a darker spine and face',
      eyeColor: 'amber',
      eyeColorHex: 0xe5ad45,
      palette: {
        base: 0x5a4331,
        accent: 0x8a6748,
        markings: 0x3f2d20,
        chest: 0x7b5d44,
        muzzle: 0x8a684d,
        paws: 0x73543d,
        eye: 0xe5ad45,
      },
      meshColor: 0x5a4331,
      accentColor: 0x8a6748,
      patternType: 'mottled',
      patternColor: 0x423124,
      chestColor: 0x7b5d44,
      pawColor: 0x73543d,
      muzzleColor: 0x8a684d,
      markings3d: [
        { label: 'mud-dark spine mottle', zone: 'body', shape: 'mottle', color: 0x3f2d20, position: { x: 0.08, y: 0.26, z: 0 }, scale: { x: 1.0, y: 0.28, z: 0.32 }, opacity: 0.74 },
        { label: 'left mud mottle', zone: 'body', shape: 'mottle', color: 0x76533a, position: { x: 0.22, y: 0.12, z: -0.34 }, scale: { x: 0.62, y: 0.28, z: 0.24 }, rotation: { y: -0.24 }, opacity: 0.58 },
        { label: 'right mud mottle', zone: 'body', shape: 'mottle', color: 0x76533a, position: { x: -0.18, y: 0.18, z: 0.3 }, scale: { x: 0.7, y: 0.34, z: 0.22 }, rotation: { y: 0.28 }, opacity: 0.58 },
        { label: 'dark face mask', zone: 'head', shape: 'patch', color: 0x3f2d20, position: { x: 0.08, y: 0.18, z: 0 }, scale: { x: 0.48, y: 0.22, z: 0.2 }, opacity: 0.62 },
        { label: 'mud tail band', zone: 'tail-base', shape: 'patch', color: 0x3f2d20, position: { x: -0.48, y: 0, z: 0 }, scale: { x: 0.58, y: 0.22, z: 0.22 }, opacity: 0.72 },
      ],
      moltProfile: riverClanMoltProfile,
      tailProfile: 'bushy',
      distinctiveFeatures: [],
      build: 'steady',
    },
    story:
      'RiverClan’s medicine cat in the first-arc window. Calm, watchful, and driven by duty rather than spectacle.',
    tendencies: ['checks illness early', 'keeps to the den edge', 'answers distress without fuss'],
    traits: {
      compassion: 90,
      boldness: 34,
      patience: 86,
      playfulness: 10,
      ambition: 22,
      aggression: 12,
      sociability: 42,
      dutifulness: 95,
    },
    canonNotes: [
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'Medicine cat in this period and Silverstream’s father.',
      },
    ],
    canonAudit: audit(
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'Mudfur is established as RiverClan’s medicine cat and described as a dark brown tom.',
      },
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'His gameplay baseline should favor calm intervention, treatment, and watchfulness over patrol or conflict.',
      },
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'His strongest default bond in this slice should be with Silverstream as her father and with Crookedstar through Clan duty.',
      },
    ),
  },
  {
    id: 'mistyfoot',
    name: 'Mistyfoot',
    role: 'warrior',
    ageLabel: 'young warrior',
    appearance: {
      summary: 'A blue-gray she-cat with pale blue eyes and a cool mist-soft coat.',
      furColor: 'blue-gray',
      markings: 'soft smoky blue-gray coat with a pale chest and muzzle',
      eyeColor: 'pale blue',
      eyeColorHex: 0xb9e5ff,
      palette: {
        base: 0x92a6ba,
        accent: 0xd5e0eb,
        markings: 0xc4d0dc,
        chest: 0xe4ecf3,
        muzzle: 0xeaf1f7,
        paws: 0xdbe4ed,
        eye: 0xb9e5ff,
      },
      meshColor: 0x92a6ba,
      accentColor: 0xd5e0eb,
      patternType: 'smoky',
      patternColor: 0xc4d0dc,
      chestColor: 0xe4ecf3,
      pawColor: 0xdbe4ed,
      muzzleColor: 0xeaf1f7,
      markings3d: [
        { label: 'mist-soft back haze', zone: 'body', shape: 'smoke', color: 0xb8c7d6, position: { x: 0.08, y: 0.28, z: 0 }, scale: { x: 1.14, y: 0.22, z: 0.38 }, opacity: 0.62 },
        { label: 'pale shoulder haze', zone: 'shoulder', shape: 'smoke', color: 0xd3dee9, position: { x: 0.42, y: 0.18, z: -0.26 }, scale: { x: 0.44, y: 0.18, z: 0.16 }, opacity: 0.48 },
        { label: 'pale tail haze', zone: 'tail-base', shape: 'smoke', color: 0xc4d0dc, position: { x: -0.46, y: 0, z: 0 }, scale: { x: 0.62, y: 0.2, z: 0.2 }, opacity: 0.62 },
      ],
      moltProfile: riverClanMoltProfile,
      tailProfile: 'sleek',
      distinctiveFeatures: [],
      build: 'steady',
    },
    story:
      'A poised young RiverClan warrior. Quietly observant, loyal, and rarely wasteful with words or motion.',
    tendencies: ['keeps composure', 'circles back to kin', 'prefers deliberate choices'],
    traits: {
      compassion: 74,
      boldness: 63,
      patience: 78,
      playfulness: 32,
      ambition: 54,
      aggression: 24,
      sociability: 48,
      dutifulness: 82,
    },
    canonNotes: [
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'RiverClan warrior and Stonefur’s sibling during the selected timeframe.',
      },
    ],
    canonAudit: audit(
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'Mistyfoot is established as a blue-gray RiverClan she-cat in the first arc.',
      },
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'inference',
        note: 'The exact calm, reserved trait weighting is an inference from her general first-arc presentation and later consistency, not a quoted trait list.',
      },
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'Her most secure baseline relationship in this slice is with Stonefur as her sibling.',
      },
    ),
  },
  {
    id: 'stonefur',
    name: 'Stonefur',
    role: 'warrior',
    ageLabel: 'young warrior',
    appearance: {
      summary: 'A broad blue-gray tom with pale blue eyes, heavy shoulders, and a thick tail.',
      furColor: 'blue-gray',
      markings: 'solid blue-gray coat with a darker back and broad ruff',
      eyeColor: 'pale blue',
      eyeColorHex: 0xb6e3ff,
      palette: {
        base: 0x697b90,
        accent: 0xc0ccd9,
        markings: 0x4f5f70,
        chest: 0xcfd9e4,
        muzzle: 0xdde5ee,
        paws: 0xbdc9d5,
        eye: 0xb6e3ff,
      },
      meshColor: 0x697b90,
      accentColor: 0xc0ccd9,
      patternType: 'smoky',
      patternColor: 0x556574,
      chestColor: 0xcfd9e4,
      pawColor: 0xbdc9d5,
      muzzleColor: 0xdde5ee,
      markings3d: [
        { label: 'stone-dark back', zone: 'body', shape: 'smoke', color: 0x4f5f70, position: { x: -0.02, y: 0.3, z: 0 }, scale: { x: 1.2, y: 0.24, z: 0.42 }, opacity: 0.78 },
        { label: 'broad dark ruff', zone: 'chest', shape: 'patch', color: 0x74879a, position: { x: 0.08, y: 0.18, z: 0 }, scale: { x: 0.56, y: 0.26, z: 0.32 }, opacity: 0.52 },
        { label: 'thick tail shadow', zone: 'tail-base', shape: 'smoke', color: 0x4f5f70, position: { x: -0.44, y: 0, z: 0 }, scale: { x: 0.68, y: 0.22, z: 0.22 }, opacity: 0.74 },
      ],
      moltProfile: riverClanMoltProfile,
      tailProfile: 'bushy',
      distinctiveFeatures: [],
      build: 'broad',
    },
    story:
      'A dependable warrior with a protective streak, especially where kin and Clan loyalty meet.',
    tendencies: ['stands his ground', 'watches over younger cats', 'takes challenges seriously'],
    traits: {
      compassion: 68,
      boldness: 71,
      patience: 72,
      playfulness: 28,
      ambition: 52,
      aggression: 38,
      sociability: 44,
      dutifulness: 88,
    },
    canonNotes: [
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'RiverClan warrior and Mistyfoot’s sibling in the selected timeframe.',
      },
    ],
    canonAudit: audit(
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'Stonefur is a blue-gray RiverClan tom and should read as physically sturdier than the more light-built cats.',
      },
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'inference',
        note: 'The exact dependable and protective weightings are gameplay inferences from his early-series posture rather than explicit numerical canon.',
      },
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'His sibling bond with Mistyfoot is the clearest default relationship anchor in this timeframe.',
      },
    ),
  },
  {
    id: 'silverstream',
    name: 'Silverstream',
    role: 'warrior',
    ageLabel: 'young warrior',
    appearance: {
      summary: 'A striking silver she-cat with blue eyes and a full, feathery tail.',
      furColor: 'silver',
      markings: 'bright silver coat with a pale underside and plume-like tail',
      eyeColor: 'blue',
      eyeColorHex: 0x8ecfff,
      palette: {
        base: 0xd7dde3,
        accent: 0xa6b7ce,
        markings: 0xf2f5f8,
        chest: 0xf6f8fb,
        muzzle: 0xf7f9fb,
        paws: 0xe9edf4,
        tailTip: 0xf7f9fb,
        eye: 0x8ecfff,
      },
      meshColor: 0xd7dde3,
      accentColor: 0xa6b7ce,
      patternType: 'smoky',
      patternColor: 0xf2f5f8,
      chestColor: 0xf6f8fb,
      pawColor: 0xe9edf4,
      muzzleColor: 0xf7f9fb,
      markings3d: [
        { label: 'bright silver back', zone: 'body', shape: 'smoke', color: 0xf2f5f8, position: { x: 0.1, y: 0.28, z: 0 }, scale: { x: 1.08, y: 0.22, z: 0.36 }, opacity: 0.72 },
        { label: 'pale cheek glow', zone: 'head', shape: 'patch', color: 0xf7f9fb, position: { x: 0.08, y: 0.12, z: 0 }, scale: { x: 0.52, y: 0.18, z: 0.22 }, opacity: 0.5 },
        { label: 'plume-bright tail tip', zone: 'tail-tip', shape: 'tail-tip', color: 0xf7f9fb, position: { x: -0.48, y: 0.02, z: 0 }, scale: { x: 0.44, y: 0.28, z: 0.28 }, opacity: 0.82 },
      ],
      moltProfile: riverClanMoltProfile,
      tailProfile: 'plumed',
      distinctiveFeatures: [],
      build: 'light',
    },
    story:
      'Crookedstar’s daughter and Mudfur’s daughter as well, full of warmth, spirit, and the tendency to follow her feelings hard.',
    tendencies: ['seeks out close bonds', 'acts from the heart', 'chafes at being fenced in'],
    traits: {
      compassion: 78,
      boldness: 75,
      patience: 34,
      playfulness: 74,
      ambition: 44,
      aggression: 26,
      sociability: 82,
      dutifulness: 50,
    },
    canonNotes: [
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'Crookedstar’s daughter and one of RiverClan’s most warm-hearted, impulsive young warriors in this period.',
      },
    ],
    canonAudit: audit(
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'Silverstream is represented here as a striking silver RiverClan she-cat.',
      },
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'Her baseline should be sociable, warm, and notably impulsive compared with the steadier RiverClan warriors around her.',
      },
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'Her father-daughter bonds with Crookedstar and Mudfur are the most important seeded ties in this locked slice.',
      },
      ['Any implied romantic weighting beyond the locked RiverClan camp slice should remain out of scope until the timeline is pinned more narrowly.'],
    ),
  },
  {
    id: 'blackclaw',
    name: 'Blackclaw',
    role: 'warrior',
    ageLabel: 'warrior',
    appearance: {
      summary: 'A black tom with amber eyes and a blunt, hard-edged silhouette.',
      furColor: 'black',
      markings: 'shadow-black coat with a lighter charcoal underside',
      eyeColor: 'amber',
      eyeColorHex: 0xe6ae48,
      palette: {
        base: 0x20242a,
        accent: 0x525760,
        markings: 0x353a42,
        chest: 0x43484f,
        muzzle: 0x585e67,
        paws: 0x4a5058,
        eye: 0xe6ae48,
      },
      meshColor: 0x20242a,
      accentColor: 0x525760,
      patternType: 'solid',
      patternColor: 0x353a42,
      chestColor: 0x43484f,
      pawColor: 0x4a5058,
      muzzleColor: 0x585e67,
      markings3d: [
        { label: 'hard charcoal underside', zone: 'chest', shape: 'patch', color: 0x43484f, position: { x: 0.02, y: 0.1, z: 0 }, scale: { x: 0.58, y: 0.28, z: 0.36 }, opacity: 0.66 },
        { label: 'black spine shadow', zone: 'body', shape: 'smoke', color: 0x13161a, position: { x: 0.02, y: 0.28, z: 0 }, scale: { x: 1.0, y: 0.18, z: 0.3 }, opacity: 0.5 },
        { label: 'charcoal tail shadow', zone: 'tail-base', shape: 'smoke', color: 0x13161a, position: { x: -0.42, y: 0, z: 0 }, scale: { x: 0.56, y: 0.18, z: 0.18 }, opacity: 0.52 },
      ],
      moltProfile: riverClanMoltProfile,
      tailProfile: 'sleek',
      distinctiveFeatures: [],
      build: 'steady',
    },
    story:
      'A RiverClan warrior with a reputation for bristling quickly and meeting pressure with force.',
    tendencies: ['tests boundaries', 'grumbles first', 'prefers direct answers'],
    traits: {
      compassion: 26,
      boldness: 79,
      patience: 24,
      playfulness: 22,
      ambition: 65,
      aggression: 82,
      sociability: 28,
      dutifulness: 66,
    },
    canonNotes: [
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'Presented as a more confrontational RiverClan warrior in the early arc.',
      },
    ],
    canonAudit: audit(
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'Blackclaw is depicted as a black RiverClan warrior and should remain visually blunt and dark-toned.',
      },
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'textual',
        note: 'His baseline temperament should skew confrontational and quick to push conflict.',
      },
      {
        source: 'The Prophecies Begin era novels',
        confidence: 'inference',
        note: 'Specific seeded tension with Leopardfur, Mistyfoot, and Stonefur is a gameplay inference drawn from his combative first-arc role, not a direct canon table.',
      },
    ),
  },
]

const neutralRelationship = (): RelationshipState => ({
  affection: 0,
  trust: 0,
  respect: 0,
  tension: 0,
  tags: [],
  lastEvent: 'Watching the camp settle into its usual rhythm.',
})

export function createCanonRelationshipMap(catIds: string[]): Record<string, Record<string, RelationshipState>> {
  const table: Record<string, Record<string, RelationshipState>> = {}

  for (const catId of catIds) {
    table[catId] = {}
    for (const otherId of catIds) {
      if (catId === otherId) {
        continue
      }
      table[catId][otherId] = neutralRelationship()
    }
  }

  const setPair = (
    first: string,
    second: string,
    firstToSecond: Partial<RelationshipState>,
    secondToFirst: Partial<RelationshipState>,
  ) => {
    table[first][second] = { ...table[first][second], ...firstToSecond }
    table[second][first] = { ...table[second][first], ...secondToFirst }
  }

  setPair(
    'crookedstar',
    'silverstream',
    {
      affection: 78,
      trust: 72,
      respect: 80,
      tension: 10,
      tags: ['kin'],
      lastEvent: 'Keeps a close fatherly eye on Silverstream.',
    },
    {
      affection: 84,
      trust: 68,
      respect: 82,
      tension: 8,
      tags: ['kin'],
      lastEvent: 'Still feels safest under Crookedstar’s protection.',
    },
  )

  setPair(
    'mudfur',
    'silverstream',
    {
      affection: 74,
      trust: 83,
      respect: 70,
      tension: 5,
      tags: ['kin'],
      lastEvent: 'Mudfur watches Silverstream with quiet concern.',
    },
    {
      affection: 70,
      trust: 88,
      respect: 78,
      tension: 6,
      tags: ['kin'],
      lastEvent: 'Silverstream still listens to Mudfur more than most.',
    },
  )

  setPair(
    'mistyfoot',
    'stonefur',
    {
      affection: 80,
      trust: 82,
      respect: 74,
      tension: 6,
      tags: ['kin'],
      lastEvent: 'Moves in easy step with Stonefur.',
    },
    {
      affection: 80,
      trust: 84,
      respect: 76,
      tension: 6,
      tags: ['kin'],
      lastEvent: 'Keeps Mistyfoot within sight whenever tempers rise.',
    },
  )

  setPair(
    'crookedstar',
    'leopardfur',
    {
      affection: 32,
      trust: 78,
      respect: 90,
      tension: 18,
      tags: ['leadership'],
      lastEvent: 'Relies on Leopardfur’s discipline even when it cuts sharp.',
    },
    {
      affection: 24,
      trust: 74,
      respect: 95,
      tension: 16,
      tags: ['leadership'],
      lastEvent: 'Measures herself against Crookedstar’s expectations.',
    },
  )

  setPair(
    'crookedstar',
    'mudfur',
    {
      affection: 40,
      trust: 86,
      respect: 88,
      tension: 10,
      tags: ['leadership'],
      lastEvent: 'Crookedstar values Mudfur’s calm judgment.',
    },
    {
      affection: 34,
      trust: 84,
      respect: 85,
      tension: 10,
      tags: ['leadership'],
      lastEvent: 'Mudfur keeps Crookedstar informed without dramatics.',
    },
  )

  setPair(
    'leopardfur',
    'blackclaw',
    {
      affection: 8,
      trust: 42,
      respect: 60,
      tension: 34,
      tags: ['patrol'],
      lastEvent: 'Leopardfur tolerates Blackclaw best when he follows orders.',
    },
    {
      affection: 6,
      trust: 38,
      respect: 70,
      tension: 30,
      tags: ['leadership'],
      lastEvent: 'Blackclaw respects Leopardfur more than he likes her.',
    },
  )

  setPair(
    'silverstream',
    'mistyfoot',
    {
      affection: 44,
      trust: 48,
      respect: 40,
      tension: 12,
      tags: ['clanmate'],
      lastEvent: 'Silverstream turns to Mistyfoot when she wants a steady ear.',
    },
    {
      affection: 40,
      trust: 52,
      respect: 44,
      tension: 12,
      tags: ['clanmate'],
      lastEvent: 'Mistyfoot listens more than she judges.',
    },
  )

  setPair(
    'silverstream',
    'stonefur',
    {
      affection: 38,
      trust: 42,
      respect: 46,
      tension: 10,
      tags: ['clanmate'],
      lastEvent: 'Silverstream knows Stonefur will not abandon kin or Clan.',
    },
    {
      affection: 34,
      trust: 46,
      respect: 52,
      tension: 10,
      tags: ['clanmate'],
      lastEvent: 'Stonefur treats Silverstream with wary affection.',
    },
  )

  setPair(
    'blackclaw',
    'stonefur',
    {
      affection: -12,
      trust: -6,
      respect: 18,
      tension: 46,
      tags: ['friction'],
      lastEvent: 'Blackclaw keeps testing Stonefur’s patience.',
    },
    {
      affection: -8,
      trust: 6,
      respect: 24,
      tension: 38,
      tags: ['friction'],
      lastEvent: 'Stonefur watches Blackclaw carefully when tempers turn.',
    },
  )

  setPair(
    'blackclaw',
    'mistyfoot',
    {
      affection: -6,
      trust: -2,
      respect: 18,
      tension: 32,
      tags: ['friction'],
      lastEvent: 'Blackclaw needles Mistyfoot more than he should.',
    },
    {
      affection: -4,
      trust: 8,
      respect: 20,
      tension: 24,
      tags: ['friction'],
      lastEvent: 'Mistyfoot keeps Blackclaw at paw’s length.',
    },
  )

  return table
}