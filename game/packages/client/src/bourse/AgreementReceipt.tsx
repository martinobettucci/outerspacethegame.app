/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
import { Fragment, useId } from 'react';
import type { ReactNode } from 'react';

export type AgreementReceiptLang = 'en' | 'fr';
export type AgreementReceiptAction = 'write' | 'buy' | 'exercise' | 'resell' | 'cancel';
export type AgreementReceiptKind = 'call' | 'put';

/** Every quantity is a whole number of thousandths of a tonne. */
export interface AgreementReceiptProps {
  lang: AgreementReceiptLang;
  /** The step the player is about to confirm. */
  action: AgreementReceiptAction;
  /** call: the holder may take `base`. put: the holder may deliver `base`. */
  kind: AgreementReceiptKind;
  place: string;
  base: string;
  quote: string;
  /** Total quantity of `base`. */
  mT: number;
  /** Total quantity of `quote`. */
  quoteMt: number;
  /** Premium of the agreement, or resale price when a resale is involved. */
  premium: { resource: string; mT: number };
  /** ISO 8601 with an explicit offset. Last moment to use the agreement. */
  expiresAt: string | null;
  /** ISO 8601 with an explicit offset. Latest arrival of the goods. */
  dueAt: string | null;
  /** What this step sets aside, or releases when `action` is `cancel`. */
  lock: { resource: string; principalMt: number; bondMt: number } | null;
  /** Fuel pays a part: every line that leaves the depot, in place of `lock`. */
  paid?: { resource: string; principalMt: number; bondMt: number }[];
  /** What this step can bring to the player, before and after the fee. */
  receive: { resource: string; grossMt: number; feeMt: number } | null;
  depotName?: string;
  /** True while the confirmed order is being sent. */
  pending: boolean;
  /** The server accepted this instruction. Settlement may still be queued. */
  recorded?: boolean;
  /** Localized text. `null` prints "none listed"; omitted prints nothing. */
  protection?: string | null;
  /** Distinguishes a resale for `buy` and `cancel`. Ignored for other actions. */
  resale?: boolean;
}

/* -------------------------------------------------------------------------- */
/* Copy                                                                       */
/* -------------------------------------------------------------------------- */

type Step = 'write' | 'buy' | 'buyResale' | 'exercise' | 'resell' | 'cancel' | 'cancelResale';

interface StepCopy {
  title: string;
  me: string;
  other: string;
  commitment: string;
  give: string;
  get: string;
  premium: string;
  receiveNote: string;
}

/** `{q}`, `{depot}` and `{place}` are slots filled with elements, never with raw text. */
interface Copy {
  document: string;
  kinds: Record<AgreementReceiptKind, string>;
  steps: Record<Step, StepCopy>;
  status: { idle: string; pending: string; recorded: string };
  parties: { title: string; me: string; other: string };
  commitment: string;
  beforeFee: string;
  material: string;
  lock: {
    title: string;
    releasedTitle: string;
    goods: string;
    bond: string;
    total: string;
    releasedTotal: string;
    bondNote: string;
    none: string;
  };
  receive: { title: string; gross: string; fee: string; net: string; none: string };
  time: {
    title: string;
    expiry: string;
    expiryNote: string;
    noExpiry: string;
    due: string;
    dueNote: string;
    noDue: string;
  };
  where: {
    title: string;
    onSite: string;
    atDepot: string;
    atPlace: string;
    virtual: string;
    virtualText: string;
    protection: string;
    noProtection: string;
  };
  warning: {
    title: string;
    bond: string;
    write: string;
    buy: string;
    exercise: string;
    resell: string;
    cancel: string;
    cancelResale: string;
  };
  unreadableAmount: string;
  unreadableNet: string;
  unreadableDate: string;
  unnamedMaterial: string;
  unnamedPlace: string;
  footer: string;
}

