/** @verifies docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §14.209 | docs/MANUAL_PLAN.md §10.187 */
/** @spec docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
/** @verifies docs/BACKLOG.md#O1-115 | docs/BACKLOG.md#O1-116 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.204 | docs/MANUAL_PLAN.md §10.182 */
/** Each fact once on the ship, order and meeting screens. */
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MeetingCard } from '@atg/shared';
import type { ShipView, WorkReading } from '../api';
import { gameNow } from '../hooks/devClock';
import { accountLabels } from '../i18n/accountLabels';
import { crewWords } from '../i18n/construction';
import { helmLabels } from '../i18n/helmLabels';
import { lineWords } from '../i18n/lineStops';
import { meetingWords } from '../i18n/meetings';
import { LanguageScope } from '../i18n/session';
import { MeetingDesk } from '../diplomacy/MeetingDesk';
import { InstallReview } from '../unlock/FittingReview';
import { hull, pilot, sun } from '../testkit/fixtures';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { CourseReview } from './CourseReview';
import { FleetOperations } from './FleetOperations';
import { OrderAccount } from './OrderAccount';
import { LifeSupport } from './ShipReadouts';
import { ShipInstrument } from './ShipInstrument';

vi.mock('../state.tsx', () => ({
  useAppState: () => ({ me: { ...pilot, player: { id: 'alice' } }, setView: () => {} }),
}));
vi.mock('./TripSight', () => ({ TripSight: () => null }));

let screen: LiveScreen | null = null;
afterEach(async () => { await screen?.close(); screen = null; });

const languages = ['en', 'fr'] as const;
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim();
const times = (text: string, part: string) => plain(text).split(plain(part)).length - 1;
const ssr = (node: React.ReactNode, lang: 'en' | 'fr') =>
  renderToStaticMarkup(<LanguageScope lang={lang}>{node}</LanguageScope>);
const words = (markup: string) => plain(markup.replace(/<[^>]+>/g, ' '));

describe.each(languages)('the flight strip over the ship panel, %s', (lang) => {
  const later = new Date(Date.now() + 3_600_000).toISOString();
  const flying = (id: string, name: string) => hull({ id, name, status: 'transit', mission: {
    originX: 10, originY: 10, destX: 20, destY: 10, destBodyId: null,
    departedAt: new Date(Date.now() - 60_000).toISOString(), arrivesAt: later,
  } as ShipView['mission'] });
  const strip = (ships: ShipView[], shownShipId?: string) =>
    ssr(<FleetOperations ships={ships} bodies={[]} shownShipId={shownShipId} onSelect={() => {}} />, lang);
  const timers = (markup: string) => markup.split('role="timer"').length - 1;

  it('leaves the arrival to the ship panel on screen and keeps the row', () => {
    const ships = [flying('a', 'Vega')];
    expect(timers(strip(ships))).toBe(1);
    const read = strip(ships, 'a');
    expect(timers(read)).toBe(0);
    expect(words(read)).toContain('Vega');
    expect(read).toContain('role="progressbar"');
    expect(read).toContain('aria-label="');
    // Another ship in the panel changes nothing for this row.
    expect(timers(strip(ships, 'b'))).toBe(1);
  });

  it('still says that a held ship waits for orders', () => {
    const held = hull({ id: 'h', line: { held: { until: Date.now() - 1000, world: { name: 'Sel' } } } as ShipView['line'] });
    expect(words(strip([held], 'h'))).toContain(lineWords[lang].orders);
  });
});

describe.each(languages)('the timer of the ship panel, %s', (lang) => {
  const later = new Date(Date.now() + 3_600_000).toISOString();
  const panel = (ship: ShipView) => ssr(<ShipInstrument ship={ship} contacts={[]} fleet={[ship]} hidden={false}
    bank="Flight" chooseBank={() => {}}
    tracking={false} toggleTracking={() => {}} launch={() => {}} close={() => {}}>{null}</ShipInstrument>, lang);
  const title = (ship: ShipView) => /timer__label">([^<]*)</.exec(panel(ship))?.[1];

  it('names the step and leaves the name of the ship to the panel title', () => {
    const founding = hull({ id: 'f', name: 'Calyptra', status: 'colonizing', establishesAt: later });
    expect(title(founding)).toBe(lang === 'fr' ? 'Fondation de colonie' : 'Colony founding');
    expect(panel(founding)).toContain('Calyptra');
    const flying = hull({ id: 'v', name: 'Calyptra', status: 'transit', mission: {
      originX: 10, originY: 10, destX: 20, destY: 10, destBodyId: null,
      departedAt: new Date(Date.now() - 60_000).toISOString(), arrivesAt: later,
    } as ShipView['mission'] });
    expect(title(flying)).toBe(lang === 'fr' ? 'Arrivée prévue' : 'ETA');
  });
});

