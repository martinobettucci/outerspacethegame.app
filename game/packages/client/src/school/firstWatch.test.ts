/** @verifies docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
import { describe, expect, it } from 'vitest';
import {
  WATCH_VERSION,
  chapters,
  completedSince,
  createWatch,
  describeHub,
  dismiss,
  explain,
  locales,
  nextChapter,
  observe,
  readWatch,
  recall,
  toggleReplay,
  visibleChapter,
  watchKey,
} from './firstWatch';
import type { ActionTarget, Chapter, Facts, ProbeState, SiteState, Stage, Watch } from './firstWatch';

const OWNER = 'account-a';
const OTHER = 'account-b';

const siteStates: readonly SiteState[] = ['absent', 'building', 'idle', 'working'];
const probeStates: readonly ProbeState[] = ['absent', 'building', 'ready', 'flying', 'surveyed'];
const booleans: readonly boolean[] = [false, true];

const blank: Facts = {
  homeSeen: false,
  crewSeen: false,
  scope: 'absent',
  probe: 'absent',
  mine: 'absent',
  farm: 'absent',
  allocated: false,
  curveSeen: false,
  foreignSignal: false,
  canSurvey: false,
};

const finished: Facts = {
  homeSeen: true,
  crewSeen: true,
  scope: 'working',
  probe: 'surveyed',
  mine: 'working',
  farm: 'working',
  allocated: true,
  curveSeen: true,
  foreignSignal: true,
  canSurvey: true,
};

function facts(overrides: Partial<Facts> = {}): Facts {
  return { ...blank, ...overrides };
}

/** Freezes a state so that any mutation throws in strict mode. */
function frozen(w: Watch): Watch {
  Object.freeze(w.completed);
  Object.freeze(w.skipped);
  return Object.freeze(w);
}

function fresh(owner = OWNER): Watch {
  return frozen(createWatch(owner));
}

function complete(): Watch {
  return frozen(observe(fresh(), finished));
}

function* everySituation(): Generator<Facts> {
  for (const scope of siteStates)
    for (const probe of probeStates)
      for (const mine of siteStates)
        for (const farm of siteStates)
          for (const canSurvey of booleans)
            for (const foreignSignal of booleans)
              yield facts({ scope, probe, mine, farm, canSurvey, foreignSignal });
  for (const homeSeen of booleans)
    for (const crewSeen of booleans)
      for (const allocated of booleans)
        for (const curveSeen of booleans) yield facts({ homeSeen, crewSeen, allocated, curveSeen });
}

describe('createWatch and watchKey', () => {
  it('starts with no progress', () => {
    expect(createWatch(OWNER)).toEqual({
      version: WATCH_VERSION,
      owner: OWNER,
      completed: [],
      skipped: [],
      dismissed: false,
      replay: null,
    });
  });

  it('gives each account its own key', () => {
    expect(watchKey(OWNER)).toBe(watchKey(OWNER));
    expect(watchKey(OWNER)).not.toBe(watchKey(OTHER));
  });
});

