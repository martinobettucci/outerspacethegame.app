/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12 | docs/GAME_BIBLE.md §3 | docs/GAME_BOOK.md §12 */
/** The Vess: unhurried and rich. A whole courteous sentence, often « we », time and fine things as measures.
 * Never a contraction in English, never a clipped radio word, never a hint of want.
 * A text is one string, or [she, he, androgynous] when French agrees with the speaker. */
export const en = {
  turret_light: {
    select: ["The light turret has all the time you need.", "Speak gently, the light mount hears you.", "You have the light turret's whole attention."],
    accept: ["Your words have reached the light turret.", "Thank you. The light mount has your words.", "Heard, and heard well, at the light turret."],
  },
  turret_heavy: {
    select: ["The heavy turret is listening, without haste.", "Tell the heavy mount what you desire.", "A great gun, and a patient ear."],
    accept: ["The heavy turret has received your wish.", "So it is said, so it is heard.", "The heavy mount thanks you for your order."],
  },
  cannon: {
    select: ["The orbital cannon attends you.", "We keep the cannon, and we keep silence. Speak.", "Your voice is welcome at the great cannon."],
    accept: ["The cannon has heard you, every syllable.", "Your order is in the cannon's keeping.", "Gracefully put. The cannon has it."],
  },
  tank_ground: {
    select: ["Even on the ground, one listens with care.", "The ground tank awaits your pleasure.", "Do tell us, nothing hurries the tracks."],
    accept: ["The ground tank has your order, with thanks.", "We have heard you, down here among the stones.", "Well spoken. The tracks have listened."],
  },
  tank_antiair: {
    select: ["We were watching the sky. Now we listen.", "The sky watch is honoured. Please, speak.", "The anti-air tank gives you its evening."],
    accept: ["The sky watch has taken your words in.", "Received, as one receives a fine letter.", "Your order has found the anti-air tank."],
  },
  tank_combined: {
    select: ["Two guns, one listener, entirely yours.", "The combined tank is at leisure to hear you.", "Choose your words, we have time for each."],
    accept: ["The combined tank has received you kindly.", "Both guns have heard, and so have we.", "Your meaning is clear to us, and welcome."],
  },
  combat_s: {
    select: ["The Bee is small. Its patience is not.", "Come, tell the Bee what you wish.", "The Bee is listening, quite at ease."],
    accept: ["The Bee has heard you, and thanks you.", "A fine order, well received by the Bee.", "Your words sit well with the Bee."],
  },
  combat_m: {
    select: ["The Bird inclines its ear to you.", "There is no hurry aboard the Bird. Speak.", "You honour the Bird. What is your wish?"],
    accept: ["The Bird has heard, and does not forget.", "Your order is received aboard the Bird.", "Thank you. The Bird understands you."],
  },
  combat_l: {
    select: ["The Crusader's bridge receives you.", "The Crusader has waited longer for less.", "Be at ease, the Crusader is listening."],
    accept: ["Your order has been heard on the bridge.", "The Crusader receives it with ceremony.", "The bridge has your words, and our thanks."],
  },
  cargo_s: {
    select: ["A small courier, and a long memory. Speak.", "The courier listens. Haste is for others.", "What may the courier note for you?"],
    accept: ["The courier has your wish in hand.", "Written down, in our best hand.", "The courier thanks you for your trust."],
  },
  cargo_m: {
    select: ["The freighter is yours to address.", "Sit, speak. The cargo deck listens.", "What has the freighter the honour of hearing?"],
    accept: ["The freighter has heard you with pleasure.", "Your order is noted, in good ink.", "The cargo deck understands you perfectly."],
  },
  cargo_l: {
    select: ["Great holds teach great patience. Speak.", "The heavy hauler hears you, unhurried.", "The great hauler is in no hurry. Are you?"],
    accept: ["The hauler has weighed your every word.", "Your order is received in the great hauler.", "It is heard, and it is treasured."],
  },
  civil_s: {
    select: ["Welcome. The shuttle is listening.", "The shuttle would be glad of your words.", "Settle in, and tell the shuttle."],
    accept: ["The shuttle has your wishes, with thanks.", "How clearly you put it. We have heard.", "Your order is known to the shuttle."],
  },
  civil_m: {
    select: ["The ferry is pleased to hear from you.", "Take your time, the ferry listens.", "What would you ask of the ferry?"],
    accept: ["The ferry has received your kind order.", "The ferry heard the words, and the tone.", "Consider yourself heard aboard the ferry."],
  },
  civil_l: {
    select: ["The liner is at your disposal. Do speak.", "You are expected on the liner's bridge.", "The liner listens, as it should."],
    accept: ["The liner acknowledges you, with grace.", "Your order is received, as is our custom.", "The bridge of the liner has understood."],
  },
  pilot: { select: ["A pilot, and a patient one. Where to?", "One flies as one pours wine: slowly.", "Offer me a helm worth my time."] },
  engineer: { select: ["An engineer. Show me something well made.", "Fine engines deserve fine hands.", "I repair only what is worth keeping."] },
  merchant: { select: ["A merchant. Time is my oldest partner.", "Let us speak of value, not of price.", "I am listening. Tell me what endures."] },
  diplomat: { select: ["A diplomat. No quarrel outlives good tea.", "Let us begin with courtesy.", "I have time for both sides."] },
  soldier: { select: ["A soldier. I have never needed to run.", "Tell me what deserves protecting.", "I stand where standing matters."] },
  scientist: { select: ["A scholar. The question can wait for us.", "I have studied patience. Ask.", "Good answers ripen. What do you ask?"] },
  iri: { ident: ["This is Relay Three. Iri Vaal has time for you.", "Iri Vaal, on Relay Three. Do sit down with us.", "Welcome to Relay Three. I am Iri Vaal."] },
};

