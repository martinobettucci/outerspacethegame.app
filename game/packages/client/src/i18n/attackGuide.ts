/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.189 | docs/MANUAL_PLAN.md §10.167 */
import { COMBAT } from '@atg/shared';
import { attackWords } from './meetingAttack';

const kept = Math.round(COMBAT.salvageFraction * 100);
const en = attackWords.en, fr = attackWords.fr;

/** The protection belongs with the departure, the rest with its key. */
export const attackGuide = {
  en: {
    shield: 'If your account still has its initial protection, ships docked at a meeting lose it until they leave the point. Your worlds and your other ships keep it. The review of the departure warns you.',
    strike: `While both fleets are docked, either captain can press ${en.key}, at the bottom of the meeting window. Read what it does, then press ${en.confirm}. The meeting and the table end and nothing changes hands. You need an armed ship here with crew and fuel, and a docked ship opposite besides the commander. If the fleets change while you read, read again.`,
    fight: `A battle opens at the point. Docked ships of both sides are in it and both sides can fire. Press ${en.battle} to follow it and give orders. Ships keep the orders they had. An unarmed ship tries to escape. Armed ships waiting beyond the berths fight, unarmed ones go home. Both commanders go home at once and cannot be hit.`,
    stake: `A destroyed ship is lost with its cargo and passengers. Its debris holds ${kept}% of its cargo and of the mass used to build it. You can board a ship without fuel or crew and take it with its cargo. A ship that gets away keeps everything.`,
    told: 'Only the captain attacked learns who struck, in your conversation and in a battle report. Debris names nobody. If you are away, your ships follow their orders and the reports wait for you. If your account still has its initial protection, an attack by you ends it everywhere.',
  },
  fr: {
    shield: 'Si votre compte a encore sa protection initiale, les vaisseaux à quai pendant un rendez-vous la perdent jusqu’à ce qu’ils quittent le point. Vos mondes et vos autres vaisseaux la gardent. La vérification du départ vous prévient.',
    strike: `Tant que les deux flottes sont à quai, chaque capitaine peut appuyer sur ${fr.key}, en bas de la fenêtre du rendez-vous. Lisez ce qui va se passer puis appuyez sur ${fr.confirm}. Le rendez-vous et la table prennent fin et rien ne change de main. Il vous faut sur place un vaisseau armé avec équipage et carburant, et en face un vaisseau à quai autre que le commandant. Si les flottes changent pendant la lecture, relisez.`,
    fight: `Une bataille s’ouvre sur place. Les vaisseaux à quai des deux camps y sont pris et les deux camps peuvent tirer. Appuyez sur ${fr.battle} pour la suivre et donner vos ordres. Les vaisseaux gardent les ordres qu’ils avaient. Un vaisseau sans arme tente de fuir. Les vaisseaux armés qui attendaient au-delà des places se battent, les autres rentrent. Les deux commandants rentrent aussitôt et ne peuvent pas être touchés.`,
    stake: `Un vaisseau détruit est perdu avec sa cargaison et ses passagers. Ses débris contiennent ${kept} % de sa cargaison et de la masse qui a servi à le construire. Vous pouvez aborder un vaisseau sans carburant ou sans équipage et le prendre avec sa cargaison. Un vaisseau qui s’échappe garde tout.`,
    told: 'Seul le capitaine attaqué apprend qui a frappé, dans votre conversation et dans un rapport de bataille. Les débris ne nomment personne. En votre absence, vos vaisseaux suivent leurs ordres et les rapports vous attendent. Si votre compte a encore sa protection initiale, une attaque de votre part y met fin partout.',
  },
};
