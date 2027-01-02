/** @spec docs/BACKLOG.md#O2-57 | docs/BACKLOG.md#O2-58 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-44 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191 | docs/DESIGN_SYSTEM_APP.md §14.193 | docs/MANUAL_PLAN.md §10.171 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @spec docs/BACKLOG.md#O5-33 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.117, 14.129 | docs/MANUAL_PLAN.md §10.98 */
/** @spec docs/BACKLOG.md#O1-100 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
import { ageGuide } from '../i18n/ageLabels';
/** @spec docs/BACKLOG.md#O5-27 | docs/MANUAL_PLAN.md §§10.98, 10.128 */
/** @spec docs/BACKLOG.md#O2-48 | docs/BACKLOG.md#O1-97 | docs/DESIGN_SYSTEM_APP.md §§14.134, 14.146 | docs/MANUAL_PLAN.md §10.117 */
import { SCHOOL } from '@atg/shared';
import { schoolGuide } from '../i18n/tradeLabels';
/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12/§19 | docs/MANUAL_PLAN.md §5/§10.98 | docs/DESIGN_SYSTEM_APP.md §14.117 */
import { formatMetric, formatPeople, type L } from '../i18n/displayUnits';
import { peopleLabels } from '../i18n/peopleLabels';
import { CODEX_FACTS } from './facts';