const COPY: Readonly<Record<AgreementReceiptLang, Copy>> = {
  en: {
    document: 'Covered supply agreement',
    kinds: {
      call: 'Right to take goods (call)',
      put: 'Right to deliver goods (put)',
    },
    steps: {
      write: {
        title: 'Write a supply agreement',
        me: 'I write the agreement and promise the exchange.',
        other: 'The player who buys it. They choose whether to use it.',
        commitment:
          'I commit the whole amount before any delivery. If the holder uses the agreement, I must go through with the exchange.',
        give: 'If used, I hand over',
        get: 'If used, I get',
        premium: 'Premium I ask',
        receiveNote: 'Only if a player buys the agreement.',
      },
      buy: {
        title: 'Buy a supply agreement',
        me: 'I buy the right to make this exchange.',
        other: 'The writer, who must make the exchange if I ask for it.',
        commitment:
          'I pay the premium now. I may use the agreement before it expires, but I don’t have to.',
        give: 'If I use it, I hand over',
        get: 'If I use it, I get',
        premium: 'Premium I pay',
        receiveNote: 'Only if I use the agreement.',
      },
      buyResale: {
        title: 'Buy a resold agreement',
        me: 'I buy the right to make this exchange.',
        other: 'The current holder, who sells me their right. The writer still owes the exchange.',
        commitment:
          'I pay the resale price now. I may use the agreement before it expires, but I don’t have to.',
        give: 'If I use it, I hand over',
        get: 'If I use it, I get',
        premium: 'Resale price I pay',
        receiveNote: 'Only if I use the agreement.',
      },
      exercise: {
        title: 'Use the agreement',
        me: 'I hold the agreement and ask for the exchange.',
        other: 'The writer, who must now make the exchange.',
        commitment: 'I hand over my side in full. This uses up the agreement.',
        give: 'I hand over',
        get: 'I get',
        premium: 'Premium, already settled',
        receiveNote: 'Once the exchange is delivered.',
      },
      resell: {
        title: 'Resell the agreement',
        me: 'I hold the agreement and offer my right for sale.',
        other: 'The player who buys it. The writer stays bound to the exchange.',
        commitment:
          'If a player buys it, I transfer my whole right. Until then, I still hold it.',
        give: 'The buyer could hand over',
        get: 'The buyer could get',
        premium: 'Resale price I ask',
        receiveNote: 'Only if a player buys my right.',
      },
      cancel: {
        title: 'Withdraw my offer',
        me: 'I wrote this offer and take it off the market.',
        other: 'None. No player takes over this offer.',
        commitment: 'I stop offering this exchange.',
        give: 'I no longer offer',
        get: 'I no longer ask for',
        premium: 'Premium I was asking',
        receiveNote: 'Once the withdrawal is recorded.',
      },
      cancelResale: {
        title: 'Withdraw my resale',
        me: 'I hold the agreement and stop offering it for sale.',
        other: 'The writer, still bound to the exchange until the agreement expires.',
        commitment: 'I keep my right and may still use it before it expires.',
        give: 'If I use it, I hand over',
        get: 'If I use it, I get',
        premium: 'Resale price I was asking',
        receiveNote: 'Once the withdrawal is recorded.',
      },
    },
    status: {
      idle: 'Waiting for my confirmation. Nothing changes until I confirm.',
      pending: 'Sending. Nothing is confirmed yet.',
      recorded: 'Instruction recorded.',
    },
    parties: { title: 'Who is involved', me: 'Me', other: 'Other party' },
    commitment: 'My commitment',
    beforeFee: 'before any fee',
    material: 'Material',
    lock: {
      title: 'What I set aside',
      releasedTitle: 'What is released',
      goods: 'Goods',
      bond: 'Bond',
      total: 'Total set aside',
      releasedTotal: 'Total released',
      bondNote: 'The bond is extra material held to guarantee delivery.',
      none: 'No goods or bond listed for this step.',
    },
    receive: {
      title: 'What I gain after the fee',
      gross: 'Before fee',
      fee: 'Fee',
      net: 'Net for me',
      none: 'No gain listed for this step.',
    },
    time: {
      title: 'Two separate deadlines',
      expiry: 'Agreement expires',
      expiryNote: 'Last moment to use it.',
      noExpiry: 'No expiry listed',
      due: 'Transport deadline',
      dueNote: 'Latest arrival of the goods.',
      noDue: 'Not set at this step',
    },
    where: {
      title: 'On site and virtual',
      onSite: 'On site',
      atDepot: 'The goods are tied to {depot}, {place}.',
      atPlace: 'The goods are tied to {place}. No depot is named here.',
      virtual: 'Virtual',
      virtualText: 'The agreement is a ledger entry. By itself, it puts no cargo in my hold.',
      protection: 'Protection',
      noProtection: 'None listed on this ticket.',
    },
    warning: {
      title: 'What I could lose',
      bond: 'If my delivery is late or fails, I could lose all or part of the bond: {q}.',
      write:
        'If the agreement is used, I give up {q}, even if it is worth more than what I get by then.',
      buy: 'If I neither use nor resell the agreement before it expires, I lose what I paid: {q}.',
      exercise:
        'Once the exchange goes through, I no longer have {q}, and the agreement can’t be used again.',
      resell: 'If it sells, I lose the right to get {q}, even if that becomes worth more.',
      cancel: 'I give up the premium this offer could have earned: {q}.',
      cancelResale: 'If I then let the agreement expire, I lose the right to get {q}.',
    },
    unreadableAmount: 'Unreadable quantity',
    unreadableNet: 'Cannot be worked out',
    unreadableDate: 'Unreadable date',
    unnamedMaterial: 'Unnamed material',
    unnamedPlace: 'an unnamed place',
    footer: 'Game resources only, no money.',
  },
  fr: {
    document: 'Accord de fourniture couvert',
    kinds: {
      call: 'Droit de prendre la marchandise (call)',
      put: 'Droit de livrer la marchandise (put)',
    },
    steps: {
      write: {
        title: 'Émettre un accord de fourniture',
        me: 'J’émets l’accord et je promets l’échange.',
        other: 'La personne qui achète l’accord. Elle choisit de l’utiliser ou non.',
        commitment:
          'J’engage la totalité avant toute livraison. Si l’accord est utilisé, je dois réaliser l’échange.',
        give: 'Si l’accord sert, je remets',
        get: 'Si l’accord sert, je reçois',
        premium: 'Prime que je demande',
        receiveNote: 'Seulement si quelqu’un achète l’accord.',
      },
      buy: {
        title: 'Acheter un accord de fourniture',
        me: 'J’achète le droit de faire cet échange.',
        other: 'La partie émettrice, qui doit réaliser l’échange si je le demande.',
        commitment:
          'Je paie la prime maintenant. Je peux utiliser l’accord avant son expiration, mais rien ne m’y oblige.',
        give: 'Si je l’utilise, je remets',
        get: 'Si je l’utilise, je reçois',
        premium: 'Prime que je paie',
        receiveNote: 'Seulement si j’utilise l’accord.',
      },
      buyResale: {
        title: 'Acheter un accord revendu',
        me: 'J’achète le droit de faire cet échange.',
        other:
          'La personne qui détient l’accord et me vend son droit. La partie émettrice doit toujours l’échange.',
        commitment:
          'Je paie le prix de revente maintenant. Je peux utiliser l’accord avant son expiration, mais rien ne m’y oblige.',
        give: 'Si je l’utilise, je remets',
        get: 'Si je l’utilise, je reçois',
        premium: 'Prix de revente que je paie',
        receiveNote: 'Seulement si j’utilise l’accord.',
      },
      exercise: {
        title: 'Utiliser l’accord',
        me: 'Je détiens l’accord et je demande l’échange.',
        other: 'La partie émettrice, qui doit maintenant réaliser l’échange.',
        commitment: 'Je remets ma part en totalité. L’accord est alors consommé.',
        give: 'Je remets',
        get: 'Je reçois',
        premium: 'Prime, déjà réglée',
        receiveNote: 'Une fois l’échange livré.',
      },
      resell: {
        title: 'Revendre l’accord',
        me: 'Je détiens l’accord et je mets mon droit en vente.',
        other: 'La personne qui l’achète. La partie émettrice reste tenue à l’échange.',
        commitment:
          'Si quelqu’un l’achète, je cède la totalité de mon droit. D’ici là, je le conserve.',
        give: 'La personne qui achète pourrait remettre',
        get: 'La personne qui achète pourrait recevoir',
        premium: 'Prix de revente que je demande',
        receiveNote: 'Seulement si quelqu’un achète mon droit.',
      },
      cancel: {
        title: 'Retirer mon offre',
        me: 'J’ai émis cette offre et je la retire du marché.',
        other: 'Aucune. Personne ne reprend cette offre.',
        commitment: 'Je cesse de proposer cet échange.',
        give: 'Je ne propose plus',
        get: 'Je ne demande plus',
        premium: 'Prime que je demandais',
        receiveNote: 'Une fois le retrait enregistré.',
      },
      cancelResale: {
        title: 'Retirer ma revente',
        me: 'Je détiens l’accord et je cesse de le proposer à la vente.',
        other: 'La partie émettrice, toujours tenue à l’échange jusqu’à l’expiration de l’accord.',
        commitment: 'Je garde mon droit et je peux encore l’utiliser avant son expiration.',
        give: 'Si je l’utilise, je remets',
        get: 'Si je l’utilise, je reçois',
        premium: 'Prix de revente que je demandais',
        receiveNote: 'Une fois le retrait enregistré.',
      },
    },
    status: {
      idle: 'En attente de ma confirmation. Rien ne change avant.',
      pending: 'Envoi en cours. Rien n’est encore confirmé.',
      recorded: 'Instruction enregistrée.',
    },
    parties: { title: 'Qui est concerné', me: 'Moi', other: 'Autre partie' },
    commitment: 'Mon engagement',
    beforeFee: 'avant frais éventuels',
    material: 'Matière',
    lock: {
      title: 'Ce que je mets de côté',
      releasedTitle: 'Ce qui est libéré',
      goods: 'Marchandise',
      bond: 'Caution',
      total: 'Total mis de côté',
      releasedTotal: 'Total libéré',
      bondNote: 'La caution est un supplément de matière retenu pour garantir la livraison.',
      none: 'Aucune marchandise ni caution indiquée pour cette étape.',
    },
    receive: {
      title: 'Ce que je gagne après frais',
      gross: 'Avant frais',
      fee: 'Frais',
      net: 'Net pour moi',
      none: 'Aucun gain indiqué pour cette étape.',
    },
    time: {
      title: 'Deux échéances distinctes',
      expiry: 'Expiration de l’accord',
      expiryNote: 'Dernier moment pour l’utiliser.',
      noExpiry: 'Aucune expiration indiquée',
      due: 'Limite de transport',
      dueNote: 'Arrivée des marchandises au plus tard.',
      noDue: 'Non fixée à cette étape',
    },
    where: {
      title: 'Sur place et virtuel',
      onSite: 'Sur place',
      atDepot: 'La marchandise est rattachée à ce dépôt\u00a0: {depot}, {place}.',
      atPlace: 'La marchandise est rattachée à ce lieu\u00a0: {place}. Aucun dépôt n’est nommé ici.',
      virtual: 'Virtuel',
      virtualText:
        'L’accord est une écriture au registre. À lui seul, il ne met aucune cargaison dans ma soute.',
      protection: 'Protection',
      noProtection: 'Aucune indiquée sur ce ticket.',
    },
    warning: {
      title: 'Ce que je risque de perdre',
      bond: 'Si ma livraison est en retard ou échoue, je risque de perdre tout ou partie de la caution\u00a0: {q}.',
      write:
        'Si l’accord est utilisé, je cède {q}, même si cela vaut alors plus que ce que je reçois.',
      buy: 'Si je n’utilise ni ne revends l’accord avant son expiration, je perds ce que j’ai payé\u00a0: {q}.',
      exercise:
        'Une fois l’échange réalisé, je n’ai plus {q}, et l’accord ne peut plus servir.',
      resell: 'Si la vente se fait, je perds le droit de recevoir {q}, même si cela prend de la valeur.',
      cancel: 'Je renonce à la prime que cette offre aurait pu rapporter\u00a0: {q}.',
      cancelResale: 'Si je laisse ensuite l’accord expirer, je perds le droit de recevoir {q}.',
    },
    unreadableAmount: 'Quantité illisible',
    unreadableNet: 'Calcul impossible',
    unreadableDate: 'Date illisible',
    unnamedMaterial: 'Matière sans nom',
    unnamedPlace: 'lieu sans nom',
    footer: 'Ressources du jeu uniquement, sans argent.',
  },
};

