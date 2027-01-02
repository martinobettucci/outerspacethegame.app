/** @spec docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.209 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 | docs/MANUAL_PLAN.md §10.121 */
/**
 * Every order given from a ship of the chart that spends goods or cannot be
 * undone. The chart records what was asked; only the key of the review sends it.
 */
import { forecastOrder, stockOnly } from '../unlock/worksForecast';
import { orderWords } from '../i18n/orderWorks';
import {
  ammQuote, conversionOf, kedgeFuel, ENHANCED_SUFFIX, GEAR, type AmmQuote, type ResourceId,
} from '@atg/shared';
import { api, type ShipView } from '../api';
import { useWorldReading } from '../hooks/useOreOutlook';
import { replacementNotice } from '../components/fittingAdvice';
import { term } from '../i18n/catalogue';
import { useLanguage } from '../i18n/session';
import { resourceName, type Language } from '../i18n/terms';
import { InstallReview, RemovalReview } from '../unlock/FittingReview';
import { AboutSection } from '../components/About';
import { HappensBlock, SpendReview, TimeBlock } from '../unlock/SpendReview';
import { tonnes } from '../unlock/unlockCopy';

export type ProcessInput = Parameters<typeof api.setConversion>[1];

/** The notice of the panel that asked for a process. */
export type ProcessLine = 'convApplied' | 'controlled';

export type ShipAsk = { shipId: string } & (
  | { kind: 'install'; itemKey: string }
  | { kind: 'uninstall'; itemKey: string }
  | { kind: 'process'; input: ProcessInput; stop: boolean; line: ProcessLine }
  | { kind: 'dump'; resource: string; tons: number }
  | { kind: 'trade'; buildingId: string; slotIndex: number; give: string; giveT: number; get: string; rate: number }
  | { kind: 'pool'; buildingId: string; slotIndex: number; give: string; giveT: number; get: string;
      pool: { rIn: number; rOut: number; lpBp: number; houseBp: number } }
  | { kind: 'route'; bodyId: string; give: string; giveT: number; get: string }
);

/** What the server answered, for the line the chart writes afterwards. */
export type ShipDone =
  | { kind: 'install' | 'uninstall'; itemKey: string }
  | { kind: 'process'; itemKey: string; line: ProcessLine }
  | { kind: 'dump' }
  | { kind: 'trade'; answer: Awaited<ReturnType<typeof api.trade>> }
  | { kind: 'pool'; answer: Awaited<ReturnType<typeof api.ammTrade>> }
  | { kind: 'route'; answer: Awaited<ReturnType<typeof api.ammRoute>> };

async function send(ask: ShipAsk): Promise<ShipDone> {
  switch (ask.kind) {
    case 'install': await api.installItem(ask.shipId, ask.itemKey); return { kind: ask.kind, itemKey: ask.itemKey };
    case 'uninstall': await api.uninstallItem(ask.shipId, ask.itemKey); return { kind: ask.kind, itemKey: ask.itemKey };
    case 'process':
      await api.setConversion(ask.shipId, ask.input);
      return { kind: ask.kind, itemKey: ask.input.itemKey, line: ask.line };
    case 'dump': await api.dump(ask.shipId, ask.resource, ask.tons); return { kind: ask.kind };
    case 'trade': return { kind: ask.kind, answer: await api.trade(ask.buildingId,
      { slotIndex: ask.slotIndex, shipId: ask.shipId, giveT: ask.giveT }) };
    case 'pool': return { kind: ask.kind, answer: await api.ammTrade(ask.buildingId,
      { slotIndex: ask.slotIndex, shipId: ask.shipId, give: ask.give, giveT: ask.giveT }) };
    case 'route': return { kind: ask.kind, answer: await api.ammRoute(ask.bodyId,
      { shipId: ask.shipId, give: ask.give, get: ask.get, giveT: ask.giveT }) };
  }
}