/** The peoples of a world, for the Population chapter. Every figure is read from the live rules. */
export function peoplesCopy(lang: L) {
  const f = CODEX_FACTS.peoples, words = peopleLabels[lang], fr = lang === 'fr';
  const pct = (share: number) => `${formatMetric(lang, Math.round(share * 1000) / 10, '', 0)}${fr ? '\u00a0' : ''}%`;
  const days = (n: number) => fr ? `${n} jour${n > 1 ? 's' : ''} de jeu` : `${n} game day${n > 1 ? 's' : ''}`;
  const kg = (tons: number) => formatMetric(lang, tons * 1000, 'kg', Number.isInteger(Math.round(tons * 1e7) / 1e4) ? 0 : 1);
  const bill = (cost: Readonly<Record<string, number>>) =>
    Object.entries(cost).map(([key, tons]) => `${words.goods[key as 'silicon']} ${kg(tons)}`).join(' · ');
  const [forgedLow, forgedHigh, vessLow, vessHigh] = f.shares.map((share) => pct(share));
  const span = `${forgedLow} – ${forgedHigh} / ${vessLow} – ${vessHigh}`;
  const ages = ageGuide(lang, [CODEX_FACTS.childDays, CODEX_FACTS.activeDays, CODEX_FACTS.seniorDays],
    f.vessAges, f.wear, f.forecastDays, pct(f.wearWarning));
  const training = schoolGuide(lang, days);
  const stores = CODEX_FACTS.flight.needs.forged;
  const coolant = formatMetric(lang, stores.water * 1000, 'kg', 2);
  const cells = formatMetric(lang, stores.cells * 1000, 'kg', 2);
  const water = days(CODEX_FACTS.waterClockDays), food = days(CODEX_FACTS.foodClockDays);
  const half = pct(f.recycle.inService), quarter = pct(f.recycle.worn);
  const bestCrew = pct(CODEX_FACTS.efficiencyPeakU);
  return fr ? {
    title: 'Trois peuples',
    paragraphs: [
      'Trois peuples partagent vos mondes. Le panneau Population et le Bilan planétaire indiquent combien de personnes de chaque peuple y vivent. Les humains et les Vess naissent, vieillissent, mangent, boivent et respirent. Les Forgés sont construits. Il leur faut des piles à combustible et un peu d’eau de refroidissement, mais ni nourriture ni air. Les Vess grandissent plus lentement et travaillent plus longtemps.',
      ...ages,
      'Un nouveau monde natal réunit les trois peuples, dans des proportions qui varient, avec des provisions adaptées. Les colons gardent leur peuple de l’embarquement au débarquement. Dans Cabine, Qui voyage permet de faire partir un seul peuple et de lui fonder un monde.',
      'Le Bilan planétaire annonce les pénuries au-dessus des onglets. Si l’air est irrespirable et que l’oxygène manque malgré les arrivages, les Humains et les Vess meurent aussitôt.',
      `Quand les réserves sont vides et que les arrivages ne suffisent plus, les Humains et les Vess touchés ont ${water} sans eau et ${food} sans vivres.`,
      'Chaque jour, les enfants et les seniors meurent d’abord, en proportion de leurs effectifs réunis. Les adultes ne sont touchés qu’une fois ces deux groupes épuisés. Une livraison tardive peut sauver les équipes et laisser très peu d’enfants.',
      `Quand les Forgés restent seuls, Population montre les constructions, l’usure et les révisions. Les courbes des peuples absents, les naissances et la santé disparaissent. Chaque Forgé en service demande ${coolant} d’eau de refroidissement et ${cells} de piles par jour de jeu. Si l’une des deux manque, il passe en veille. Il reprend le travail dès qu’il a les deux. Sans pièces en silicium, il s’use plus vite.`,
      `Un atelier doté d’une équipe construit des Forgés, révise ceux qui sont usés et recycle ceux que vous lui confiez. Il travaille au mieux avec ${bestCrew} de ses postes occupés, et fait moins avec une équipe plus petite ou plus nombreuse. Ouvrez Forgés dans son panneau pour lire ses coûts et commander le nombre voulu. Le recyclage passe d’abord, puis les révisions. Le panneau dit quelle part du travail du jour les révisions prennent, et la commande de nouveaux Forgés n’avance qu’avec le reste. Le travail avance sans interruption\u00a0: un jour peut terminer une partie d’un millier et paie cette part. Une commande sans matériaux attend simplement. Un Forgé usé ne travaille plus et attend sa révision. Il ne meurt pas d’usure.`,
      `Recycler démonte des Forgés pour réduire la population et récupérer des matériaux. Choisissez un nombre, lisez le bilan, puis confirmez. Les usés partent d’abord, puis ceux en service. Un Forgé en service rend ${half} de l’acier et du silicium de sa construction, un usé ${quarter}. Les piles à combustible ne reviennent jamais. Les Forgés partent jour après jour, et la matière entre en magasin au même rythme, même si le magasin est plein. Les adultes libres reprennent d’abord les postes\u00a0: un poste se vide seulement quand personne ne peut le reprendre, et le bilan le compte. Un monde garde son dernier habitant. Vous pouvez arrêter à tout moment\u00a0: ce qui est fait reste fait.`,
      `Tous les postes sont ouverts à tous. Une équipe reflète les peuples du monde capables de travailler. Ses Forgés ajoutent ${pct(f.forgedOutput)} de production tant qu’ils reçoivent leurs pièces. Ses Vess économisent ${pct(f.vessSaving)} des ingrédients après ${days(f.steadyDays)} sans changement d’effectif. Après un changement, les Forgés et les Vess de l’équipe perdent ${pct(f.newTeamLoss)} de leur production pendant ${days(f.settlingDays)}. Les humains changent de poste sans perte.`,
      ...training,
      `Les civils assurent tous les travaux. Les ingénieurs accélèrent l’extraction ordinaire, les médecins la production de vivres et de médicaments, les fonctionnaires celle d’acier et d’eau, les soldats celle de piles. Le gain augmente avec leur part, jusqu’à ${pct(SCHOOL.maxPct/100)} pour ${pct(SCHOOL.saturationPct/100)} des actifs. Les lots supplémentaires consomment leurs ingrédients. Les colons gardent leur métier. À la retraite, il ne donne plus de gain.`,
      'Quand le stock de silicium est vide, les arrivages vont d’abord aux pièces des Forgés. Les fermes et les autres industries se partagent le reste en proportion de leurs besoins.',
    ],
    facts: [
      ['Part des Forgés, puis des Vess, dans un monde natal', span],
      ['Âges des Vess, dans l’ordre enfants, actifs et seniors', f.vessAges.map(days).join(' / ')],
      ['Un nouveau Forgé', bill(f.chassis)],
      ['Une révision', bill(f.overhaul)],
      ['Rendu par le recyclage, en service puis usé\u00a0: acier léger et silicium d’un neuf', `${half} / ${quarter}`],
      [`Forgés construits, révisés ou recyclés par jour, selon le niveau d’un atelier à sa meilleure équipe, ${bestCrew} de ses postes`, f.perDay.map((n) => formatPeople(lang, n)).join(' / ')],
      ['Usure quotidienne des Forgés éveillés, avec puis sans pièces', f.wear.map(pct).join(' / ')],
      [`Pièces en silicium pour ${formatPeople(lang, 100)} Forgés, par jour`, kg(f.parts * 100)],
    ],
  } : {
    title: 'Three peoples',
    paragraphs: [
      'Three peoples share your worlds. The Population panel and the planet stats page show how many of each live there. Humans and Vess are born, grow old, eat, drink and breathe. The Forged are built. They need fuel cells and a little coolant water, but neither food nor air. The Vess take longer to grow up and work for longer.',
      ...ages,
      'A new starting world holds all three peoples, in shares that vary, with supplies to match. Settlers keep their people from boarding to landing. In the Cabin, Who travels lets one people leave alone, so that you can found a world for it.',
      'Planet stats shows shortages above the tabs. Where the air is unbreathable, an empty oxygen store and insufficient deliveries kill Humans and Vess at once.',
      `Once a store is empty and deliveries fall short, the Humans and Vess affected have ${water} without water and ${food} without food.`,
      'Each day, children and seniors die first, in proportion to their numbers together. Adults are lost only after both groups are gone. A late delivery can save the workforce but leave very few children.',
      `When only the Forged remain, Population shows construction, wear and overhauls. Births, health and the charts of absent peoples disappear. Each Forged in service needs ${coolant} of coolant water and ${cells} of fuel cells per game day. If either runs out, they go on standby. They resume work when both are available. Without silicon parts they wear out faster.`,
      `A workshop with a crew builds Forged, overhauls the worn ones and recycles those you give it. It works best with ${bestCrew} of its posts held, and does less with a smaller or a larger crew. Open Forged in its panel to read its costs and order the number you want. Recycling comes first, then overhauls. The panel says what share of the day’s work overhauls take, and the order of new Forged moves only with the rest. The work goes on without a break: a day can finish part of a thousand, and pays for that part. An order without materials simply waits. A worn Forged stops working and waits for its overhaul. It does not die of wear.`,
      `Recycle takes Forged apart to lower the population and get material back. Choose a number, read the review, then confirm. Worn ones leave first, then those in service. A Forged in service gives back ${half} of the steel and silicon used to build it, a worn one ${quarter}. The fuel cells never come back. The Forged leave day by day, and the material reaches the store at the same pace, even when the store is full. Free adults take over the posts first: a post empties only when nobody can take it, and the review counts it. A world keeps its last inhabitant. You can stop at any time: what is done stays done.`,
      `Every job is open to everyone. A team has the same mix as the people of the world who can work. Its Forged add ${pct(f.forgedOutput)} to output while they receive their parts. Its Vess save ${pct(f.vessSaving)} of the ingredients after ${days(f.steadyDays)} without a change of staff. After a change, the Forged and Vess of the team lose ${pct(f.newTeamLoss)} of their output for ${days(f.settlingDays)}. Humans change posts without loss.`,
      ...training,
      `Civilians can do every job. Engineers speed up ordinary mining, medics food and medicine, officials steel and water, soldiers fuel cells. The gain rises with their share to ${pct(SCHOOL.maxPct/100)} at ${pct(SCHOOL.saturationPct/100)} of working adults. Extra batches use their ingredients. Settlers keep their trades. Retired specialists give no gain.`,
      'When the silicon store is empty, incoming silicon goes to parts for the Forged first. Farms and other industries share the rest in proportion to their needs.',
    ],
    facts: [
      ['Share of the Forged, then of the Vess, on a starting world', span],
      ['Vess age spans (children / actives / seniors)', f.vessAges.map(days).join(' / ')],
      ['One new Forged', bill(f.chassis)],
      ['One overhaul', bill(f.overhaul)],
      ['Given back by recycling, in service then worn: light steel and silicon of a new one', `${half} / ${quarter}`],
      [`Forged built, overhauled or recycled each day, by level of a workshop at its best crew, ${bestCrew} of its posts`, f.perDay.map((n) => formatPeople(lang, n)).join(' / ')],
      ['Daily wear among awake Forged, with parts, then without', f.wear.map(pct).join(' / ')],
      [`Silicon parts for ${formatPeople(lang, 100)} Forged, each day`, kg(f.parts * 100)],
    ],
  };
}
