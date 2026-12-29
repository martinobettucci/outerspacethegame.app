/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
import { GEAR, governancePrivileges } from '@atg/shared';
import { printedKey } from './schemaHere';
import { OrderQuote } from '../unlock/OrderQuote';
import { forecastOrder, workshopLine } from '../unlock/worksForecast';
import { GearAbout } from '../components/About';
import { useEffect, useRef } from 'react';
import { Group, Vector3 } from 'three';
import { displayInstrument } from '../scenes/three/panelHardware';
import { filmLoop } from '../components/filmLoop';
import { makeBlueprint } from './blueprint';
import { DesignPress } from './DesignPress';
import { FirstMineNotice } from '../components/FirstMineNotice';
import { printingDesk, type PlanLanguage } from './designs';
import type { PlanetDetail } from '../api';

function CardTray({ printing }: { printing: boolean }) {
  const screen = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = screen.current;
    if (!el) return;
    const display = displayInstrument(el);
    const tray = makeBlueprint(190);
    const mount = new Group();
    mount.add(tray.root);
    mount.lookAt(new Vector3(2.6, 1.8, 4));
    mount.quaternion.invert();
    mount.scale.setScalar(0.78);
    const stop = filmLoop((seconds, reduced) => {
      const insertion = reduced ? 0.83 : Math.min(1, seconds / 1.3);
      tray.sample(
        seconds,
        printing ? 'packing' : 'released',
        printing ? insertion : 1 - insertion,
        reduced,
      );
      el.hidden = !display.draw(mount);
    }, 1000 / 15);
    return () => {
      stop();
      tray.dispose();
      display.unmount();
    };
  }, [printing]);
  return (
    <canvas
      aria-hidden="true"
      ref={screen}
      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
    />
  );
}

export default function SpaceportPress({
  planet,
  lang,
  printing,
  siteId,
  order,
  initial,
}: {
  initial?: string;
  planet: PlanetDetail;
  lang: PlanLanguage;
  printing: boolean;
  siteId?: string;
  order: (key: string) => Promise<void>;
}) {
  const port = planet.buildings?.find(b => b.id === siteId && b.key === 'spaceport');
  const speed = port?.service?.articleRate ?? port?.service?.rate ?? 1;
  const factor = governancePrivileges(planet.tech.governingArchetypes ?? []).industrialDuration;
  return (
    <DesignPress
      initial={initial}
      designs={printingDesk(planet, lang).map(d => ({ ...d, hours: d.hours * factor / speed }))}
      about={(key) => <GearAbout itemKey={printedKey(planet, GEAR[key]!.design!)} printed />}
      locale={lang}
      onPrint={order}
      outlook={(design) => (<>
        {planet.worksStore && <OrderQuote works={forecastOrder(planet.worksStore,
          Object.fromEntries(design.materials.map(m => [m.key, m.tons])), design.hours, workshopLine(planet))} />}
        <FirstMineNotice
          world={planet}
          instalments
          oreT={design.materials.find((m) => m.key === 'ore')?.tons ?? 0}
        />
      </>)}
      stage={<CardTray printing={printing} />}
    />
  );
}
