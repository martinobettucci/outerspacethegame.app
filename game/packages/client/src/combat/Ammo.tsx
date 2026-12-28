/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O4-25 | docs/DESIGN_GUIDE.md §10.1.1 | docs/COMBAT.md §30 | docs/DAT.md §14.151 | docs/DESIGN_SYSTEM_APP.md §14.152 | docs/MANUAL_PLAN.md §10.130 */
/** The ammunition of a garrison unit: its fire now, what the next shot takes,
 * what raises it and the shots left. The server decides which figures a reader
 * gets; this only prints what came. */
import {
  AMMO_GOODS, AMMO_POWER, AMMUNITION, shotCost, type AmmoGood, type GroundAmmo, type ShotBill, type UnitKey,
} from '@atg/shared';
import { Package } from 'lucide-react';
import { formatMetric } from '../i18n/displayUnits';
import { useLanguage } from '../i18n/session';
import { resourceName, type Language } from '../i18n/terms';
import { tonnes } from '../unlock/unlockCopy';

const percent = (lang: Language, share: number) => lang === 'fr'
  ? formatMetric(lang, share * 100, '%', 0) : formatMetric(lang, share * 100, '', 0) + '%';
const good = (lang: Language, key: AmmoGood) => resourceName(lang, key).toLowerCase();
const de = (name: string) => (/^[aeiouéè]/u.test(name) ? 'd’' : 'de ') + name;
const initial = (text: string) => text[0]!.toUpperCase() + text.slice(1);

export function fireShare(lang: Language, power: GroundAmmo['power']): string {
  if (!power) return lang === 'fr' ? 'Sans minerai' : 'No ore';
  if (power === AMMO_POWER.full) return lang === 'fr' ? 'Plein feu' : 'Full fire';
  return (lang === 'fr' ? 'Feu à ' : 'Fire at ') + percent(lang, power);
}

/** Tonnes of each good of one shot, ore first. */
export function shotBill(lang: Language, bill: ShotBill): string {
  return AMMO_GOODS.flatMap((key) => bill[key] ? [`${tonnes(bill[key], lang)} ${good(lang, key)}`] : []).join(', ');
}

/** The goods of the next shot, by the rule. */
function nextShot(lang: Language, kind: UnitKey, level: number, power: GroundAmmo['power']): string {
  const cost = shotCost(kind, level), def = AMMUNITION[kind];
  const other = power === AMMO_POWER.full ? def.full : power === AMMO_POWER.mid ? def.mid : null;
  const bill = shotBill(lang, { ore: cost.ore, ...(other ? { [other]: cost.other } : {}) });
  return (lang === 'fr' ? 'Prochain tir : ' : 'Next shot: ') + bill;
}

function lack(lang: Language, kind: UnitKey, ammo: GroundAmmo): string | null {
  const missing = ammo.missing;
  if (!missing) return null;
  const fr = lang === 'fr', name = good(lang, missing.resource);
  const amount = missing.tons === undefined ? null : tonnes(missing.tons, lang);
  if (!ammo.power) {
    if (amount === null) return fr ? 'Il manque du minerai pour tirer.' : 'Ore is missing to fire.';
    return fr ? `Ajoutez ${amount} de minerai pour tirer.` : `Add ${amount} of ore to fire.`;
  }
  const goal = missing.power === AMMO_POWER.full ? (fr ? 'le plein feu' : 'full fire')
    : fr ? `un feu à ${percent(lang, missing.power)}` : `${percent(lang, missing.power)} fire`;
  const first = amount === null
    ? fr ? `Il manque ${de(name)} pour ${goal}.` : `${initial(name)} is missing for ${goal}.`
    : fr ? `Ajoutez ${amount} ${de(name)} pour ${goal}.` : `Add ${amount} of ${name} for ${goal}.`;
  if (missing.power === AMMO_POWER.full) return first;
  const full = good(lang, AMMUNITION[kind].full);
  return first + ' ' + (fr ? `Avec ${full}, plein feu.` : `${initial(full)} gives full fire.`);
}

function shotsLeft(lang: Language, ammo: GroundAmmo): string | null {
  const { shots, atPower, power } = ammo;
  if (!power || shots === undefined) return null;
  const fr = lang === 'fr';
  const total = fr ? `${shots} ${shots > 1 ? 'tirs possibles' : 'tir possible'}`
    : `${shots} ${shots > 1 ? 'shots' : 'shot'} left`;
  if (atPower === undefined || atPower >= shots) return total;
  return total + (fr ? `, dont ${atPower} à ${percent(lang, power)}` : `, ${atPower} of them at ${percent(lang, power)}`);
}

/** One short mark for a list. Full fire needs none. */
export function AmmoTag({ ammo }: { ammo: GroundAmmo | undefined }) {
  const lang = useLanguage();
  if (!ammo || ammo.power === AMMO_POWER.full) return null;
  return <small className="def-ammo-tag" data-risk={!ammo.power || undefined}>{fireShare(lang, ammo.power)}</small>;
}

/** The same in one line, for the bar above the map. */
export function AmmoLine({ kind, ammo }: { kind: UnitKey; ammo: GroundAmmo }) {
  const lang = useLanguage();
  const parts = [fireShare(lang, ammo.power), shotsLeft(lang, ammo), lack(lang, kind, ammo)].filter(Boolean);
  return <span data-risk={!ammo.power || undefined} data-testid="ammunition-line">{parts.join(' · ')}</span>;
}

export function AmmoReadout({ kind, level, ammo }: { kind: UnitKey; level: number; ammo: GroundAmmo }) {
  const lang = useLanguage(), fr = lang === 'fr';
  const missing = lack(lang, kind, ammo), left = shotsLeft(lang, ammo);
  return (
    <div className="def-card" data-testid="ammunition">
      <h3 className="def-kicker"><Package size={17} aria-hidden />{fr ? 'Munitions' : 'Ammunition'}</h3>
      <p className="def-ammo-power" data-risk={!ammo.power || undefined}>
        <strong>{ammo.power ? fireShare(lang, ammo.power)
          : fr ? 'Sans minerai : cette unité ne tire pas' : 'No ore: this unit does not fire'}</strong>
        {left && <span>{left}</span>}
      </p>
      {!!ammo.power && <p className="def-hint">{nextShot(lang, kind, level, ammo.power)}</p>}
      {missing && <p className="def-hint">{missing}</p>}
    </div>
  );
}
