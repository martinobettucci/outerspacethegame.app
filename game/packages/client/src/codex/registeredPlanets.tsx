/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
/** @spec docs/BACKLOG.md#O2-23 | docs/FLIGHT.md §19.2 | docs/DESIGN_GUIDE.md §8.6 | docs/GAME_BOOK.md §14 | docs/DESIGN_SYSTEM_APP.md §14.45 | docs/MANUAL_PLAN.md §10.23 */
/** @spec docs/BACKLOG.md#O1-32 | docs/GAME_BOOK.md §17 | docs/DESIGN_SYSTEM_APP.md §14.44 | docs/MANUAL_PLAN.md §10.23 | docs/OPTIONAL_SERVICES.md §7.4 | docs/ASSET_PIPELINE.md §10 */
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @spec docs/BACKLOG.md#O5-5b | docs/OPTIONAL_SERVICES.md §5.4 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.39 | docs/MANUAL_PLAN.md §10.18 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { BookKey } from 'lucide-react';
import {
  custodyClock,POD_MIN_ACCOUNT_AGE_DAYS,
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
      <h3>Custody at the port</h3>
      <p>
        Open Registry with R, then Custody, or follow the link from the warehouse. Select a world
        and compare the short serial beside each name. In Goods &amp; plans you can deposit
        loose private items and printed plans. Remove public offers first.
        The local simulation opens when your account reaches {POD_MIN_ACCOUNT_AGE_DAYS} real days.
        Check the displayed date if it is still too early.
      </p>
      <p>
        Review packing and read the terms. You can go back until you confirm.
        Once signed, the selected copy stays in its slot. Only the other copies can be loaded,
        used or sold. The clamps close after {custodyClock.PACK_HOURS} game hours.
        Damage to its warehouse interrupts packing. A sealed copy can still be lost to
        conquest, extinction or a supernova. Clear every holding before selling or leaving a world.
      </p>
      <p>
        Open Receipts to check the history. Once sealed you can choose your own account
        under Review release and confirm to recover the same copy immediately. After
        {' '}{custodyClock.FIRST_HOLDER_DAYS} real days under seal, you can instead select
        a player docked here. That player collects it from Market, Claims, at the same port.
        Leave room on the ship. Game speed changes the packing wait only.
      </p>
      <h3>Vehicles and personnel</h3>
      <p>
        Use Ships or Ground units to inspect a reserve. In Trade, move the vehicle out of
        surface storage into an active private warehouse on your own planet. Read the
        plate for space by size, damage and mounted equipment. Store the ship with
        its hold empty, passengers disembarked and orders stopped. Storing releases the crew.
        A vehicle under seal still uses a place. Its fittings, tank, life support and any
        existing damage go with it. Use Inspect seal from Fleet or Defense to return to the record.
        On the record, choose Inspect to bring the model onto the table. Drag or use
        the arrows to turn and tilt. Use the wheel, the fader or the plus and minus
        keys to zoom. Home resets the view. Escape returns to the same record.
        The flat preview is available without 3D. Neither view changes the order.
      </p>
      <p>
        Personnel lists officers without a post. Their contracts stay with the account.
        Read the binding date before packing. A person already held cannot take a post or
        enter a sale. A warehouse hit cannot affect an independent personnel pass.
      </p>
      <p>
        Once the initial restriction ends, the recipient needs a ship at the same port for
        vehicles. A personal handover also needs a visit to one of the owner's ports.
        Open Fleet and pick the warehoused ship by its serial. Use Crew manifest to
        assign the pilot, then Command ship and Retrieve. The new owner needs a
        spare dock and the usual launch time. While Redeploying is shown the vessel
        remains in storage. Once Docked, look for Port check beside the location. The time shown is the next check for this visit. A delayed check stays pending until the port acts. Make sure the ship has fuel and life support for a return to hover.
        In Defense, choose Garrison and
        the host world. Select the reserved unit and Load it into your docked carrier.
        Check Carriers to see the loaded vehicle. Owning a unit does not grant deployment
        rights at the visitor's port.
      </p>
      <h3>Pause a colony</h3>
      <p>
        In Registry, open Custody, choose Planet, then select a settled world other than your
        home. Recover its stored goods and vehicles first. Close the market, withdraw liquidity,
        settle outstanding offers, collect parcels and deliver or cancel chart sales.
        Check the name on the red safety cover. Lift cover reveals the switch. Cancel or
        press Escape to close it. Choose Hibernate to start preparation.
      </p>
      <p>
        Work and ordinary living costs continue for {custodyClock.PACK_HOURS} game hours.
        An attack that damages a local building or resident defence interrupts preparation.
        Once sealed, population, domestic production and repairs stop. Visit surface to
        inspect the stores and the time left on suspended jobs. The clock above the list
        shows real time under seal. Work durations are in game time.
      </p>
      <p>
        A sealed planet remains vulnerable to raids, conquest and supernovas.
        Guests can recover stored ships and depart. Their stay still expires.
        Keep enough fuel and provisions aboard for independent flight. The port stops
        supplying ships and collecting tolls. Free transit remains available.
      </p>
      <p>
        From the surface use Inspect deed or R to return to the same planet.
        Lift the cover and choose Restart to resume the work that survived.
        Only the controller can do this. A world cannot be given to a beneficiary.
        Conquest closes the original receipt and restores operations under the new
        controller. Destruction closes the receipt permanently.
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
