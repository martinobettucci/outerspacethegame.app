/** @spec docs/BACKLOG.md#O5-5b | docs/OPTIONAL_SERVICES.md §5.4 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.39 | docs/MANUAL_PLAN.md §10.18 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { BookKey } from 'lucide-react';
import {
  worldCharter as cp,
  GRADE_TICKETS as grades,
  CHARTER_QUOTE_MINUTES,
  POISON_CHANCE,
  COLONY_MIN_SETTLERS,
} from '@atg/shared';
import type { CodexSection } from './sections';
const amount = (n: number) => '€' + (n / 100).toFixed(2);
function Guidelines() {
  return (
    <>
      <p>
        Press R to open Registry. This optional development counter simulates an order. No real card,
        wallet or payment is involved. You can also settle a wild world with an expedition, trade for one,
        or conquer one.
      </p>
      <p>
        File a survey for one world ({amount(cp.BASE_CENTS[1])}) or five ({amount(cp.BASE_CENTS[5])}). Each
        planet has an independent draw. The chart estimates distances from the centre of your current
        worlds. Half the ordinary distances are below {cp.MEDIAN_RADIUS} pc before checks for obstacles.
        Check your loaded range.
      </p>
      <p>
        A minimum grade raises only lower rolls to the chosen grade. Supplements apply per world.{' '}
        {(['E', 'D', 'C'] as const)
          .map((g) => g + ' +' + amount(cp.MINIMUM_GRADE_CENTS_PER_WORLD[g]))
          .join(' · ')}
        . The chance of A remains {grades.A}% and B remains {grades.B}%.
      </p>
      <p className="ls-codex-warn">
        Climate and size stay uncertain. A poison draw ({POISON_CHANCE * 100}%) is orbital only. Use a Nox
        winch. No landing, settlers or surface industry. Another title may end the last-world protection of
        a starter.
      </p>
      <p>
        Review the amount, arm the switch and confirm. A quote lasts {CHARTER_QUOTE_MINUTES} real minutes
        regardless of game speed. Cancel to change it. Reopen Registry after a lost connection to retrieve
        a pending order or look up a filed receipt in the archive.
      </p>
      <p>
        A title gives you the site. Fly in water, food and construction materials. Unload the supplies at
        the surface. Bring at least {COLONY_MIN_SETTLERS} surviving passengers on Civil transports. Carry a
        margin for accidents. A hostile surface needs one day of oxygen for those passengers on the ground.
        Include the oxygen drawn by hovering ships. The cabin gauges use the full groups you selected and
        show how many days their reserves will last.
      </p>
      <p>
        Check both ports before launch. Travel can end in hover even if there is enough fuel. A newly built
        port can be too small to take its own returning ship. The dock forecast describes current berths
        and does not reserve a place.
      </p>
      <p>
        Land the transports and open the passenger controls. Select any other transports needed at the same
        berth, review the combined manifest and disembark. Every selected passenger leaves their Civil
        ship. Ships and crews stay. You receive no new stores, buildings or technology. Later boarding and
        disembarkation require an active spaceport. The last resident leaving may end your title.
      </p>
      <p>
        Plan the first workshop before you disembark. Compare the voyage with the water and food on the
        surface. A freighter can land ahead of the passengers and wait with building supplies. The first
        mine needs both research and construction materials. Unload them in the Hold at the destination.
        The planet can only spend what has reached the ground.
      </p>
    </>
  );
}
export const RegisteredPlanets: CodexSection = {
  id: 'registry',
  title: 'Planetary registry',
  icon: <BookKey size={18} />,
  Body: Guidelines,
};
