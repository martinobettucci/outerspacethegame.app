/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
import type { BuildingKey } from '@atg/shared';

export const generatorTools = {
  en: {
    parts: 'Generator parts',
    traverse: ['Tracking gear', 'This gear follows the sideways tilt of the panels. The red mark shows its position.'],
    tilt: ['Tilt gear', 'This gear follows the other direction of tilt. Together the gears aim the panels at the sun.'],
    inverter: ['Inverter', 'The inverter changes the current from the panels. The fan cools the windings.'],
    solarMeter: ['Switchboard', 'The needle follows the power delivered by the field. The fuses below protect the circuits.'],
    fuelRack: ['Cell rack', 'The contacts on top connect each fuel cell to the supply. Read the actual output in the power panel.'],
    secondBank: ['Second inverter', 'The extra windings and fan handle more current alongside the first inverter.'],
    bus: ['Distribution bars', 'The bars carry the current above the switchboard. The pale supports keep them insulated.'],
    yaw: ['Yaw ring', 'The toothed ring turns the nacelle into the wind. Look under the drive to see it turn.'],
    pitch: ['Blade control', 'The lever follows the angle of the blades. In a storm they turn to catch less wind.'],
    gears: ['Gearbox', 'The pins on the large wheel drive the smaller wheel. The smaller shaft turns faster.'],
    brake: ['Disc brake', 'The disc turns with the blades. The brake holds the shaft when the turbine stops.'],
    alternator: ['Generator', 'Magnets turn inside the copper windings to produce current.'],
    cartridges: ['Cell cradle', 'The leads supply the fuel cells in the cradle. The light follows the output.'],
    radiator: ['Cooling circuit', 'The fan draws air through the fins to cool the return line.'],
    rectifier: ['Power converter', 'The upper stage supplies the cell cradle when the generator delivers more power.'],
    guide: [
      'Open Machinery and turn the view to look inside. Touch a part or choose its name under Parts.',
      'At the solar field, follow the tracking gears, then the windings, switchboard and fuel cells. An upgrade adds another inverter, then distribution bars. The panels lie flat in a storm and at night. The field can still deliver power at night because its output uses the daylight over the game day.',
      'At the turbine, look under the drive for the yaw ring and above it for the brake and gearbox. The smaller wheel turns the magnets inside the generator. A cooling circuit and then a power converter appear as the turbine grows. In a storm, the blade control turns while the shaft can keep spinning.',
      'Both machines run without a crew. A full store stops them. The cells show where the power goes. Read the output in the power panel and the reserve in storage.',
    ],
  },
  fr: {
    parts: 'Pièces du générateur',
    traverse: ['Roue de suivi', 'Cette roue suit le basculement latéral des panneaux. Le repère rouge indique sa position.'],
    tilt: ['Roue d’inclinaison', 'Cette roue suit le basculement dans l’autre sens. Ensemble, les roues orientent les panneaux vers le soleil.'],
    inverter: ['Onduleur', 'L’onduleur transforme le courant des panneaux. Le ventilateur refroidit les bobines.'],
    solarMeter: ['Tableau électrique', 'L’aiguille suit la puissance fournie par le champ. Les fusibles en dessous protègent les circuits.'],
    fuelRack: ['Râtelier de piles', 'Les contacts du haut relient chaque pile à l’alimentation. Lisez la production dans le panneau d’énergie.'],
    secondBank: ['Second onduleur', 'Les bobines et le ventilateur supplémentaires permettent de traiter plus de courant.'],
    bus: ['Barres de distribution', 'Les barres conduisent le courant au-dessus du tableau. Les supports clairs les isolent.'],
    yaw: ['Couronne d’orientation', 'La couronne dentée oriente la nacelle face au vent. Regardez sous la transmission pour la voir tourner.'],
    pitch: ['Commande des pales', 'Le levier suit l’angle des pales. Par gros temps, elles pivotent pour prendre moins de vent.'],
    gears: ['Multiplicateur', 'Les dents de la grande roue entraînent la petite. Son arbre tourne plus vite.'],
    brake: ['Frein à disque', 'Le disque tourne avec les pales. Le frein bloque l’arbre à l’arrêt de l’éolienne.'],
    alternator: ['Alternateur', 'Les aimants tournent dans les bobines de cuivre pour produire du courant.'],
    cartridges: ['Berceau des piles', 'Les câbles alimentent les piles dans leur berceau. Le voyant suit la production.'],
    radiator: ['Circuit de refroidissement', 'Le ventilateur aspire l’air à travers les ailettes pour refroidir le circuit de retour.'],
    rectifier: ['Convertisseur', 'L’étage du haut alimente le berceau des piles quand l’alternateur fournit plus de puissance.'],
    guide: [
      'Ouvrez Machines et faites pivoter la vue pour regarder à l’intérieur. Touchez une pièce ou choisissez son nom dans Pièces.',
      'Au champ solaire, suivez les roues de réglage, les bobines, le tableau électrique et les piles. Le champ reçoit un autre onduleur, puis des barres de distribution. Les panneaux se mettent à plat par gros temps et la nuit. Le champ peut encore produire la nuit car sa production tient compte de l’ensoleillement sur la journée de jeu.',
      'Dans l’éolienne, cherchez la couronne sous la transmission, puis le frein et le multiplicateur au-dessus. La petite roue entraîne les aimants de l’alternateur. L’éolienne reçoit un circuit de refroidissement, puis un convertisseur. Par gros temps, la commande des pales pivote et l’arbre peut continuer de tourner.',
      'Ces machines fonctionnent sans équipe. Un stock plein les arrête. Les piles montrent où va le courant. Lisez la production dans le panneau d’énergie et la réserve dans le stock.',
    ],
  },
} as const;

export type GeneratorPart = Exclude<keyof typeof generatorTools.en, 'parts' | 'guide'>;
const fittings: Partial<Record<BuildingKey, GeneratorPart[][]>> = {
  solar_field: [['traverse', 'tilt', 'inverter', 'solarMeter', 'fuelRack'], ['secondBank'], ['bus']],
  wind_turbine: [['yaw', 'pitch', 'gears', 'brake', 'alternator', 'cartridges'], ['radiator'], ['rectifier']],
};
export const generatorParts = (key: BuildingKey, level: number) => fittings[key]?.slice(0, level).flat();
const names = new Set<string>(Object.values(fittings).flat(2));
export const generatorPart = (id: string): id is GeneratorPart => names.has(id);