const workOf = (changes: Partial<WorkReading>): WorkReading => ({
  id: 'job', kind: 'ship', state: 'waiting', doneMs: 12000, totalMs: 24000,
  subject: { store: 'ship', name: 'Vega' }, asOf: new Date().toISOString(), price: { ore: 1 }, taken: { ore: 0.5 },
  prepaid: false, waitingFor: ['ore'], perDay: { ore: 1 }, stop: null, endsAt: null, returns: { ore: 0.25 },
  ...changes,
});

describe.each(languages)('the account of an order, %s', (lang) => {
  const account = async (work: WorkReading) => {
    screen = await mountScreen(<OrderAccount work={work} owner={{ id: 'home', name: 'Yard' }} refresh={async () => {}} />,
      undefined, lang);
    return screen.all('.order-account strong').map((node) => node.textContent ?? '');
  };
  const goods = lang === 'fr' ? 'Minerai' : 'Ore';

  it('says once what a waiting order waits for', async () => {
    const said = await account(workOf({}));
    expect(said.filter((text) => plain(text) === plain(accountLabels[lang].waiting(goods)))).toHaveLength(1);
  });

  it('says once that an order is suspended', async () => {
    const said = await account(workOf({ state: 'suspended', waitingFor: [] }));
    expect(said.filter((text) => text === crewWords[lang].suspended)).toHaveLength(1);
  });

  it('says once that a running order will run short', async () => {
    const said = await account(workOf({ state: 'running', waitingFor: [],
      stop: { at: new Date(Date.now() + 3_600_000).toISOString(), goods: ['ore'] },
      endsAt: new Date(Date.now() + 7_200_000).toISOString() }));
    expect(said.filter((text) => text.includes(goods) && /\d/.test(text) && !text.includes('/'))).toHaveLength(1);
    // Its name and how far it is built stay at the head.
    expect(screen!.all('.order-account .works-still__label')).toHaveLength(1);
    expect(screen!.all('.order-account .works-still small')[0]!.textContent).toContain('50');
  });
});

describe.each(languages)('the review of a fitting, %s', (lang) => {
  it('says once that the ship stays until the work ends', async () => {
    screen = await mountScreen(<InstallReview itemKey="cargo_netting" shipName="Vega" scale={1}
      held={() => 1000} pay={async () => {}} close={() => {}} />, undefined, lang);
    const read = plain(screen.find('[data-testid=spend-review]').textContent ?? '');
    expect(read).not.toContain(lang === 'fr' ? 'ne peut pas partir' : 'cannot leave');
    expect(times(read, lang === 'fr' ? 'Le vaisseau reste ici' : 'The ship stays here')).toBe(1);
    expect(read).toContain(lang === 'fr' ? 'Un exemplaire quitte le stock' : 'One copy leaves the store');
    // @verifies docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.209. The ship is
    // chosen and the price has its own block: the fitting line would say both again.
    expect(read).not.toContain(lang === 'fr' ? 'Chaque exemplaire se monte' : 'Each copy is fitted');
    expect(read).toContain(lang === 'fr' ? 'Se monte sur :' : 'Fits:');
  });
});

/** A short cargo run with a crew of five on a hot engine. */
const bodies = [sun({ x: 80, y: 80, starFuelType: 'hot' })];
async function review(ship: ShipView, lang: 'en' | 'fr') {
  screen = await mountScreen(<CourseReview lang={lang} ship={ship} fleet={[ship]} target={{ x: 14, y: 10 }}
    bodies={bodies} fields={[]} codes={new Map()} surveyLive launch={async () => {}} back={() => {}}
    cancel={() => {}} />, () => undefined, lang);
  return screen.find('[role="dialog"]');
}
const runner = () => hull({ engineType: 'hot', fuelType: 'hot', fuelOrder: ['hot', 'cold', 'gas'],
  fuel: { cold: 0, hot: 50, gas: 0 } });