const copy = {
  en: {
    start: (item: string) => 'Start ' + item,
    startKey: 'Start the process',
    takenNone: 'The hull stays stopped until the process ends.',
    stop: (item: string) => 'Stop ' + item,
    stopKey: 'Stop and lose it',
    lost: (list: string) => `The process ends now. ${list} already taken from the hold do not come back, and nothing is produced.`,
    lostWork: 'The process ends now. Its progress is lost and nothing is produced.',
    dump: 'Jettison cargo',
    dumpKey: (what: string) => 'Jettison ' + what,
    dumpShort: 'The hold does not carry that much.',
    dumpLost: (left: string) => `It leaves the hold for good: you do not get it back. ${left} stays aboard.`,
    trade: 'Trade at this market',
    tradeKey: 'Trade',
    atRate: (amount: string) => `You receive about ${amount} at the posted rate. A trade cannot be taken back.`,
    atPool: (amount: string) => `You receive about ${amount} at the present price, fees taken. The price moves with every trade. A trade cannot be taken back.`,
    atRoute: (name: string) => `You receive ${name} at the price of the pools at that moment, fees taken at each one. A trade cannot be taken back.`,
  },
  fr: {
    start: (item: string) => 'Lancer\u00a0: ' + item,
    startKey: 'Lancer le procédé',
    takenNone: 'La coque reste à l’arrêt jusqu’à la fin du procédé.',
    stop: (item: string) => 'Arrêter\u00a0: ' + item,
    stopKey: 'Arrêter et perdre',
    lost: (list: string) => `Le procédé s’arrête maintenant. ${list} déjà pris dans la soute ne reviennent pas, et rien n’est produit.`,
    lostWork: 'Le procédé s’arrête maintenant. Son avancement est perdu et rien n’est produit.',
    dump: 'Larguer du fret',
    dumpKey: (what: string) => 'Larguer ' + what,
    dumpShort: 'La soute n’en porte pas autant.',
    dumpLost: (left: string) => `Cela quitte la soute pour de bon\u00a0: vous ne le récupérez pas. ${left} reste à bord.`,
    trade: 'Échanger à ce marché',
    tradeKey: 'Échanger',
    atRate: (amount: string) => `Vous recevez environ ${amount} au taux affiché. Un échange ne se reprend pas.`,
    atPool: (amount: string) => `Vous recevez environ ${amount} au prix actuel, frais déduits. Le prix bouge à chaque échange. Un échange ne se reprend pas.`,
    atRoute: (name: string) => `Vous recevez ${name} au prix des réserves à cet instant, frais déduits à chacune. Un échange ne se reprend pas.`,
  },
} as const;

const amount = (tons: number, id: string, lang: Language) =>
  tonnes(tons, lang, 'stock') + ' ' + resourceName(lang, id as ResourceId);

export interface ChartSpendsProps {
  asked: ShipAsk;
  ships: ShipView[];
  /** World whose store pays a fitting, when the hull is not aboard a carrier. */
  world?: { id: string; name: string };
  scale: number;
  close: () => void;
  done: (result: ShipDone) => Promise<void> | void;
}

