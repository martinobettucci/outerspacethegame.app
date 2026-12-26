/** @spec docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/DESIGN_SYSTEM.md | docs/DESIGN_SYSTEM_APP.md §14.121 | docs/MANUAL_PLAN.md §10.102 */
/** The sentences of the custody screens about makers, in one place. */
import { makerShare } from '@atg/shared';

type Lang = 'en' | 'fr';
type Terms = makerShare.MakerTerms;

const share = (maker: Terms, lang: Lang) => makerShare.sharePercent(maker.shareBp, lang);

export const makerField = { en: 'Maker', fr: 'Fabricant' };
export const voidReceipt = {
  en: 'Void: exported again since',
  fr: 'Nul\u00a0: exporté de nouveau depuis',
};

/** One line for a field: who made it, and the share. */
export function makerLine(maker: Terms, lang: Lang): string {
  const fr = lang === 'fr';
  if (maker.state === 'none') return fr ? 'Personne ne l’a fabriqué · aucune part' : 'Nobody made it · no share';
  if (maker.state === 'unrecorded')
    return fr
      ? 'Non consigné\u00a0: fabriqué avant la tenue de ce registre · aucune part'
      : 'Not recorded: made before the register kept makers · no share';
  const who = maker.own ? (fr ? 'Vous' : 'You') : maker.name;
  return fr ? `${who} · ${share(maker, lang)} de chaque revente` : `${who} · ${share(maker, lang)} of each resale`;
}

/** What a captain reads before placing a seal. */
export function makerTerms(maker: Terms, lang: Lang): string[] {
  const fr = lang === 'fr';
  if (maker.state === 'none')
    return [
      fr
        ? 'Personne ne l’a fabriqué. Le reçu ne demande aucune part.'
        : 'Nobody made it. The receipt asks for no share.',
    ];
  if (maker.state === 'unrecorded')
    return [
      fr
        ? 'Fabricant non consigné\u00a0: ce bien date d’avant la tenue de ce registre. Le reçu ne demande aucune part.'
        : 'Maker not recorded: this was made before the register kept makers. The receipt asks for no share.',
    ];
  const rate = share(maker, lang);
  const who = maker.own
    ? fr
      ? `Le reçu vous nomme comme fabricant et demande pour vous ${rate} de chaque revente.`
      : `The receipt names you as maker and asks ${rate} of each resale for you.`
    : fr
      ? `Le reçu nomme ${maker.name} comme fabricant et demande pour ce compte ${rate} de chaque revente.`
      : `The receipt names ${maker.name} as maker and asks ${rate} of each resale for this account.`;
  return [
    who,
    fr
      ? 'Une place de marché extérieure peut ignorer cette part. Ce registre local ne verse rien.'
      : 'An outside marketplace may ignore this share. This local register pays nothing.',
  ];
}

export const formerReceipt = {
  en: 'A former receipt of this holding stays void for ever.',
  fr: 'Un ancien reçu de ce bien reste nul pour toujours.',
};

/** For a maker who may have sold the article: counts, and nothing else. */
export function namedLine(row: { shareBp: number; claims: number }, lang: Lang): string {
  const rate = makerShare.sharePercent(row.shareBp, lang);
  const count = row.claims.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-GB');
  if (lang === 'fr')
    return row.claims === 1
      ? `1 reçu sous scellés vous nomme comme fabricant · ${rate} de chaque revente`
      : `${count} reçus sous scellés vous nomment comme fabricant · ${rate} de chaque revente`;
  return row.claims === 1
    ? `1 receipt under seal names you as maker · ${rate} of each resale`
    : `${count} receipts under seal name you as maker · ${rate} of each resale`;
}
