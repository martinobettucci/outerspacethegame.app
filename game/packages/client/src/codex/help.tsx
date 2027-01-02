/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 */
/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.189 | docs/MANUAL_PLAN.md §10.167 */
/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.186 | docs/MANUAL_PLAN.md §10.165 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 */
/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM.md §§6,9 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149 | docs/MANUAL_PLAN.md §10.127 */
/** @spec docs/BACKLOG.md#O5-27 | docs/MANUAL_PLAN.md §§5, 10.128 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @spec docs/BACKLOG.md#O5-23 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DESIGN_SYSTEM_APP.md §14.125 | docs/MANUAL_PLAN.md §10.107 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3, §5, §10.75, §10.89 | docs/DESIGN_SYSTEM_APP.md §§14.93/14.105, §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11 | docs/MANUAL_PLAN.md §10.106 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §§4.2, 6, 11.4 | docs/MANUAL_PLAN.md §§5, 10.97 */
/** @spec docs/BACKLOG.md#O1-58 | docs/BACKLOG.md#O1-76 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/DESIGN_SYSTEM_APP.md §14.118 | docs/MANUAL_PLAN.md §3/5/10.99 */
/** @spec docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/**
 * Help at the station. A topic names one titled part of one Codex chapter.
 * The same table gives the `?` buttons their label and the parts their
 * heading, so a button can never name something the Codex does not show.
 * This file loads with the bridge and must not import any article.
 */
import {
  createContext,
  useContext,
  useEffect,
  type MutableRefObject,
  type ReactNode,
} from 'react';
import { CircleHelp } from 'lucide-react';
import { mineWords } from '../i18n/genericMine';
import { useLanguage } from '../i18n/session';
import type { CodexSectionId } from './route';

export const HELP_TOPICS = {
  separator: { section: 'deposits', en: mineWords.en.name, fr: mineWords.fr.name },
  shift: { section: 'efficiency', en: 'Staff and output', fr: 'Personnel et cadence' },
  service: { section: 'efficiency', en: 'Services and their crew', fr: 'Les services et leur équipe' },
  power: { section: 'buildings', en: 'Fuel cells from sun and wind', fr: 'Des piles grâce au soleil et au vent' },
  works: { section: 'buildings', en: 'Goods of the works', fr: 'Matières des travaux' },
  rescue: { section: 'population', en: 'Call a civilian ship', fr: 'Appeler un vaisseau civil' },
  foods: { section: 'population', en: 'Who eats what', fr: 'Qui mange quoi' },
  farm: { section: 'buildings', en: 'The foods of a farm', fr: 'Les nourritures d’une ferme' },
  retool: { section: 'buildings', en: 'Change what a building makes', fr: 'Changer la production d’un bâtiment' },
  press: { section: 'buildings', en: 'Print and use building plans', fr: 'Imprimer et utiliser un plan' },
  portServices: { section: 'flight', en: 'Port services', fr: 'Services du port' },
  lineStops: { section: 'flight', en: 'Stops along a course', fr: 'Les escales en route' },
  hull: { section: 'flight', en: 'Order a ship', fr: 'Commander un vaisseau' },
  radar: { section: 'discovery', en: 'Ships on the chart', fr: 'Les vaisseaux sur la carte' },
  watch: { section: 'combat', en: 'Radar watch', fr: 'Veille radar' },
  telescope: { section: 'discovery', en: 'What a telescope sees', fr: 'La vue d’un télescope' },
  levels: { section: 'discovery', en: 'Levels of knowledge', fr: 'Niveaux de connaissance' },
  probes: { section: 'discovery', en: 'Order a probe', fr: 'Commander une sonde' },
  governors: { section: 'governance', en: 'Appoint a governor', fr: 'Nommer un gouverneur' },
  sovereign: { section: 'governance', en: 'Your personal ship', fr: 'Votre vaisseau personnel' },
  gear: { section: 'gear', en: 'Make and fit accessories', fr: 'Fabriquer et monter des accessoires' },
  conversions: { section: 'gear', en: 'Use active gear', fr: 'Utiliser l’équipement actif' },
  decks: { section: 'crusader', en: 'Upper decks', fr: 'Ponts supérieurs' },
  workshops: { section: 'crusader', en: 'Workshops on board', fr: 'Ateliers de bord' },
  hangar: { section: 'crusader', en: 'Plans, vehicles and probes on board', fr: 'Plans, véhicules et sondes à bord' },
  sky: { section: 'population', en: 'Hour and weather of a world', fr: 'Heure et météo d’un monde' },
  ground: { section: 'combat', en: 'Landing party', fr: 'Groupe de débarquement' },
  units: { section: 'combat', en: 'Production and deployment', fr: 'Production et déploiement' },
  census: { section: 'exchange', en: 'Census', fr: 'Recensement' },
  recruit: { section: 'exchange', en: 'Recruitment', fr: 'Recrutement' },
  specialities: { section: 'exchange', en: 'Specialities', fr: 'Spécialités' },
  pairs: { section: 'exchange', en: 'Pairs and pools', fr: 'Paires et fonds' },
  land: { section: 'buildings', en: 'Artificial land', fr: 'Terre artificielle' },
  schemas: { section: 'buildings', en: 'Plans from other worlds', fr: 'Plans venus d’autres mondes' },
  interior: { section: 'buildings', en: 'Go inside', fr: 'Entrer dans un bâtiment' },
  warehouse: { section: 'exchange', en: 'Warehouse', fr: 'Entrepôt' },
  proposals: { section: 'exchange', en: 'Barter proposals', fr: 'Propositions de troc' },
  hospitality: { section: 'exchange', en: 'Hospitality', fr: 'Accueil' },
  fuelRates: { section: 'exchange', en: 'Payment in fuel', fr: 'Paiement en carburant' },
  orders: { section: 'exchange', en: 'Automatic orders', fr: 'Ordres automatiques' },
  sales: { section: 'exchange', en: 'Listings and sealed bids', fr: 'Annonces et enchères sous pli fermé' },
  collect: { section: 'exchange', en: 'Collecting at the port', fr: 'Récupérer ses biens au port' },
  meetings: { section: 'diplomacy', en: 'Deep space meeting', fr: 'Rendez-vous en espace libre' },
  table: { section: 'diplomacy', en: 'Table of exchange', fr: 'Table d’échange' },
  attack: { section: 'diplomacy', en: 'Attack at the meeting', fr: 'Attaque au rendez-vous' },
  announcements: { section: 'exchange', en: 'Announcements', fr: 'Annonces' },
  positions: { section: 'exchange', en: 'Pool shares', fr: 'Parts du fonds' },
} as const satisfies Record<string, { section: CodexSectionId; en: string; fr: string }>;

