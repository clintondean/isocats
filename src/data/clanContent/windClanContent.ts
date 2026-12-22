import { createHerbInventory } from '../herbs'
import type { ClanContentProvider, WorldEventDefinition } from './contract'

// Generated WindClan names. Every prefix here can be combined with every suffix
// without producing the name of a cat from the books, so the prefixes are
// moorland words the series does not use for named characters. Suffixes are
// limited to the ones the shared lifecycle code can split back off a name.
const WIND_GENERIC_PREFIXES = [
  'Plover',
  'Curlew',
  'Grouse',
  'Lapwing',
  'Linnet',
  'Pipit',
  'Peat',
  'Tussock',
  'Whin',
  'Tor',
  'Shale',
  'Scree',
  'Gale',
  'Gust',
  'Drizzle',
  'Tarn',
  'Harebell',
  'Bilberry',
  'Thrift',
  'Rye',
] as const
const WIND_GENERIC_SUFFIXES = ['step', 'whisker', 'leap', 'watch', 'foot', 'tail', 'pelt', 'fur', 'rush', 'feather', 'claw', 'nose'] as const

const CANON_KIT_LIFECYCLE_TEXT: Record<string, { relation: string; kit: string; apprentice: string; warrior: string }> = {
  Gorse: {
    relation: 'Morningflower',
    kit: 'was born far from the moor while WindClan was in hiding, and was carried home as the only survivor of his litter.',
    apprentice: 'is Morningflower\'s son and Onewhisker\'s apprentice, the kit who was carried home from exile and means to be worth the trouble.',
    warrior: 'is Morningflower\'s son, trained by Onewhisker, who came home from exile in a warrior\'s jaws and grew up to guard the moor himself.',
  },
  Ember: {
    relation: 'Whitetail and Onewhisker',
    kit: 'is one of Whitetail\'s first litter, a grey tom-kit with two dark paws who has explored every gap in the gorse.',
    apprentice: 'is the son of Whitetail and Onewhisker, an apprentice who starts every chase half a heartbeat too soon.',
    warrior: 'is the son of Whitetail and Onewhisker, a grey tom who has learned to hold still before he runs.',
  },
  Willow: {
    relation: 'Whitetail and Onewhisker',
    kit: 'is Emberkit\'s littermate, a grey she-kit who watches everything and wins by waiting.',
    apprentice: 'is the daughter of Whitetail and Onewhisker, an apprentice who reads the wind before she moves.',
    warrior: 'is the daughter of Whitetail and Onewhisker, a grey she-cat with a cool head and quick claws.',
  },
}

const getCanonKitText = (name: string) => {
  const prefix = Object.keys(CANON_KIT_LIFECYCLE_TEXT).find((candidate) => new RegExp(`^${candidate}(kit|paw|[a-z]+)$`).test(name))
  return prefix ? CANON_KIT_LIFECYCLE_TEXT[prefix] : null
}

const windClanEventDefinitions: readonly WorldEventDefinition[] = [
  { kind: 'thunderstorm', label: 'Thunderstorm', weight: 34, severity: 'moderate', durationMs: 58_000 },
  {
    kind: 'whitecough-outbreak',
    label: 'Whitecough Outbreak',
    weight: 9,
    severity: 'moderate',
    durationMs: 68_000,
    isAvailableInSeason: (season) => season === 'leaffall' || season === 'leafbare',
  },
  {
    kind: 'greencough-wave',
    label: 'Greencough Crisis',
    weight: 4,
    severity: 'severe',
    durationMs: 82_000,
    isAvailableInSeason: (season) => season === 'leafbare',
  },
  { kind: 'infected-wound-fever', label: 'Fevered Wounds', weight: 6, severity: 'moderate', durationMs: 54_000 },
  { kind: 'fox-raid', label: 'Fox in Camp', weight: 14, severity: 'moderate', durationMs: 24_000 },
  { kind: 'badger-raid', label: 'Badger Raid', weight: 6, severity: 'severe', durationMs: 30_000 },
  { kind: 'dog-raid', label: 'Dog Raid', weight: 5, severity: 'severe', durationMs: 27_000 },
  { kind: 'outsider-visit', label: 'Outsider Visit', weight: 18, severity: 'minor', durationMs: 52_000 },
  { kind: 'kittypet-join', label: 'Kittypet Arrival', weight: 7, severity: 'minor', durationMs: 8_000 },
]