/* -------------------------------------------------------------------------- */
/* Pure helpers                                                               */
/* -------------------------------------------------------------------------- */

const stepOf = (action: AgreementReceiptAction, resale: boolean): Step => {
  if (resale && action === 'buy') return 'buyResale';
  if (resale && action === 'cancel') return 'cancelResale';
  return action;
};

/**
 * React already escapes markup. This removes what escaping leaves behind:
 * direction overrides that could visually reorder a quantity, control
 * characters and unpaired surrogates.
 */
const cleanText = (value: string): string =>
  value
    .replace(/\p{Bidi_Control}/gu, '')
    .replace(/[\p{Cc}\p{Cs}\u2028\u2029]/gu, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();

/** Returns null rather than rounding or guessing when a quantity is not usable. */
const toMt = (value: number): bigint | null =>
  Number.isSafeInteger(value) && value >= 0 ? BigInt(value) : null;

/** Formatted by hand so server and browser output never depend on ICU data. */
const formatMt = (value: bigint, lang: AgreementReceiptLang): string => {
  const digits = value.toString().padStart(4, '0');
  const whole = digits.slice(0, -3).replace(/\B(?=(\d{3})+$)/g, lang === 'fr' ? '\u202f' : ',');
  const fraction = digits.slice(-3).replace(/0+$/, '');
  const decimals = fraction === '' ? '' : `${lang === 'fr' ? ',' : '.'}${fraction}`;
  return `${whole}${decimals}\u00a0T`;
};

const MONTHS: Readonly<Record<AgreementReceiptLang, readonly string[]>> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  fr: [
    'janv.',
    'févr.',
    'mars',
    'avr.',
    'mai',
    'juin',
    'juil.',
    'août',
    'sept.',
    'oct.',
    'nov.',
    'déc.',
  ],
};

