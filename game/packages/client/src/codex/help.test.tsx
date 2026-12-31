/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @verifies docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @verifies docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @verifies docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.189 | docs/MANUAL_PLAN.md §10.167 */
/** @verifies docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.189 | docs/MANUAL_PLAN.md §10.167 */
/** @verifies docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/MANUAL_PLAN.md §10.176 */
/** @verifies docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/MANUAL_PLAN.md §10.165 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
/** @verifies docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 */
/** @verifies docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 */
/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.162 | docs/MANUAL_PLAN.md §10.139 */
/** @verifies docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.162 | docs/MANUAL_PLAN.md §10.139 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
/** @verifies docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
/** @verifies docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §§4.2, 6, 11.4 | docs/MANUAL_PLAN.md §§5, 10.97 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§6/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @verifies docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §2/§3/§5/§6/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps, ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  GENERIC_MINE, MEETING_LIMIT, MEETING_SHIPS, MEETING_WINDOW_DAYS, MIN_FLIGHT_PC, TABLE_GRACE_MS, TABLE_LINES, VEHICLE_CARGO_CONTAINERS,
} from '@atg/shared';
import { tableWords } from '../i18n/exchangeTable';
import { attackWords } from '../i18n/meetingAttack';
import { routeValue } from '../i18n/issuedNames';
import { COMBAT, ANNOUNCEMENT_DAYS, ANNOUNCEMENT_LIMIT, ANNOUNCEMENT_PAGE, EXCHANGE_MIN_T, INSTANT_RETOOL_WINDOW_HOURS, KG_PER_TONNE, PORT_PROVISION_KG, PORT_MARGIN, PORT_MAX_DAYS, PORT_READING_DAYS, PORT_REDUCTION,
  RETOOL_HOURS, WORK_KEPT_DAYS, WORK_MIN_DURATION, type ExchangeBoard } from '@atg/shared';
import type { View } from '../state';
import type { Language } from '../i18n/terms';
import { t as en } from '../i18n/en';
import { fr } from '../i18n/fr';
import { BuildingPanel } from '../components/BuildingPanel';
import { ProbeRack } from '../components/ProbeRack';
import { RecipePicker } from '../components/RecipePicker';
import { MarketScreen } from '../screens/MarketScreen';
import { PANEL_TOPICS } from '../exchange/ExchangeDeck';
import { mountScreen, type LiveScreen, type Service } from '../testkit/liveScreen';
import { podList } from '../testkit/pods';
import { world } from '../stockUses/world.fixture';
import { stockUseLabels } from '../i18n/stockUseLabels';
import { CODEX_FACTS } from './facts';
import { Codex } from './Codex';
import { HELP_TOPICS, HelpContext, HelpMark, type CodexTarget, type HelpTopic } from './help';
import { BookLanguage, bookFor } from './language';
import { CODEX_SECTIONS } from './sections';
import { searchTopics } from './topics';

vi.mock('../state.tsx', () => ({
  useAppState: () => ({
    me: { timeScale: 1, player: { id: 'pilot-1' }, planets: [{ id: 'home', name: 'Aube' }] },
    view: { kind: 'market' } as View,
    setView: () => {},
    refreshMe: async () => {},
  }),
}));
vi.mock('../audio/useAudio.tsx', () => ({
  useAudio: () => ({ manager: { playEffect: () => {}, playSelection: () => {} } }),
}));

const LANGS = ['en', 'fr'] as const;
const topics = Object.keys(HELP_TOPICS) as HelpTopic[];
const plain = (html: string) =>
  html.replace(/<[^>]*>/g, '').replace(/&#x27;/g, "'").replace(/&amp;/g, '&');
const chapter = (id: string, lang: Language) => {
  const { Body } = CODEX_SECTIONS.find((s) => s.id === id)!;
  return renderToStaticMarkup(
    <BookLanguage lang={lang}>
      <Body lang={lang} planetId={null} />
    </BookLanguage>,
  );
};
const marks = (html: string) => [...html.matchAll(/data-help="(\w+)"/g)].map((m) => m[1]);

it.each(LANGS)('teaches both stock keys and all the source groups by their visible names (%s)', (lang) => {
  const words = stockUseLabels[lang];
  const paragraphs = chapter('cargo', lang).split('</p>').map(plain);
  const i = paragraphs.findIndex((p) => p.includes(words.sources));
  expect(i).toBeGreaterThanOrEqual(0);
  const passage = paragraphs[i]!;
  for (const group of Object.values(words.sourceGroups)) expect(passage).toContain(group);
  expect(passage).toContain(lang === 'fr' ? 'cadenas' : 'lock');
  expect(passage).toContain(lang === 'fr' ? 'plein régime' : 'full pace');
  expect(passage).toContain(lang === 'fr' ? 'ne commande rien' : 'orders nothing');
  expect(passage).not.toMatch(/\d/);
  expect(paragraphs[i + 1]).toContain(words.block);
});

describe('each topic leads to one titled part of its chapter', () => {
  for (const lang of LANGS)
    it.each(topics)('%s · ' + lang, async (topic) => {
      // The separator is discovered only after the open world's reading arrives.
      if (topic === 'separator') {
        const { section } = HELP_TOPICS[topic];
        expect(chapter(section, lang)).not.toContain(HELP_TOPICS[topic][lang]);
        const mine = { key: 'mine', level: GENERIC_MINE.level };
        const planet = { id: 'home', civil: { artificial: false }, buildings: [mine] };
        const guide = await mountScreen(
          <Codex initialSection={section} topic={topic} planetId="home" lang={lang} onClose={() => {}} />,
          req => req.path === '/planets/home' ? { body: planet } : undefined, lang,
        );
        try {
          const parts = guide.all('[data-passage="separator"]');
          expect(parts).toHaveLength(1);
          const title = parts[0]!;
          expect(title.tagName).toBe('H3');
          expect(title.className).toBe('ls-codex-passage');
          expect(title.getAttribute('tabindex')).toBe('-1');
          expect(title.textContent).toBe(HELP_TOPICS[topic][lang]);
          expect(title.nextSibling?.nodeName).toBe('P');
          expect(guide.focused()).toBe(title);
        } finally {
          await guide.close();
        }
        return;
      }
      const parts = [
        ...chapter(HELP_TOPICS[topic].section, lang).matchAll(
          /<h([34]) class="ls-codex-passage" data-passage="(\w+)" tabindex="-1">(.*?)<\/h\1>(<\w+)/g,
        ),
      ].filter((m) => m[2] === topic);
      expect(parts).toHaveLength(1);
      expect(plain(parts[0]![3]!)).toBe(HELP_TOPICS[topic][lang]);
      expect(parts[0]![4]).toBe('<p');
    });

  it.each(LANGS)('explains port orders, the return and the bought hull in %s', lang => {
    const { pct, count } = bookFor(lang);
    const flight = plain(chapter('flight', lang).split('data-passage="portServices"')[1]!.split('<h3')[0]!);
    expect(flight).toContain(count(EXCHANGE_MIN_T * KG_PER_TONNE) + ' kg');
    expect(flight).toContain(count(PORT_PROVISION_KG) + ' kg');
    expect(flight).toContain(count(KG_PER_TONNE) + ' kg');
    expect(flight).not.toMatch(/census|recensement|geometric|géométrique|referenceDays|work_weight/i);
    for (const n of [pct(PORT_MARGIN), pct(PORT_REDUCTION), count(PORT_MAX_DAYS), count(PORT_READING_DAYS), count(WORK_KEPT_DAYS)])
      expect(flight).toContain(n);
    for (const detail of lang === 'fr' ? ['Retraits', 'Forgé', 'réservoir', 'jour entamé', 'acier', 'en orbite']
      : ['Claims', 'Forged', 'tank', 'day begun', 'steel', 'into orbit']) expect(flight).toContain(detail);
    expect(plain(chapter('exchange', lang))).toContain(HELP_TOPICS.portServices[lang]);
  });

  it.each(LANGS)('relates the channel, the chart and the return to their actual rules · %s', lang => {
    const fix = routeValue(MIN_FLIGHT_PC, lang) + ' pc';
    const page = plain(chapter('diplomacy', lang).split('data-passage="meetings"')[1] ?? '');
    const fr = lang === 'fr';
    for (const word of [fix, String(MEETING_LIMIT), String(MEETING_SHIPS),
      MEETING_WINDOW_DAYS + (fr ? ' jour de jeu' : ' game day'),
      fr ? 'Durées' : 'Time', fr ? 'rentrer' : 'return']) expect(page).toContain(word);
    expect(plain(chapter('discovery', lang))).toContain(fix);
    expect(plain(chapter('flight', lang))).toContain(fr ? 'ravitaillement' : 'resupply');
    expect(plain(chapter('governance', lang))).toContain(fr ? 'longue portée' : 'long sight');
    const hits = searchTopics(CODEX_SECTIONS, fr ? 'rendez-vous' : 'meeting', lang);
    expect(hits.map(hit => hit.id)).toContain('diplomacy');
  });

  it.each(LANGS)('explains the attack at a meeting with its keys and live numbers · %s', lang => {
    const t = attackWords[lang], fr = lang === 'fr';
    const whole = plain(chapter('diplomacy', lang));
    const page = plain(chapter('diplomacy', lang).split('data-passage="attack"')[1]!.split('<h4')[0]!);
    for (const word of [t.key, t.confirm, t.battle, String(Math.round(COMBAT.salvageFraction * 100)),
      fr ? 'commandants' : 'commanders', fr ? 'aborder' : 'board', fr ? 'fuir' : 'escape'])
      expect(page).toContain(word);
    expect(whole.split(page)[0]).toContain(fr ? 'protection initiale' : 'initial protection');
    expect(searchTopics(CODEX_SECTIONS, fr ? 'attaque' : 'attack', lang).map(hit => hit.id)).toContain('diplomacy');
  });

  it.each(LANGS)('explains the table with its own keys and rules · %s', lang => {
    const t = tableWords[lang];
    const page = plain(chapter('diplomacy', lang).split('data-passage="table"')[1]!.split('<h4')[0]!);
    const sizes = Object.values(VEHICLE_CARGO_CONTAINERS).slice(0, 2).join(', ');
    for (const word of [t.open, t.holds, t.kept, t.fits, t.agree, sizes, String(TABLE_LINES), String(TABLE_GRACE_MS / 1000)])
      expect(page).toContain(word);
    const hits = searchTopics(CODEX_SECTIONS, lang === 'fr' ? 'échange' : 'exchange', lang);
    expect(hits.map(hit => hit.id)).toContain('diplomacy');
  });

  it.each(LANGS)('reads announcement limits, mass and dates from the shared rules · %s', lang => {
    const { count } = bookFor(lang);
    const part = plain(chapter('exchange', lang).split('data-passage="announcements"')[1]!.split('<details')[0]!);
    for (const n of [ANNOUNCEMENT_LIMIT, ANNOUNCEMENT_PAGE, KG_PER_TONNE]) expect(part).toContain(count(n));
    expect(part).toContain(ANNOUNCEMENT_DAYS.map(n => count(n)).join(' · '));
    for (const word of lang === 'fr' ? ['Connus', 'À portée', 'réponse', 'citation'] : ['Known', 'Reachable', 'reply', 'quote'])
      expect(part).toContain(word);
  });

  it('follows the order of the Market tabs', () => {
    const order = [...chapter('exchange', 'en').matchAll(/data-passage="(\w+)"/g)].map((m) => m[1]);
    const tabs = [
      'census',
      'recruit',
      'specialities',
      ...Object.values(PANEL_TOPICS).flatMap((page) => Object.values(page)),
      'announcements',
    ];
    expect(order.filter((topic) => topic !== 'orders')).toEqual([...new Set(tabs)]);
    expect(order).toContain('orders');
  });
});

/** A block keeps one `?`: its part of the book names the part it leaves out. */
const ALSO = [
  ['service', 'shift'], ['telescope', 'service'], ['farm', 'shift'], ['retool', 'works'], ['gear', 'press'],
] as const;

