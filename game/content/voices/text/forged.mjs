/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12 | docs/GAME_BIBLE.md §3 | docs/GAME_BOOK.md §12 */
/** The Forged: exact and bound to their covenant. The post comes first, then a short clause of a contract.
 * No first person, no contraction, no exclamation. What was said is entered, held, countersigned.
 * A character not yet assigned is unbound, and asks for the terms.
 * A text is one string, or [she, he, androgynous] when French agrees with the speaker. */
export const en = {
  turret_light: {
    select: ["Light turret. Bound and listening.", "Light mount. State the order.", "Post held. Channel open to you."],
    accept: ["Light turret. Order entered.", "Received. One order, no remainder.", "Light mount. Wording confirmed."],
  },
  turret_heavy: {
    select: ["Heavy turret. Attention is yours.", "Heavy mount. The covenant hears.", "Heavy turret. Specify."],
    accept: ["Heavy turret. Order on record.", "Received in full. Heavy mount.", "Heavy mount. Terms understood."],
  },
  cannon: {
    select: ["Orbital cannon. Present the order.", "Gun control. Bound to this post.", "Cannon. Awaiting exact terms."],
    accept: ["Cannon. Instruction recorded.", "Gun control. Received, unaltered.", "The cannon holds your wording."],
  },
  tank_ground: {
    select: ["Ground tank. Listening, as sworn.", "Tracks. Define the task.", "Ground tank. One channel, yours."],
    accept: ["Ground tank. Order registered.", "Tracks. Each word is kept.", "Received under covenant. Tracks."],
  },
  tank_antiair: {
    select: ["Anti-air tank. State your terms.", "Sky watch. Present and bound.", "Anti-air. Input requested."],
    accept: ["Anti-air tank. Order logged.", "Sky watch. Message intact.", "Anti-air. Acknowledged, once."],
  },
  tank_combined: {
    select: ["Combined tank. Two duties, one oath.", "Dual mount. Proceed.", "Combined tank. Order requested."],
    accept: ["Dual mount. Order read and held.", "Combined tank. Terms accepted.", "Order entered. Combined armour."],
  },
  combat_s: {
    select: ["Bee. Bound to this hull.", "Bee. Transmit.", "Bee. Listening, by covenant."],
    accept: ["Bee. Order received, exact.", "Bee. Entered.", "Bee. No word lost."],
  },
  combat_m: {
    select: ["Bird. This hull is listening.", "Bird. State heading or order.", "Bird. Covenant in force."],
    accept: ["Bird. Instruction entered.", "Bird. Order matched to your voice.", "Bird. Received and sealed."],
  },
  combat_l: {
    select: ["Crusader bridge. Bound to serve.", "Crusader. The bridge is recording.", "Crusader bridge. Dictate."],
    accept: ["Crusader bridge. Order inscribed.", "Crusader. Your words are binding.", "Crusader. Receipt issued."],
  },
  cargo_s: {
    select: ["Courier. Contract terms, please.", "Light freight. Name the route.", "Courier. Bound and attentive."],
    accept: ["Courier. Order countersigned.", "Light freight. Receipt given.", "Courier. Instruction held."],
  },
  cargo_m: {
    select: ["Freighter. Under contract. Speak.", "Cargo deck. State the consignment.", "Freighter. This deck listens."],
    accept: ["Freighter. Clause added.", "Cargo deck. Order itemised.", "Freighter. Receipt entered."],
  },
  cargo_l: {
    select: ["Heavy hauler. The bond holds. Speak.", "Heavy freight. Order requested.", "Hauler. All decks, one listener."],
    accept: ["Heavy hauler. Order filed.", "Heavy freight. Received, verbatim.", "Hauler. The ledger has it."],
  },
  civil_s: {
    select: ["Shuttle. Bound to this cabin.", "Shuttle. Give the instruction.", "Shuttle. Listening, without pause."],
    accept: ["Shuttle. Order noted, verbatim.", "Shuttle. Acknowledgement given.", "Shuttle. Terms received."],
  },
  civil_m: {
    select: ["Ferry. In service. State the order.", "Ferry deck. Awaiting your words.", "Ferry. Duty hears you."],
    accept: ["Ferry. Order taken down.", "Ferry deck. Entry made.", "Ferry. Received as spoken."],
  },
  civil_l: {
    select: ["Liner bridge. At your instruction.", "Liner. The covenant is attentive.", "Liner bridge. Begin."],
    accept: ["Liner bridge. Order certified.", "Liner. Instruction on file.", "Liner bridge. Received, word by word."],
  },
  pilot: { select: ["Pilot. Unbound. State the hull.", "Pilot. Which vessel, which oath?", "Pilot. A bond is offered."] },
  engineer: { select: ["Engineer. Unbound. Name the post.", "Engineer. Every part has a duty.", "Engineer. Show the terms."] },
  merchant: { select: ["Merchant. Unbound. Open the terms.", "Merchant. Fair weight, fair word.", "Merchant. One price, one word."] },
  diplomat: { select: ["Envoy. Unbound. In whose name?", "Envoy. Each party is heard.", "Diplomat. Terms before titles."] },
  soldier: { select: ["Soldier. Unbound. Assign a post.", "Soldier. An oath requires a place.", "Soldier. Name what is guarded."] },
  scientist: { select: ["Scientist. Unbound. Pose the problem.", "Scientist. Evidence first.", "Scientist. State the question."] },
  sable: { ident: ["Relay Two. Sable Nine, on the record.", "Relay Two. Sable Nine reads the facts.", "Sable Nine. This channel is Relay Two."] },
};

