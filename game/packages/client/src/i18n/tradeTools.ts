/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import { AUCTION_MARKET_LEVEL, COMMERCE_DAILY_BONUS, RESEARCH_CENTER_DISCOUNT, type BuildingKey } from '@atg/shared';
import { postPercent } from './buildingPosts';
import { doseFittings, isTradeSite, medicine, type TradeSite } from '../tradeSites';

export const tradeMachines = {
  doseBench: ['Dosing line', 'Ligne de dosage'],
  studyTable: ['Sample reader', 'Lecteur d’échantillons'],
  careBay: ['Care bay', 'Salle de soins'],
  priceHall: ['Trading floor', 'Salle des échanges'],
  limitOffice: ['Daily limits office', 'Bureau des plafonds'],
} as const;

const en = {
  tradeDeck: ['Raised floor', 'The feet under the floor absorb vibration.'],
  stationDesk: ['Control desk', 'The operator checks the lights and adjusts the equipment here.'],
  waterMixer: ['Mixing vessel', 'The blades stir the mineral into the water.'],
  lithiumFeed: ['Lithium hopper', 'The shallow bin feeds lithium to the mixer.'],
  sulfurFeed: ['Sulfur hopper', 'The twin chutes feed sulfur to the mixer.'],
  phosphorFeed: ['Phosphor hopper', 'The tall sleeve feeds phosphor to the mixer.'],
  dosingHead: ['Dosing head', 'The head measures out the medicine and lifts clear of the tray.'],
  doseTray: ['Sliding tray', 'The tray stops under the head before it carries the dose out.'],
  fieldPacks: ['Field packs', 'These flat packs keep field medicine ready to carry.'],
  clinicalBottles: ['Clinical bottles', 'The rack holds the bottles of clinical medicine upright.'],
  advancedCartridges: ['Sealed cartridges', 'The collars protect the seals on the advanced medicine.'],
  assayLift: ['Sample lift', 'The lift brings a sample up to the test window.'],
  cleanHood: ['Filter hood', 'The fan draws clean air over the outlet.'],
  cleanGate: ['Outlet guard', 'The guard rises to let the tray pass.'],
  referenceBed: ['Reading table', 'The circular track keeps the samples in line with the lens.'],
  specimenWheel: ['Sample carousel', 'The wheel brings each reference sample round for inspection.'],
  studyLens: ['Reading lens', 'The lens descends to examine the sample at rest.'],
  studyFiles: ['Archive drawers', 'The drawer brings earlier readings out for comparison.'],
  studyCrown: ['Three-way scanner', 'The upper heads compare the sample from different angles.'],
  examBed: ['Examination couch', 'The cushions support a visitor during a scan.'],
  examArch: ['Scanning arch', 'The reader passes over the couch without touching the visitor.'],
  wardAir: ['Air inlet', 'The fan brings fresh air into the ward.'],
  recoveryBed: ['Recovery bed', 'The lift raises the bed to a comfortable height for care.'],
  wardFilter: ['Air filter', 'The upper fan draws used air through the filter plates.'],
  counterA: ['Price counter', 'The clerk sets the terms of a fixed price offer here.'],
  priceBeam: ['Balance', 'The beam tips as the clerk compares the two sides of an exchange.'],
  counterB: ['Second counter', 'This desk gives the market another place for an offer.'],
  poolPair: ['Pair of reserves', 'A pool trades one good against the other from these reserves.'],
  bidBox: ['Sealed bid box', 'The flap protects bids until the auction closes.'],
  counterC: ['Third counter', 'The extra desk lets the market carry another offer.'],
  feeDial: ['Fee dial', 'The dial marks the lower pool fee at this level.'],
  dailyBook: ['Daily register', 'The strips separate the allowances for different goods.'],
  limitReader: ['Travelling reader', 'The reader follows a row of limits across the register.'],
  limitWheels: ['Counting drums', 'The drums help the clerk check the daily allowance.'],
  crossLedger: ['Second register', 'A second reader checks the entries against the first register.'],
  totalWheel: ['Totaliser', 'The upper wheel carries the total from the two registers.'],
} as const;
export type TradePart = keyof typeof en;
const fr: Record<TradePart, readonly [string, string]> = {
  tradeDeck: ['Plancher surélevé', 'Les patins sous le plancher amortissent les vibrations.'],
  stationDesk: ['Pupitre', 'La personne de garde surveille les voyants et règle les appareils.'],
  waterMixer: ['Cuve de mélange', 'Les pales mélangent le minerai à l’eau.'],
  lithiumFeed: ['Trémie de lithium', 'Le bac plat amène le lithium à la cuve.'],
  sulfurFeed: ['Trémie de soufre', 'Les deux conduits amènent le soufre à la cuve.'],
  phosphorFeed: ['Trémie de phosphore', 'Le manchon vertical amène le phosphore à la cuve.'],
  dosingHead: ['Tête de dosage', 'La tête mesure la dose de médicament et se dégage du plateau.'],
  doseTray: ['Plateau mobile', 'Le plateau s’arrête sous la tête avant de sortir la dose.'],
  fieldPacks: ['Sachets de terrain', 'Les sachets plats facilitent le transport des soins de terrain.'],
  clinicalBottles: ['Flacons de soins', 'Le support maintient les flacons de soins cliniques à la verticale.'],
  advancedCartridges: ['Cartouches scellées', 'Les bagues protègent les scellés des cartouches de médecine avancée.'],
  assayLift: ['Monte-échantillon', 'Le plateau présente un échantillon à la fenêtre de contrôle.'],
  cleanHood: ['Hotte filtrante', 'Le ventilateur envoie de l’air propre au-dessus de la sortie.'],
  cleanGate: ['Volet de sortie', 'Le volet se lève pour laisser passer le plateau.'],
  referenceBed: ['Table de lecture', 'La piste circulaire maintient les échantillons dans l’axe de la lentille.'],
  specimenWheel: ['Carrousel', 'La roue présente à tour de rôle les échantillons de référence.'],
  studyLens: ['Lentille de lecture', 'La lentille descend pour examiner l’échantillon à l’arrêt.'],
  studyFiles: ['Tiroirs d’archives', 'Le tiroir présente les relevés précédents pour les comparer.'],
  studyCrown: ['Lecteur à trois têtes', 'Les têtes du haut comparent les vues de l’échantillon sous plusieurs angles.'],
  examBed: ['Table d’examen', 'Les coussins soutiennent la personne pendant l’examen.'],
  examArch: ['Arche d’examen', 'Le lecteur passe au-dessus de la table sans toucher la personne.'],
  wardAir: ['Arrivée d’air', 'Le ventilateur renouvelle l’air de la salle.'],
  recoveryBed: ['Lit de repos', 'Le support monte le lit à la bonne hauteur pour les soins.'],
  wardFilter: ['Filtre à air', 'Le ventilateur du haut aspire l’air usé à travers les plaques du filtre.'],
  counterA: ['Comptoir des prix', 'Le personnel règle ici les conditions d’une offre à prix fixe.'],
  priceBeam: ['Balance', 'Le fléau penche quand le personnel compare les deux termes d’un échange.'],
  counterB: ['Deuxième comptoir', 'Ce poste donne au marché une place de plus pour une offre.'],
  poolPair: ['Paire de réserves', 'Le marché puise dans ces réserves pour échanger un bien contre un autre.'],
  bidBox: ['Urne des enchères', 'Le clapet garde les offres secrètes jusqu’à la fin des enchères.'],
  counterC: ['Troisième comptoir', 'Ce comptoir permet au marché de proposer une offre de plus.'],
  feeDial: ['Cadran des frais', 'Le cadran indique la baisse des frais sur les échanges en réserve à ce niveau.'],
  dailyBook: ['Registre du jour', 'Chaque bande porte les plafonds d’un bien.'],
  limitReader: ['Lecteur mobile', 'Le lecteur parcourt une ligne de plafonds sur le registre.'],
  limitWheels: ['Rouleaux de comptage', 'Les rouleaux servent à vérifier le plafond du jour.'],
  crossLedger: ['Second registre', 'Un autre lecteur compare les lignes à celles du premier registre.'],
  totalWheel: ['Totalisateur', 'La roue du haut reporte la somme des deux registres.'],
};

