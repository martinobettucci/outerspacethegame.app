/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12 | docs/GAME_BIBLE.md §3 | docs/GAME_BOOK.md §12 */
/** Humans: varied and direct. Contractions, trade words, a joke at times. Each post has its own manner.
 * A text is one string, or [she, he, androgynous] when French agrees with the speaker. */
export const en = {
  turret_light: {
    select: ["Light turret here.", "Light mount, talk to me.", "Go ahead for the light turret."],
    accept: ["Light turret copies.", "Got it. Light mount out.", "Heard you fine, light turret."],
  },
  turret_heavy: {
    select: ["Heavy turret. Speak up.", "Big gun's listening.", "Heavy mount. What do you need?"],
    accept: ["Heavy turret, that's a copy.", "Loud and clear, heavy mount.", "Right. Heavy turret has it."],
  },
  cannon: {
    select: ["Orbital cannon, go.", "Cannon here, ears on.", "Gun control. I'm listening."],
    accept: ["Cannon copies all.", "Gun control, got every word.", "Order's in the gun log."],
  },
  tank_ground: {
    select: ["Ground tank here.", "Tracks. What's the word?", "Down here in the dirt, go ahead."],
    accept: ["Tracks copy.", "Ground tank, heard and understood.", "Yep. Tracks got that."],
  },
  tank_antiair: {
    select: ["Anti-air, go ahead.", "Sky watch. Talk to me.", "Anti-air tank. Eyes up, ears open."],
    accept: ["Sky watch copies.", "Anti-air, message received.", "Got you, sky watch."],
  },
  tank_combined: {
    select: ["Combined tank, listening.", "Dual mount here. Say when.", "Combined armour, I'm all ears."],
    accept: ["Combined tank, copy that.", "Dual mount, heard you twice over.", "Combined armour, understood."],
  },
  combat_s: {
    select: ["Go for Bee.", "Bee on the line.", "Bee here. Keep it short."],
    accept: ["Bee copies.", "Short and sweet. Bee's got it.", "Bee, loud and clear."],
  },
  combat_m: {
    select: ["Bird here, go ahead.", "This is Bird. What's up?", "Bird's listening."],
    accept: ["Bird copies you.", "Roger, Bird has the order.", "Bird. Read you fine."],
  },
  combat_l: {
    select: ["Crusader bridge.", "Bridge here. Crusader's all yours.", "Crusader. Go ahead, bridge is on."],
    accept: ["Crusader bridge, order received.", "Aye. Crusader has it.", "Bridge heard you, all of it."],
  },
  cargo_s: {
    select: ["Courier here, make it quick.", "Light freight. Where to?", "Courier. Got a slip for me?"],
    accept: ["Courier's got your note.", "Light freight copies.", "Signed for. Courier out."],
  },
  cargo_m: {
    select: ["Freighter here.", "Cargo deck, go ahead.", "Freighter. What are we hauling?"],
    accept: ["Freighter, got it down.", "Cargo deck copies.", "Okay, it's on my clipboard."],
  },
  cargo_l: {
    select: ["Heavy hauler, go ahead.", "Big rig here. I hear you.", "Hauler here. Long ship, short talk."],
    accept: ["Hauler copies.", "Big rig, got you.", "Heavy hauler. Order's with me."],
  },
  civil_s: {
    select: ["Shuttle here, go ahead.", "Front seat's listening.", "Shuttle. Where are we headed?"],
    accept: ["Shuttle, copy.", "Okay, shuttle heard that.", "Got it up front."],
  },
  civil_m: {
    select: ["Ferry deck here.", "Ferry. What can I do for you?", "This is the ferry, go on."],
    accept: ["Ferry copies.", "Thanks, ferry's got it.", "Noted on the ferry deck."],
  },
  civil_l: {
    select: ["Liner bridge, good to hear you.", "Liner here. How can we help?", "You've got the liner's bridge."],
    accept: ["Liner bridge copies.", "Very good. Liner has your order.", "Understood, from the liner."],
  },
  pilot: { select: ["Pilot. Where do you need me?", "I fly. What have you got?", "Give me a seat and a stick."] },
  engineer: { select: ["Engineer. What's broken?", "Got my tools. Where to?", "I fix things. Try me."] },
  merchant: { select: ["Trader. Let's talk.", "Buying or selling? I do both.", "Merchant here. What's the deal?"] },
  diplomat: { select: ["Diplomat. Who needs calming?", "I talk for a living. Go on.", "Envoy here. I'm listening."] },
  soldier: { select: ["Soldier. Point me at it.", "Reporting. What's the post?", "Infantry. Just say where."] },
  scientist: { select: ["Science. Ask me anything.", "Got a question for me?", "Scientist. I brought notebooks."] },
  elias: { ident: ["This is Relay One. I'm Elias Venn.", "Elias Venn here. You're on Relay One.", "Relay One, with Elias Venn."] },
};