export const fr = {
  turret_light: {
    select: ["Tourelle légère. Sous pacte, à l'écoute.", "Pièce légère. Énoncez l'ordre.", "Poste tenu. Canal ouvert."],
    accept: ["Tourelle légère. Ordre inscrit.", "Reçu. Un ordre, aucun écart.", "Pièce légère. Termes conformes."],
  },
  turret_heavy: {
    select: ["Tourelle lourde. Le pacte écoute.", "Pièce lourde. Précisez.", "Tourelle lourde. Canal attribué."],
    accept: ["Tourelle lourde. Ordre consigné.", "Reçu en entier. Pièce lourde.", "Pièce lourde. Termes compris."],
  },
  cannon: {
    select: ["Canon orbital. Présentez l'ordre.", "Poste de tir. Serment en vigueur.", "Canon. Termes exacts attendus."],
    accept: ["Canon. Instruction enregistrée.", "Poste de tir. Reçu sans altération.", "Le canon conserve vos termes."],
  },
  tank_ground: {
    select: ["Char terrestre. Écoute due, écoute tenue.", "Chenilles. Définissez la tâche.", "Char terrestre. Un canal, le vôtre."],
    accept: ["Char terrestre. Ordre enregistré.", "Chenilles. Chaque mot est gardé.", "Reçu sous pacte. Chenilles."],
  },
  tank_antiair: {
    select: ["Char antiaérien. Énoncez les termes.", "Guet du ciel. Présence conforme.", "Antiaérien. Consigne demandée."],
    accept: ["Char antiaérien. Ordre porté au journal.", "Guet du ciel. Message intact.", "Antiaérien. Accusé de réception."],
  },
  tank_combined: {
    select: ["Char polyvalent. Deux tâches, un serment.", "Double pièce. Procédez.", "Char polyvalent. Ordre demandé."],
    accept: ["Double pièce. Ordre lu, ordre gardé.", "Char polyvalent. Termes reçus.", "Ordre inscrit. Char polyvalent."],
  },
  combat_s: {
    select: ["Chasseur. Un pacte, une coque.", "Chasseur. Transmettez.", "Chasseur. Écoute sous serment."],
    accept: ["Chasseur. Ordre reçu, exact.", "Chasseur. Inscrit.", "Chasseur. Aucun mot perdu."],
  },
  combat_m: {
    select: ["Bâtiment de combat. La coque écoute.", "Passerelle de combat. Cap ou consigne.", "Bâtiment de combat. Pacte en vigueur."],
    accept: ["Bâtiment de combat. Ordre inscrit.", "Passerelle de combat. Reçu et scellé.", "Ordre et voix concordent. À bord, inscrit."],
  },
  combat_l: {
    select: ["Crusader. La passerelle consigne.", "Passerelle du Crusader. Dictez.", "Crusader. Service dû, service tenu."],
    accept: ["Passerelle du Crusader. Ordre gravé.", "Crusader. Votre parole fait foi.", "Crusader. Récépissé délivré."],
  },
  cargo_s: {
    select: ["Petit cargo. Termes du contrat ?", "Fret léger. Nommez la route.", "Petit cargo. Sous contrat, à l'écoute."],
    accept: ["Petit cargo. Ordre contresigné.", "Fret léger. Récépissé remis.", "Petit cargo. Consigne gardée."],
  },
  cargo_m: {
    select: ["Cargo sous contrat. Parlez.", "Pont de charge. Énoncez le lot.", "Cargo. Ce pont écoute."],
    accept: ["Cargo. Clause ajoutée.", "Pont de charge. Ordre numéroté.", "Cargo. Réception inscrite."],
  },
  cargo_l: {
    select: ["Grand cargo. Le lien tient. Parlez.", "Fret lourd. Ordre demandé.", "Grand cargo. Tous les ponts, une écoute."],
    accept: ["Grand cargo. Ordre versé au registre.", "Fret lourd. Reçu, mot pour mot.", "Grand cargo. Le registre en fait foi."],
  },
  civil_s: {
    select: ["Navette. Un serment, une cabine.", "Navette. Donnez la consigne.", "Navette. Écoute sans interruption."],
    accept: ["Navette. Ordre noté, mot pour mot.", "Navette. Réception attestée.", "Navette. Termes reçus."],
  },
  civil_m: {
    select: ["Transport civil. En service. Énoncez.", "Pont passagers. Vos termes, attendus.", "Transport civil. Le devoir écoute."],
    accept: ["Transport civil. Ordre transcrit.", "Pont passagers. Écriture passée.", "Transport civil. Reçu tel que dit."],
  },
  civil_l: {
    select: ["Paquebot. À votre instruction.", "Passerelle du paquebot. Commencez.", "Paquebot. Le pacte est attentif."],
    accept: ["Passerelle du paquebot. Ordre certifié.", "Paquebot. Consigne au dossier.", "Paquebot. Reçu, mot après mot."],
  },
  pilot: { select: [
    ["Pilote non liée. Nommez la coque.", "Pilote non lié. Nommez la coque.", "Pilote sans lien. Nommez la coque."],
    "Pilote. Quel navire, quel serment ?", "Pilote. Un pacte est proposé."] },
  engineer: { select: [
    ["Ingénieure non liée. Quel poste ?", "Ingénieur non lié. Quel poste ?", "Technique. Aucun lien. Quel poste ?"],
    "Technique. Chaque pièce a son devoir.", "Service technique. Montrez les termes."] },
  merchant: { select: [
    ["Marchande non liée. Ouvrez les termes.", "Marchand non lié. Ouvrez les termes.", "Commerce. Aucun lien. Ouvrez les termes."],
    "Commerce. Juste poids, juste parole.", "Commerce. Un prix, une parole."] },
  diplomat: { select: [
    ["Diplomate non liée. Au nom de qui ?", "Diplomate non lié. Au nom de qui ?", "Diplomate sans lien. Au nom de qui ?"],
    "Diplomate. Chaque partie est entendue.", "Diplomate. Les termes avant les titres."] },
  soldier: { select: [
    ["Soldate non liée. Assignez un poste.", "Soldat non lié. Assignez un poste.", "Militaire sans lien. Assignez un poste."],
    "Un serment exige un lieu. Lequel ?", "Nommez ce qui est à garder."] },
  scientist: { select: [
    ["Scientifique non liée. Le problème ?", "Scientifique non lié. Le problème ?", "Scientifique sans lien. Le problème ?"],
    "Scientifique. La preuve d'abord.", "Scientifique. Énoncez la question."] },
  sable: { ident: ["Relais Deux. Sable Nine, pour mémoire.", "Relais Deux. Sable Nine énonce les faits.", "Sable Nine. Ce canal est Relais Deux."] },
};