describe('readWatch', () => {
  it('round trips through parsed JSON and raw JSON text', () => {
    const saved = toggleReplay(
      dismiss(observe(fresh(), facts({ homeSeen: true, mine: 'working' })), 'farm'),
      'mine',
    );
    const text = JSON.stringify(saved);
    expect(readWatch(JSON.parse(text), OWNER)).toEqual(saved);
    expect(readWatch(text, OWNER)).toEqual(saved);
  });

  const unusable: readonly (readonly [string, unknown])[] = [
    ['undefined', undefined],
    ['null', null],
    ['a number', 7],
    ['a boolean', true],
    ['an array', []],
    ['an empty object', {}],
    ['empty text', ''],
    ['truncated JSON', '{"version":1,'],
    ['JSON null', 'null'],
    ['an unknown version', { ...createWatch(OWNER), version: 99, completed: ['home'] }],
    ['a version of the wrong type', { ...createWatch(OWNER), version: '1', completed: ['home'] }],
    ['a missing owner', { version: WATCH_VERSION, completed: ['home'] }],
  ];
  for (const [name, value] of unusable) {
    it(`starts fresh from ${name}`, () => {
      expect(readWatch(value, OWNER)).toEqual(createWatch(OWNER));
    });
  }

  it('keeps valid completions and repairs damaged lists', () => {
    const w = readWatch(
      {
        version: WATCH_VERSION,
        owner: OWNER,
        completed: ['mine', 'home', 'mine', 'unknown', 4, null],
        skipped: ['farm', 'mine', 'farm', {}],
        dismissed: 'yes',
        replay: 'unknown',
        extra: 'ignored',
      },
      OWNER,
    );
    expect(w).toEqual({
      version: WATCH_VERSION,
      owner: OWNER,
      completed: ['home', 'mine'],
      skipped: ['farm'],
      dismissed: false,
      replay: null,
    });
  });

  it('replaces fields of the wrong type', () => {
    const w = readWatch(
      { version: WATCH_VERSION, owner: OWNER, completed: 'home', skipped: 3, dismissed: 1 },
      OWNER,
    );
    expect(w).toEqual(createWatch(OWNER));
  });

  it('drops a replay of an incomplete chapter', () => {
    expect(readWatch({ ...createWatch(OWNER), replay: 'mine' }, OWNER).replay).toBeNull();
  });

  it('drops a replay from a hidden guide', () => {
    const value = { ...createWatch(OWNER), completed: ['home'], dismissed: true, replay: 'home' };
    const w = readWatch(value, OWNER);
    expect(w.dismissed).toBe(true);
    expect(w.replay).toBeNull();
  });

  it('separates two identities on one device', () => {
    const store = new Map<string, string>();
    store.set(watchKey(OWNER), JSON.stringify(observe(fresh(), facts({ homeSeen: true }))));
    store.set(watchKey(OTHER), JSON.stringify(observe(fresh(OTHER), facts({ farm: 'working' }))));

    expect(readWatch(store.get(watchKey(OWNER)), OWNER).completed).toEqual(['home']);
    expect(readWatch(store.get(watchKey(OTHER)), OTHER).completed).toEqual(['farm']);
  });

  it('refuses a save that belongs to another identity', () => {
    expect(readWatch(JSON.stringify(complete()), OTHER)).toEqual(createWatch(OTHER));
  });
});

describe('observe', () => {
  const proofs: readonly (readonly [Chapter, Partial<Facts>])[] = [
    ['home', { homeSeen: true }],
    ['scope', { scope: 'working' }],
    ['probe', { probe: 'surveyed' }],
    ['mine', { mine: 'working' }],
    ['farm', { farm: 'working' }],
    ['crew', { allocated: true, curveSeen: true }],
    ['signal', { foreignSignal: true }],
  ];
  for (const [chapter, proof] of proofs) {
    it(`completes only ${chapter} from its own evidence`, () => {
      expect(observe(fresh(), facts(proof)).completed).toEqual([chapter]);
    });
  }

  const insufficient: readonly (readonly [string, Partial<Facts>])[] = [
    ['visiting the crew screen', { crewSeen: true }],
    ['viewing the curve', { curveSeen: true }],
    ['visiting the crew screen and viewing the curve', { crewSeen: true, curveSeen: true }],
    ['assigning crew before reading the curve', { crewSeen: true, allocated: true }],
    ['having a target available', { canSurvey: true }],
    [
      'sites under construction',
      { scope: 'building', probe: 'building', mine: 'building', farm: 'building' },
    ],
    ['idle sites and a ready probe', { scope: 'idle', probe: 'ready', mine: 'idle', farm: 'idle' }],
    ['a probe in flight', { probe: 'flying', canSurvey: true }],
  ];
  for (const [name, partial] of insufficient) {
    it(`completes nothing from ${name}`, () => {
      const w = fresh();
      expect(observe(w, facts(partial))).toBe(w);
    });
  }

  it('accepts chapters out of order and stores them in canonical order', () => {
    let w = observe(fresh(), facts({ foreignSignal: true }));
    w = observe(w, facts({ farm: 'working' }));
    w = observe(w, facts({ homeSeen: true }));
    expect(w.completed).toEqual(['home', 'farm', 'signal']);
    expect(nextChapter(w)).toBe('scope');
  });

  it('returns the same reference for a duplicate observation', () => {
    const w = frozen(observe(fresh(), facts({ homeSeen: true })));
    expect(observe(w, facts({ homeSeen: true }))).toBe(w);
  });

  it('keeps completions when facts regress', () => {
    const w = complete();
    expect(observe(w, blank)).toBe(w);
    expect(w.completed).toEqual([...chapters]);
  });

  it('records progress while the guide is hidden', () => {
    const w = observe(frozen(dismiss(fresh())), facts({ mine: 'working' }));
    expect(w.completed).toEqual(['mine']);
    expect(w.dismissed).toBe(true);
  });

  it('completes a chapter that was set aside', () => {
    const w = observe(frozen(dismiss(fresh(), 'mine')), facts({ mine: 'working' }));
    expect(w.completed).toEqual(['mine']);
    expect(w.skipped).toEqual([]);
  });

  it('completes the signal chapter without asking for a response', () => {
    const w = observe(fresh(), facts({ foreignSignal: true }));
    expect(w.completed).toContain('signal');
    expect(explain(w, facts({ foreignSignal: true }), 'signal', 'en').body).toContain(
      'No reply is required',
    );
  });
});