describe('the part behind the one ? of a block names the other one', () => {
  for (const lang of LANGS)
    it.each(ALSO)('%s → %s · ' + lang, (from, to) => {
      const html = chapter(HELP_TOPICS[from].section, lang);
      const part = html.split(`data-passage="${from}"`)[1]!.split('data-passage="')[0]!;
      expect(part).toContain(`data-passage-link="${to}"`);
      expect(plain(part)).toContain(HELP_TOPICS[to][lang]);
    });

  let screen: LiveScreen;
  afterEach(() => screen?.close());
  it('opens the other chapter at that part, and another part of the same chapter', async () => {
    screen = await mountScreen(<Codex initialSection="buildings" topic="farm" onClose={() => {}} />, () => undefined);
    const part = () => (document.activeElement as HTMLElement | null)?.getAttribute('data-passage');
    expect(part()).toBe('farm');
    await screen.press(screen.all('[data-passage-link="shift"]')[0]!);
    expect(part()).toBe('shift');
    // The part of the services, on the same page, names the slider too.
    await screen.press(screen.all('[data-passage-link="shift"]')[0]!);
    expect(part()).toBe('shift');
  });
});

describe('changing the recipe of a running building', () => {
  it.each(LANGS)('explains the stop before the long building list · %s', (lang) => {
    const { c } = bookFor(lang);
    const html = chapter('buildings', lang);
    const part = html.slice(html.indexOf('data-passage="retool"'), html.indexOf('data-passage="press"'));
    const text = plain(part);
    for (const line of [
      c.buildings.retool,
      c.buildings.retoolPause(RETOOL_HOURS),
      c.buildings.retoolCrew(bookFor(lang).pct(WORK_MIN_DURATION)),
      c.buildings.retoolBefore,
      c.buildings.retoolYard,
      c.buildings.retoolGovernment(INSTANT_RETOOL_WINDOW_HOURS),
    ])
      expect(text).toContain(line);
  });
  it('reads both durations from the shared rules', () => {
    expect(CODEX_FACTS.retoolHours).toBe(RETOOL_HOURS);
    expect(CODEX_FACTS.instantRetoolHours).toBe(INSTANT_RETOOL_WINDOW_HOURS);
    for (const lang of LANGS) {
      const { buildings } = bookFor(lang).c;
      expect(buildings.retoolPause(777)).toContain('777');
      expect(buildings.retoolCrew('12 %')).toContain('12 %');
      expect(buildings.retoolGovernment(777)).toContain('777');
      for (const line of [buildings.retool, buildings.retoolBefore, buildings.retoolYard])
        expect(line).not.toMatch(/\d/);
    }
  });
  it('refuses a change only while a repair is under way', () => {
    expect(bookFor('en').c.buildings.retool).toContain('no repair under way');
    expect(bookFor('fr').c.buildings.retool).toContain('ne pas être en réparation');
  });
  it('answers a search in both languages', () => {
    for (const [query, lang] of [['retool', 'en'], ['recipe', 'en'], ['outillage', 'fr'], ['recette', 'fr']] as const)
      expect(searchTopics(CODEX_SECTIONS, query, lang).map((r) => r.id), query).toContain('buildings');
  });
  it('still answers the words the chapter had before', () => {
    for (const [query, lang] of [
      ['buildings', 'en'], ['construction', 'en'], ['infrastructure', 'en'],
      ['bâtiments', 'fr'], ['construction', 'fr'], ['infrastructure', 'fr'],
    ] as const)
      expect(searchTopics(CODEX_SECTIONS, query, lang)[0]?.id, query + ' ' + lang).toBe('buildings');
  });
});

