/** @spec docs/BACKLOG.md#O1-63 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/DESIGN_SYSTEM.md §7 | docs/MANUAL_PLAN.md §5 */

/** The part of a DOM node this reading needs. */
export interface Fragment {
  nodeType: number;
  nodeName: string;
  textContent: string | null;
  childNodes: ArrayLike<Fragment>;
  matches?(selector: string): boolean;
}
const TEXT = 3;
const CONTROL = 'button,input,select,textarea,a[href]';

/** True when a family has something to use or to read. This is the only rule for
 * listing a tab: it reads what the panel really shows, hidden tabs included.
 * Titles, field names and controls that are off do not count. A reason written
 * beside a locked control does. */
export function holdsSomething(node: Fragment): boolean {
  if (node.nodeType === TEXT) return !!node.textContent?.trim();
  if (!node.matches || node.matches('[hidden],[aria-hidden=true],svg,h2,h3,h4,legend,option')) return false;
  if (node.matches('section>strong:first-child')) return false;
  if (node.matches(CONTROL)) return !node.matches(':disabled');
  if (node.matches('[role=progressbar],progress,[role=timer]')) return true;
  const children = Array.from(node.childNodes);
  if (node.matches('label')) return children.some(hasLiveControl);
  return children.some(holdsSomething);
}

function hasLiveControl(node: Fragment): boolean {
  if (!node.matches) return false;
  if (node.matches(CONTROL)) return !node.matches(':disabled');
  return Array.from(node.childNodes).some(hasLiveControl);
}
