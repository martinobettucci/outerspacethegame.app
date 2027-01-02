/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.241 | docs/MANUAL_PLAN.md §10.217 */
/** One place, one word: the same craft reads the same on each screen. */
import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CombatShip, ExchangeShip, ProbeEntry, ShipContact } from '@atg/shared';
import type { ShipView } from '../api';
import { ShipRoster } from '../combat/FlightDeck';
import { Claims } from '../exchange/Claims';
import { DeskContext, type Desk } from '../exchange/desk';
import { Port } from '../exchange/Port';
import { CarrierBerth } from './CarrierBerth';
import { CarrierOperations } from './CarrierOperations';
import { CourseReview } from './CourseReview';
import { OrbitCompany } from './OrbitCompany';
import { ProbeRack } from './ProbeRack';
import { ShipInfo } from '../combat/ground/Readings';
import { journalStats } from '../i18n/probeJournal';
import { radarLines } from '../i18n/radarLabels';
import { LanguageScope } from '../i18n/session';
import { FlightDesk } from '../programmes/FlightDesk';
import { FleetScreen } from '../screens/FleetScreen';
import { flagship } from '../testkit/crusader';
import { hull, pilot } from '../testkit/fixtures';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { ExpeditionDesk } from '../watch/ExpeditionDesk';
import { CrewBoard } from './CrewBoard';
import { FleetOperations } from './FleetOperations';
import { ProbeService } from './ProbeService';
import { ShipCommandDeck } from './ShipCommandDeck';
import { ShipInstrument } from './ShipInstrument';

vi.mock('../state.tsx', () => ({
  useAppState: () => ({ me: pilot, view: { kind: 'galaxy', fleet: true }, setView() {} }),
}));
vi.mock('../audio/useAudio.tsx', () => ({
  useAudio: () => ({ manager: { hail: () => {}, playEffect: () => {}, listener: { register() {}, clear() {} } } }),
}));
vi.mock('../scenes/three/VesselStage', () => ({ hullPortrait: () => '', VesselStage: () => null }));

let screen: LiveScreen | null = null;
afterEach(async () => { await screen?.close(); screen = null; });

const languages = ['en', 'fr'] as const;
const words = {
  en: { ground: 'on the ground', dock: 'at the dock', warehouse: 'in the warehouse', aboard: 'aboard',
    orbit: 'in orbit', flight: 'in flight', Ground: 'On the ground', Dock: 'At the dock', Aboard: 'Aboard',
    Orbit: 'In orbit' },
  fr: { ground: 'au sol', dock: 'à quai', warehouse: 'en entrepôt', aboard: 'à bord',
    orbit: 'en orbite', flight: 'en vol', Ground: 'Au sol', Dock: 'À quai', Aboard: 'À bord',
    Orbit: 'En orbite' },
};
const landed = hull({ id: 'field', name: 'Calyptra', status: 'docked', dockedBodyId: 'w', standingPort: false });
const berthed = hull({ id: 'quay', name: 'Mirfak', status: 'docked', dockedBodyId: 'w', standingPort: true });
const carrier = hull({ id: 'carrier', name: 'Sillage', hullCategory: 'combat', hullSize: 'l', status: 'hovering',
  hoverBodyId: 'w', crusader: flagship().crusader });
const carried = hull({ id: 'guest', name: 'Alcor', status: 'docked', followShipId: 'carrier' });
const ssr = (node: ReactNode, lang: 'en' | 'fr') => renderToStaticMarkup(
  <LanguageScope lang={lang}>{node}</LanguageScope>);
const text = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ');

