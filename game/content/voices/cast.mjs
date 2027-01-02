/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12 | docs/GAME_BIBLE.md §3 | docs/ART_DIRECTION.md relay-human, relay-forged, relay-vess */
/** Who speaks, with which voice of the service and how. An instruction is made of the medium, the
 * person, the occasion and, for a post or a trade, one word of manner. No instruction asks for the voice
 * of a real person, nor for a robot or a creature: effects.json adds that part afterwards. */

/** One voice for each people and gender, the same in both languages. */
export const CAST = {
  human: {
    she: { voice: 'coral',
      en: 'Woman of forty, brisk and warm. Everyday English, light North American accent, quick lively pace, close microphone.',
      fr: 'Femme de quarante ans, vive et chaleureuse. Débit rapide et naturel, micro proche.' },
    he: { voice: 'ash',
      en: 'Man of fifty, gruff and friendly. Everyday English, plain working accent, brisk pace, close microphone.',
      fr: 'Homme de cinquante ans, bourru mais aimable. Débit vif, parler simple, micro proche.' },
    androgynous: { voice: 'alloy',
      en: 'Androgynous voice, neither a woman nor a man, middle pitch. Thirty, relaxed and wry. Natural lively pace, close microphone.',
      fr: 'Voix androgyne, ni femme ni homme, hauteur médiane. Trente ans, ton détendu, un peu amusé. Débit naturel, micro proche.' },
  },
  forged: {
    she: { voice: 'nova',
      en: 'Feminine voice, ageless, exact and composed. Neutral accent, even pitch, equal weight on each word, a clean stop at each full stop. Not a robot voice.',
      fr: 'Voix féminine sans âge, exacte et posée. Hauteur égale, chaque mot du même poids, arrêt net à chaque point. Pas une voix de robot.' },
    he: { voice: 'onyx',
      en: 'Deep masculine voice, ageless, exact and grave. Neutral accent, even pitch, equal weight on each word, a clean stop at each full stop. Not a robot voice.',
      fr: 'Voix masculine grave, sans âge, exacte. Hauteur égale, chaque mot du même poids, arrêt net à chaque point. Pas une voix de robot.' },
    androgynous: { voice: 'sage',
      en: 'Androgynous voice, neither feminine nor masculine, middle pitch, ageless and exact. Neutral accent, equal weight on each word, a clean stop at each full stop. Not a robot voice.',
      fr: 'Voix androgyne, ni féminine ni masculine, hauteur médiane, sans âge, exacte. Chaque mot du même poids, arrêt net à chaque point. Pas une voix de robot.' },
  },
  vess: {
    she: { voice: 'shimmer',
      en: 'Woman of great age and wealth, velvet and serene. Refined accent of no known country, long vowels, one breath at each comma, never theatrical. A little back from the microphone.',
      fr: 'Femme très âgée et très riche, voix de velours, sereine. Diction raffinée, voyelles longues, un souffle à chaque virgule, jamais théâtrale. Un peu en retrait du micro.' },
    he: { voice: 'ballad',
      en: 'Man of great age and wealth, mellow and amused. Refined accent of no known country, long vowels, one breath at each comma, never theatrical. A little back from the microphone.',
      fr: 'Homme très âgé et très riche, voix ronde, amusée. Diction raffinée, voyelles longues, un souffle à chaque virgule, jamais théâtral. Un peu en retrait du micro.' },
    androgynous: { voice: 'fable',
      en: 'Androgynous voice, neither a woman nor a man, middle pitch. Great age and wealth, silken and calm. Refined accent of no known country, long vowels, one breath at each comma. A little back from the microphone.',
      fr: 'Voix androgyne, ni femme ni homme, hauteur médiane. Grand âge, grande fortune, voix soyeuse et calme. Voyelles longues, un souffle à chaque virgule. Un peu en retrait du micro.' },
  },
};

/** The two crafts without anybody aboard. The table asks for a people and a gender: « human » and
 * « androgynous » only satisfy the format, and effects.json gives these speakers a chain of their own. */
