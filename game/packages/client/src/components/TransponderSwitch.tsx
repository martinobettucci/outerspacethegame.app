/** @spec docs/BACKLOG.md#O2-50 | docs/DESIGN_SYSTEM_APP.md §14.133 | docs/DAT.md §14.135 | docs/MANUAL_PLAN.md §10.116 */
import { useId, useState } from 'react';
import { Radio } from 'lucide-react';
import { carriesTransponder, transponderEmits } from '@atg/shared';
import { api, type ShipView } from '../api';
import { transponderLabels } from '../i18n/transponderLabels';
import { useLanguage } from '../i18n/session';
import './transponder.css';

interface Props {
  ship: Pick<ShipView, 'id' | 'accessories' | 'transponderOn' | 'status' | 'followShipId'>;
  refresh: () => Promise<void>;
  failed: (error: unknown) => void;
}

export function TransponderSwitch({ ship, refresh, failed }: Props) {
  const t = transponderLabels[useLanguage()];
  const id = useId();
  const [busy, setBusy] = useState(false);
  if (!carriesTransponder(ship.accessories)) return null;
  const on = ship.transponderOn;
  const silent = !transponderEmits({ on: true, accessories: ship.accessories, status: ship.status,
    followShipId: ship.followShipId ?? null });
  const state = !on ? t.off : ship.accessories.includes('beacon_transponder_enhanced') ? t.onFaction : t.onFriends;
  async function toggle() {
    if (busy) return;
    setBusy(true);
    try {
      await api.setTransponder(ship.id, !on);
      await refresh();
    } catch (error) {
      failed(error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="transponder" aria-labelledby={id + '-title'}>
      <strong className="gx-title" id={id + '-title'}>{t.title}</strong>
      <button type="button" role="switch" className="chart-key gx-start" aria-checked={on}
        aria-describedby={id + '-state'} aria-disabled={busy} onClick={toggle}>
        <Radio size={14} aria-hidden /> {t.switch}
      </button>
      <p id={id + '-state'} role="status">{state}{silent && ' ' + t.stored}</p>
      <small>{t.friendsNote}</small>
    </section>
  );
}
