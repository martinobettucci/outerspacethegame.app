/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @spec docs/BACKLOG.md#O1-67 | docs/BACKLOG.md#O1-75 | docs/DESIGN_SYSTEM_APP.md §14.96, §14.100 */
/** @spec docs/BACKLOG.md#O1-64 | docs/FLIGHT.md §8/9/21 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM_APP.md §14.96 | docs/DAT.md §14.80 | docs/MANUAL_PLAN.md §10.78 */
import { useEffect, useRef, useState } from 'react';
import { Crosshair, EyeOff, Orbit } from 'lucide-react';
import { api, type DerelictView, type GalaxyBody, type ShipView } from '../api';
import { routeValue } from '../i18n/issuedNames';
import { surveyName } from '../i18n/surveyNames';
import { resourceName } from '../i18n/terms';
import { helmLabels } from '../i18n/helmLabels';
import { tripLabels } from '../i18n/tripLabels';
import { cartographicRadius } from '../scenes/three/celestials';
import type { CourseSight } from '../scenes/courseSight';
import { hullPortrait } from '../scenes/three/VesselStage';
import type { CourseTarget } from './CourseReview';
import { paintDebris, paintOpenSpace, paintSilhouette } from './tripGlass';
import './tripSight.css';

/** Backing pixels: sharp on a phone at three pixels to one. */
const PICTURE_PX = 320;
type Survey = 'known' | 'reading' | 'unsurveyed' | 'unavailable';

/** What this captain may see of a destination, from data already held. */
export function tripKind(target: CourseTarget, body: GalaxyBody | undefined) {
  if (target.beacon) return target.beacon.kind;
  if (body) return 'body';
  return target.id ? 'lost' : 'space';
}

/** Detail comes from a survey of the second level or better. Your own
 * worlds and the bodies that shine or bend light need none. */
function useSurvey(body: GalaxyBody | undefined): Survey {
  const ask = body && body.bodyType === 'planet' && !body.owned ? body.id : undefined;
  const [report, setReport] = useState<{ id: string; survey: Survey }>();
  useEffect(() => {
    if (!ask) return;
    let live = true;
    api
      .bodyIntel(ask)
      .then(({ intel }) => live && setReport({ id: ask, survey: intel.tier >= 2 ? 'known' : 'unsurveyed' }))
      .catch(() => live && setReport({ id: ask, survey: 'unavailable' }));
    return () => {
      live = false;
    };
  }, [ask]);
  return !ask ? 'known' : report?.id === ask ? report.survey : 'reading';
}

/** The destination of a course under review, shown and named together. */
export function TripSight({
  lang,
  name,
  target,
  body,
  distancePc,
  fleet,
  wrecks,
  gate,
  sight,
}: {
  lang: 'en' | 'fr';
  name: string;
  target: CourseTarget;
  body?: GalaxyBody;
  distancePc: number;
  fleet: ShipView[];
  wrecks: DerelictView[];
  gate: boolean;
  sight?: CourseSight;
}) {
  const words = tripLabels[lang];
  const kind = tripKind(target, body);
  const survey = useSurvey(body);
  const hull =
    kind === 'ship'
      ? fleet.find((s) => s.id === target.beacon?.id)
      : kind === 'wreck'
        ? wrecks.find((w) => w.id === target.beacon?.id)
        : undefined;
  const tube = useRef<HTMLCanvasElement>(null);
  const shown = kind === 'body' && survey === 'known';
  // A new reading of the sky must not repaint the same globe every poll.
  const look = body && [body.id, body.bodyType, body.size, body.climate, body.ownerId, body.flaring, body.annihilated, body.artificial].join();
  useEffect(() => {
    const canvas = tube.current,
      c = canvas?.getContext('2d');
    if (!canvas || !c) return;
    if (kind === 'space') paintOpenSpace(c, PICTURE_PX);
    else if (kind === 'junk') {
      const { id, field } = target.beacon!;
      // The flat drawing serves a display without three dimensions.
      if (!(field && sight?.wreckPortrait({ id, ...field }, canvas)))
        paintDebris(c, PICTURE_PX, field?.containers, !field?.containers || field.amountT > 0);
    }
    else if (!(shown && body && sight?.portrait(body, canvas)))
      paintSilhouette(c, PICTURE_PX, body ? Math.min(0.86, 0.34 + cartographicRadius(body) * 0.045) : 0.5);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, shown, look, sight, target.beacon?.id, target.beacon?.field?.containers, target.beacon?.field?.amountT]);

  const type =
    kind === 'body' && body
      ? body.bodyType === 'planet'
        ? [words.planet, body.size?.toUpperCase(), body.climate && surveyName(lang, body.climate)]
        : body.bodyType === 'star'
          ? [words.star, body.starClass?.toUpperCase(), body.starFuelType && resourceName(lang, `fuel_${body.starFuelType}`)]
          : [words.hole]
      : [kind === 'wreck' ? words.drifting : kind === 'junk' ? words.debris : kind === 'ship' ? words.yourShip : kind === 'lost' ? words.lost : words.openSpace];
  const owner =
    body?.bodyType === 'planet' ? (body.owned ? words.yourWorld : (body.ownerName ?? words.unclaimed)) : undefined;
  const seal =
    kind === 'body' && survey !== 'known'
      ? survey === 'unsurveyed'
        ? words.notSurveyed
        : survey === 'reading'
          ? words.surveying
          : words.noSurvey
      : undefined;
  const picture =
    kind === 'space' ? words.emptyChart : `${shown || hull || kind === 'junk' ? words.pictureOf : words.silhouetteOf} ${name}`;

  return (
    <section className="trip-sight" aria-label={words.region} data-kind={kind} data-survey={kind === 'body' ? survey : undefined}>
      <figure className="trip-picture">
        {hull ? (
          <img
            src={hullPortrait({ hullCategory: hull.hullCategory, hullSize: hull.hullSize, probeLevel: 'probeLevel' in hull ? hull.probeLevel : 1 } as ShipView)}
            alt={picture}
            data-adrift={kind === 'wreck' || undefined}
          />
        ) : (
          <canvas ref={tube} role="img" aria-label={picture} width={PICTURE_PX} height={PICTURE_PX} />
        )}
      </figure>
      <div className="trip-record">
        <strong>{name}</strong>
        <span>{type.filter(Boolean).join(' · ')}</span>
        {owner && <span>{words.owner} · {owner}</span>}
        {(seal || gate) && (
          <p className="trip-seals">
            {seal && <b data-open={survey === 'unsurveyed' || undefined}><EyeOff size={13} aria-hidden /> {seal}</b>}
            {gate && <b className="trip-gate"><img src="/generated/models/building-stargate_yard-3.webp" alt="" width="30" height="24" /> {words.gate}</b>}
          </p>
        )}
        {kind === 'space' && <p className="trip-unknown">{words.unknown}</p>}
      </div>
      <dl>
        <dt>
          <Crosshair size={15} aria-hidden /> {helmLabels[lang].target}
        </dt>
        <dd>
          {routeValue(target.x, lang, 2)} · {routeValue(target.y, lang, 2)} pc
        </dd>
        <dt>
          <Orbit size={15} aria-hidden /> Distance
        </dt>
        <dd>{routeValue(distancePc, lang, 2)} pc</dd>
      </dl>
    </section>
  );
}