export const fr = {
  turret_light: {
    select: ["La tourelle légère a tout son temps pour vous.", "Parlez doucement, la pièce légère vous entend.", "La tourelle légère vous prête l'oreille."],
    accept: ["Vos mots sont parvenus à la tourelle légère.", "Merci. La pièce légère a votre parole.", "Entendu, et fort bien entendu."],
  },
  turret_heavy: {
    select: ["La tourelle lourde écoute, sans hâte.", "Confiez votre désir à la pièce lourde.", "Une grande pièce, une oreille patiente."],
    accept: ["La tourelle lourde a reçu votre souhait.", "Ce qui est dit est entendu.", "La pièce lourde vous sait gré de cet ordre."],
  },
  cannon: {
    select: ["Le canon orbital est à votre écoute.", "Nous gardons le canon et le silence. Parlez.", "Votre voix est la bienvenue au grand canon."],
    accept: ["Le canon a tout entendu, chaque syllabe.", "Votre ordre est confié au canon.", "Joliment dit. Le canon l'a reçu."],
  },
  tank_ground: {
    select: ["Même au sol, on écoute avec soin.", "Le char terrestre attend votre bon plaisir.", "Dites, rien ne presse les chenilles."],
    accept: ["Le char terrestre a votre ordre, et vous remercie.", "Vos mots sont arrivés jusqu'aux pierres.", "Bien parlé. Les chenilles ont écouté."],
  },
  tank_antiair: {
    select: ["Nous regardions le ciel. Nous vous écoutons.", "Le guet du ciel en est honoré. Parlez.", "Le char antiaérien vous accorde sa soirée."],
    accept: ["Le guet du ciel a recueilli vos mots.", "Reçu, comme on reçoit une belle lettre.", "Votre ordre a trouvé le char antiaérien."],
  },
  tank_combined: {
    select: ["Deux pièces, une seule écoute, pour vous.", "Le char polyvalent a le loisir de vous entendre.", "Choisissez vos mots, nous avons le temps."],
    accept: ["Le char polyvalent accueille votre ordre.", "Les deux pièces ont entendu, et nous aussi.", "Votre pensée nous est claire, et bienvenue."],
  },
  combat_s: {
    select: ["Le chasseur est petit. Sa patience, non.", "Venez, dites au chasseur votre souhait.", "Le chasseur écoute, fort à son aise."],
    accept: ["Le chasseur a entendu, et vous remercie.", "Bel ordre, bien reçu par le chasseur.", "Vos mots conviennent au chasseur."],
  },
  combat_m: {
    select: ["Le bâtiment de combat tend l'oreille vers vous.", "Rien ne presse à bord. Nous vous écoutons.", "Vous nous honorez. Quel est votre souhait ?"],
    accept: ["Le bord a entendu, et n'oublie pas.", "Votre ordre est reçu sur la passerelle de combat.", "Merci. Le bâtiment de combat vous comprend."],
  },
  combat_l: {
    select: ["La passerelle du Crusader vous reçoit.", "Le Crusader a déjà attendu pour moins que cela.", "Prenez vos aises, le Crusader écoute."],
    accept: ["Votre ordre a été entendu sur la passerelle.", "Le Crusader le reçoit avec cérémonie.", "La passerelle a vos mots, et vous rend grâce."],
  },
  cargo_s: {
    select: ["Petit cargo, longue mémoire. Parlez.", "Le petit cargo écoute. La hâte est pour d'autres.", "Que peut noter pour vous le petit cargo ?"],
    accept: ["Le petit cargo tient votre souhait.", "C'est écrit, de notre plus belle main.", "Le petit cargo vous remercie de votre confiance."],
  },
  cargo_m: {
    select: ["Le cargo vous écoute, parlez à loisir.", "Prenez place. Le pont de charge écoute.", "Qu'aurons-nous l'honneur d'entendre ?"],
    accept: ["Le cargo a entendu, avec plaisir.", "Votre ordre est noté, à la bonne encre.", "Le pont de charge vous comprend à merveille."],
  },
  cargo_l: {
    select: ["Les grandes soutes enseignent la patience.", "Le grand cargo vous entend, sans se presser.", "Le grand cargo a le temps. Et vous ?"],
    accept: ["Le grand cargo a pesé chacun de vos mots.", "Votre ordre est reçu au grand cargo.", "C'est entendu, et c'est précieux."],
  },
  civil_s: {
    select: ["Bienvenue. La navette vous écoute.", "La navette serait heureuse de vous entendre.", "Installez-vous, et dites à la navette."],
    accept: ["La navette a vos souhaits, et vous remercie.", "Comme c'est bien dit. Nous avons entendu.", "Votre ordre est connu de la navette."],
  },
  civil_m: {
    select: ["Le transport civil a plaisir à vous entendre.", "Prenez votre temps, le pont passagers écoute.", "Que demandez-vous au transport civil ?"],
    accept: ["Le transport civil a reçu votre aimable ordre.", "Nous avons entendu les mots, et le ton.", "Le pont passagers a tout saisi, et remercie."],
  },
  civil_l: {
    select: ["Le paquebot est à votre disposition. Parlez.", "On vous attendait sur la passerelle du paquebot.", "Le paquebot écoute, comme il se doit."],
    accept: ["Le paquebot en prend note, avec grâce.", "Votre ordre est reçu, selon notre usage.", "La passerelle du paquebot a compris."],
  },
  pilot: { select: [
    ["Pilote, et fort patiente. Où allons-nous ?", "Pilote, et fort patient. Où allons-nous ?", "Pilote, et jamais en hâte. Où allons-nous ?"],
    "On pilote comme on verse le vin : lentement.", "Offrez-moi une barre digne de mon temps."] },
  engineer: { select: [
    ["Ingénieure. Montrez-moi un bel ouvrage.", "Ingénieur. Montrez-moi un bel ouvrage.", "La technique. Montrez-moi un bel ouvrage."],
    "Aux belles machines, de belles mains.", "Je ne répare que ce qui mérite de durer."] },
  merchant: { select: [
    ["Marchande. Le temps est mon plus vieil associé.", "Marchand. Le temps est mon plus vieil associé.", "Commerce. Le temps est mon plus vieil associé."],
    "Parlons de valeur, non de prix.", "J'écoute. Dites-moi ce qui dure."] },
  diplomat: { select: ["Diplomate. Nulle querelle ne survit au thé.", "Commençons par la courtoisie.", "J'ai du temps pour chaque camp."] },
  soldier: { select: [
    ["Soldate. Je n'ai jamais eu à courir.", "Soldat. Je n'ai jamais eu à courir.", "Militaire. Je n'ai jamais eu à courir."],
    "Dites-moi ce qui mérite d'être protégé.", "Je me tiens là où cela compte."] },
  scientist: { select: ["Scientifique. La question peut attendre.", "J'ai étudié la patience. Demandez.", "Les bonnes réponses mûrissent. J'écoute."] },
  iri: { ident: ["Bienvenue sur Relais Trois. Je suis Iri Vaal.", "Iri Vaal, sur Relais Trois. Prenez place.", "Ici Relais Trois. Iri Vaal a du temps pour vous."] },
};
