/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/DAT.md §14.34 | docs/DESIGN_SYSTEM_APP.md §14.58 | docs/MANUAL_PLAN.md §10.35 */
import { FLEET_RULES, type FleetTactic, type TacticBlock } from '@atg/shared';
import { routeValue } from '../../i18n/issuedNames';

export type DoctrineText = Record<FleetTactic, [string, string, string]>;
export function doctrineText(fr: boolean): DoctrineText {
  const { repairSteelT, repairHp, breachT, spreadTargets } = FLEET_RULES;
  return fr
    ? {
        battery: ['Batterie', 'Équipage', 'Concentre le tir sur la cible choisie.'],
        interpose: ['Bouclier', 'Pilote', 'Seule cette coque pourra être visée si elle est à portée.'],
        escort: ['Couverture', 'Pilote', 'S’interpose si le tir adverse vise un transport.'],
        evade: ['Évitement', 'Pilote', 'Réduit de moitié les dégâts reçus ce tour.'],
        spread: [
          'Tir ventilé',
          'Soldat',
          'Touche jusqu’à ' + spreadTargets + ' coques distinctes. Les parts inutilisées sont perdues.',
        ],
        drive: [
          'Moteurs',
          'Soldat',
          'Retarde la fuite d’un tour. Le prochain essai de fuite reste possible.',
        ],
        guns: ['Armement', 'Soldat', 'Divise par deux la puissance du prochain tir adverse.'],
        sensors: ['Capteurs', 'Ingénieur', 'La cible perd sa visée et sa manœuvre au prochain tir.'],
        breach: ['Soute', 'Soldat', 'Éjecte jusqu’à ' + routeValue(breachT, 'fr') + ' T de fret libre si la cible survit.'],
        patch: [
          'Réparation',
          'Ingénieur',
          'Restaure jusqu’à ' +
            repairHp +
            ' points de coque avec ' +
            routeValue(repairSteelT, 'fr') +
            ' T d’acier léger et un atelier ou un nécessaire, ou une cassette.',
        ],
        pierce: [
          'Perforation',
          'Ingénieur',
          'Traverse le blindage. Le pilote adverse peut encore esquiver.',
        ],
        transports: ['Chasse au fret', 'Équipage', 'Vise en priorité les transports à portée.'],
      }
    : {
        battery: ['Battery', 'Crew', 'Concentrate fire on the chosen target.'],
        interpose: ['Shield', 'Pilot', 'Force the opponent to target only this hull if in range.'],
        escort: ['Cover', 'Pilot', 'Interpose if an enemy shot would hit a transport.'],
        evade: ['Evasion', 'Pilot', 'Halve incoming damage this turn.'],
        spread: [
          'Fan fire',
          'Soldier',
          'Hit up to ' + spreadTargets + ' separate targets. Unused portions are lost.',
        ],
        drive: ['Engines', 'Soldier', 'Delay escape for one turn. The next escape attempt can succeed.'],
        guns: ['Weapons', 'Soldier', 'Halve the power of the target’s next shot.'],
        sensors: ['Sensors', 'Engineer', 'The target loses focus and its maneuver on the next shot.'],
        breach: [
          'Hold',
          'Soldier',
          'Spill up to ' + routeValue(breachT, 'en') + ' T of loose freight if the target survives.',
        ],
        patch: [
          'Field repair',
          'Engineer',
          'Restore up to ' +
            repairHp +
            ' hull points with ' +
            routeValue(repairSteelT, 'en') +
            ' T of light steel and a bay or kit, or one cassette.',
        ],
        pierce: ['Piercing', 'Engineer', 'Bypass armor. The opposing pilot can still evade.'],
        transports: ['Hunt freight', 'Crew', 'Favor transports within range.'],
      };
}
export function reasonText(fr: boolean): Record<TacticBlock, string> {
  return fr
    ? {
        pilot: 'Pilote requis',
        engineer: 'Ingénieur requis',
        soldier: 'Soldat requis',
        mobile: 'Propulsion requise',
        router: 'Répartiteur de salve requis',
        intact: 'Coque intacte',
        parts: 'Pièces de réparation requises',
      }
    : {
        pilot: 'Pilot needed',
        engineer: 'Engineer needed',
        soldier: 'Soldier needed',
        mobile: 'Propulsion needed',
        router: 'Salvo router needed',
        intact: 'Hull intact',
        parts: 'Repair supplies needed',
      };
}