describe('completedSince', () => {
  it('lists new completions once', () => {
    const before = fresh();
    const after = observe(before, facts({ homeSeen: true, farm: 'working' }));
    expect(completedSince(before, after)).toEqual(['home', 'farm']);
    expect(completedSince(after, after)).toEqual([]);
  });

  it('lists nothing across an account change', () => {
    expect(completedSince(fresh(OTHER), complete())).toEqual([]);
  });
});

describe('dismiss and recall', () => {
  it('hides and shows the guide without losing progress', () => {
    const w = frozen(observe(fresh(), facts({ homeSeen: true })));
    const hidden = frozen(dismiss(w));
    expect(visibleChapter(hidden)).toBeNull();
    expect(hidden.completed).toEqual(['home']);
    expect(recall(hidden)).toEqual(w);
  });

  it('sets chapters aside without completing them', () => {
    const w = dismiss(frozen(dismiss(fresh(), 'scope')), 'home');
    expect(w.skipped).toEqual(['home', 'scope']);
    expect(w.completed).toEqual([]);
    expect(nextChapter(w)).toBe('probe');
  });

  it('recalls one chapter and shows the guide', () => {
    const w = frozen(dismiss(dismiss(dismiss(fresh(), 'home'), 'scope')));
    const recalled = recall(w, 'home');
    expect(recalled.dismissed).toBe(false);
    expect(recalled.skipped).toEqual(['scope']);
    expect(visibleChapter(recalled)).toBe('home');
  });

  it('keeps chapters set aside when only the guide is recalled', () => {
    const w = frozen(dismiss(dismiss(fresh(), 'home')));
    expect(recall(w).skipped).toEqual(['home']);
  });

  it('returns the same reference when nothing changes', () => {
    const w = fresh();
    const hidden = frozen(dismiss(w));
    const skipped = frozen(dismiss(w, 'mine'));
    const done = complete();
    expect(recall(w)).toBe(w);
    expect(recall(w, 'mine')).toBe(w);
    expect(dismiss(hidden)).toBe(hidden);
    expect(dismiss(skipped, 'mine')).toBe(skipped);
    expect(dismiss(done, 'mine')).toBe(done);
  });
});

describe('nextChapter and visibleChapter', () => {
  it('walks through the chapters in order', () => {
    let w = fresh();
    const visited: Chapter[] = [];
    for (let next = nextChapter(w); next !== null; next = nextChapter(w)) {
      visited.push(next);
      w = frozen(dismiss(w, next));
    }
    expect(visited).toEqual([...chapters]);
  });

  it('returns null when every chapter is complete', () => {
    expect(nextChapter(complete())).toBeNull();
    expect(visibleChapter(complete())).toBeNull();
  });

  it('shows the next step when there is no replay', () => {
    expect(visibleChapter(fresh())).toBe('home');
  });
});

describe('toggleReplay', () => {
  it('opens and closes a completed chapter without changing progress', () => {
    const w = frozen(observe(fresh(), facts({ homeSeen: true })));
    const replaying = frozen(toggleReplay(w, 'home'));
    expect(visibleChapter(replaying)).toBe('home');
    expect(nextChapter(replaying)).toBe('scope');
    expect(replaying.completed).toEqual(w.completed);
    expect(toggleReplay(replaying, 'home')).toEqual(w);
  });

  it('switches directly between completed chapters', () => {
    const w = toggleReplay(frozen(toggleReplay(complete(), 'mine')), 'farm');
    expect(w.replay).toBe('farm');
  });

  it('ignores an incomplete chapter', () => {
    const w = fresh();
    expect(toggleReplay(w, 'mine')).toBe(w);
  });

  it('shows a hidden guide, and hiding the guide ends the replay', () => {
    const replaying = frozen(toggleReplay(frozen(dismiss(complete())), 'crew'));
    expect(visibleChapter(replaying)).toBe('crew');
    expect(dismiss(replaying).replay).toBeNull();
  });

  it('marks only the replayed lesson', () => {
    const w = toggleReplay(complete(), 'mine');
    expect(explain(w, finished, 'mine', 'en').replay).toBe(true);
    expect(explain(w, finished, 'farm', 'en').replay).toBe(false);
  });
});

