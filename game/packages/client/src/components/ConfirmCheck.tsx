/** @spec docs/BACKLOG.md#O1-117 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.208 | docs/MANUAL_PLAN.md §10.186 */
import { confirmLabel } from '../i18n/confirmCheck';
import { useLanguage } from '../i18n/session';
import './confirmCheck.css';

/** One tick before an order that cannot be undone. The key that sends the order
 * stays closed until then and takes `id` as its description. */
export function ConfirmCheck({ id, checked, onChange, disabled }: {
  id?: string; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean;
}) {
  const lang = useLanguage();
  return (
    <label className="confirm-check" id={id} data-testid="confirm-check">
      <input type="checkbox" checked={checked} disabled={disabled}
        onChange={(event) => onChange(event.currentTarget.checked)} />
      <span>{confirmLabel[lang]}</span>
    </label>
  );
}