export const fr = {
  turret_light: {
    select: ["Tourelle légère, j'écoute.", "Ici la légère, allez-y.", "Tourelle légère, je vous reçois."],
    accept: ["Tourelle légère, bien reçu.", "La légère, c'est compris.", "Reçu cinq sur cinq, la légère."],
  },
  turret_heavy: {
    select: ["Tourelle lourde. Parlez fort.", "La grosse pièce écoute.", "Ici la lourde, je vous entends."],
    accept: ["Tourelle lourde, reçu.", "Entendu, la lourde a noté.", "Compris, malgré le boucan."],
  },
  cannon: {
    select: ["Canon orbital, à vous.", "Ici le canon. Je vous écoute.", "Poste de tir, parlez."],
    accept: ["Canon, message reçu.", "Poste de tir, c'est noté.", "Bien pris, pour le canon."],
  },
  tank_ground: {
    select: ["Char terrestre, j'écoute.", "Ici les chenilles, allez-y.", "Au ras du sol, je vous reçois."],
    accept: ["Les chenilles ont bien reçu.", "Char terrestre, compris.", "D'accord, j'ai l'ordre."],
  },
  tank_antiair: {
    select: ["Antiaérien, je vous écoute.", "Le guet du ciel, parlez.", "Char antiaérien. Quoi de neuf ?"],
    accept: ["Antiaérien, reçu.", "Le guet a bien entendu.", "Compris, côté ciel."],
  },
  tank_combined: {
    select: ["Char polyvalent, allez-y.", "Le polyvalent vous écoute.", "Ici la double pièce. Dites."],
    accept: ["Polyvalent, bien compris.", "Reçu, la double pièce a noté.", "Le polyvalent a pris l'ordre."],
  },
  combat_s: {
    select: ["Chasseur, j'écoute.", "Chasseur. Faites court.", "Cockpit. Je suis à vous."],
    accept: ["Chasseur, reçu.", "Chasseur. Pris au vol.", "Vu, c'est clair pour moi."],
  },
  combat_m: {
    select: ["Bâtiment de combat, j'écoute.", "Passerelle de combat, parlez.", "Ici le bord, allez-y."],
    accept: ["Bâtiment de combat, reçu.", "Bien reçu à bord.", "Compris, passerelle de combat."],
  },
  combat_l: {
    select: ["Passerelle du Crusader.", "Crusader, on vous écoute.", "Ici le Crusader. À vous."],
    accept: ["Crusader, ordre bien reçu.", "La passerelle a compris.", "Entendu, de la passerelle."],
  },
  cargo_s: {
    select: ["Petit cargo. On va où ?", "Ici le coursier, j'écoute.", "Petit cargo, faites vite."],
    accept: ["Petit cargo, c'est noté.", "Le coursier a le pli.", "Reçu et signé."],
  },
  cargo_m: {
    select: ["Cargo, j'écoute.", "Ici le pont de charge. Dites.", "Cargo. Qu'est-ce qu'on porte ?"],
    accept: ["Cargo, bien reçu.", "Noté sur mon carnet.", "Pont de charge, compris."],
  },
  cargo_l: {
    select: ["Grand cargo, je vous écoute.", "Ici le gros porteur, allez-y.", "Le mastodonte vous reçoit."],
    accept: ["Grand cargo, reçu.", "Le gros porteur a l'ordre.", "Compris, d'un bout à l'autre."],
  },
  civil_s: {
    select: ["Navette, bonjour.", "Ici la navette, on va où ?", "Navette. Je vous reçois bien."],
    accept: ["Navette, c'est compris.", "Bien entendu, à l'avant.", "J'ai noté, pour la navette."],
  },
  civil_m: {
    select: ["Transport civil, j'écoute.", "Ici le pont passagers, dites.", "Transport civil. Un service ?"],
    accept: ["Transport civil, reçu.", "Merci, c'est bien noté.", "Le pont passagers a compris."],
  },
  civil_l: {
    select: ["Paquebot, à votre écoute.", "Passerelle du paquebot, bonjour.", "Ici le paquebot. Vous désirez ?"],
    accept: ["Paquebot, ordre reçu.", "Très bien, la passerelle a noté.", "C'est entendu, pour le paquebot."],
  },
  pilot: { select: [
    ["Prête. Donnez-moi un manche.", "Prêt. Donnez-moi un manche.", "Volontaire. Donnez-moi un manche."],
    "Pilote. Vous m'envoyez où ?", "Le pilotage, c'est moi."] },
  engineer: { select: [
    ["Ingénieure. Qu'est-ce qui casse ?", "Ingénieur. Qu'est-ce qui casse ?", "La technique. Qu'est-ce qui casse ?"],
    "J'ai mes outils. C'est où ?", "Un truc à réparer ? Dites."] },
  merchant: { select: [
    ["Marchande. Parlons affaires.", "Marchand. Parlons affaires.", "Le commerce, c'est moi. Parlons."],
    "Vous achetez ou vous vendez ?", "On peut toujours s'arranger."] },
  diplomat: { select: ["Diplomate. Qui faut-il calmer ?", "Parler, c'est mon métier.", "Je vous écoute, sans parti pris."] },
  soldier: { select: [
    ["Soldate, à vos ordres.", "Soldat, à vos ordres.", "Militaire, à vos ordres."],
    "Dites-moi où me poster.", "J'ai mon paquetage. Où ça ?"] },
  scientist: { select: ["Science. Posez la question.", "J'ai mes carnets. Dites-moi.", "Un mystère ? Je suis là pour ça."] },
  elias: { ident: ["Ici Relais Un. Je suis Elias Venn.", "Elias Venn au micro. Vous êtes sur Relais Un.", "Vous écoutez Relais Un, avec Elias Venn."] },
};
