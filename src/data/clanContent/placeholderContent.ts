import type { CanonNote, PreyKind, PreyState } from '../../types'
import type { ClanId } from '../clans'
import type {
  ClanActionTextProvider,
  ClanContentProvider,
  ClanEventProvider,
  ClanNarrativeProvider,
  ClanTextProvider,
  GeneratedNarrativeData,
  GeneratedOrigin,
  LandPreyHuntProfile,
  PreyActionSpec,
  PreyBehaviorProfile,
  WorldEventDefinition,
  WarriorNameProfile,
} from './contract'
import { createHerbInventory } from '../herbs'

interface PlaceholderClanContentOptions {
  territoryLabel: string
  arrivalEdge: string
  prefixes: readonly string[]
  suffixes: readonly string[]
  preyKinds: readonly PreyKind[]
}

const PREY_BEHAVIOR_BY_KIND: Record<PreyKind, PreyBehaviorProfile> = {
  fish: { idleSpeed: 0.9, fleeSpeed: 2.8, alertRadius: 4.8, idleRadius: 0.65, maxRadius: 2.2, zigZag: 0.52 },
  frog: { idleSpeed: 0.72, fleeSpeed: 2.45, alertRadius: 4.6, idleRadius: 0.6, maxRadius: 3.1, zigZag: 0.46 },
  'water-vole': { idleSpeed: 0.82, fleeSpeed: 2.95, alertRadius: 5.2, idleRadius: 0.55, maxRadius: 3.5, zigZag: 0.38 },
  mouse: { idleSpeed: 0.86, fleeSpeed: 3.05, alertRadius: 5, idleRadius: 0.52, maxRadius: 3.3, zigZag: 0.42 },
  shrew: { idleSpeed: 0.92, fleeSpeed: 3.2, alertRadius: 5.1, idleRadius: 0.5, maxRadius: 3.4, zigZag: 0.46 },
  squirrel: { idleSpeed: 1.02, fleeSpeed: 3.35, alertRadius: 5.5, idleRadius: 0.58, maxRadius: 3.8, zigZag: 0.44 },
  lizard: { idleSpeed: 0.88, fleeSpeed: 2.9, alertRadius: 4.5, idleRadius: 0.48, maxRadius: 3.1, zigZag: 0.34 },
  rabbit: { idleSpeed: 1.08, fleeSpeed: 3.55, alertRadius: 5.8, idleRadius: 0.62, maxRadius: 4.2, zigZag: 0.36 },
  hare: { idleSpeed: 1.14, fleeSpeed: 3.8, alertRadius: 6.1, idleRadius: 0.66, maxRadius: 4.5, zigZag: 0.34 },
  bird: { idleSpeed: 1.12, fleeSpeed: 3.45, alertRadius: 5.7, idleRadius: 0.56, maxRadius: 4, zigZag: 0.48 },
  rat: { idleSpeed: 0.94, fleeSpeed: 3, alertRadius: 4.8, idleRadius: 0.6, maxRadius: 3.6, zigZag: 0.4 },
}

const formatPreyLabel = (kind: PreyKind): string =>
  kind
    .split('-')
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(' ')

const createPlaceholderLandPreyProfile = (preyKind: Exclude<PreyKind, 'fish'>): LandPreyHuntProfile => ({
  preyKind,
  stalkDistance: preyKind === 'rabbit' || preyKind === 'hare' ? 2.3 : 2,
  coilDistance: preyKind === 'rabbit' || preyKind === 'hare' ? 6.8 : 6.2,
  coilDurationMs: 380,
  pounceDurationMs: 520,
  chaseCatchIntervalMs: 720,
  chaseCatchDistance: preyKind === 'rabbit' || preyKind === 'hare' ? 1.14 : 1,
  approachSpeedScale: 0.96,
  stalkSpeedScale: 0.5,
  pounceSpeedScale: preyKind === 'rabbit' || preyKind === 'hare' ? 2.08 : 1.9,
  chaseSpeedScale: preyKind === 'rabbit' || preyKind === 'hare' ? 1.48 : 1.32,
  startleSpookDistance: preyKind === 'bird' ? 2.9 : 2.6,
  missSpookDistance: 1.8,
  respawnMs: preyKind === 'rabbit' || preyKind === 'hare' ? 34_000 : 29_000,
  successHungryDelta: { hunger: -92, fatigue: 10, boredom: -10, stress: -3 },
  successCarryDelta: { fatigue: 8, boredom: -10, stress: -1 },
  successThought: `catches the ${preyKind.replace('-', ' ')}.`,
  chaseSuccessThought: `runs the ${preyKind.replace('-', ' ')} down after a hard chase.`,
  startledThought: `startles the ${preyKind.replace('-', ' ')} too early and has to scramble after it.`,
  missedThought: `misses the ${preyKind.replace('-', ' ')} by a whisker and lunges after it.`,
  giveUpThought: `lets the ${preyKind.replace('-', ' ')} vanish into cover.`,
  successSkillGain: preyKind === 'rabbit' || preyKind === 'hare' ? 1.7 : 1.5,
  failureSkillGain: 0.62,
})