export const tradePart = (id: string): id is TradePart => Object.hasOwn(en, id);
export const tradeTools = {
  en: {
    ...en, parts: 'Working parts', noHands: 'Unstaffed', noRecipe: 'No medicine selected',
    guide: {
      lab: 'Follow the tray under the dosing head. The choice of medicine sets the hopper and the pack. Every recipe also needs water.',
      research_center: 'Watch the lens when the carousel stops. At full service each level cuts the local cost of studies by ' + postPercent('en', RESEARCH_CENTER_DISCOUNT) + ' before the combined discount cap.',
      clinic: 'Follow the arch over the couch. Care reduces illness even when there is no medicine in store.',
      market: 'Count the counters to find the trading slots. Pools and sealed bids open at level ' + AUCTION_MARKET_LEVEL + '. Read the light from the front. Left marks a fixed price and right marks a pool. The middle confirms neither. A moving balance says nothing about sales.',
      commerce_district: 'Follow the reader along the register. At full service each level adds ' + postPercent('en', COMMERCE_DAILY_BONUS) + ' to the daily trading limits. The offers stay at the market.',
    },
  },
  fr: {
    ...fr, parts: 'Pièces de la machine', noHands: 'Sans personnel', noRecipe: 'Aucun médicament choisi',
    guide: {
      lab: 'Suivez le plateau sous la tête de dosage. La trémie et l’emballage changent avec le médicament choisi. Chaque préparation demande aussi de l’eau.',
      research_center: 'Observez la lentille à l’arrêt du carrousel. À plein service, chaque niveau réduit de ' + postPercent('fr', RESEARCH_CENTER_DISCOUNT) + ' le coût des études sur place avant le plafond des réductions cumulées.',
      clinic: 'Suivez l’arche au-dessus de la table. Les soins réduisent la maladie même quand il ne reste aucun médicament en stock.',
      market: 'Comptez les comptoirs pour connaître le nombre de places. Les réserves d’échange et les enchères sous pli fermé ouvrent au niveau ' + AUCTION_MARKET_LEVEL + '. Vu de face, le voyant à gauche signale un prix fixe et à droite une réserve. Au centre, il ne confirme ni l’un ni l’autre. La balance peut bouger sans vente.',
      commerce_district: 'Suivez le lecteur le long du registre. À plein service, chaque niveau relève de ' + postPercent('fr', COMMERCE_DAILY_BONUS) + ' les plafonds d’échange du jour. Les offres restent au marché.',
    },
  },
} as const;

