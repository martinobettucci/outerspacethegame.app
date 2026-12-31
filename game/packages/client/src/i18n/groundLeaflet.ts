/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
import { COMBAT, GROUND, LEAFLET, percentSign, type LeafletAnswer } from '@atg/shared';
import { routeValue } from './issuedNames';
import type { Language } from './terms';

export function leafletLabels(lang:Language) {
  const fr = lang === 'fr';
  const cede = fr ? 'Céder la planète' : 'Give up the world';
  const counter = fr ? 'Demander le retrait' : 'Request withdrawal';
  const refuse = fr ? 'Refuser' : 'Refuse';
  const withdraw = fr ? 'Accepter le retrait' : 'Accept withdrawal';
  const stock = routeValue((1 - COMBAT.plunderFraction) * 100,lang) + percentSign(lang);
  return {
    cede,counter,refuse,withdraw,stock,
    choice:(answer:LeafletAnswer, attack=false) => answer === 'refuse' ? refuse : answer === 'counter'
      ? counter : attack ? withdraw : cede,
    truce:fr ? 'Trêve' : 'Truce',
    due:fr ? 'Fin de la trêve' : 'Truce ends',
    standing:fr ? 'Demande de reddition sans réponse' : 'Surrender request left unanswered',
    next:fr ? 'Ces consignes valent pour le prochain assaut.' : 'These orders apply to the next assault.',
    condition:fr ? 'En cas de reddition' : 'If the defender surrenders',
    silence:fr ? 'Sans réponse' : 'If unanswered',
    warning:fr ? 'Si vous ne répondez pas à temps, vous perdez la planète.' : 'Miss the deadline and you lose the world.',
    waiting:fr ? 'Réponse de la défense attendue' : 'Waiting for the defender',
    waitingAttack:fr ? 'Réponse des assaillants attendue' : 'Waiting for the attacker',
    offered:fr ? 'Les assaillants demandent votre reddition.' : 'The attackers ask you to surrender.',
    countered:fr ? 'La défense demande votre retrait.' : 'The defender asks you to withdraw.',
    refused:fr ? 'Offre refusée' : 'Offer refused',
    surrendered:fr ? 'Planète cédée' : 'World ceded',
    withdrawn:fr ? 'Retrait accepté' : 'Withdrawal agreed',
    void:fr ? 'Offre annulée' : 'Offer cancelled',
    expiry:fr ? 'Heure limite de l’assaut' : 'Assault ends at hour',
    duration:fr ? 'Trêve en heures de jeu, au plus' : 'Maximum truce in game hours',
    cost:fr ? 'Une seule offre. Aucun nouveau renfort, même après un refus.'
      : 'One offer. No more reinforcements, even after a refusal.',
    closed:fr ? 'Cet assaut ne peut plus recevoir de renforts.' : 'This assault is closed to reinforcements.',
    pause:fr ? 'Ici, les deux camps cessent le feu. Les vols et la consommation continuent.'
      : 'Both sides hold fire here. Flights and supply use continue.',
    resume:fr ? 'Le combat reprend à la prochaine heure de jeu.' : 'Fighting resumes at the next game hour.',
    response:fr ? 'Les assaillants peuvent se retirer ou refuser. Le délai reste le même.'
      : 'The attackers can withdraw or refuse. The deadline stays the same.',
    exit:fr ? 'La défense garde la planète et tous les survivants au sol. Le vaisseau de combat des assaillants repart en orbite.'
      : 'The defender keeps the world and everyone alive ashore. The attackers’ combat ship returns to orbit.',
    stores:fr ? 'Stocks à retirer par la défense' : 'Stores for the defender to collect',
    ships:fr ? 'Vaisseaux de réserve gardés au plus' : 'Reserve ships kept at most',
    transfer:fr ? 'La planète, la garnison, les survivants au sol et le reste de la réserve passent aux assaillants.'
      : 'The attackers take the world, its garrison, everyone alive ashore and the rest of the reserve.',
    collect:fr ? 'Le départ du vaisseau reste à préparer au port.' : 'The ship still needs clearance and supplies at the port.',
    window:fr
      ? 'Après ' + LEAFLET.first + ' heures de jeu et avant la fin de l’heure ' + LEAFLET.until + '. L’assaut se termine toujours à l’heure ' + GROUND.hours + '.'
      : 'After ' + LEAFLET.first + ' game hours and before hour ' + LEAFLET.until + ' ends. The assault still ends at hour ' + GROUND.hours + '.',
  };
}