const createPlaceholderPreyActions = (clanId: ClanId, clanName: string, preyKinds: readonly PreyKind[]): readonly PreyActionSpec[] =>
  preyKinds.map((preyKind) => ({
    id: `${clanId}-hunt-${preyKind}`,
    preyKind,
    label: preyKind === 'fish' ? 'Hunt Fish' : `Hunt ${formatPreyLabel(preyKind)}`,
    huntType: preyKind === 'fish' ? 'fish' : 'land',
    durationMs: preyKind === 'fish' ? 4300 : preyKind === 'rabbit' || preyKind === 'hare' ? 4500 : 3800,
    cooldownMs: preyKind === 'rabbit' || preyKind === 'hare' ? 9200 : 8800,
    summary:
      preyKind === 'fish'
        ? 'settles low beside the water and strikes at a passing fish'
        : `sets up a quick strike for a ${preyKind.replace('-', ' ')}`,
    reason: (cat) => `${cat.name} wants to hunt ${preyKind.replace('-', ' ')} for ${clanName}.`,
    fatigueLimit: preyKind === 'rabbit' || preyKind === 'hare' ? 84 : preyKind === 'fish' ? 85 : 87,
    hungerWeight: preyKind === 'fish' ? 0.66 : preyKind === 'rabbit' || preyKind === 'hare' ? 0.6 : 0.56,
    hunterBiasWeight: preyKind === 'fish' ? 0.26 : 0.28,
    scoreBonus: preyKind === 'fish' ? 12 : 6,
    traitWeights:
      preyKind === 'rabbit' || preyKind === 'hare'
        ? [{ trait: 'boldness', weight: 0.1 }]
        : preyKind === 'lizard' || preyKind === 'bird'
          ? [{ trait: 'playfulness', weight: 0.08 }]
          : [{ trait: 'aggression', weight: 0.08 }],
  }))

const createPlaceholderLandPreyProfiles = (clanId: ClanId, preyKinds: readonly PreyKind[]): Record<string, LandPreyHuntProfile> =>
  Object.fromEntries(
    preyKinds
      .filter((preyKind): preyKind is Exclude<PreyKind, 'fish'> => preyKind !== 'fish')
      .map((preyKind) => [`${clanId}-hunt-${preyKind}`, createPlaceholderLandPreyProfile(preyKind)]),
  )

const createPlaceholderActionText = (clanName: string, options: PlaceholderClanContentOptions): ClanActionTextProvider => ({
  patrolRouteLabels: ['outer approach', 'far path', 'boundary turn', 'return line'],
  watchCampSummary: `sits quietly and watches Clanmates and ${options.territoryLabel}`,
  paceSummary: 'paces a short line while working nervous energy loose',
  selfGroomSummary: 'smooths down their fur and settles racing thoughts',
  drinkWaterSummary: 'drinks in quick steady laps',
  drinkWaterReason: (cat) => `${cat.name} is thirsty and heads for water.`,
  fishFromBankSummary: 'waits beside the water and strikes at passing prey',
  fishFromBankReason: (cat) => `${cat.name} wants to hunt from the water edge without overcommitting.`,
  relaxLabel: 'Relax Here',
  relaxSummary: (targetLabel) => `settles near ${targetLabel ?? 'camp'} and lets the pace of the Clan slow around them`,
  relaxReason: (cat) => `${cat.name} wants a quieter perch.`,
  refreshHomeNestSummary: 'pulls together fresh bedding for a home nest',
  refreshHomeNestReason: (cat) => `${cat.name} wants to freshen their nest with better bedding.`,
  gatherMossSummary: 'works fresh moss free for nests and bedding',
  gatherMossReason: (cat) => `${cat.name} wants to keep nest lining ready for the camp.`,
  gatherHerbReason: (cat, herbLabel) =>
    herbLabel ? `${cat.name} heads out to collect ${herbLabel} for ${clanName}'s stores.` : `${cat.name} checks the herb patch.`,
  gatheredHerbThought: (cat, herbLabel) => `${cat.name} gathers ${herbLabel} for the medicine stores.`,
  missedHerbGatherThought: (cat, herbLabel) => `${cat.name} reaches the ${herbLabel} patch too late to gather anything useful.`,
  patchRegrowingThought: (cat, herbLabel) => `${cat.name} finds the ${herbLabel} patch still growing back.`,
  practicePounceSummary: 'tests footing, springs, and quick turns in the hollow',
  sunOnStoneSummary: 'stretches across warm stone and lets the day settle into stillness',
  sunOnStoneReason: (cat) => `${cat.name} wants warmth, stillness, and a clear view of camp.`,
  scentMarkLabel: 'Scent-mark Border',
  scentMarkSummary: `${clanName} scent is refreshed at the camp edge`,
  scentMarkReason: (cat) => `${cat.name} wants to reaffirm ${clanName} ground.`,
})