describe('explain', () => {
  type Case = readonly [Chapter, Partial<Facts>, Stage, ActionTarget, string, string];
  const cases: readonly Case[] = [
    ['home', {}, 'home.unseen', { kind: 'surface', focus: 'home' }, 'Go to surface', 'Aller à la surface'],
    [
      'home',
      { homeSeen: true },
      'home.seen',
      { kind: 'surface', focus: 'home' },
      'Go to surface',
      'Aller à la surface',
    ],
    ['scope', {}, 'scope.absent', { kind: 'lens' }, 'Find the telescope', 'Trouver le télescope'],
    [
      'scope',
      { scope: 'building' },
      'scope.building',
      { kind: 'lens' },
      'Check the telescope',
      'Voir le télescope',
    ],
    [
      'scope',
      { scope: 'idle' },
      'scope.idle',
      { kind: 'lens' },
      'Check telescope status',
      'Vérifier le télescope',
    ],
    [
      'scope',
      { scope: 'working' },
      'scope.working',
      { kind: 'chart' },
      'Open sector chart',
      'Ouvrir la carte du secteur',
    ],
    [
      'probe',
      {},
      'probe.absent',
      { kind: 'surface', focus: 'probe' },
      'Go to surface',
      'Aller à la surface',
    ],
    [
      'probe',
      { probe: 'building' },
      'probe.building',
      { kind: 'surface', focus: 'probe' },
      'Go to surface',
      'Aller à la surface',
    ],
    [
      'probe',
      { probe: 'ready', canSurvey: true },
      'probe.ready',
      { kind: 'chart' },
      'Open sector chart',
      'Ouvrir la carte du secteur',
    ],
    [
      'probe',
      { probe: 'flying' },
      'probe.flying',
      { kind: 'chart' },
      'Open sector chart',
      'Ouvrir la carte du secteur',
    ],
    [
      'probe',
      { probe: 'surveyed' },
      'probe.surveyed',
      { kind: 'chart' },
      'Open sector chart',
      'Ouvrir la carte du secteur',
    ],
    ['mine', {}, 'mine.absent', { kind: 'surface', focus: 'mine' }, 'Go to surface', 'Aller à la surface'],
    [
      'mine',
      { mine: 'building' },
      'mine.building',
      { kind: 'surface', focus: 'mine' },
      'Go to surface',
      'Aller à la surface',
    ],
    ['mine', { mine: 'idle' }, 'mine.idle', { kind: 'crew' }, 'Inspect crew', 'Inspecter l’équipage'],
    [
      'mine',
      { mine: 'working' },
      'mine.working',
      { kind: 'production', focus: 'mine' },
      'Watch production',
      'Suivre la production',
    ],
    ['farm', {}, 'farm.absent', { kind: 'surface', focus: 'farm' }, 'Go to surface', 'Aller à la surface'],
    [
      'farm',
      { farm: 'building' },
      'farm.building',
      { kind: 'surface', focus: 'farm' },
      'Go to surface',
      'Aller à la surface',
    ],
    ['farm', { farm: 'idle' }, 'farm.idle', { kind: 'crew' }, 'Inspect crew', 'Inspecter l’équipage'],
    [
      'farm',
      { farm: 'working' },
      'farm.working',
      { kind: 'production', focus: 'farm' },
      'Watch production',
      'Suivre la production',
    ],
    ['crew', {}, 'crew.unseen', { kind: 'crew' }, 'Inspect crew', 'Inspecter l’équipage'],
    [
      'crew',
      { crewSeen: true },
      'crew.unassigned',
      { kind: 'crew' },
      'Assign crew',
      'Affecter l’équipage',
    ],
    [
      'crew',
      { allocated: true },
      'crew.curve',
      { kind: 'curve' },
      'Learn the curve',
      'Comprendre la courbe',
    ],
    [
      'crew',
      { allocated: true, curveSeen: true },
      'crew.settled',
      { kind: 'crew' },
      'Inspect crew',
      'Inspecter l’équipage',
    ],
    [
      'signal',
      {},
      'signal.quiet.lens-absent',
      { kind: 'lens' },
      'Find the telescope',
      'Trouver le télescope',
    ],
    [
      'signal',
      { scope: 'idle' },
      'signal.quiet.lens-idle',
      { kind: 'lens' },
      'Check telescope status',
      'Vérifier le télescope',
    ],
    [
      'signal',
      { scope: 'building' },
      'signal.quiet.chart',
      { kind: 'chart' },
      'Open sector chart',
      'Ouvrir la carte du secteur',
    ],
    [
      'signal',
      { scope: 'working' },
      'signal.quiet.chart',
      { kind: 'chart' },
      'Open sector chart',
      'Ouvrir la carte du secteur',
    ],
    [
      'signal',
      { foreignSignal: true },
      'signal.known',
      { kind: 'chart' },
      'Open sector chart',
      'Ouvrir la carte du secteur',
    ],
  ];
  for (const [chapter, partial, stage, target, english, french] of cases) {
    it(`guides ${stage} from ${JSON.stringify(partial)}`, () => {
      const lesson = explain(fresh(), facts(partial), chapter, 'en');
      expect(lesson.stage).toBe(stage);
      expect(lesson.action).toEqual({ ...target, chapter });
      expect(lesson.actionLabel).toBe(english);
      expect(explain(fresh(), facts(partial), chapter, 'fr').actionLabel).toBe(french);
    });
  }

  type WaitCase = readonly [Partial<Facts>, Stage, ActionTarget];
  const waits: readonly WaitCase[] = [
    [{ scope: 'absent', mine: 'working' }, 'probe.wait.lens-absent', { kind: 'lens' }],
    [{ scope: 'idle', mine: 'working' }, 'probe.wait.lens-idle', { kind: 'lens' }],
    [
      { scope: 'working', mine: 'working', farm: 'working' },
      'probe.wait.mine',
      { kind: 'production', focus: 'mine' },
    ],
    [{ scope: 'building', farm: 'working' }, 'probe.wait.farm', { kind: 'production', focus: 'farm' }],
    [{ scope: 'working' }, 'probe.wait.surface', { kind: 'surface', focus: 'home' }],
  ];
  for (const [partial, stage, target] of waits) {
    it(`offers ${stage} and keeps the probe step open without a target`, () => {
      const f = facts({ ...partial, probe: 'ready', canSurvey: false });
      const w = observe(fresh(), f);
      const lesson = explain(w, f, 'probe', 'en');
      expect(w.completed).not.toContain('probe');
      expect(lesson.status).toBe('open');
      expect(lesson.stage).toBe(stage);
      expect(lesson.action).toEqual({ ...target, chapter: 'probe' });
      expect(lesson.body).toContain('no target is available');
    });
  }

  it('gives every site state its own text', () => {
    for (const locale of locales) {
      for (const chapter of ['scope', 'mine', 'farm'] as const) {
        const bodies = siteStates.map(
          (state) => explain(fresh(), facts({ [chapter]: state }), chapter, locale).body,
        );
        expect(new Set(bodies).size).toBe(siteStates.length);
      }
    }
  });

  it('reports the status of open, skipped and completed chapters', () => {
    const w = dismiss(observe(fresh(), facts({ homeSeen: true })), 'mine');
    expect(explain(w, blank, 'home', 'en').status).toBe('complete');
    expect(explain(w, blank, 'mine', 'en').status).toBe('skipped');
    expect(explain(w, blank, 'farm', 'en').status).toBe('open');
  });

  it('describes the current state of a completed site', () => {
    const lesson = explain(complete(), { ...finished, mine: 'idle' }, 'mine', 'en');
    expect(lesson.status).toBe('complete');
    expect(lesson.stage).toBe('mine.idle');
  });

  it('remembers learned subjects when their facts are temporarily unseen', () => {
    const w = complete();
    expect(explain(w, blank, 'home', 'en').stage).toBe('home.seen');
    expect(explain(w, blank, 'crew', 'en').stage).toBe('crew.unassigned');
    expect(explain(w, facts({ allocated: true }), 'crew', 'en').stage).toBe('crew.settled');
    expect(explain(w, blank, 'signal', 'en').stage).toBe('signal.known');
  });

  it('is deterministic and leaves its inputs unchanged', () => {
    const w = fresh();
    const f = Object.freeze(facts({ probe: 'ready' }));
    expect(explain(w, f, 'probe', 'fr')).toEqual(explain(w, f, 'probe', 'fr'));
    expect(w).toEqual(createWatch(OWNER));
  });
});

