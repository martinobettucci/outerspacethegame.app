/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
/**
 * Which services a world still offers while it is being suspended.
 *
 * Restrictions only ever tighten (active, then packing, then sealed), so each
 * service needs a single fact: the last stage at which it remains open.
 * Anything unrecognised is denied.
 */

export type SuspensionMode = 'active' | 'packing' | 'sealed';

export type Access =
  | 'production'
  | 'newMarket'
  | 'newCustody'
  | 'outbound'
  | 'guestPickup'
  | 'hostSupply'
  | 'civilLanding'
  | 'externalFlight'
  | 'observation'
  | 'crossingPaid'
  | 'crossingFree'
  | 'combat'
  | 'foreclose'
  | 'garrison'
  | 'staff'
  | 'departure'
  | 'install'
  | 'credits'
  | 'exodus';

type Stage = 0 | 1 | 2;
type Service = readonly [lastOpenStage: Stage, fr: string, en: string];

const ACTIVE_ONLY = 0;
const THROUGH_PACKING = 1;
const ALWAYS = 2;

const STAGE_BY_MODE: Readonly<Record<SuspensionMode, Stage>> = {
  active: 0,
  packing: 1,
  sealed: 2,
};

/**
 * The wording is shown to visitors: it names the refused service and nothing
 * else (no mode, cause, owner or timing). `Record` makes a missing row a
 * compile-time error.
 */
const SERVICE_BY_ACCESS: Readonly<Record<Access, Service>> = {
  production: [
    THROUGH_PACKING,
    'La production n’est pas disponible ici.',
    'Production is not available here.',
  ],
  newMarket: [
    ACTIVE_ONLY,
    'Aucune nouvelle offre de marché ne peut être ouverte ici.',
    'New market offers cannot be opened here.',
  ],
  newCustody: [
    ACTIVE_ONLY,
    'Aucun nouveau dépôt ne peut être confié ici.',
    'New goods cannot be placed in custody here.',
  ],
  outbound: [
    ALWAYS,
    'Les expéditions ne peuvent pas partir d’ici.',
    'Outbound shipments cannot leave from here.',
  ],
  guestPickup: [
    ALWAYS,
    'Les visiteurs ne peuvent pas retirer leurs biens ici.',
    'Visitors cannot collect their goods here.',
  ],
  hostSupply: [
    THROUGH_PACKING,
    'Le ravitaillement par l’hôte n’est pas disponible ici.',
    'Supplies from the host are not available here.',
  ],
  civilLanding: [
    THROUGH_PACKING,
    'Les vaisseaux civils ne peuvent pas atterrir ici.',
    'Civil ships cannot land here.',
  ],
  externalFlight: [
    ALWAYS,
    'Les vols extérieurs ne sont pas disponibles ici.',
    'External flights are not available here.',
  ],
  observation: [ALWAYS, 'L’observation n’est pas disponible ici.', 'Observation is not available here.'],
  crossingPaid: [
    THROUGH_PACKING,
    'La traversée payante n’est pas disponible ici.',
    'Paid crossing is not available here.',
  ],
  crossingFree: [
    ALWAYS,
    'La traversée gratuite n’est pas disponible ici.',
    'Free crossing is not available here.',
  ],
  combat: [ALWAYS, 'Le combat n’est pas possible ici.', 'Combat is not possible here.'],
  foreclose: [ALWAYS, 'La saisie n’est pas possible ici.', 'Foreclosure is not possible here.'],
  garrison: [
    THROUGH_PACKING,
    'Les ordres de garnison ne sont pas disponibles ici.',
    'Garrison orders are not available here.',
  ],
  staff: [
    THROUGH_PACKING,
    'L’affectation du personnel n’est pas disponible ici.',
    'Staff assignment is not available here.',
  ],
  departure: [ALWAYS, 'Les vaisseaux ne peuvent pas quitter ce lieu.', 'Ships cannot depart from here.'],
  install: [
    THROUGH_PACKING,
    'Aucun équipement ne peut être installé ici.',
    'Equipment cannot be installed here.',
  ],
  credits: [
    THROUGH_PACKING,
    'Les opérations en crédits ne sont pas disponibles ici.',
    'Credit operations are not available here.',
  ],
  exodus: [ACTIVE_ONLY, 'Un exode ne peut pas être lancé ici.', 'An exodus cannot be started here.'],
};

const UNKNOWN_SERVICE: Service = [
  ACTIVE_ONLY,
  'Ce service n’est pas disponible ici.',
  'This service is not available here.',
];

// Maps neither inherit keys ('constructor') nor coerce them (['active']), so
// malformed runtime input always misses and is denied.
const stages: ReadonlyMap<string, Stage> = new Map(Object.entries(STAGE_BY_MODE));
const services: ReadonlyMap<string, Service> = new Map(Object.entries(SERVICE_BY_ACCESS));

/** True when `action` must be refused. Unknown modes and actions are refused. */
export function deniedDuring(mode: SuspensionMode, action: Access): boolean {
  const stage = stages.get(mode);
  const service = services.get(action);
  return stage === undefined || service === undefined || stage > service[0];
}

/**
 * A visitor-safe sentence for a refused service, or null when it is allowed.
 * The text is the same whichever mode caused the refusal.
 */
export function serviceNotice(mode: SuspensionMode, action: Access, lang: 'fr' | 'en'): string | null {
  if (!deniedDuring(mode, action)) return null;
  const [, fr, en] = services.get(action) ?? UNKNOWN_SERVICE;
  return lang === 'fr' ? fr : en;
}