const describePlaceholderPrey = (clanName: string, prey: PreyState): string => {
  switch (prey.kind) {
    case 'fish':
      return `A quick fish that keeps ${clanName} watching every flash near the water.`
    case 'frog':
      return 'A wary frog that vanishes into wet cover when paws come too close.'
    case 'water-vole':
      return 'A water vole that hugs roots and cover when danger presses in.'
    case 'mouse':
      return 'A small mouse that survives on cover, caution, and sudden darts for safety.'
    case 'shrew':
      return 'A sharp little shrew that flickers through cover faster than it looks.'
    case 'squirrel':
      return 'A squirrel that turns every tree and branch into another escape route.'
    case 'lizard':
      return 'A lizard that startles for warmth-cracked cover the instant it feels watched.'
    case 'rabbit':
      return 'A rabbit built for sudden speed and wide escape arcs across open ground.'
    case 'hare':
      return 'A long-striding hare that punishes any hunter who commits too late.'
    case 'bird':
      return 'A quick ground bird that survives on watchfulness and abrupt bursts of flight.'
    case 'rat':
      return 'A heavy, sharp-toothed rat that is as likely to bite as to bolt.'
  }
}

const createPlaceholderEventDefinitions = (): readonly WorldEventDefinition[] => [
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

const createPlaceholderEventProvider = (clanName: string): ClanEventProvider => {
  const definitions = createPlaceholderEventDefinitions()

  return {
  definitions,
  testModeEventDescriptors: definitions.map(({ kind, label, severity }) => ({ kind, label, severity })),
  createJoinDecisionAlert: (kind, newcomerName) => ({
    tone: 'warning',
    kind: 'joining',
    title: kind === 'outsider-visit' ? `${newcomerName ?? 'The newcomer'} asks to join ${clanName}` : `${newcomerName ?? 'The newcomer'} asks to stay with ${clanName}`,
    message:
      kind === 'outsider-visit'
        ? `They want to stay with ${clanName}. Accept them into the Clan or deny them before the camp decides on its own.`
        : `They want to leave Twoleg life behind and stay with ${clanName}. Accept them into the Clan or deny them before the camp decides on its own.`,
  }),
  createStartAlert: (event, visitor) => {
    switch (event.kind) {
      case 'thunderstorm':
        return {
          tone: 'warning',
          kind: 'weather',
          title: 'Thunderheads break over camp',
          message: `Rain lashes across ${clanName}'s camp. Cats caught outside will grow stressed and chilled until the storm passes.`,
        }
      case 'whitecough-outbreak':
        return {
          tone: 'warning',
          kind: 'illness',
          title: 'Whitecough spreads through camp',
          message: `${clanName} begins to rasp with coughs, and the medicine den pushes the camp toward rest before it deepens.`,
        }
      case 'greencough-wave':
        return {
          tone: 'critical',
          kind: 'illness',
          title: 'Greencough tightens its grip',
          message: `The camp fills with harsh coughing as weaker cases threaten to turn deadly without swift treatment.`,
        }
      case 'infected-wound-fever':
        return {
          tone: 'warning',
          kind: 'illness',
          title: 'Old wounds turn fever-hot',
          message: `Untreated scrapes and bites begin to burn, and ${clanName}'s medicine stores are pressed hard.`,
        }
      case 'badger-raid':
        return {
          tone: 'critical',
          kind: 'predator',
          title: 'A badger crashes into camp',
          message: `${clanName} surges to defend the camp. Cats may be injured in the fight.`,
        }
      case 'dog-raid':
        return {
          tone: 'critical',
          kind: 'predator',
          title: 'A dog bursts into camp',
          message: `The whole camp rallies against the intruder. This fight can badly injure or kill cats.`,
        }
      case 'rat-attack':
        return {
          tone: 'critical',
          kind: 'predator',
          title: 'Rats swarm the camp',
          message: `A pack of rats is pouring over the camp edge. ${clanName} must hold together, because rat bites fester.`,
        }
      case 'fox-raid':
        return {
          tone: 'warning',
          kind: 'predator',
          title: 'A fox noses into camp',
          message: `${clanName} rushes together to drive it back before it reaches the nests.`,
        }
      case 'outsider-visit':
        return {
          tone: 'story',
          kind: 'visitor',
          title: `${visitor?.name ?? 'An outsider'} waits at the edge`,
          message: `An unfamiliar cat lingers near ${clanName} camp, gauging whether it is safe to stay.`,
        }
      case 'kittypet-join':
        return {
          tone: 'warning',
          kind: 'joining',
          title: `${visitor?.name ?? 'A kittypet'} strays into camp`,
          message: `A housecat lingers near the camp edge, nosing through ${clanName} scents as if deciding whether to stay.`,
        }
    }
  },
  createResolutionAlert: (event, resolvedVisitor, admissionRecord) => {
    switch (event.kind) {
      case 'thunderstorm':
        return { tone: 'story', kind: 'weather', title: 'The thunderstorm moves on', message: `${clanName} can breathe easier again as the rain finally slackens.` }
      case 'whitecough-outbreak':
        return { tone: 'story', kind: 'illness', title: 'The coughing finally eases', message: `Whitecough loosens its hold as the camp dries out and treatment starts to work.` }
      case 'greencough-wave':
        return { tone: 'story', kind: 'illness', title: 'The greencough crisis breaks', message: `The sharpest edge of the sickness passes, leaving ${clanName} tired but breathing easier again.` }
      case 'infected-wound-fever':
        return { tone: 'story', kind: 'illness', title: 'The fever leaves the wounds', message: `Clean dressings and careful rest finally draw the heat out of the camp's worst injuries.` }
      case 'outsider-visit':
        if (event.joinDecision === 'accept') {
          const acceptedName = admissionRecord?.newName ?? resolvedVisitor?.name ?? 'The outsider'
          return {
            tone: 'story',
            kind: 'joining',
            title: `${acceptedName} is welcomed into ${clanName}`,
            message:
              event.joinDecisionAutoResolved
                ? `After the camp waits too long, ${clanName} finally chooses for the outsider and gives them the name ${acceptedName}.`
                : `${clanName} accepts the outsider and gives them the name ${acceptedName}.`,
          }
        }

        if (event.joinDecision === 'deny') {
          return {
            tone: 'story',
            kind: 'joining',
            title: `${resolvedVisitor?.name ?? 'The outsider'} is turned away`,
            message:
              event.joinDecisionAutoResolved
                ? 'When no one answers in time, the outsider is denied a place and slips back into the territory beyond camp.'
                : `${clanName} denies the outsider's request, and they retreat into the dark again.`,
          }
        }

        return {
          tone: 'story',
          kind: 'visitor',
          title: `${resolvedVisitor?.name ?? 'The outsider'} leaves the camp edge`,
          message: 'The unfamiliar scent eventually fades after a wary visit.',
        }
      case 'kittypet-join':
        if (event.joinDecision === 'accept') {
          const acceptedName = admissionRecord?.newName ?? resolvedVisitor?.name ?? 'The newcomer'
          return {
            tone: 'story',
            kind: 'joining',
            title: `${acceptedName} is welcomed into ${clanName}`,
            message:
              event.joinDecisionAutoResolved
                ? `When the camp waits too long, ${clanName} finally chooses for the kittypet and gives them the name ${acceptedName}.`
                : `${clanName} accepts the kittypet and gives them the name ${acceptedName}.`,
          }
        }

        if (event.joinDecision === 'deny') {
          return {
            tone: 'story',
            kind: 'joining',
            title: `${resolvedVisitor?.name ?? 'The kittypet'} is sent away`,
            message:
              event.joinDecisionAutoResolved
                ? `When the camp waits too long to answer, the kittypet turns away without a place among ${clanName}.`
                : `${clanName} denies the kittypet's request, and the housecat slips back out of camp.`,
          }
        }

        return {
          tone: 'story',
          kind: 'joining',
          title: `${resolvedVisitor?.name ?? 'The kittypet'} remains with ${clanName}`,
          message: 'The newcomer stays in camp and begins learning Clan life.',
        }
      default:
        return {
          tone: 'story',
          kind: 'weather',
          title: event.label,
          message: `${clanName} weathers the latest change and regroups around camp.`,
        }
    }
  },
  createLeaderSuccessionQueuedAlert: (newLeaderName, previousLeaderName) => ({
    tone: 'warning',
    kind: 'succession',
    title: `${newLeaderName} must take leadership`,
    message: `${previousLeaderName}'s death leaves ${clanName} without a leader, and ${newLeaderName} must carry the Clan through the loss.`,
  }),
  createDeputySuccessionQueuedAlert: (newDeputyName, leaderName) => ({
    tone: 'story',
    kind: 'succession',
    title: `${newDeputyName} is chosen as deputy`,
    message: `${leaderName} marks ${newDeputyName} as the next deputy of ${clanName}.`,
  }),
  createAuthorityVacancyAlert: (role) => {
    if (role === 'leader') {
      return {
        tone: 'critical',
        kind: 'succession',
        title: `${clanName} has no leader`,
        message: `${clanName} is leaderless. The Clan needs a new authority figure soon.`,
      }
    }

    if (role === 'deputy') {
      return {
        tone: 'critical',
        kind: 'succession',
        title: `${clanName} has no deputy`,
        message: `${clanName} stands without a deputy to steady patrols and camp duties.`,
      }
    }

    return {
      tone: 'warning',
      kind: 'succession',
      title: `${clanName} has no medicine cat`,
      message: `${clanName} has lost its medicine cat. Illness and injuries will be harder to manage until another cat takes up that work.`,
    }
  },
  createLeaderSuccessionCeremonyAlert: (newLeaderName) => ({
    tone: 'story',
    kind: 'succession',
    title: `${newLeaderName} rises to leadership`,
    message: `${newLeaderName} now stands as leader of ${clanName}.`,
  }),
  createDeputySuccessionCeremonyAlert: (newDeputyName, leaderName) => ({
    tone: 'story',
    kind: 'succession',
    title: `${newDeputyName} becomes deputy`,
    message: `${leaderName} names ${newDeputyName} deputy of ${clanName}.`,
  }),
  createHerbLowAlert: (herbCount) => ({
    tone: 'warning',
    kind: 'survival',
    title: `${clanName}'s herb stores are running low`,
    message: `${clanName} is down to ${herbCount} herb bundle${herbCount === 1 ? '' : 's'}. Medicine-cat care will tighten if more cats fall ill.`,
  }),
  createMossLowAlert: (mossCount) => ({
    tone: 'warning',
    kind: 'survival',
    title: `${clanName}'s moss bedding is running thin`,
    message: `${clanName} has only ${mossCount} moss bundle${mossCount === 1 ? '' : 's'} left for nests and treatment bedding.`,
  }),
  predatorRaidInjuryThought: (catName, eventLabel) => `${catName} is hurt after fighting off ${eventLabel.toLowerCase()}.`,
  predatorRaidDefenseThought: (catName, eventLabel) => `${catName} helped drive off ${eventLabel.toLowerCase()}.`,
  predatorRaidDeathThought: (catName, eventLabel) => `${catName} falls defending ${clanName} from ${eventLabel.toLowerCase()}.`,
  predatorRaidResolutionTitle: (eventLabel) => `${eventLabel} driven off`,
  predatorRaidResolutionMessage: (fallenCount, injuredCount) =>
    fallenCount > 0
      ? `${fallenCount} cat${fallenCount === 1 ? '' : 's'} died defending camp. ${injuredCount} more were hurt.`
      : injuredCount > 0
        ? `${clanName} drove the intruder away, but ${injuredCount} cat${injuredCount === 1 ? ' was' : 's were'} hurt.`
        : `${clanName} drove the intruder back before any cat was seriously hurt.`,
  starvationDeathThought: (catName) => `${catName} weakens from starvation and is mourned by ${clanName}.`,
  dehydrationDeathThought: (catName) => `${catName} succumbs to thirst and is mourned by ${clanName}.`,
  drownedDeathThought: (catName) => `${catName} slips beneath the water and is mourned by ${clanName}.`,
  }
}

const createPlaceholderTextProvider = (clanName: string): ClanTextProvider => ({
  describeFallenMarker: (marker) => `${marker.catName}'s memorial cairn marks where ${clanName} remembers a life lost to ${marker.cause.replace('-', ' ')}.`,
  describePredatorRaid: (event) => {
    switch (event.kind) {
      case 'dog-raid':
        return `A hostile dog has broken into camp. ${clanName} is rallying to defend the camp while the raid remains active.`
      case 'badger-raid':
        return `A badger is tearing through camp. ${clanName} is fighting together to drive it back before more cats are hurt.`
      case 'fox-raid':
        return `A fox is inside camp, circling the Clan and testing for an opening while ${clanName} drives it off.`
      default:
        return event.label
    }
  },
  describeUrgentCareReason: (cat) => {
    if (cat.condition.illnessType === 'greencough') {
      return 'is fighting greencough'
    }
    if (cat.condition.illnessType === 'whitecough') {
      return 'shows whitecough signs'
    }
    if (cat.condition.illnessType === 'fever') {
      return 'has fever-hot wounds'
    }
    if (cat.condition.injuryType) {
      return `is slowed by ${cat.condition.injuryType.replace('-', ' ')}`
    }
    if (cat.condition.exposure >= 44) {
      return 'is chilled and exposed'
    }
    return 'needs rest and a closer look'
  },
  formatCampAuthoritySummary: (summary) => {
    const leader = summary.pendingLeaderName ? `${summary.pendingLeaderName} awaiting ceremony` : summary.leaderName ?? 'vacant'
    const deputy = summary.pendingDeputyName ? `${summary.pendingDeputyName} awaiting naming` : summary.deputyName ?? 'vacant'
    const medicine = summary.medicineCatNames.join(', ') || 'vacant'
    return `Leader ${leader} • Deputy ${deputy} • Medicine ${medicine}`
  },
  formatCampConditionSummary: (summary) =>
    `${summary.sickCount}/${summary.totalLiving} sick • ${summary.quarantinedCount} quarantined • ${summary.untreatedCount} untreated • ${summary.injuredCount} injured`,
  formatCampRiskSummary: (risk, condition) => {
    const seasonLabel = `${risk.season.charAt(0).toUpperCase()}${risk.season.slice(1)}`
    return `${seasonLabel} risk x${risk.respiratoryRiskMultiplier.toFixed(2)} • Herbs ${condition.herbLow ? 'low' : 'stable'} • Moss ${condition.mossLow ? 'low' : 'stable'}`
  },
  formatNoUrgentCareMessage: () => 'No urgent medicine cases right now.',
  thunderstormThought: (catName) => `${catName} flattens their ears as thunder breaks over camp.`,
  landPreyStalkThought: (catName) => `${catName} creeps low through the cover.`,
})

const createPlaceholderNarrativeProvider = (clanName: string): ClanNarrativeProvider => ({
  createNewcomerCeremonyLine: (speaker, origin, newName) => {
    if (!speaker) {
      return `The camp answers the new name in a low ripple of voices: "${newName}."`
    }

    return origin === 'kittypet'
      ? `${speaker.name} touches the newcomer's shoulder with their tail. "${newName}," they say, "if you stay, you learn our ways for real."`
      : `${speaker.name} studies the newcomer for a long moment. "${newName}," they say. "Stand with ${clanName} and do not waste the chance."`
  },
  formatNewcomerRelationshipWelcome: (speakerLabel, formerName, newName, clanmateName) =>
    `${speakerLabel} welcomed ${formerName} as ${newName}, and ${clanmateName} witnessed the naming.`,
  formatNewcomerRelationshipWitness: (clanmateName, formerName, newName) => `${clanmateName} saw ${formerName} receive the name ${newName} and stay with ${clanName}.`,
  describeAdmittedNewcomer: (cat, oldName, newName) => ({
    ageLabel: cat.ageLabel.includes('young') ? `young ${clanName} warrior` : `${clanName} warrior`,
    appearanceSummary: `${newName} is a ${cat.appearance.furColor} ${clanName} warrior with ${cat.appearance.markings}.`,
    story:
      cat.origin === 'kittypet'
        ? `${newName} was welcomed into ${clanName} after first arriving as ${oldName}, and now has to prove that soft-pawed curiosity can become true Clan skill.`
        : `${newName} was welcomed into ${clanName} after first arriving as ${oldName}, and is learning what it means to stay loyal instead of merely surviving alone.`,
    backstoryAddition:
      cat.origin === 'kittypet'
        ? `When ${clanName} accepted ${oldName}, they gave them the warrior name ${newName}, trading a house-name for a promise to learn, hunt, and stand beside the Clan.`
        : `When ${clanName} accepted ${oldName}, they gave them the warrior name ${newName}, marking the moment a drifting outsider was asked to stand and stay with the Clan.`,
    recentThought:
      cat.origin === 'kittypet'
        ? `${newName} is trying to live up to the name ${clanName} has trusted them with.`
        : `${newName} is still startled that ${clanName} has given them both shelter and a true Clan name.`,
  }),
  createNewbornAppearanceSummary: (primaryFurColor, secondaryMarkings) => `An unnamed ${clanName} kit with ${primaryFurColor} fur and hints of ${secondaryMarkings}.`,
  createNewbornStory: (motherName, fatherName) => `A newborn ${clanName} kit born to ${motherName}${fatherName ? ` and ${fatherName}` : ''}.`,
  createNewbornBackstory: (motherName, fatherName) => `This kit was born in ${clanName}'s nursery to ${motherName}${fatherName ? ` and ${fatherName}` : ''}.`,
  createKitLifecycleText: (kitName, relationLine, role, moonAge) => {
    if (role === 'kit') {
      return {
        story: `${kitName} is a ${clanName} kit born${relationLine}.`,
        backstory: `${kitName} was born in ${clanName}'s nursery${relationLine}.`,
        ageLabel: moonAge < 1 ? 'newborn kit' : moonAge < 3.5 ? 'young kit' : 'kit',
      }
    }

    if (role === 'apprentice') {
      return {
        story: `${kitName} is a ${clanName} apprentice learning Clan ways after being born${relationLine}.`,
        backstory: `${kitName} was born in ${clanName} and later received their apprentice name in a clan ceremony.`,
        ageLabel: moonAge < 8 ? 'young apprentice' : 'apprentice',
      }
    }

    return {
      story: `${kitName} is a ${clanName} warrior who was born${relationLine}.`,
      backstory: `${kitName} was born in ${clanName}, trained as an apprentice, and later received a warrior name in ceremony.`,
      ageLabel: moonAge < 18 ? 'young warrior' : 'warrior',
    }
  },
  createKitAppearanceSummary: (kitName, furColor, markings) => `${kitName} is a ${furColor} ${clanName} kit with ${markings}.`,
  createKitNamingThought: (kitName, source) =>
    source === 'manual'
      ? `${kitName} has just received a clan name in the nursery.`
      : `${kitName} has been given a ${clanName} name while the camp kept moving around the nursery.`,
  createWarriorCeremonyThought: (leaderName, catName) => `${leaderName} has spoken ${catName}'s warrior name before ${clanName}.`,
  createWarriorCeremonyMessage: (leaderName, catName) => `${leaderName} names ${catName} a ${clanName} warrior after their apprentice moons are complete.`,
  createLeaderSuccessionQueuedThought: (catName, previousLeaderName) => `${previousLeaderName}'s death has pushed ${catName} toward leadership in ${clanName}.`,
  createDeputySuccessionQueuedThought: (catName, leaderName) => `${leaderName} will soon name ${catName} deputy of ${clanName}.`,
  createLeaderSuccessionCeremonyThought: (catName) => `${catName} has taken on the full weight of leadership in ${clanName}.`,
  createDeputySuccessionCeremonyThought: (catName, leaderName) => `${leaderName} has named ${catName} deputy of ${clanName}.`,
  createSettledInThought: (catName) => `${catName} has begun to feel like a true ${clanName} cat instead of a newcomer on sufferance.`,
  createSettledInAlert: (catName) => ({
    tone: 'story',
    kind: 'joining',
    title: `${catName} settles into ${clanName}`,
    message: `${catName} is no longer treated as a stranger at camp's edge and is starting to belong for real.`,
  }),
})

const createPlaceholderWarriorNames = (prefixes: readonly string[], suffixes: readonly string[]): WarriorNameProfile => ({
  genericPrefixes: prefixes,
  genericSuffixes: suffixes,
  clanReadyKittypetPrefixes: ['Maple', 'Clover', 'Juniper', 'Olive', 'Poppy', 'Pepper'],
  furColorPrefixes: {
    gray: ['Ash', 'Mist', 'Stone'],
    dark: ['Shade', 'Night', 'Crow'],
    brown: ['Briar', 'Bracken', 'Loam'],
    white: ['Cloud', 'Frost', 'Ivory'],
    gold: ['Dawn', 'Honey', 'Tawny'],
  },
  patternPrefixes: {
    solid: ['Stone', 'Rain', 'Cloud'],
    'spotted-tabby': ['Speckle', 'Patch', 'Dapple'],
    mottled: ['Mottle', 'Patch', 'Dusk'],
    smoky: ['Smoke', 'Ash', 'Shade'],
  },
  eyeColorPrefixes: {
    green: ['Fern', 'Moss', 'Leaf'],
    blue: ['Sky', 'Mist', 'Rain'],
    amber: ['Dawn', 'Ember', 'Honey'],
  },
  buildPrefixes: {
    broad: ['Stone', 'Oak', 'Boulder'],
    steady: ['Reed', 'Thorn', 'Drift'],
    light: ['Swift', 'Lark', 'Breeze'],
  },
  tailSuffixes: {
    sleek: ['tail', 'fur', 'step'],
    bushy: ['tail', 'pelt', 'fur'],
    plumed: ['tail', 'feather', 'plume'],
  },
  buildSuffixes: {
    broad: ['claw', 'pelt', 'step'],
    steady: [],
    light: ['leap', 'skip', 'stride'],
  },
  boldSuffixes: ['claw', 'storm', 'stride'],
  patientSuffixes: ['watch', 'gaze', 'step'],
  playfulSuffixes: ['song', 'skip', 'leap'],
  socialSuffixes: ['heart', 'song', 'whisker'],
})

const createPlaceholderNarrativeData = (clanName: string, options: PlaceholderClanContentOptions): Record<GeneratedOrigin, GeneratedNarrativeData> => ({
  outsider: {
    names: [...options.prefixes, 'Slate', 'Rowan', 'Fallow', 'Aster'],
    ageLabels: ['young adult outsider', 'adult outsider', 'seasoned outsider'],
    arrivalSummaries: [
      `near ${options.arrivalEdge}, watching ${clanName} as if weighing whether its rules are worth trusting.`,
      `with travel in their coat and a careful eye on the routes into ${options.territoryLabel}.`,
      `at the edge of camp, wary but stubborn enough to ask whether ${clanName} makes room for strays.`,
    ],
    backstoryPast: [
      `has spent recent moons surviving around ${options.territoryLabel} without ever calling one shelter home.`,
      'learned to sleep lightly, move often, and leave before trouble settled over a resting place.',
      'knows hunger, shifting borders, and the cost of trusting the wrong cats too quickly.',
    ],
    backstoryCatalysts: [
      'A harder season finally made the promise of an organized camp worth the risk of asking.',
      'After one too many unsafe nights, the scent of a defended Clan camp stopped sounding like a trap and started sounding like a chance.',
      'They came because drifting alone no longer felt like survival so much as delay.',
    ],
    backstoryHabits: [
      'They stay alert, memorize exits fast, and trust actions sooner than speeches.',
      'They know how to feed themself, but not yet how to belong anywhere on purpose.',
      'They have the habits of a drifter: light sleep, quick meals, and guarded hope.',
    ],
    backstoryGoals: [
      `${clanName} interests them because shared rules sound steadier than another moon of solitary luck.`,
      'They are looking for somewhere effort might finally add up to more than another narrow escape.',
      'If this camp can offer structure without cruelty, they are willing to learn how to stay.',
    ],
    thoughts: [
      `is listening for whether ${clanName} sounds like shelter or another temporary stop.`,
      'is trying not to look desperate while waiting for an answer.',
      'keeps counting exits even while imagining what it would feel like to stay.',
    ],
    tendencies: [
      'sleeps lightly and wakes at the first odd sound',
      'prefers clear rules over vague promises',
      'guards hard-won trust carefully',
      'would rather prove worth than ask twice',
    ],
  },
  kittypet: {
    names: ['Milo', 'Poppy', 'Jasper', 'Luna', 'Maple', 'Pepper', 'Clover', 'Fig'],
    ageLabels: ['young adult kittypet', 'adult kittypet', 'soft-pawed kittypet'],
    arrivalSummaries: [
      `near ${options.arrivalEdge}, startled by how different ${options.territoryLabel} feels from any tidy Twoleg path.`,
      'with brushed fur, uncertain paws, and the look of a cat trying to be brave in truly wild ground.',
      'at the camp edge, curious and out of place in equal measure.',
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
      `${clanName} frightens them, but its routines feel more solid than the life they left behind.`,
      'They want to belong somewhere that teaches them how to stay useful in the wild.',
      'They would rather learn the hard way than drift back to a life that already let them go.',
    ],
    thoughts: [
      'is trying not to show how unfamiliar the wild still feels.',
      `is wondering if ${clanName} can teach them before the forest embarrasses them again.`,
      'is counting calm faces and hoping somebody sees effort instead of clumsiness.',
    ],
    tendencies: [
      'seeks company quickly when the camp grows tense',
      'tries to be helpful even when unsure how',
      'learns best from patient cats nearby',
      'watches skilled cats closely to copy them later',
    ],
  },
})

const createPlaceholderGeneratedEventCanonNote = (clanName: string, origin: GeneratedOrigin): CanonNote => ({
  source: `Generated ${clanName} event`,
  confidence: 'inference',
  note:
    origin === 'kittypet'
      ? `A procedurally generated kittypet arrival created by the ${clanName} event system, not a named book character.`
      : `A procedurally generated outsider visitor created by the ${clanName} event system, not a named book character.`,
})

export function createPlaceholderClanContent(
  clanId: ClanId,
  clanName: string,
  options: PlaceholderClanContentOptions,
): ClanContentProvider {
  return {
    clanId,
    clanName,
    prey: {
      supportedKinds: options.preyKinds,
      describePrey: (prey) => describePlaceholderPrey(clanName, prey),
      behaviorByKind: Object.fromEntries(options.preyKinds.map((preyKind) => [preyKind, PREY_BEHAVIOR_BY_KIND[preyKind]])),
      actions: createPlaceholderPreyActions(clanId, clanName, options.preyKinds),
      landHuntProfiles: createPlaceholderLandPreyProfiles(clanId, options.preyKinds),
    },
    herbs: {
      initialStores: createHerbInventory({
        catmint: 1,
        coltsfoot: 1,
        cobweb: 2,
        horsetail: 1,
        marigold: 1,
      }),
    },
    events: createPlaceholderEventProvider(clanName),
    narrative: createPlaceholderNarrativeProvider(clanName),
    actionText: createPlaceholderActionText(clanName, options),
    text: createPlaceholderTextProvider(clanName),
    naming: {
      generatedNarrativeData: createPlaceholderNarrativeData(clanName, options),
      warriorNames: createPlaceholderWarriorNames(options.prefixes, options.suffixes),
      createGeneratedEventCanonNote: (origin) => createPlaceholderGeneratedEventCanonNote(clanName, origin),
      generatedBirthCanonNote: {
        source: `Generated ${clanName} birth`,
        confidence: 'inference',
        note: `A gameplay-generated ${clanName} kit born during the simulation, not a book-canon profile.`,
      },
    },
  }
}