const withDesk = (node: ReactNode, lang: Language = 'en') =>
  renderToStaticMarkup(
    <BookLanguage lang={lang}>
      <HelpContext.Provider value={{ open: () => {}, station: { current: null } }}>{node}</HelpContext.Provider>
    </BookLanguage>,
  );

describe('the ? button', () => {
  it('names the part it opens, in the language of the bridge', () => {
    expect(withDesk(<HelpMark topic="retool" />)).toContain('aria-label="Codex: Change what a building makes"');
    expect(withDesk(<HelpMark topic="retool" />, 'fr')).toContain(
      'aria-label="Codex : Changer la production d’un bâtiment"',
    );
  });
  it('stays out of a screen that cannot open the Codex', () => {
    expect(renderToStaticMarkup(<HelpMark topic="retool" />)).toBe('');
  });

  type Panel = ComponentProps<typeof BuildingPanel>;
  const building = {
    id: 'b1', key: 'smelter', level: 2, status: 'active', recipe: 'steel', workforce: 100,
    workforceOptimal: 200, workforceU: 0.5, runPct: 100, effBatchesPerDay: 4, limiting: null,
    completesAt: null, condition: null, marketSlots: null, config: {},
  };
  const nothing = () => {};
  const panel = (change: object, extra: Partial<Panel> = {}) =>
    marks(
      withDesk(
        <BuildingPanel
          {...({
            site: {}, bodyId: 'home', refresh: async () => {}, storage: {}, workforceAssignable: 500,
            workforceAssigned: 100, maxLevelBySeed: 3, scale: 1, ore: 0, repairBlocked: false,
            onRepair: async () => {}, onLocate: nothing, onApply: nothing, onLevelUp: nothing,
            onDemolish: nothing, onClose: nothing, onRetool: nothing,
          } as unknown as Panel)}
          building={{ ...building, ...change } as unknown as Panel['building']}
          {...extra}
        />,
      ),
    );
  it('stands beside the production controls of an industry', () => {
    expect(panel({})).toEqual(['shift', 'retool']);
  });
  it('links the automatic mine to the separator without a shift or retool link', () => {
    expect(panel({ key: 'mine', level: GENERIC_MINE.level, recipe: GENERIC_MINE.recipe,
      workforce: 0, workforceOptimal: 0, workforceU: null, effBatchesPerDay: GENERIC_MINE.totalPerDay }))
      .toEqual(['separator']);
  });
  it('explains the stop while it lasts', () => {
    expect(panel({ status: 'retooling', completesAt: '2030-01-01T00:00:00Z' })).toEqual(['retool', 'shift']);
  });
  it('stands beside the display of a warehouse', () => {
    expect(panel({ key: 'warehouse', recipe: null, workforceU: null, visibility: 'private' })).toEqual(['service', 'warehouse']);
  });
  it('stands beside the probe orders', () => {
    const rack = <ProbeRack bodyId="home" ships={[]} send={nothing} refresh={async () => {}} feedback={nothing} />;
    expect(marks(withDesk(rack))).toEqual(['probes']);
  });
  it('stands beside the reach of a telescope', () => {
    const marked = panel({ key: 'telescope', recipe: null, workforceU: null });
    expect(marked).toEqual(['telescope']);
  });
  it('stands beside the shift of a service', () => {
    expect(panel({ key: 'clinic', recipe: null, workforceU: null })).toEqual(['service']);
  });
  it('stands beside hull orders, engine tooling and gear', () => {
    expect(
      panel({ key: 'shipyard', recipe: null, workforceU: null }, { onBuildShip: nothing, onRetoolRecipe: nothing, onFabricate: nothing }),
    ).toEqual(['service', 'hull', 'gear', 'retool']);
  });
  it('stands beside the pairs of a market', () => {
    const slots = [null, null];
    expect(
      panel(
        { key: 'market', recipe: null, workforceU: null, marketSlots: slots },
        { storage: { storageU: 0, storageCapT: 1000, storageUsedT: 0, storagePooledT: 0, storageNext: null }, onSaveMarketSlot: nothing, onSeedAmm: nothing, onAmmLiquidity: nothing },
      ).filter((topic) => topic === 'pairs'),
    ).toHaveLength(2);
  });
});