export function ChartSpends({ asked, ships, world, scale, close, done }: ChartSpendsProps) {
  const lang = useLanguage();
  const words = copy[lang];
  const ship = ships.find((s) => s.id === asked.shipId);
  // A hull berthed aboard a Crusader is fitted from the stores of that carrier.
  const carrier = ship?.status === 'docked' && ship.followShipId
    ? ships.find((s) => s.id === ship.followShipId && s.crusader) : undefined;
  const store = useWorldReading(asked.kind === 'install' && !carrier ? world?.id : null);
  if (!ship) return null;
  const pay = async () => done(await send(asked));
  const hold = (resource: ResourceId) => ship.cargo[resource] ?? 0;
  const common = { where: ship.name, pay, close };

  switch (asked.kind) {
    case 'install': {
      const held = carrier?.crusader
        ? (resource: ResourceId) => carrier.crusader!.stock[resource] ?? 0
        : store && ((resource: ResourceId) => store.stock[resource]?.amount ?? 0);
      return <InstallReview itemKey={asked.itemKey} shipName={ship.name} where={carrier?.name ?? world?.name}
        store={carrier?.aboard?.colony ?? store?.worksStore} held={held} note={replacementNotice(ship, GEAR[asked.itemKey], lang)} scale={scale} pay={pay} close={close} />;
    }
    case 'uninstall':
      return <RemovalReview itemKey={asked.itemKey} shipName={ship.name} scale={scale} pay={pay} close={close} />;
    case 'process': {
      const key = asked.input.itemKey;
      const def = conversionOf(key);
      if (def?.mode !== 'batch') return null;
      const name = term(lang, key);
      const units = ship.fuel[ship.fuelType] ?? 0;
      const fuel = def.kedge && units >= 1e-6 ? kedgeFuel(ship.fuelType, units) : null;
      const price = fuel ?? def.input;
      const inputs = Object.entries(price);
      if (asked.stop) {
        const list = inputs.map(([id, t]) => amount(t as number, id, lang)).join(', ');
        return <SpendReview {...common} title={words.stop(name)} action={words.stopKey}
          before={<HappensBlock lines={[list ? words.lost(list) : words.lostWork]} />} />;
      }
      const tank = ('fuel_' + ship.fuelType) as ResourceId;
      const source = fuel ? ship.aboard?.tank ?? {
        ...stockOnly({ [tank]: units }, scale), base: { [tank]: ship.fuelRatePerDay },
      } : ship.aboard?.cargo ?? stockOnly(ship.cargo, scale);
      const hours = def.charge || (def.stasis && key.endsWith(ENHANCED_SUFFIX))
        ? asked.input.hours ?? def.processHours : def.processHours;
      return (
        <SpendReview {...common} title={words.start(name)} action={words.startKey}
          works={inputs.length ? forecastOrder(source, price, hours) : undefined}
          before={<>
            <AboutSection kind="gear" itemKey={key} said={{ fitted: true }} />
            <HappensBlock lines={[fuel ? orderWords[lang].tank : inputs.length ? orderWords[lang].hold : words.takenNone]} />
          </>}
        >
          <TimeBlock hours={hours} scale={scale} />
        </SpendReview>
      );
    }
    case 'dump': {
      const what = amount(asked.tons, asked.resource, lang);
      const left = amount(Math.max(0, hold(asked.resource as ResourceId) - asked.tons), asked.resource, lang);
      return <SpendReview {...common} title={words.dump} action={words.dumpKey(what)}
        refusal={hold(asked.resource as ResourceId) + 1e-9 < asked.tons || !(asked.tons > 0) ? words.dumpShort : null}
        before={<HappensBlock lines={[words.dumpLost(left)]} />} />;
    }
    case 'trade':
      return <SpendReview {...common} title={words.trade} action={words.tradeKey}
        cost={{ [asked.give]: asked.giveT }} held={hold}
        before={<HappensBlock lines={[words.atRate(amount(asked.giveT * asked.rate, asked.get, lang))]} />} />;
    case 'pool': {
      let quote: AmmQuote | undefined;
      const { rIn, rOut, lpBp, houseBp } = asked.pool;
      if (rIn > 0 && rOut > 0 && asked.giveT > 0) quote = ammQuote(rIn, rOut, asked.giveT, lpBp, houseBp);
      return <SpendReview {...common} title={words.trade} action={words.tradeKey}
        cost={{ [asked.give]: asked.giveT }} held={hold}
        before={<HappensBlock lines={[words.atPool(amount(quote?.outT ?? 0, asked.get, lang))]} />} />;
    }
    case 'route':
      return <SpendReview {...common} title={words.trade} action={words.tradeKey}
        cost={{ [asked.give]: asked.giveT }} held={hold}
        before={<HappensBlock lines={[words.atRoute(resourceName(lang, asked.get as ResourceId))]} />} />;
  }
}