describe('copy', () => {
  it('reaches every stage with complete, clean text in both locales', () => {
    const reached = new Set<Stage>();
    const texts = new Set<string>();
    for (const w of [fresh(), complete()]) {
      for (const f of everySituation()) {
        for (const chapter of chapters) {
          for (const locale of locales) {
            const lesson = explain(w, f, chapter, locale);
            reached.add(lesson.stage);
            texts.add(lesson.title);
            texts.add(lesson.purpose);
            texts.add(lesson.body);
            texts.add(lesson.actionLabel);
          }
        }
      }
    }
    expect(reached.size).toBe(32);
    const faulty = [...texts].filter(
      (text) => text.trim() === '' || text !== text.trim() || /[\d:;—]|undefined/u.test(text),
    );
    expect(faulty).toEqual([]);
  });

  it('translates the title, purpose, body and label of every chapter', () => {
    for (const chapter of chapters) {
      const english = explain(fresh(), blank, chapter, 'en');
      const french = explain(fresh(), blank, chapter, 'fr');
      expect(french.title).not.toBe(english.title);
      expect(french.purpose).not.toBe(english.purpose);
      expect(french.body).not.toBe(english.body);
      expect(french.actionLabel).not.toBe(english.actionLabel);
      expect(french.action).toEqual(english.action);
    }
  });

  it('never hints at an undiscovered signal', () => {
    const leaks = new Set<string>();
    const forbidden = /signal|foreign|contact|reply|étrang|réponse/iu;
    for (const f of everySituation()) {
      if (f.foreignSignal) continue;
      for (const locale of locales) {
        const hub = describeHub(fresh(), f, locale);
        const texts = [hub.title, hub.body, ...hub.entries.map((entry) => entry.title)];
        for (const chapter of chapters) {
          const lesson = explain(fresh(), f, chapter, locale);
          texts.push(lesson.title, lesson.purpose, lesson.body, lesson.actionLabel);
        }
        for (const text of texts) if (forbidden.test(text)) leaks.add(text);
      }
    }
    expect([...leaks]).toEqual([]);
  });
});

