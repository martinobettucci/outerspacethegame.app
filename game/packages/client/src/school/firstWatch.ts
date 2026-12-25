/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
/**
 * First-hour progression model.
 *
 * Every function here is pure. The host owns storage, rendering and navigation.
 * Functions return the same reference when nothing changes, so the host can
 * compare references to decide whether a save is needed.
 */

export const chapters = ['home', 'scope', 'probe', 'mine', 'farm', 'crew', 'signal'] as const;
export type Chapter = (typeof chapters)[number];

export const locales = ['fr', 'en'] as const;
export type Locale = (typeof locales)[number];

export type SiteState = 'absent' | 'building' | 'idle' | 'working';
export type ProbeState = 'absent' | 'building' | 'ready' | 'flying' | 'surveyed';

/** Snapshot of the game, computed by the host. */
export type Facts = {
  homeSeen: boolean;
  crewSeen: boolean;
  scope: SiteState;
  probe: ProbeState;
  mine: SiteState;
  farm: SiteState;
  allocated: boolean;
  curveSeen: boolean;
  foreignSignal: boolean;
  canSurvey: boolean;
};

export const WATCH_VERSION = 1 as const;

/** Durable progress for one account. Safe to pass to JSON.stringify. */
export type Watch = Readonly<{
  version: typeof WATCH_VERSION;
  owner: string;
  /** Completed chapters in canonical order. Entries are never removed. */
  completed: readonly Chapter[];
  /** Incomplete chapters set aside by the player, in canonical order. */
  skipped: readonly Chapter[];
  /** True while the whole guide is hidden. */
  dismissed: boolean;
  /** Completed chapter being reread, or null. */
  replay: Chapter | null;
}>;

/** Exact situation described by a lesson. */
export type Stage =
  | 'home.unseen'
  | 'home.seen'
  | `scope.${SiteState}`
  | `probe.${ProbeState}`
  | 'probe.wait.lens-absent'
  | 'probe.wait.lens-idle'
  | 'probe.wait.mine'
  | 'probe.wait.farm'
  | 'probe.wait.surface'
  | `mine.${SiteState}`
  | `farm.${SiteState}`
  | 'crew.unseen'
  | 'crew.unassigned'
  | 'crew.curve'
  | 'crew.settled'
  | 'signal.quiet.lens-absent'
  | 'signal.quiet.lens-idle'
  | 'signal.quiet.chart'
  | 'signal.known';

/** Destination of a lesson action. Focus names the site to highlight. */
export type ActionTarget =
  | Readonly<{ kind: 'surface'; focus: 'home' | 'probe' | 'mine' | 'farm' }>
  | Readonly<{ kind: 'lens' }>
  | Readonly<{ kind: 'production'; focus: 'mine' | 'farm' }>
  | Readonly<{ kind: 'crew' }>
  | Readonly<{ kind: 'curve' }>
  | Readonly<{ kind: 'chart' }>;

/** Action offered by a lesson. The chapter identifies the originating lesson. */
export type LessonAction = ActionTarget & Readonly<{ chapter: Chapter }>;

/** Action offered by the hub. It belongs to no chapter. */
export type ManualAction = Readonly<{ kind: 'manual'; chapter: null }>;

/** Every action the host must be able to dispatch. */
export type WatchAction = LessonAction | ManualAction;

export type LessonStatus = 'open' | 'skipped' | 'complete';

export type Lesson = Readonly<{
  chapter: Chapter;
  locale: Locale;
  stage: Stage;
  status: LessonStatus;
  /** True while the player is rereading this completed chapter. */
  replay: boolean;
  title: string;
  /** Lasting explanation of the subject. */
  purpose: string;
  /** Guidance for the current situation. */
  body: string;
  action: LessonAction;
  /** Visible text and accessible name of the action control. */
  actionLabel: string;
}>;

export type HubState = 'active' | 'set-aside' | 'complete';

export type HubEntry = Readonly<{
  chapter: Chapter;
  title: string;
  status: LessonStatus;
}>;

export type Hub = Readonly<{
  locale: Locale;
  state: HubState;
  title: string;
  body: string;
  next: Chapter | null;
  entries: readonly HubEntry[];
  action: ManualAction;
  actionLabel: string;
}>;

type Topic = Exclude<Chapter, 'signal'> | 'signal.quiet' | 'signal.known';

type LabelKey =
  | 'goToSurface'
  | 'findLens'
  | 'checkLens'
  | 'useLens'
  | 'watchProduction'
  | 'inspectCrew'
  | 'assignCrew'
  | 'openChart'
  | 'learnCurve'
  | 'openManual';

