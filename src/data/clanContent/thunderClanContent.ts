import { createHerbInventory } from '../herbs'
import type { ClanContentProvider, WorldEventDefinition } from './contract'

// Prefix and suffix pools are chosen so that no combination spells the name of a cat who already lives (or lived)
// in the forest. Avoid adding prefixes such as Rowan, Cedar, Gorse, Finch (canon leaders once -star is added), Fire, Bramble, Thorn, Cinder, Ash, Cloud, Frost, Mouse, Fern or Sand.
const THUNDER_GENERIC_PREFIXES = ['Alder', 'Elm', 'Linden', 'Acorn', 'Wren', 'Beetle', 'Nettle', 'Siskin', 'Lichen', 'Burdock'] as const
const THUNDER_GENERIC_SUFFIXES = ['bark', 'leap', 'step', 'spring', 'burr', 'thicket', 'watch', 'root', 'song', 'shade'] as const

const thunderClanEventDefinitions: readonly WorldEventDefinition[] = [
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

export const thunderClanContent: ClanContentProvider = {
  clanId: 'thunder',
  clanName: 'ThunderClan',
  prey: {
    supportedKinds: ['mouse', 'shrew', 'squirrel', 'bird', 'rabbit'],
    describePrey: (prey) => {
      switch (prey.kind) {
        case 'mouse':
          return 'A quick forest mouse that trusts leaf litter, roots, and split-second turns to stay alive.'
        case 'shrew':
          return 'A sharp little shrew that vanishes under fern cover the moment a paw lands out of place.'
        case 'squirrel':
          return 'A red-brown squirrel that turns trunks, low branches, and bark into an instant escape route.'
        case 'bird':
          return 'A forest bird that bursts from roots and leaf-shadow in a panic of wings the moment cover fails.'
        case 'rabbit':
          return 'A rabbit that trusts bramble runs, sandy turns, and raw acceleration to survive the forest floor.'
        default:
          // ThunderClan are woodland hunters: they do not fish and leave frogs to ShadowClan.
          return `${prey.label} is prey ThunderClan can track through the forest around camp.`
      }
    },
    behaviorByKind: {
      mouse: { idleSpeed: 0.86, fleeSpeed: 3.05, alertRadius: 5, idleRadius: 0.52, maxRadius: 3.3, zigZag: 0.42 },
      shrew: { idleSpeed: 0.92, fleeSpeed: 3.2, alertRadius: 5.1, idleRadius: 0.5, maxRadius: 3.4, zigZag: 0.46 },
      squirrel: { idleSpeed: 1.02, fleeSpeed: 3.35, alertRadius: 5.5, idleRadius: 0.58, maxRadius: 3.8, zigZag: 0.44 },
      bird: { idleSpeed: 1.12, fleeSpeed: 3.45, alertRadius: 5.7, idleRadius: 0.56, maxRadius: 4, zigZag: 0.48 },
      rabbit: { idleSpeed: 1.08, fleeSpeed: 3.55, alertRadius: 5.8, idleRadius: 0.62, maxRadius: 4.2, zigZag: 0.36 },
    },
    // Shrews, birds and rabbits live farther from camp than mice and squirrels, so they carry a higher bonus to offset
    // the walk. Beyond that, scores are kept close together so that each cat's temperament picks its favourite quarry: patient cats wait
    // for mice, bold ones chase squirrels, and nobody strips the few rabbits out of the forest.
    actions: [
      {
        id: 'thunder-hunt-mouse',
        preyKind: 'mouse',
        label: 'Hunt Mouse',
        huntType: 'land',
        durationMs: 3800,
        cooldownMs: 8800,
        summary: 'pads through leaf litter to line up a mouse strike',
        reason: (cat) => `${cat.name} wants to hunt a mouse for ThunderClan.`,
        fatigueLimit: 87,
        hungerWeight: 0.58,
        hunterBiasWeight: 0.28,
        scoreBonus: 8,
        traitWeights: [{ trait: 'patience', weight: 0.06 }],
      },
      {
        id: 'thunder-hunt-shrew',
        preyKind: 'shrew',
        label: 'Hunt Shrew',
        huntType: 'land',
        durationMs: 3800,
        cooldownMs: 8600,
        summary: 'waits under fern cover and snaps after a shrew',
        reason: (cat) => `${cat.name} wants to catch a shrew before it vanishes into cover.`,
        fatigueLimit: 87,
        hungerWeight: 0.58,
        hunterBiasWeight: 0.28,
        scoreBonus: 10,
        traitWeights: [{ trait: 'aggression', weight: 0.06 }],
      },
      {
        id: 'thunder-hunt-squirrel',
        preyKind: 'squirrel',
        label: 'Hunt Squirrel',
        huntType: 'land',
        durationMs: 4100,
        cooldownMs: 9200,
        summary: 'watches the trunks and springs after a squirrel',
        reason: (cat) => `${cat.name} wants to run down a squirrel before it reaches bark and branches.`,
        fatigueLimit: 84,
        hungerWeight: 0.58,
        hunterBiasWeight: 0.28,
        scoreBonus: 7,
        traitWeights: [{ trait: 'boldness', weight: 0.06 }],
      },
      {
        id: 'thunder-hunt-bird',
        preyKind: 'bird',
        label: 'Flush Bird',
        huntType: 'land',
        durationMs: 4100,
        cooldownMs: 9000,
        summary: 'sets beneath branches and snaps upward after a bird',
        reason: (cat) => `${cat.name} wants to flush a bird from the forest floor and catch it before it clears the branches.`,
        fatigueLimit: 84,
        hungerWeight: 0.58,
        hunterBiasWeight: 0.28,
        scoreBonus: 11,
        traitWeights: [{ trait: 'playfulness', weight: 0.06 }],
      },
      {
        id: 'thunder-hunt-rabbit',
        preyKind: 'rabbit',
        label: 'Run Rabbit',
        huntType: 'land',
        durationMs: 4500,
        cooldownMs: 9200,
        summary: 'threads through bramble runs and drives after a rabbit',
        reason: (cat) => `${cat.name} wants to bring down a rabbit before it can reach thicker cover.`,
        fatigueLimit: 84,
        hungerWeight: 0.58,
        hunterBiasWeight: 0.28,
        scoreBonus: 10,
        traitWeights: [{ trait: 'ambition', weight: 0.06 }],
      },
    ],
    landHuntProfiles: {
      'thunder-hunt-mouse': {
        preyKind: 'mouse',
        stalkDistance: 2,
        coilDistance: 6.2,
        coilDurationMs: 380,
        pounceDurationMs: 520,
        chaseCatchIntervalMs: 720,
        chaseCatchDistance: 1,
        approachSpeedScale: 0.96,
        stalkSpeedScale: 0.5,
        pounceSpeedScale: 1.9,
        chaseSpeedScale: 1.32,
        startleSpookDistance: 2.6,
        missSpookDistance: 1.8,
        respawnMs: 29_000,
        successHungryDelta: { hunger: -92, fatigue: 8, boredom: -10, stress: -3 },
        successCarryDelta: { fatigue: 8, boredom: -10, stress: -1 },
        successThought: 'pins the mouse cleanly.',
        chaseSuccessThought: 'cuts the mouse off through the leaves and finally pins it.',
        startledThought: 'rustles the leaves too soon and sends the mouse streaking away.',
        missedThought: 'misses the mouse by a whisker and lunges after it.',
        giveUpThought: 'lets the mouse vanish under roots and leaf litter.',
        successSkillGain: 1.5,
        failureSkillGain: 0.62,
      },
      'thunder-hunt-shrew': {
        preyKind: 'shrew',
        stalkDistance: 1.95,
        coilDistance: 6,
        coilDurationMs: 360,
        pounceDurationMs: 500,
        chaseCatchIntervalMs: 700,
        chaseCatchDistance: 1,
        approachSpeedScale: 0.98,
        stalkSpeedScale: 0.52,
        pounceSpeedScale: 1.92,
        chaseSpeedScale: 1.36,
        startleSpookDistance: 2.5,
        missSpookDistance: 1.8,
        respawnMs: 28_000,
        successHungryDelta: { hunger: -90, fatigue: 9, boredom: -10, stress: -3 },
        successCarryDelta: { fatigue: 8, boredom: -10, stress: -1 },
        successThought: 'snaps the shrew up before it can double back.',
        chaseSuccessThought: 'keeps pace through the ferns and finally corners the shrew.',
        startledThought: 'breaks cover early and sends the shrew darting away.',
        missedThought: 'snaps too late and has to keep after the shrew.',
        giveUpThought: 'abandons the shrew when it slips into fern shadow.',
        successSkillGain: 1.52,
        failureSkillGain: 0.64,
      },
      'thunder-hunt-squirrel': {
        preyKind: 'squirrel',
        stalkDistance: 2.1,
        coilDistance: 6.8,
        coilDurationMs: 390,
        pounceDurationMs: 540,
        chaseCatchIntervalMs: 740,
        chaseCatchDistance: 1.06,
        approachSpeedScale: 0.94,
        stalkSpeedScale: 0.48,
        pounceSpeedScale: 1.98,
        chaseSpeedScale: 1.44,
        startleSpookDistance: 2.8,
        missSpookDistance: 1.9,
        respawnMs: 32_000,
        successHungryDelta: { hunger: -92, fatigue: 11, boredom: -11, stress: -3 },
        successCarryDelta: { fatigue: 10, boredom: -10, stress: -1 },
        successThought: 'catches the squirrel before it can scramble higher.',
        chaseSuccessThought: 'cuts the squirrel off at the trunk and drags it down.',
        startledThought: 'shows too early and sends the squirrel racing for bark.',
        missedThought: 'misses the squirrel on the first leap and keeps after it.',
        giveUpThought: 'gives up when the squirrel reaches safer bark.',
        successSkillGain: 1.65,
        failureSkillGain: 0.68,
      },
      'thunder-hunt-bird': {
        preyKind: 'bird',
        stalkDistance: 2.2,
        coilDistance: 6.6,
        coilDurationMs: 380,
        pounceDurationMs: 520,
        chaseCatchIntervalMs: 720,
        chaseCatchDistance: 1.08,
        approachSpeedScale: 0.96,
        stalkSpeedScale: 0.5,
        pounceSpeedScale: 1.96,
        chaseSpeedScale: 1.4,
        startleSpookDistance: 2.9,
        missSpookDistance: 1.8,
        respawnMs: 31_000,
        successHungryDelta: { hunger: -92, fatigue: 10, boredom: -10, stress: -3 },
        successCarryDelta: { fatigue: 9, boredom: -10, stress: -1 },
        successThought: 'flushes the bird from cover and catches it before it clears the branches.',
        chaseSuccessThought: 'keeps the bird low through the undergrowth and finally drags it down.',
        startledThought: 'shows too soon and sends the bird beating away through fern-shadow.',
        missedThought: 'misses the bird on the first leap and scrambles after it.',
        giveUpThought: 'lets the bird keep the height and distance it earned.',
        successSkillGain: 1.6,
        failureSkillGain: 0.66,
      },
      'thunder-hunt-rabbit': {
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
        successThought: 'runs the rabbit down through the roots and sandy turns.',
        chaseSuccessThought: 'keeps pace through the brambles and finally cuts the rabbit off.',
        startledThought: 'shows too early and sends the rabbit flying away into cover.',
        missedThought: 'misses the rabbit on the first burst and has to keep after it.',
        giveUpThought: 'abandons the rabbit when it pulls too far ahead through the fern runs.',
        successSkillGain: 1.7,
        failureSkillGain: 0.65,
      },
    },
  },
  actionText: {
    patrolRouteLabels: ['oak trail', 'border markers', 'bramble turn', 'homeward trail'],
    watchCampSummary: 'sits quietly and watches Clanmates and the ravine approaches',
    paceSummary: 'paces a short line through fern cover and leaf litter',
    selfGroomSummary: 'smooths leaf-dust from their fur and settles racing thoughts',
    drinkWaterSummary: 'crouches at the water\'s edge and laps, keeping every paw dry',
    drinkWaterReason: (cat) => `${cat.name} is thirsty and heads for the nearest clean water.`,
    fishFromBankSummary: 'peers at the water without much hope; ThunderClan cats are no fishers',
    fishFromBankReason: (cat) => `${cat.name} would rather hunt under the trees than get wet paws.`,
    relaxLabel: 'Rest Here',
    relaxSummary: (targetLabel) => `settles by ${targetLabel ?? 'the ravine edge'}, tail tucked over paws, and listens to the forest`,
    relaxReason: (cat) => `${cat.name} wants a quieter perch with room to think.`,
    refreshHomeNestSummary: 'pulls together moss and fern lining for a home nest',
    refreshHomeNestReason: (cat) => `${cat.name} wants their nest set right before resting again.`,
    gatherMossSummary: 'works moss and soft bedding loose for nests and poultices',
    gatherMossReason: (cat) => `${cat.name} wants to keep ThunderClan bedding fresh and ready.`,
    gatherHerbReason: (cat, herbLabel) =>
      herbLabel ? `${cat.name} heads out to gather ${herbLabel} for the medicine den's stores.` : `${cat.name} checks the herb patch.`,
    gatheredHerbThought: (cat, herbLabel) => `${cat.name} gathers ${herbLabel} for the medicine den.`,
    missedHerbGatherThought: (cat, herbLabel) => `${cat.name} reaches the ${herbLabel} patch too late to gather anything useful.`,
    patchRegrowingThought: (cat, herbLabel) => `${cat.name} finds the ${herbLabel} patch still growing back.`,
    practicePounceSummary: 'tests footing, springs, and tight woodland turns in the hollow',
    sunOnStoneSummary: 'stretches across warm stone and lets the afternoon quiet settle in',
    sunOnStoneReason: (cat) => `${cat.name} wants warmth, stillness, and a clear look over camp.`,
    scentMarkLabel: 'Renew Scent Marker',
    scentMarkSummary: 'renews ThunderClan\'s scent marker so no border patrol can miss it',
    scentMarkReason: (cat) => `${cat.name} wants to reaffirm ThunderClan ground.`,
  },
  herbs: {
    initialStores: createHerbInventory({
      catmint: 2,
      coltsfoot: 2,
      horsetail: 2,
      dock: 1,
      marigold: 2,
      cobweb: 2,
    }),
  },
  events: {
    definitions: thunderClanEventDefinitions,
    testModeEventDescriptors: thunderClanEventDefinitions.map(({ kind, label, severity }) => ({ kind, label, severity })),
    createJoinDecisionAlert: (kind, newcomerName) => ({
      tone: 'warning',
      kind: 'joining',
      title: `${newcomerName ?? 'The newcomer'} asks to join ThunderClan`,
      message:
        kind === 'outsider-visit'
          ? 'They want to stay with ThunderClan. Accept them into the Clan or deny them before the camp decides on its own.'
          : 'They want to leave kittypet life behind and stay with ThunderClan. Accept them into the Clan or deny them before the camp decides on its own.',
    }),
    createStartAlert: (event, visitor) => {
      switch (event.kind) {
        case 'thunderstorm':
          return {
            tone: 'warning',
            kind: 'weather',
            title: 'Thunder rolls through the ravine',
            message: 'Rain lashes into the ravine camp. Cats caught outside will grow stressed and chilled until the storm passes.',
          }
        case 'whitecough-outbreak':
          return {
            tone: 'warning',
            kind: 'illness',
            title: 'Whitecough spreads through camp',
            message: 'A rough cough passes from nest to nest, and the medicine den urges dry nests and rest before it deepens.',
          }
        case 'greencough-wave':
          return {
            tone: 'critical',
            kind: 'illness',
            title: 'Greencough tightens its grip',
            message: 'The nursery and warriors\' nests fill with harsher coughing as weaker cases threaten to turn deadly without swift treatment.',
          }
        case 'infected-wound-fever':
          return {
            tone: 'warning',
            kind: 'illness',
            title: 'Old wounds turn fever-hot',
            message: 'Untreated scratches and bites begin to burn, and the herb store is pressed hard to stay ahead of the heat.',
          }
        case 'badger-raid':
          return {
            tone: 'critical',
            kind: 'predator',
            title: 'A badger crashes into camp',
            message: 'ThunderClan surges together to defend the ravine camp. Cats may be badly injured in the fight.',
          }
        case 'dog-raid':
          return {
            tone: 'critical',
            kind: 'predator',
            title: 'A dog forces its way into camp',
            message: 'The whole camp rallies against the intruder. This fight can badly injure or kill cats.',
          }
        case 'rat-attack':
          return {
            tone: 'critical',
            kind: 'predator',
            title: 'Rats swarm the camp',
            message: 'A pack of rats is pouring over the camp edge. ThunderClan must hold together, because rat bites fester.',
          }
        case 'fox-raid':
          return {
            tone: 'warning',
            kind: 'predator',
            title: 'A fox noses into camp',
            message: 'ThunderClan rushes to drive it away before it reaches the nests.',
          }
        case 'outsider-visit':
          return {
            tone: 'story',
            kind: 'visitor',
            title: `${visitor?.name ?? 'An outsider'} waits at the gorse tunnel`,
            message: 'A strange cat sits just outside the gorse tunnel, pelt prickling, while ThunderClan eyes watch from the ravine.',
          }
        case 'kittypet-join':
          return {
            tone: 'warning',
            kind: 'joining',
            title: `${visitor?.name ?? 'A kittypet'} strays near camp`,
            message: 'A housecat hovers near the ravine entrance, nosing through ThunderClan scents as if deciding whether to stay.',
          }
      }
    },
    createResolutionAlert: (event, resolvedVisitor, admissionRecord) => {
      switch (event.kind) {
        case 'thunderstorm':
          return { tone: 'story', kind: 'weather', title: 'The thunderstorm moves on', message: 'The rain eases off the ravine walls, and ThunderClan can breathe easier again.' }
        case 'whitecough-outbreak':
          return { tone: 'story', kind: 'illness', title: 'The coughing finally eases', message: 'Whitecough loosens its hold as the nests dry out and the medicine den\'s treatment begins to work.' }
        case 'greencough-wave':
          return { tone: 'story', kind: 'illness', title: 'The greencough crisis breaks', message: 'The sharpest edge of the sickness passes, leaving ThunderClan tired but breathing easier again.' }
        case 'infected-wound-fever':
          return { tone: 'story', kind: 'illness', title: 'The fever leaves the wounds', message: 'Clean dressings and careful rest finally draw the heat out of ThunderClan\'s worst injuries.' }
        case 'outsider-visit': {
          const visitor = resolvedVisitor?.name ?? 'The outsider'
          if (event.joinDecision === 'accept') {
            const newName = admissionRecord?.newName ?? resolvedVisitor?.name ?? 'their new Clanmate'
            const opening = event.joinDecisionAutoResolved
              ? `After the camp hesitates too long, ThunderClan finally chooses for the outsider and gives them the name ${newName}.`
              : `ThunderClan accepts the outsider and gives them the name ${newName}.`
            return {
              tone: 'story',
              kind: 'joining',
              title: `${visitor} is welcomed into ThunderClan`,
              message: admissionRecord?.ceremonyLine ? `${opening} ${admissionRecord.ceremonyLine}` : opening,
            }
          }

          if (event.joinDecision === 'deny') {
            return {
              tone: 'story',
              kind: 'joining',
              title: `${visitor} is turned away`,
              message: event.joinDecisionAutoResolved
                ? 'When no one answers in time, the outsider is denied a place and slips back into the forest beyond camp.'
                : 'ThunderClan denies the outsider\'s request, and they retreat back into the forest.',
            }
          }

          return {
            tone: 'story',
            kind: 'visitor',
            title: `${visitor} leaves the camp edge`,
            message: 'The unfamiliar scent eventually fades back into the forest after a wary visit.',
          }
        }
        case 'kittypet-join': {
          const kittypet = resolvedVisitor?.name ?? 'The newcomer'
          if (event.joinDecision === 'accept') {
            const newName = admissionRecord?.newName ?? resolvedVisitor?.name ?? 'their new Clanmate'
            const opening = event.joinDecisionAutoResolved
              ? `After the camp hesitates too long, ThunderClan finally chooses for the kittypet and gives them the name ${newName}.`
              : `ThunderClan accepts the kittypet and gives them the name ${newName}.`
            return {
              tone: 'story',
              kind: 'joining',
              title: `${kittypet} is welcomed into ThunderClan`,
              message: admissionRecord?.ceremonyLine ? `${opening} ${admissionRecord.ceremonyLine}` : opening,
            }
          }

          if (event.joinDecision === 'deny') {
            return {
              tone: 'story',
              kind: 'joining',
              title: `${kittypet} is sent away`,
              message: event.joinDecisionAutoResolved
                ? 'When the camp waits too long to answer, the kittypet turns away without a place among ThunderClan.'
                : 'ThunderClan denies the kittypet\'s request, and the housecat slips back out of the ravine.',
            }
          }

          return {
            tone: 'story',
            kind: 'joining',
            title: `${kittypet} remains with ThunderClan`,
            message: 'The newcomer stays in camp and begins learning forest life in earnest.',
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
      message: `${previousLeaderName}'s death leaves ThunderClan without its leading voice, and ${newLeaderName} must steady the ravine camp.`,
    }),
    createDeputySuccessionQueuedAlert: (newDeputyName, leaderName) => ({
      tone: 'story',
      kind: 'succession',
      title: `${newDeputyName} is chosen as deputy`,
      message: `${leaderName} marks ${newDeputyName} as the cat who will steady ThunderClan's patrols and daily camp duties.`,
    }),
    createAuthorityVacancyAlert: (role) => {
      if (role === 'leader') {
        return {
          tone: 'critical',
          kind: 'succession',
          title: 'ThunderClan has no leader',
          message: 'ThunderClan is leaderless in the ravine, and the camp needs a steady voice before grief turns the forest restless.',
        }
      }

      if (role === 'deputy') {
        return {
          tone: 'critical',
          kind: 'succession',
          title: 'ThunderClan has no deputy',
          message: 'ThunderClan stands without a deputy to keep patrols, hunting, and camp duties in order.',
        }
      }

      return {
        tone: 'warning',
        kind: 'succession',
        title: 'ThunderClan has no medicine cat',
        message: 'ThunderClan has lost the cat who keeps the medicine den in order. Illness and injuries will press harder until another cat takes up that work.',
      }
    },
    createLeaderSuccessionCeremonyAlert: (newLeaderName) => ({
      tone: 'story',
      kind: 'succession',
      title: `${newLeaderName} rises to leadership`,
      message: `${newLeaderName} now stands as leader of ThunderClan, carrying the forest camp through grief and change.`,
    }),
    createDeputySuccessionCeremonyAlert: (newDeputyName, leaderName) => ({
      tone: 'story',
      kind: 'succession',
      title: `${newDeputyName} becomes deputy`,
      message: `${leaderName} names ${newDeputyName} deputy of ThunderClan and places camp duty in their paws.`,
    }),
    createHerbLowAlert: (herbCount) => ({
      tone: 'warning',
      kind: 'survival',
      title: "ThunderClan's herb stores are running low",
      message: `ThunderClan is down to ${herbCount} herb bundle${herbCount === 1 ? '' : 's'}. The medicine den will tighten fast if more cats fall ill.`,
    }),
    createMossLowAlert: (mossCount) => ({
      tone: 'warning',
      kind: 'survival',
      title: "ThunderClan's moss bedding is running thin",
      message: `ThunderClan has only ${mossCount} moss bundle${mossCount === 1 ? '' : 's'} left for nests and treatment bedding.`,
    }),
    predatorRaidInjuryThought: (catName, eventLabel) => `${catName} is hurt after helping drive off ${eventLabel.toLowerCase()}.`,
    predatorRaidDefenseThought: (catName, eventLabel) => `${catName} helped drive off ${eventLabel.toLowerCase()} from the ravine camp.`,
    predatorRaidDeathThought: (catName, eventLabel) => `${catName} falls defending ThunderClan from ${eventLabel.toLowerCase()}.`,
    predatorRaidResolutionTitle: (eventLabel) => `${eventLabel} driven off`,
    predatorRaidResolutionMessage: (fallenCount, injuredCount) =>
      fallenCount > 0
        ? `${fallenCount} cat${fallenCount === 1 ? '' : 's'} died defending camp. ${injuredCount} more were hurt.`
        : injuredCount > 0
          ? `ThunderClan drove the intruder away, but ${injuredCount} cat${injuredCount === 1 ? ' was' : 's were'} hurt.`
          : 'ThunderClan drove the intruder back before any cat was seriously hurt.',
    starvationDeathThought: (catName) => `${catName} weakens from starvation and is mourned by ThunderClan.`,
    dehydrationDeathThought: (catName) => `${catName} succumbs to thirst and is mourned by ThunderClan.`,
    drownedDeathThought: (catName) => `${catName} is lost to deep water and is mourned by ThunderClan.`,
  },
  narrative: {
    createNewcomerCeremonyLine: (speaker, origin, newName) => {
      if (!speaker) {
        return `The camp answers the new name in a low ripple of voices: "${newName}."`
      }

      // The speaker is whoever currently holds authority, so never hard-code a name here: leaders die and deputies rise.
      if (speaker.traits.compassion < 40) {
        return origin === 'kittypet'
          ? `${speaker.name} looks the newcomer over without warmth. "${newName}," comes the growl. "Soft paws harden or they leave. Earn the name."`
          : `${speaker.name} studies the newcomer without softening. "${newName}. You hunt for ThunderClan now. Do not make the Clan regret it."`
      }

      return origin === 'kittypet'
        ? `From the Highrock, ${speaker.name} speaks so the whole clearing can hear. "${newName}. Learn the forest well, and ThunderClan will call you kin."`
        : `${speaker.name} calls from the Highrock, voice carrying across the ravine. "${newName}. You came as a stranger. Stand with ThunderClan and let the forest know your scent belongs here."`
    },
    formatNewcomerRelationshipWelcome: (speakerLabel, formerName, newName, clanmateName) =>
      `${speakerLabel} welcomed ${formerName} as ${newName}, and ${clanmateName} stood witness in the clearing.`,
    formatNewcomerRelationshipWitness: (clanmateName, formerName, newName) =>
      `${clanmateName} saw ${formerName} receive the name ${newName} and stay with ThunderClan.`,
    describeAdmittedNewcomer: (cat, oldName, newName) => ({
      ageLabel: cat.ageLabel.includes('young') ? 'young ThunderClan warrior' : 'ThunderClan warrior',
      appearanceSummary: `${newName} is a ${cat.appearance.furColor} ThunderClan warrior with ${cat.appearance.markings}.`,
      story:
        cat.origin === 'kittypet'
          ? `${newName} was welcomed into ThunderClan after first arriving as ${oldName}, and now has to prove that soft-pawed curiosity can become true forest skill.`
          : `${newName} was welcomed into ThunderClan after first arriving as ${oldName}, and is learning what it means to stand with a Clan instead of merely surviving alone.`,
      backstoryAddition:
        cat.origin === 'kittypet'
          ? `When ThunderClan accepted ${oldName}, they gave them the warrior name ${newName}, trading a house-name for a promise to learn, hunt, and stand with the Clan.`
          : `When ThunderClan accepted ${oldName}, they gave them the warrior name ${newName}, marking the moment a drifting outsider was asked to stand and stay in the forest with the Clan.`,
      recentThought:
        cat.origin === 'kittypet'
          ? `${newName} is trying to live up to the name ThunderClan has trusted them with.`
          : `${newName} is still startled that ThunderClan has given them both shelter and a true Clan name.`,
    }),
    createNewbornAppearanceSummary: (primaryFurColor, secondaryMarkings) => `An unnamed ThunderClan kit with ${primaryFurColor} fur and hints of ${secondaryMarkings}.`,
    createNewbornStory: (motherName, fatherName) => `A newborn ThunderClan kit born to ${motherName}${fatherName ? ` and ${fatherName}` : ''}.`,
    createNewbornBackstory: (motherName, fatherName) => `This kit was born in ThunderClan's nursery to ${motherName}${fatherName ? ` and ${fatherName}` : ''}.`,
    createKitLifecycleText: (kitName, relationLine, role, moonAge) => {
      if (role === 'kit') {
        return {
          story: `${kitName} is a ThunderClan kit born${relationLine}.`,
          backstory: `${kitName} was born in ThunderClan's nursery${relationLine}.`,
          ageLabel: moonAge < 1 ? 'newborn kit' : moonAge < 3.5 ? 'young kit' : 'kit',
        }
      }

      if (role === 'apprentice') {
        return {
          story: `${kitName} is a ThunderClan apprentice learning the forest ways after being born${relationLine}.`,
          backstory: `${kitName} was born in ThunderClan and later received their apprentice name in a clan ceremony.`,
          ageLabel: moonAge < 8 ? 'young apprentice' : 'apprentice',
        }
      }

      return {
        story: `${kitName} is a ThunderClan warrior who was born${relationLine}.`,
        backstory: `${kitName} was born in ThunderClan, trained as an apprentice, and later received a warrior name in ceremony.`,
        ageLabel: moonAge < 18 ? 'young warrior' : 'warrior',
      }
    },
    createKitAppearanceSummary: (kitName, furColor, markings) => `${kitName} is a ${furColor} ThunderClan kit with ${markings}.`,
    createKitNamingThought: (kitName, source) =>
      source === 'manual'
        ? `${kitName} has just received a clan name in the nursery.`
        : `${kitName} has been given a ThunderClan name while the camp kept moving around the nursery.`,
    createWarriorCeremonyThought: (leaderName, catName) => `${leaderName} has spoken ${catName}'s warrior name before ThunderClan.`,
    createWarriorCeremonyMessage: (leaderName, catName) => `${leaderName} names ${catName} a ThunderClan warrior after their apprentice moons are complete.`,
    createLeaderSuccessionQueuedThought: (catName, previousLeaderName) => `${previousLeaderName}'s death has pushed ThunderClan's leadership toward ${catName}.`,
    createDeputySuccessionQueuedThought: (catName, leaderName) => `${leaderName} will soon place ThunderClan's deputy duties in ${catName}'s paws.`,
    createLeaderSuccessionCeremonyThought: (catName) => `${catName} now carries ThunderClan's leadership through the ravine camp.`,
    createDeputySuccessionCeremonyThought: (catName, leaderName) => `${leaderName} has placed ThunderClan's patrols and camp duties in ${catName}'s paws.`,
    createSettledInThought: (catName) => `${catName} has begun to feel like a true ThunderClan cat instead of a newcomer on sufferance.`,
    createSettledInAlert: (catName) => ({
      tone: 'story',
      kind: 'joining',
      title: `${catName} settles into ThunderClan`,
      message: `${catName} is no longer treated as a stranger at the camp edge and is starting to belong for real.`,
    }),
  },
  text: {
    describeFallenMarker: (marker) => `${marker.catName} is buried here in the quiet earth beyond camp, where ThunderClan remembers a life lost to ${marker.cause.replace('-', ' ')}.`,
    describePredatorRaid: (event) => {
      switch (event.kind) {
        case 'dog-raid':
          return 'A hostile dog has broken into the ravine camp. ThunderClan is holding the clearing and den mouths while the raid remains active.'
        case 'badger-raid':
          return 'A badger is tearing through camp. ThunderClan is forcing it away from the nursery and medicine den before more cats are hurt.'
        case 'rat-attack':
          return 'Rats are swarming through camp from every side. ThunderClan is fighting back to back until the pack breaks.'
        case 'fox-raid':
          return 'A fox is slipping along the bramble edge and testing the den line while ThunderClan closes the clearing.'
        default:
          return event.label
      }
    },
    describeUrgentCareReason: (cat) => {
      if (cat.condition.illnessType === 'greencough') {
        return 'is fighting greencough and needs the den close by'
      }
      if (cat.condition.illnessType === 'whitecough') {
        return 'shows whitecough signs from ravine damp'
      }
      if (cat.condition.illnessType === 'fever') {
        return 'has fever-hot wounds that need treatment'
      }
      if (cat.condition.injuryType) {
        return `is slowed by ${cat.condition.injuryType.replace('-', ' ')} and needs steady care`
      }
      if (cat.condition.exposure >= 44) {
        return 'is chilled and worn down by exposure'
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
      `${summary.sickCount}/${summary.totalLiving} ailing • ${summary.quarantinedCount} isolated • ${summary.untreatedCount} unseen • ${summary.injuredCount} injured`,
    formatCampRiskSummary: (risk, condition) => {
      const seasonLabel = `${risk.season.charAt(0).toUpperCase()}${risk.season.slice(1)}`
      return `${seasonLabel} forest damp x${risk.respiratoryRiskMultiplier.toFixed(2)} • Herbs ${condition.herbLow ? 'low' : 'steady'} • Moss ${condition.mossLow ? 'thin' : 'steady'}`
    },
    formatNoUrgentCareMessage: () => 'No urgent medicine cases are pressing on the den right now.',
    thunderstormThought: (catName) => `${catName} flattens their ears as thunder rolls through the ravine.`,
    landPreyStalkThought: (catName) => `${catName} pads low through leaf litter.`,
  },
  naming: {
    generatedNarrativeData: {
      outsider: {
        names: ['Yarrow', 'Flint', 'Furze', 'Juniper', 'Mallow', 'Tansy', 'Kestrel', 'Sedge'],
        ageLabels: ['young adult outsider', 'adult outsider', 'seasoned outsider'],
        arrivalSummaries: [
          'at the bramble entrance, watching the ravine as if weighing whether this camp can be trusted.',
          'with forest dirt in their coat and a careful eye on every way in and out of camp.',
          'near the camp edge, wary but stubborn enough to ask whether ThunderClan makes room for strays.',
        ],
        backstoryPast: [
          'has spent recent moons surviving in woodland edges and abandoned clearings without ever staying long.',
          'learned to sleep lightly, move often, and leave before trouble settled over a resting place.',
          'knows hunger, shifting borders, and the cost of trusting the wrong cats too quickly.',
        ],
        backstoryCatalysts: [
          'A harder stretch of travel finally made the order of a Clan camp worth the risk of asking.',
          'After one too many unsafe nights, the scent of a defended camp stopped sounding like a trap and started sounding like a chance.',
          'They came because drifting alone no longer felt like survival so much as delay.',
        ],
        backstoryHabits: [
          'They stay alert, memorize exits fast, and trust actions sooner than speeches.',
          'They know how to feed themself, but not yet how to belong anywhere on purpose.',
          'They have the habits of a drifter: light sleep, quick meals, and guarded hope.',
        ],
        backstoryGoals: [
          'ThunderClan interests them because shared rules sound steadier than another moon of solitary luck.',
          'They are looking for somewhere effort might finally add up to more than another narrow escape.',
          'If this camp can offer structure without cruelty, they are willing to learn how to stay.',
        ],
        thoughts: [
          'is listening for whether ThunderClan sounds like shelter or another temporary stop.',
          'is trying not to look desperate while waiting for an answer.',
          'keeps counting exits even while imagining what it would feel like to stay.',
        ],
        tendencies: ['sleeps lightly', 'prefers clear rules', 'guards hard-won trust carefully', 'would rather prove worth than ask twice'],
      },
      kittypet: {
        names: ['Milo', 'Tansy', 'Bramley', 'Jasper', 'Pip', 'Sorrel', 'Parsley', 'Teasel'],
        ageLabels: ['young adult kittypet', 'adult kittypet', 'soft-pawed kittypet'],
        arrivalSummaries: [
          'at the ravine entrance, startled by how different the forest feels from any Twoleg fence line.',
          'with brushed fur, uncertain paws, and the look of a cat trying to be brave in wild ground.',
          'near camp, curious and out of place in equal measure.',
        ],
        backstoryPast: [
          'grew up with easy meals, familiar routines, and very little practice surviving outdoors.',
          'knows warm shelter and predictable company much better than prey trails or border scent.',
          'was raised around comfort first and danger only from a distance.',
        ],
        backstoryCatalysts: [
          'Losing the certainty of home made the structure of Clan life feel more real than it used to.',
          'Curiosity carried them farther from Twoleg life than they expected, and pride kept them moving once they were there.',
          'They discovered freedom was rougher than the daydream, but more honest too.',
        ],
        backstoryHabits: [
          'They are sociable and eager, but weather, mud, and prey that fights back still unsettle them.',
          'They learn quickly when someone is patient, though nearly every wild skill is new.',
          'They are used to shared spaces and routine, not hunger or sleeping rough.',
        ],
        backstoryGoals: [
          'ThunderClan frightens them, but its routines feel more solid than the life they left behind.',
          'They want to belong somewhere that teaches them how to stay useful in the wild.',
          'They would rather learn the hard way than drift back to a life that already let them go.',
        ],
        thoughts: [
          'is trying not to show how unfamiliar the forest still feels.',
          'is wondering whether ThunderClan can teach them fast enough.',
          'is counting calm faces and hoping somebody sees effort instead of clumsiness.',
        ],
        tendencies: ['seeks company quickly', 'tries to be helpful', 'learns best from patient cats', 'watches skilled cats closely'],
      },
    },
    warriorNames: {
      genericPrefixes: THUNDER_GENERIC_PREFIXES,
      genericSuffixes: THUNDER_GENERIC_SUFFIXES,
      clanReadyKittypetPrefixes: ['Tansy', 'Bramley', 'Pip', 'Sorrel', 'Parsley', 'Teasel'],
      furColorPrefixes: {
        gray: ['Slate', 'Flint', 'Drizzle'],
        dark: ['Soot', 'Rook', 'Dusk'],
        brown: ['Acorn', 'Chestnut', 'Bark'],
        white: ['Chalk', 'Hoar', 'Thistledown'],
        gold: ['Tawny', 'Furze', 'Buttercup'],
      },
      patternPrefixes: {
        solid: ['Slate', 'Elm', 'Dusk'],
        'spotted-tabby': ['Fleck', 'Freckle', 'Pebble'],
        mottled: ['Mottle', 'Lichen', 'Bracket'],
        smoky: ['Soot', 'Haze', 'Drizzle'],
      },
      eyeColorPrefixes: {
        green: ['Ivy', 'Nettle', 'Linden'],
        blue: ['Harebell', 'Drizzle', 'Speedwell'],
        amber: ['Tawny', 'Furze', 'Resin'],
      },
      buildPrefixes: {
        broad: ['Elm', 'Hornbeam', 'Burdock'],
        steady: ['Alder', 'Wren', 'Beetle'],
        light: ['Siskin', 'Midge', 'Catkin'],
      },
      tailSuffixes: {
        sleek: ['step', 'bark', 'shade'],
        bushy: ['burr', 'thicket', 'bark'],
        plumed: ['plume', 'frond', 'sweep'],
      },
      buildSuffixes: {
        broad: ['root', 'bark', 'thicket'],
        steady: ['step', 'watch'],
        light: ['leap', 'skip', 'spring'],
      },
      boldSuffixes: ['leap', 'spring', 'burr'],
      patientSuffixes: ['watch', 'root', 'step'],
      playfulSuffixes: ['skip', 'spring', 'song'],
      socialSuffixes: ['song', 'shade', 'purr'],
    },
    // Swiftpaw is left out on purpose: he never received a warrior name in the books.
    canonWarriorNames: {
      Cinderpaw: 'Cinderpelt',
      Brackenpaw: 'Brackenfur',
      Cloudpaw: 'Cloudtail',
      Fernpaw: 'Ferncloud',
    },
    createGeneratedEventCanonNote: (origin) => ({
      source: 'Generated ThunderClan event',
      confidence: 'inference',
      note:
        origin === 'kittypet'
          ? 'A procedurally generated kittypet arrival created by the ThunderClan event system, not a named book character.'
          : 'A procedurally generated outsider visitor created by the ThunderClan event system, not a named book character.',
    }),
    generatedBirthCanonNote: {
      source: 'Generated ThunderClan birth',
      confidence: 'inference',
      note: 'A gameplay-generated ThunderClan kit born during the simulation, not a book-canon profile.',
    },
  },
}