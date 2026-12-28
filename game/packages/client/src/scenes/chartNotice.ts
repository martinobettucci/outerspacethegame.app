/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
/** @spec docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.97 | docs/MANUAL_PLAN.md §10.79 */
/** @spec docs/BACKLOG.md#O2-52 | docs/DESIGN_GUIDE.md §6.0 | docs/FLIGHT.md §20 | docs/DESIGN_SYSTEM_APP.md §14.148 | docs/MANUAL_PLAN.md §10.126 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/MANUAL_PLAN.md §10.9 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §§14.51, 14.81, 14.85 | docs/DAT.md §14.65 | docs/MANUAL_PLAN.md §10.32 */
import { formatDeadline } from '../i18n/devClock';
import { radarLabels, radarPlace } from '../i18n/radarLabels';
import type { ShipView } from '../api';
import { SUPPLY_KEYS, type Supplies, type SupplyKey } from '@atg/shared';
import { supplyName, supplyNoun } from '../watch/crewReserves';
import { massOf } from '../watch/supplyScale';
import { gradeList } from '../components/courseTurn';
import { cargoMass } from '../components/freight';
import type { PortLine } from '../exchange/desk';
import { exchangeText } from '../exchange/en';
import { marketFr } from '../exchange/fr';
import { localeFor, term } from '../i18n/catalogue';
import { tankLabel } from '../i18n/displayUnits';
import { fleetLabels } from '../i18n/fleetLabels';
import { routeValue } from '../i18n/issuedNames';
import { textFor } from '../i18n/language';
import { noticeBook, type Told } from '../i18n/notices';
import { problemText } from '../i18n/problems';
import { resourceName, type Language } from '../i18n/terms';
import { drawnFigure } from '../i18n/engravings';

type GalaxyText = ReturnType<typeof textFor>['galaxy'];
/** A caption of the galaxy dictionary that is a complete text. */
export type ChartLine = { [K in keyof GalaxyText]: GalaxyText[K] extends string ? K : never }[keyof GalaxyText];
interface Turn {
  x: number;
  y: number;
  unburned: ShipView['fuel'];
}
interface Receipt {
  gotT: number;
  gotResource: string;
}

const compact = (lang: Language, value: number, digits: number) =>
  routeValue(Number(value.toFixed(digits)), lang);
const volume = (lang: Language, units: number) =>
  units > 0 && units < 0.01 ? drawnFigure(units.toPrecision(2), lang) : routeValue(units, lang, 2);
const reserve = (lang: Language, slot: string) =>
  SUPPLY_KEYS.includes(slot as SupplyKey) ? supplyNoun(lang, slot as SupplyKey) : lang === 'fr' ? 'carburant' : slot;
/** What came aboard, reserve by reserve. */
const manifest = (lang: Language, loaded: Supplies) =>
  SUPPLY_KEYS.filter((key) => loaded[key] > 0).map((key) => `${supplyName(lang, key)} ${massOf(loaded[key], lang)}`).join(' · ');

/** The English chart keeps its lower-case cargo words. French uses the stock names. */
const good = (lang: Language, resource: string) =>
  lang === 'fr' ? resourceName('fr', resource) : term('en', resource);
const goods = (lang: Language, r: Receipt, digits: number) =>
  `+${routeValue(r.gotT, lang, digits)} ${textFor(lang).galaxy.tons} ${good(lang, r.gotResource)}`;