export const tradeStages: Record<TradeSite, [TradePart[], TradePart[], TradePart[]]> = {
  lab: [['waterMixer', 'dosingHead', 'doseTray'], ['assayLift'], ['cleanHood', 'cleanGate']],
  research_center: [['referenceBed', 'specimenWheel', 'studyLens'], ['studyFiles'], ['studyCrown']],
  clinic: [['examBed', 'examArch', 'wardAir'], ['recoveryBed'], ['wardFilter']],
  market: [['counterA', 'priceBeam'], ['counterB', 'poolPair', 'bidBox'], ['counterC', 'feeDial']],
  commerce_district: [['dailyBook', 'limitReader', 'limitWheels'], ['crossLedger'], ['totalWheel']],
};

export function tradeParts(key: BuildingKey, level: number, recipe?: string | null): TradePart[] | undefined {
  if (!isTradeSite(key)) return;
  const [first, second, third] = tradeStages[key];
  const parts = [...first];
  if (key === 'lab' && medicine(recipe)) {
    const [feed, pack] = doseFittings[recipe];
    parts.unshift(feed);
    parts.push(pack);
  }
  if (level >= 2) parts.push(...second);
  if (level >= 3) parts.push(...third);
  parts.push('stationDesk', 'tradeDeck');
  return parts;
}
