/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
export const waterPlant = {
  en: {
    key: 'Parts',
    clear: 'Close part description',
    feed: ['Feed tanks', 'The paired necks take hydrogen and the single neck takes oxygen. For heavy water, the broad inlet takes water and the other tank supplies deuterium.'],
    filter: ['Filter bed', 'Water passes down through the pale sand and dark carbon layers. The pump draws it from the bottom.'],
    guide: [
      'The map building stands at the back. In front, look through the cut vessel to the sand and carbon in the filter. Follow the water up the pipe to the channel. The bridge stops to lower its probe. The tank at the outlet receives the draw. The narrow tubes show circulation. Read the world’s stock in the resource panel.',
      'Choose Machinery in the inspection. Touch a part or choose its name under Parts. A second pump joins the first as the plant grows. The flow meter comes with a sampling stop in the middle of the channel. Look for the curved return pipe on the heavy water line.',
      'To stop the plant, move the crew slider all the way left and choose Apply. To restart, restore the recommended crew and apply again. Damage does not lower the output, but a destroyed plant makes nothing. If an ingredient runs out, the line stops and the working lights go out. With the picture held, the lights and sound still tell you when the plant is working.',
    ],
    machine: 'Pumps and sampler',
    parts: 'Water plant equipment',
    bridge: ['Sampling bridge', 'The probe dips only while the bridge is stopped.'],
    fans: ['Cooling fans', 'The fans draw air through the condenser.'],
    pump: ['Feed pump', 'The rocking beam lifts water into the channel.'],
    second: ['Second pump', 'The pump on the left feeds the same line on the return stroke.'],
    meter: ['Flow meter', 'The pointer moves when the outlet opens. The bridge also samples the centre of the channel.'],
    bend: ['Return bend', 'The curved pipe carries the mix through a second pass for heavy water.'],
  },
  fr: {
    key: 'Pièces',
    clear: 'Fermer la description de la pièce',
    feed: ['Cuves d’alimentation', 'Le double col reçoit l’hydrogène, le col simple reçoit l’oxygène. Pour l’eau lourde, l’entrée large reçoit l’eau et l’autre cuve fournit le deutérium.'],
    filter: ['Lit filtrant', 'L’eau traverse le sable clair puis le charbon sombre. La pompe la reprend au fond du filtre.'],
    guide: [
      'Le bâtiment de la carte se trouve au fond. Devant lui, la cuve en coupe révèle le sable et le charbon du filtre. Suivez l’eau qui monte dans la conduite jusqu’au canal. Le pont s’arrête pour plonger sa sonde. Une citerne reçoit l’eau à la sortie. Les tubes étroits montrent la circulation de l’eau. Consultez le stock du monde dans le panneau des ressources.',
      'Dans l’inspection, ouvrez Machines. Touchez une pièce ou choisissez son nom dans Pièces. Une seconde pompe vient épauler la première quand la station grandit. Le débitmètre accompagne un arrêt de prélèvement au milieu du canal. Le coude de retour indique la production d’eau lourde.',
      'Pour arrêter la station, ramenez le curseur d’effectif tout à gauche et choisissez Appliquer. Pour redémarrer, rétablissez l’effectif conseillé et validez. Les dégâts ne réduisent pas la production, mais une station détruite ne fait plus rien. Si un ingrédient vient à manquer, la ligne s’arrête et les voyants de travail s’éteignent. Même sur une image fixe, les voyants et le son signalent une station en marche.',
    ],
    machine: 'Pompes et sonde',
    parts: 'Équipement de la station de pompage',
    bridge: ['Pont de prélèvement', 'La sonde plonge seulement quand le pont est à l’arrêt.'],
    fans: ['Ventilateurs', 'Ils font circuler l’air dans le condenseur.'],
    pump: ['Pompe d’alimentation', 'Le balancier fait monter l’eau dans le canal.'],
    second: ['Seconde pompe', 'La pompe de gauche alimente le même circuit au retour du balancier.'],
    meter: ['Débitmètre', 'L’aiguille bouge au soutirage. Le pont prélève aussi au centre du canal.'],
    bend: ['Coude de retour', 'Le tuyau courbe fait repasser le mélange dans le circuit pour produire de l’eau lourde.'],
  },
} as const;

export type WaterPart = 'pump' | 'second' | 'meter' | 'fans' | 'bridge' | 'bend' | 'feed' | 'filter';

export function waterParts(level: number, recipe: string | null): WaterPart[] {
  const parts: WaterPart[] = ['feed', 'filter', 'pump'];
  if (level >= 2) parts.push('second');
  parts.push('fans', 'bridge');
  if (level >= 3) parts.push('meter');
  if (recipe === 'heavy_water') parts.push('bend');
  return parts;
}
