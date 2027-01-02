/** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198 */
/** A prepared career plays inside a window of past days. This reading says how
 * many of them were left once the story had what it needed, so a scenario that
 * drifts is seen before it stops. */

/** Every scenario keeps at least this share to spare: of its window, and of the
 * supplies it leaves for a departure. */
export const CAREER_MARGIN = 0.1;

export type CareerMargin = {
  career: string;
  windowDays: number;
  readyDay: number;
  /** Days of written steps that still come after the wait. */
  fixedDays: number;
  daysLeft: number;
  margin: string;
};

type Point = { at: number; fixed: number; since: number };

export function careerWindow(career: string, startMs: number, endMs: number, dayMs: number) {
  let reached = startMs;
  let ready: Point | undefined;
  const days = (ms: number) => Math.round((ms / dayMs) * 10) / 10;
  const left = (point: Point) => endMs - point.fixed - point.at;
  const share = (point: Point) => left(point) / (endMs - point.since);
  return {
    /** The clock of the story moves. A jump to the very end is the wait of a
     * written story: what came before it was ready. */
    reach(untilMs: number) {
      if (untilMs >= endMs && reached < endMs) ready ??= { at: reached, fixed: 0, since: startMs };
      reached = untilMs;
    },
    /** The story has what it needs and only waits from here, apart from
     * `fixedMs` of written steps. A story that joins the clock later gives its
     * own first day `sinceMs`. With several stories, the one with the smallest
     * share of its time left counts. */
    arrived(fixedMs = 0, sinceMs = startMs) {
      const point = { at: reached, fixed: fixedMs, since: sinceMs };
      if (!ready || share(point) < share(ready)) ready = point;
    },
    line(): CareerMargin {
      const point = ready ?? { at: reached, fixed: 0, since: startMs };
      return {
        career,
        windowDays: days(endMs - point.since),
        readyDay: days(point.at - point.since),
        fixedDays: days(point.fixed),
        daysLeft: days(left(point)),
        margin: (100 * share(point)).toFixed(1) + ' %',
      };
    },
  };
}

const opened: ReturnType<typeof careerWindow>[] = [];
export function openCareerWindow(career: string, startMs: number, endMs: number, dayMs: number) {
  const window = careerWindow(career, startMs, endMs, dayMs);
  opened.push(window);
  return window;
}

/** One line for each window this preparation opened. */
export const careerMargins = () => opened.map((window) => window.line());
