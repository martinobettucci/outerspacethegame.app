/** @verifies docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  FleetOrders,
  formatGameHours,
  formatMissionClock,
  formatProgress,
  formatRange,
  formatRealMinutes,
  formatUtc,
  readVoyage,
} from "./FleetOrders";
import type { FleetOrdersProps, Order } from "./FleetOrders";

const NBSP = "\u00a0";
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const DEPART = Date.UTC(2031, 0, 4, 8, 0);
const ARRIVAL = DEPART + 10 * HOUR;

const ORDER: Order = {
  title: "Survey wing",
  leg: "outbound",
  destination: "Kepler Reach",
  departMs: DEPART,
  arrivalMs: ARRIVAL,
  rangePc: 12.34,
};

const WITHOUT_DEPARTURE: Order = { title: "Survey wing", arrivalMs: ARRIVAL };

function render(overrides: Partial<FleetOrdersProps> = {}): string {
  const props: FleetOrdersProps = {
    lang: "en",
    focus: ORDER,
    nowMs: DEPART + 5 * HOUR,
    speed: 60,
    ...overrides,
  };
  return renderToStaticMarkup(<FleetOrders {...props} />);
}

function count(html: string, needle: string): number {
  return html.split(needle).length - 1;
}

describe("readVoyage", () => {
  it("derives progress, game time and real time from the live UTC date", () => {
    expect(readVoyage(ORDER, DEPART + 5 * HOUR, 60)).toEqual({
      phase: "underway",
      progress: 0.5,
      elapsedMs: 300 * HOUR,
      gameMsLeft: 300 * HOUR,
      realMsLeft: 5 * HOUR,
      paused: false,
    });
  });

  it.each([1,60,400,2400,3600])("keeps a ten hour flight exactly ten game hours long at %s",speed=>{
     const flight={departMs:DEPART,arrivalMs:DEPART+10*HOUR/speed};
     const half=readVoyage(flight,DEPART+5*HOUR/speed,speed);
     expect(half.gameMsLeft).toBe(5*HOUR);
     expect(half.realMsLeft).toBe(5*HOUR/speed);
     expect(half.progress).toBe(.5);
     expect(readVoyage(flight,flight.arrivalMs+25000,speed).elapsedMs).toBe(10*HOUR);
  });

  it("holds the ship at the start before departure", () => {
    const reading = readVoyage(ORDER, DEPART - HOUR, 1);
    expect(reading.phase).toBe("scheduled");
    expect(reading.progress).toBe(0);
    expect(reading.elapsedMs).toBe(-HOUR);
    expect(reading.gameMsLeft).toBe(11 * HOUR);
  });

  it("switches to awaiting report exactly at arrival", () => {
    expect(readVoyage(ORDER, ARRIVAL - 1, 1).phase).toBe("underway");
    const arrived = readVoyage(ORDER, ARRIVAL, 1);
    expect(arrived.phase).toBe("awaiting-report");
    expect(arrived.progress).toBe(1);
    expect(arrived.gameMsLeft).toBeNull();
    expect(arrived.realMsLeft).toBeNull();
  });

  it("does not invent progress without a departure", () => {
    const reading = readVoyage(WITHOUT_DEPARTURE, DEPART, 1);
    expect(reading.phase).toBe("underway");
    expect(reading.progress).toBeNull();
    expect(reading.elapsedMs).toBeNull();
    expect(reading.gameMsLeft).toBe(10 * HOUR);
  });

  it.each([ARRIVAL, ARRIVAL + HOUR, Number.NaN])(
    "ignores the unusable departure %s",
    (departMs) => {
      const reading = readVoyage({ departMs, arrivalMs: ARRIVAL }, DEPART, 1);
      expect(reading.progress).toBeNull();
      expect(reading.elapsedMs).toBeNull();
    },
  );

  it("distinguishes a paused game from an unusable speed", () => {
    const paused = readVoyage(ORDER, DEPART, 0);
    expect(paused.paused).toBe(true);
    expect(paused.realMsLeft).toBeNull();
    for (const speed of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const reading = readVoyage(ORDER, DEPART, speed);
      expect(reading.paused).toBe(false);
      expect(reading.realMsLeft).toBeNull();
      expect(reading.gameMsLeft).toBe(10 * HOUR);
    }
  });

  it("reports unknown for unusable timestamps", () => {
    expect(readVoyage({ arrivalMs: Number.NaN }, DEPART, 1).phase).toBe("unknown");
    expect(readVoyage({ arrivalMs: 1e20 }, DEPART, 1).phase).toBe("unknown");
    expect(readVoyage(ORDER, Number.NaN, 1).phase).toBe("unknown");
  });
});

describe("clock formatting", () => {
  it("formats the mission clock on both sides of departure", () => {
    expect(formatMissionClock(0)).toBe("T+00:00");
    expect(formatMissionClock(3 * HOUR + 20 * MINUTE + 59_999)).toBe("T+03:20");
    expect(formatMissionClock(51 * HOUR)).toBe("T+51:00");
    expect(formatMissionClock(-1)).toBe("T\u221200:01");
    expect(formatMissionClock(-90 * MINUTE)).toBe("T\u221201:30");
  });

  it("formats UTC dates in both languages", () => {
    const instant = Date.UTC(2031, 11, 1, 4, 5);
    expect(formatUtc(instant, "en", false)).toEqual({ date: `1${NBSP}Dec`, time: "04:05" });
    expect(formatUtc(instant, "fr", true)).toEqual({
      date: `1er${NBSP}déc.${NBSP}2031`,
      time: "04:05",
    });
  });

  it("rounds game hours up without a premature zero", () => {
    expect(formatGameHours(1, "en")).toBe(`0.1${NBSP}h`);
    expect(formatGameHours(1.1 * HOUR, "en")).toBe(`1.1${NBSP}h`);
    expect(formatGameHours(12.4 * HOUR, "fr")).toBe(`12,4${NBSP}h`);
    expect(formatGameHours(100 * HOUR - 1, "en")).toBe(`100${NBSP}h`);
    expect(formatGameHours(100 * HOUR + 1, "en")).toBe(`101${NBSP}h`);
  });

  it("rounds real minutes up and marks the last one", () => {
    expect(formatRealMinutes(MINUTE - 1)).toBe(`<1${NBSP}min`);
    expect(formatRealMinutes(MINUTE)).toBe(`1${NBSP}min`);
    expect(formatRealMinutes(5 * MINUTE + 1)).toBe(`6${NBSP}min`);
    expect(formatRealMinutes(200 * MINUTE)).toBe(`200${NBSP}min`);
  });

  it("never shows 100 % before arrival", () => {
    expect(formatProgress(0.29, "en")).toBe("29%");
    expect(formatProgress(0.999999999999, "en")).toBe("99%");
    expect(formatProgress(1, "fr")).toBe(`100${NBSP}%`);
  });

  it("formats a range only when it is meaningful", () => {
    expect(formatRange(12.34, "en")).toBe(`12.3${NBSP}pc`);
    expect(formatRange(1.5, "fr")).toBe(`1,50${NBSP}pc`);
    expect(formatRange(0.004, "en")).toBe(`<0.01${NBSP}pc`);
    expect(formatRange(undefined, "en")).toBeNull();
    expect(formatRange(-1, "en")).toBeNull();
    expect(formatRange(Number.NaN, "en")).toBeNull();
  });
});

describe("FleetOrders", () => {
  it("renders an outbound voyage in English", () => {
    const html = render();
    expect(html).toContain('data-phase="underway"');
    expect(html).toContain("Outbound");
    expect(html).toContain("Survey wing");
    expect(html).toContain("Kepler Reach");
    expect(html).toContain(`12.3${NBSP}pc`);
    expect(html).toContain("T+300:00");
    expect(html).toContain('dateTime="2031-01-04T18:00:00.000Z"');
    expect(html).toContain(`4${NBSP}Jan`);
    expect(html).toContain("18:00");
    expect(html).toContain(`300${NBSP}h`);
    expect(html).toContain(`300${NBSP}min`);
  });

  it("renders the same voyage in French", () => {
    const html = render({ lang: "fr", focus: { ...ORDER, leg: "evacuation" } });
    expect(html).toContain('lang="fr"');
    expect(html).toContain("Évacuation");
    expect(html).toContain(`4${NBSP}janv.`);
    expect(html).toContain(`300${NBSP}h`);
    expect(html).toContain("Réel");
  });

  it("exposes progress and lights only the lamps already passed", () => {
    const html = render();
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="50"');
    expect(html).toContain('aria-valuetext="50%"');
    expect(html).toContain("--fo-progress:0.5");
    expect(count(html, 'data-lit="true"')).toBe(5);
    expect(count(html, 'data-lit="false"')).toBe(4);
  });

  it("shows no ship or value when progress is unknown", () => {
    const html = render({ focus: WITHOUT_DEPARTURE });
    expect(html).not.toContain("aria-valuenow");
    expect(html).toContain('aria-valuetext="Progress unknown"');
    expect(html).not.toContain("fleet-orders__ship");
    expect(html).not.toContain("T+");
    expect(html).toContain("fleet-orders__stop");
    expect(html).toContain(`300${NBSP}h`);
  });

  it("replaces the countdown with an announced report status after arrival", () => {
    const html = render({ nowMs: ARRIVAL + HOUR });
    expect(html).toContain('data-phase="awaiting-report"');
    expect(html).toContain("Survey wing – Awaiting report</p>");
    expect(html).toContain('aria-valuenow="100"');
    expect(html).not.toContain(">Game<");
    expect(html).not.toContain(">Real<");
    expect(render({ nowMs: ARRIVAL, lang: "fr" })).toContain("Rapport attendu");
  });

  it("keeps an empty live region mounted while under way", () => {
    expect(render()).toContain('role="status"></p>');
    expect(render({ focus: null })).toContain('role="status"></p>');
  });

  it("states a pause or an unusable speed instead of real minutes", () => {
    const paused = render({ speed: 0 });
    expect(paused).toContain("paused");
    expect(paused).not.toContain(`${NBSP}min`);
    expect(render({ speed: Number.NaN })).toContain("n/a");
  });

  it("adds the year when the arrival is far away", () => {
    expect(render()).not.toContain(`Jan${NBSP}2031`);
    expect(render({ nowMs: ARRIVAL - 400 * DAY })).toContain(`Jan${NBSP}2031`);
  });

  it("survives an unusable arrival without a countdown", () => {
    const html = render({ focus: { ...ORDER, arrivalMs: Number.NaN } });
    expect(html).toContain('data-phase="unknown"');
    expect(html).toContain("n/a");
    expect(html).not.toContain("<time");
    expect(html).not.toContain("NaN");
  });

  it("renders an idle instrument without a progress role", () => {
    const html = render({ focus: null });
    expect(html).toContain("No fleet orders under way");
    expect(html).not.toContain("progressbar");
    expect(render({ focus: null, lang: "fr" })).toContain("Aucun ordre de flotte en cours");
  });

  it("is deterministic and adds no keyboard stop", () => {
    const html = render();
    expect(render()).toBe(html);
    expect(html).not.toMatch(/tabindex|<button|<a[\s>]|<input|<select/i);
  });
});