type Step = Readonly<{ target: ActionTarget; label: LabelKey }>;

type Copy = Readonly<{
  topics: Readonly<Record<Topic, Readonly<{ title: string; purpose: string }>>>;
  bodies: Readonly<Record<Stage, string>>;
  labels: Readonly<Record<LabelKey, string>>;
  hub: Readonly<{ title: string; bodies: Readonly<Record<HubState, string>> }>;
}>;

/** Evidence that completes each chapter. */
const evidence: Readonly<Record<Chapter, (f: Facts) => boolean>> = {
  home: (f) => f.homeSeen,
  scope: (f) => f.scope === 'working',
  probe: (f) => f.probe === 'surveyed',
  mine: (f) => f.mine === 'working',
  farm: (f) => f.farm === 'working',
  crew: (f) => f.allocated && f.curveSeen,
  signal: (f) => f.foreignSignal,
};

const openChart: Step = { target: { kind: 'chart' }, label: 'openChart' };
const findLens: Step = { target: { kind: 'lens' }, label: 'findLens' };
const useLens: Step = { target: { kind: 'lens' }, label: 'useLens' };
const inspectCrew: Step = { target: { kind: 'crew' }, label: 'inspectCrew' };

function goToSurface(focus: 'home' | 'probe' | 'mine' | 'farm'): Step {
  return { target: { kind: 'surface', focus }, label: 'goToSurface' };
}

function watchProduction(focus: 'mine' | 'farm'): Step {
  return { target: { kind: 'production', focus }, label: 'watchProduction' };
}

const steps: Readonly<Record<Stage, Step>> = {
  'home.unseen': goToSurface('home'),
  'home.seen': goToSurface('home'),
  'scope.absent': findLens,
  'scope.building': { target: { kind: 'lens' }, label: 'checkLens' },
  'scope.idle': useLens,
  'scope.working': openChart,
  'probe.absent': goToSurface('probe'),
  'probe.building': goToSurface('probe'),
  'probe.ready': openChart,
  'probe.flying': openChart,
  'probe.surveyed': openChart,
  'probe.wait.lens-absent': findLens,
  'probe.wait.lens-idle': useLens,
  'probe.wait.mine': watchProduction('mine'),
  'probe.wait.farm': watchProduction('farm'),
  'probe.wait.surface': goToSurface('home'),
  'mine.absent': goToSurface('mine'),
  'mine.building': goToSurface('mine'),
  'mine.idle': inspectCrew,
  'mine.working': watchProduction('mine'),
  'farm.absent': goToSurface('farm'),
  'farm.building': goToSurface('farm'),
  'farm.idle': inspectCrew,
  'farm.working': watchProduction('farm'),
  'crew.unseen': inspectCrew,
  'crew.unassigned': { target: { kind: 'crew' }, label: 'assignCrew' },
  'crew.curve': { target: { kind: 'curve' }, label: 'learnCurve' },
  'crew.settled': inspectCrew,
  'signal.quiet.lens-absent': findLens,
  'signal.quiet.lens-idle': useLens,
  'signal.quiet.chart': openChart,
  'signal.known': openChart,
};

