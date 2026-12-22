import { createHerbInventory } from '../herbs'
import type { ClanContentProvider, WorldEventDefinition } from './contract'

// Generated names are built as prefix + suffix. Every prefix below is a marsh /
// pine-forest word that no named book cat of the forest Clans uses, so no
// combination can reproduce a book cat's name (the old pools could produce
// e.g. Cinder+pelt, Ash+fur, Adder+fang, Thorn+claw). Suffixes are limited to
// ones the shared lifecycle code recognises, so later apprentice / leader
// renames keep working.
const SHADOW_GENERIC_PREFIXES = ['Bog', 'Mire', 'Peat', 'Murk', 'Gloom', 'Fen', 'Tarn', 'Rook', 'Sloe', 'Hemlock', 'Pitch', 'Quag'] as const
const SHADOW_GENERIC_SUFFIXES = ['fang', 'shadow', 'claw', 'step', 'watch', 'fur', 'pelt', 'nose', 'tail', 'leap'] as const

const shadowClanEventDefinitions: readonly WorldEventDefinition[] = [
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
  { kind: 'infected-wound-fever', label: 'Rat-bite Fever', weight: 8, severity: 'moderate', durationMs: 54_000 },
  { kind: 'fox-raid', label: 'Fox in Camp', weight: 14, severity: 'moderate', durationMs: 24_000 },
  { kind: 'badger-raid', label: 'Badger Raid', weight: 5, severity: 'severe', durationMs: 30_000 },
  { kind: 'dog-raid', label: 'Dog Raid', weight: 4, severity: 'severe', durationMs: 27_000 },
  { kind: 'rat-attack', label: 'Carrionplace Rats', weight: 14, severity: 'severe', durationMs: 26_000 },
  { kind: 'outsider-visit', label: 'Outsider Visit', weight: 18, severity: 'minor', durationMs: 52_000 },
  { kind: 'kittypet-join', label: 'Kittypet Arrival', weight: 7, severity: 'minor', durationMs: 8_000 },
]