/** Sentences whose grammar is shared by both languages. Only words and formats change. */
function shared(lang: Language) {
  const { galaxy: t, errors } = textFor(lang);
  const port = lang === 'fr' ? marketFr : exchangeText;
  const recovery = fleetLabels[lang];
  const reason = (error: unknown) => problemText(error, lang, true);
  const arrival = (at: string) => t.eta + ' ' + formatDeadline(lang, Date.parse(at), true);
  const course = (at: string, burned: number) =>
    `${arrival(at)} · ${routeValue(burned, lang)} u ${t.fuelCost}`;
  return {
    radarLost: radarLabels[lang].lost,
    radarCrossing: (point: import('@atg/shared').RadarReport) => radarPlace(point, lang),
    outOfSight: (name: string) => name + ' · ' + t.outOfSight,
    line: (line: ChartLine) => t[line],
    port: (line: PortLine) => port[line],
    refused: (lead: ChartLine, error: unknown) => t[lead] + ' — ' + reason(error),
    failed: (error: unknown) => reason(error),
    undockFailed: (error: unknown) => errors.generic + ' ' + reason(error),
    harvestRefused: (error: unknown) => t.harvestRefused + ' · ' + reason(error),
    claimsSettled: (ended: { recovered: boolean; code: string | null }[]) =>
      ended.map(({ recovered, code }) =>
        (recovered ? t.claimComplete : recovery.claimEnded) + ' · ' + (code ?? recovery.wreckSignal)).join(' / '),
    claiming: (hours: number) => t.claimStarted + ' · ' + routeValue(hours, lang) + ' h',
    turned: ({ x, y, unburned }: Turn, arrivesAt: string, burned: number) => {
      const fr = lang === 'fr';
      const place = `${routeValue(x, lang, 2)} · ${routeValue(y, lang, 2)} pc. `;
      const kept = Object.keys(unburned).length
        ? (fr ? 'Pas encore brûlé : ' : 'Not burned yet: ') + gradeList(unburned, lang) + '. '
        : '';
      return (fr ? 'Cap modifié à ' : 'Course changed at ') + place + kept + course(arrivesAt, burned);
    },
    probeSent: (arrivesAt: string) => t.probeLaunched + ' ' + arrival(arrivesAt),
    underway: (arrivesAt: string, burned: number) => t.departed + ' ' + course(arrivesAt, burned),
    traded: (r: Receipt) => t.marketTraded + ' ' + goods(lang, r, 1),
    pooled: (r: Receipt & { spotAfter: number }) =>
      `${t.marketTraded} ${goods(lang, r, 2)} · ${lang === 'fr' ? 'cours au comptant' : 'spot'} ${routeValue(r.spotAfter, lang, 3)}`,
    scooped: (hp: number) => `${t.scooped} (${routeValue(hp, lang, 2)} ${lang === 'fr' ? 'PV' : 'HP'})`,
    feedStopped: (units: number, fuel: string) =>
      `${t.anchorCancelled} (+${volume(lang, units)} u ${tankLabel(lang, fuel)})`,
    feedStarted: (units: number, fuel: string, ship: string) =>
      `${t.anchorStarted} · ${volume(lang, units)} u ${tankLabel(lang, fuel)} → ${ship}`,
  };
}
const english = shared('en');
const french = shared('fr');

export function winchMass(tons: number, lang: Language): string {
  return tons > 0 && tons < 0.001
    ? '<1 kg'
    : Math.round(tons * 1000).toLocaleString(localeFor(lang)) + ' kg';
}