describe.each(languages)('the ship panel and the strips, %s', (lang) => {
  const w = words[lang];
  it.each([
    ['field', landed, w.ground], ['quay', berthed, w.dock], ['guest', carried, w.aboard], ['carrier', carrier, w.orbit],
  ])('names the place of the %s craft in the signal of its panel', (_id, ship, word) => {
    const panel = ssr(<ShipInstrument ship={ship} contacts={[]} fleet={[ship, carrier]} hidden={false}
      bank="Flight" chooseBank={() => {}} tracking={false} toggleTracking={() => {}} launch={() => {}}
      close={() => {}}>{null}</ShipInstrument>, lang);
    expect(panel).toContain('</i>' + word + '</strong>');
  });

  it('writes the place of a flying craft on the strip of operations', () => {
    const flying = hull({ id: 'f', name: 'Carina', status: 'transit', mission: {
      originX: 10, originY: 10, destX: 20, destY: 10, destBodyId: null,
      departedAt: new Date(Date.now() - 60_000).toISOString(), arrivesAt: new Date(Date.now() + 3_600_000).toISOString(),
    } as ShipView['mission'] });
    const strip = ssr(<FleetOperations ships={[flying]} bodies={[]} onSelect={() => {}} />, lang);
    expect(strip).toContain('Carina, ' + w.flight + ',');
  });

  // A receiver of a fuel line rests in open space: it has a state and no place.
  it('keeps the state word of each receiver of a fuel line', () => {
    const probe = hull({ id: 'p', name: 'Argus', hullCategory: 'probe', hullSize: null, probeLevel: 3 });
    const resting = hull({ id: 'r', name: 'Mizar' }), wreck = hull({ id: 's', name: 'Atria', status: 'stranded' });
    const service = text(ssr(<ProbeService ship={probe} fleet={[probe, resting, wreck]} bodies={[]}
      refresh={async () => {}} feedback={() => {}} />, lang));
    expect(service).toContain(lang === 'fr' ? '(en attente)' : '(idle)');
    expect(service).toContain(lang === 'fr' ? '(en panne)' : '(stranded)');
  });
});

describe.each(languages)('the berth of a carried craft, %s', (lang) => {
  it('says it is aboard the Crusader, never docked', () => {
    const inBay = { ...carried, hullCategory: 'cargo' as const, hullSize: 's' as const };
    const berth = text(ssr(<CarrierBerth ship={inBay} fleet={[inBay, carrier]} bodies={[]} openHull={() => {}}
      refresh={async () => {}} feedback={() => {}} scale={1} />, lang));
    expect(berth).toContain(lang === 'fr' ? 'À bord du Crusader' : 'Aboard the Crusader');
    expect(berth).not.toMatch(/docked|à quai|berthed/i);
    expect(berth).toContain('0/6 ' + words[lang].aboard);
  });
});

/** A carrier with one craft in a bay, carrying settlers, and one in escort. */
const convoy = () => {
  const host = { ...carrier, status: 'idle' as const, hoverBodyId: null };
  const inBay = { ...carried, hullCategory: 'cargo' as const, hullSize: 's' as const, settlers: 250 };
  const beside = hull({ id: 'wing', name: 'Kochab', hullSize: 's', status: 'hovering', followShipId: 'carrier', settlers: 100 });
  return { host, inBay, beside, fleet: [host, inBay, beside] };
};

describe.each(languages)('the craft of a carrier, %s', (lang) => {
  const w = words[lang], escort = lang === 'fr' ? 'escorte' : 'escort';

  it('writes aboard for the craft in a bay, in the list of the carrier', async () => {
    const { host, fleet } = convoy();
    screen = await mountScreen(<CarrierOperations ship={host} fleet={fleet} openHull={() => {}} choose={() => {}}
      scale={1} sendProbe={() => {}} feedback={() => {}} refresh={async () => {}} />, () => undefined, lang);
    const guests = screen.all('.carrier-guest').map((node) => node.textContent);
    expect(guests[0]).toContain('S ' + w.aboard);
    expect(guests[1]).toContain('S ' + escort);
  });

  it('writes aboard for the passengers in a bay, in the review of a course', async () => {
    const { host, fleet } = convoy();
    screen = await mountScreen(<CourseReview lang={lang} ship={host} fleet={fleet} target={{ x: 14, y: 10 }}
      bodies={[]} fields={[]} codes={new Map()} surveyLive launch={async () => {}} back={() => {}}
      cancel={() => {}} />, () => undefined, lang);
    const read = screen.find('[role="dialog"]').textContent;
    // This list writes its states with a capital.
    expect(read).toContain('Alcor · ' + w.Aboard);
    expect(read).toContain('Kochab · ' + (lang === 'fr' ? 'Escorte' : 'Escort'));
  });

  it('writes in orbit for a craft near the carrier before a departure', () => {
    const list = text(ssr(<OrbitCompany lang={lang} carrier="Sillage" kept={new Set()} onKeep={() => {}} hulls={[{
      id: 'n', name: 'Mizar', hullCategory: 'cargo', hullSize: 's', place: 'near', follows: true, settlers: 0,
      fuel: { units: 1, capacity: 2, grade: 'cold' } }]} />, lang));
    expect(list).toContain(lang === 'fr' ? 'en orbite ici' : 'in orbit here');
  });

  it('counts the probes in orbit of a world', async () => {
    const probe = hull({ id: 'p', hullCategory: 'probe', hullSize: null, status: 'hovering', hoverBodyId: 'w' });
    screen = await mountScreen(<ProbeRack bodyId="w" ships={[probe]} refresh={async () => {}} feedback={() => {}} send={() => {}} />,
      ({ path }) => path === '/planets/w' ? { body: { stock: {}, probes: {
        built: 0, capacity: 5, maxLevel: 3, nextAt: null } } } : undefined, lang);
    const counted = screen.all('p').map((node) => node.textContent).join(' | ').replace(/[\u00a0\u202f]/g, ' ');
    expect(counted).toContain('1 ' + w.orbit + ' · ');
    expect(counted).not.toContain('· ·');
  });
});