const en: Copy = {
  topics: {
    home: {
      title: 'Home ground',
      purpose: 'The surface holds every site you build and run.',
    },
    scope: {
      title: 'The telescope',
      purpose: 'The telescope observes the sector from your surface.',
    },
    probe: {
      title: 'First survey',
      purpose: 'A probe travels to a target and surveys it up close.',
    },
    mine: {
      title: 'The mine',
      purpose: 'The mine extracts raw material.',
    },
    farm: {
      title: 'The farm',
      purpose: 'The farm grows food for the crew.',
    },
    crew: {
      title: 'The crew',
      purpose: 'The crew keeps your sites running, and you decide where people work.',
    },
    'signal.quiet': {
      title: 'Sector watch',
      purpose: 'The sector chart gathers what your telescope and probes record.',
    },
    'signal.known': {
      title: 'Foreign signal',
      purpose: 'A signal of foreign origin is on your records.',
    },
  },
  bodies: {
    'home.unseen':
      'Visit your home world and keep a pilot aboard a ship. This lets you inspect the colony and its crew.',
    'home.seen': 'You know the ground. Return whenever a site needs attention.',
    'scope.absent': 'Find the Telescope card in the building hand. Place it on a free tile.',
    'scope.building': 'Construction is under way. Observation can start once it is finished.',
    'scope.idle': 'Check the telescope for damage. An active telescope watches the sky automatically.',
    'scope.working': 'Your telescope is online. Select your world to see its range on the chart.',
    'probe.absent':
      'Place a Probe pad from the building hand. It occupies no tile. Open the orbital chart from the pad to build a probe.',
    'probe.building': 'The pad is under construction. When ready, use its orbital chart to build a probe.',
    'probe.ready':
      'Select Send probe, choose a visible world and check the range. On arrival, open that world’s report.',
    'probe.flying': 'The probe is in flight. The survey result will appear on the sector chart.',
    'probe.surveyed': 'The survey is complete. Read the result on the sector chart.',
    'probe.wait.lens-absent':
      'The probe is ready and no target is available for now. Use the wait to build the telescope.',
    'probe.wait.lens-idle':
      'The probe is ready and no target is available for now. Use the wait to check the telescope.',
    'probe.wait.mine':
      'The probe is ready and no target is available for now. Use the wait to check the mine.',
    'probe.wait.farm':
      'The probe is ready and no target is available for now. Use the wait to check the farm.',
    'probe.wait.surface':
      'The probe is ready and no target is available for now. Use the wait to develop the surface.',
    'mine.absent': 'Find the Mine card. Choose a deposit with reserves. Extraction reduces that supply.',
    'mine.building': 'Construction is under way. Extraction can start once it is finished.',
    'mine.idle': 'It is built and idle. Check who is assigned to it.',
    'mine.working':
      'Watch the mine’s actual output. The deposit is finite. Once exhausted it yields nothing.',
    'farm.absent':
      'Find the Farm card to grow food. Check its research requirements if the design is still locked.',
    'farm.building': 'Construction is under way. Growing can start once it is finished.',
    'farm.idle': 'It is built and idle. Check who is assigned to it.',
    'farm.working':
      'Compare the food harvest with daily demand. Keep a reserve for crews before increasing exports.',
    'crew.unseen':
      'Choose a working site. Change its headcount, apply the shift and inspect the efficiency curve.',
    'crew.unassigned':
      'Change a working site’s headcount. Apply the shift, then inspect the efficiency curve.',
    'crew.curve': 'People are assigned. The curve shows how output changes as a site gains people.',
    'crew.settled':
      'People are assigned and you have read the curve. Adjust the split as your needs change.',
    'signal.quiet.lens-absent': 'Build the telescope to add your first observations.',
    'signal.quiet.lens-idle': 'Check the telescope. Repair any damage to restore its view.',
    'signal.quiet.chart': 'Open the chart to see what is recorded so far.',
    'signal.known': 'No reply is required. Look it up on the sector chart whenever you like.',
  },
  labels: {
    goToSurface: 'Go to surface',
    findLens: 'Find the telescope',
    checkLens: 'Check the telescope',
    useLens: 'Check telescope status',
    watchProduction: 'Watch production',
    inspectCrew: 'Inspect crew',
    assignCrew: 'Assign crew',
    openChart: 'Open sector chart',
    learnCurve: 'Learn the curve',
    openManual: 'Open manual',
  },
  hub: {
    title: 'First watch',
    bodies: {
      active: 'Take the steps in any order. Your progress is kept.',
      'set-aside': 'The remaining steps are set aside. Recall one to continue.',
      complete: 'Every step is complete. The manual stays available for reference.',
    },
  },
};

