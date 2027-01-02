/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.55, 14.103, 14.135 | docs/MANUAL_PLAN.md §10.146 */
/** @spec docs/BACKLOG.md#O4-25 | docs/DESIGN_GUIDE.md §10.1.1 | docs/DAT.md §14.151 | docs/MANUAL_PLAN.md §10.130 */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O4-21 | docs/COMBAT.md §29.2 | docs/DESIGN_SYSTEM_APP.md §14.135 | docs/MANUAL_PLAN.md §10.118 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM.md §§6,9 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
import { lineGuide } from '../i18n/lineStops';
import { groundManual } from '../i18n/groundManual';
import { DESCENT, COMBAT, percentSign, RARITY_TIER_INDEX } from '@atg/shared';
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 | docs/MANUAL_PLAN.md §10.110 */
/** @spec docs/BACKLOG.md#O4-22 | docs/COMBAT.md §25 | docs/DESIGN_SYSTEM_APP.md §14.107 | docs/MANUAL_PLAN.md §5/§10.91 | docs/DAT.md §14.91 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md#O4-19 | docs/COMBAT.md §§4, 26 | docs/DESIGN_GUIDE.md §10.1 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 */
/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/DESIGN_SYSTEM_APP.md §5.1/14.43 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
/** @spec docs/BACKLOG.md#O4-16 | docs/COMBAT.md §27 | docs/DESIGN_SYSTEM_APP.md §14.76 | docs/MANUAL_PLAN.md §10.55 | docs/DAT.md §14.56 */
/** @spec docs/BACKLOG.md#O4-14 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DESIGN_SYSTEM_APP.md §14.74 | docs/MANUAL_PLAN.md §10.53 | docs/DAT.md §14.54 */
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @spec docs/BACKLOG.md#O4-13 | docs/COMBAT.md §24 | docs/ANIMATION.md §11 | docs/DAT.md §14.53 | docs/DESIGN_SYSTEM_APP.md §14.73 | docs/MANUAL_PLAN.md §10.52 */
/** @spec docs/BACKLOG.md#O4-12 | docs/COMBAT.md §§4–5/14/23 | docs/DAT.md §14.52 | docs/DESIGN_SYSTEM_APP.md §14.72 | docs/MANUAL_PLAN.md §10.51 */
/** @spec docs/BACKLOG.md#O4-11 | docs/COMBAT.md §22 | docs/ANIMATION.md §10 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.71 | docs/DAT.md §14.50 | docs/MANUAL_PLAN.md §10.50 */
/** @spec docs/BACKLOG.md#O2-35 | docs/FLIGHT.md §27 | docs/FLEET_INSTRUCTIONS.md §11 | docs/DAT.md §14.49 | docs/DESIGN_SYSTEM_APP.md §14.70 | docs/MANUAL_PLAN.md §10.49 */
/** @spec docs/BACKLOG.md#O4-10 | docs/COMBAT.md §21 | docs/DAT.md §14.48 | docs/DESIGN_SYSTEM_APP.md §14.69 | docs/MANUAL_PLAN.md §10.48 */
/** @spec docs/BACKLOG.md#O4-9 | docs/FLEET_INSTRUCTIONS.md §10 | docs/COMBAT.md §20 | docs/DAT.md §14.47 | docs/DESIGN_SYSTEM_APP.md §14.68 | docs/MANUAL_PLAN.md §10.47 */
/** @spec docs/BACKLOG.md#O2-34 | docs/COMBAT.md §19 | docs/FLIGHT.md §26 | docs/DAT.md §14.42 | docs/MANUAL_PLAN.md §10.42 */
/** @spec docs/BACKLOG.md#O4-7 | docs/BACKLOG.md#O4-8 | docs/COMBAT.md §18 | docs/SCHEMA.md §094 | docs/DAT.md §14.41 | docs/DESIGN_SYSTEM_APP.md §14.64 | docs/MANUAL_PLAN.md §10.41 */
/** @spec docs/BACKLOG.md#O4-6 | docs/COMBAT.md §16 | docs/SCHEMA.md §093 | docs/DAT.md §14.39 | docs/DESIGN_SYSTEM_APP.md §14.63 | docs/MANUAL_PLAN.md §10.40 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/// <reference types="vite/client" />
/** @spec docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/BACKLOG.md#O4-2 | docs/COMBAT.md §§2–3,8–9,11 | docs/OVERHAUL.md §O4.2 | docs/DESIGN_SYSTEM_APP.md §14.57 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/MANUAL_PLAN.md §1–§7 | docs/DESIGN_SYSTEM.md §6 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 */
import { asReal } from '../hooks/durations';
import { doctrineText } from '../combat/fleet/tacticsCopy';
import {
  FLEET_REVIEW_MS,
  FLEET_RULES,
  FLEET_TACTICS,
  STRUCTURE_FIRE_HOURS,
  HP_PER_ORE,
  RECOVERY_PER_LEVEL,
  EMERGENCY_HOURS,
  ALL_UNIT_KEYS, AMMO_POWER, AMMUNITION, shotCost, type ResourceId,
} from '@atg/shared';
import { radarGuide } from '../i18n/radarGuide';
import { titleTerm } from '../i18n/catalogue';
import { resourceName } from '../i18n/terms';
import { tonnes } from '../unlock/unlockCopy';
import { Radar } from 'lucide-react';
import type { CodexSection } from './sections';
import { Passage } from './help';
import { useBook } from './language';
import { CODEX_FACTS } from './facts';
import { codexEn } from './strings';
import { routeValue } from '../i18n/issuedNames';