/** The exchange deck names a craft of the captain at a port: berthed, landed or above it. */
describe.each(languages)('the exchange deck, %s', (lang) => {
  const w = words[lang];
  const craft = (id: string, name: string, over: Partial<ExchangeShip> = {}): ExchangeShip => ({
    id, name, key: 'cargo_s', docked: true, standingPort: false, capacity: 10, occupied: 0, cargo: {}, items: [],
    autoTrade: [], tankFuel: 'cold',
    hull: { hullCategory: 'cargo', hullSize: 's', engineType: 'cold', probeLevel: 1, upgrades: {}, accessories: [] },
    reserves: { food: { days: 1 }, oxygen: { days: 1 } } as unknown as ExchangeShip['reserves'], ...over,
  });
  const ships = [craft('a', 'Field'), craft('b', 'Quay', { standingPort: true }),
    craft('c', 'High', { docked: false, standingPort: undefined })];
  const expected = ['Field · ' + w.Ground, 'Quay · ' + w.Dock, 'High · ' + w.Orbit];
  const port = { id: 'w', name: 'Sel', own: true, ships };
  const deck = (node: ReactNode, open: Desk['open'] = () => {}) => ssr(
    <DeskContext.Provider value={{ account: 'a', port, ship: ships[0], local: { canTrade: true },
      board: { ports: [port], claims: [{ id: 'k', bodyId: 'w', port: 'Sel', reason: 'purchase',
        placedAt: '2026-12-01T00:00:00Z', annihilated: false, parcel: { resource: 'ore', tons: 2 } }],
        positions: [] }, nowMs: 0, open, review: () => {}, visit: () => {}, trade: () => {}, sales: () => {},
      claims: () => {} } as unknown as Desk}>{node}</DeskContext.Provider>, lang);

  it('writes the place of each craft of the port', () => {
    const panel = text(deck(<Port chooseShip={() => {}} refresh={() => {}} refreshing={false} />));
    for (const line of expected) expect(panel).toContain(line);
    expect(panel).not.toMatch(/docked/i);
  });

  it('writes the place of each craft that may take a parcel', async () => {
    let form: ReactNode = null;
    screen = await mountScreen(() => (
      <DeskContext.Provider value={{ port, ship: ships[0], board: { ports: [port], claims: [{ id: 'k', bodyId: 'w',
        port: 'Sel', reason: 'purchase', placedAt: '2026-12-01T00:00:00Z', annihilated: false,
        parcel: { resource: 'ore', tons: 2 } }], positions: [] }, open: (_: string, view: ReactNode) => { form = view; },
        review: () => {}, visit: () => {}, trade: () => {}, sales: () => {}, claims: () => {} } as unknown as Desk}>
        <Claims panel="collect" topic="positions" />
      </DeskContext.Provider>
    ), () => undefined, lang);
    await screen.press(screen.find('button', lang === 'fr' ? /Retirer|Récupérer/ : /^Collect/));
    const choices = text(deck(form));
    for (const line of expected) expect(choices).toContain(line);
  });
});

const uuid = (n: number) => n + '1111111-1111-4111-8111-111111111111';
describe('the fleet list and its heading', () => {
  it('writes one word on the ground and one at the dock, in both languages', async () => {
    screen = await mountScreen((lang) => <FleetScreen lang={lang} />, ({ path }) =>
      path === '/fleet' ? { body: { ships: [
        // The list asks for ships that have the identifiers of the service.
        { ...landed, id: uuid(1) }, { ...berthed, id: uuid(2) }, { ...carried, id: uuid(3), followShipId: uuid(4) },
        { ...carrier, id: uuid(4) },
      ] } } : undefined);
    const rows = () => screen!.all('.fleet-choice em').map((node) => node.textContent.replace('⚠', '').trim()).sort();
    const heading = () => screen!.all('.atg-fleet-heading .atg-kicker')[0]!.textContent;
    for (const lang of languages) {
      if (lang === 'fr') await screen.speak('fr');
      const w = words[lang];
      expect(rows()).toEqual([w.ground, w.dock, w.aboard, w.orbit].sort());
      expect(heading()).toMatch(new RegExp('/ (' + [w.ground, w.dock, w.aboard, w.orbit].join('|') + ')$'));
    }
    expect(screen.orders()).toEqual([]);
  });
});