describe('the station names the tab in use', () => {
  let screen: LiveScreen;
  afterEach(() => screen?.close());
  const board = {
    serverTime: '2026-01-01T00:00:00Z',
    ports: [{ id: 'home', name: 'Aube', own: true, ships: [] }],
    selected: {
      bodyId: 'home', canTrade: true, publicWarehouse: true, hospitality: null, canBrowse: true, dailyMultiplier: 1,
      warehouses: [], stock: {}, assets: [], listings: [], markets: [],
    },
    contacts: [], proposals: [], history: [], claims: [], positions: [],
  } as unknown as ExchangeBoard;
  const service: Service = (r) => {
    if (r.path.startsWith('/exchange/announcements'))
      return { body: { entries: [], open: 0, serverTime: new Date().toISOString() } };
    if (r.path.startsWith('/exchange')) return { body: board };
    if (r.path.includes('npcs')) return { body: { npcs: [] } };
    if (r.path.includes('census')) return { body: { perDay: 4, census: { takenAt: '2026-01-01T00:00:00Z', totals: {} } } };
    if (/price/.test(r.path)) return { body: podList() };
    if (r.path === '/planets/home') return { body: world({ planet: { id: 'home', serverNowMs: Date.now() } }) };
    return undefined;
  };

  it('for every tab and inner tab, and beside each of them', async () => {
    const station: { current: HelpTopic | null } = { current: null };
    const opened: CodexTarget[] = [];
    const desk = { open: (target: CodexTarget) => opened.push(target), station };
    screen = await mountScreen(
      <HelpContext.Provider value={desk}>
        <MarketScreen />
      </HelpContext.Provider>,
      service,
    );
    const check = async (topic: HelpTopic) => {
      expect(station.current).toBe(topic);
      const mark = screen.all('.ls-help-mark').find((b) => b.getAttribute('data-help') === topic)!;
      await screen.press(mark);
      expect(opened.at(-1)).toEqual({ section: 'exchange', topic });
      expect(station.current).toBe(topic);
    };
    await check('census');
    await screen.press(screen.find('button', 'Recruitment'));
    await check('recruit');
    const inner = {
      Trading: ['pairs', 'warehouse', 'proposals', 'hospitality', 'fuelRates'],
      Auctions: ['sales', 'sales', 'sales'],
      Claims: ['collect', 'positions'],
    } as const;
    for (const [tab, list] of Object.entries(inner)) {
      await screen.press(screen.find('button', tab));
      for (const [i, topic] of list.entries()) {
        await screen.press(screen.all('[role="tab"]')[i]!);
        await check(topic);
      }
    }
    await screen.press(screen.find('button', 'Announcements'));
    await check('announcements');
    await screen.press(screen.find('button', 'Census'));
    await check('census');
  });

  it('forgets the tab when the player leaves the station', async () => {
    const station: { current: HelpTopic | null } = { current: null };
    screen = await mountScreen(
      <HelpContext.Provider value={{ open: () => {}, station }}>
        <MarketScreen />
      </HelpContext.Provider>,
      service,
    );
    expect(station.current).toBe('census');
    await screen.close();
    expect(station.current).toBeNull();
    screen = undefined as unknown as LiveScreen;
  });
});

it('keeps the first recipe choice free of the stop, and explains it for a change', async () => {
  const planet = { climate: 'temperate', deposits: [], buildings: [], tech: { available: [], unlocked: [] } };
  for (const retool of [false, true]) {
    const screen = await mountScreen(
      <HelpContext.Provider value={{ open: () => {}, station: { current: null } }}>
        <RecipePicker
          planet={planet as unknown as ComponentProps<typeof RecipePicker>['planet']}
          building="smelter"
          retool={retool}
          onPick={() => {}}
          onCancel={() => {}}
        />
      </HelpContext.Provider>,
    );
    expect(screen.all('.ls-help-mark')).toHaveLength(retool ? 1 : 0);
    await screen.close();
  }
});

it('lets the timer tell the length of the stop, which a government can shorten', () => {
  for (const book of [en, fr]) {
    expect(book.planet.retoolStarted).toMatch(/timer|minuteur/);
    expect(book.planet.retoolStarted).not.toMatch(/\d/);
  }
});
