import { createHerbInventory } from '../herbs'
import type { ClanContentProvider, WorldEventDefinition } from './contract'

// Name parts for generated joiners. Every prefix here is deliberately one that no
// named SkyClan cat carries (no Leaf-, Sharp-, Echo-, Sparrow-, Cherry-, Petal-,
// Patch-, Clover-, Wasp-, Ebony-, Billy-, Rock-, Bounce-, Tiny-, Sage-, Mint-,
// Cloud-, Sky-, Rain-, Hawk-, Plum-, Shrew-, Fallow-, Stone-, ...), and the
// combinations with the suffix lists below were checked against the wider cast,
// so a newcomer can never be handed a book character's name.
const SKY_GENERIC_PREFIXES = ['Gorge', 'Cliff', 'Ledge', 'Crag', 'Scree', 'Swift', 'Martin', 'Harrier', 'Thrift', 'Gust'] as const
const SKY_GENERIC_SUFFIXES = ['climb', 'flight', 'step', 'spring', 'claw', 'watch', 'leap', 'stride', 'fall', 'wing'] as const

const skyClanEventDefinitions: readonly WorldEventDefinition[] = [
  { kind: 'thunderstorm', label: 'Gorge Storm', weight: 26, severity: 'moderate', durationMs: 58_000 },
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
  { kind: 'fox-raid', label: 'Fox in the Gorge', weight: 9, severity: 'moderate', durationMs: 24_000 },
  { kind: 'badger-raid', label: 'Badger on the Trail', weight: 3, severity: 'severe', durationMs: 30_000 },
  { kind: 'dog-raid', label: 'Twolegplace Dog', weight: 6, severity: 'severe', durationMs: 27_000 },
  // Rats are this Clan's oldest enemy, so they come a little more often than foxes do.
  { kind: 'rat-attack', label: 'Rat Pack', weight: 10, severity: 'severe', durationMs: 26_000 },
  { kind: 'outsider-visit', label: 'Loner at the Border', weight: 16, severity: 'minor', durationMs: 52_000 },
  { kind: 'kittypet-join', label: 'Kittypet at the Fence', weight: 14, severity: 'minor', durationMs: 8_000 },
]

// Event labels read badly mid-sentence ("driven off fox in the gorge"), so raids get a plain noun.
const RAIDER_NOUNS: Readonly<Record<string, string>> = {
  'Fox in the Gorge': 'the fox',
  'Badger on the Trail': 'the badger',
  'Twolegplace Dog': 'the dog',
  'Rat Pack': 'the rats',
}
const raiderNoun = (eventLabel: string): string => RAIDER_NOUNS[eventLabel] ?? eventLabel.toLowerCase()