const fr: Copy = {
  topics: {
    home: {
      title: 'Votre terrain',
      purpose: 'La surface réunit tous les sites que vous construisez et exploitez.',
    },
    scope: {
      title: 'Le télescope',
      purpose: 'Le télescope observe le secteur depuis la surface.',
    },
    probe: {
      title: 'Premier relevé',
      purpose: 'Une sonde rejoint une cible et en fait le relevé de près.',
    },
    mine: {
      title: 'La mine',
      purpose: 'La mine extrait des matières premières.',
    },
    farm: {
      title: 'La ferme',
      purpose: 'La ferme produit la nourriture de l’équipage.',
    },
    crew: {
      title: 'L’équipage',
      purpose: 'L’équipage fait tourner vos sites et vous décidez où chacun travaille.',
    },
    'signal.quiet': {
      title: 'Veille du secteur',
      purpose: 'La carte du secteur rassemble ce que le télescope et les sondes enregistrent.',
    },
    'signal.known': {
      title: 'Signal étranger',
      purpose: 'Un signal d’origine étrangère figure dans vos relevés.',
    },
  },
  bodies: {
    'home.unseen':
      'Visitez votre monde de départ et gardez un pilote à bord pour faire le point sur la colonie et son équipage.',
    'home.seen': 'Vous connaissez le terrain. Revenez-y dès qu’un site demande votre attention.',
    'scope.absent': 'Choisissez le télescope dans la main de construction. Placez-le sur une case libre.',
    'scope.building':
      'Le chantier est en cours. L’observation pourra commencer une fois les travaux terminés.',
    'scope.idle':
      'Vérifiez les dégâts sur le télescope. Dès la remise en service, il observe automatiquement le ciel.',
    'scope.working':
      'Le télescope observe le ciel. Sélectionnez votre planète sur la carte pour voir sa portée.',
    'probe.absent':
      'Prenez une rampe de sondes dans la main de construction. Elle n’occupe aucune case. Ouvrez sa carte orbitale pour construire une sonde.',
    'probe.building':
      'La rampe de sondes est en chantier. Dès sa mise en service, ouvrez la carte orbitale pour construire une sonde.',
    'probe.ready':
      'Choisissez Envoyer la sonde, puis un monde visible. Vérifiez la portée. À l’arrivée, ouvrez la fiche de ce monde.',
    'probe.flying': 'La sonde est en vol. Le résultat du relevé apparaîtra sur la carte du secteur.',
    'probe.surveyed': 'Le relevé est terminé. Consultez le résultat sur la carte du secteur.',
    'probe.wait.lens-absent':
      'La sonde est prête et aucune cible n’est disponible pour le moment. Profitez-en pour construire le télescope.',
    'probe.wait.lens-idle':
      'La sonde est prête et aucune cible n’est disponible pour le moment. Profitez-en pour vérifier le télescope.',
    'probe.wait.mine':
      'La sonde est prête et aucune cible n’est disponible pour le moment. Profitez-en pour contrôler la mine.',
    'probe.wait.farm':
      'La sonde est prête et aucune cible n’est disponible pour le moment. Profitez-en pour contrôler la ferme.',
    'probe.wait.surface':
      'La sonde est prête et aucune cible n’est disponible pour le moment. Profitez-en pour aménager la surface.',
    'mine.absent':
      'Repérez la carte Mine. Choisissez un gisement encore riche. Chaque extraction réduit sa réserve.',
    'mine.building':
      'Le chantier est en cours. L’extraction pourra commencer une fois les travaux terminés.',
    'mine.idle': 'Elle est construite et inactive. Vérifiez qui y est affecté.',
    'mine.working':
      'La mine produit. Surveillez le rendement et le stock du gisement. Un gisement épuisé ne produit plus rien.',
    'farm.absent':
      'Repérez la carte Ferme pour produire de la nourriture. Si le plan est verrouillé, consultez ses prérequis.',
    'farm.building':
      'Le chantier est en cours. Les cultures pourront commencer une fois les travaux terminés.',
    'farm.idle': 'Elle est construite et inactive. Vérifiez qui y est affecté.',
    'farm.working':
      'Comparez la récolte aux besoins quotidiens. Gardez une réserve pour les équipages avant de vendre.',
    'crew.unseen':
      'Choisissez un site actif. Modifiez l’effectif, validez la répartition et consultez la courbe de rendement.',
    'crew.unassigned':
      'Sur un site actif, modifiez l’effectif et validez la répartition. Consultez ensuite la courbe de rendement.',
    'crew.curve':
      'L’équipage est affecté. La courbe montre comment le rendement évolue quand un site reçoit du renfort.',
    'crew.settled':
      'L’équipage est affecté et vous avez lu la courbe. Revoyez la répartition selon vos besoins.',
    'signal.quiet.lens-absent': 'Construisez le télescope pour y ajouter vos premières observations.',
    'signal.quiet.lens-idle':
      'Contrôlez le télescope. Réparez les dégâts pour reprendre les observations.',
    'signal.quiet.chart': 'Ouvrez la carte pour voir ce qui est déjà enregistré.',
    'signal.known':
      'Aucune réponse n’est nécessaire. Retrouvez-le sur la carte du secteur quand vous le souhaitez.',
  },
  labels: {
    goToSurface: 'Aller à la surface',
    findLens: 'Trouver le télescope',
    checkLens: 'Voir le télescope',
    useLens: 'Vérifier le télescope',
    watchProduction: 'Suivre la production',
    inspectCrew: 'Inspecter l’équipage',
    assignCrew: 'Affecter l’équipage',
    openChart: 'Ouvrir la carte du secteur',
    learnCurve: 'Comprendre la courbe',
    openManual: 'Ouvrir le manuel',
  },
  hub: {
    title: 'Premier quart',
    bodies: {
      active: 'Suivez les étapes dans l’ordre de votre choix. Votre progression est conservée.',
      'set-aside': 'Les étapes restantes sont mises de côté. Reprenez-en une pour continuer.',
      complete: 'Toutes les étapes sont terminées. Le manuel reste à votre disposition.',
    },
  },
};