export type HelpTopic = keyof typeof HELP_TOPICS;

/** Where the Codex opens. Without a topic it opens at the top of the chapter. */
export interface CodexTarget {
  section: CodexSectionId;
  topic?: HelpTopic;
}

export const targetFor = (topic: HelpTopic): CodexTarget => ({
  section: HELP_TOPICS[topic].section,
  topic,
});

interface HelpDesk {
  open: (target: CodexTarget) => void;
  /** The topic of the tab in use, read when the player opens the Codex. */
  station: MutableRefObject<HelpTopic | null>;
}

export const HelpContext = createContext<HelpDesk | null>(null);

/** A screen with tabs says which one is in use. The value leaves with the tab. */
export function useStationTopic(topic: HelpTopic | null) {
  const station = useContext(HelpContext)?.station;
  useEffect(() => {
    if (!station || !topic) return;
    station.current = topic;
    return () => {
      if (station.current === topic) station.current = null;
    };
  }, [station, topic]);
}

/** The `?` beside a control. It needs the bridge to open the Codex. */
export function HelpMark({ topic }: { topic: HelpTopic }) {
  const desk = useContext(HelpContext);
  const lang = useLanguage();
  if (!desk) return null;
  const label = `Codex${lang === 'fr' ? ' :' : ':'} ${HELP_TOPICS[topic][lang]}`;
  return (
    <button
      type="button"
      className="ls-help-mark"
      aria-haspopup="dialog"
      aria-label={label}
      title={label}
      data-help={topic}
      onClick={() => desk.open(targetFor(topic))}
    >
      <CircleHelp size={17} aria-hidden />
    </button>
  );
}

/** True inside a block that carries its own `?`: a block keeps one. */
export const BlockHasHelp = createContext(false);

/** The `?` of a title inside a block. The mark of the block speaks for it. */
export function InnerHelpMark({ topic }: { topic: HelpTopic }) {
  return useContext(BlockHasHelp) ? null : <HelpMark topic={topic} />;
}

/** The book opens another of its parts. Given by the Codex to its chapters. */
export const PassageJump = createContext<(topic: HelpTopic) => void>(() => {});

/** A part names the other part that a screen with one `?` leaves out. */
export function PassageLink({ topic }: { topic: HelpTopic }) {
  const jump = useContext(PassageJump);
  const lang = useLanguage();
  return (
    <p className="ls-codex-also">
      <button type="button" className="ls-codex-link" data-passage-link={topic} onClick={() => jump(topic)}>
        {lang === 'fr' ? 'Voir aussi : ' : 'See also: '}{HELP_TOPICS[topic][lang]}
      </button>
    </p>
  );
}

/** The heading a topic leads to. */
export function Passage({
  topic,
  as: Tag = 'h4',
  children,
}: {
  topic: HelpTopic;
  as?: 'h3' | 'h4';
  children?: ReactNode;
}) {
  const lang = useLanguage();
  return (
    <Tag className="ls-codex-passage" data-passage={topic} tabIndex={-1}>
      {children ?? HELP_TOPICS[topic][lang]}
    </Tag>
  );
}
