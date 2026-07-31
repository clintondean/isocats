import { createHerbInventory } from '../herbs'
import type { ClanContentProvider, WorldEventDefinition } from './contract'

const SKY_GENERIC_PREFIXES = ['Sky', 'Stone', 'Wren', 'Pine', 'Echo', 'Cloud', 'Gorge', 'Sparrow', 'Cliff', 'Petal'] as const
const SKY_GENERIC_SUFFIXES = ['climb', 'flight', 'step', 'song', 'claw', 'watch', 'leap', 'tail', 'fall', 'wing'] as const

const skyClanEventDefinitions: readonly WorldEventDefinition[] = [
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

export const skyClanContent: ClanContentProvider = {
  clanId: 'sky',
  clanName: 'SkyClan',
  prey: {
    supportedKinds: ['bird', 'mouse'],
    describePrey: (prey) => {
      switch (prey.kind) {
        case 'bird':
          return 'A quick ground bird that survives on sharp watchfulness and abrupt bursts away from the ledges.'
        case 'mouse':
          return 'A stone-country mouse that trusts crevices, shelf edges, and split-second darts for safety.'
        default:
          return `${prey.label} is prey SkyClan can track along ledges and pine-shadowed shelves.`
      }
    },
    behaviorByKind: {
      bird: { idleSpeed: 1.12, fleeSpeed: 3.45, alertRadius: 5.7, idleRadius: 0.56, maxRadius: 4, zigZag: 0.48 },
      mouse: { idleSpeed: 0.86, fleeSpeed: 3.05, alertRadius: 5, idleRadius: 0.52, maxRadius: 3.3, zigZag: 0.42 },
    },
    actions: [
      {
        id: 'sky-hunt-bird',
        preyKind: 'bird',
        label: 'Spring Bird',
        huntType: 'land',
        durationMs: 4100,
        cooldownMs: 9000,
        summary: 'sets up beneath a ledge and explodes upward after a bird',
        reason: (cat) => `${cat.name} wants to time a clean leap for a bird.`,
        fatigueLimit: 84,
        hungerWeight: 0.58,
        hunterBiasWeight: 0.28,
        scoreBonus: 8,
        traitWeights: [{ trait: 'playfulness', weight: 0.08 }],
      },
      {
        id: 'sky-hunt-mouse',
        preyKind: 'mouse',
        label: 'Hunt Mouse',
        huntType: 'land',
        durationMs: 3800,
        cooldownMs: 8600,
        summary: 'threads along stone shelves after a mouse',
        reason: (cat) => `${cat.name} wants to catch a mouse before it vanishes into stone cracks.`,
        fatigueLimit: 86,
        hungerWeight: 0.56,
        hunterBiasWeight: 0.28,
        scoreBonus: 6,
        traitWeights: [{ trait: 'patience', weight: 0.08 }],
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
        successThought: 'catches the bird before it can burst clear of the ledge.',
        chaseSuccessThought: 'keeps the bird low and finally drags it down.',
        startledThought: 'shows too soon and sends the bird beating away in a burst.',
        missedThought: 'misses the bird on the first leap and scrambles after it.',
        giveUpThought: 'lets the bird keep the height and distance it earned.',
        successSkillGain: 1.6,
        failureSkillGain: 0.66,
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
        successThought: 'pins the mouse cleanly along the stone shelf.',
        chaseSuccessThought: 'cuts the mouse off at a crevice and finally pins it.',
        startledThought: 'shows too early and sends the mouse streaking into the cracks.',
        missedThought: 'misses the mouse by a whisker and lunges after it.',
        giveUpThought: 'lets the mouse vanish into a safer crevice.',
        successSkillGain: 1.52,
        failureSkillGain: 0.62,
      },
    },
  },
  actionText: {
    patrolRouteLabels: ['high ledge', 'pine shelf', 'rim turn', 'camp return'],
    watchCampSummary: 'sits quietly and watches Clanmates and the ledge approaches',
    paceSummary: 'paces a short line along stone shelves and pine shadow',
    selfGroomSummary: 'smooths stone-dust from their fur and settles restless thoughts',
    drinkWaterSummary: 'drinks from the spring basin in quick clear laps',
    drinkWaterReason: (cat) => `${cat.name} is thirsty and heads for the spring basin.`,
    fishFromBankSummary: 'waits by the spring basin and watches the water without straying far',
    fishFromBankReason: (cat) => `${cat.name} wants a quieter stop near water before climbing again.`,
    relaxLabel: 'Settle Here',
    relaxSummary: (targetLabel) => `settles near ${targetLabel ?? 'the warm shelf'} and lets the height quiet their thoughts`,
    relaxReason: (cat) => `${cat.name} wants stillness, height, and room to think.`,
    refreshHomeNestSummary: 'pulls together moss and grass for a home nest',
    refreshHomeNestReason: (cat) => `${cat.name} wants their nest dry and secure against stone and wind.`,
    gatherMossSummary: 'works moss and grass loose for nests and medicine',
    gatherMossReason: (cat) => `${cat.name} wants to keep SkyClan bedding ready in the driest places.`,
    gatherHerbReason: (cat, herbLabel) =>
      herbLabel ? `${cat.name} heads out to gather ${herbLabel} from the shelves and crevices before it is stripped away.` : `${cat.name} checks the herb patch.`,
    gatheredHerbThought: (cat, herbLabel) => `${cat.name} gathers ${herbLabel} for Echosong's stores.`,
    missedHerbGatherThought: (cat, herbLabel) => `${cat.name} reaches the ${herbLabel} patch too late to gather anything useful.`,
    patchRegrowingThought: (cat, herbLabel) => `${cat.name} finds the ${herbLabel} patch still growing back.`,
    practicePounceSummary: 'tests leaps, balance, and sharp landings in the hollow',
    sunOnStoneSummary: 'stretches across the warm shelf and watches the gorge below',
    sunOnStoneReason: (cat) => `${cat.name} wants warmth, stillness, and a clear view along the ledges.`,
    scentMarkLabel: 'Scent-mark Ledge',
    scentMarkSummary: 'refreshes SkyClan scent along the ledge approach',
    scentMarkReason: (cat) => `${cat.name} wants to reaffirm SkyClan ground.`,
  },
  herbs: {
    initialStores: createHerbInventory({
      comfrey: 2,
      coltsfoot: 2,
      marigold: 2,
      dock: 1,
      'burdock-root': 1,
      cobweb: 2,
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
            title: 'Storm rain lashes the ledges',
            message: 'Rain hammers the gorge camp. Cats caught outside will grow stressed and chilled until the storm passes.',
          }
        case 'whitecough-outbreak':
          return {
            tone: 'warning',
            kind: 'illness',
            title: 'Whitecough spreads through camp',
            message: 'A rough cough passes through the nests, and Echosong pushes SkyClan toward rest before it deepens.',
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
            message: 'Untreated scratches and bad landings begin to burn, and Echosong has to stretch every herb bundle further.',
          }
        case 'badger-raid':
          return {
            tone: 'critical',
            kind: 'predator',
            title: 'A badger crashes into camp',
            message: 'SkyClan surges together to defend the ledges. Cats may be badly injured in the fight.',
          }
        case 'dog-raid':
          return {
            tone: 'critical',
            kind: 'predator',
            title: 'A dog bursts into camp',
            message: 'The whole camp rallies against the intruder. This fight can badly injure or kill cats.',
          }
        case 'fox-raid':
          return {
            tone: 'warning',
            kind: 'predator',
            title: 'A fox slips into camp',
            message: 'SkyClan rushes to drive it back before it reaches the nests.',
          }
        case 'outsider-visit':
          return {
            tone: 'story',
            kind: 'visitor',
            title: `${visitor?.name ?? 'An outsider'} waits on the ledge`,
            message: 'An unfamiliar cat lingers near the narrow ledge approach, studying the height and the cats who already belong there.',
          }
        case 'kittypet-join':
          return {
            tone: 'warning',
            kind: 'joining',
            title: `${visitor?.name ?? 'A kittypet'} strays near camp`,
            message: 'A housecat hovers near the gorge approach, unsettled by the height and the rough footing underpaw.',
          }
      }
    },
    createResolutionAlert: (event, resolvedVisitor, admissionRecord) => {
      switch (event.kind) {
        case 'thunderstorm':
          return { tone: 'story', kind: 'weather', title: 'The storm moves on', message: 'The rain eases off the ledges, and SkyClan can breathe easier again.' }
        case 'whitecough-outbreak':
          return { tone: 'story', kind: 'illness', title: 'The coughing finally eases', message: 'Whitecough loosens its hold as the nests dry out and treatment starts to work.' }
        case 'greencough-wave':
          return { tone: 'story', kind: 'illness', title: 'The greencough crisis breaks', message: 'The sharpest edge of the sickness passes, leaving SkyClan tired but steady again.' }
        case 'infected-wound-fever':
          return { tone: 'story', kind: 'illness', title: 'The fever leaves the wounds', message: 'Clean dressings and careful rest finally draw the heat out of the camp\'s worst injuries.' }
        case 'outsider-visit': {
          const visitor = resolvedVisitor?.name ?? 'The outsider'
          if (event.joinDecision === 'accept') {
            const newName = admissionRecord?.newName ?? resolvedVisitor?.name ?? 'their new Clanmate'
            const opening = event.joinDecisionAutoResolved
              ? `After the camp hesitates too long, SkyClan finally chooses for the outsider and gives them the name ${newName}.`
              : `SkyClan accepts the outsider and gives them the name ${newName}.`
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
                ? 'When no one answers in time, the outsider is denied a place and slips back beyond the gorge paths.'
                : 'SkyClan denies the outsider\'s request, and they retreat back into the gorge.',
            }
          }

          return {
            tone: 'story',
            kind: 'visitor',
            title: `${visitor} leaves the camp edge`,
            message: 'The unfamiliar scent fades back along the ledges after a wary visit.',
          }
        }
        case 'kittypet-join': {
          const kittypet = resolvedVisitor?.name ?? 'The newcomer'
          if (event.joinDecision === 'accept') {
            const newName = admissionRecord?.newName ?? resolvedVisitor?.name ?? 'their new Clanmate'
            const opening = event.joinDecisionAutoResolved
              ? `After the camp hesitates too long, SkyClan finally chooses for the kittypet and gives them the name ${newName}.`
              : `SkyClan accepts the kittypet and gives them the name ${newName}.`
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
                ? 'When the camp waits too long to answer, the kittypet turns away without a place among SkyClan.'
                : 'SkyClan denies the kittypet\'s request, and the housecat picks its way back down the path.',
            }
          }

          return {
            tone: 'story',
            kind: 'joining',
            title: `${kittypet} remains with SkyClan`,
            message: 'The newcomer stays in camp and begins learning the balance and grit of ledge life.',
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
      message: `${previousLeaderName}'s death leaves SkyClan without its leading voice, and ${newLeaderName} must hold the ledges steady through the loss.`,
    }),
    createDeputySuccessionQueuedAlert: (newDeputyName, leaderName) => ({
      tone: 'story',
      kind: 'succession',
      title: `${newDeputyName} is chosen as deputy`,
      message: `${leaderName} marks ${newDeputyName} as the cat who will keep SkyClan's patrols and camp duties steady on the ledges.`,
    }),
    createAuthorityVacancyAlert: (role) => {
      if (role === 'leader') {
        return {
          tone: 'critical',
          kind: 'succession',
          title: 'SkyClan has no leader',
          message: 'SkyClan is leaderless on the ledges, and the camp needs a steady voice before grief loosens its footing.',
        }
      }

      if (role === 'deputy') {
        return {
          tone: 'critical',
          kind: 'succession',
          title: 'SkyClan has no deputy',
          message: 'SkyClan stands without a deputy to keep patrols, hunting, and the narrow camp approaches in order.',
        }
      }

      return {
        tone: 'warning',
        kind: 'succession',
        title: 'SkyClan has no medicine cat',
        message: 'SkyClan has lost the cat who keeps herbs and treatment in order. Illness and injuries will press harder until another cat takes up that work.',
      }
    },
    createLeaderSuccessionCeremonyAlert: (newLeaderName) => ({
      tone: 'story',
      kind: 'succession',
      title: `${newLeaderName} rises to leadership`,
      message: `${newLeaderName} now stands as leader of SkyClan, carrying the Clan through grief without letting it lose the ledges.`,
    }),
    createDeputySuccessionCeremonyAlert: (newDeputyName, leaderName) => ({
      tone: 'story',
      kind: 'succession',
      title: `${newDeputyName} becomes deputy`,
      message: `${leaderName} names ${newDeputyName} deputy of SkyClan and places camp duty in their paws.`,
    }),
    createHerbLowAlert: (herbCount) => ({
      tone: 'warning',
      kind: 'survival',
      title: "SkyClan's herb stores are running low",
      message: `SkyClan is down to ${herbCount} herb bundle${herbCount === 1 ? '' : 's'}. The medicine den will have little slack if more cats fall ill.`,
    }),
    createMossLowAlert: (mossCount) => ({
      tone: 'warning',
      kind: 'survival',
      title: "SkyClan's moss bedding is running thin",
      message: `SkyClan has only ${mossCount} moss bundle${mossCount === 1 ? '' : 's'} left for nests and treatment bedding.`,
    }),
    predatorRaidInjuryThought: (catName, eventLabel) => `${catName} is hurt after helping drive off ${eventLabel.toLowerCase()}.`,
    predatorRaidDefenseThought: (catName, eventLabel) => `${catName} helped drive off ${eventLabel.toLowerCase()} from camp.`,
    predatorRaidDeathThought: (catName, eventLabel) => `${catName} falls defending SkyClan from ${eventLabel.toLowerCase()}.`,
    predatorRaidResolutionTitle: (eventLabel) => `${eventLabel} driven off`,
    predatorRaidResolutionMessage: (fallenCount, injuredCount) =>
      fallenCount > 0
        ? `${fallenCount} cat${fallenCount === 1 ? '' : 's'} died defending camp. ${injuredCount} more were hurt.`
        : injuredCount > 0
          ? `SkyClan drove the intruder away, but ${injuredCount} cat${injuredCount === 1 ? ' was' : 's were'} hurt.`
          : 'SkyClan drove the intruder back before any cat was seriously hurt.',
    starvationDeathThought: (catName) => `${catName} weakens from starvation and is mourned by SkyClan.`,
    dehydrationDeathThought: (catName) => `${catName} succumbs to thirst and is mourned by SkyClan.`,
    drownedDeathThought: (catName) => `${catName} slips beneath water and is mourned by SkyClan.`,
  },
  narrative: {
    createNewcomerCeremonyLine: (speaker, origin, newName) => {
      if (!speaker) {
        return `The camp answers the new name in a low ripple of voices: "${newName}."`
      }

      if (speaker.id === 'sharpclaw') {
        return origin === 'kittypet'
          ? `Sharpclaw's gaze stays hard. "${newName}," he says. "Learn the ledges quickly, or the gorge will teach you harder lessons."`
          : `Sharpclaw studies the newcomer from paw to whisker. "${newName}," he says. "If you stay, earn your place on these ledges."`
      }

      return origin === 'kittypet'
        ? `Leafstar's voice carries warmly through camp. "${newName}," she says. "Let SkyClan teach you how to stand where the ground itself asks courage of you."`
        : `Leafstar lifts her head toward the gorge light. "${newName}," she says. "Stand with SkyClan now, and let these ledges know your scent belongs here."`
    },
    formatNewcomerRelationshipWelcome: (speakerLabel, formerName, newName, clanmateName) =>
      `${speakerLabel} welcomed ${formerName} as ${newName}, and ${clanmateName} stood witness along the ledge.`,
    formatNewcomerRelationshipWitness: (clanmateName, formerName, newName) =>
      `${clanmateName} saw ${formerName} receive the name ${newName} and stay with SkyClan.`,
    describeAdmittedNewcomer: (cat, oldName, newName) => ({
      ageLabel: cat.ageLabel.includes('young') ? 'young SkyClan warrior' : 'SkyClan warrior',
      appearanceSummary: `${newName} is a ${cat.appearance.furColor} SkyClan warrior with ${cat.appearance.markings}.`,
      story:
        cat.origin === 'kittypet'
          ? `${newName} was welcomed into SkyClan after first arriving as ${oldName}, and now has to prove that soft-pawed curiosity can harden into true ledge skill.`
          : `${newName} was welcomed into SkyClan after first arriving as ${oldName}, and is learning what it means to belong to a Clan rebuilt through grit and adaptability.`,
      backstoryAddition:
        cat.origin === 'kittypet'
          ? `When SkyClan accepted ${oldName}, they gave them the warrior name ${newName}, trading a house-name for a chance to learn, climb, and belong.`
          : `When SkyClan accepted ${oldName}, they gave them the warrior name ${newName}, marking the moment a drifting outsider was asked to stay and help hold the Clan together.`,
      recentThought:
        cat.origin === 'kittypet'
          ? `${newName} is trying to live up to the name SkyClan has trusted them with.`
          : `${newName} is still startled that SkyClan has given them both shelter and a true Clan name.`,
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
          story: `${kitName} is a SkyClan apprentice learning ledge and gorge ways after being born${relationLine}.`,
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
    createLeaderSuccessionCeremonyThought: (catName) => `${catName} now carries SkyClan's leadership with the ledges watching.`,
    createDeputySuccessionCeremonyThought: (catName, leaderName) => `${leaderName} has placed SkyClan's patrols and camp duties in ${catName}'s paws.`,
    createSettledInThought: (catName) => `${catName} has begun to feel like a true SkyClan cat instead of a newcomer merely trying to hold on.`,
    createSettledInAlert: (catName) => ({
      tone: 'story',
      kind: 'joining',
      title: `${catName} settles into SkyClan`,
      message: `${catName} is no longer treated as a stranger on the ledges and is starting to belong for real.`,
    }),
  },
  text: {
    describeFallenMarker: (marker) => `${marker.catName}'s memorial cairn marks where SkyClan remembers a life lost to ${marker.cause.replace('-', ' ')}.`,
    describePredatorRaid: (event) => {
      switch (event.kind) {
        case 'dog-raid':
          return 'A hostile dog has broken onto the ledges. SkyClan is holding the narrow approaches and keeping it away from the nursery.'
        case 'badger-raid':
          return 'A badger is tearing through camp. SkyClan is forcing it back from the den line and ledge approaches before more cats lose footing.'
        case 'fox-raid':
          return 'A fox is slipping along the ledges and testing narrow approaches while SkyClan closes the path through camp.'
        default:
          return event.label
      }
    },
    describeUrgentCareReason: (cat) => {
      if (cat.condition.illnessType === 'greencough') {
        return 'is fighting greencough and needs the den close by'
      }
      if (cat.condition.illnessType === 'whitecough') {
        return 'shows whitecough signs from ledge damp and cold'
      }
      if (cat.condition.illnessType === 'fever') {
        return 'has fever-hot wounds that need treatment'
      }
      if (cat.condition.injuryType) {
        return `is slowed by ${cat.condition.injuryType.replace('-', ' ')} and needs careful tending`
      }
      if (cat.condition.exposure >= 44) {
        return 'is chilled through by height and exposure'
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
      return `${seasonLabel} ledge chill x${risk.respiratoryRiskMultiplier.toFixed(2)} • Herbs ${condition.herbLow ? 'low' : 'steady'} • Moss ${condition.mossLow ? 'thin' : 'steady'}`
    },
    formatNoUrgentCareMessage: () => 'No urgent medicine cases are crowding the ledges right now.',
    thunderstormThought: (catName) => `${catName} flattens their ears as storm rain lashes the ledges.`,
    landPreyStalkThought: (catName) => `${catName} creeps low along the stone shelf.`,
  },
  naming: {
    generatedNarrativeData: {
      outsider: {
        names: ['Echo', 'Slate', 'Pine', 'Wren', 'Cloud', 'Gorge', 'Stone', 'Petal'],
        ageLabels: ['young adult outsider', 'adult outsider', 'seasoned outsider'],
        arrivalSummaries: [
          'on the narrow ledge approach, watching every foothold as closely as the cats already living there.',
          'with stone dust in their coat and the guarded posture of a cat used to losing safe places.',
          'near the camp edge, wary but stubborn enough to ask whether SkyClan makes room for strays.',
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
          'SkyClan interests them because hard-won belonging sounds steadier than another moon of solitary luck.',
          'They are looking for somewhere effort might finally add up to more than another narrow escape.',
          'If this camp can offer structure without crushing them, they are willing to learn how to stay.',
        ],
        thoughts: [
          'is listening for whether SkyClan sounds like shelter or only another test.',
          'is trying not to look desperate while waiting for an answer.',
          'keeps measuring every path even while imagining what it would feel like to stay.',
        ],
        tendencies: ['reframes setbacks quickly', 'keeps close watch on footing', 'guards hard-won trust carefully', 'would rather prove worth than ask twice'],
      },
      kittypet: {
        names: ['Poppy', 'Milo', 'Clover', 'Pepper', 'Juniper', 'Fig', 'Olive', 'Moth'],
        ageLabels: ['young adult kittypet', 'adult kittypet', 'soft-pawed kittypet'],
        arrivalSummaries: [
          'at the gorge approach, startled by how narrow and high everything feels.',
          'with brushed fur, uncertain paws, and the look of a cat trying to hide how unsteady the ledges make them.',
          'near camp, curious and off-balance in equal measure.',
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
          'They are used to shared spaces and routine, not sleeping rough on stone and ledge wind.',
        ],
        backstoryGoals: [
          'SkyClan frightens them, but its rebuilt certainty feels more solid than the life they left behind.',
          'They want to belong somewhere that teaches them how to stay useful in the wild.',
          'They would rather learn the hard way than drift back to a life that already let them go.',
        ],
        thoughts: [
          'is trying not to show how strange the ledges still feel underpaw.',
          'is wondering whether SkyClan can teach them balance before the gorge humiliates them again.',
          'is counting calm faces and hoping effort matters more than clumsiness.',
        ],
        tendencies: ['seeks company quickly', 'tries to be helpful', 'learns best from patient cats', 'watches skilled cats closely'],
      },
    },
    warriorNames: {
      genericPrefixes: SKY_GENERIC_PREFIXES,
      genericSuffixes: SKY_GENERIC_SUFFIXES,
      clanReadyKittypetPrefixes: ['Poppy', 'Clover', 'Pepper', 'Juniper', 'Fig', 'Olive'],
      furColorPrefixes: {
        gray: ['Stone', 'Mist', 'Ash'],
        dark: ['Shade', 'Crow', 'Night'],
        brown: ['Pine', 'Stone', 'Wren'],
        white: ['Cloud', 'Frost', 'Ivory'],
        gold: ['Sun', 'Amber', 'Petal'],
      },
      patternPrefixes: {
        solid: ['Stone', 'Cloud', 'Pine'],
        'spotted-tabby': ['Speckle', 'Dapple', 'Wren'],
        mottled: ['Mottle', 'Patch', 'Petal'],
        smoky: ['Smoke', 'Ash', 'Shade'],
      },
      eyeColorPrefixes: {
        green: ['Leaf', 'Echo', 'Pine'],
        blue: ['Sky', 'Mist', 'Rain'],
        amber: ['Sun', 'Amber', 'Wren'],
      },
      buildPrefixes: {
        broad: ['Stone', 'Cliff', 'Boulder'],
        steady: ['Pine', 'Echo', 'Gorge'],
        light: ['Swift', 'Wren', 'Cloud'],
      },
      tailSuffixes: {
        sleek: ['tail', 'fur', 'step'],
        bushy: ['tail', 'pelt', 'fur'],
        plumed: ['tail', 'feather', 'plume'],
      },
      buildSuffixes: {
        broad: ['claw', 'fall', 'pelt'],
        steady: ['step', 'watch'],
        light: ['flight', 'leap', 'song'],
      },
      boldSuffixes: ['claw', 'leap', 'flight'],
      patientSuffixes: ['watch', 'gaze', 'step'],
      playfulSuffixes: ['song', 'skip', 'leap'],
      socialSuffixes: ['heart', 'song', 'whisker'],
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