/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/// <reference types="vite/client" />
/** @spec docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/BACKLOG.md#O4-2 | docs/COMBAT.md §§2–3,8–9,11 | docs/OVERHAUL.md §O4.2 | docs/DESIGN_SYSTEM_APP.md §14.57 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/MANUAL_PLAN.md §1–§7 | docs/DESIGN_SYSTEM.md §6 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 */
import { doctrineText } from '../combat/fleet/tacticsCopy';
import {
  FLEET_RULES,
  FLEET_TACTICS,
  STRUCTURE_FIRE_HOURS,
  HP_PER_ORE,
  RECOVERY_PER_LEVEL,
  EMERGENCY_HOURS,
} from '@atg/shared';
import { Radar } from 'lucide-react';
import type { CodexSection } from './sections';
import { useBook } from './language';
import { CODEX_FACTS } from './facts';
import { codexEn } from './strings';

function sizes(record: { s: number; m: number; l: number }) {
  return [record.s, record.m, record.l].join(' / ');
}

export function VehicleFreight() {
  const { c: codexEn } = useBook();
  return <p>{codexEn.combat.freight(sizes(CODEX_FACTS.combat.vehicles))}</p>;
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

export function FleetCommands() {
  const { lang } = useBook();
  const fr = lang === 'fr';
  const actions = doctrineText(fr);
  return (
    <>
      <h3>{fr ? 'Suivre un combat et donner un ordre' : 'Watching a battle and giving orders'}</h3>
      <p>
        {fr
          ? 'Ouvrez Défense puis Combats. Chaque fréquence correspond à un engagement en cours qui mobilise au moins un de vos vaisseaux ou une défense à laquelle vous participez. Une sonde isolée ou un cargo sans armes y figure aussi. Sélectionnez une fréquence pour changer de théâtre. Les autres combats continuent.'
          : 'Open Defense and choose Battles. Each channel follows a live engagement involving your ships or a defense you take part in. A lone probe or unarmed freighter counts. Switch channels to change theaters. All other battles continue.'}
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
                  {label} · {crew} · {FLEET_RULES.fireShare[k] * 100} %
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

export function CombatBody() {
  const {
    c: { combat: c },
    pct,
  } = useBook();
  const f = CODEX_FACTS.combat;
  const r = f.rules;
  return (
    <>
      <p>{c.lead}</p>
      <p>{c.contacts}</p>
      <p>{c.theater}</p>
      <FleetCommands />
      <FleetExercise />
      <p>{c.sight}</p>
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
          [c.wreck, pct(r.salvageFraction)],
        ]}
      />
      <h3>{c.units}</h3>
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
          [c.upkeep, f.service],
          [c.detention, c.gameHours(r.impoundHours)],
        ]}
      />
      <h3>{c.holds}</h3>
      <p>{c.board}</p>
      <p>{c.conquest}</p>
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