export const windClanContent: ClanContentProvider = {
  clanId: 'wind',
  clanName: 'WindClan',
  prey: {
    supportedKinds: ['rabbit', 'hare', 'bird', 'mouse'],
    describePrey: (prey) => {
      switch (prey.kind) {
        case 'rabbit':
          return 'A quick rabbit built for sudden breaks across open ground and sharp turns through heather.'
        case 'hare':
          return 'A long-striding hare that punishes any hunter who commits half a heartbeat too late.'
        case 'bird':
          return `${prey.label}: a ground-nesting moorland bird. It has to be rushed before it gets its wings open, because nothing on the moor is tall enough to climb after it.`
        case 'mouse':
          return 'A small mouse working the grass roots. Hardly a mouthful, but WindClan wastes nothing in leaf-bare.'
        default:
          return `${prey.label} is prey WindClan can chase across the open moor.`
      }
    },
    behaviorByKind: {
      rabbit: { idleSpeed: 1.08, fleeSpeed: 3.55, alertRadius: 5.8, idleRadius: 0.62, maxRadius: 4.2, zigZag: 0.36 },
      hare: { idleSpeed: 1.14, fleeSpeed: 3.8, alertRadius: 6.1, idleRadius: 0.66, maxRadius: 4.5, zigZag: 0.34 },
      bird: { idleSpeed: 1.1, fleeSpeed: 3.4, alertRadius: 5.9, idleRadius: 0.56, maxRadius: 3.6, zigZag: 0.5 },
      mouse: { idleSpeed: 0.84, fleeSpeed: 2.9, alertRadius: 4.6, idleRadius: 0.48, maxRadius: 2.6, zigZag: 0.42 },
    },
    actions: [
      {
        id: 'wind-hunt-rabbit',
        preyKind: 'rabbit',
        label: 'Chase Rabbit',
        huntType: 'land',
        durationMs: 4500,
        cooldownMs: 9200,
        summary: 'drops low on the moor and times a fast rabbit burst',
        reason: (cat) => `${cat.name} wants to bring down a rabbit for WindClan.`,
        fatigueLimit: 84,
        hungerWeight: 0.6,
        hunterBiasWeight: 0.28,
        scoreBonus: 13,
        traitWeights: [{ trait: 'boldness', weight: 0.1 }],
      },
      {
        id: 'wind-hunt-hare',
        preyKind: 'hare',
        label: 'Run Hare',
        huntType: 'land',
        durationMs: 4700,
        cooldownMs: 9800,
        summary: 'measures the open ground before committing to a hare chase',
        reason: (cat) => `${cat.name} wants to test their pace against a hare on open ground.`,
        fatigueLimit: 82,
        hungerWeight: 0.62,
        hunterBiasWeight: 0.3,
        scoreBonus: 9,
        traitWeights: [{ trait: 'boldness', weight: 0.12 }],
      },
      {
        id: 'wind-hunt-bird',
        preyKind: 'bird',
        label: 'Rush Moor Bird',
        huntType: 'land',
        durationMs: 4200,
        cooldownMs: 9400,
        summary: 'flattens into the heather and rushes a ground bird before it can lift off',
        reason: (cat) => `${cat.name} has spotted a bird feeding on the open grass and means to reach it before it flies.`,
        fatigueLimit: 84,
        hungerWeight: 0.54,
        hunterBiasWeight: 0.26,
        scoreBonus: 4,
        traitWeights: [{ trait: 'patience', weight: 0.08 }],
      },
      {
        id: 'wind-hunt-mouse',
        preyKind: 'mouse',
        label: 'Hunt Mouse',
        huntType: 'land',
        durationMs: 3800,
        cooldownMs: 8800,
        summary: 'follows a rustle through the tussocks after a mouse',
        reason: (cat) => `${cat.name} will settle for a mouse from the grass roots if the rabbits are running wide.`,
        fatigueLimit: 86,
        hungerWeight: 0.5,
        hunterBiasWeight: 0.22,
        scoreBonus: 0,
        traitWeights: [{ trait: 'patience', weight: 0.1 }],
      },
    ],
    landHuntProfiles: {
      'wind-hunt-rabbit': {
        preyKind: 'rabbit',
        stalkDistance: 2.3,
        coilDistance: 6.8,
        coilDurationMs: 380,
        pounceDurationMs: 520,
        chaseCatchIntervalMs: 720,
        chaseCatchDistance: 1.14,
        approachSpeedScale: 0.96,
        stalkSpeedScale: 0.5,
        pounceSpeedScale: 2.08,
        chaseSpeedScale: 1.48,
        startleSpookDistance: 2.6,
        missSpookDistance: 1.8,
        respawnMs: 34_000,
        successHungryDelta: { hunger: -92, fatigue: 12, boredom: -10, stress: -3 },
        successCarryDelta: { fatigue: 10, boredom: -10, stress: -1 },
        successThought: 'runs the rabbit down cleanly across the moor.',
        chaseSuccessThought: 'keeps pace with the rabbit and finally cuts it off.',
        startledThought: 'shows too early and sends the rabbit flying away over the grass.',
        missedThought: 'misses the rabbit on the first burst and has to keep after it.',
        giveUpThought: 'abandons the rabbit when it pulls too far ahead.',
        successSkillGain: 1.7,
        failureSkillGain: 0.65,
      },
      'wind-hunt-hare': {
        preyKind: 'hare',
        stalkDistance: 2.35,
        coilDistance: 7.1,
        coilDurationMs: 400,
        pounceDurationMs: 540,
        chaseCatchIntervalMs: 740,
        chaseCatchDistance: 1.18,
        approachSpeedScale: 0.94,
        stalkSpeedScale: 0.48,
        pounceSpeedScale: 2.14,
        chaseSpeedScale: 1.54,
        startleSpookDistance: 2.8,
        missSpookDistance: 1.9,
        respawnMs: 36_000,
        successHungryDelta: { hunger: -94, fatigue: 13, boredom: -11, stress: -3 },
        successCarryDelta: { fatigue: 11, boredom: -10, stress: -1 },
        successThought: 'brings the hare down after a punishing sprint.',
        chaseSuccessThought: 'matches the hare stride for stride and finally forces it down.',
        startledThought: 'commits too soon and sends the hare streaking away over open ground.',
        missedThought: 'misses the hare on the first launch and drives after it anyway.',
        giveUpThought: 'lets the hare keep the distance it earned.',
        successSkillGain: 1.78,
        failureSkillGain: 0.68,
      },
      'wind-hunt-bird': {
        preyKind: 'bird',
        stalkDistance: 2.4,
        coilDistance: 6.6,
        coilDurationMs: 360,
        pounceDurationMs: 500,
        chaseCatchIntervalMs: 720,
        chaseCatchDistance: 1.08,
        approachSpeedScale: 0.94,
        stalkSpeedScale: 0.46,
        pounceSpeedScale: 2.12,
        chaseSpeedScale: 1.46,
        startleSpookDistance: 3.0,
        missSpookDistance: 1.9,
        respawnMs: 32_000,
        successHungryDelta: { hunger: -88, fatigue: 10, boredom: -10, stress: -3 },
        successCarryDelta: { fatigue: 9, boredom: -10, stress: -1 },
        successThought: 'covers the last tail-lengths in a blur and pins the bird before its wings are open.',
        chaseSuccessThought: 'runs under the low-flying bird and pulls it out of the air.',
        startledThought: 'lifts a head too high above the heather and the bird clatters up into the wind.',
        missedThought: 'snatches a mouthful of feathers and tears after the bird as it skims the grass.',
        giveUpThought: 'watches the bird climb out of reach. There are no trees here, and no cat follows prey into the sky.',
        successSkillGain: 1.62,
        failureSkillGain: 0.66,
      },
      'wind-hunt-mouse': {
        preyKind: 'mouse',
        stalkDistance: 2.0,
        coilDistance: 6.0,
        coilDurationMs: 360,
        pounceDurationMs: 500,
        chaseCatchIntervalMs: 700,
        chaseCatchDistance: 1.0,
        approachSpeedScale: 0.98,
        stalkSpeedScale: 0.5,
        pounceSpeedScale: 1.96,
        chaseSpeedScale: 1.4,
        startleSpookDistance: 2.5,
        missSpookDistance: 1.7,
        respawnMs: 28_000,
        successHungryDelta: { hunger: -78, fatigue: 7, boredom: -9, stress: -3 },
        successCarryDelta: { fatigue: 7, boredom: -9, stress: -1 },
        successThought: 'traps the mouse against a tussock with one quick paw.',
        chaseSuccessThought: 'heads the mouse off before it reaches its hole.',
        startledThought: 'sets the grass rustling and the mouse is gone down a root gap.',
        missedThought: 'lands a whisker short and scrabbles after the mouse.',
        giveUpThought: 'leaves the mouse to its hole. A rabbit would have been worth the digging.',
        successSkillGain: 1.48,
        failureSkillGain: 0.6,
      },
    },
  },
  actionText: {
    patrolRouteLabels: ['near ridge', 'far heather', 'border scent line', 'homeward grass'],
    watchCampSummary: 'sits quietly and watches Clanmates and the open moor beyond camp',
    paceSummary: 'paces a short line along the wind-cut edge of camp',
    selfGroomSummary: 'smooths wind-tangled fur and settles racing thoughts',
    drinkWaterSummary: 'crouches at the water and drinks in quick steady laps, ears turning',
    drinkWaterReason: (cat) => `${cat.name} is thirsty and heads for the nearest spring or pool.`,
    fishFromBankSummary: 'pauses at the water\'s edge and studies the surface, though no moor cat would dream of fishing',
    fishFromBankReason: (cat) => `${cat.name} wants a quick stop at the water before moving again.`,
    relaxLabel: 'Rest Here',
    relaxSummary: (targetLabel) => `settles near ${targetLabel ?? 'the ridge'} and lets the wind pass over them`,
    relaxReason: (cat) => `${cat.name} wants space, air, and a clear view.`,
    refreshHomeNestSummary: 'works fresh heather and a tuft of sheep\'s wool into a home nest',
    refreshHomeNestReason: (cat) => `${cat.name} wants their nest dry and ready before the weather turns.`,
    gatherMossSummary: 'pulls dry grass, heather tips and scraps of moss together for bedding',
    gatherMossReason: (cat) => `${cat.name} wants to keep WindClan bedding ready against wind and cold.`,
    gatherHerbReason: (cat, herbLabel) =>
      herbLabel ? `${cat.name} heads out to gather ${herbLabel} before the wind strips the patch bare.` : `${cat.name} checks the herb patch.`,
    gatheredHerbThought: (cat, herbLabel) => `${cat.name} gathers ${herbLabel} for the medicine den's stores.`,
    missedHerbGatherThought: (cat, herbLabel) => `${cat.name} reaches the ${herbLabel} patch too late to gather anything useful.`,
    patchRegrowingThought: (cat, herbLabel) => `${cat.name} finds the ${herbLabel} patch still growing back.`,
    practicePounceSummary: 'tests spring, timing, and fast starts in the training dip',
    sunOnStoneSummary: 'stretches across warm stone and watches the open ground from above',
    sunOnStoneReason: (cat) => `${cat.name} wants warmth, stillness, and a long view of the moor.`,
    scentMarkLabel: 'Scent-mark Gorse',
    scentMarkSummary: 'refreshes WindClan scent along the gorse edge',
    scentMarkReason: (cat) => `${cat.name} wants to reaffirm WindClan ground.`,
  },
  herbs: {
    initialStores: createHerbInventory({
      coltsfoot: 2,
      dock: 1,
      tansy: 2,
      nettle: 1,
      comfrey: 2,
      cobweb: 2,
    }),
  },
  events: {
    definitions: windClanEventDefinitions,
    testModeEventDescriptors: windClanEventDefinitions.map(({ kind, label, severity }) => ({ kind, label, severity })),
    createJoinDecisionAlert: (kind, newcomerName) => ({
      tone: 'warning',
      kind: 'joining',
      title: `${newcomerName ?? 'The newcomer'} asks to join WindClan`,
      message:
        kind === 'outsider-visit'
          ? 'They want to stay with WindClan. Accept them into the Clan or deny them before the camp decides on its own.'
          : 'They want to leave kittypet life behind and stay with WindClan. Accept them into the Clan or deny them before the camp decides on its own.',
    }),
    createStartAlert: (event, visitor) => {
      switch (event.kind) {
        case 'thunderstorm':
          return {
            tone: 'warning',
            kind: 'weather',
            title: 'Storm winds rake the moor',
            message: 'Rain and wind lash across the hollow. Most of WindClan sleeps in the open, so cats crowd in under the gorse, and any caught outside grow stressed and chilled until the storm passes.',
          }
        case 'whitecough-outbreak':
          return {
            tone: 'warning',
            kind: 'illness',
            title: 'Whitecough spreads through camp',
            message: 'A cold rasp passes from nest to nest in the open grass, and the medicine den is soon full of coughing.',
          }
        case 'greencough-wave':
          return {
            tone: 'critical',
            kind: 'illness',
            title: 'Greencough tightens its grip',
            message: 'The camp fills with harsher coughing as weaker cases threaten to turn deadly without swift treatment.',
          }
        case 'infected-wound-fever':
          return {
            tone: 'warning',
            kind: 'illness',
            title: 'Old wounds turn fever-hot',
            message: 'Untreated scratches and bites begin to burn, and every herb bundle has to stretch further.',
          }
        case 'badger-raid':
          return {
            tone: 'critical',
            kind: 'predator',
            title: 'A badger crashes into camp',
            message: 'WindClan surges together to defend camp. Cats may be badly injured in the fight.',
          }
        case 'dog-raid':
          return {
            tone: 'critical',
            kind: 'predator',
            title: 'A dog bursts into camp',
            message: 'The whole camp rallies against the intruder. This fight can badly injure or kill cats.',
          }
        case 'rat-attack':
          return {
            tone: 'critical',
            kind: 'predator',
            title: 'Rats swarm the camp',
            message: 'A pack of rats is pouring over the camp edge. WindClan must hold together, because rat bites fester.',
          }
        case 'fox-raid':
          return {
            tone: 'warning',
            kind: 'predator',
            title: 'A fox slips into camp',
            message: 'WindClan rushes to drive it back before it reaches the nests.',
          }
        case 'outsider-visit':
          return {
            tone: 'story',
            kind: 'visitor',
            title: `${visitor?.name ?? 'An outsider'} waits on the rim`,
            message: 'An unfamiliar cat lingers beyond the gorse edge, watching camp across a strip of open ground.',
          }
        case 'kittypet-join':
          return {
            tone: 'warning',
            kind: 'joining',
            title: `${visitor?.name ?? 'A kittypet'} strays near camp`,
            message: 'A housecat hovers at the edge of the moor, fighting the wind and second-guessing every step closer.',
          }
      }
    },
    createResolutionAlert: (event, resolvedVisitor, admissionRecord) => {
      switch (event.kind) {
        case 'thunderstorm':
          return { tone: 'story', kind: 'weather', title: 'The storm moves on', message: 'The wind drops back to a hard moorland gust, and WindClan can breathe easier again.' }
        case 'whitecough-outbreak':
          return { tone: 'story', kind: 'illness', title: 'The coughing finally eases', message: 'Whitecough loosens its hold as the nests dry out and treatment starts to work.' }
        case 'greencough-wave':
          return { tone: 'story', kind: 'illness', title: 'The greencough crisis breaks', message: 'The sharpest edge of the sickness passes, leaving WindClan tired but moving again.' }
        case 'infected-wound-fever':
          return { tone: 'story', kind: 'illness', title: 'The fever leaves the wounds', message: 'Clean dressings and rest finally draw the heat out of the camp\'s worst injuries.' }
        case 'outsider-visit': {
          const visitor = resolvedVisitor?.name ?? 'The outsider'
          if (event.joinDecision === 'accept') {
            const newName = admissionRecord?.newName ?? resolvedVisitor?.name ?? 'their new Clanmate'
            const opening = event.joinDecisionAutoResolved
              ? `After the camp hesitates too long, WindClan finally chooses for the outsider and gives them the name ${newName}.`
              : `WindClan accepts the outsider and gives them the name ${newName}.`
            return {
              tone: 'story',
              kind: 'joining',
              title: `${visitor} is welcomed into WindClan`,
              message: admissionRecord?.ceremonyLine ? `${opening} ${admissionRecord.ceremonyLine}` : opening,
            }
          }

          if (event.joinDecision === 'deny') {
            return {
              tone: 'story',
              kind: 'joining',
              title: `${visitor} is turned away`,
              message: event.joinDecisionAutoResolved
                ? 'When no one answers in time, the outsider is denied a place and slips back into the open moor.'
                : 'WindClan denies the outsider\'s request, and they retreat across the moor again.',
            }
          }

          return {
            tone: 'story',
            kind: 'visitor',
            title: `${visitor} leaves the camp edge`,
            message: 'The unfamiliar scent thins out into open air after a wary visit.',
          }
        }
        case 'kittypet-join': {
          const kittypet = resolvedVisitor?.name ?? 'The newcomer'
          if (event.joinDecision === 'accept') {
            const newName = admissionRecord?.newName ?? resolvedVisitor?.name ?? 'their new Clanmate'
            const opening = event.joinDecisionAutoResolved
              ? `After the camp hesitates too long, WindClan finally chooses for the kittypet and gives them the name ${newName}.`
              : `WindClan accepts the kittypet and gives them the name ${newName}.`
            return {
              tone: 'story',
              kind: 'joining',
              title: `${kittypet} is welcomed into WindClan`,
              message: admissionRecord?.ceremonyLine ? `${opening} ${admissionRecord.ceremonyLine}` : opening,
            }
          }

          if (event.joinDecision === 'deny') {
            return {
              tone: 'story',
              kind: 'joining',
              title: `${kittypet} is sent away`,
              message: event.joinDecisionAutoResolved
                ? 'When the camp waits too long to answer, the kittypet turns away without a place among WindClan.'
                : 'WindClan denies the kittypet\'s request, and the housecat slips back toward Twoleg places.',
            }
          }

          return {
            tone: 'story',
            kind: 'joining',
            title: `${kittypet} remains with WindClan`,
            message: 'The newcomer stays in camp and begins learning the hard pace of open-ground life.',
          }
        }
        default:
          return { tone: 'story', kind: 'weather', title: event.label, message: event.label }
      }
    },
    createLeaderSuccessionQueuedAlert: (newLeaderName, previousLeaderName) => ({
      tone: 'warning',
      kind: 'succession',
      title: `${newLeaderName} must take leadership`,
      message: `${previousLeaderName}'s death leaves WindClan without its leading voice, and ${newLeaderName} must steady the camp before the moor runs too wide around it.`,
    }),
    createDeputySuccessionQueuedAlert: (newDeputyName, leaderName) => ({
      tone: 'story',
      kind: 'succession',
      title: `${newDeputyName} is chosen as deputy`,
      message: `${leaderName} marks ${newDeputyName} as the cat who will keep WindClan's patrols and camp duties moving cleanly.`,
    }),
    createAuthorityVacancyAlert: (role) => {
      if (role === 'leader') {
        return {
          tone: 'critical',
          kind: 'succession',
          title: 'WindClan has no leader',
          message: 'WindClan is leaderless on the open ground, and the camp needs a steady voice before grief leaves it too exposed.',
        }
      }

      if (role === 'deputy') {
        return {
          tone: 'critical',
          kind: 'succession',
          title: 'WindClan has no deputy',
          message: 'WindClan stands without a deputy to keep patrols, hunting, and camp duties moving at the right pace.',
        }
      }

      return {
        tone: 'warning',
        kind: 'succession',
        title: 'WindClan has no medicine cat',
        message: 'WindClan has lost the cat who keeps herbs and treatment in order. Illness and injuries will weigh heavier until another cat takes up that work.',
      }
    },
    createLeaderSuccessionCeremonyAlert: (newLeaderName) => ({
      tone: 'story',
      kind: 'succession',
      title: `${newLeaderName} rises to leadership`,
      message: `${newLeaderName} has made the journey over the moor to the Moonstone and come home with nine lives, to lead WindClan from the Tallrock.`,
    }),
    createDeputySuccessionCeremonyAlert: (newDeputyName, leaderName) => ({
      tone: 'story',
      kind: 'succession',
      title: `${newDeputyName} becomes deputy`,
      message: `${leaderName} names ${newDeputyName} deputy of WindClan and places camp duty in their paws.`,
    }),
    createHerbLowAlert: (herbCount) => ({
      tone: 'warning',
      kind: 'survival',
      title: "WindClan's herb stores are running low",
      message: `WindClan is down to ${herbCount} herb bundle${herbCount === 1 ? '' : 's'}. The medicine den will have little slack if more cats fall ill.`,
    }),
    createMossLowAlert: (mossCount) => ({
      tone: 'warning',
      kind: 'survival',
      title: "WindClan's moss bedding is running thin",
      message: `WindClan has only ${mossCount} moss bundle${mossCount === 1 ? '' : 's'} left for nests and treatment bedding.`,
    }),
    predatorRaidInjuryThought: (catName, eventLabel) => `${catName} is hurt after helping drive off ${eventLabel.toLowerCase()}.`,
    predatorRaidDefenseThought: (catName, eventLabel) => `${catName} helped drive off ${eventLabel.toLowerCase()} from camp.`,
    predatorRaidDeathThought: (catName, eventLabel) => `${catName} falls defending WindClan from ${eventLabel.toLowerCase()}.`,
    predatorRaidResolutionTitle: (eventLabel) => `${eventLabel} driven off`,
    predatorRaidResolutionMessage: (fallenCount, injuredCount) =>
      fallenCount > 0
        ? `${fallenCount} cat${fallenCount === 1 ? '' : 's'} died defending camp. ${injuredCount} more were hurt.`
        : injuredCount > 0
          ? `WindClan drove the intruder away, but ${injuredCount} cat${injuredCount === 1 ? ' was' : 's were'} hurt.`
          : 'WindClan drove the intruder back before any cat was seriously hurt.',
    starvationDeathThought: (catName) => `${catName} weakens from starvation and is mourned by WindClan.`,
    dehydrationDeathThought: (catName) => `${catName} succumbs to thirst and is mourned by WindClan.`,
    drownedDeathThought: (catName) => `${catName} slips beneath water and is mourned by WindClan.`,
  },
  narrative: {
    createNewcomerCeremonyLine: (speaker, origin, newName) => {
      if (!speaker) {
        return `The camp answers the new name in a low ripple of voices: "${newName}."`
      }

      if (speaker.id === 'deadfoot') {
        return origin === 'kittypet'
          ? `Deadfoot's tail flicks once. "${newName}," he says. "Keep up, learn fast, and you will find your place."`
          : `Deadfoot studies the newcomer with dry patience. "${newName}," he says. "If you stay, you run with WindClan, not behind it."`
      }

      return origin === 'kittypet'
        ? `${speaker.name} lifts ${speaker.sex === 'female' ? 'her' : 'his'} head into the wind. "${newName}," ${speaker.sex === 'female' ? 'she' : 'he'} says. "Let WindClan teach you how to stand on open ground without fear."`
        : `${speaker.name}'s voice carries cleanly across camp. "${newName}," ${speaker.sex === 'female' ? 'she' : 'he'} says. "Stand with WindClan now, and let the moor know your scent belongs here."`
    },
    formatNewcomerRelationshipWelcome: (speakerLabel, formerName, newName, clanmateName) =>
      `${speakerLabel} welcomed ${formerName} as ${newName}, and ${clanmateName} watched the naming on open ground.`,
    formatNewcomerRelationshipWitness: (clanmateName, formerName, newName) =>
      `${clanmateName} saw ${formerName} receive the name ${newName} and stay with WindClan.`,
    describeAdmittedNewcomer: (cat, oldName, newName) => ({
      ageLabel: cat.ageLabel.includes('young') ? 'young WindClan warrior' : 'WindClan warrior',
      appearanceSummary: `${newName} is a ${cat.appearance.furColor} WindClan warrior with ${cat.appearance.markings}.`,
      story:
        cat.origin === 'kittypet'
          ? `${newName} was welcomed into WindClan after first arriving as ${oldName}, and now has to prove that soft-pawed curiosity can keep pace with moorland life.`
          : `${newName} was welcomed into WindClan after first arriving as ${oldName}, and is learning what it means to stand with a Clan built on speed, range, and trust in open ground.`,
      backstoryAddition:
        cat.origin === 'kittypet'
          ? `When WindClan accepted ${oldName}, they gave them the warrior name ${newName}, trading a house-name for the chance to learn true moorland life.`
          : `When WindClan accepted ${oldName}, they gave them the warrior name ${newName}, marking the moment a drifting cat was asked to stay and run with the Clan.`,
      recentThought:
        cat.origin === 'kittypet'
          ? `${newName} is trying to live up to the name WindClan has trusted them with.`
          : `${newName} is still startled that WindClan has given them both shelter and a true Clan name.`,
    }),
    createNewbornAppearanceSummary: (primaryFurColor, secondaryMarkings) => `An unnamed WindClan kit with ${primaryFurColor} fur and hints of ${secondaryMarkings}.`,
    createNewbornStory: (motherName, fatherName) => `A newborn WindClan kit born to ${motherName}${fatherName ? ` and ${fatherName}` : ''}.`,
    createNewbornBackstory: (motherName, fatherName) => `This kit was born in WindClan's nursery to ${motherName}${fatherName ? ` and ${fatherName}` : ''}.`,
    createKitLifecycleText: (kitName, relationLine, role, moonAge) => {
      const canonText = getCanonKitText(kitName)
      if (role === 'kit') {
        return {
          story: canonText ? `${kitName} ${canonText.kit}` : `${kitName} is a WindClan kit born${relationLine}.`,
          backstory: canonText
            ? `${kitName} was born to ${canonText.relation} and is growing up in the gorse nursery on the rim of the hollow.`
            : `${kitName} was born in WindClan's gorse-walled nursery${relationLine}.`,
          ageLabel: moonAge < 1 ? 'newborn kit' : moonAge < 3.5 ? 'young kit' : 'kit',
        }
      }

      if (role === 'apprentice') {
        return {
          story: canonText ? `${kitName} ${canonText.apprentice}` : `${kitName} is a WindClan apprentice learning to run the moor after being born${relationLine}.`,
          backstory: canonText
            ? `${kitName} was born to ${canonText.relation} and received an apprentice name beneath the Tallrock.`
            : `${kitName} was born in WindClan and received an apprentice name beneath the Tallrock.`,
          ageLabel: moonAge < 8 ? 'young apprentice' : 'apprentice',
        }
      }

      return {
        story: canonText ? `${kitName} ${canonText.warrior}` : `${kitName} is a WindClan warrior who was born${relationLine}.`,
        backstory: canonText
          ? `${kitName} was born to ${canonText.relation}, trained on the open moor, and was given a warrior name beneath the Tallrock.`
          : `${kitName} was born in WindClan, trained on the open moor, and was given a warrior name beneath the Tallrock.`,
        ageLabel: moonAge < 18 ? 'young warrior' : 'warrior',
      }
    },
    createKitAppearanceSummary: (kitName, furColor, markings) => `${kitName} is a ${furColor} WindClan kit with ${markings}.`,
    createKitNamingThought: (kitName, source) =>
      source === 'manual'
        ? `${kitName} has just received a clan name in the nursery.`
        : `${kitName} has been given a WindClan name while the camp kept moving around the nursery.`,
    createWarriorCeremonyThought: (leaderName, catName) => `${leaderName} has spoken ${catName}'s warrior name before WindClan.`,
    createWarriorCeremonyMessage: (leaderName, catName) => `${leaderName} names ${catName} a WindClan warrior after their apprentice moons are complete.`,
    createLeaderSuccessionQueuedThought: (catName, previousLeaderName) => `${previousLeaderName}'s death has turned WindClan's leadership toward ${catName}.`,
    createDeputySuccessionQueuedThought: (catName, leaderName) => `${leaderName} will soon place WindClan's deputy duties in ${catName}'s paws.`,
    createLeaderSuccessionCeremonyThought: (catName) => `${catName} now carries WindClan's leadership into the open wind.`,
    createDeputySuccessionCeremonyThought: (catName, leaderName) => `${leaderName} has placed WindClan's patrols and camp duties in ${catName}'s paws.`,
    createSettledInThought: (catName) => `${catName} has begun to feel like a true WindClan cat instead of a newcomer only trying to keep up.`,
    createSettledInAlert: (catName) => ({
      tone: 'story',
      kind: 'joining',
      title: `${catName} settles into WindClan`,
      message: `${catName} is no longer treated as a stranger at the camp rim and is starting to belong for real.`,
    }),
  },
  text: {
    describeFallenMarker: (marker) => `${marker.catName}'s memorial cairn marks where WindClan remembers a life lost to ${marker.cause.replace('-', ' ')}.`,
    describePredatorRaid: (event) => {
      switch (event.kind) {
        case 'dog-raid':
          return 'A hostile dog has broken into camp. WindClan is trying to keep it out on the open ground and away from the nursery.'
        case 'badger-raid':
          return 'A badger is tearing through camp. WindClan is forcing it off the camp hollow before more cats are trapped at close quarters.'
        case 'rat-attack':
          return 'Rats are swarming through camp from every side. WindClan is fighting back to back until the pack breaks.'
        case 'fox-raid':
          return 'A fox is testing the gorse line and den mouths while WindClan cuts off its way through camp.'
        default:
          return event.label
      }
    },
    describeUrgentCareReason: (cat) => {
      if (cat.condition.illnessType === 'greencough') {
        return 'is fighting greencough and needs den care quickly'
      }
      if (cat.condition.illnessType === 'whitecough') {
        return 'shows whitecough signs from wind chill'
      }
      if (cat.condition.illnessType === 'fever') {
        return 'has fever-hot wounds that need treatment'
      }
      if (cat.condition.injuryType) {
        return `is slowed by ${cat.condition.injuryType.replace('-', ' ')} and needs steady care`
      }
      if (cat.condition.exposure >= 44) {
        return 'is chilled through by wind and exposure'
      }
      return 'needs rest and a closer look in the medicine den'
    },
    formatCampAuthoritySummary: (summary) => {
      const leader = summary.pendingLeaderName ? `${summary.pendingLeaderName} awaiting ceremony` : summary.leaderName ?? 'vacant'
      const deputy = summary.pendingDeputyName ? `${summary.pendingDeputyName} awaiting naming` : summary.deputyName ?? 'vacant'
      const medicine = summary.medicineCatNames.join(', ') || 'vacant'
      return `Leader ${leader} • Deputy ${deputy} • Medicine ${medicine}`
    },
    formatCampConditionSummary: (summary) =>
      `${summary.sickCount}/${summary.totalLiving} ailing • ${summary.quarantinedCount} isolated • ${summary.untreatedCount} waiting on care • ${summary.injuredCount} injured`,
    formatCampRiskSummary: (risk, condition) => {
      const seasonLabel = `${risk.season.charAt(0).toUpperCase()}${risk.season.slice(1)}`
      return `${seasonLabel} wind chill x${risk.respiratoryRiskMultiplier.toFixed(2)} • Herbs ${condition.herbLow ? 'low' : 'steady'} • Moss ${condition.mossLow ? 'thin' : 'steady'}`
    },
    formatNoUrgentCareMessage: () => 'No urgent medicine cases are slowing the camp right now.',
    thunderstormThought: (catName) => `${catName} flattens their ears against wind-driven thunder.`,
    landPreyStalkThought: (catName) => `${catName} creeps low through heather and grass.`,
  },
  naming: {
    generatedNarrativeData: {
      outsider: {
        names: ['Burr', 'Teasel', 'Vetch', 'Dunlin', 'Tansy', 'Harrier', 'Whimbrel', 'Drover'],
        ageLabels: ['young adult outsider', 'adult outsider', 'seasoned outsider'],
        arrivalSummaries: [
          'on the camp rim, watching the open ground as if measuring every possible escape.',
          'with wind in their coat and the guarded posture of a cat used to long distances.',
          'near the gorse edge, wary but stubborn enough to ask whether WindClan makes room for strays.',
        ],
        backstoryPast: [
          'has spent recent moons surviving across open ground and scattered shelter without ever staying long.',
          'learned to sleep lightly, keep moving, and trust long sightlines more than comfort.',
          'knows hunger, exposed ground, and the cost of slowing down around the wrong cats.',
        ],
        backstoryCatalysts: [
          'A harder stretch of travel finally made the order of a Clan camp worth the risk of asking.',
          'After too many nights with nowhere solid to stop, the scent of defended camp started to sound like a chance instead of a trap.',
          'They came because drifting alone no longer felt like freedom so much as exhaustion.',
        ],
        backstoryHabits: [
          'They stay alert, read distance quickly, and trust actions sooner than speeches.',
          'They know how to feed themself, but not yet how to belong anywhere on purpose.',
          'They have the habits of a drifter: light sleep, quick decisions, and guarded hope.',
        ],
        backstoryGoals: [
          'WindClan interests them because its discipline looks cleaner than another moon of luck and hunger.',
          'They are looking for somewhere effort might finally add up to more than distance covered.',
          'If this camp can offer structure without smothering them, they are willing to learn how to stay.',
        ],
        thoughts: [
          'is listening for whether WindClan sounds like shelter or another challenge to survive.',
          'is trying not to look desperate while waiting for an answer.',
          'keeps scanning the horizon even while imagining what it would feel like to stay.',
        ],
        tendencies: ['reads danger early', 'keeps moving if left too long alone', 'prefers plain answers', 'would rather prove worth than ask twice'],
      },
      kittypet: {
        names: ['Milo', 'Biscuit', 'Tilly', 'Jasper', 'Nutmeg', 'Pip', 'Dottie', 'Barnaby'],
        ageLabels: ['young adult kittypet', 'adult kittypet', 'soft-pawed kittypet'],
        arrivalSummaries: [
          'at the edge of the moor, startled by how wide and exposed everything feels.',
          'with brushed fur, uncertain paws, and the look of a cat trying to act brave in a place with nowhere to hide.',
          'near camp, curious and wind-buffeted in equal measure.',
        ],
        backstoryPast: [
          'grew up with easy meals, familiar routines, and very little practice surviving outdoors.',
          'knows warm shelter and predictable company much better than open weather or fast prey.',
          'was raised around comfort first and danger only from a distance.',
        ],
        backstoryCatalysts: [
          'Losing the certainty of home made the structure of Clan life feel more real than it used to.',
          'Curiosity carried them farther from Twoleg life than they expected, and pride kept them moving once they were there.',
          'They discovered freedom was rougher than the daydream, but more honest too.',
        ],
        backstoryHabits: [
          'They are sociable and eager, but weather, distance, and prey that outruns them still unsettle them.',
          'They learn quickly when someone is patient, though nearly every wild skill is new.',
          'They are used to shared spaces and routine, not open ground and hunger.',
        ],
        backstoryGoals: [
          'WindClan frightens them, but its routines feel more solid than the life they left behind.',
          'They want to belong somewhere that teaches them how to stay useful in the wild.',
          'They would rather learn the hard way than drift back to a life that already let them go.',
        ],
        thoughts: [
          'is trying not to show how exposed the moor still makes them feel.',
          'is wondering whether WindClan can teach them to keep pace fast enough.',
          'is counting calm faces and hoping effort matters more than awkwardness.',
        ],
        tendencies: ['seeks company quickly', 'tries to be helpful', 'learns best from patient cats', 'watches skilled cats closely'],
      },
    },
    warriorNames: {
      genericPrefixes: WIND_GENERIC_PREFIXES,
      genericSuffixes: WIND_GENERIC_SUFFIXES,
      clanReadyKittypetPrefixes: ['Nutmeg', 'Pip'],
      furColorPrefixes: {
        gray: ['Pewter', 'Drizzle', 'Haze'],
        dark: ['Peat', 'Jet', 'Murk'],
        brown: ['Tussock', 'Furrow', 'Bent'],
        white: ['Hail', 'Cotton', 'Quartz'],
        gold: ['Whin', 'Straw', 'Rye'],
      },
      patternPrefixes: {
        solid: ['Shale', 'Peat', 'Tor'],
        'spotted-tabby': ['Plover', 'Curlew', 'Grouse'],
        mottled: ['Lichen', 'Pipit', 'Scree'],
        smoky: ['Drizzle', 'Haze', 'Gale'],
      },
      eyeColorPrefixes: {
        green: ['Bilberry', 'Bent', 'Thrift'],
        blue: ['Harebell', 'Tarn', 'Drizzle'],
        amber: ['Whin', 'Kestrel', 'Linnet'],
      },
      buildPrefixes: {
        broad: ['Tor', 'Quartz', 'Burrow'],
        steady: ['Tussock', 'Grouse', 'Peat'],
        light: ['Gust', 'Linnet', 'Plover'],
      },
      tailSuffixes: {
        sleek: ['tail', 'step', 'whisker'],
        bushy: ['tail', 'pelt', 'fur'],
        plumed: ['feather', 'tail', 'pelt'],
      },
      buildSuffixes: {
        broad: ['claw', 'pelt', 'foot'],
        steady: ['step', 'watch'],
        light: ['leap', 'rush', 'foot'],
      },
      boldSuffixes: ['rush', 'claw', 'leap'],
      patientSuffixes: ['watch', 'step', 'nose'],
      playfulSuffixes: ['leap', 'whisker', 'rush'],
      socialSuffixes: ['whisker', 'feather', 'fur'],
    },
    // Gorsepaw is missing on purpose: he died an apprentice and never had a warrior name.
    canonWarriorNames: {
      Emberpaw: 'Emberfoot',
      Willowpaw: 'Willowclaw',
    },
    createGeneratedEventCanonNote: (origin) => ({
      source: 'Generated WindClan event',
      confidence: 'inference',
      note:
        origin === 'kittypet'
          ? 'A procedurally generated kittypet arrival created by the WindClan event system, not a named book character.'
          : 'A procedurally generated outsider visitor created by the WindClan event system, not a named book character.',
    }),
    generatedBirthCanonNote: {
      source: 'Generated WindClan birth',
      confidence: 'inference',
      note: 'A gameplay-generated WindClan kit born during the simulation, not a book-canon profile.',
    },
  },
}