describe.each(languages)('the desk of expeditions and the crew manifest, %s', (lang) => {
  const w = words[lang];
  it.each([[landed, w.ground], [berthed, w.dock]] as const)('writes the place of the inspected craft (%#)', async (ship, word) => {
    screen = await mountScreen(<ExpeditionDesk lang={lang} ships={[ship]} ready error={false} retry={() => {}} />,
      ({ path }) => {
        if (path === '/fleets') return { body: { wings: [], battles: [], contacts: [], missions: [] } };
        if (path === '/galaxy') return { body: { bodies: [] } };
      }, lang);
    expect(screen.all('.wing-focus small')[0]!.textContent).toContain('· ' + word);
    expect(screen.all('.wing-line small')[0]!.textContent).toBe(word);
  });

  it('writes the carrier and the place of a craft aboard', async () => {
    screen = await mountScreen(<CrewBoard ship={carried} fleet={[carried, carrier]} refresh={() => {}} />,
      () => ({ body: { npcs: [] } }), lang);
    await screen.press(screen.all('.crew-trigger')[0]!);
    expect(screen.all('header small').map((node) => node.textContent)).toContain('Personnel · ' + w.aboard + ' · Sillage');
  });
});

const sheet: CombatShip = {
  id: 'ferry', name: 'Morning Ferry', category: 'civil', size: 's', status: 'docked', bodyId: 'w', hp: 40, maxHp: 70,
  crew: 2, fuel: 3, x: 1, y: 0, standingPort: false,
} as CombatShip;
const quay: CombatShip = { ...sheet, id: 'tug', name: 'Harbour Tug', standingPort: true };

describe.each(languages)('the screens of defence, %s', (lang) => {
  const w = words[lang];
  it('writes the place of each hull of the roster', () => {
    const roster = text(ssr(<ShipRoster ships={[sheet, quay]} choose={() => {}} />, lang));
    expect(roster).toContain(w.Ground);
    expect(roster).toContain(w.Dock);
    expect(roster).not.toMatch(/docked/i);
  });

  it('writes the place on the card of one hull', () => {
    expect(text(ssr(<ShipInfo ship={sheet} fleet={[sheet]} />, lang))).toContain('· ' + w.Ground);
    expect(text(ssr(<ShipInfo ship={quay} fleet={[quay]} />, lang))).toContain('· ' + w.Dock);
  });
});

describe.each(languages)('the journal of a probe and the radar card, %s', (lang) => {
  const w = words[lang];
  const contact = (status: string, category: string, size: string | null) => ({
    kind: 'hull', status, category, size, ownerName: 'East', name: 'Dawn', protected: false, x: 0, y: 0,
  });
  it.each([
    ['docked', 'cargo', 'm', w.dock], ['docked', 'combat', 's', w.ground],
    ['hovering', 'cargo', 'm', w.orbit], ['transit', 'cargo', 'm', w.flight],
  ])('say %s %s %s the same way', (status, category, size, word) => {
    const seen = contact(status, category, size);
    expect(journalStats(seen as unknown as ProbeEntry, lang).join(' | ')).toContain(word + ' · ');
    expect(radarLines(seen as unknown as ShipContact, lang).map(([, value]) => value).join(' | '))
      .toContain(word + ' · ');
  });
});

describe.each(languages)('the headings of the flight programmes and of the open hull, %s', (lang) => {
  const w = words[lang];
  it('write the place of the craft', async () => {
    const book = { rows: [], ready: true } as unknown as Parameters<typeof FlightDesk>[0]['book'];
    screen = await mountScreen(<FlightDesk ship={landed} fleet={[landed]} bodies={[]} gates={[]} book={book}
      viewer="pilot-1" close={() => {}} refresh={async () => {}} />, () => undefined, lang);
    expect(screen.all('.fd-header small')[0]!.textContent).toContain('· ' + w.ground);
    await screen.close();
    screen = await mountScreen(<ShipCommandDeck ship={berthed} refresh={async () => {}} availableItems={[]}
      onInstall={() => {}} onUninstall={() => {}} onLoadItem={() => {}} onUnloadItem={() => {}}
      onTransfer={async () => {}} onSetConversion={() => {}} onClose={() => {}} />, () => undefined, lang);
    expect(screen.all('.cmd-modal__header .ls-panel-kicker')[0]!.textContent).toContain(w.dock);
  });
});