describe('describeHub', () => {
  it('lists every chapter and offers the manual', () => {
    const w = dismiss(observe(fresh(), facts({ homeSeen: true })), 'scope');
    const hub = describeHub(w, blank, 'en');
    expect(hub.state).toBe('active');
    expect(hub.next).toBe('probe');
    expect(hub.entries.map((entry) => entry.chapter)).toEqual([...chapters]);
    expect(hub.entries.slice(0, 3).map((entry) => entry.status)).toEqual(['complete', 'skipped', 'open']);
    expect(hub.action).toEqual({ kind: 'manual', chapter: null });
    expect(hub.actionLabel).toBe('Open manual');
    expect(describeHub(w, blank, 'fr').actionLabel).toBe('Ouvrir le manuel');
  });

  it('separates steps set aside from full completion', () => {
    const aside = chapters.reduce<Watch>((w, chapter) => dismiss(w, chapter), fresh());
    expect(describeHub(aside, blank, 'en').state).toBe('set-aside');
    expect(describeHub(aside, blank, 'en').next).toBeNull();
    expect(describeHub(complete(), finished, 'en').state).toBe('complete');
  });

  it('names the signal once it is known', () => {
    const title = (w: Watch, f: Facts) => describeHub(w, f, 'en').entries.at(-1)?.title;
    expect(title(fresh(), blank)).toBe('Sector watch');
    expect(title(fresh(), facts({ foreignSignal: true }))).toBe('Foreign signal');
    expect(title(complete(), blank)).toBe('Foreign signal');
  });

  it('uses clean and distinct text for every state', () => {
    const aside = chapters.reduce<Watch>((w, chapter) => dismiss(w, chapter), fresh());
    for (const locale of locales) {
      const bodies = [fresh(), aside, complete()].map((w) => describeHub(w, blank, locale).body);
      expect(new Set(bodies).size).toBe(3);
      expect(bodies.filter((body) => /[\d:;—]/u.test(body))).toEqual([]);
    }
  });
});