const book = noticeBook(
  {
    ...english,
    lost: 'Selected vessel lost.',
    claimWithdrawn: fleetLabels.en.claimCancelled,
    starfall: (names: string[]) => `Starfall · ${names.join(' / ')} · Loss recorded in Defense › Reports.`,
    provisioned: (loaded: Supplies) => `Loaded · ${manifest('en', loaded)}`,
    routed: (r: Receipt & { midResource?: string | null; legs: number }) =>
      `${textFor('en').galaxy.routeDone} — ${goods('en', r, 2)} (${
        r.midResource ? `via ${term('en', r.midResource)}, fee charged ${r.legs} times` : 'direct'
      })`,
    fitting: (item: string) => `Installation started — ${term('en', item)} is being fitted.`,
    fitRefused: (error: unknown) => `Installation refused — ${english.failed(error)}`,
    removing: (item: string) => `Removal started — ${term('en', item)} will return to its supply store.`,
    removeRefused: (error: unknown) => `Removal refused — ${english.failed(error)}`,
    stowed: (item: string) => `Item loaded — ${term('en', item)} occupies one cargo box.`,
    stowRefused: (error: unknown) => `Item load refused — ${english.failed(error)}`,
    landedItem: (item: string) => `Item unloaded — ${term('en', item)} returned to the item reserve.`,
    landItemRefused: (error: unknown) => `Item unload refused — ${english.failed(error)}`,
    controlled: (item: string) => `${term('en', item)} controls applied.`,
    controlRefused: (error: unknown) => `System control refused — ${english.failed(error)}`,
    fuelLine: 'Disconnect the fuel line first',
    tooDim: 'Move closer for positive intake',
    tankFull: 'Tank full',
    winchHover: 'Hover independently above a poison planet.',
    winchRig: 'Fit a harvest rig at the workshop before leaving port.',
    winchBusy: 'Finish the other operation before lowering the winch.',
    winchFuel: 'Refuel before lowering the winch.',
    winchFull: 'No room for Nox. Unload the hold at a friendly port.',
    winchStowed: (tons: number) => `Winch stowed · ${winchMass(tons, 'en')} retained`,
    winchLowered: (world: string) => `Winch deployed over ${world}`,
    founded: (world: string) => `Colony founded · ${world}`,
    abandoned: 'Colony abandoned. Passengers aboard.',
    fuelOrder: 'Probe fuel order saved.',
    pumped: (ship: string, amount: number, slot: string) =>
      `Transfer complete · ${ship} · ${compact('en', amount, 6)} ${slot === 'fuel' ? 'u' : 'T'} ${reserve('en', slot)}`,
    served: (paidT: number, paid: string, boughtT: number, bought: string) =>
      `Hospitality honored · −${compact('en', paidT, 6)} T ${resourceName('en', paid)} · +${compact('en', boughtT, 6)} T ${resourceName('en', bought)}`,
    cargoMoved: (direction: 'load' | 'unload', tons: number, resource: string) =>
      `${direction === 'load' ? 'Loaded' : 'Unloaded'} ${cargoMass(tons)} T · ${term('en', resource)}`,
  },
  {
    ...french,
    lost: 'Vaisseau sélectionné perdu.',
    claimWithdrawn: fleetLabels.fr.claimCancelled,
    starfall: (names) => `Supernova · ${names.join(' / ')} · Perte inscrite dans Défense › Rapports.`,
    provisioned: (loaded) => `Chargé · ${manifest('fr', loaded)}`,
    routed: (r) =>
      `${textFor('fr').galaxy.routeDone} — ${goods('fr', r, 2)} (${
        r.midResource ? `via ${good('fr', r.midResource)}, frais prélevés ${r.legs} fois` : 'direct'
      })`,
    fitting: (item) => `Installation lancée — ${term('fr', item)} en cours de pose.`,
    fitRefused: (error) => `Installation refusée — ${french.failed(error)}`,
    removing: (item) => `Dépose lancée — ${term('fr', item)} retournera dans sa réserve d’origine.`,
    removeRefused: (error) => `Dépose refusée — ${french.failed(error)}`,
    stowed: (item) => `Équipement chargé — ${term('fr', item)} occupe un conteneur.`,
    stowRefused: (error) => `Chargement de l’équipement refusé — ${french.failed(error)}`,
    landedItem: (item) => `Équipement déchargé — ${term('fr', item)} remis dans la réserve d’équipement.`,
    landItemRefused: (error) => `Déchargement de l’équipement refusé — ${french.failed(error)}`,
    controlled: (item) => `Réglages appliqués · ${term('fr', item)}.`,
    controlRefused: (error) => `Réglage du système refusé — ${french.failed(error)}`,
    fuelLine: 'Débranchez d’abord la conduite de carburant',
    tooDim: 'Rapprochez-vous pour une collecte positive',
    tankFull: 'Réservoir plein',
    winchHover: 'Placez le vaisseau en survol indépendant au-dessus d’un monde toxique.',
    winchRig: 'Installez un module de collecte à l’atelier avant de quitter le port.',
    winchBusy: 'Terminez l’autre opération avant de descendre le treuil.',
    winchFuel: 'Faites le plein avant de descendre le treuil.',
    winchFull: 'Plus de place pour le Nox. Videz la cale dans un port ami.',
    winchStowed: (tons) => `Treuil rentré · ${winchMass(tons, 'fr')} conservés`,
    winchLowered: (world) => `Treuil déployé au-dessus de ${world}`,
    founded: (world) => `Colonie fondée · ${world}`,
    abandoned: 'Colonie abandonnée. Passagers à bord.',
    fuelOrder: 'Ordre des carburants de la sonde enregistré.',
    pumped: (ship, amount, slot) =>
      `Transfert terminé · ${ship} · ${compact('fr', amount, 6)} ${slot === 'fuel' ? 'u' : 'T'} ${reserve('fr', slot)}`,
    served: (paidT, paid, boughtT, bought) =>
      `Échange d’hospitalité conclu · −${compact('fr', paidT, 6)} T ${resourceName('fr', paid)} · +${compact('fr', boughtT, 6)} T ${resourceName('fr', bought)}`,
    cargoMoved: (direction, tons, resource) =>
      `${direction === 'load' ? 'Chargé' : 'Déchargé'} · ${cargoMass(tons, 'fr')} T · ${good('fr', resource)}`,
  },
);

export type ChartNotice = Told<typeof book.en>;
export const tellChart = book.tell;
export const readChart = book.read;
export const chartEditions = { en: book.en, fr: book.fr };