const ISO_INSTANT =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|([+-])(\d{2}):(\d{2}))$/;

/** Accepts only a real calendar date with an explicit offset, else returns null. */
const parseInstant = (value: string): Date | null => {
  const match = ISO_INSTANT.exec(value);
  if (match === null) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] ?? 0);
  const offsetHour = Number(match[8] ?? 0);
  const offsetMinute = Number(match[9] ?? 0);

  if (month < 1 || month > 12) return null;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day < 1 || day > daysInMonth) return null;
  if (hour > 23 || minute > 59 || second > 59) return null;
  if (offsetHour > 23 || offsetMinute > 59) return null;

  const offset = (offsetHour * 60 + offsetMinute) * (match[7] === '-' ? -1 : 1);
  return new Date(Date.UTC(year, month - 1, day, hour, minute, second) - offset * 60_000);
};

const twoDigits = (value: number): string => String(value).padStart(2, '0');

/** Seconds are dropped, so the printed minute is never later than the real limit. */
const formatInstant = (date: Date, lang: AgreementReceiptLang): string => {
  const month = MONTHS[lang][date.getUTCMonth()] ?? '';
  const day = `${date.getUTCDate()} ${month} ${date.getUTCFullYear()}`;
  const time = `${twoDigits(date.getUTCHours())}:${twoDigits(date.getUTCMinutes())}\u00a0UTC`;
  return lang === 'fr' ? `${day} à ${time}` : `${day}, ${time}`;
};

