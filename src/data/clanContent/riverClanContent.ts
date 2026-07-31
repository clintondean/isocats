import { createHerbInventory } from '../herbs'
import type { ClanContentProvider, WorldEventDefinition } from './contract'

const RIVERCLAN_GENERIC_PREFIXES = [
  'Reed',
  'Ripple',
  'Willow',
  'Sedge',
  'Minnow',
  'Pebble',
  'Otter',
  'Mist',
  'Stone',
  'Rain',
  'Brook',
  'Heron',
  'Mallow',
  'Drift',
  'Cress',
  'Shell',
  'Mink',
  'Foam',
  'Dapple',
  'Cedar',
] as const

const RIVERCLAN_GENERIC_SUFFIXES = [
  'stream',
  'splash',
  'wave',
  'reed',
  'current',
  'pool',
  'fur',
  'pelt',
  'tail',
  'whisker',
  'step',
  'foot',
  'leap',
  'claw',
  'song',
  'watch',
  'rush',
  'drift',
  'shine',
  'frost',
] as const

const riverClanEventDefinitions: readonly WorldEventDefinition[] = [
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

export const riverClanContent: ClanContentProvider = {
  clanId: 'river',
  clanName: 'RiverClan',
  prey: {
    supportedKinds: ['fish', 'frog', 'water-vole'],
    describePrey: (prey) => {
      switch (prey.kind) {
        case 'fish':
          return 'A quick river fish that flashes through the shallows and keeps RiverClan watching the waterline.'
        case 'frog':
          return 'A marsh frog that startles easily and darts through reeds and mud when cats close in.'
        case 'water-vole':
          return 'A small water vole that hugs cover near reeds and bank roots when danger approaches.'
        default:
          return `${prey.label} is prey RiverClan can track through the camp outskirts.`
      }
    },
    behaviorByKind: {
      fish: { idleSpeed: 0.9, fleeSpeed: 2.8, alertRadius: 4.8, idleRadius: 0.65, maxRadius: 2.2, zigZag: 0.52 },
      frog: { idleSpeed: 0.72, fleeSpeed: 2.45, alertRadius: 4.6, idleRadius: 0.6, maxRadius: 3.1, zigZag: 0.46 },
      'water-vole': { idleSpeed: 0.82, fleeSpeed: 2.95, alertRadius: 5.2, idleRadius: 0.55, maxRadius: 3.5, zigZag: 0.38 },
    },
    actions: [
      {
        id: 'hunt-fish',
        preyKind: 'fish',
        label: 'Hunt Fish',
        huntType: 'fish',
        durationMs: 4300,
        cooldownMs: 9000,
        summary: 'slides into a fishing crouch and strikes for the water',
        reason: (cat) => `${cat.name} is hungry and RiverClan hunting is second nature.`,
        fatigueLimit: 85,
        hungerWeight: 0.66,
        hunterBiasWeight: 0.26,
        scoreBonus: 12,
      },
      {
        id: 'pounce-frog',
        preyKind: 'frog',
        label: 'Pounce Frog',
        huntType: 'land',
        durationMs: 3600,
        cooldownMs: 8000,
        summary: 'drops low and springs after a frog in the reeds',
        reason: (cat) => `${cat.name} wants a quick catch in the marsh edge.`,
        fatigueLimit: 88,
        hungerWeight: 0.52,
        hunterBiasWeight: 0.24,
        scoreBonus: 4,
        traitWeights: [{ trait: 'playfulness', weight: 0.12 }],
      },
      {
        id: 'pursue-vole',
        preyKind: 'water-vole',
        label: 'Pursue Water Vole',
        huntType: 'land',
        durationMs: 4400,
        cooldownMs: 9000,
        summary: 'drives after a water vole in a hard burst of motion',
        reason: (cat) => `${cat.name} wants prey with more chase behind it.`,
        fatigueLimit: 86,
        hungerWeight: 0.58,
        hunterBiasWeight: 0.28,
        scoreBonus: 4,
        traitWeights: [{ trait: 'aggression', weight: 0.08 }],
      },
    ],
    landHuntProfiles: {
      'pounce-frog': {
        preyKind: 'frog',
        stalkDistance: 1.8,
        coilDistance: 6.2,
        coilDurationMs: 420,
        pounceDurationMs: 520,
        chaseCatchIntervalMs: 760,
        chaseCatchDistance: 0.92,
        approachSpeedScale: 0.9,
        stalkSpeedScale: 0.46,
        pounceSpeedScale: 1.82,
        chaseSpeedScale: 1.22,
        startleSpookDistance: 2.35,
        missSpookDistance: 1.55,
        respawnMs: 26000,
        successHungryDelta: { hunger: -92, fatigue: 8, boredom: -12, stress: -3 },
        successCarryDelta: { fatigue: 6, boredom: -10, stress: -1 },
        successThought: 'pounces cleanly and catches the frog.',
        chaseSuccessThought: 'runs the frog down after a burst through the reeds.',
        startledThought: 'startles the frog too early and has to scramble after it.',
        missedThought: 'misses the frog by a whisker and lunges after it.',
        giveUpThought: 'lets the frog vanish back into the reeds.',
        successSkillGain: 1.45,
        failureSkillGain: 0.6,
      },
      'pursue-vole': {
        preyKind: 'water-vole',
        stalkDistance: 2.05,
        coilDistance: 6.6,
        coilDurationMs: 360,
        pounceDurationMs: 500,
        chaseCatchIntervalMs: 700,
        chaseCatchDistance: 1.02,
        approachSpeedScale: 0.96,
        stalkSpeedScale: 0.52,
        pounceSpeedScale: 1.96,
        chaseSpeedScale: 1.38,
        startleSpookDistance: 2.75,
        missSpookDistance: 1.85,
        respawnMs: 32000,
        successHungryDelta: { hunger: -92, fatigue: 12, boredom: -10, stress: -3 },
        successCarryDelta: { fatigue: 10, boredom: -10, stress: -1 },
        successThought: 'runs the vole down.',
        chaseSuccessThought: 'cuts off the vole and finally pins it.',
        startledThought: 'breaks cover too soon and sends the vole streaking away.',
        missedThought: 'snaps at the vole and has to keep after it.',
        giveUpThought: 'abandons the vole when it slips into cover.',
        successSkillGain: 1.6,
        failureSkillGain: 0.65,
      },
    },
  },
  actionText: {
    patrolRouteLabels: ['outer bank', 'far reeds', 'channel edge', 'return sweep'],
    watchCampSummary: 'sits quietly and watches Clanmates and waterlines',
    paceSummary: 'paces a short line through the reeds and moss',
    selfGroomSummary: 'smooths down river-slick fur and settles racing thoughts',
    drinkWaterSummary: 'drinks from the river edge in quick steady laps',
    drinkWaterReason: (cat) => `${cat.name} is thirsty and heads for the waterline.`,
    fishFromBankSummary: 'settles at the bank, watches the waterline, and strikes for passing fish',
    fishFromBankReason: (cat) => `${cat.name} wants to fish from the river edge without wading into the current.`,
    relaxLabel: 'Relax Here',
    relaxSummary: (targetLabel) => `settles near ${targetLabel ?? 'the river'} and lets the camp slow around them`,
    relaxReason: (cat) => `${cat.name} wants a quieter perch.`,
    refreshHomeNestSummary: 'pulls together dry moss and carries it home to freshen a nest',
    refreshHomeNestReason: (cat) => `${cat.name} wants fresh bedding and a nest set properly again.`,
    gatherMossSummary: 'works moss free from roots and bank cover for nests and bedding',
    gatherMossReason: (cat) => `${cat.name} wants to keep RiverClan nests lined and dry.`,
    gatherHerbReason: (cat, herbLabel) =>
      herbLabel ? `${cat.name} heads out to collect ${herbLabel} for RiverClan's stores.` : `${cat.name} checks the herb patch.`,
    gatheredHerbThought: (cat, herbLabel) => `${cat.name} gathers ${herbLabel} for the medicine den.`,
    missedHerbGatherThought: (cat, herbLabel) => `${cat.name} reaches the ${herbLabel} patch too late to gather anything useful.`,
    patchRegrowingThought: (cat, herbLabel) => `${cat.name} finds the ${herbLabel} patch still growing back.`,
    practicePounceSummary: 'tests footing, springs, and reed-side turns in the hollow',
    sunOnStoneSummary: 'stretches across warm stone and lets damp fur dry in the sun',
    sunOnStoneReason: (cat) => `${cat.name} wants warmth, stillness, and a clean view of the river edge.`,
    scentMarkLabel: 'Scent-mark Reeds',
    scentMarkSummary: 'refreshes RiverClan scent at the reed edge',
    scentMarkReason: (cat) => `${cat.name} wants to reaffirm RiverClan ground.`,
  },
  herbs: {
    initialStores: createHerbInventory({
      catmint: 1,
      coltsfoot: 2,
      cobweb: 3,
      horsetail: 1,
      marigold: 2,
      dock: 1,
      'burdock-root': 1,
      tansy: 1,
      nettle: 1,
      comfrey: 1,
    }),
  },
  events: {
    definitions: riverClanEventDefinitions,
    testModeEventDescriptors: riverClanEventDefinitions.map(({ kind, label, severity }) => ({ kind, label, severity })),
    createJoinDecisionAlert: (kind, newcomerName) => ({
      tone: 'warning',
      kind: 'joining',
      title: `${newcomerName ?? 'The newcomer'} asks to join RiverClan`,
      message:
        kind === 'outsider-visit'
          ? 'They want to stay with RiverClan. Accept them into the Clan or deny them before the camp decides on its own.'
          : 'They want to stay with RiverClan. Accept them into the Clan or deny them before the camp decides on its own.',
    }),
    createStartAlert: (event, visitor) => {
      switch (event.kind) {
        case 'thunderstorm':
          return {
            tone: 'warning',
            kind: 'weather',
            title: 'Thunderheads break over camp',
            message: 'Rain lashes through the reeds. Cats caught outside will grow stressed and chilled until the storm passes.',
          }
        case 'whitecough-outbreak':
          return {
            tone: 'warning',
            kind: 'illness',
            title: 'Whitecough spreads through camp',
            message: 'A cold rasp passes from nest to nest, and Mudfur presses RiverClan toward dry rest before the cough deepens.',
          }
        case 'greencough-wave':
          return {
            tone: 'critical',
            kind: 'illness',
            title: 'Greencough tightens its grip',
            message: 'The camp fills with harsh coughing as weaker cases threaten to turn deadly without swift treatment.',
          }
        case 'infected-wound-fever':
          return {
            tone: 'warning',
            kind: 'illness',
            title: 'Old wounds turn fever-hot',
            message: 'Untreated scrapes and bites begin to burn, and Mudfur must keep them from festering further.',
          }
        case 'badger-raid':
          return {
            tone: 'critical',
            kind: 'predator',
            title: 'A badger crashes into camp',
            message: 'RiverClan surges to defend the camp. Cats may be injured in the fight.',
          }
        case 'dog-raid':
          return {
            tone: 'critical',
            kind: 'predator',
            title: 'A dog bursts through the reeds',
            message: 'The whole camp rallies against the intruder. This fight can badly injure or kill cats.',
          }
        case 'fox-raid':
          return {
            tone: 'warning',
            kind: 'predator',
            title: 'A fox noses into camp',
            message: 'RiverClan cats rush together to drive it back before it reaches the nests.',
          }
        case 'outsider-visit':
          return {
            tone: 'story',
            kind: 'visitor',
            title: `${visitor?.name ?? 'An outsider'} waits at the reeds`,
            message: 'An unfamiliar cat pauses near RiverClan camp, lingering at the edge while they decide whether it is safe to stay.',
          }
        case 'kittypet-join':
          return {
            tone: 'warning',
            kind: 'joining',
            title: `${visitor?.name ?? 'A kittypet'} strays into camp`,
            message: 'A housecat lingers near the camp edge, nosing through RiverClan scents as if they are deciding whether to stay.',
          }
      }
    },
    createResolutionAlert: (event, resolvedVisitor, admissionRecord) => {
      switch (event.kind) {
        case 'thunderstorm':
          return { tone: 'story', kind: 'weather', title: 'The thunderstorm moves on', message: 'Rain drips from the reeds, but RiverClan can breathe easier again.' }
        case 'whitecough-outbreak':
          return { tone: 'story', kind: 'illness', title: 'The coughing finally eases', message: 'Whitecough loosens its hold as the camp dries out and Mudfur\'s remedies begin to work.' }
        case 'greencough-wave':
          return { tone: 'story', kind: 'illness', title: 'The greencough crisis breaks', message: 'The sharpest edge of the sickness passes, leaving RiverClan tired but breathing easier again.' }
        case 'infected-wound-fever':
          return { tone: 'story', kind: 'illness', title: 'The fever leaves the wounds', message: 'Clean dressings and careful rest finally draw the heat out of RiverClan\'s worst injuries.' }
        case 'outsider-visit': {
          const visitor = resolvedVisitor?.name ?? 'The outsider'
          if (event.joinDecision === 'accept') {
            const subject = event.joinDecisionAutoResolved ? 'the outsider at the reeds' : 'the outsider'
            const formerNameClause = admissionRecord?.formerName ? ` once called ${admissionRecord.formerName}` : ''
            const newName = admissionRecord?.newName ?? resolvedVisitor?.name ?? 'their new Clanmate'
            const opening = event.joinDecisionAutoResolved
              ? `After the camp hesitates too long, RiverClan finally chooses for ${subject}${formerNameClause} and gives them the name ${newName}.`
              : `RiverClan accepts ${subject}${formerNameClause} into the Clan and gives them the name ${newName}.`
            return {
              tone: 'story',
              kind: 'joining',
              title: `${visitor} is welcomed into RiverClan`,
              message: admissionRecord?.ceremonyLine ? `${opening} ${admissionRecord.ceremonyLine}` : opening,
            }
          }

          if (event.joinDecision === 'deny') {
            return {
              tone: 'story',
              kind: 'joining',
              title: `${visitor} is turned away`,
              message: event.joinDecisionAutoResolved
                ? 'When no one answers in time, the outsider is denied a place and slips back beyond the reeds.'
                : 'RiverClan denies the outsider\'s request, and they retreat beyond the reeds.',
            }
          }

          return {
            tone: 'story',
            kind: 'visitor',
            title: `${visitor} leaves the camp edge`,
            message: 'The unfamiliar scent fades back beyond the reeds after a wary visit.',
          }
        }
        case 'kittypet-join': {
          const kittypet = resolvedVisitor?.name ?? 'The newcomer'
          if (event.joinDecision === 'accept') {
            const subject = event.joinDecisionAutoResolved ? 'the wandering kittypet' : 'the kittypet'
            const formerNameClause = admissionRecord?.formerName ? ` once called ${admissionRecord.formerName}` : ''
            const newName = admissionRecord?.newName ?? resolvedVisitor?.name ?? 'their new Clanmate'
            const opening = event.joinDecisionAutoResolved
              ? `After the camp hesitates too long, RiverClan finally chooses for ${subject}${formerNameClause} and gives them the name ${newName}.`
              : `RiverClan accepts ${subject}${formerNameClause} into the Clan and gives them the name ${newName}.`
            return {
              tone: 'story',
              kind: 'joining',
              title: `${kittypet} is welcomed into RiverClan`,
              message: admissionRecord?.ceremonyLine ? `${opening} ${admissionRecord.ceremonyLine}` : opening,
            }
          }

          if (event.joinDecision === 'deny') {
            return {
              tone: 'story',
              kind: 'joining',
              title: `${resolvedVisitor?.name ?? 'The kittypet'} is sent away`,
              message: event.joinDecisionAutoResolved
                ? 'When the camp waits too long to answer, the kittypet turns away without a place among RiverClan.'
                : 'RiverClan denies the kittypet\'s request, and the housecat slips back out of camp.',
            }
          }

          return {
            tone: 'story',
            kind: 'joining',
            title: `${resolvedVisitor?.name ?? 'The kittypet'} remains with RiverClan`,
            message: 'The newcomer stays in camp and begins learning Clan life.',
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
      message: `${previousLeaderName}'s death leaves RiverClan without a steady current, and ${newLeaderName} must carry the Clan through the reeds.`,
    }),
    createDeputySuccessionQueuedAlert: (newDeputyName, leaderName) => ({
      tone: 'story',
      kind: 'succession',
      title: `${newDeputyName} is chosen as deputy`,
      message: `${leaderName} marks ${newDeputyName} as the cat who will steady RiverClan's patrols and camp duties.`,
    }),
    createAuthorityVacancyAlert: (role) => {
      if (role === 'leader') {
        return {
          tone: 'critical',
          kind: 'succession',
          title: 'RiverClan has no leader',
          message: 'RiverClan is leaderless on the river, and the camp needs a new voice before grief turns into drift.',
        }
      }

      if (role === 'deputy') {
        return {
          tone: 'critical',
          kind: 'succession',
          title: 'RiverClan has no deputy',
          message: 'RiverClan stands without a deputy to steady patrols, nests, and the daily pull of camp life.',
        }
      }

      return {
        tone: 'warning',
        kind: 'succession',
        title: 'RiverClan has no medicine cat',
        message: 'RiverClan has lost the cat who keeps herbs and treatment in order. Illness and injury will press harder until some cat takes up that work.',
      }
    },
    createLeaderSuccessionCeremonyAlert: (newLeaderName) => ({
      tone: 'story',
      kind: 'succession',
      title: `${newLeaderName} rises to leadership`,
      message: `${newLeaderName} now stands as leader of RiverClan, carrying the Clan through grief and river-dark change.`,
    }),
    createDeputySuccessionCeremonyAlert: (newDeputyName, leaderName) => ({
      tone: 'story',
      kind: 'succession',
      title: `${newDeputyName} becomes deputy`,
      message: `${leaderName} names ${newDeputyName} deputy of RiverClan and places camp duty in their paws.`,
    }),
    createHerbLowAlert: (herbCount) => ({
      tone: 'warning',
      kind: 'survival',
      title: "RiverClan's herb stores are running low",
      message: `RiverClan is down to ${herbCount} herb bundle${herbCount === 1 ? '' : 's'}. Den care will tighten fast if more cats fall ill.`,
    }),
    createMossLowAlert: (mossCount) => ({
      tone: 'warning',
      kind: 'survival',
      title: "RiverClan's moss bedding is running thin",
      message: `RiverClan has only ${mossCount} moss bundle${mossCount === 1 ? '' : 's'} left for nests, poultices, and treatment bedding.`,
    }),
    predatorRaidInjuryThought: (catName, eventLabel) => `${catName} is hurt after fighting off ${eventLabel.toLowerCase()}.`,
    predatorRaidDefenseThought: (catName, eventLabel) => `${catName} helped drive off ${eventLabel.toLowerCase()}.`,
    predatorRaidDeathThought: (catName, eventLabel) => `${catName} falls defending RiverClan from ${eventLabel.toLowerCase()}.`,
    predatorRaidResolutionTitle: (eventLabel) => `${eventLabel} driven off`,
    predatorRaidResolutionMessage: (fallenCount, injuredCount) =>
      fallenCount > 0
        ? `${fallenCount} cat${fallenCount === 1 ? '' : 's'} died defending camp. ${injuredCount} more were hurt.`
        : injuredCount > 0
          ? `RiverClan drove the intruder away, but ${injuredCount} cat${injuredCount === 1 ? ' was' : 's were'} hurt.`
          : 'RiverClan drove the intruder back before any cat was seriously hurt.',
    starvationDeathThought: (catName) => `${catName} weakens from starvation and is mourned by RiverClan.`,
    dehydrationDeathThought: (catName) => `${catName} succumbs to thirst and is mourned by RiverClan.`,
    drownedDeathThought: (catName) => `${catName} slips beneath the river and is mourned by RiverClan.`,
  },
  narrative: {
    createNewcomerCeremonyLine: (speaker, origin, newName) => {
      if (!speaker) {
        return `The camp answers the new name in a low ripple of voices: "${newName}."`
      }

      if (speaker.id === 'leopardfur') {
        return origin === 'kittypet'
          ? `Leopardfur flicks her tail toward the dens. "${newName}," she says, "if you stay, you learn our ways for real."`
          : `Leopardfur's gaze stays hard, but she dips her head once. "${newName}," she says. "Stand with RiverClan and do not waste the chance."`
      }

      return origin === 'kittypet'
        ? `Crookedstar rests his tail across the newcomer's shoulder. "${newName}," he says, "let RiverClan be your kin now."`
        : `Crookedstar lifts his muzzle over the reeds. "${newName}," he says, "the river knows your scent now. Stand with RiverClan."`
    },
    formatNewcomerRelationshipWelcome: (speakerLabel, formerName, newName, clanmateName) =>
      `${speakerLabel} welcomed ${formerName} as ${newName}, and ${clanmateName} witnessed the naming.`,
    formatNewcomerRelationshipWitness: (clanmateName, formerName, newName) =>
      `${clanmateName} saw ${formerName} receive the name ${newName} and stay with RiverClan.`,
    describeAdmittedNewcomer: (cat, oldName, newName) => ({
      ageLabel: cat.ageLabel.includes('young') ? 'young RiverClan warrior' : 'RiverClan warrior',
      appearanceSummary: `${newName} is a ${cat.appearance.furColor} RiverClan warrior with ${cat.appearance.markings}.`,
      story:
        cat.origin === 'kittypet'
          ? `${newName} was welcomed into RiverClan after first arriving as ${oldName}, and now has to prove that soft-pawed curiosity can become true Clan skill.`
          : `${newName} was welcomed into RiverClan after first arriving as ${oldName}, and is learning what it means to stay loyal instead of merely surviving alone.`,
      backstoryAddition:
        cat.origin === 'kittypet'
          ? `When RiverClan accepted ${oldName}, they gave them the warrior name ${newName}, trading a house-name for a promise to learn, hunt, and stand beside the Clan.`
          : `When RiverClan accepted ${oldName}, they gave them the warrior name ${newName}, marking the moment a drifting outsider was asked to stand and stay with the Clan.`,
      recentThought:
        cat.origin === 'kittypet'
          ? `${newName} is trying to live up to the name RiverClan has trusted them with.`
          : `${newName} is still startled that RiverClan has given them both shelter and a true Clan name.`,
    }),
    createNewbornAppearanceSummary: (primaryFurColor, secondaryMarkings) =>
      `An unnamed RiverClan kit with ${primaryFurColor} fur and hints of ${secondaryMarkings}.`,
    createNewbornStory: (motherName, fatherName) => `A newborn RiverClan kit born to ${motherName}${fatherName ? ` and ${fatherName}` : ''}.`,
    createNewbornBackstory: (motherName, fatherName) =>
      `This kit was born in RiverClan's nursery to ${motherName}${fatherName ? ` and ${fatherName}` : ''}.`,
    createKitLifecycleText: (kitName, relationLine, role, moonAge) => {
      if (role === 'kit') {
        return {
          story: `${kitName} is a RiverClan kit born${relationLine}.`,
          backstory: `${kitName} was born in RiverClan's nursery${relationLine}.`,
          ageLabel: moonAge < 1 ? 'newborn kit' : moonAge < 3.5 ? 'young kit' : 'kit',
        }
      }

      if (role === 'apprentice') {
        return {
          story: `${kitName} is a RiverClan apprentice learning the river ways after being born${relationLine}.`,
          backstory: `${kitName} was born in RiverClan and later received their apprentice name in a clan ceremony.`,
          ageLabel: moonAge < 8 ? 'young apprentice' : 'apprentice',
        }
      }

      return {
        story: `${kitName} is a RiverClan warrior who was born${relationLine}.`,
        backstory: `${kitName} was born in RiverClan, trained as an apprentice, and later received a warrior name in ceremony.`,
        ageLabel: moonAge < 18 ? 'young warrior' : 'warrior',
      }
    },
    createKitAppearanceSummary: (kitName, furColor, markings) => `${kitName} is a ${furColor} RiverClan kit with ${markings}.`,
    createKitNamingThought: (kitName, source) =>
      source === 'manual'
        ? `${kitName} has just received a clan name in the nursery.`
        : `${kitName} has been given a RiverClan name while the camp kept moving around the nursery.`,
    createWarriorCeremonyThought: (leaderName, catName) => `${leaderName} has spoken ${catName}'s warrior name before RiverClan.`,
    createWarriorCeremonyMessage: (leaderName, catName) => `${leaderName} names ${catName} a RiverClan warrior after their apprentice moons are complete.`,
    createLeaderSuccessionQueuedThought: (catName, previousLeaderName) => `${previousLeaderName}'s death has turned the current toward ${catName}'s leadership.`,
    createDeputySuccessionQueuedThought: (catName, leaderName) => `${leaderName} will soon place RiverClan's deputy duties in ${catName}'s paws.`,
    createLeaderSuccessionCeremonyThought: (catName) => `${catName} carries RiverClan's leadership like a new current through camp.`,
    createDeputySuccessionCeremonyThought: (catName, leaderName) => `${leaderName} has placed RiverClan's patrols and camp duties in ${catName}'s paws.`,
    createSettledInThought: (catName) => `${catName} has begun to feel like a true RiverClan cat instead of a newcomer on sufferance.`,
    createSettledInAlert: (catName) => ({
      tone: 'story',
      kind: 'joining',
      title: `${catName} settles into RiverClan`,
      message: `${catName} is no longer treated as a stranger at the reeds and is starting to belong in camp for real.`,
    }),
  },
  text: {
    describeFallenMarker: (marker) => `${marker.catName}'s memorial cairn marks where RiverClan remembers a life lost to ${marker.cause.replace('-', ' ')}.`,
    describePredatorRaid: (event) => {
      switch (event.kind) {
        case 'dog-raid':
          return 'A hostile dog is on the island camp. RiverClan is holding the bank paths and trying to keep it away from the dens.'
        case 'badger-raid':
          return 'A badger is tearing through camp. RiverClan is forcing it back toward the crossings before it can break the den line.'
        case 'fox-raid':
          return 'A fox is slipping through the reeds and testing the bank line while RiverClan closes ranks around camp.'
        default:
          return event.label
      }
    },
    describeUrgentCareReason: (cat) => {
      if (cat.condition.illnessType === 'greencough') {
        return 'is fighting greencough and needs den care'
      }
      if (cat.condition.illnessType === 'whitecough') {
        return 'shows whitecough signs from damp river chill'
      }
      if (cat.condition.illnessType === 'fever') {
        return 'has fever-hot wounds that need steady treatment'
      }
      if (cat.condition.injuryType) {
        return `is slowed by ${cat.condition.injuryType.replace('-', ' ')} and needs careful tending`
      }
      if (cat.condition.exposure >= 44) {
        return 'is chilled through from damp and exposure'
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
      return `${seasonLabel} river chill x${risk.respiratoryRiskMultiplier.toFixed(2)} • Herbs ${condition.herbLow ? 'low' : 'steady'} • Moss ${condition.mossLow ? 'thin' : 'steady'}`
    },
    formatNoUrgentCareMessage: () => 'No urgent medicine cases are crowding the den right now.',
    thunderstormThought: (catName) => `${catName} flattens their ears against thunder over the river.`,
    landPreyStalkThought: (catName) => `${catName} creeps low through the reeds.`,
  },
  naming: {
    generatedNarrativeData: {
      outsider: {
        names: [
          'Reed',
          'Minnow',
          'Rush',
          'Marsh',
          'Pike',
          'Willow',
          'Heron',
          'Flint',
          'Drift',
          'Sorrel',
          'Bracken',
          'Cedar',
          'Otter',
          'Mallow',
          'Slate',
          'Gorse',
          'Pebble',
          'Rowan',
          'Sedge',
          'Thistle',
          'Moss',
          'Dusk',
          'Ripple',
          'Briar',
          'Tawny',
          'Wren',
          'Aspen',
          'Cinder',
          'Hollow',
          'Clover',
          'Fallow',
          'Kestrel',
          'Nettle',
          'Plover',
          'Rain',
          'Tern',
          'Soot',
          'Cloud',
          'Fawn',
          'Lark',
          'Stone',
          'Fern',
          'Mink',
          'Bramble',
          'Rook',
          'Cress',
          'Loam',
          'Aster',
        ],
        ageLabels: ['young adult outsider', 'adult outsider', 'seasoned outsider', 'rangy outsider'],
        arrivalSummaries: [
          'and lingers at the edge of camp as if measuring every scent before taking another step.',
          'with river-mud on their paws and the look of a cat who has slept lightly for many nights.',
          'and watches the den entrances first, as though learning where safety would have to come from.',
          'with the practiced stillness of someone used to deciding whether a place can be trusted.',
          'and studies RiverClan in careful silence before daring to ask for shelter.',
          'looking worn by travel but stubborn enough to keep searching for steadier ground.',
          'carrying the scent of far-off reeds and the guarded posture of a cat who rarely stops moving.',
          'with wary eyes and the unmistakable hunger of a cat looking for rules that might finally hold.',
        ],
        backstoryPast: [
          'spent past leaf-bares in an abandoned ferry shed and the warmer seasons following vole runs along the marsh edge.',
          'grew used to sleeping in haylofts, drainage pipes, and under willow roots whenever the weather turned rough.',
          'has crossed barnpaths, ditch banks, and half-flooded meadows without ever keeping one shelter for long.',
          'learned young that a quiet copse can turn dangerous the moment another hungry cat decides it belongs to them.',
          'made a life out of narrow escapes, borrowed resting places, and watching the sky for weather before the rain reached the ground.',
          'spent moons trailing fishing camps and river paths, eating where they could and moving on before trouble settled in.',
          'has lived by reading bird alarms, wind shifts, and the difference between a fox trail and a dog trail in damp soil.',
          'knows the smell of floodwater, bad shelter, and waking up before dawn because a strange cat came too close in the night.',
          'once drifted between orchard fences and reed beds, never staying longer than the next challenge over food.',
          'has slept alone often enough that silence now feels safer than most promises.',
        ],
        backstoryCatalysts: [
          'A hard season with a sharp-tempered rogue taught them that surviving beside another cat is not the same as belonging anywhere.',
          'After floodwater swallowed their last hiding place, wandering started to feel more dangerous than asking for help.',
          'Losing a traveling companion near the thunderpath left them tired of measuring every sunrise alone.',
          'When prey thinned and border fights thickened, even pride stopped looking like a useful nestmate.',
          'A string of stolen meals and colder nights convinced them that drifting forever was only another kind of slow defeat.',
          'The last group they tried to run beside turned on them the moment food ran short, and they have been looking for steadier rules since.',
          'A brush with dogs near a riverside track made temporary shelter feel far less certain than a defended camp.',
          'Their old route closed when Twolegs cleared the brambles and left the ground too open to trust.',
          'A moon of constant rain pushed them away from familiar paths and toward the scentlines of cats who at least seemed organized.',
          'After one too many nights spent choosing between hunger and danger, they decided to risk asking rather than keep disappearing.',
        ],
        backstoryHabits: [
          'They move like a cat used to sleeping with one eye open, eating fast, and memorizing every exit before resting.',
          'They can feed themself and vanish quickly, but sharing space without bristling still takes effort.',
          'They know weather, hunger, and border trouble well, though comfort still makes them suspicious.',
          'They are good at reading danger from a distance, yet slow to trust any promise that sounds too easy.',
          'They have survived by staying useful, quiet, and hard to corner, which makes softer routines feel unfamiliar.',
          'They carry the habits of a drifter: light sleep, quick meals, and the instinct to keep moving before someone can drive them off.',
          'They do not spook easily at wild sounds, but crowded dens and easy warmth still feel like something that could be taken away.',
          'They know how to hunt for themself and defend a scrap of ground, yet the idea of resting without guarding it is still strange.',
        ],
        backstoryGoals: [
          'RiverClan interests them because a defended camp sounds steadier than another season of drifting.',
          'They are testing whether this Clan makes room for strangers without demanding weakness from them first.',
          'They do not expect kindness for free, but they are tired of spending every dawn alone.',
          'What they want most is not comfort but a place where effort might finally add up to something lasting.',
          'They would rather earn a hard place among loyal cats than keep winning empty scraps by themself.',
          'If RiverClan can offer structure without cruelty, they are willing to learn how to stay.',
          'They are not asking for softness so much as a reason to stop scanning every horizon for the next disaster.',
          'Part of them still expects to be turned away, but they came anyway because the hope of belonging finally outweighed the risk.',
        ],
        thoughts: [
          'is listening for whether RiverClan sounds like shelter or another temporary stop.',
          'is trying not to look desperate while waiting to see how the camp answers.',
          'keeps counting exits even while imagining what it would feel like to stay.',
          'does not trust easy welcomes yet, but wants to.',
          'is braced for rejection and annoyed by how much that possibility matters.',
          'is studying every face in camp and wondering who decides if strangers get a chance.',
          'is telling themself that asking was wiser than another moon alone, even if the answer stings.',
          "is measuring the silence after every word as if it might reveal RiverClan's true intent.",
        ],
        tendencies: [
          'sleeps lightly and wakes at the first odd sound',
          'eats quickly as if food might vanish',
          'tests exits before settling anywhere new',
          'shares prey only after trust has been earned',
          'reads patrol routes faster than den gossip',
          'prefers clear rules over vague promises',
          'keeps their worries hidden behind dry humor',
          'notices weather shifts before most cats do',
          'offers help before asking for comfort',
          'guards hard-won trust carefully',
          'watches border traffic out of habit',
          'works through nerves by staying busy',
          'bristles at pity but respects competence',
          'trusts actions sooner than speeches',
          'takes a while to relax around full dens',
          'would rather prove worth than ask twice',
        ],
      },
      kittypet: {
        names: [
          'Milo',
          'Poppy',
          'Jasper',
          'Luna',
          'Patch',
          'Daisy',
          'Bella',
          'Archie',
          'Tilly',
          'Pepper',
          'Mabel',
          'Oliver',
          'Honey',
          'Theo',
          'Maisie',
          'Coco',
          'Maple',
          'Toby',
          'Rosie',
          'Alfie',
          'Clementine',
          'Nibs',
          'Olive',
          'Gingersnap',
          'Saffy',
          'Benny',
          'Cricket',
          'Juniper',
          'Momo',
          'Pickle',
          'Fig',
          'Teddy',
          'Bonnie',
          'Nori',
          'Biscuit',
          'Clover',
          'Pumpkin',
          'Percy',
          'Gemma',
          'Sprout',
          'Mocha',
          'Pippa',
          'Sunny',
          'Button',
          'Marbles',
          'Gigi',
          'Elio',
          'Dottie',
        ],
        ageLabels: ['young adult kittypet', 'adult kittypet', 'soft-pawed kittypet', 'house-born kittypet'],
        arrivalSummaries: [
          'and hesitates over every wild scent as though the whole camp is louder than they expected.',
          'with brushed fur, uncertain paws, and the unmistakable caution of a cat raised behind fences.',
          'trying to stand bravely even though the reeds, mud, and prey-scents are all new at once.',
          'and keeps flicking their ears toward every rustle like they have never had to sort so many sounds before.',
          'looking curious and out of place in equal measure, but still hopeful enough to stay.',
          'and pauses often, as if Clan life is exciting right up until it moves too fast.',
          'with the tidy look of a cat who knows comfort better than hardship and knows it.',
          'trying to hide how unfamiliar wet earth, sharp wind, and wild prey feel beneath the bravado.',
        ],
        backstoryPast: [
          'grew up in a warm Twoleg nest where meals arrived on schedule and rain only mattered when it hit the windows.',
          'spent most mornings on a fence above a tidy garden, watching birds instead of learning how to catch them.',
          'used to sleep on folded blankets, patrol a narrow yard, and complain if dew touched their paws before sunrise.',
          'was raised in a den full of soft voices, polished floors, and food bowls that never asked them to earn a bite.',
          'knows the sounds of kettles, hinges, and rustling treat bags better than the smell of vole trails.',
          'passed many easy seasons basking on stone walls and porches while the hardest decision each day was which sunspot to claim.',
          'learned people, routines, and open doors long before they learned what reeds sound like in a strong wind.',
          'spent more time being admired for glossy fur than being taught anything useful about surviving outdoors.',
          'used to watch strays from behind a gate and imagine the wild as something daring but somehow still tidy.',
          'knows cozy corners, chiming bowls, and windowsills by heart, but not the pace or danger of Clan life.',
        ],
        backstoryCatalysts: [
          'When their Twolegs moved away, the silence that followed felt bigger than the whole house.',
          'A broken garden gate tempted them farther out each evening until the way home no longer smelled certain.',
          'After a dog tore through the yard, staying behind the fence stopped feeling safe.',
          'Their house filled with strangers, barking noise, and locked doors, so leaving started to feel easier than staying.',
          'The bowls became less regular, the windows stayed dark, and comfort slowly stopped being something they could count on.',
          'A storm night carried them farther from the porch than they had ever dared before, and pride kept them from turning back at once.',
          'They followed the smell of fish and open water farther than intended, then discovered the path home was not simple after all.',
          'The freedom they used to daydream about arrived suddenly and with much less softness than promised.',
          'They slipped out chasing a moth, a bird, and then the thrill of not being told no, only to find the world did not shrink again afterward.',
          'A season of lonely windows and less attention made the wide outdoors seem worth the risk, right until it actually became real.',
        ],
        backstoryHabits: [
          'They still expect shelter to be close, food to be predictable, and danger to announce itself before arriving.',
          'They know how to charm, listen, and read moods quickly, but wild hunting leaves them clumsy and late on the leap.',
          'They are sociable and eager, yet mud, cold water, and prey that fights back all unsettle them.',
          'They have good manners for dens and shared spaces, but very little practice with hunger, weather, or sleeping rough.',
          'They try hard to look capable even while every rabbit scent and reed-shadow pulls their attention in the wrong direction.',
          'They are used to company and routine, which makes the harsh parts of the forest feel bigger than they do for most outsiders.',
          'They startle at sudden wild movement, hesitate over uncertain ground, and still think in terms of doors, paths, and bowls.',
          'They learn quickly when someone is patient, but the skills Clan cats take for granted are almost all new to them.',
        ],
        backstoryGoals: [
          'RiverClan frightens them, but its shared routines feel more real than any empty house behind them.',
          'They want a place where they can belong without depending on Twoleg kindness ever again.',
          'What they lack in survival experience, they are trying to make up for with openness and determination.',
          'They are hoping Clan life can turn curiosity into competence before the wild scares them back out of it.',
          'They know they are unproven, but they would rather learn the hard way than return to a life that no longer feels like home.',
          "The camp's structure appeals to them because they have always trusted routines more than bravado.",
          'They are chasing the idea that somewhere outside the fence there might still be a family willing to teach them.',
          'Part of them misses every cushion already, but a larger part wants to become the sort of cat who can stay.',
        ],
        thoughts: [
          'is trying not to show how lost the wild still feels.',
          'wants to look brave even though every scent in camp is new.',
          'is wondering if RiverClan can teach them before the forest embarrasses them again.',
          'misses easy comfort and hates that it still matters this much.',
          'is counting calm faces and hoping somebody sees effort instead of clumsiness.',
          'is still startled by how loud reeds, prey, and open sky can be together.',
          'is trying to remember that asking for a chance was the brave part, not the easy part.',
          'is deciding that being inexperienced is better than going back to a life that already let them go.',
        ],
        tendencies: [
          'seeks company quickly when the camp grows tense',
          'gets distracted by sudden movement in the reeds',
          'tries to be helpful even when unsure how',
          'hesitates around rough weather and cold mud',
          'learns best from patient cats nearby',
          'covers nerves with chatter and curiosity',
          'misses soft nests more than they admit',
          'notices comfort details before danger signs',
          'wants clear routines to follow',
          'is eager to impress and easy to embarrass',
          'approaches strangers faster than prey',
          'expects shared spaces to stay orderly',
          'tries again after mistakes instead of sulking long',
          'reads moods better than hunting trails',
          'prefers reassurance before risky tasks',
          'watches skilled cats closely to copy them later',
        ],
      },
    },
    warriorNames: {
      genericPrefixes: RIVERCLAN_GENERIC_PREFIXES,
      genericSuffixes: RIVERCLAN_GENERIC_SUFFIXES,
      clanReadyKittypetPrefixes: ['Maple', 'Clover', 'Juniper', 'Olive', 'Fig', 'Pepper', 'Poppy', 'Daisy', 'Cricket', 'Sunny', 'Sprout'],
      furColorPrefixes: {
        gray: ['Mist', 'Fog', 'Pebble', 'Silver', 'Brook'],
        dark: ['Shade', 'Night', 'Soot', 'Smoke', 'Crow'],
        brown: ['Mud', 'Otter', 'Mink', 'Bracken', 'Briar'],
        white: ['Foam', 'Shell', 'Dapple', 'Frost', 'Ivory'],
        gold: ['Tawny', 'Sun', 'Honey', 'Dawn', 'Sedge'],
      },
      patternPrefixes: {
        'spotted-tabby': ['Speckle', 'Dapple', 'Leopard', 'Spot'],
        mottled: ['Mottle', 'Patch', 'Sedge', 'Otter'],
        smoky: ['Smoke', 'Soot', 'Ash', 'Shade'],
        solid: ['Rain', 'Stone', 'Mist', 'Ripple'],
      },
      eyeColorPrefixes: {
        green: ['Willow', 'Moss', 'Reed', 'Fern'],
        blue: ['Ripple', 'Ice', 'Brook', 'Wave'],
        amber: ['Sedge', 'Dawn', 'Otter', 'Honey'],
      },
      buildPrefixes: {
        broad: ['Stone', 'Boulder', 'Otter'],
        light: ['Swift', 'Willow', 'Minnow'],
        steady: ['Reed', 'Drift', 'Pebble'],
      },
      tailSuffixes: {
        plumed: ['tail', 'feather', 'plume'],
        bushy: ['tail', 'fur', 'pelt'],
        sleek: ['stream', 'reed', 'whisker'],
      },
      buildSuffixes: {
        broad: ['claw', 'pelt', 'shoulder'],
        light: ['step', 'skip', 'leap'],
        steady: [],
      },
      boldSuffixes: ['claw', 'storm', 'leap'],
      patientSuffixes: ['watch', 'pool', 'current'],
      playfulSuffixes: ['splash', 'skip', 'song'],
      socialSuffixes: ['song', 'heart', 'whisker'],
    },
    createGeneratedEventCanonNote: (origin) => ({
      source: 'Generated RiverClan event',
      confidence: 'inference',
      note:
        origin === 'kittypet'
          ? 'A procedurally generated kittypet arrival created by the event system, not a named book character.'
          : 'A procedurally generated outsider visitor created by the event system, not a named book character.',
    }),
    generatedBirthCanonNote: {
      source: 'Generated RiverClan birth',
      confidence: 'inference',
      note: 'A gameplay-generated RiverClan kit born during the simulation, not a book-canon profile.',
    },
  },
}