describe.each(languages)('the review of a course, %s', (lang) => {
  const t = helmLabels[lang];
  const terms = () => screen!.all('.course-console dt').map((node) => plain(node.textContent ?? ''));
  const cell = (label: string) => {
    const at = screen!.all('.course-console dt').find((node) => plain(node.textContent ?? '') === plain(label))!;
    const row = at.parentElement!.childNodes as unknown as { textContent: string }[];
    return plain(row[row.indexOf(at as never) + 1]!.textContent);
  };

  it('never lets a number leave its unit at the end of a line', async () => {
    const dialog = await review(runner(), lang);
    const read = dialog.textContent ?? '';
    expect(read).toMatch(/\d\u00a0(pc|u)/);
    expect(read.match(/.{12}\d (pc|u|game d|j de jeu)(?![\p{L}\p{N}])/gu)).toBeNull();
  });

  it('puts the food to pack beside the endurance of the crew, and no normal refill', async () => {
    const dialog = await review(runner(), lang);
    const listed = terms();
    expect(listed).not.toContain(lang === 'fr' ? 'Plein normal' : 'Normal refill');
    const endurance = listed.indexOf(t.crewEndurance);
    expect(endurance).toBeGreaterThanOrEqual(0);
    expect(listed[endurance + 1]).toBe(plain(lineWords[lang].pack));
    expect(times(dialog.textContent ?? '', lineWords[lang].pack)).toBe(1);
  });

  it('reads the engine gain under the speed only', async () => {
    await review(runner(), lang);
    const gain = lang === 'fr' ? '+2 %' : '+2%';
    expect(cell(t.speedHold)).toContain(gain);
    expect(parseFloat(cell(t.speedHold).replace(',', '.'))).toBeGreaterThan(0);
    const effect = cell(lang === 'fr' ? 'Effet du moteur' : 'Engine effect');
    expect(effect).not.toContain(lang === 'fr' ? 'vitesse' : 'speed');
    expect(effect).toContain(lang === 'fr' ? 'usure' : 'wear');
  });

  it('names the first loss without the days of its reserve, and names it once', async () => {
    const ship = runner();
    const dialog = await review(ship, lang);
    const losses = screen!.all('.course-loss').map((node) => plain(node.textContent ?? ''));
    expect(losses).toHaveLength(1);
    expect(losses[0]).not.toMatch(/\d/);
    expect(dialog.textContent).not.toContain(t.firstShort.trim());
    expect(dialog.textContent).toContain(t.crewMargin);
  });

  it('says the fuel left at arrival once on a world of the captain', async () => {
    const home = { ...sun({ id: 'w', name: 'Sel', x: 14, y: 10, owned: true }), bodyType: 'planet', climate: 'temperate' };
    const ship = runner();
    screen = await mountScreen(<CourseReview lang={lang} ship={ship} fleet={[ship]} target={{ x: 14, y: 10, id: 'w' }}
      bodies={[...bodies, home as (typeof bodies)[number]]} fields={[]} codes={new Map()} surveyLive
      launch={async () => {}} back={() => {}} cancel={() => {}} />, () => undefined, lang);
    const read = plain(screen.find('[role="dialog"]').textContent ?? '');
    expect(read).not.toContain(t.arrivalAt + ' Sel');
    expect(times(read, t.fuelAtArrival)).toBe(1);
  });
});

describe.each(languages)('the crew survival of a hull, %s', (lang) => {
  const read = (ship: ShipView) => ssr(<LifeSupport ship={ship} refresh={async () => {}} feedback={() => {}} />, lang);
  const loss = (markup: string) => words(/<p class="helm-loss" data-tone="plain">(.*?)<\/p>/.exec(markup)![1]!);

  it('leaves the head count to the crew key and keeps who they are', () => {
    const markup = read(hull());
    expect(words(markup)).not.toContain(lang === 'fr' ? '5 membres' : '5 crew');
    expect(words(markup)).toContain('× 5');
  });

  it('keeps the head count on a hull without a crew key', () => {
    const passengers = hull({ hullCategory: 'personal', hullSize: null });
    expect(words(read(passengers))).toContain('5 ');
  });

  it('names the first loss without the days of its reserve', () => {
    expect(loss(read(hull()))).not.toMatch(/\d/);
  });
});

describe.each(languages)('a meeting order that waits, %s', (lang) => {
  it('says once that it waits for supplies, then what comes next', async () => {
    const now = gameNow(), t = meetingWords[lang];
    const card: MeetingCard = { id: 'meeting', channel: 'channel', partner: 'Bob', mine: true, phase: 'agreed',
      revision: 2, opens: now - 1000, closes: now + 86_400_000, terms: { date: now + 3_600_000, x: 12, y: 7, limit: 3 },
      passage: 'waiting', home: 'Faro', presence: [], ships: ['anchor'] };
    screen = await mountScreen(<MeetingDesk channel="channel" partner="Bob" requested />,
      (r) => r.path === '/channels/channel/meetings' ? { body: { current: card, history: [], before: null } } : undefined,
      lang);
    await screen.wait(0);
    const read = screen.find('[role="dialog"]').textContent ?? '';
    expect(times(read, t.waiting)).toBe(1);
    expect(times(read, t.startsAlone)).toBe(1);
    expect(plain(read)).not.toContain(plain(t.needs));
  });
});
