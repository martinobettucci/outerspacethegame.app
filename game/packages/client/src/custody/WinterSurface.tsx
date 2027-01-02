/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @spec docs/BACKLOG.md#O1-72 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §14.99 | docs/MANUAL_PLAN.md §10.81 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.77 | docs/DESIGN_SYSTEM_APP.md §14.92 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O4-19 | docs/COMBAT.md §§4, 26 | docs/DESIGN_GUIDE.md §10.1 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 */
/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import type { ColonyCraft } from '../scenes/colonyCraft';
import { resourceName } from '../i18n/terms';
import { isGenericMine } from '@atg/shared';
import { levelMark } from '../i18n/catalogue';
import { siteName } from '../i18n/genericMine';
import { formatPeople } from '../i18n/displayUnits';
import { useEffect, useState } from 'react';
import { useAppState } from '../state';
import { useGameClock } from '../hooks/useGameClock';
import { SurfaceWatch } from './SurfaceWatch';
import { SleepWork } from './SleepWork';
import { ColonyBoard } from '../scenes/ColonyBoard';
import { SkyReading } from '../scenes/SkyReading';
import type { PlanetDetail } from '../api';
import type { Lang } from './CustodyCounter';
import './winterSurface.css';

export function HoldWatch({ world, lang }: { world: PlanetDetail; lang: Lang }) {
  const { me, setView } = useAppState();
  const now = useGameClock();
  const h = world.hibernation!;
  const enter = () => setView({ kind: 'registry', world: world.id, custody: true, drawer: 'world' });
  useEffect(() => {
    function go(e: KeyboardEvent) {
      if (
        e.key.toLowerCase() !== 'r' ||
        document.documentElement.dataset.accessHotkeys==='off' ||
        e.defaultPrevented ||
        e.metaKey ||
        e.altKey ||
        e.ctrlKey ||
        e.isComposing ||
        e.repeat ||
        (e.target instanceof Element &&
          e.target.closest('input,textarea,select,[contenteditable=true]')) ||
        document.querySelector('[aria-modal=true]')
      )
        return;
      if (me?.localRegistry) {
        e.preventDefault();
        enter();
      }
    }
    window.addEventListener('keydown', go, true);
    return () => window.removeEventListener('keydown', go, true);
  }, [world.id, setView, me?.localRegistry]);
  return (
    <div className={h.mode === 'packing' ? 'winter-preparation' : 'winter-clock'}>
      <SurfaceWatch
        lang={lang}
        world={world.name}
        mode={h.mode}
        dueMs={h.dueMs}
        nowMs={now}
        sealedAtMs={h.sealedMs}
        open={enter}
      />
    </div>
  );
}

export function WinterSurface({
  world,
  lang,
  craft,
}: {
  world: PlanetDetail;
  lang: Lang;
  craft: ColonyCraft | null;
}) {
  const { me, setView } = useAppState();
  const [selected, inspect] = useState<string | null>(null);
  const [closeUp, locate] = useState<{ id: string }>();
  const b = world.buildings.find((o) => o.id === selected);
  const scale = me?.timeScale ?? 1;
  const fr = lang === 'fr';
  const t = (en: string, frText: string) => (fr ? frText : en);
  return (
    <div className="planet-scene winter-surface" data-climate={world.climate}>
      <div className="planet-stage">
        <ColonyBoard
          defend={(unitId) => setView({ kind: 'combat', bodyId: world.id, tab: 'garrison', unitId })}
          planet={world}
          craft={craft}
          command={(ship) => setView({ kind: 'galaxy', shipId: ship.id })}
          closeUp={closeUp ?? null}
          scale={scale}
          card={null}
          selected={selected}
          inspect={(id) => {
            inspect(id);
            locate({ id });
          }}
          place={() => {}}
          cancel={() => inspect(null)}
        />
        <header className="planet-plaque">
          <button
            type="button"
            className="ls-button"
            onClick={() => setView({ kind: 'galaxy', bodyId: world.id })}
          >
            {t('Galaxy chart', 'Carte galactique')}
          </button>
          <h2>{world.name}</h2>
          <span>
            {world.size.toUpperCase()} · {world.quality} ·{' '}
            {formatPeople(lang, world.population)} {t('residents', 'habitants')}
          </span>
          <SkyReading planet={world} scale={scale} lang={lang} />
          <button
            type="button"
            className="ls-button"
            onClick={() => setView({ kind: 'combat', bodyId: world.id, tab: 'garrison' })}
          >
            {t('Defence', 'Défense')}
          </button>
        </header>
        <aside className="winter-lab">
          <HoldWatch world={world} lang={lang} />
          {b && (
            <section aria-live="polite">
              <b>
                {siteName(lang, b)} · {levelMark(lang, b.level)}
              </b>
              {!isGenericMine(b.key, b.recipe) && <p>
                {t('Assigned staff', 'Personnel affecté')} · {formatPeople(lang, b.workforce)}
              </p>}
              <span>
                {b.condition?.repairOre
                  ? t('Damage recorded', 'Dégâts enregistrés')
                  : t('Operations paused', 'Activité suspendue')}
              </span>
            </section>
          )}
          <SleepWork
            groups={world.hibernation!.calendar.groups}
            language={lang}
            scale={scale}
            reduced={true}
          />
          <section>
            <h3>{t('Stores under seal', 'Stocks sous scellé')}</h3>
            {Object.entries(world.stock)
              .filter(([, v]) => v.amount > 0)
              .map(([k, v]) => (
                <div key={k}>
                  <span>{resourceName(lang, k)}</span>
                  <b>{v.amount.toLocaleString(lang, { maximumFractionDigits: 3 })} T</b>
                </div>
              ))}
          </section>
        </aside>
      </div>
    </div>
  );
}
