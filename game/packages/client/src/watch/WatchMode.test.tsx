/** @verifies docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
// @vitest-environment node
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import {
  WATCH_MODES,
  WatchMode,
  accessibleName,
  modeForKey,
  normalizeCount,
  visibleCount,
  type Mode,
  type WatchModeLang,
} from "./WatchMode";

const COUNTS: Record<Mode, number> = { all: 12, alerts: 3, away: 1, stored: 0 };

function render(value: Mode, lang: WatchModeLang = "en", counts = COUNTS): string {
  return renderToStaticMarkup(
    <WatchMode lang={lang} value={value} counts={counts} onChange={() => undefined} />,
  );
}

/** Opening tag of each key, in document order. */
function keyTags(html: string): string[] {
  return html.match(/<button[^>]*>/g) ?? [];
}

function tagFor(html: string, mode: Mode): string {
  const tag = keyTags(html).find((candidate) => candidate.includes(`data-mode="${mode}"`));
  if (tag === undefined) throw new Error(`No key rendered for ${mode}`);
  return tag;
}

describe("modeForKey", () => {
  it.each<[Mode, string, Mode]>([
    ["all", "ArrowRight", "alerts"],
    ["alerts", "ArrowRight", "away"],
    ["away", "ArrowRight", "stored"],
    ["stored", "ArrowRight", "all"],
    ["all", "ArrowLeft", "stored"],
    ["alerts", "ArrowLeft", "all"],
    ["away", "ArrowLeft", "alerts"],
    ["stored", "ArrowLeft", "away"],
    ["all", "ArrowDown", "away"],
    ["alerts", "ArrowDown", "stored"],
    ["away", "ArrowDown", "all"],
    ["stored", "ArrowDown", "alerts"],
    ["all", "ArrowUp", "away"],
    ["alerts", "ArrowUp", "stored"],
    ["away", "ArrowUp", "all"],
    ["stored", "ArrowUp", "alerts"],
  ])("moves from %s with %s to %s", (from, key, expected) => {
    expect(modeForKey(from, key)).toBe(expected);
  });

  it.each(WATCH_MODES)("handles Home, End, Space and Enter from %s", (mode) => {
    expect(modeForKey(mode, "Home")).toBe("all");
    expect(modeForKey(mode, "End")).toBe("stored");
    expect(modeForKey(mode, " ")).toBe(mode);
    expect(modeForKey(mode, "Enter")).toBe(mode);
  });

  it.each(["Tab", "Escape", "a", "PageDown", ""])("leaves %j to the page", (key) => {
    expect(modeForKey("all", key)).toBeNull();
  });
});

describe("counts", () => {
  it.each<[number, number]>([
    [0, 0],
    [7, 7],
    [2.9, 2],
    [-4, 0],
    [Number.NaN, 0],
    [Number.POSITIVE_INFINITY, 0],
  ])("normalizes %d to %d", (input, expected) => {
    expect(normalizeCount(input)).toBe(expected);
  });

  it("caps only the visible counter", () => {
    expect(visibleCount(999)).toBe("999");
    expect(visibleCount(1000)).toBe("999+");
    expect(accessibleName("en", "alerts", 1234)).toBe("Alerts, 1,234 ships");
    // The French group separator is a no-break space whose code point depends on ICU.
    expect(accessibleName("fr", "alerts", 1234)).toMatch(/^Alertes, 1\s234 vaisseaux$/);
  });

  it("uses each language's plural rule", () => {
    expect(accessibleName("fr", "stored", 0)).toBe("Remisés, 0 vaisseau");
    expect(accessibleName("fr", "stored", 1)).toBe("Remisés, 1 vaisseau");
    expect(accessibleName("fr", "stored", 2)).toBe("Remisés, 2 vaisseaux");
    expect(accessibleName("en", "stored", 0)).toBe("Stored, 0 ships");
    expect(accessibleName("en", "stored", 1)).toBe("Stored, 1 ship");
  });
});

describe("WatchMode server rendering", () => {
  it.each<[WatchModeLang, string, string[]]>([
    ["fr", "Filtrer les vaisseaux", ["Tous", "Alertes", "Sortis", "Remisés"]],
    ["en", "Filter ships", ["All", "Alerts", "Away", "Stored"]],
  ])("names the group and its keys in %s", (lang, group, labels) => {
    const html = render("all", lang);
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain(`aria-label="${group}"`);
    expect(html).toContain(`lang="${lang}"`);
    for (const label of labels) expect(html).toContain(`>${label}</span>`);
  });

  it("renders the four radios in reading order", () => {
    const tags = keyTags(render("all"));
    expect(tags).toHaveLength(WATCH_MODES.length);
    WATCH_MODES.forEach((mode, index) => {
      expect(tags[index]).toContain(`data-mode="${mode}"`);
      expect(tags[index]).toContain('role="radio"');
      expect(tags[index]).toContain('type="button"');
    });
  });

  it.each(WATCH_MODES)("makes %s the only checked radio and tab stop", (value) => {
    const html = render(value);
    for (const mode of WATCH_MODES) {
      const tag = tagFor(html, mode);
      expect(tag).toContain(`aria-checked="${mode === value}"`);
      expect(tag).toContain(`tabindex="${mode === value ? 0 : -1}"`);
    }
  });

  it("keeps modes without results selectable", () => {
    const html = render("stored", "en", { all: 0, alerts: 0, away: 0, stored: 0 });
    expect(html).not.toContain("disabled");
    expect(tagFor(html, "stored")).toContain('aria-checked="true"');
    expect(tagFor(html, "alerts")).toContain('data-empty="true"');
  });

  it("does not emit a change while rendering", () => {
    const onChange = vi.fn<(mode: Mode) => void>();
    renderToStaticMarkup(
      <WatchMode lang="en" value="away" counts={COUNTS} onChange={onChange} />,
    );
    expect(onChange).not.toHaveBeenCalled();
  });
});