export const shadowClanContent: ClanContentProvider = {
  clanId: 'shadow',
  clanName: 'ShadowClan',
  prey: {
    supportedKinds: ['frog', 'lizard', 'mouse', 'shrew', 'bird', 'rat'],
    describePrey: (prey) => {
      switch (prey.kind) {
        case 'rat':
          return 'A heavy rat grown bold on Twoleg rubbish. It will turn and bite, and its bites go bad.'
        case 'frog':
          return prey.label.includes('Toad') ? 'A squat marsh toad, slower than a frog and much worse to taste.' : 'A marsh frog that springs for reeds and black water the moment a hunter commits too early.'
        case 'lizard':
          return 'A quick lizard that trusts warm stone, cracked bark, and sudden stillness to vanish from sight.'
        case 'mouse':
          return 'A dark little mouse that hugs pine roots and marsh grass when danger presses in.'
        case 'shrew':
          return 'A sharp-nosed shrew that works the wet needle litter and bolts for the nearest tussock.'
        case 'bird':
          return `A ${prey.label.toLowerCase()} picking over the wet ground, quick to lift off if a shadow moves wrong.`
        default:
          return `${prey.label} is prey ShadowClan can track through pine-dark cover.`
      }
    },
    behaviorByKind: {
      frog: { idleSpeed: 0.72, fleeSpeed: 2.45, alertRadius: 4.6, idleRadius: 0.6, maxRadius: 3.1, zigZag: 0.46 },
      lizard: { idleSpeed: 0.88, fleeSpeed: 2.9, alertRadius: 4.5, idleRadius: 0.48, maxRadius: 3.1, zigZag: 0.34 },
      mouse: { idleSpeed: 0.86, fleeSpeed: 3.05, alertRadius: 5, idleRadius: 0.52, maxRadius: 3.3, zigZag: 0.42 },
      shrew: { idleSpeed: 0.8, fleeSpeed: 2.8, alertRadius: 4.4, idleRadius: 0.46, maxRadius: 2.9, zigZag: 0.5 },
      rat: { idleSpeed: 0.92, fleeSpeed: 2.9, alertRadius: 4.6, idleRadius: 0.5, maxRadius: 1.9, zigZag: 0.36 },
      bird: { idleSpeed: 0.7, fleeSpeed: 3.3, alertRadius: 5.6, idleRadius: 0.6, maxRadius: 3.4, zigZag: 0.24 },
    },
    actions: [
      {
        id: 'shadow-hunt-frog',
        preyKind: 'frog',
        label: 'Pounce Frog',
        huntType: 'land',
        durationMs: 3900,
        cooldownMs: 8800,
        summary: 'slides through marsh cover and bursts after a frog',
        reason: (cat) => `${cat.name} wants to pin a frog before it reaches deeper mud or water.`,
        fatigueLimit: 86,
        hungerWeight: 0.58,
        hunterBiasWeight: 0.28,
        scoreBonus: 7,
        traitWeights: [{ trait: 'patience', weight: 0.08 }],
      },
      {
        id: 'shadow-hunt-lizard',
        preyKind: 'lizard',
        label: 'Snap Lizard',
        huntType: 'land',
        durationMs: 3700,
        cooldownMs: 8400,
        summary: 'holds still by warm stone and snaps for a lizard',
        reason: (cat) => `${cat.name} wants to catch a lizard in one clean burst.`,
        fatigueLimit: 87,
        hungerWeight: 0.56,
        hunterBiasWeight: 0.24,
        scoreBonus: 6,
        traitWeights: [{ trait: 'playfulness', weight: 0.06 }],
      },
      {
        id: 'shadow-hunt-mouse',
        preyKind: 'mouse',
        label: 'Hunt Mouse',
        huntType: 'land',
        durationMs: 3800,
        cooldownMs: 8600,
        summary: 'threads low through pine-shadowed cover after a mouse',
        reason: (cat) => `${cat.name} wants to catch a mouse without wasting movement.`,
        fatigueLimit: 87,
        hungerWeight: 0.56,
        hunterBiasWeight: 0.28,
        scoreBonus: 6,
        traitWeights: [{ trait: 'aggression', weight: 0.08 }],
      },
      {
        id: 'shadow-hunt-shrew',
        preyKind: 'shrew',
        label: 'Hunt Shrew',
        huntType: 'land',
        durationMs: 3700,
        cooldownMs: 8400,
        summary: 'noses along the wet needle litter and drops on a shrew',
        reason: (cat) => `${cat.name} has picked up a shrew rustling under the needles.`,
        fatigueLimit: 87,
        hungerWeight: 0.57,
        hunterBiasWeight: 0.28,
        scoreBonus: 7,
        traitWeights: [{ trait: 'patience', weight: 0.06 }],
      },
      {
        id: 'shadow-stalk-bird',
        preyKind: 'bird',
        label: 'Stalk Bird',
        huntType: 'land',
        durationMs: 4100,
        cooldownMs: 9600,
        summary: 'creeps belly-low through the shadows toward a feeding bird',
        reason: (cat) => `${cat.name} thinks a bird on the ground is worth a long, slow stalk.`,
        fatigueLimit: 84,
        hungerWeight: 0.52,
        hunterBiasWeight: 0.3,
        scoreBonus: 4,
        traitWeights: [{ trait: 'patience', weight: 0.1 }],
      },
      {
        // Rats are a last resort: a low base score and a steep hunger weight mean
        // cats mostly go to the rubbish heaps when they are properly hungry.
        id: 'shadow-hunt-rat',
        preyKind: 'rat',
        label: 'Hunt Rat',
        huntType: 'land',
        durationMs: 4300,
        cooldownMs: 12_000,
        summary: 'stalks a rat along the edge of the rubbish heaps',
        reason: (cat) => `${cat.name} is hungry enough to risk a rat from Carrionplace.`,
        fatigueLimit: 74,
        hungerWeight: 0.68,
        hunterBiasWeight: 0.26,
        scoreBonus: 0,
        traitWeights: [{ trait: 'boldness', weight: 0.1 }],
      },
    ],
    landHuntProfiles: {
      'shadow-hunt-frog': {
        preyKind: 'frog',
        stalkDistance: 2,
        coilDistance: 6.3,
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
        successHungryDelta: { hunger: -92, fatigue: 10, boredom: -10, stress: -3 },
        successCarryDelta: { fatigue: 9, boredom: -10, stress: -1 },
        successThought: 'pins the frog in the mud before it can spring clear.',
        chaseSuccessThought: 'runs the frog down after a hard burst through marsh cover.',
        startledThought: 'shows too soon and sends the frog splashing away.',
        missedThought: 'snaps at the frog and has to keep after it.',
        giveUpThought: 'lets the frog vanish back into wet cover.',
        successSkillGain: 1.55,
        failureSkillGain: 0.64,
      },
      'shadow-hunt-lizard': {
        preyKind: 'lizard',
        stalkDistance: 1.9,
        coilDistance: 5.9,
        coilDurationMs: 350,
        pounceDurationMs: 490,
        chaseCatchIntervalMs: 700,
        chaseCatchDistance: 0.98,
        approachSpeedScale: 1,
        stalkSpeedScale: 0.52,
        pounceSpeedScale: 1.88,
        chaseSpeedScale: 1.34,
        startleSpookDistance: 2.5,
        missSpookDistance: 1.8,
        respawnMs: 28_000,
        successHungryDelta: { hunger: -90, fatigue: 9, boredom: -9, stress: -3 },
        successCarryDelta: { fatigue: 8, boredom: -10, stress: -1 },
        successThought: 'snatches the lizard off the stone in one clean motion.',
        chaseSuccessThought: 'cuts the lizard off and finally pins it between root and stone.',
        startledThought: 'lets a claw scrape stone and sends the lizard streaking away.',
        missedThought: 'snaps too late and has to keep after the lizard.',
        giveUpThought: 'abandons the lizard when it vanishes into cracked cover.',
        successSkillGain: 1.5,
        failureSkillGain: 0.62,
      },
      'shadow-hunt-mouse': {
        preyKind: 'mouse',
        stalkDistance: 2,
        coilDistance: 6.1,
        coilDurationMs: 370,
        pounceDurationMs: 510,
        chaseCatchIntervalMs: 720,
        chaseCatchDistance: 1,
        approachSpeedScale: 0.98,
        stalkSpeedScale: 0.5,
        pounceSpeedScale: 1.92,
        chaseSpeedScale: 1.32,
        startleSpookDistance: 2.6,
        missSpookDistance: 1.8,
        respawnMs: 29_000,
        successHungryDelta: { hunger: -92, fatigue: 8, boredom: -10, stress: -3 },
        successCarryDelta: { fatigue: 8, boredom: -10, stress: -1 },
        successThought: 'pins the mouse cleanly in the pine shade.',
        chaseSuccessThought: 'cuts the mouse off through roots and marsh grass.',
        startledThought: 'breaks cover too early and sends the mouse streaking away.',
        missedThought: 'misses the mouse by a whisker and lunges after it.',
        giveUpThought: 'lets the mouse vanish under pine roots and wet grass.',
        successSkillGain: 1.52,
        failureSkillGain: 0.62,
      },
      'shadow-hunt-shrew': {
        preyKind: 'shrew',
        stalkDistance: 1.9,
        coilDistance: 5.8,
        coilDurationMs: 360,
        pounceDurationMs: 500,
        chaseCatchIntervalMs: 700,
        chaseCatchDistance: 1,
        approachSpeedScale: 0.98,
        stalkSpeedScale: 0.5,
        pounceSpeedScale: 1.9,
        chaseSpeedScale: 1.34,
        startleSpookDistance: 2.4,
        missSpookDistance: 1.7,
        respawnMs: 27_000,
        successHungryDelta: { hunger: -84, fatigue: 8, boredom: -9, stress: -3 },
        successCarryDelta: { fatigue: 7, boredom: -9, stress: -1 },
        successThought: 'drops on the shrew before it can reach its tussock.',
        chaseSuccessThought: 'heads the shrew off at the roots and pins it.',
        startledThought: 'squelches a paw in the mud and the shrew is gone.',
        missedThought: 'lands a whisker short and scrambles after the shrew.',
        giveUpThought: 'loses the shrew somewhere under the needle litter.',
        successSkillGain: 1.48,
        failureSkillGain: 0.6,
      },
      'shadow-hunt-rat': {
        preyKind: 'rat',
        stalkDistance: 2.2,
        coilDistance: 6.2,
        coilDurationMs: 420,
        pounceDurationMs: 520,
        chaseCatchIntervalMs: 780,
        chaseCatchDistance: 0.96,
        approachSpeedScale: 0.94,
        stalkSpeedScale: 0.46,
        pounceSpeedScale: 1.9,
        chaseSpeedScale: 1.28,
        startleSpookDistance: 2.4,
        missSpookDistance: 1.8,
        respawnMs: 36_000,
        successHungryDelta: { hunger: -98, fatigue: 13, boredom: -12, stress: 2 },
        successCarryDelta: { fatigue: 12, boredom: -12, stress: 2 },
        successThought: 'bites down behind the rat’s head before it can twist round.',
        chaseSuccessThought: 'corners the rat against the fence and finishes it quickly.',
        startledThought: 'rattles a piece of rubbish and the rat is gone.',
        missedThought: 'jerks back from a flash of yellow teeth and goes in again.',
        giveUpThought: 'hears more rats moving inside the heap and backs away.',
        successSkillGain: 1.8,
        failureSkillGain: 0.72,
      },
      'shadow-stalk-bird': {
        preyKind: 'bird',
        stalkDistance: 2.4,
        coilDistance: 6.8,
        coilDurationMs: 430,
        pounceDurationMs: 540,
        chaseCatchIntervalMs: 760,
        chaseCatchDistance: 0.95,
        approachSpeedScale: 0.92,
        stalkSpeedScale: 0.44,
        pounceSpeedScale: 2.0,
        chaseSpeedScale: 1.26,
        startleSpookDistance: 3.1,
        missSpookDistance: 2.2,
        respawnMs: 34_000,
        successHungryDelta: { hunger: -96, fatigue: 10, boredom: -12, stress: -4 },
        successCarryDelta: { fatigue: 9, boredom: -12, stress: -2 },
        successThought: 'springs out of the shadows and brings the bird down mid-flutter.',
        chaseSuccessThought: 'snags the bird out of the air on a second leap.',
        startledThought: 'moves a heartbeat too soon and the bird clatters up into the pines.',
        missedThought: 'gets a mouthful of feathers and lunges again.',
        giveUpThought: 'watches the bird settle on a branch far out of reach.',
        successSkillGain: 1.7,
        failureSkillGain: 0.7,
      },
    },
  },
  actionText: {
    patrolRouteLabels: ['pine border', 'marsh edge', 'Thunderpath scent line', 'path back to the hollow'],
    watchCampSummary: 'sits quietly and watches Clanmates and the pine-dark camp edge',
    paceSummary: 'paces a short line through pine needles and marsh scent',
    selfGroomSummary: 'smooths damp pine-needle grit from their fur and settles their temper',
    drinkWaterSummary: 'drinks from the marsh pool in quick careful laps',
    drinkWaterReason: (cat) => `${cat.name} is thirsty and heads for the nearest safe water.`,
    fishFromBankSummary: 'crouches by the dark water watching for frogs, paws kept dry',
    fishFromBankReason: (cat) => `${cat.name} wants to watch the pool margin for frogs.`,
    relaxLabel: 'Settle Here',
    relaxSummary: (targetLabel) => `settles near ${targetLabel ?? 'the pine edge'} and lets the camp quiet harden around them`,
    relaxReason: (cat) => `${cat.name} wants a place to think without interruption.`,
    refreshHomeNestSummary: 'pulls together moss and dry reeds for a home nest',
    refreshHomeNestReason: (cat) => `${cat.name} wants their nest dry, ordered, and ready.`,
    gatherMossSummary: 'works moss and dry bedding loose for nests and medicine',
    gatherMossReason: (cat) => `${cat.name} wants to keep ShadowClan bedding usable despite the damp.`,
    gatherHerbReason: (cat, herbLabel) =>
      herbLabel ? `${cat.name} heads out to gather ${herbLabel} before the marsh spoils the patch.` : `${cat.name} checks the herb patch.`,
    gatheredHerbThought: (cat, herbLabel) => `${cat.name} gathers ${herbLabel} for the medicine den stores.`,
    missedHerbGatherThought: (cat, herbLabel) => `${cat.name} reaches the ${herbLabel} patch too late to gather anything useful.`,
    patchRegrowingThought: (cat, herbLabel) => `${cat.name} finds the ${herbLabel} patch still growing back.`,
    practicePounceSummary: 'tests sharp footwork, short bursts, and hard turns in the needle hollow',
    sunOnStoneSummary: 'stretches across the rare dry stone and lets the damp leave their fur',
    sunOnStoneReason: (cat) => `${cat.name} wants warmth, dryness, and a view of who comes and goes.`,
    scentMarkLabel: 'Scent-mark Pines',
    scentMarkSummary: 'refreshes ShadowClan scent along the dark camp edge',
    scentMarkReason: (cat) => `${cat.name} wants to reaffirm ShadowClan ground.`,
  },
  herbs: {
    initialStores: createHerbInventory({
      dock: 2,
      horsetail: 2,
      comfrey: 2,
      nettle: 1,
      'burdock-root': 2,
      cobweb: 2,
    }),
  },
  events: {
    definitions: shadowClanEventDefinitions,
    testModeEventDescriptors: shadowClanEventDefinitions.map(({ kind, label, severity }) => ({ kind, label, severity })),
    createJoinDecisionAlert: (kind, newcomerName) => ({
      tone: 'warning',
      kind: 'joining',
      title: `${newcomerName ?? 'The newcomer'} asks to join ShadowClan`,
      message:
        kind === 'outsider-visit'
          ? 'They want to stay with ShadowClan. Accept them into the Clan or deny them before the camp decides on its own.'
          : 'They want to leave kittypet life behind and stay with ShadowClan. Accept them into the Clan or deny them before the camp decides on its own.',
    }),
    createStartAlert: (event, visitor) => {
      switch (event.kind) {
        case 'thunderstorm':
          return {
            tone: 'warning',
            kind: 'weather',
            title: 'Storm rain hammers the marsh',
            message: 'Cold rain lashes across camp. Cats caught outside will grow stressed and chilled until the storm passes.',
          }
        case 'whitecough-outbreak':
          return {
            tone: 'warning',
            kind: 'illness',
            title: 'Whitecough spreads through camp',
            message: 'A rough cough passes from nest to nest in the damp, and the medicine den pushes ShadowClan toward rest before it deepens.',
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
            message: 'Bites and scratches from the rubbish heaps begin to burn. The medicine den needs burdock root and has too little time for every cat who needs help.',
          }
        case 'badger-raid':
          return {
            tone: 'critical',
            kind: 'predator',
            title: 'A badger crashes into camp',
            message: 'ShadowClan surges to defend the camp. Cats may be badly injured in the fight.',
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
            title: 'Carrionplace rats pour into camp',
            message: 'A pack has followed the scent of prey from the rubbish heaps and is coming through the brambles. Keep together: rat bites fester, and wounds will need burdock root.',
          }
        case 'fox-raid':
          return {
            tone: 'warning',
            kind: 'predator',
            title: 'A fox noses into camp',
            message: 'ShadowClan rushes together to drive it back before it reaches the nests.',
          }
        case 'outsider-visit':
          return {
            tone: 'story',
            kind: 'visitor',
            title: `${visitor?.name ?? 'An outsider'} waits in the pines`,
            message: 'An unfamiliar cat lingers at the dark edge of camp, wary enough to look ready to bolt at the first wrong move.',
          }
        case 'kittypet-join':
          return {
            tone: 'warning',
            kind: 'joining',
            title: `${visitor?.name ?? 'A kittypet'} strays near camp`,
            message: 'A housecat hovers near the pine-dark edge, out of place and sharp with nerves.',
          }
      }
    },
    createResolutionAlert: (event, resolvedVisitor, admissionRecord) => {
      switch (event.kind) {
        case 'thunderstorm':
          return { tone: 'story', kind: 'weather', title: 'The storm rain moves on', message: 'The worst of the rain passes, leaving ShadowClan cold but breathing easier again.' }
        case 'whitecough-outbreak':
          return { tone: 'story', kind: 'illness', title: 'The coughing finally eases', message: 'Whitecough loosens its hold as the nests dry out and treatment starts to work.' }
        case 'greencough-wave':
          return { tone: 'story', kind: 'illness', title: 'The greencough crisis breaks', message: 'The sharpest edge of the sickness passes, leaving ShadowClan worn but still standing.' }
        case 'infected-wound-fever':
          return { tone: 'story', kind: 'illness', title: 'The fever leaves the wounds', message: 'Clean dressings and stubborn rest finally draw the heat out of the camp\'s worst injuries.' }
        case 'outsider-visit': {
          const visitor = resolvedVisitor?.name ?? 'The outsider'
          if (event.joinDecision === 'accept') {
            const newName = admissionRecord?.newName ?? resolvedVisitor?.name ?? 'their new Clanmate'
            const opening = event.joinDecisionAutoResolved
              ? `After the camp hesitates too long, ShadowClan finally chooses for the outsider and gives them the name ${newName}.`
              : `ShadowClan accepts the outsider and gives them the name ${newName}.`
            return {
              tone: 'story',
              kind: 'joining',
              title: `${visitor} is welcomed into ShadowClan`,
              message: admissionRecord?.ceremonyLine ? `${opening} ${admissionRecord.ceremonyLine}` : opening,
            }
          }

          if (event.joinDecision === 'deny') {
            return {
              tone: 'story',
              kind: 'joining',
              title: `${visitor} is turned away`,
              message: event.joinDecisionAutoResolved
                ? 'When no one answers in time, the outsider is denied a place and slips back into the marsh dark.'
                : 'ShadowClan denies the outsider\'s request, and they retreat into the pines again.',
            }
          }

          return {
            tone: 'story',
            kind: 'visitor',
            title: `${visitor} leaves the camp edge`,
            message: 'The unfamiliar scent thins out into marsh air after a wary visit.',
          }
        }
        case 'kittypet-join': {
          const kittypet = resolvedVisitor?.name ?? 'The newcomer'
          if (event.joinDecision === 'accept') {
            const newName = admissionRecord?.newName ?? resolvedVisitor?.name ?? 'their new Clanmate'
            const opening = event.joinDecisionAutoResolved
              ? `After the camp hesitates too long, ShadowClan finally chooses for the kittypet and gives them the name ${newName}.`
              : `ShadowClan accepts the kittypet and gives them the name ${newName}.`
            return {
              tone: 'story',
              kind: 'joining',
              title: `${kittypet} is welcomed into ShadowClan`,
              message: admissionRecord?.ceremonyLine ? `${opening} ${admissionRecord.ceremonyLine}` : opening,
            }
          }

          if (event.joinDecision === 'deny') {
            return {
              tone: 'story',
              kind: 'joining',
              title: `${kittypet} is sent away`,
              message: event.joinDecisionAutoResolved
                ? 'When the camp waits too long to answer, the kittypet turns away without a place among ShadowClan.'
                : 'ShadowClan denies the kittypet\'s request, and the housecat slips back out of the pines.',
            }
          }

          return {
            tone: 'story',
            kind: 'joining',
            title: `${kittypet} remains with ShadowClan`,
            message: 'The newcomer stays in camp and begins learning the hard rhythm of ShadowClan life.',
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
      message: `${previousLeaderName}'s death leaves ShadowClan without its leading voice, and ${newLeaderName} must hold the camp together through the pine-dark strain.`,
    }),
    createDeputySuccessionQueuedAlert: (newDeputyName, leaderName) => ({
      tone: 'story',
      kind: 'succession',
      title: `${newDeputyName} is chosen as deputy`,
      message: `${leaderName} marks ${newDeputyName} as the cat who will keep ShadowClan's patrols and camp duties hard and orderly.`,
    }),
    createAuthorityVacancyAlert: (role) => {
      if (role === 'leader') {
        return {
          tone: 'critical',
          kind: 'succession',
          title: 'ShadowClan has no leader',
          message: 'ShadowClan is leaderless, and the camp needs a hard voice in place before doubt turns dangerous.',
        }
      }

      if (role === 'deputy') {
        return {
          tone: 'critical',
          kind: 'succession',
          title: 'ShadowClan has no deputy',
          message: 'ShadowClan stands without a deputy to keep patrols, den work, and the camp edge under control.',
        }
      }

      return {
        tone: 'warning',
        kind: 'succession',
        title: 'ShadowClan has no medicine cat',
        message: 'ShadowClan has lost the cat who keeps herbs and treatment in order. Every cough and wound will weigh heavier until another cat takes up that work.',
      }
    },
    createLeaderSuccessionCeremonyAlert: (newLeaderName) => ({
      tone: 'story',
      kind: 'succession',
      title: `${newLeaderName} rises to leadership`,
      message: `${newLeaderName} now stands as leader of ShadowClan, carrying the Clan through loss without letting it bend.`,
    }),
    createDeputySuccessionCeremonyAlert: (newDeputyName, leaderName) => ({
      tone: 'story',
      kind: 'succession',
      title: `${newDeputyName} becomes deputy`,
      message: `${leaderName} names ${newDeputyName} deputy of ShadowClan and places camp discipline in their paws.`,
    }),
    createHerbLowAlert: (herbCount) => ({
      tone: 'warning',
      kind: 'survival',
      title: "ShadowClan's herb stores are running low",
      message: `ShadowClan is down to ${herbCount} herb bundle${herbCount === 1 ? '' : 's'}. The medicine den will have little slack if more cats sicken.`,
    }),
    createMossLowAlert: (mossCount) => ({
      tone: 'warning',
      kind: 'survival',
      title: "ShadowClan's moss bedding is running thin",
      message: `ShadowClan has only ${mossCount} moss bundle${mossCount === 1 ? '' : 's'} left for nests and treatment bedding.`,
    }),
    predatorRaidInjuryThought: (catName, eventLabel) => `${catName} is hurt after helping drive off ${eventLabel.toLowerCase()}.`,
    predatorRaidDefenseThought: (catName, eventLabel) => `${catName} helped drive off ${eventLabel.toLowerCase()} from camp.`,
    predatorRaidDeathThought: (catName, eventLabel) => `${catName} falls defending ShadowClan from ${eventLabel.toLowerCase()}.`,
    predatorRaidResolutionTitle: (eventLabel) => `${eventLabel} driven off`,
    predatorRaidResolutionMessage: (fallenCount, injuredCount) =>
      fallenCount > 0
        ? `${fallenCount} cat${fallenCount === 1 ? '' : 's'} died defending camp. ${injuredCount} more were hurt.`
        : injuredCount > 0
          ? `ShadowClan drove the intruder away, but ${injuredCount} cat${injuredCount === 1 ? ' was' : 's were'} hurt.`
          : 'ShadowClan drove the intruder back before any cat was seriously hurt.',
    starvationDeathThought: (catName) => `${catName} weakens from starvation and is mourned by ShadowClan.`,
    dehydrationDeathThought: (catName) => `${catName} succumbs to thirst and is mourned by ShadowClan.`,
    drownedDeathThought: (catName) => `${catName} slips beneath dark water and is mourned by ShadowClan.`,
  },
  narrative: {
    createNewcomerCeremonyLine: (speaker, origin, newName) => {
      if (!speaker) {
        return `The camp answers the new name in a low ripple of voices: "${newName}."`
      }

      const voice = speaker.sex === 'female' ? 'she' : 'he'
      if (speaker.role === 'deputy') {
        return origin === 'kittypet'
          ? `${speaker.name} looks the newcomer over, whisker to tail. "${newName}," ${voice} says. "You will be cold, wet and tired here. You will also never hunt alone again."`
          : `${speaker.name} does not blink. "${newName}," ${voice} says. "The name is given. The trust you will have to earn on patrol."`
      }

      if (speaker.role === 'leader') {
        return origin === 'kittypet'
          ? `${speaker.name} dips ${voice === 'she' ? 'her' : 'his'} head once from the Clanrock. "${newName}," ${voice} says. "ShadowClan is no soft nest. Learn the marsh quickly and it will feed you."`
          : `${speaker.name}'s voice is rough but steady. "${newName}," ${voice} says. "You came out of the dark alone. From tonight you walk it with ShadowClan."`
      }

      return `${speaker.name} speaks for the Clan: "${newName}. Hunt well, and keep to the shadows."`
    },
    formatNewcomerRelationshipWelcome: (speakerLabel, formerName, newName, clanmateName) =>
      `${speakerLabel} welcomed ${formerName} as ${newName}, and ${clanmateName} watched the naming in silence.`,
    formatNewcomerRelationshipWitness: (clanmateName, formerName, newName) =>
      `${clanmateName} saw ${formerName} receive the name ${newName} and stay with ShadowClan.`,
    describeAdmittedNewcomer: (cat, oldName, newName) => ({
      ageLabel: cat.ageLabel.includes('young') ? 'young ShadowClan warrior' : 'ShadowClan warrior',
      appearanceSummary: `${newName} is a ${cat.appearance.furColor} ShadowClan warrior with ${cat.appearance.markings}.`,
      story:
        cat.origin === 'kittypet'
          ? `${newName} was welcomed into ShadowClan after first arriving as ${oldName}, and now has to prove that softness can harden into true Clan use.`
          : `${newName} was welcomed into ShadowClan after first arriving as ${oldName}, and is learning what it means to be trusted in a Clan that does not give trust lightly.`,
      backstoryAddition:
        cat.origin === 'kittypet'
          ? `When ShadowClan accepted ${oldName}, they gave them the warrior name ${newName}, trading a house-name for the chance to earn a place among harsher cats.`
          : `When ShadowClan accepted ${oldName}, they gave them the warrior name ${newName}, marking the moment a wandering cat was told to stay and prove themself.`,
      recentThought:
        cat.origin === 'kittypet'
          ? `${newName} is trying to live up to the name ShadowClan has put on them.`
          : `${newName} still expects suspicion, even now that ShadowClan has given them a true Clan name.`,
    }),
    createNewbornAppearanceSummary: (primaryFurColor, secondaryMarkings) => `An unnamed ShadowClan kit with ${primaryFurColor} fur and hints of ${secondaryMarkings}.`,
    createNewbornStory: (motherName, fatherName) => `A newborn ShadowClan kit born to ${motherName}${fatherName ? ` and ${fatherName}` : ''}.`,
    createNewbornBackstory: (motherName, fatherName) => `This kit was born in ShadowClan's nursery to ${motherName}${fatherName ? ` and ${fatherName}` : ''}.`,
    createKitLifecycleText: (kitName, relationLine, role, moonAge) => {
      if (role === 'kit') {
        return {
          story: `${kitName} is a ShadowClan kit born${relationLine}.`,
          backstory: `${kitName} was born in ShadowClan's nursery${relationLine}.`,
          ageLabel: moonAge < 1 ? 'newborn kit' : moonAge < 3.5 ? 'young kit' : 'kit',
        }
      }

      if (role === 'apprentice') {
        return {
          story: `${kitName} is a ShadowClan apprentice learning the marsh ways after being born${relationLine}.`,
          backstory: `${kitName} was born in ShadowClan and later received their apprentice name in a clan ceremony.`,
          ageLabel: moonAge < 8 ? 'young apprentice' : 'apprentice',
        }
      }

      return {
        story: `${kitName} is a ShadowClan warrior who was born${relationLine}.`,
        backstory: `${kitName} was born in ShadowClan, trained as an apprentice, and later received a warrior name in ceremony.`,
        ageLabel: moonAge < 18 ? 'young warrior' : 'warrior',
      }
    },
    createKitAppearanceSummary: (kitName, furColor, markings) => `${kitName} is a ${furColor} ShadowClan kit with ${markings}.`,
    createKitNamingThought: (kitName, source) =>
      source === 'manual'
        ? `${kitName} has just received a clan name in the nursery.`
        : `${kitName} has been given a ShadowClan name while the camp kept moving around the nursery.`,
    createWarriorCeremonyThought: (leaderName, catName) => `${leaderName} has spoken ${catName}'s warrior name before ShadowClan.`,
    createWarriorCeremonyMessage: (leaderName, catName) => `${leaderName} names ${catName} a ShadowClan warrior after their apprentice moons are complete.`,
    createLeaderSuccessionQueuedThought: (catName, previousLeaderName) => `${previousLeaderName}'s death has forced ShadowClan's leadership toward ${catName}.`,
    createDeputySuccessionQueuedThought: (catName, leaderName) => `${leaderName} will soon place ShadowClan's deputy duties in ${catName}'s paws.`,
    createLeaderSuccessionCeremonyThought: (catName) => `${catName} now carries ShadowClan's leadership without room for hesitation.`,
    createDeputySuccessionCeremonyThought: (catName, leaderName) => `${leaderName} has placed ShadowClan's patrols and camp duties in ${catName}'s paws.`,
    createSettledInThought: (catName) => `${catName} has begun to feel like a true ShadowClan cat instead of a stranger merely being tolerated.`,
    createSettledInAlert: (catName) => ({
      tone: 'story',
      kind: 'joining',
      title: `${catName} settles into ShadowClan`,
      message: `${catName} is no longer treated as a stranger at the pine-dark edge and is starting to belong for real.`,
    }),
  },
  text: {
    describeFallenMarker: (marker) => `${marker.catName}'s memorial cairn marks where ShadowClan remembers a life lost to ${marker.cause.replace('-', ' ')}.`,
    describePredatorRaid: (event) => {
      switch (event.kind) {
        case 'dog-raid':
          return 'A hostile dog has burst into camp. ShadowClan is collapsing on it through pine-dark cover to keep it from the nests.'
        case 'badger-raid':
          return 'A badger is tearing through camp. ShadowClan is forcing it away from the den line before the marsh dark turns worse.'
        case 'rat-attack':
          return 'Rats from the rubbish heaps are swarming between the dens. ShadowClan is fighting back to back until the pack breaks and runs for Carrionplace.'
        case 'fox-raid':
          return 'A fox is moving through dark cover and testing the den mouths while ShadowClan closes in.'
        default:
          return event.label
      }
    },
    describeUrgentCareReason: (cat) => {
      if (cat.condition.illnessType === 'greencough') {
        return 'is fighting greencough and needs the den watched closely'
      }
      if (cat.condition.illnessType === 'whitecough') {
        return 'shows whitecough signs from marsh-cold damp'
      }
      if (cat.condition.illnessType === 'fever') {
        return 'has fever-hot wounds that need hard attention'
      }
      if (cat.condition.injuryType) {
        return `is slowed by ${cat.condition.injuryType.replace('-', ' ')} and needs close tending`
      }
      if (cat.condition.exposure >= 44) {
        return 'is chilled through and wearing down in the cold'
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
      `${summary.sickCount}/${summary.totalLiving} ailing • ${summary.quarantinedCount} isolated • ${summary.untreatedCount} untreated • ${summary.injuredCount} injured`,
    formatCampRiskSummary: (risk, condition) => {
      const seasonLabel = `${risk.season.charAt(0).toUpperCase()}${risk.season.slice(1)}`
      return `${seasonLabel} marsh chill x${risk.respiratoryRiskMultiplier.toFixed(2)} • Herbs ${condition.herbLow ? 'low' : 'steady'} • Moss ${condition.mossLow ? 'thin' : 'steady'}`
    },
    formatNoUrgentCareMessage: () => 'No urgent medicine cases are pressing at the den right now.',
    thunderstormThought: (catName) => `${catName} flattens their ears as storm rain hammers the pines.`,
    landPreyStalkThought: (catName) => `${catName} creeps low through pine-dark cover.`,
  },
  naming: {
    generatedNarrativeData: {
      outsider: {
        // Loner names double as warrior-name prefixes when the cat is admitted.
        names: ['Mire', 'Shale', 'Rook', 'Bog', 'Peat', 'Tarn', 'Fen', 'Murk'],
        ageLabels: ['young adult outsider', 'adult outsider', 'seasoned outsider'],
        arrivalSummaries: [
          'at the pine-dark edge, watching camp as if expecting hostility before a word is spoken.',
          'with marsh damp in their coat and a posture that wastes no movement.',
          'near the camp edge, wary enough to seem half-ready to leave before they are turned away.',
        ],
        backstoryPast: [
          'has spent recent moons surviving around marsh edges and dark cover without ever settling long.',
          'learned to sleep lightly, move sparingly, and keep their trust locked down tight.',
          'knows hunger, cold ground, and the cost of looking weak to the wrong cats.',
        ],
        backstoryCatalysts: [
          'A harsher stretch of travel finally made the order of a Clan camp worth the risk of asking.',
          'After too many nights alone, the scent of defended camp stopped sounding like a threat and started sounding like a chance.',
          'They came because drifting alone no longer felt like strength so much as slow failure.',
        ],
        backstoryHabits: [
          'They stay quiet, memorize exits fast, and trust actions sooner than promises.',
          'They know how to feed themself, but not yet how to belong anywhere on purpose.',
          'They carry the habits of a drifter: light sleep, quick judgment, and guarded patience.',
        ],
        backstoryGoals: [
          'ShadowClan interests them because survival there looks disciplined rather than accidental.',
          'They are looking for somewhere effort might finally harden into a place they can keep.',
          'If this camp offers structure without pity, they are willing to learn how to stay.',
        ],
        thoughts: [
          'is listening for whether ShadowClan sounds like shelter or only another test.',
          'is trying not to look weak while waiting for an answer.',
          'keeps expecting suspicion and cannot quite stop preparing for it.',
        ],
        tendencies: ['trusts slowly', 'prefers silence to excuses', 'keeps close track of exits', 'would rather prove worth than ask twice'],
      },
      kittypet: {
        names: ['Biscuit', 'Pepper', 'Clove', 'Domino', 'Thyme', 'Button', 'Fig', 'Pip'],
        ageLabels: ['young adult kittypet', 'adult kittypet', 'soft-pawed kittypet'],
        arrivalSummaries: [
          'at the camp edge, uneasy enough that every shadow seems to startle them.',
          'with brushed fur, uncertain paws, and the look of a cat who knows they are being judged.',
          'near the pines, stubbornly trying not to show how out of place they feel.',
        ],
        backstoryPast: [
          'grew up with easy meals and familiar routines, not marsh scent and hard borders.',
          'knows warm shelter and predictable company much better than hunger or wet ground.',
          'was raised around comfort first and danger only from a distance.',
        ],
        backstoryCatalysts: [
          'Losing the certainty of home made the hard edges of Clan life feel more honest than they once did.',
          'Curiosity carried them farther from Twoleg life than expected, and pride kept them moving once they were there.',
          'They discovered freedom was rougher than the daydream, but harder to walk away from too.',
        ],
        backstoryHabits: [
          'They try to be useful quickly, but damp, cold, and wild prey still unsettle them.',
          'They learn quickly when someone is patient, though nearly every wild skill is new.',
          'They are used to shared spaces and routine, not suspicion or sleeping rough.',
        ],
        backstoryGoals: [
          'ShadowClan frightens them, but its certainty feels sturdier than the life they left behind.',
          'They want to belong somewhere that teaches them how to stay useful in the wild.',
          'They would rather learn the hard way than drift back toward a life that already failed them.',
        ],
        thoughts: [
          'is trying not to show how much the marsh still unsettles them.',
          'is wondering if ShadowClan will teach them before the forest punishes every mistake.',
          'is keeping still and hoping effort counts for more than softness.',
        ],
        tendencies: ['tries to be useful', 'startles at sudden movement', 'learns best from patient cats', 'watches skilled cats carefully'],
      },
    },
    warriorNames: {
      genericPrefixes: SHADOW_GENERIC_PREFIXES,
      genericSuffixes: SHADOW_GENERIC_SUFFIXES,
      clanReadyKittypetPrefixes: ['Pepper', 'Clove', 'Thyme', 'Fig'],
      furColorPrefixes: {
        gray: ['Haze', 'Fog', 'Shale'],
        dark: ['Coal', 'Sable', 'Pitch'],
        brown: ['Peat', 'Umber', 'Bog'],
        white: ['Drizzle', 'Lichen', 'Bittern'],
        gold: ['Tansy', 'Resin', 'Curlew'],
      },
      patternPrefixes: {
        solid: ['Murk', 'Gloom', 'Tarn'],
        'spotted-tabby': ['Snipe', 'Grit', 'Stoat'],
        mottled: ['Lichen', 'Silt', 'Quag'],
        smoky: ['Char', 'Haze', 'Fog'],
      },
      eyeColorPrefixes: {
        green: ['Fen', 'Hemlock', 'Sloe'],
        blue: ['Tarn', 'Drizzle', 'Fog'],
        amber: ['Resin', 'Tansy', 'Rook'],
      },
      buildPrefixes: {
        broad: ['Quag', 'Stoat', 'Shale'],
        steady: ['Mire', 'Peat', 'Fen'],
        light: ['Gnat', 'Snipe', 'Rook'],
      },
      tailSuffixes: {
        sleek: ['tail', 'fur', 'step'],
        bushy: ['tail', 'pelt', 'fur'],
        plumed: ['tail', 'pelt', 'whisker'],
      },
      buildSuffixes: {
        broad: ['claw', 'fang', 'foot'],
        steady: ['step', 'watch'],
        light: ['leap', 'step', 'shadow'],
      },
      boldSuffixes: ['fang', 'claw', 'storm'],
      patientSuffixes: ['watch', 'shadow', 'step'],
      playfulSuffixes: ['leap', 'tail', 'whisker'],
      socialSuffixes: ['heart', 'whisker', 'fur'],
    },
    // Book warrior names for apprentices on the starting roster. Brownpaw is left
    // out because no warrior name is recorded for him.
    canonWarriorNames: { Oakpaw: 'Oakfur' },
    createGeneratedEventCanonNote: (origin) => ({
      source: 'Generated ShadowClan event',
      confidence: 'inference',
      note:
        origin === 'kittypet'
          ? 'A procedurally generated kittypet arrival created by the ShadowClan event system, not a named book character.'
          : 'A procedurally generated outsider visitor created by the ShadowClan event system, not a named book character.',
    }),
    generatedBirthCanonNote: {
      source: 'Generated ShadowClan birth',
      confidence: 'inference',
      note: 'A gameplay-generated ShadowClan kit born during the simulation, not a book-canon profile.',
    },
  },
}