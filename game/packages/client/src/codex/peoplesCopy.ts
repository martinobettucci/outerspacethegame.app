/** @spec docs/BACKLOG.md#O2-48 | docs/BACKLOG.md#O1-97 | docs/DESIGN_SYSTEM_APP.md §§14.134, 14.146 | docs/MANUAL_PLAN.md §10.117 */
import { SCHOOL } from '@atg/shared';
import { RUNG } from '../components/tradeMix';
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
  const bestCrew = pct(CODEX_FACTS.efficiencyPeakU);
  return fr ? {
    title: 'Trois peuples',
    paragraphs: [
      'Trois peuples partagent vos mondes. Le panneau Population et le Bilan planétaire indiquent combien de personnes de chaque peuple y vivent. Les humains et les Vess naissent, vieillissent, mangent, boivent et respirent. Les Forgés sont construits. Il leur faut des piles à combustible et un peu d’eau de refroidissement, mais ni nourriture ni air. Les Vess grandissent plus lentement et travaillent plus longtemps.',
      'Un nouveau monde natal réunit les trois peuples, dans des proportions qui varient, avec des provisions adaptées. Les colons gardent leur peuple de l’embarquement au débarquement. Dans Cabine, Qui voyage permet de faire partir un seul peuple et de lui fonder un monde.',
      'Chaque peuple vit sur ses propres réserves. Sans repas de culture, les Vess mangent de la nourriture ordinaire avec du silicium. Sans piles ou sans eau, les Forgés passent en veille. Ils gardent leur poste sans travailler et reprennent dès le ravitaillement. Le Bilan planétaire nomme la prochaine pénurie et ce qu’elle arrêtera.',
      `Un atelier doté d’une équipe construit des Forgés et révise ceux qui sont usés. Il travaille au mieux avec ${bestCrew} de ses postes occupés, et fait moins avec une équipe plus petite ou plus nombreuse. Commandez le nombre voulu dans le Bilan planétaire. Les révisions passent d’abord\u00a0: le panneau dit quelle part du travail du jour elles prennent, et la commande n’avance qu’avec le reste. Le travail avance sans interruption\u00a0: un jour peut terminer une partie d’un millier et paie cette part. Une commande sans matériaux attend simplement. Un Forgé en service s’use, deux fois plus vite sans pièces en silicium. Un Forgé usé ne travaille plus et attend sa révision. Il ne meurt pas d’usure.`,
      `Tous les postes sont ouverts à tous. Une équipe reflète les peuples du monde capables de travailler. Ses Forgés ajoutent ${pct(f.forgedOutput)} de production tant qu’ils reçoivent leurs pièces. Ses Vess économisent ${pct(f.vessSaving)} des ingrédients après ${days(f.steadyDays)} sans changement d’effectif. Après un changement, les Forgés et les Vess de l’équipe perdent ${pct(f.newTeamLoss)} de leur production pendant ${days(f.settlingDays)}. Les humains changent de poste sans perte.`,
      `Métiers. Dans le Bilan planétaire, onglet Population, une carte règle les parts des actifs\u00a0: les civils en haut, puis les ingénieurs, les médecins, les fonctionnaires et les soldats, chacun sur une ligne qui va du centre, ${pct(0)}, à son bout, ${pct(1)}. Tirez une poignée, touchez un cran ou servez-vous des flèches du clavier\u00a0: les parts avancent par pas de ${pct(RUNG/100)} et font toujours ${pct(1)}. Monter un métier prend d’abord aux civils. La forme pleine est celle d’aujourd’hui, le contour celle que vous demandez. Rien ne part avant «\u00a0Fixer les parts\u00a0», qui annonce combien de personnes seront formées, avec combien d’acier léger et en combien de temps. Si la réserve n’a pas d’acier léger, la carte le dit et la formation attend. «\u00a0Rétablir\u00a0» revient à l’ordre en vigueur.`,
      `Formation. Tous les peuples peuvent apprendre. À chaque décompte, les spécialistes en surnombre redeviennent civils. Les logements accueillent ensuite ${pct(SCHOOL.classPct/100)} des actifs, au moins ${formatPeople(lang,1)}, dans cet ordre\u00a0: ingénieurs, médecins, fonctionnaires, soldats. Chaque élève reste civil et laisse un poste vacant pendant ${days(SCHOOL.days)}. Il faut ${kg(SCHOOL.kg/1000)} d’acier léger pour ${formatPeople(lang,1)}. Sans logement en service, l’ordre attend. Sans logements au décompte, un cours commencé est perdu, sans remboursement.`,
      `Les civils assurent tous les travaux. Les ingénieurs accélèrent l’extraction ordinaire, les médecins la production de vivres et de médicaments, les fonctionnaires celle d’acier et d’eau, les soldats celle de piles. Le gain augmente avec leur part, jusqu’à ${pct(SCHOOL.maxPct/100)} pour ${pct(SCHOOL.saturationPct/100)} des actifs. Les lots supplémentaires consomment leurs ingrédients. Les colons gardent leur métier. À la retraite, il ne donne plus de gain.`,
      'Quand le silicium est épuisé, il ne reste que les arrivages à partager. Classez alors trois usages dans le Bilan planétaire\u00a0: les pièces des Forgés, les repas des Vess, puis les piles à combustible et les autres industries. Le tableau estime le résultat de chaque ordre avant que vous l’appliquiez. Les repas de secours des Vess passent toujours en premier, et une petite réserve de silicium leur est gardée.',
    ],
    facts: [
      ['Part des Forgés, puis des Vess, dans un monde natal', span],
      ['Âges des Vess, dans l’ordre enfants, actifs et seniors', f.vessAges.map(days).join(' / ')],
      ['Délai des Vess sans aucun repas', days(f.mealClock)],
      ['Un nouveau Forgé', bill(f.chassis)],
      ['Une révision', bill(f.overhaul)],
      [`Forgés construits ou révisés par jour, selon le niveau d’un atelier à sa meilleure équipe, ${bestCrew} de ses postes`, f.perDay.map((n) => formatPeople(lang, n)).join(' / ')],
      ['Usure quotidienne des Forgés, avec puis sans pièces', f.wear.map(pct).join(' / ')],
      [`Pièces en silicium pour ${formatPeople(lang, 100)} Forgés, par jour`, kg(f.parts * 100)],
      ['Réserve de silicium gardée pour les repas de secours', days(f.floorDays)],
    ],
  } : {
    title: 'Three peoples',
    paragraphs: [
      'Three peoples share your worlds. The Population panel and the planet stats page show how many of each live there. Humans and Vess are born, grow old, eat, drink and breathe. The Forged are built. They need fuel cells and a little coolant water, but neither food nor air. The Vess take longer to grow up and work for longer.',
      'A new starting world holds all three peoples, in shares that vary, with supplies to match. Settlers keep their people from boarding to landing. In the Cabin, Who travels lets one people leave alone, so that you can found a world for it.',
      'Each people lives on its own reserves. Without cultured meals, the Vess eat ordinary food with silicon. Without fuel cells or water, the Forged go on standby. They keep their posts, do no work, and start again as soon as they are supplied. The stats page names the next shortage and what it will stop.',
      `A workshop with a crew builds Forged and overhauls the worn ones. It works best with ${bestCrew} of its posts held, and does less with a smaller or a larger crew. Order the number you want on the stats page. Overhauls come first: the panel says what share of the day’s work they take, and the order moves only with the rest. The work goes on without a break: a day can finish part of a thousand, and pays for that part. An order without materials simply waits. A Forged in service wears out, twice as fast without silicon parts. A worn Forged stops working and waits for its overhaul. It does not die of wear.`,
      `Every job is open to everyone. A team has the same mix as the people of the world who can work. Its Forged add ${pct(f.forgedOutput)} to output while they receive their parts. Its Vess save ${pct(f.vessSaving)} of the ingredients after ${days(f.steadyDays)} without a change of staff. After a change, the Forged and Vess of the team lose ${pct(f.newTeamLoss)} of their output for ${days(f.settlingDays)}. Humans change posts without loss.`,
      `Trades. In the planet stats, under Population, a map sets the shares of the working adults: civilians at the top, then engineers, medics, officials and soldiers, each on a line from the centre, ${pct(0)}, to its end, ${pct(1)}. Drag a handle, touch a mark on a line or use the arrow keys: the shares move ${pct(RUNG/100)} at a time and always make ${pct(1)}. Raising a trade takes from the civilians first. The filled shape is today, the outline is what you ask for. Nothing is sent before Set shares, which says how many people will be trained, with how much light steel and how long it takes. If the store has no light steel, the map says so and the training waits. Reset returns to the order in force.`,
      `Training. All peoples can learn. At each count surplus specialists become civilians. Housing then takes ${pct(SCHOOL.classPct/100)} of adults, at least ${formatPeople(lang,1)}, in this order: engineers, medics, officials, soldiers. Each pupil remains a civilian and leaves a post empty for ${days(SCHOOL.days)}. Light steel: ${kg(SCHOOL.kg/1000)} for ${formatPeople(lang,1)} trained. Without housing in service, the order waits. Without housing at the count, a class already started is lost without refund.`,
      `Civilians can do every job. Engineers speed up ordinary mining, medics food and medicine, officials steel and water, soldiers fuel cells. The gain rises with their share to ${pct(SCHOOL.maxPct/100)} at ${pct(SCHOOL.saturationPct/100)} of working adults. Extra batches use their ingredients. Settlers keep their trades. Retired specialists give no gain.`,
      'When silicon runs out, only the arrivals are left to share. Rank three uses on the stats page: parts for the Forged, meals for the Vess, then fuel cells and other industries. The table estimates what each order gives before you apply it. The emergency meals of the Vess always come first, and a small reserve of silicon is kept for them.',
    ],
    facts: [
      ['Share of the Forged, then of the Vess, on a starting world', span],
      ['Vess age spans (children / actives / seniors)', f.vessAges.map(days).join(' / ')],
      ['Time the Vess last with no meals at all', days(f.mealClock)],
      ['One new Forged', bill(f.chassis)],
      ['One overhaul', bill(f.overhaul)],
      [`Forged built or overhauled each day, by level of a workshop at its best crew, ${bestCrew} of its posts`, f.perDay.map((n) => formatPeople(lang, n)).join(' / ')],
      ['Forged worn out each day, with parts, then without', f.wear.map(pct).join(' / ')],
      [`Silicon parts for ${formatPeople(lang, 100)} Forged, each day`, kg(f.parts * 100)],
      ['Silicon reserve kept for emergency meals', days(f.floorDays)],
    ],
  };
}