const copies: Readonly<Record<Locale, Copy>> = { fr, en };

/** Creates empty progress for an account. */
export function createWatch(owner: string): Watch {
  return {
    version: WATCH_VERSION,
    owner,
    completed: [],
    skipped: [],
    dismissed: false,
    replay: null,
  };
}

/** Returns the storage key for an account. Distinct owners get distinct keys. */
export function watchKey(owner: string): string {
  return `first-watch/${owner}`;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function asRecord(value: unknown): Readonly<Record<string, unknown>> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  return value as Readonly<Record<string, unknown>>;
}

/** Keeps known chapters, removes duplicates and restores canonical order. */
function readChapters(value: unknown): readonly Chapter[] {
  if (!Array.isArray(value)) return [];
  const list: readonly unknown[] = value;
  return chapters.filter((chapter) => list.includes(chapter));
}

/**
 * Reads saved progress for an account.
 *
 * Accepts parsed JSON or raw JSON text. Unreadable data, an unsupported version
 * or a save owned by another account yields empty progress. Within a valid
 * envelope, damaged fields are repaired and valid completions are kept.
 */
export function readWatch(value: unknown, owner: string): Watch {
  const record = asRecord(typeof value === 'string' ? parseJson(value) : value);
  if (record === null || record['version'] !== WATCH_VERSION || record['owner'] !== owner) {
    return createWatch(owner);
  }
  const completed = readChapters(record['completed']);
  const dismissed = record['dismissed'] === true;
  const replay = completed.find((chapter) => chapter === record['replay']) ?? null;
  return {
    version: WATCH_VERSION,
    owner,
    completed,
    skipped: readChapters(record['skipped']).filter((chapter) => !completed.includes(chapter)),
    dismissed,
    replay: dismissed ? null : replay,
  };
}

/**
 * Records every chapter proven by the facts, in any order.
 *
 * Completions persist when the facts later regress. Progress is recorded even
 * while the guide is hidden or the chapter is set aside.
 */
export function observe(w: Watch, f: Facts): Watch {
  const completed = chapters.filter((chapter) => w.completed.includes(chapter) || evidence[chapter](f));
  if (completed.length === w.completed.length) return w;
  return {
    ...w,
    completed,
    skipped: w.skipped.filter((chapter) => !completed.includes(chapter)),
  };
}

/**
 * Lists chapters completed between two states of the same account.
 * Returns an empty list when the owners differ.
 */
export function completedSince(before: Watch, after: Watch): readonly Chapter[] {
  if (before.owner !== after.owner) return [];
  return after.completed.filter((chapter) => !before.completed.includes(chapter));
}

/**
 * Hides the guide, or sets one chapter aside when a chapter is given.
 *
 * Hiding the guide ends any replay. Setting a chapter aside never completes it,
 * and a completed chapter cannot be set aside.
 */
export function dismiss(w: Watch, chapter?: Chapter): Watch {
  if (chapter === undefined) {
    return w.dismissed ? w : { ...w, dismissed: true, replay: null };
  }
  if (w.completed.includes(chapter) || w.skipped.includes(chapter)) return w;
  return {
    ...w,
    skipped: chapters.filter((entry) => entry === chapter || w.skipped.includes(entry)),
  };
}

/**
 * Shows the guide. When a chapter is given, also returns it to the open steps.
 * Without a chapter, steps already set aside stay set aside.
 */
export function recall(w: Watch, chapter?: Chapter): Watch {
  const skipped = chapter === undefined ? w.skipped : w.skipped.filter((entry) => entry !== chapter);
  if (!w.dismissed && skipped.length === w.skipped.length) return w;
  return { ...w, dismissed: false, skipped };
}

/**
 * Selects the first incomplete chapter that has not been set aside.
 * Returns null when no such chapter remains. Replay does not affect the result.
 */