export const skyClanContent: ClanContentProvider = {
  clanId: 'sky',
  clanName: 'SkyClan',
  prey: {
    supportedKinds: ['bird', 'squirrel', 'mouse', 'rat'],
    describePrey: (prey) => {
      switch (prey.kind) {
        case 'bird':
          return 'A bird that feeds in the cliff-top trees and roosts on the high ledges. SkyClan takes birds the way no other Clan can: straight up, off powerful hind legs, before the wings have opened.'
        case 'squirrel':
          return 'A squirrel working the branches above the gorge. It expects to be safe once it is off the ground, which is its mistake.'
        case 'mouse':
          return 'A mouse nosing through leaf litter on the rim. Simple prey, and the first thing every apprentice and daylight warrior learns to catch.'
        case 'rat':
          return 'A rat from the Twolegplace barn and rubbish heap. It is prey, but it fights back, and every cat here knows what rats once did to the Clan in this gorge.'
        default:
          return `${prey.label} is prey SkyClan can hunt in the woods above the gorge.`
      }
    },
    behaviorByKind: {
      bird: { idleSpeed: 1.12, fleeSpeed: 3.45, alertRadius: 5.7, idleRadius: 0.56, maxRadius: 4, zigZag: 0.48 },
      squirrel: { idleSpeed: 1.0, fleeSpeed: 3.3, alertRadius: 5.3, idleRadius: 0.6, maxRadius: 3.8, zigZag: 0.5 },
      mouse: { idleSpeed: 0.86, fleeSpeed: 3.05, alertRadius: 5, idleRadius: 0.52, maxRadius: 3.3, zigZag: 0.42 },
      rat: { idleSpeed: 0.92, fleeSpeed: 2.9, alertRadius: 4.6, idleRadius: 0.6, maxRadius: 3.6, zigZag: 0.3 },
    },
    actions: [
      {
        id: 'sky-hunt-bird',
        preyKind: 'bird',
        label: 'Leap for Bird',
        huntType: 'land',
        durationMs: 4100,
        cooldownMs: 9000,
        summary: 'creeps under the branch, bunches their hind legs, and leaps straight up for a bird',
        reason: (cat) => `${cat.name} has spotted a bird low enough to reach with a good jump.`,
        fatigueLimit: 84,
        hungerWeight: 0.58,
        hunterBiasWeight: 0.28,
        scoreBonus: 9,
        traitWeights: [{ trait: 'playfulness', weight: 0.08 }],
      },
      {
        id: 'sky-hunt-squirrel',
        preyKind: 'squirrel',
        label: 'Tree-hunt Squirrel',
        huntType: 'land',
        durationMs: 4300,
        cooldownMs: 9200,
        summary: 'follows a squirrel up into the branches and jumps the gap after it',
        reason: (cat) => `${cat.name} fancies their chances against a squirrel in the trees.`,
        fatigueLimit: 82,
        hungerWeight: 0.57,
        hunterBiasWeight: 0.28,
        scoreBonus: 5,
        traitWeights: [{ trait: 'boldness', weight: 0.06 }],
      },
      {
        id: 'sky-hunt-mouse',
        preyKind: 'mouse',
        label: 'Hunt Mouse',
        huntType: 'land',
        durationMs: 3800,
        cooldownMs: 8600,
        summary: 'stalks a mouse through the leaf litter on the rim',
        reason: (cat) => `${cat.name} can hear a mouse scrabbling under the leaves.`,
        fatigueLimit: 86,
        hungerWeight: 0.57,
        hunterBiasWeight: 0.28,
        scoreBonus: 7,
        traitWeights: [{ trait: 'patience', weight: 0.08 }],
      },
      {
        id: 'sky-hunt-rat',
        preyKind: 'rat',
        label: 'Fight Rat',
        huntType: 'land',
        durationMs: 4300,
        cooldownMs: 11000,
        summary: 'corners a rat by the old barn and goes for the back of its neck',
        reason: (cat) => `${cat.name} would like there to be one rat fewer near the border.`,
        fatigueLimit: 74,
        hungerWeight: 0.57,
        hunterBiasWeight: 0.28,
        scoreBonus: 5,
        traitWeights: [{ trait: 'aggression', weight: 0.08 }],
      },
    ],
    landHuntProfiles: {
      'sky-hunt-bird': {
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
        successThought: 'leaps and plucks the bird out of the air a tail-length above the ground.',
        chaseSuccessThought: 'jumps a second time and knocks the bird down before it can gain height.',
        startledThought: 'rustles a leaf and the bird is gone into the canopy.',
        missedThought: 'mistimes the jump, lands empty-pawed, and springs again.',
        giveUpThought: 'watches the bird climb out of even a SkyClan cat\'s reach.',
        successSkillGain: 1.6,
        failureSkillGain: 0.66,
      },
      'sky-hunt-squirrel': {
        preyKind: 'squirrel',
        stalkDistance: 2.1,
        coilDistance: 6.4,
        coilDurationMs: 380,
        pounceDurationMs: 520,
        chaseCatchIntervalMs: 720,
        chaseCatchDistance: 1.05,
        approachSpeedScale: 0.97,
        stalkSpeedScale: 0.5,
        pounceSpeedScale: 1.95,
        chaseSpeedScale: 1.42,
        startleSpookDistance: 2.8,
        missSpookDistance: 1.8,
        respawnMs: 30_000,
        successHungryDelta: { hunger: -92, fatigue: 10, boredom: -11, stress: -3 },
        successCarryDelta: { fatigue: 9, boredom: -11, stress: -1 },
        successThought: 'jumps from one branch to the next and lands on the squirrel.',
        chaseSuccessThought: 'runs the squirrel out along a thin branch and catches it at the end.',
        startledThought: 'is spotted from above and the squirrel bolts higher, scolding.',
        missedThought: 'lands on the branch a moment after the squirrel left it and gives chase.',
        giveUpThought: 'lets the squirrel go once it reaches twigs too thin to hold a cat.',
        successSkillGain: 1.58,
        failureSkillGain: 0.64,
      },
      'sky-hunt-mouse': {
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
        chaseSpeedScale: 1.34,
        startleSpookDistance: 2.6,
        missSpookDistance: 1.8,
        respawnMs: 29_000,
        successHungryDelta: { hunger: -92, fatigue: 8, boredom: -10, stress: -3 },
        successCarryDelta: { fatigue: 8, boredom: -10, stress: -1 },
        successThought: 'drops onto the mouse and finishes it with one bite.',
        chaseSuccessThought: 'heads the mouse off before it reaches the roots and pins it.',
        startledThought: 'treads on a dry leaf and the mouse streaks for cover.',
        missedThought: 'misses the mouse by a whisker and lunges after it.',
        giveUpThought: 'loses the mouse down a hole under the roots.',
        successSkillGain: 1.52,
        failureSkillGain: 0.62,
      },
      'sky-hunt-rat': {
        preyKind: 'rat',
        stalkDistance: 2.1,
        coilDistance: 6.2,
        coilDurationMs: 420,
        pounceDurationMs: 520,
        chaseCatchIntervalMs: 760,
        chaseCatchDistance: 1.05,
        approachSpeedScale: 0.96,
        stalkSpeedScale: 0.5,
        pounceSpeedScale: 1.92,
        chaseSpeedScale: 1.34,
        startleSpookDistance: 2.5,
        missSpookDistance: 1.6,
        respawnMs: 46_000,
        successHungryDelta: { hunger: -94, fatigue: 13, boredom: -13, stress: 2 },
        successCarryDelta: { fatigue: 12, boredom: -13, stress: 2 },
        successThought: 'gets a grip behind the rat\u2019s ears and does not let go until it is still.',
        chaseSuccessThought: 'cuts the rat off from the barn and kills it in the open.',
        startledThought: 'is seen first, and the rat is under the boards in a blink.',
        missedThought: 'jerks back from a snap of yellow teeth and goes in again.',
        giveUpThought: 'backs off. Nobody follows a rat into the dark under that barn.',
        successSkillGain: 1.7,
        failureSkillGain: 0.7,
      },
    },
  },
  actionText: {
    patrolRouteLabels: ['cliff-top trail', 'Twolegplace side', 'scrubland border', 'gorge trail home'],
    watchCampSummary: 'sits on a ledge and watches the camp and the cliff trails',
    paceSummary: 'paces a short line across the sand below the dens',
    selfGroomSummary: 'licks the sandstone dust out of their fur',
    drinkWaterSummary: 'crouches at the edge of the river and laps the cold water',
    drinkWaterReason: (cat) => `${cat.name} is thirsty and heads down to the river.`,
    // SkyClan does not fish; the simulation only offers this action to fishing Clans.
    fishFromBankSummary: 'sits on the bank and watches the water slide past',
    fishFromBankReason: (cat) => `${cat.name} wants a quiet moment beside the river.`,
    relaxLabel: 'Rest Here',
    relaxSummary: (targetLabel) => `settles by ${targetLabel ?? 'the warm rocks'} and lets the sound of the gorge wash over them`,
    relaxReason: (cat) => `${cat.name} wants somewhere quiet with a view of the sky.`,
    refreshHomeNestSummary: 'carries fresh moss and feathers up to their den',
    refreshHomeNestReason: (cat) => `${cat.name} wants a dry, soft nest on the cave floor.`,
    gatherMossSummary: 'peels moss off the damp rocks near the spring',
    gatherMossReason: (cat) => `${cat.name} wants the dens stocked with clean bedding.`,
    gatherHerbReason: (cat, herbLabel) =>
      herbLabel ? `${cat.name} goes to collect ${herbLabel} so Echosong’s stores do not run short.` : `${cat.name} checks on the herb patch.`,
    gatheredHerbThought: (cat, herbLabel) => `${cat.name} gathers ${herbLabel} for the medicine den.`,
    missedHerbGatherThought: (cat, herbLabel) => `${cat.name} finds the ${herbLabel} already picked over.`,
    patchRegrowingThought: (cat, herbLabel) => `${cat.name} leaves the ${herbLabel} alone to grow back.`,
    practicePounceSummary: 'practises the high leap and a clean landing on the training strip',
    sunOnStoneSummary: 'stretches out on the sun-warmed rock',
    sunOnStoneReason: (cat) => `${cat.name} wants to soak up some warmth off the stone.`,
    scentMarkLabel: 'Renew Scent Marker',
    scentMarkSummary: 'renews the SkyClan scent marker',
    scentMarkReason: (cat) => `${cat.name} wants the border to smell freshly of SkyClan.`,
  },
  herbs: {
    initialStores: createHerbInventory({
      comfrey: 2,
      coltsfoot: 2,
      marigold: 3,
      dock: 2,
      'burdock-root': 3,
      cobweb: 3,
      catmint: 1,
    }),
  },
  events: {
    definitions: skyClanEventDefinitions,
    testModeEventDescriptors: skyClanEventDefinitions.map(({ kind, label, severity }) => ({ kind, label, severity })),
    createJoinDecisionAlert: (kind, newcomerName) => ({
      tone: 'warning',
      kind: 'joining',
      title: `${newcomerName ?? 'The newcomer'} asks to join SkyClan`,
      message:
        kind === 'outsider-visit'
          ? 'They want to stay with SkyClan. Accept them into the Clan or deny them before the camp decides on its own.'
          : 'They want to leave kittypet life behind and stay with SkyClan. Accept them into the Clan or deny them before the camp decides on its own.',
    }),
    createStartAlert: (event, visitor) => {
      switch (event.kind) {
        case 'thunderstorm':
          return {
            tone: 'warning',
            kind: 'weather',
            title: 'A storm breaks over the gorge',
            message: 'Rain sheets down the cliffs and the river starts to rise. This gorge can flood. Cats caught away from the caves will be soaked, cold and on edge until it passes.',
          }
        case 'whitecough-outbreak':
          return {
            tone: 'warning',
            kind: 'illness',
            title: 'Whitecough spreads through camp',
            message: 'Coughing echoes from one cave to the next. Echosong wants the sick cats resting before it turns into something worse.',
          }
        case 'greencough-wave':
          return {
            tone: 'critical',
            kind: 'illness',
            title: 'Greencough tightens its grip',
            message: 'The coughing in the caves has turned thick and wet. Without catmint from the old Twoleg garden, the weakest cats may not last.',
          }
        case 'infected-wound-fever':
          return {
            tone: 'warning',
            kind: 'illness',
            title: 'Bites turn fever-hot',
            message: 'Old rat bites and neglected scratches have gone bad. Echosong needs burdock root and marigold, and enough of both.',
          }
        case 'badger-raid':
          return {
            tone: 'critical',
            kind: 'predator',
            title: 'A badger comes down the gorge trail',
            message: 'A badger has blundered down into the camp. SkyClan must turn it before it reaches the nursery cave, and some cats will be hurt doing it.',
          }
        case 'dog-raid':
          return {
            tone: 'critical',
            kind: 'predator',
            title: 'A dog gets loose from Twolegplace',
            message: 'A dog has slipped its Twolegs and found the way down into the gorge. Every warrior is needed, and this is a fight that can cripple or kill.',
          }
        case 'rat-attack':
          return {
            tone: 'critical',
            kind: 'predator',
            title: 'Rats swarm into the gorge',
            message: 'A pack of rats has come over from the Twolegplace barn and is pouring down on the camp. Rats finished a Clan here once. SkyClan must fight close together, and see to every bite afterwards.',
          }
        case 'fox-raid':
          return {
            tone: 'warning',
            kind: 'predator',
            title: 'A fox prowls into the gorge',
            message: 'A fox has come sniffing up the gorge floor toward the fresh-kill pile. SkyClan moves to drive it off.',
          }
        case 'outsider-visit':
          return {
            tone: 'story',
            kind: 'visitor',
            title: `${visitor?.name ?? 'A loner'} waits at the border`,
            message: 'A strange cat is sitting just outside the scent markers on the cliff top, looking down into the gorge as if making up their mind.',
          }
        case 'kittypet-join':
          return {
            tone: 'warning',
            kind: 'joining',
            title: `${visitor?.name ?? 'A kittypet'} follows the daylight warriors`,
            message: 'A kittypet has trailed the daylight warriors up from the Twoleg fence and is peering over the edge of the gorge, curious and a little alarmed.',
          }
      }
    },
    createResolutionAlert: (event, resolvedVisitor, admissionRecord) => {
      switch (event.kind) {
        case 'thunderstorm':
          return { tone: 'story', kind: 'weather', title: 'The storm passes', message: 'The rain thins to a drip off the cliffs and the river settles back between its banks.' }
        case 'whitecough-outbreak':
          return { tone: 'story', kind: 'illness', title: 'The coughing finally eases', message: 'Rest and dry bedding have done their work, and the caves are quiet at night again.' }
        case 'greencough-wave':
          return { tone: 'story', kind: 'illness', title: 'The greencough crisis breaks', message: 'The worst of the sickness is over. SkyClan is worn thin, but every cave still has cats in it.' }
        case 'infected-wound-fever':
          return { tone: 'story', kind: 'illness', title: 'The fever leaves the wounds', message: 'The poultices have drawn the poison out, and the bitten cats are back on their paws.' }
        case 'outsider-visit': {
          const visitor = resolvedVisitor?.name ?? 'The outsider'
          if (event.joinDecision === 'accept') {
            const newName = admissionRecord?.newName ?? resolvedVisitor?.name ?? 'their new Clanmate'
            const opening = event.joinDecisionAutoResolved
              ? `Nobody speaks against it, so the loner stays, and is given the name ${newName}.`
              : `SkyClan makes room for the loner, who takes the name ${newName}.`
            return {
              tone: 'story',
              kind: 'joining',
              title: `${visitor} is welcomed into SkyClan`,
              message: admissionRecord?.ceremonyLine ? `${opening} ${admissionRecord.ceremonyLine}` : opening,
            }
          }

          if (event.joinDecision === 'deny') {
            return {
              tone: 'story',
              kind: 'joining',
              title: `${visitor} is turned away`,
              message: event.joinDecisionAutoResolved
                ? 'No cat comes up to speak with the loner, and after a long wait they turn and leave.'
                : 'SkyClan turns the loner away, and they head back out across the scrubland.',
            }
          }

          return {
            tone: 'story',
            kind: 'visitor',
            title: `${visitor} moves on`,
            message: 'The stranger\'s scent fades from the cliff top by the next patrol.',
          }
        }
        case 'kittypet-join': {
          const kittypet = resolvedVisitor?.name ?? 'The newcomer'
          if (event.joinDecision === 'accept') {
            const newName = admissionRecord?.newName ?? resolvedVisitor?.name ?? 'their new Clanmate'
            const opening = event.joinDecisionAutoResolved
              ? `With no cat objecting, the kittypet is allowed to stay and train, and is given the name ${newName}.`
              : `SkyClan takes the kittypet on, and Leafstar gives them the name ${newName}.`
            return {
              tone: 'story',
              kind: 'joining',
              title: `${kittypet} is welcomed into SkyClan`,
              message: admissionRecord?.ceremonyLine ? `${opening} ${admissionRecord.ceremonyLine}` : opening,
            }
          }

          if (event.joinDecision === 'deny') {
            return {
              tone: 'story',
              kind: 'joining',
              title: `${kittypet} is sent away`,
              message: event.joinDecisionAutoResolved
                ? 'Nobody answers the kittypet, who eventually trots back toward the Twoleg fence.'
                : 'SkyClan sends the kittypet home to their Twolegs.',
            }
          }

          return {
            tone: 'story',
            kind: 'joining',
            title: `${kittypet} remains with SkyClan`,
            message: 'The newcomer stays on and starts learning the cliff trails.',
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
      message: `${previousLeaderName} is dead. ${newLeaderName} must hold SkyClan together and climb to Skyrock to ask StarClan for nine lives.`,
    }),
    createDeputySuccessionQueuedAlert: (newDeputyName, leaderName) => ({
      tone: 'story',
      kind: 'succession',
      title: `${newDeputyName} is chosen as deputy`,
      message: `${leaderName} has settled on ${newDeputyName} to organise the patrols and the training.`,
    }),
    createAuthorityVacancyAlert: (role) => {
      if (role === 'leader') {
        return {
          tone: 'critical',
          kind: 'succession',
          title: 'SkyClan has no leader',
          message: 'No cat stands on the Rockpile. A Clan this young has never been without a leader, and it needs one soon.',
        }
      }

      if (role === 'deputy') {
        return {
          tone: 'critical',
          kind: 'succession',
          title: 'SkyClan has no deputy',
          message: 'There is no deputy to send out the patrols or run the training strip.',
        }
      }

      return {
        tone: 'warning',
        kind: 'succession',
        title: 'SkyClan has no medicine cat',
        message: 'The medicine cave is empty. Until another cat learns the herbs, every bite and cough will be harder to survive.',
      }
    },
    createLeaderSuccessionCeremonyAlert: (newLeaderName) => ({
      tone: 'story',
      kind: 'succession',
      title: `${newLeaderName} rises to leadership`,
      message: `${newLeaderName} climbs the Rockpile as leader of SkyClan, and the gorge rings with the new name.`,
    }),
    createDeputySuccessionCeremonyAlert: (newDeputyName, leaderName) => ({
      tone: 'story',
      kind: 'succession',
      title: `${newDeputyName} becomes deputy`,
      message: `From the Rockpile, ${leaderName} names ${newDeputyName} deputy of SkyClan.`,
    }),
    createHerbLowAlert: (herbCount) => ({
      tone: 'warning',
      kind: 'survival',
      title: "SkyClan's herb stores are running low",
      message: `SkyClan is down to ${herbCount} herb bundle${herbCount === 1 ? '' : 's'}. Echosong\'s herb cracks are nearly bare, and the rim patches need visiting.`,
    }),
    createMossLowAlert: (mossCount) => ({
      tone: 'warning',
      kind: 'survival',
      title: "SkyClan's moss bedding is running thin",
      message: `There ${mossCount === 1 ? 'is' : 'are'} only ${mossCount} bundle${mossCount === 1 ? '' : 's'} of moss left for the caves. Stone floors are cold without it.`,
    }),
    predatorRaidInjuryThought: (catName, eventLabel) => `${catName} is hurt after helping drive off ${raiderNoun(eventLabel)}.`,
    predatorRaidDefenseThought: (catName, eventLabel) => `${catName} helped drive ${raiderNoun(eventLabel)} out of camp.`,
    predatorRaidDeathThought: (catName, eventLabel) => `${catName} falls defending SkyClan from ${raiderNoun(eventLabel)}.`,
    predatorRaidResolutionTitle: (eventLabel) => `SkyClan drives off ${raiderNoun(eventLabel)}`,
    predatorRaidResolutionMessage: (fallenCount, injuredCount) =>
      fallenCount > 0
        ? `${fallenCount} cat${fallenCount === 1 ? '' : 's'} died defending camp. ${injuredCount} more were hurt.`
        : injuredCount > 0
          ? `SkyClan won the fight, but ${injuredCount} cat${injuredCount === 1 ? ' was' : 's were'} hurt.`
          : 'SkyClan won the fight before any cat was seriously hurt.',
    starvationDeathThought: (catName) => `${catName} starves, and SkyClan mourns.`,
    dehydrationDeathThought: (catName) => `${catName} dies of thirst, and SkyClan mourns.`,
    drownedDeathThought: (catName) => `${catName} is taken by the river, and SkyClan mourns.`,
  },
  narrative: {
    createNewcomerCeremonyLine: (speaker, origin, newName) => {
      if (!speaker) {
        return `The camp answers the new name in a low ripple of voices: "${newName}."`
      }

      if (speaker.id === 'sharpclaw') {
        return origin === 'kittypet'
          ? `Sharpclaw looks the kittypet up and down. "${newName}," he says. "Be at the training strip by sunrise. Every sunrise."`
          : `Sharpclaw gives a curt nod. "${newName}. You can start by showing me how you hunt."`
      }

      return origin === 'kittypet'
        ? `Leafstar speaks from the Rockpile. "From today you are ${newName}. Come to us by day, go home at dusk if you must, and be a warrior of SkyClan while you are here."`
        : `Leafstar speaks from the Rockpile. "From today you are ${newName}. This Clan was built by cats who came from somewhere else, and now you are one of them."`
    },
    formatNewcomerRelationshipWelcome: (speakerLabel, formerName, newName, clanmateName) =>
      `${speakerLabel} named ${formerName} as ${newName}, and ${clanmateName} was below the Rockpile to hear it.`,
    formatNewcomerRelationshipWitness: (clanmateName, formerName, newName) =>
      `${clanmateName} called out the new name when ${formerName} became ${newName}.`,
    describeAdmittedNewcomer: (cat, oldName, newName) => ({
      ageLabel: cat.origin === 'kittypet' ? 'daylight warrior' : cat.ageLabel.includes('young') ? 'young SkyClan warrior' : 'SkyClan warrior',
      appearanceSummary:
        cat.origin === 'kittypet'
          ? `${newName} is a ${cat.appearance.furColor} daylight warrior with ${cat.appearance.markings}.`
          : `${newName} is a ${cat.appearance.furColor} SkyClan warrior with ${cat.appearance.markings}.`,
      story:
        cat.origin === 'kittypet'
          ? `${newName} came to the gorge as the kittypet ${oldName} and now trains with SkyClan as a daylight warrior, with a Twoleg nest still waiting at dusk and a deputy who is not impressed by that.`
          : `${newName} came to the gorge as the loner ${oldName} and was taken in by a Clan that has always been made of cats from elsewhere.`,
      backstoryAddition:
        cat.origin === 'kittypet'
          ? `Leafstar gave ${oldName} the name ${newName} from the Rockpile. Like the other daylight warriors, they keep one paw in Twolegplace and have to earn trust the slow way.`
          : `Leafstar gave ${oldName} the name ${newName} from the Rockpile, and a cat who had always hunted alone found a place on the patrols.`,
      recentThought:
        cat.origin === 'kittypet'
          ? `${newName} is working out how to be a warrior by day and a kittypet by night.`
          : `${newName} is getting used to sharing prey instead of guarding it.`,
    }),
    createNewbornAppearanceSummary: (primaryFurColor, secondaryMarkings) => `An unnamed SkyClan kit with ${primaryFurColor} fur and hints of ${secondaryMarkings}.`,
    createNewbornStory: (motherName, fatherName) => `A newborn SkyClan kit born to ${motherName}${fatherName ? ` and ${fatherName}` : ''}.`,
    createNewbornBackstory: (motherName, fatherName) => `This kit was born in SkyClan's nursery to ${motherName}${fatherName ? ` and ${fatherName}` : ''}.`,
    createKitLifecycleText: (kitName, relationLine, role, moonAge) => {
      if (role === 'kit') {
        return {
          story: `${kitName} is a SkyClan kit born${relationLine}.`,
          backstory: `${kitName} was born in SkyClan's nursery${relationLine}.`,
          ageLabel: moonAge < 1 ? 'newborn kit' : moonAge < 3.5 ? 'young kit' : 'kit',
        }
      }

      if (role === 'apprentice') {
        return {
          story: `${kitName} is a SkyClan apprentice, gorge-born${relationLine}, learning the cliff trails and the high leap.`,
          backstory: `${kitName} was born in SkyClan and later received their apprentice name in a clan ceremony.`,
          ageLabel: moonAge < 8 ? 'young apprentice' : 'apprentice',
        }
      }

      return {
        story: `${kitName} is a SkyClan warrior who was born${relationLine}.`,
        backstory: `${kitName} was born in SkyClan, trained as an apprentice, and later received a warrior name in ceremony.`,
        ageLabel: moonAge < 18 ? 'young warrior' : 'warrior',
      }
    },
    createKitAppearanceSummary: (kitName, furColor, markings) => `${kitName} is a ${furColor} SkyClan kit with ${markings}.`,
    createKitNamingThought: (kitName, source) =>
      source === 'manual'
        ? `${kitName} has just received a clan name in the nursery.`
        : `${kitName} has been given a SkyClan name while the camp kept moving around the nursery.`,
    createWarriorCeremonyThought: (leaderName, catName) => `${leaderName} has spoken ${catName}'s warrior name before SkyClan.`,
    createWarriorCeremonyMessage: (leaderName, catName) => `${leaderName} names ${catName} a SkyClan warrior after their apprentice moons are complete.`,
    createLeaderSuccessionQueuedThought: (catName, previousLeaderName) => `${previousLeaderName}'s death has turned SkyClan's leadership toward ${catName}.`,
    createDeputySuccessionQueuedThought: (catName, leaderName) => `${leaderName} will soon place SkyClan's deputy duties in ${catName}'s paws.`,
    createLeaderSuccessionCeremonyThought: (catName) => `${catName} stands on the Rockpile as SkyClan's leader for the first time.`,
    createDeputySuccessionCeremonyThought: (catName, leaderName) => `${leaderName} has placed SkyClan's patrols and camp duties in ${catName}'s paws.`,
    createSettledInThought: (catName) => `${catName} has stopped thinking of the gorge as somewhere they are visiting.`,
    createSettledInAlert: (catName) => ({
      tone: 'story',
      kind: 'joining',
      title: `${catName} settles into SkyClan`,
      message: `${catName} knows the cliff trails by heart now, and the Clan has stopped watching to see if they will stay.`,
    }),
  },
  text: {
    describeFallenMarker: (marker) => `A small cairn on the rim near Skyrock for ${marker.catName}, lost to ${marker.cause.replace('-', ' ')}. SkyClan buries its dead under open sky.`,
    describePredatorRaid: (event) => {
      switch (event.kind) {
        case 'dog-raid':
          return 'A dog is loose on the gorge floor. The warriors are baiting it away from the nursery cave while the queens keep the kits high on the ledges.'
        case 'badger-raid':
          return 'A badger is in the camp. SkyClan is harrying it from the rocks above, darting in and leaping clear before it can turn.'
        case 'rat-attack':
          return 'Rats are swarming over the camp. The warriors have backed the kits into the nursery cave and are fighting shoulder to shoulder until the pack breaks.'
        case 'fox-raid':
          return 'A fox is nosing around the camp. The warriors have it ringed and are pushing it back down the gorge.'
        default:
          return event.label
      }
    },
    describeUrgentCareReason: (cat) => {
      if (cat.condition.illnessType === 'greencough') {
        return 'is fighting greencough and needs the den close by'
      }
      if (cat.condition.illnessType === 'whitecough') {
        return 'has caught whitecough from the damp of the caves'
      }
      if (cat.condition.illnessType === 'fever') {
        return 'has a bite that has gone hot and swollen'
      }
      if (cat.condition.injuryType) {
        return `is slowed by ${cat.condition.injuryType.replace('-', ' ')} and needs careful tending`
      }
      if (cat.condition.exposure >= 44) {
        return 'is chilled through after too long out on the open rim'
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
      return `${seasonLabel} cave damp x${risk.respiratoryRiskMultiplier.toFixed(2)} • Herbs ${condition.herbLow ? 'low' : 'steady'} • Moss ${condition.mossLow ? 'thin' : 'steady'}`
    },
    formatNoUrgentCareMessage: () => 'Nobody is waiting outside the medicine cave right now.',
    thunderstormThought: (catName) => `${catName} flattens their ears as thunder booms between the gorge walls.`,
    landPreyStalkThought: (catName) => `${catName} creeps forward with their hind legs gathered for the jump.`,
  },
  naming: {
    generatedNarrativeData: {
      outsider: {
        names: ['Flint', 'Scree', 'Larch', 'Pipit', 'Gale', 'Ridge', 'Teasel', 'Ember'],
        ageLabels: ['young adult outsider', 'adult outsider', 'seasoned outsider'],
        arrivalSummaries: [
          'at the top of the gorge trail, eyeing the drop and the cats moving about below.',
          'thin and travel-worn, having heard there was a Clan here that takes in strays.',
          'at the scent line, too proud to beg and too tired to keep walking.',
        ],
        backstoryPast: [
          'has spent recent moons surviving around rough ground and thin shelter without ever staying long.',
          'learned to sleep lightly, improvise quickly, and trust balance as much as luck.',
          'knows hunger, difficult footing, and the cost of trusting the wrong cats too quickly.',
        ],
        backstoryCatalysts: [
          'A harder stretch of travel finally made the order of a Clan camp worth the risk of asking.',
          'After too many nights alone, the scent of defended camp stopped sounding like a trap and started sounding like a chance.',
          'They came because drifting alone no longer felt like resilience so much as delay.',
        ],
        backstoryHabits: [
          'They stay alert, memorize routes fast, and trust actions sooner than speeches.',
          'They know how to feed themself, but not yet how to belong anywhere on purpose.',
          'They carry the habits of a drifter: light sleep, quick planning, and guarded hope.',
        ],
        backstoryGoals: [
          'A Clan stitched together out of loners and strays sounds like one that might have room for another.',
          'They are looking for somewhere effort might finally add up to more than another narrow escape.',
          'If this camp can offer structure without crushing them, they are willing to learn how to stay.',
        ],
        thoughts: [
          'is listening for whether SkyClan sounds like shelter or only another test.',
          'is trying not to look desperate while waiting for an answer.',
          'keeps measuring every path even while imagining what it would feel like to stay.',
        ],
        tendencies: ['sleeps with one ear up', 'caches a mouse for later out of habit', 'sizes up every tree for an escape route', 'would rather show than explain'],
      },
      kittypet: {
        names: ['Biscuit', 'Milo', 'Tilly', 'Pepper', 'Jasper', 'Fig', 'Olive', 'Marmalade'],
        ageLabels: ['young adult kittypet', 'adult kittypet', 'soft-pawed kittypet'],
        arrivalSummaries: [
          'at the rim, having followed the daylight warriors from the fence to see where they go all day.',
          'with a collar, a glossy coat, and a stubborn look that says they are not going home yet.',
          'part-way down the cliff trail, stuck between going on and going back.',
        ],
        backstoryPast: [
          'grew up with easy meals, familiar routines, and very little practice surviving outdoors.',
          'knows warm shelter and predictable company much better than rough footing or wild prey.',
          'was raised around comfort first and danger only from a distance.',
        ],
        backstoryCatalysts: [
          'Losing the certainty of home made the structure of Clan life feel more real than it used to.',
          'Curiosity carried them farther from Twoleg life than they expected, and pride kept them moving once they were there.',
          'They discovered freedom was rougher than the daydream, but more honest too.',
        ],
        backstoryHabits: [
          'They are sociable and eager, but height, rough footing, and wild prey still unsettle them.',
          'They learn quickly when someone is patient, though nearly every wild skill is new.',
          'They are used to a basket and a full bowl, and have never slept on a cave floor.',
        ],
        backstoryGoals: [
          'They have heard that SkyClan lets a cat be a warrior by day without giving up home altogether, and want to try it.',
          'They want to belong somewhere that teaches them how to stay useful in the wild.',
          'They would rather learn the hard way than drift back to a life that already let them go.',
        ],
        thoughts: [
          'is trying not to look down.',
          'is wondering how the daylight warriors make that jump look so easy.',
          'is counting calm faces and hoping effort matters more than clumsiness.',
        ],
        tendencies: ['seeks company quickly', 'tries to be helpful', 'learns best from patient cats', 'watches skilled cats closely'],
      },
    },
    warriorNames: {
      genericPrefixes: SKY_GENERIC_PREFIXES,
      genericSuffixes: SKY_GENERIC_SUFFIXES,
      clanReadyKittypetPrefixes: ['Pepper', 'Fig', 'Olive'],
      furColorPrefixes: {
        gray: ['Flint', 'Pewter', 'Fog'],
        dark: ['Coal', 'Jet', 'Umber'],
        brown: ['Umber', 'Ochre', 'Larch'],
        white: ['Chalk', 'Hail', 'Sleet'],
        gold: ['Copper', 'Rust', 'Wheat'],
      },
      patternPrefixes: {
        solid: ['Gorge', 'Cliff', 'Elm'],
        'spotted-tabby': ['Teasel', 'Vetch', 'Merlin'],
        mottled: ['Scree', 'Dunnock', 'Campion'],
        smoky: ['Smoke', 'Haze', 'Fog'],
      },
      eyeColorPrefixes: {
        green: ['Furze', 'Broom', 'Yarrow'],
        blue: ['Gale', 'Squall', 'Drizzle'],
        amber: ['Ember', 'Flax', 'Harrier'],
      },
      buildPrefixes: {
        broad: ['Crag', 'Granite', 'Ridge'],
        steady: ['Gorge', 'Ledge', 'Bluff'],
        light: ['Swift', 'Pipit', 'Siskin'],
      },
      tailSuffixes: {
        sleek: ['tail', 'fur', 'step'],
        bushy: ['tail', 'pelt', 'fur'],
        plumed: ['tail', 'feather', 'plume'],
      },
      buildSuffixes: {
        broad: ['claw', 'fall', 'pelt'],
        steady: ['step', 'watch'],
        light: ['flight', 'leap', 'spring'],
      },
      boldSuffixes: ['claw', 'leap', 'flight'],
      patientSuffixes: ['watch', 'gaze', 'step'],
      playfulSuffixes: ['spring', 'skip', 'leap'],
      socialSuffixes: ['heart', 'whisker', 'stride'],
    },
    canonWarriorNames: {
      Sagepaw: 'Sagenose',
      Mintpaw: 'Mintfur',
      Nettlepaw: 'Nettlesplash',
      Plumpaw: 'Plumwillow',
      Rabbitpaw: 'Rabbitleap',
      Creekpaw: 'Creekfeather',
      // Clovertail and Patchfoot's litter, if the player gives the kits their book names.
      Sandypaw: 'Sandynose',
      Birdpaw: 'Birdwing',
      Honeypaw: 'Honeytail',
    },
    createGeneratedEventCanonNote: (origin) => ({
      source: 'Generated SkyClan event',
      confidence: 'inference',
      note:
        origin === 'kittypet'
          ? 'A procedurally generated kittypet arrival created by the SkyClan event system, not a named book character.'
          : 'A procedurally generated outsider visitor created by the SkyClan event system, not a named book character.',
    }),
    generatedBirthCanonNote: {
      source: 'Generated SkyClan birth',
      confidence: 'inference',
      note: 'A gameplay-generated SkyClan kit born during the simulation, not a book-canon profile.',
    },
  },
}