const link = {
  en: 'Androgynous automatic voice, neither a woman nor a man. Clear, neutral and polite, steady pace, every consonant heard.',
  fr: 'Voix automatique androgyne, ni femme ni homme. Claire, neutre et polie, débit régulier, chaque consonne audible.',
};
export const LINKS = {
  probe: { people: 'human', gender: 'androgynous', voice: 'verse', ...link },
  personal: { people: 'human', gender: 'androgynous', voice: 'verse',
    en: link.en + ' Discreet and loyal, to one person.', fr: link.fr + ' Discrète et loyale, pour une seule personne.' },
};

/** The three known persons of the news set (BROADCAST §2), each with a voice that nobody else has. */
export const PRESENTERS = {
  elias: { people: 'human', gender: 'he', voice: 'cedar',
    en: 'Man of forty-nine, seasoned night news anchor, grounded and quietly reassuring. Say eh-LYE-us VENN. Close studio microphone.',
    fr: 'Homme de quarante-neuf ans, présentateur de nuit expérimenté, posé et rassurant. Dire « é-li-ass vène ». Micro de studio, proche.' },
  sable: { people: 'forged', gender: 'androgynous', voice: 'echo',
    en: 'Androgynous news anchor, neither feminine nor masculine. Crisp, composed, friendly. A short stop after the station. Say SAY-bul NINE. Close studio microphone. Not a robot voice.',
    fr: 'Voix androgyne de présentation, ni féminine ni masculine. Nette, posée, aimable. Un arrêt après la station. Dire « sé-beul naïn ». Micro de studio, proche. Pas une voix de robot.' },
  iri: { people: 'vess', gender: 'she', voice: 'marin',
    en: 'Woman, middle-aged, poised news anchor with quiet warmth, unhurried. Say EE-ree VAHL. A small breath after the station. Close studio microphone.',
    fr: 'Femme d\'âge mûr, présentatrice élégante, chaleur discrète, sans hâte. Dire « iri val », a long. Un souffle après la station. Micro de studio, proche.' },
};

export const MEDIUM = {
  en: 'Dry speech only, no noise.',
  fr: 'Français de France, sans accent étranger. Voix seule, sans bruit.',
};
export const OCCASION = {
  select: { en: 'Answers a radio call and listens.', fr: 'Répond à un appel radio et écoute.' },
  accept: { en: 'Confirms receipt by radio, a little firmer.', fr: 'Accuse réception par radio, un peu plus ferme.' },
  ident: { en: 'Names the station to one viewer.', fr: 'Annonce la station à une seule personne.' },
};
/** One word of manner, so that two posts held by one voice do not sound alike. */
export const MANNER = {
  turret_light: ['Alert.', 'Ton vif.'], turret_heavy: ['Weighty.', 'Ton pesant.'], cannon: ['Steady.', 'Ton stable.'],
  tank_ground: ['Down to earth.', 'Ton terre à terre.'], tank_antiair: ['Watchful.', 'Ton aux aguets.'], tank_combined: ['Assured.', 'Ton assuré.'],
  combat_s: ['Nimble.', 'Ton agile.'], combat_m: ['Focused.', 'Ton concentré.'], combat_l: ['Commanding.', 'Ton imposant.'],
  cargo_s: ['Hurried.', 'Ton pressé.'], cargo_m: ['Practical.', 'Ton pratique.'], cargo_l: ['Broad.', 'Ton ample.'],
  civil_s: ['Cheerful.', 'Ton enjoué.'], civil_m: ['Obliging.', 'Ton serviable.'], civil_l: ['Gracious.', 'Ton courtois.'],
  pilot: ['Easy.', 'Ton à l\'aise.'], engineer: ['Hands-on.', 'Ton concret.'], merchant: ['Shrewd.', 'Ton malin.'],
  diplomat: ['Soothing.', 'Ton apaisant.'], soldier: ['Firm.', 'Ton ferme.'], scientist: ['Curious.', 'Ton curieux.'],
};
/** The Vess never hurry: the courier is brisk for the others only. */
export const VESS_MANNER = { cargo_s: ['Amused.', 'Ton amusé.'], combat_s: ['Light.', 'Ton léger.'] };