const BAR_COUNT = 32;

/** Decorative relief only: the same terms emboss the same bars. Not an identifier. */
const serialBars = (seed: string): number[] => {
  let hash = 0x811c9dc5;
  for (let index = 0; index < seed.length; index += 1) {
    hash = Math.imul(hash ^ seed.charCodeAt(index), 0x01000193);
  }
  return Array.from({ length: BAR_COUNT }, () => {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    return ((hash >>> 8) & 3) + 1;
  });
};

/** Splits the trusted template only; slot content is never parsed. */
const fill = (template: string, slots: Readonly<Record<string, ReactNode>>): ReactNode =>
  template.split(/(\{[a-z]+\})/).map((part, index) => {
    const slot = /^\{([a-z]+)\}$/.exec(part)?.[1];
    return <Fragment key={index}>{slot === undefined ? part : slots[slot]}</Fragment>;
  });

/* -------------------------------------------------------------------------- */
/* Pieces                                                                     */
/* -------------------------------------------------------------------------- */

/** Longest printed quantity that still fits at the large size in a narrow ticket. */
const LONG_AMOUNT = 12;

interface AmountProps {
  value: bigint | null;
  lang: AgreementReceiptLang;
  sign?: '+' | '\u2212';
  fallback?: string;
}

function Amount({ value, lang, sign, fallback }: AmountProps) {
  if (value === null) {
    return (
      <span className="agreement-receipt__unreadable">
        {fallback ?? COPY[lang].unreadableAmount}
      </span>
    );
  }
  const text = `${sign === undefined ? '' : `${sign}\u00a0`}${formatMt(value, lang)}`;
  const long = text.length > LONG_AMOUNT ? ' agreement-receipt__amount--long' : '';
  return <span className={`agreement-receipt__amount${long}`}>{text}</span>;
}