function sizes(record: { s: number; m: number; l: number }) {
  return [record.s, record.m, record.l].join(' / ');
}

export function VehicleFreight() {
  const { c: codexEn } = useBook();
  return <>
    <p>{codexEn.combat.freight(sizes(CODEX_FACTS.combat.vehicles))}</p>
    <p>{codexEn.combat.freightArrival}</p>
    <p className="ls-codex-warn">{codexEn.combat.freightRisk}</p>
  </>;
}

/** What one shot takes, unit by unit, from the rule of the battle. */
function ShotTable() {
  const { c: codexEn, lang, pct } = useBook();
  const good = (key: ResourceId) => resourceName(lang, key).toLowerCase();
  return (
    <details className="ls-codex-exact">
      <summary>{codexEn.exactRuleToggle}</summary>
      <div className="ls-codex-exact__body">
        <p className="ls-codex-caption">{codexEn.combat.ammoShots}</p>
        <ul className="ls-codex-facts">
          {ALL_UNIT_KEYS.map((key) => {
            const cost = shotCost(key, 1), def = AMMUNITION[key];
            return (
              <li className="ls-codex-fact" key={key}>
                <span>{titleTerm(lang, key)}</span>
                <strong>{codexEn.combat.ammoRow(tonnes(cost.ore, lang), good(def.mid), good(def.full),
                  tonnes(cost.other, lang), pct(AMMO_POWER.mid))}</strong>
              </li>
            );
          })}
        </ul>
      </div>
    </details>
  );
}

/** Included in the ownership-gated large-ship chapter only. */
export function OrbitalRefit() {
  const { c: codexEn } = useBook();
  return <p>{codexEn.combat.orbital}</p>;
}

