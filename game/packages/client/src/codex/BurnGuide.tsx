/** @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.194 | docs/MANUAL_PLAN.md §10.172 */
/** Burning surplus stock in the handbook: the rule beside the smelter, and the
 * key of the stock window once a smelter stands on the world being read. */
import { useEffect, useState } from 'react';
import { api } from '../api';
import { burnLabels } from '../i18n/burnLabels';
import { routeValue } from '../i18n/issuedNames';
import { CODEX_FACTS } from './facts';

export function BurnRule({ lang }: { lang: 'en' | 'fr' }) {
  const { perDay, tonnesPerFuel } = CODEX_FACTS.burn;
  const rates = new Intl.ListFormat(lang, { type: 'conjunction' }).format(perDay.map((n) => routeValue(n, lang)));
  return (
    <section data-part="burn">
      <h4>{burnLabels[lang].guideTitle}</h4>
      {burnLabels[lang].guide(rates, routeValue(tonnesPerFuel, lang)).map((text) => <p key={text}>{text}</p>)}
    </section>
  );
}

/** Like the mine guide, a late reading of another world reveals nothing. */
export function BurnStockNote({ planetId, lang }: { planetId: string | null; lang: 'en' | 'fr' }) {
  const [known, setKnown] = useState<string | null>(null);
  useEffect(() => {
    if (!planetId) return;
    let cancelled = false;
    api.planet(planetId).then((world) => {
      if (!cancelled && world.id === planetId && world.buildings.some((b) => b.key === 'smelter')) setKnown(planetId);
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [planetId]);
  if (!planetId || known !== planetId) return null;
  return <p data-part="burn-stock">{burnLabels[lang].guideStock}</p>;
}