interface RowProps {
  label: string;
  children: ReactNode;
  /** `total` stresses the result of a sum; `text` stacks a sentence under its label. */
  variant?: 'total' | 'text';
}

function Row({ label, children, variant }: RowProps) {
  const modifier = variant === undefined ? '' : ` agreement-receipt__row--${variant}`;
  return (
    <div className={`agreement-receipt__row${modifier}`}>
      <dt className="agreement-receipt__label">{label}</dt>
      <dd className="agreement-receipt__value">{children}</dd>
    </div>
  );
}

interface BlockProps {
  title: string;
  children: ReactNode;
}

function Block({ title, children }: BlockProps) {
  return (
    <div className="agreement-receipt__block">
      <h4 className="agreement-receipt__heading">{title}</h4>
      {children}
    </div>
  );
}

interface DeadlineProps {
  value: string | null;
  lang: AgreementReceiptLang;
  note: string;
  missing: string;
}

function Deadline({ value, lang, note, missing }: DeadlineProps) {
  if (value === null) return <>{missing}</>;
  const instant = parseInstant(value);
  if (instant === null) {
    return <span className="agreement-receipt__unreadable">{COPY[lang].unreadableDate}</span>;
  }
  return (
    <>
      <time className="agreement-receipt__time" dateTime={instant.toISOString()}>
        {formatInstant(instant, lang)}
      </time>{' '}
      <span className="agreement-receipt__note">{note}</span>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Receipt                                                                    */
/* -------------------------------------------------------------------------- */

interface Quantity {
  resource: string;
  mT: number;
}

export function AgreementReceipt({
  lang,
  action,
  kind,
  place,
  base,
  quote,
  mT,
  quoteMt,
  premium,
  expiresAt,
  dueAt,
  lock,
  paid,
  receive,
  depotName,
  pending,
  recorded = false,
  protection,
  resale = false,
}: AgreementReceiptProps) {
  const titleId = useId();
  const copy = COPY[lang];
  const step = stepOf(action, resale);
  const stepCopy = copy.steps[step];
  const released = action === 'cancel';

  // A call holder takes base and pays quote; a put holder does the opposite.
  // The writer always stands on the other side of the holder.
  const baseSide: Quantity = { resource: base, mT };
  const quoteSide: Quantity = { resource: quote, mT: quoteMt };
  const writerSide = step === 'write' || step === 'cancel';
  const givesBase = (kind === 'call') === writerSide;
  const give = givesBase ? baseSide : quoteSide;
  const get = givesBase ? quoteSide : baseSide;

  const locked = paid ?? (lock === null ? [] : [lock]);
  // An unreadable bond still counts as a bond: it must not hide the warning.
  const bonds: Quantity[] = locked.filter((line) => line.bondMt !== 0)
    .map((line) => ({ resource: line.resource, mT: line.bondMt }));

  const loss = ((): { template: string; subjects: Quantity[] } => {
    switch (step) {
      case 'write':
      case 'exercise':
        return bonds.length === 0
          ? { template: copy.warning[step], subjects: [give] }
          : { template: copy.warning.bond, subjects: bonds };
      case 'buy':
      case 'buyResale':
        return {
          template: copy.warning.buy,
          // The bond comes back once the premium is delivered: it is not lost with the right.
          subjects: paid ? paid.filter((line) => line.principalMt !== 0)
            .map((line) => ({ resource: line.resource, mT: line.principalMt })) : [premium],
        };
      case 'cancel':
        return { template: copy.warning.cancel, subjects: [premium] };
      case 'resell':
      case 'cancelResale':
        return { template: copy.warning[step], subjects: [get] };
    }
  })();

  const material = (name: string): ReactNode => (
    <bdi className="agreement-receipt__name">{cleanText(name) || copy.unnamedMaterial}</bdi>
  );
  const quantity = ({ resource, mT: amount }: Quantity): ReactNode => (
    <>
      <Amount value={toMt(amount)} lang={lang} /> {material(resource)}
    </>
  );

  const grossMt = receive === null ? null : toMt(receive.grossMt);
  const feeMt = receive === null ? null : toMt(receive.feeMt);
  const netMt = grossMt === null || feeMt === null || feeMt > grossMt ? null : grossMt - feeMt;

  const placeName = <bdi>{cleanText(place) || copy.unnamedPlace}</bdi>;
  const depot = cleanText(depotName ?? '');
  const protectionText = cleanText(protection ?? '');

  const bars = serialBars(JSON.stringify([kind, place, base, quote, mT, quoteMt, expiresAt]));

  return (
    <section
      className="agreement-receipt"
      aria-labelledby={titleId}
      lang={lang}
      dir="ltr"
      data-action={action}
      data-pending={pending ? 'true' : 'false'}
    >
      <header className="agreement-receipt__header">
        <p className="agreement-receipt__document">{copy.document}</p>
        <h3 className="agreement-receipt__title" id={titleId}>
          {stepCopy.title}
        </h3>
        <p className="agreement-receipt__kind">{copy.kinds[kind]}</p>
        <p className="agreement-receipt__status" role="status">
          {recorded ? copy.status.recorded : pending ? copy.status.pending : copy.status.idle}
        </p>
      </header>

      <dl className="agreement-receipt__exchange">
        <div className="agreement-receipt__side">
          <dt className="agreement-receipt__label">{stepCopy.give}</dt>
          <dd className="agreement-receipt__figure">{quantity(give)}</dd>
        </div>
        <div className="agreement-receipt__side">
          <dt className="agreement-receipt__label">{stepCopy.get}</dt>
          <dd className="agreement-receipt__figure">
            {quantity(get)}{' '}
            <span className="agreement-receipt__note">{copy.beforeFee}</span>
          </dd>
        </div>
      </dl>

      <Block title={copy.commitment}>
        <p>{stepCopy.commitment}</p>
        <dl>
          <Row label={stepCopy.premium}>{quantity(premium)}</Row>
        </dl>
      </Block>

      <Block title={copy.parties.title}>
        <dl>
          <Row label={copy.parties.me} variant="text">
            {stepCopy.me}
          </Row>
          <Row label={copy.parties.other} variant="text">
            {stepCopy.other}
          </Row>
        </dl>
      </Block>

      <Block title={released ? copy.lock.releasedTitle : copy.lock.title}>
        {locked.length === 0 ? (
          <p>{copy.lock.none}</p>
        ) : (
          <>
            {locked.map((line) => {
              const principalMt = toMt(line.principalMt);
              const bondMt = toMt(line.bondMt);
              return (
                <dl key={line.resource}>
                  <Row label={copy.material}>{material(line.resource)}</Row>
                  <Row label={copy.lock.goods}>
                    <Amount value={principalMt} lang={lang} />
                  </Row>
                  <Row label={copy.lock.bond}>
                    <Amount value={bondMt} lang={lang} sign="+" />
                  </Row>
                  <Row label={released ? copy.lock.releasedTotal : copy.lock.total} variant="total">
                    <Amount value={principalMt === null || bondMt === null ? null : principalMt + bondMt}
                      lang={lang} fallback={copy.unreadableNet} />
                  </Row>
                </dl>
              );
            })}
            {bonds.length > 0 && !released ? (
              <p className="agreement-receipt__note">{copy.lock.bondNote}</p>
            ) : null}
          </>
        )}
      </Block>

      <Block title={copy.receive.title}>
        {receive === null ? (
          <p>{copy.receive.none}</p>
        ) : (
          <>
            <dl>
              <Row label={copy.material}>{material(receive.resource)}</Row>
              <Row label={copy.receive.gross}>
                <Amount value={grossMt} lang={lang} />
              </Row>
              <Row label={copy.receive.fee}>
                <Amount value={feeMt} lang={lang} sign={'\u2212'} />
              </Row>
              <Row label={copy.receive.net} variant="total">
                <Amount value={netMt} lang={lang} fallback={copy.unreadableNet} />
              </Row>
            </dl>
            <p className="agreement-receipt__note">{stepCopy.receiveNote}</p>
          </>
        )}
      </Block>

      <Block title={copy.time.title}>
        <dl>
          <Row label={copy.time.expiry} variant="text">
            <Deadline
              value={expiresAt}
              lang={lang}
              note={copy.time.expiryNote}
              missing={copy.time.noExpiry}
            />
          </Row>
          <Row label={copy.time.due} variant="text">
            <Deadline
              value={dueAt}
              lang={lang}
              note={copy.time.dueNote}
              missing={copy.time.noDue}
            />
          </Row>
        </dl>
      </Block>

      <Block title={copy.where.title}>
        <dl>
          <Row label={copy.where.onSite} variant="text">
            {depot === ''
              ? fill(copy.where.atPlace, { place: placeName })
              : fill(copy.where.atDepot, { depot: <bdi>{depot}</bdi>, place: placeName })}
          </Row>
          <Row label={copy.where.virtual} variant="text">
            {copy.where.virtualText}
          </Row>
          {protection === undefined ? null : (
            <Row label={copy.where.protection} variant="text">
              {protectionText === '' ? copy.where.noProtection : <bdi>{protectionText}</bdi>}
            </Row>
          )}
        </dl>
      </Block>

      <div className="agreement-receipt__warning">
        <h4 className="agreement-receipt__heading">{copy.warning.title}</h4>
        <p>
          {fill(loss.template, {
            q: loss.subjects.map((subject, index) => (
              <Fragment key={subject.resource}>
                {index > 0 && ' + '}
                <Amount value={toMt(subject.mT)} lang={lang} /> ({material(subject.resource)})
              </Fragment>
            )),
          })}
        </p>
      </div>

      <footer className="agreement-receipt__footer">
        <div className="agreement-receipt__bars" aria-hidden="true">
          {bars.map((width, index) => (
            <span
              key={index}
              className={`agreement-receipt__bar agreement-receipt__bar--${width}`}
            />
          ))}
        </div>
        <p className="agreement-receipt__note">{copy.footer}</p>
      </footer>
    </section>
  );
}