function Rules({ pairs }: { pairs: Array<[string, number | string]> }) {
  const { c: codexEn } = useBook();
  return (
    <details className="ls-codex-exact">
      <summary>{codexEn.exactRuleToggle}</summary>
      <div className="ls-codex-exact__body">
        <p className="ls-codex-caption">{codexEn.combat.sizes}</p>
        <ul className="ls-codex-facts">
          {pairs.map(([label, value]) => (
            <li className="ls-codex-fact" key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}

export function ExpeditionOrders() {
  const { lang } = useBook();
  const fr = lang === 'fr';
  return (
    <details className="ls-codex-exact">
      <summary>
        {fr ? 'Expéditions, renforts et vengeance' : 'Expeditions, reinforcements and vengeance'}
      </summary>
      <div className="ls-codex-exact__body">
        <h4>{fr ? 'Objectif en orbite' : 'Orbital target'}</h4>
        <p>
          {fr
            ? 'Dans Défense, choisissez Surface pendant le survol. Le nom sous le globe indique le monde visé. Revenez à Vaisseaux pour retrouver le contact précédent. Le relief et les nuages donnent un repère visuel. Seuls les relevés des capteurs identifient les bâtiments. Une rediffusion peut conserver un symbole générique pour protéger les positions inconnues.'
            : 'In Defense, select Surface while hovering. The caption beneath the globe identifies the target world. Switch back to Ships to restore the previous contact. Terrain and clouds are visual landmarks. Only sensor readings identify buildings. Replays can retain a generic symbol for undisclosed positions.'}
        </p>
        <h4>{fr ? 'Préparer un départ' : 'Prepare a departure'}</h4>
        <p>
          {fr
            ? 'Depuis Flotte, ouvrez Flottes et expéditions. Sélectionnez une sonde ou un vaisseau indépendant pour partir seul. Pour les faire voler ensemble, choisissez Nouvelle flotte, nommez-la, sélectionnez ses membres et désignez le vaisseau amiral. Si vous perdez le chef, le suivant prend le commandement. Les appareils embarqués restent avec leur transport.'
            : 'Open Fleet, then Fleets and expeditions. Select an independent ship or probe to fly solo. To fly together, choose New fleet, enter a name, add members and designate the flagship. If you lose the leader, the next ship takes command. Embarked craft stay aboard their carrier.'}
        </p>
        <p>
          {fr
            ? 'Sur la carte, le bouton Commander suivi du nom de la flotte ouvre son pupitre. Pour partir seul, retirez le vaisseau dans Modifier la flotte. Un vaisseau qui reste seul dans sa formation garde ses commandes individuelles. Arrêtez les programmes individuels avant de grouper des vaisseaux. Une étape déjà payée se poursuit même après un arrêt ou une séparation.'
            : 'On the chart, Command followed by the fleet name opens that formation. For a solo flight, release the ship in Edit fleet. A one-ship fleet retains individual controls. Stop individual programmes before grouping ships. A paid leg continues after stopping a programme or releasing a ship.'}
        </p>
        <p>
          {fr
            ? 'Rassemblez les vaisseaux au même endroit. Chacun doit avoir son équipage, ses vivres et son carburant. Le plus lent donne l’allure. Choisissez une orbite ou un point puis Vérifier le départ. Si un vaisseau bloque le départ, équipez-le ou détachez-le dans Modifier la flotte. Une séparation ne rembourse aucun trajet.'
            : 'Gather your ships at one point. Each needs its own crew, stores and fuel. The slowest sets the pace. Select an orbit or a point and choose Review departure. If a ship blocks departure, supply it or detach it in Edit fleet. Splitting never refunds travel.'}
        </p>
        <p>
          {fr
            ? 'Contrôlez la dépense et le solde de chaque coque. Le visa ne réserve rien. Si le port produit du carburant entre-temps, la part supplémentaire reste à quai. Il expire au bout de '
            : 'Check the cost and remaining fuel of each ship. A review reserves nothing. Extra fuel produced meanwhile stays at the port. Approval expires after '}
          {asReal(FLEET_REVIEW_MS, lang)}
          {fr
            ? '. Seul le dernier visa est valable, une fois. Si les conditions changent, vérifiez de nouveau avant d’envoyer la flotte.'
            : '. Only the latest review can be used, once. If conditions change, review again before dispatching.'}
        </p>
        <p>{lineGuide[lang].formation}</p>
        <p>{lineGuide[lang].reports}</p>
        <h4>{fr ? 'Rejoindre une bataille' : 'Join a battle'}</h4>
        <p>
          {fr
            ? 'Dans Défense, ouvrez Combats puis Envoyer des renforts, ou choisissez le combat comme destination depuis la flotte. Comparez l’arrivée à la prochaine salve. En cas d’égalité, la salve part avant l’entrée des renforts. Le tour indiqué donne le premier passage possible. À attente égale, les tireurs déjà sur place passent en premier. S’ils sont hors de combat ou de portée, le suivant peut tirer. Chaque flotte conserve son identité et ses réserves. Les nouveaux venus attendent leur tour dans le même camp. Si la bataille est finie, ils attendent au point prévu sans attaquer.'
            : 'In Defense, open Battles and choose Reinforce, or select the battle from your fleet. Compare arrival with the next volley. On a tie, the volley resolves first. The turn shown is the earliest possible entry. Where waiting times match, earlier arrivals have priority. If disabled or out of range they yield the slot. Each fleet keeps its name and supplies. Reinforcements join their side’s rotation. If the battle is over, they wait at the planned point without attacking.'}
        </p>
        <p>
          {fr
            ? 'Au-dessus d’une planète, vaisseaux de défense et batteries au sol partagent le tour du défenseur. Un seul tireur par camp agit, les deux tirs sont simultanés. Rejoindre l’orbite ne débarque aucun véhicule.'
            : 'Above a planet, defending ships share the defensive turn with ground batteries. One unit per side fires and both shots resolve together. Reaching orbit never deploys vehicles.'}
        </p>
        <h4>{fr ? 'Retrouver un agresseur' : 'Track an attacker'}</h4>
        <p>
          {fr
            ? 'Ouvrez Signaux. Le registre conserve le nom des vaisseaux vus à l’attaque, même après un changement de nom ou de flotte. Un changement de propriétaire met fin à la poursuite. Les autres vaisseaux du même souverain ne sont pas marqués. Le registre ne donne aucune position.'
            : 'Open Signals. The register keeps the names of ships seen attacking, even if they change names or fleets. A change of owner ends pursuit. Other ships of that sovereign receive no mark. The register supplies no positions.'}
        </p>
        <p>
          {fr
            ? 'Sous radar, choisissez Vengeance sur le contact hostile. Fixez la distance que vous acceptez de parcourir en plus du premier trajet et le carburant à garder par vaisseau. À portée, l’ordre autorise le combat si les protections le permettent. Le radar embarqué peut prendre le relais des planètes. La chasse désigne une coque précise. Si elle disparaît, l’ordre ne passe pas à son voisin. Une rupture de contact termine la chasse, même si la cible réapparaît. Son marqueur revient. À vous de relancer la poursuite.'
            : 'With radar contact, choose Vengeance on the marked ship. Set how far to chase beyond the initial leg and how much fuel to keep per ship. Within range this order authorizes engagement subject to protections. Ship radar can take over from planetary scanners. The hunt names one ship. If it disappears this order cannot pick a substitute. Losing contact ends the hunt. When radar picks up the ship again, its mark returns. Issue a new order to pursue.'}
        </p>
        <p>
          {fr
            ? 'La marge radar indique combien de parsecs séparent le contact de la limite du radar embarqué affiché. Si plusieurs coques le voient, le poste indique celle qui conserve le plus de marge. Le point ambré est l’écho vu par cette coque. La mention « Planète et vaisseau » indique un second moyen de détection. Pour affiner la poursuite et la réserve, faites glisser les curseurs ou utilisez les flèches.'
            : 'Radar margin is the distance in parsecs from the contact to the edge of the indicated ship’s radar. If several ships detect the contact, the one with the largest margin is shown. The amber mark is its measured echo. Planet and ship means that a planetary scanner also sees it. Drag the sliders or use the arrow keys to fine-tune distance and fuel.'}
        </p>
        <p>
          {fr
            ? 'Pour renoncer en vol, choisissez Arrêter après cette étape dans Signaux. Le dernier trajet engagé reste payé. La flotte termine cette étape sans poursuivre. Si la chasse aboutit, Suivre le combat affiche la bataille tant que vous y participez.'
            : 'To call off a hunt in flight, choose Stop after this leg in Signals. The current leg stays paid. The fleet completes that leg without pursuing. After a successful hunt, Follow battle shows the engagement while you participate.'}
        </p>
      </div>
    </details>
  );
}

export function FleetCommands() {
  const { lang } = useBook();
  const fr = lang === 'fr';
  const actions = doctrineText(fr);
  return (
    <>
      <h3>{fr ? 'Engager une formation' : 'Committing a formation'}</h3>
      <p>
        {fr
          ? 'Dans Défense, choisissez un de vos vaisseaux et la cible. « Groupe local » permet de lancer le tireur seul ou de choisir ses équipiers. Sélectionnez le nom de la formation pour engager tous ses combattants. Le panneau distingue les tireurs des soutiens qui restent en retrait. Un seul chasseur indisponible bloque cet ordre. Pour un raid, chacun doit survoler le même monde. Si le bâtiment choisi disparaît, désignez une nouvelle cible ou choisissez explicitement de renoncer au tir précis.'
          : 'In Defense, select a ship and a target. Use Local group to send one gunship or pick its companions. Select the formation by name to commit all its fighting ships. Check the shooters and the support ships staying back. One unavailable fighter blocks the order. For a raid, all of the fighters must be over the same world. If your chosen building disappears, pick a new objective or explicitly clear the precision target.'}
      </p>
      <p>
        {fr
          ? 'Si l’un de vos vaisseaux est attaqué, les combattants de sa formation présents à ses côtés peuvent le défendre. Il faut pouvoir riposter et atteindre l’agresseur. Les consignes de retenue restent prioritaires. En duel, sélectionnez un participant puis « Replier » suivi du nom de la formation. Vérifiez qui peut partir, qui est immobilisé et qui se replie déjà. Chacun doit encore rompre le contact. Un moteur touché peut retarder la fuite. Le repli individuel reste possible.'
          : 'When one ship comes under attack, fighters in its formation at that location can defend it. They need permission to retaliate and a target in range. Hold fire still applies. In a duel, select a participant and choose Withdraw followed by its formation name. Check who can leave, who is immobilized and who is already leaving. Each ship still has to break contact. Engine hits can delay escape. You can also withdraw one ship at a time.'}
      </p>
      <h3>{fr ? 'Suivre un combat et donner un ordre' : 'Watching a battle and giving orders'}</h3>
      <p>
        {fr
          ? 'Ouvrez Défense puis Combats. Chaque fréquence correspond à un engagement en cours qui mobilise au moins un de vos vaisseaux ou une défense à laquelle vous participez. Une sonde isolée ou un cargo sans armes y figure aussi. Sélectionnez une fréquence pour changer de théâtre. Les autres combats continuent. Si un ordre direct arrive à la clôture du tour, attendez la résolution de la salve et examinez le combat avant de le renouveler.'
          : 'Open Defense and choose Battles. Each channel follows a live engagement involving your ships or a defense you take part in. A lone probe or unarmed freighter counts. Switch channels to change theaters. All other battles continue. If a direct order reaches the turn boundary, wait for the volley to resolve and reassess the battle before trying again.'}
      </p>
      <p>
        {fr
          ? 'En duel de flottes, un seul tireur par camp entre en action. Les deux tirs partent ensemble. La priorité revient aux coques aptes qui attendent depuis le plus longtemps. Une nouvelle arrivée prend son tour dans la file. Un vaisseau désarmé peut se replier. Les dégâts reçus ne suppriment jamais un tir déjà engagé.'
          : 'In a fleet duel, one ship per side fires. Both shots resolve together. Eligible ships that have waited longest go first. New arrivals join the rotation. An unarmed ship can withdraw. Incoming damage cannot cancel a committed shot.'}
      </p>
      <p>
        {fr
          ? 'Choisissez le tireur signalé, une cible visible à portée et une manœuvre. Transmettez avant la prochaine salve. « Remplacer » corrige le même ordre sans repousser le tir. L’ordre ne vaut que pour ce tour. Cochez « Mémoriser » pour conserver la manœuvre à bord. La cible désignée reste ponctuelle.'
          : 'Select the marked firing ship, a visible target in range and a maneuver. Transmit before the next volley. Replace revises the same order without delaying the shot. An order applies to that turn only. Choose Keep tactic to retain the maneuver aboard that ship. A chosen target always expires with the turn.'}
      </p>
      <details className="ls-codex-exact">
        <summary>{fr ? 'Manœuvres, postes et puissance de tir' : 'Maneuvers, crew and firepower'}</summary>
        <div className="ls-codex-exact__body">
          <p>
            {fr
              ? 'La part indiquée s’applique à chaque cible avant blindage. Le tir ventilé et la perforation exigent un répartiteur de salve. Les manœuvres du pilote exigent une coque mobile. Les tirs ciblés n’ouvrent aucun accès au manifeste adverse.'
              : 'Each fraction applies per target before armor. Fan fire and piercing require a salvo router. Pilot maneuvers require a mobile ship. Targeted fire grants no access to the opposing manifest.'}
          </p>
          {FLEET_TACTICS.map((k) => {
            const [label, crew, detail] = actions[k];
            return (
              <p key={k}>
                <strong>
                  {label} · {crew} · {routeValue(FLEET_RULES.fireShare[k] * 100, lang)}{percentSign(lang)}
                </strong>
                <br />
                {detail}
              </p>
            );
          })}
          <p>
            {fr
              ? 'Une réparation utilise d’abord l’acier disponible avec l’outil adapté, puis une cassette installée à défaut. Elle précède les impacts du tour. Les colis scellés restent à l’abri des tirs sur la soute. Après un tir sur les moteurs, la cible peut tenter de fuir au tour suivant.'
              : 'Repairs use loose steel with suitable tools first, then an installed cassette if needed. Repairs precede incoming hits. A hold shot leaves sealed parcels intact. After an engine hit, the target may try to escape again next turn.'}
          </p>
        </div>
      </details>
      <p>
        {fr
          ? 'Si vous partez, les consignes restent actives. Si le tireur perd son équipement ou son spécialiste, il revient au tir ordinaire lorsqu’il est autorisé. Une cible perdue laisse la place à sa priorité habituelle. Revoir une salve montre les contacts de cet instant. La relecture ne relance aucun tir. Les combats terminés passent dans Rapports.'
          : 'Standing orders remain active when you leave. Without its gear or specialist, a ship falls back to ordinary fire where permitted. A lost target gives way to the usual priority. Replay shows contacts as recorded at the time and never fires again. Find completed battles in Reports.'}
      </p>
    </>
  );
}

export function FleetExercise() {
  const { lang } = useBook();
  if (!import.meta.env.DEV) return null;
  const fr = lang === 'fr';
  return (
    <details className="ls-codex-exact">
      <summary>{fr ? 'Simulateur de combat de flottes' : 'Fleet combat simulator'}</summary>
      <p>
        {fr
          ? 'Essayez le convoi, l’essaim ou le duel sur des vaisseaux fictifs. Sélectionnez une coque, puis la cible et la manœuvre du prochain tireur. Choisissez « Mémoriser » pour changer la consigne de cette coque et « Laisser agir » pour confier la suite à vos équipages. Chaque camp engage un seul tireur par tour. Les salves sont simultanées.'
          : 'Try the convoy, swarm or duel with fictional ships. Select a hull, then the target and maneuver for the next shooter. Use “Make permanent” to change that hull’s standing order. Choose “Leave to crew” to let the crew act on its own. Each side fires one unit per turn. Both shots resolve together.'}
      </p>
      <p>
        {fr
          ? 'Dans la scène, tournez avec Q et E, inclinez avec les touches de page et recentrez avec 0. Sous la scène, les numéros rejouent les tours. L’exercice s’ouvre dans un nouvel onglet et ne touche pas à votre carrière.'
          : 'In the field, rotate with Q and E, tilt with the page keys and recenter with 0. The numbers below replay past turns. The exercise opens in a new tab and leaves your career untouched.'}
      </p>
      <a href={'/studies/fleet/?lang=' + (fr ? 'fr' : 'en')} target="_blank" rel="noopener noreferrer">
        {fr ? 'Ouvrir l’exercice de flotte' : 'Open the fleet exercise'}
      </a>
    </details>
  );
}

export function LandingExercise() {
  const { lang } = useBook();
  if (!import.meta.env.DEV) return null;
  const fr = lang === 'fr';
  return (
    <details className="ls-codex-exact">
      <summary>{fr ? 'Exercice de débarquement' : 'Landing exercise'}</summary>
      <p>{fr
        ? 'À Mira 07, comparez les portées sur quatre vues du même terrain. Cet exercice reprend les anciennes règles. En carrière, la descente sous le feu se prépare. Le levier permet de regarder le terrain même quand votre transport ne peut pas y accéder.'
        : 'On Mira 07, compare weapon reach in four views of one landing site. This exercise uses the old rules. In your career, prepare for descent under fire. The lever lets you inspect the ground even when your shuttle cannot reach it.'}</p>
      <p>{fr
        ? 'Dans la variante expérimentale, le canon peut tirer en orbite et le char peut contester la descente. Visez le canon en premier ou protégez le transport. Après un posé réussi, sécurisez le périmètre, neutralisez le relais ou abritez les habitants. Une escouade ordinaire suffit. La lieutenante Mara prépare la première étape en vol et réduit l’exposition des soldats.'
        : 'In the experimental variant, the cannon can fire into orbit and the tank can contest the descent. Target the cannon first or protect the shuttle. Once safely down, secure the perimeter, disable the relay or shelter the residents. A regular squad can complete any of the three. Lieutenant Mara prepares the first step in flight to reduce exposure on the ground.'}</p>
      <p>{fr
        ? 'Le journal conserve les tirs simultanés du passage en cours. Les altitudes et les dégâts illustrent ce scénario fictif. L’exercice s’ouvre dans un nouvel onglet et ne modifie ni la colonie ni votre carrière.'
        : 'The log shows simultaneous shots in your current run. Altitudes and damage illustrate this fictional scenario. The exercise opens in a new tab and leaves your colony and career untouched.'}</p>
      <a href={'/studies/descent/?lang=' + lang} target="_blank" rel="noopener noreferrer">
        {fr ? 'Ouvrir l’exercice de débarquement' : 'Open the landing exercise'}
      </a>
    </details>
  );
}

export function SurfaceApproach() {
  const { lang } = useBook();
  const fr = lang === 'fr';
  const { bandPc, occupationHours } = CODEX_FACTS.combat.rules;
  return (
    <details className="ls-codex-exact">
      <summary>{fr ? 'Du survol à l’occupation' : 'From hover to occupation'}</summary>
      <h4>{fr ? 'Approcher la colonie' : 'Approach the colony'}</h4>
      <p>
        {fr
          ? 'Envoyez votre flotte vers la planète. Un intercepteur peut engager un duel en chemin. Une coque déjà au combat doit d’abord s’en dégager. À l’arrivée, restez en survol. Vous pouvez engager les chasseurs en premier ou risquer un raid sous leur feu. Aucun véhicule ne débarque automatiquement.'
          : 'Send your fleet to the planet. An interceptor can engage you on approach. A ship already in a duel has to break contact first. Stay in hover on arrival. You can engage enemy ships first or risk a raid under their fire. No vehicle deploys automatically.'}
      </p>
      <h4>{fr ? 'Si la garnison ouvre le feu' : 'If the garrison opens fire'}</h4>
      <p>
        {fr
          ? 'Dans Garnison, le défenseur peut ordonner un tir. Les consignes « Inconnus » et « Tous » permettent aussi de tirer sur les visiteurs à portée. « Riposte » attend une attaque. Un visiteur en survol autorisé à riposter peut frapper les défenses, sans poursuivre le tir sur les bâtiments.'
          : 'The defender can order a shot in Garrison. Unknowns and Everyone also allow automatic fire at qualifying visitors in range. Return fire waits for an attack. A hovering visitor with permission to fire back can hit defenders. This response never extends to buildings.'}
      </p>
      <p>
        {fr
          ? `Les tourelles tirent sur les vaisseaux en survol. Le canon orbital fait de même jusqu’à ${routeValue(bandPc, 'fr')} pc inclus. Les chars antiaériens et polyvalents peuvent aussi frapper au sol et pendant un atterrissage forcé. Un char terrestre protège les bâtiments, mais ne peut tirer que sur une cible posée ou en train d’atterrir.`
          : `Turrets fire on hovering ships. Orbital cannons can do so within ${routeValue(bandPc, 'en')} pc, including the boundary. Anti-air and combined tanks can also hit landed and force-landing ships. Ground tanks shield buildings but can only shoot targets on the ground or landing.`}
      </p>
      <h4>{fr ? 'Si vous donnez l’ordre de bombarder' : 'If you order a surface strike'}</h4>
      <p>
        {fr
          ? 'Dans Défense, ouvrez Contacts, sélectionnez un vaisseau en survol, puis Surface. Désignez un bâtiment si vos renseignements le permettent et choisissez vos tireurs. « Bombarder » engage le groupe sans repli. Sans bâtiment désigné, le raid s’arrête à la chute des défenses alimentées. En leur absence, il vise un seul bâtiment exposé.'
          : 'In Defense, open Contacts, choose a hovering ship and select Surface. Pick a building if your intel allows and choose your shooters. Strike surface commits the group without withdrawal. Without a named building the raid ends when powered defenses fall. If none are present, it targets just one exposed building.'}
      </p>
      <p>
        {fr
          ? 'Exemple — Vous visez une raffinerie défendue par un chasseur et une tourelle. Votre vaisseau tire sur la tourelle. Un seul des deux défenseurs tire en même temps. Si la tourelle est détruite à son tour de tir, son projectile part quand même. Votre prochain tir peut alors atteindre la raffinerie, même si le chasseur est encore là.'
          : 'Example — You target a refinery guarded by a fighter and a turret. You shoot at the turret. Only one of the two defenders fires at the same time. A turret destroyed on its firing turn still gets its shot. Your next shot can reach the refinery even if the fighter remains.'}
      </p>
      <h4>{fr?'Lire le champ de bataille':'Read the battlefield'}</h4>
      <p>
       {fr
         ? 'Dans la colonie, sélectionnez un repère de garnison en bordure des parcelles. Au clavier, utilisez Tab, passez d’un poste à l’autre avec les flèches et validez avec Entrée. La fiche de la défense s’ouvre. Le nom du repère indique l’unité, son niveau et si elle est alimentée. Un repère ambré signale une unité hors ligne. Une défense n’occupe aucune parcelle. Si un toit la cache, tournez la vue. Sans vidéo de surface, le radar de surface liste les mêmes repères avant les parcelles et ouvre la même fiche. Pendant le combat, le relief, les parcelles et les postes du plan local correspondent au constructeur. Le décompte des bâtiments exclut les armes.'
         : 'Select a perimeter garrison marker in your colony to inspect that defense. With the keyboard, use Tab, move between posts with the arrows and press Enter. The marker’s name gives the unit, its level and whether it is powered. An amber marker means the unit is offline. A defense uses no building plot. If a roof hides it, turn the view. With surface video offline, Surface radar lists the same markers ahead of the plots and opens the same station. In combat, the local plan shows the same terrain, plots and posts as the builder. The building count excludes weapons.'}
      </p>
      <p>
       {fr
         ? 'En survol, un relevé estimé montre les bâtiments reconnus par vos instruments, à des emplacements approximatifs. « Bâtiments masqués » signifie que vous ne pouvez pas les distinguer. Le silence des capteurs ne garantit pas une zone vide. Dans le direct et la relecture, G repère le secteur de tir de la planète. Il ne révèle ni le nombre ni la position des défenses ennemies.'
         : 'In hover, Estimated layout shows the buildings recognized by your instruments in approximate positions. Buildings masked means your instruments cannot resolve them. A silent sector may still be inhabited. Both live and in replay, G marks the planetary firing area. It reveals neither how many enemy defenses there are nor their locations.'}
      </p>
      <p>
       {fr
         ? 'Chaque portée a son champ de bataille. En orbite, les vaisseaux se battent au-dessus de la courbe du monde. Loin de tout monde, un duel garde sa vue stellaire. En survol, la vue montre toute la colonie de haut et les vaisseaux restent de part et d’autre des toits. Dans la zone d’atterrissage, la vue descend près des appareils posés ou en train de se poser. Le nom du champ figure en bas à gauche du moniteur.'
         : 'Each range has its own battlefield. In orbit, ships fight above the curve of the world. Far from any world, a duel keeps its starfield. In hover, the view shows the whole colony from above and ships keep to either side of the roofs. In the landing zone, the view comes down close to craft that have landed or are landing. The name of the field is at the bottom left of the monitor.'}
      </p>
      <p>
       {fr
         ? 'Un champ montre seulement les unités qui se battent à cette portée. Une arme qui ne peut pas y tirer laisse son emplacement vide. Une unité d’un autre champ reste dans la liste, avec le nom de ce champ. Sélectionnez l’une des vôtres pour voir le sien. La vue change, pas le combat : les règles, les cibles et l’heure du prochain tir restent les mêmes.'
         : 'A field shows only the units that fight at that range. A weapon that cannot fire there leaves an empty emplacement. A unit of another field stays in the list with the name of that field. Select one of yours to see its field. The view changes, the battle does not: rules, targets and the time of the next shot stay the same.'}
      </p>
      <p>
       {fr
         ? 'Choisissez « Agrandir le moniteur » pour inspecter les tirs. Glissez pour pivoter, utilisez les flèches pour déplacer la vue et 0 pour recentrer. Échap vous ramène aux commandes. « Fixe » suspend les animations automatiques. Le prochain tir garde son échéance.'
         : 'Choose Enlarge monitor to inspect the exchange. Drag to turn, use the arrows to pan and 0 to center. Escape returns to commands. Still stops automatic motion. The next shot is still due at the same time.'}
      </p>
      <h4>{fr ? 'Pour garder la colonie' : 'To keep the colony'}</h4>
      <p>
        {fr
          ? `Sur un monde conquérable, écartez aussi les défenseurs orbitaux. Une fois les combats terminés, avec l’autorité militaire et un vaisseau de combat moyen, choisissez « Atterrissage forcé ». Tenez ${occupationHours} heures de jeu sans interruption. Vous pouvez préserver les bâtiments.`
          : `On an eligible world, clear orbital defenders too. Once fighting ends, use your military authority and a medium combat ship to order Force landing. Hold for ${occupationHours} uninterrupted game hours. You can leave the buildings intact.`}
      </p>
    </details>
  );
}

export function CombatBody() {
  const {
    c: { combat: c, purpose },
    pct,
    lang,
  } = useBook();
  const fr = lang === 'fr';
  const f = CODEX_FACTS.combat;
  const r = f.rules;
  return (
    <>
      <p>{c.lead}</p>
      <p>{c.contacts}</p>
      <Passage topic="watch" />
      <p>{radarGuide[lang].levels}</p>
      <p>{radarGuide[lang].groups}</p>
      <p>{radarGuide[lang].entries}</p>
      <p>{radarGuide[lang].silence}</p>
      <p>{purpose}</p>
      <p>{c.theater}</p>
      <ExpeditionOrders />
      <SurfaceApproach />
      <FleetCommands />
      <FleetExercise />
      <LandingExercise />
      <p>{c.sight(CODEX_FACTS.attribution.level)}</p>
      <p>{c.shield}</p>
      <p className="ls-codex-warn">{c.forfeiture}</p>
      <p>{c.protectedSites}</p>
      <p>{c.sanctuary}</p>
      <Rules
        pairs={[
          [c.age, c.pocket(r.shieldPc, r.shieldDays)],
          [c.quota, c.tons(r.receiptLimitT)],
          [c.binding, r.starterBindDays],
          [c.grace, f.graceDays],
        ]}
      />
      <h3>{c.watch}</h3>
      <p>{c.policies}</p>
      <p>{c.priority}</p>
      <p>{c.attack}</p>
      <p>{c.replay}</p>
      <p>{c.escape}</p>
      <p className="ls-codex-warn">{c.loss}</p>
      <Rules
        pairs={[
          [c.crew, sizes(f.minimumCrew)],
          [c.batteryCount, f.batteries.join(' / ')],
          [c.room, c.parsecs(r.baseRadiusPc)],
          [c.optics, f.sensors.rangeMult.map(c.timesLabel).join(' / ')],
          [c.accuracy, f.sensors.accuracyMult.map(c.timesLabel).join(' / ')],
          [c.unsupported, pct(r.unsupportedFighter)],
          [c.stations, c.parsecs(r.stationRadiiPc.join(' / '))],
          [c.armor, pct(r.armorMitigation)],
          [c.shot, c.damage],
          [c.pulse, r.roundSeconds],
          [c.defender, c.escapeFormula(r.escapeRatio, r.escapeCap)],
          [c.lock, r.initiatorLock],
          [c.afloat, pct(r.cargoSurvival)],
          [c.wreck, pct(r.salvageFraction)],
        ]}
      />
      <Passage topic="units" as="h3">{c.units}</Passage>
      <p>{c.district}</p>
      <p>{c.deployment}</p>
      <VehicleFreight />
      <p>{c.targets}</p>
      <p>{c.guests}</p>
      <p className="ls-codex-warn">{c.siege}</p>
      <p>{c.siteDamage(STRUCTURE_FIRE_HOURS)}</p>
      <p>{c.repair(HP_PER_ORE, RECOVERY_PER_LEVEL, EMERGENCY_HOURS)}</p>
      <Rules
        pairs={[
          [c.base, f.garrisonPerTile],
          [c.extra, pct(r.districtSlotsPerLevel)],
          [c.charges, f.slotUse.join(' / ')],
          [c.times, f.buildHours.join(' / ')],
          [c.scale, f.unitScale.map(c.timesLabel).join(' / ')],
          [c.teams, f.simultaneous],
          [c.buffer, sizes(f.reserve)],
          [c.wait, c.gameHours(f.deploymentHours)],
          [c.fast, sizes(f.warehouseMinutes)],
          [c.upkeep, typeof f.service === 'number' ? routeValue(f.service, lang) : f.service],
          [c.detention, c.gameHours(r.impoundHours)],
        ]}
      />
      <h4>{c.ammoTitle}</h4>
      <p>{c.ammo(pct(AMMO_POWER.base), pct(AMMO_POWER.mid))}</p>
      <ShotTable />
      <p>{c.ammoRead}</p>
      <h3>{c.holds}</h3>
      <p>{c.board}</p>
      <p>{c.conquest}</p>
      <h4>{fr ? 'Descente sous le feu' : 'Descent under fire'}</h4>
      <p>{fr
        ? `L’ordre déclare la guerre. Les tirs restent inconnus. Sans préparation, une défense active vous fait rebrousser chemin. Un blindage de niveau ${DESCENT.armour} ou plus protège la coque et réduit les dégâts de ${pct(DESCENT.shield)}. Autre option : dans les ${DESCENT.coverRounds} dernières manches, détruisez une défense ou faites tirer la garnison sur une autre de vos coques lors d’une attaque ici. Cette diversion remplace la réduction et évite le tir en survol.`
        : `The order declares war. Incoming fire is unknown. An active defence turns back an unprepared ship. Level ${DESCENT.armour} armour or better shields the hull for ${pct(DESCENT.shield)} less damage. Alternatively, in the last ${DESCENT.coverRounds} rounds, destroy a defence or draw fire with another of your ships in a raid here. That diversion replaces the reduction and skips hover fire.`}</p>
      <p>{fr
        ? `Au plus un tir par manche de ${COMBAT.roundSeconds} secondes de jeu : survol puis ${DESCENT.bands.length - 1} manches de descente. Le dernier tir perd ${pct(DESCENT.finalProtection)} de sa puissance. Le meilleur pilote en survol et le meilleur scientifique en descente évitent chacun jusqu’à ${pct(DESCENT.savingPerGrade * RARITY_TIER_INDEX.legendary)} des dégâts de leur phase. Aucun n’est requis. ${c.descentLoss} Se poser ne suffit pas pour conquérir.`
        : `At most one shot every ${COMBAT.roundSeconds} game seconds: hover, then ${DESCENT.bands.length - 1} descent rounds. The last shot loses ${pct(DESCENT.finalProtection)} of its power. The best pilot in hover and scientist on descent each save up to ${pct(DESCENT.savingPerGrade * RARITY_TIER_INDEX.legendary)} of damage in their phase. Neither is required. ${c.descentLoss} Landing alone does not win the world.`}</p>
      <Passage topic="ground"/>
      {groundManual(lang).map(([label,body]) => <p key={label}><strong>{label}</strong> · {body}</p>)}
      <p>{c.transfer}</p>
      <Rules
        pairs={[
          [c.takeover, c.hold(r.boardingPc, r.boardingHours)],
          [c.duration, c.gameHours(r.occupationHours)],
          [c.pillage, pct(r.plunderFraction)],
        ]}
      />
    </>
  );
}

export const combatChapter: CodexSection = {
  id: 'combat',
  translated: true,
  title: codexEn.combat.title,
  icon: <Radar size={16} aria-hidden />,
  Body: CombatBody,
};
