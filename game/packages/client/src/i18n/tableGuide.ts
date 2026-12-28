/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.186 | docs/MANUAL_PLAN.md §10.165 */
import { TABLE_GRACE_MS, TABLE_LINES, VEHICLE_CARGO_CONTAINERS } from '@atg/shared';

const seconds = TABLE_GRACE_MS / 1000;
const { s, m, l } = VEHICLE_CARGO_CONTAINERS;

export const tableGuide = {
  en: {
    sit: `When both fleets are docked at a meeting, open Deep space meeting and press Sit at the table. Both captains must be there. If you leave or lose the connection for ${seconds} real seconds, your agreement falls. Your offer comes back when you sit again. The table closes when the docking ends.`,
    offer: `Choose goods in My holds. A whole piece goes on the table with one press and comes off with another. For a resource, several pieces or passengers, enter the amount, in kg or T. An offer holds up to ${TABLE_LINES} lines. Nothing leaves your ships before the exchange, so you can still use or lose these goods.`,
    goods: 'You can give resources, freight items, accessories, ship parts, plans, packed vehicles, ground units in the hold, passengers and characters without a post. Under each ship, Stays aboard says what you cannot give and why. Only you see your holds. The other captain sees what you put on the table.',
    room: `Each side reads Fits or what is missing. The goods you give make room first. A started tonne of a resource or one piece takes a container. A vehicle takes ${s}, ${m} or ${l} by its size. Passengers need seats on a civil ship that is empty or carries people from the same world. The fleet that takes them needs food, water and oxygen for all its passengers until home. A warning about your fuel or crew supplies does not stop you.`,
    agree: 'Read both offers, then press Agree to this exchange. Press again to take it back. If an offer, the cargo behind it or a docked ship changes, both agreements are cancelled and the screen says why. When both captains agree, everything changes hands at once.',
    value: 'The reference value of each side comes from the census. It is advice. People have no price. You can agree to an uneven exchange, and there is no fee. The daily limit of a new captain applies, and a first exchange ends the initial protection of both. The conversation keeps what each captain gave and received. Nobody else sees it.',
  },
  fr: {
    sit: `Quand les deux flottes sont amarrées au rendez-vous, ouvrez Rendez-vous en espace libre et appuyez sur S’asseoir à la table. Les deux capitaines doivent être présents. Si vous partez ou perdez la connexion pendant ${seconds} secondes réelles, votre accord tombe. Votre offre revient quand vous reprenez place. La table ferme à la fin de l’amarrage.`,
    offer: `Choisissez des biens dans Mes soutes. Une pièce entière se pose sur la table d’un geste et se retire d’un autre. Pour une ressource, plusieurs pièces ou des passagers, saisissez la quantité, en kg ou en T. Une offre reçoit jusqu’à ${TABLE_LINES} lignes. Rien ne quitte vos vaisseaux avant l’échange. Vous pouvez donc encore utiliser ou perdre ces biens.`,
    goods: 'Vous pouvez donner des ressources, des objets de fret, des accessoires, des pièces de vaisseau, des plans, des véhicules emballés, des unités au sol rangées en soute, des passagers et des personnages sans poste. Sous chaque vaisseau, Reste à bord indique ce que vous ne pouvez pas donner et pourquoi. Vous seul voyez vos soutes. L’autre capitaine voit ce que vous posez sur la table.',
    room: `Chaque côté indique Tout tient ou ce qui manque. Les biens donnés libèrent d’abord leur place. Une tonne entamée de ressource ou une pièce prend un conteneur. Un véhicule en prend ${s}, ${m} ou ${l} selon sa taille. Les passagers ont besoin de places sur un vaisseau civil vide ou qui transporte des gens du même monde. La flotte qui les prend doit avoir de la nourriture, de l’eau et de l’oxygène pour tous ses passagers jusqu’au retour. Un avertissement sur votre carburant ou les vivres de l’équipage ne vous arrête pas.`,
    agree: 'Lisez les deux offres puis appuyez sur Accepter cet échange. Appuyez encore pour revenir sur votre accord. Si une offre, la cargaison qui la porte ou un vaisseau à quai change, les deux accords sont annulés et l’écran dit pourquoi. Quand les deux capitaines sont d’accord, tout change de main en même temps.',
    value: 'La valeur de référence de chaque côté vient du recensement. C’est un conseil. Les gens n’ont pas de prix. Un échange inégal est permis et il n’y a pas de frais. La limite quotidienne d’un nouveau capitaine s’applique, et un premier échange met fin à la protection initiale des deux. La conversation garde ce que chaque capitaine a donné et reçu. Personne d’autre ne le voit.',
  },
};