export function nextChapter(w: Watch): Chapter | null {
  return (
    chapters.find((chapter) => !w.completed.includes(chapter) && !w.skipped.includes(chapter)) ?? null
  );
}

/**
 * Starts or stops rereading a completed chapter.
 *
 * Starting a replay shows the guide. Progress is never altered. An incomplete
 * chapter cannot be replayed and leaves the state unchanged.
 */
export function toggleReplay(w: Watch, chapter: Chapter): Watch {
  if (!w.completed.includes(chapter)) return w;
  if (w.replay === chapter) return { ...w, replay: null };
  return { ...w, dismissed: false, replay: chapter };
}

/**
 * Selects the chapter the guide should display.
 * A replay takes priority over the next step. A hidden guide displays nothing.
 */
export function visibleChapter(w: Watch): Chapter | null {
  if (w.dismissed) return null;
  return w.replay ?? nextChapter(w);
}

function statusOf(w: Watch, chapter: Chapter): LessonStatus {
  if (w.completed.includes(chapter)) return 'complete';
  return w.skipped.includes(chapter) ? 'skipped' : 'open';
}

function topicOf(w: Watch, f: Facts, chapter: Chapter): Topic {
  if (chapter !== 'signal') return chapter;
  return f.foreignSignal || w.completed.includes('signal') ? 'signal.known' : 'signal.quiet';
}

function probeStage(f: Facts): Stage {
  if (f.probe !== 'ready') return `probe.${f.probe}` as const;
  if (f.canSurvey) return 'probe.ready';
  if (f.scope === 'absent') return 'probe.wait.lens-absent';
  if (f.scope === 'idle') return 'probe.wait.lens-idle';
  if (f.mine === 'working') return 'probe.wait.mine';
  if (f.farm === 'working') return 'probe.wait.farm';
  return 'probe.wait.surface';
}

function crewStage(f: Facts, complete: boolean): Stage {
  if (!f.allocated) return f.crewSeen || complete ? 'crew.unassigned' : 'crew.unseen';
  return f.curveSeen || complete ? 'crew.settled' : 'crew.curve';
}

function signalStage(f: Facts, complete: boolean): Stage {
  if (f.foreignSignal || complete) return 'signal.known';
  if (f.scope === 'absent') return 'signal.quiet.lens-absent';
  if (f.scope === 'idle') return 'signal.quiet.lens-idle';
  return 'signal.quiet.chart';
}

function stageOf(w: Watch, f: Facts, chapter: Chapter): Stage {
  const complete = w.completed.includes(chapter);
  switch (chapter) {
    case 'home':
      return f.homeSeen || complete ? 'home.seen' : 'home.unseen';
    case 'scope':
      return `scope.${f.scope}` as const;
    case 'probe':
      return probeStage(f);
    case 'mine':
      return `mine.${f.mine}` as const;
    case 'farm':
      return `farm.${f.farm}` as const;
    case 'crew':
      return crewStage(f, complete);
    case 'signal':
      return signalStage(f, complete);
  }
}

/**
 * Builds the lesson for a chapter from recorded progress and current facts.
 *
 * Calling this function never changes progress. The body always describes the
 * current situation, including when a completed site has since become idle.
 */
export function explain(w: Watch, f: Facts, chapter: Chapter, locale: Locale): Lesson {
  const copy = copies[locale];
  const stage = stageOf(w, f, chapter);
  const step = steps[stage];
  const topic = copy.topics[topicOf(w, f, chapter)];
  return {
    chapter,
    locale,
    stage,
    status: statusOf(w, chapter),
    replay: w.replay === chapter,
    title: topic.title,
    purpose: topic.purpose,
    body: copy.bodies[stage],
    action: { ...step.target, chapter },
    actionLabel: copy.labels[step.label],
  };
}

/**
 * Builds the overview of all chapters, with the manual as its single action.
 * Titles stay neutral for content the player has not discovered.
 */
export function describeHub(w: Watch, f: Facts, locale: Locale): Hub {
  const copy = copies[locale];
  const next = nextChapter(w);
  const state: HubState =
    next !== null ? 'active' : w.completed.length === chapters.length ? 'complete' : 'set-aside';
  return {
    locale,
    state,
    title: copy.hub.title,
    body: copy.hub.bodies[state],
    next,
    entries: chapters.map((chapter) => ({
      chapter,
      title: copy.topics[topicOf(w, f, chapter)].title,
      status: statusOf(w, chapter),
    })),
    action: { kind: 'manual', chapter: null },
    actionLabel: copy.labels.openManual,
  };
}
