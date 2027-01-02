/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import type { ApproachPhase as Phase } from './ApproachSelector';
import type { SquadObjective } from './SquadDirective';
import { exposure, type Contact, type Moment, type Order } from './landing';

export function labels(fr: boolean) {
  const phase: Record<Phase, string> = fr
    ? { orbit: 'Orbite haute', hover: 'Survol', descent: 'Descente', surface: 'Au sol' }
    : { orbit: 'High orbit', hover: 'Hover', descent: 'Descent', surface: 'Surface' };
  const contact: Record<Contact, string> = fr
    ? {
        fighter: 'Intercepteur',
        cannon: 'Canon orbital',
        turret_light: 'Tourelle légère',
        tank_ground: 'Char terrestre',
      }
    : {
        fighter: 'Interceptor',
        cannon: 'Orbital cannon',
        turret_light: 'Light turret',
        tank_ground: 'Ground tank',
      };
  const tasks: Record<SquadObjective, string[]> = fr
    ? {
        secure: ['Fermer le périmètre', 'Déployer les boucliers', 'Périmètre sécurisé'],
        jam: ['Localiser la porteuse', 'Isoler le relais', 'Couper la liaison', 'Relais neutralisé'],
        evacuate: [
          'Ouvrir l’abri',
          'Guider les familles',
          'Vérifier le quai',
          'Sceller le sas',
          'Six habitants à l’abri',
        ],
      }
    : {
        secure: ['Seal the perimeter', 'Deploy the shields', 'Perimeter secured'],
        jam: ['Find the carrier signal', 'Isolate the relay', 'Sever the link', 'Relay disabled'],
        evacuate: [
          'Open the shelter',
          'Escort the families',
          'Sweep the quay',
          'Seal the airlock',
          'Six residents sheltered',
        ],
      };
  function report(frame: Moment, order: Order) {
    const { phase: p, exchange: e } = frame;
    switch (frame.kind) {
      case 'contact': {
        if (p === 'orbit')
          return order.trial
            ? fr
              ? 'Intercepteur en approche. Le canon au sol a verrouillé la navette.'
              : 'Interceptor inbound. The cannon below has a lock on the shuttle.'
            : fr
              ? 'L’intercepteur approche. Aucune arme terrestre ne porte jusqu’ici.'
              : 'Interceptor inbound. No surface weapon can reach this altitude.';
        if (p === 'hover')
          return fr
            ? 'Entrée en survol. Neutralisez les défenses antiaériennes.'
            : 'Entering hover. Clear the anti-air defences.';
        return fr
          ? 'Ciel dégagé. Un char défend encore la piste.'
          : 'Sky clear. A tank still holds the runway.';
      }
      case 'volley':
        return e
          ? contact[e.attacker] +
              ' −' +
              e.out +
              '  ·  ' +
              contact[e.defender] +
              (fr ? ' riposte −' : ' returns fire −') +
              e.incoming +
              (e.saved ? '  ·  ' + (fr ? 'Écran +' : 'Screen +') + e.saved : '')
          : '';
      case 'blocked':
        return fr
          ? 'Descente interdite. La garnison compte encore un char. Essayez la variante.'
          : 'Descent blocked. One tank still holds the garrison. Try the variant.';
      case 'loss':
        return fr
          ? 'Transport perdu. Personne n’a débarqué. Visez le canon en premier ou activez l’écran.'
          : 'Transport lost. No one disembarked. Target the cannon first or raise the screen.';
      case 'touch':
        return fr
          ? 'Blindé neutralisé. Train sorti, contact avec le sol.'
          : 'Armour neutralised. Landing gear down, touchdown.';
      case 'depart':
        return fr
          ? 'Rampe ouverte. Les six soldats gagnent leur position.'
          : 'Ramp open. Six soldiers moving into position.';
      case 'task': {
        const steps = exposure[order.objective] - Number(order.veteran);
        const description = tasks[order.objective][frame.step - 1 + Number(order.veteran)];
        return description + '  ·  ' + (fr ? 'Exposition ' : 'Exposure ') + frame.step + ' / ' + steps;
      }
      case 'success':
        return (
          tasks[order.objective].at(-1) +
          '  ·  ' +
          (fr ? 'Exposition de l’escouade' : 'Squad exposure') +
          '  ' +
          frame.step +
          ' / ' +
          exposure[order.objective]
        );
    }
  }
  return { phase, contact, report };
}
