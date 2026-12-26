/** @verifies docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/**
 * Proofreading of control labels that overflow or are cut off in the browser.
 *
 * `collectClipping` is meant to be handed as is to Playwright:
 *
 *   const findings = await page.locator('#hud').evaluate(collectClipping);
 *
 * Playwright sends the function's source text to the page, so every constant and
 * helper lives inside the function. Only the types below are outside: they are
 * erased at compile time.
 *
 * The function only reads layout. It never clicks, scrolls, focuses or edits the
 * page. The canvas used to measure glyphs is never attached to the document.
 */

export interface ClipFinding {
  /** CSS selector designating the control, unique in its document. */
  selector: string;
  /** Label of the control as written in the DOM, with whitespace collapsed. */
  text: string;
  /**
   * `x` when width is missing, `y` when height is missing. Under a rotated
   * parent, these are the directions of the text, not those of the screen.
   */
  axis: 'x' | 'y';
  /** Pixels lost by the worst line of text, as painted (after zoom and scale). */
  clippedBy: number;
  /** Which text is affected, what cuts it and why it counts as an error. */
  evidence: string;
}

type Axis = 'x' | 'y';

/** How a box treats content that leaves it along one axis. */
type Mode = 'none' | 'cut' | 'scroll';

/** Positioning scheme, which decides which ancestors can clip an element. */
type Flow = 'flow' | 'absolute' | 'fixed' | 'top-layer';

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Linear part of a 2D transform: x' = a·x + c·y, y' = b·x + d·y. */
interface Linear {
  a: number;
  b: number;
  c: number;
  d: number;
}

/** One dimension of a box: every start position scrolling allows, and its length. */
interface Span {
  lo: number;
  hi: number;
  length: number;
}

/** A clipping ancestor; `el` is null for the viewport. */
interface Step extends Record<Axis, Mode> {
  el: Element | null;
}

/** One painted line of text. */
interface Fragment {
  host: Element;
  text: string;
  box: Box;
  inFlow: boolean;
}

interface Issue {
  axis: Axis;
  amount: number;
  text: string;
  reason: string;
}

export function collectClipping(root: Element): ClipFinding[] {
  const doc = root.ownerDocument;
  const view = doc.defaultView;
  if (!view || !root.isConnected) return [];

  // ---------------------------------------------------------------- settings

  const MAX_ELEMENTS = 20_000;
  const MAX_TEXT_NODES = 100; // per control
  const MAX_LINES = 50; // per text node
  const MAX_LABEL = 160;
  /** Losses up to this many painted pixels are rounding or antialiasing. */
  const TOLERANCE: Record<Axis, number> = { x: 1, y: 1.5 };
  /** A clipping box this thin is a "screen reader only" box, not a layout. */
  const HIDDEN_BOX = 2;
  const AXES: readonly Axis[] = ['x', 'y'];
  const IDENTITY: Linear = { a: 1, b: 0, c: 0, d: 1 };

  const CONTAINERS = 'form, main, section, nav, ul, ol, dialog, html, body';
  const ROLES = [
    'button',
    'link',
    'tab',
    'switch',
    'checkbox',
    'radio',
    'option',
    'menuitem',
    'menuitemcheckbox',
    'menuitemradio',
    'treeitem',
  ];
  const CONTROLS = [
    'button',
    'summary',
    'a[href]',
    'input[type="button"]',
    'input[type="submit"]',
    'input[type="reset"]',
    `[onclick]:not(${CONTAINERS})`,
    `[data-action]:not(${CONTAINERS}):not(:has(nav, main, [role="navigation"]))`,
    ...ROLES.map((role) => `[role="${role}"]`),
  ].join(', ');
  const TOP_LAYER = [':modal', ':popover-open', ':fullscreen']
    .filter((selector) => view.CSS.supports(`selector(${selector})`))
    .join(', ');

  // ----------------------------------------------------------------- helpers

  const px = (value: string): number => Number.parseFloat(value) || 0;
  const round = (value: number): number => Math.round(value * 10) / 10;
  const collapse = (text: string): string => text.replace(/\s+/g, ' ').trim();
  const shorten = (text: string): string =>
    text.length > MAX_LABEL ? `${text.slice(0, MAX_LABEL - 1)}…` : text;
  /** Ignores differences no reader would notice: case, no-break spaces, ’ or '. */
  const comparable = (text: string): string =>
    collapse(text).normalize('NFC').replace(/’/g, "'").toLowerCase();

  const styles = new Map<Element, CSSStyleDeclaration>();
  const styleOf = (el: Element): CSSStyleDeclaration => {
    let style = styles.get(el);
    if (!style) {
      style = view.getComputedStyle(el);
      styles.set(el, style);
    }
    return style;
  };

  /** Elements that overflow and transforms do not apply to. */
  const isBoxless = (el: Element): boolean => {
    const { display } = styleOf(el);
    if (display === 'contents') return true;
    if (!(el instanceof view.HTMLElement) || el.matches('button, input')) return false;
    return /^(inline|table-row|table-column|table-(row|header|footer|column)-group)$/.test(display);
  };

  const selectorOf = (el: Element): string => {
    const unique = (selector: string): boolean => doc.querySelectorAll(selector).length === 1;
    const parts: string[] = [];
    for (let node: Element | null = el; node; node = node.parentElement) {
      const testId = node.getAttribute('data-testid');
      const anchor = [
        node.id ? `#${view.CSS.escape(node.id)}` : '',
        testId ? `[data-testid="${view.CSS.escape(testId)}"]` : '',
      ].find((selector) => selector !== '' && unique(selector));
      if (anchor) {
        parts.unshift(anchor);
        break;
      }
      const name = node.localName;
      let position = 1;
      for (let prev = node.previousElementSibling; prev; prev = prev.previousElementSibling) {
        if (prev.localName === name) position += 1;
      }
      const tag = view.CSS.escape(name);
      parts.unshift(node.parentElement ? `${tag}:nth-of-type(${position})` : tag);
    }
    return parts.join(' > ');
  };

  // ---------------------------------------------------------------- geometry
  //
  // Browsers only expose axis-aligned bounding boxes. Under a rotated or skewed
  // parent these are larger than the real boxes, so each measurement is brought
  // back into the axes of the text being checked. Lengths stay in painted pixels.
  // With no rotation or skew this leaves the browser's rectangles unchanged.

  const isTopLayer = (el: Element): boolean => TOP_LAYER !== '' && el.matches(TOP_LAYER);

  const linears = new Map<Element, Linear>();
  const linearOf = (el: Element | null): Linear => {
    if (!el) return IDENTITY;
    const known = linears.get(el);
    if (known) return known;
    const outer = isTopLayer(el) ? IDENTITY : linearOf(el.parentElement);
    let result = outer;
    if (!isBoxless(el)) {
      const style = styleOf(el);
      const own = new view.DOMMatrix();
      if (/^\S+deg$/.test(style.rotate)) own.rotateSelf(px(style.rotate));
      if (style.scale && style.scale !== 'none') {
        const [x = 1, y = x] = style.scale.split(' ').map(Number);
        own.scaleSelf(x, y);
      }
      if (style.transform && style.transform !== 'none') {
        own.multiplySelf(new view.DOMMatrix(style.transform));
      }
      result = {
        a: outer.a * own.a + outer.c * own.b,
        b: outer.b * own.a + outer.d * own.b,
        c: outer.a * own.c + outer.c * own.d,
        d: outer.b * own.c + outer.d * own.d,
      };
    }
    linears.set(el, result);
    return result;
  };

  /** Directions of an element's axes on screen, without their scale. */
  const axesOf = (el: Element): Linear => {
    const { a, b, c, d } = linearOf(el);
    const x = Math.hypot(a, b);
    const y = Math.hypot(c, d);
    return x < 1e-6 || y < 1e-6 ? IDENTITY : { a: a / x, b: b / x, c: c / y, d: d / y };
  };

  const sameDirections = (one: Linear, other: Linear): boolean =>
    one.a * other.a + one.b * other.b > 0.999 && one.c * other.c + one.d * other.d > 0.999;

  /**
   * Converts a bounding box measured on something oriented along `from` into the
   * axes `to`. Returns null when the true size cannot be recovered (around 45°,
   * or seen edge-on).
   */
  const project = (rect: Box, from: Linear, to: Linear): Box | null => {
    const width = rect.right - rect.left;
    const height = rect.bottom - rect.top;
    const a = Math.abs(from.a);
    const b = Math.abs(from.b);
    const c = Math.abs(from.c);
    const d = Math.abs(from.d);
    const spread = a * d - b * c;
    const det = to.a * to.d - to.b * to.c;
    if (Math.abs(spread) < 0.1 || Math.abs(det) < 0.1) return null;

    const ownWidth = Math.max(0, (d * width - c * height) / spread);
    const ownHeight = Math.max(0, (a * height - b * width) / spread);
    const toX = (x: number, y: number): number => (to.d * x - to.c * y) / det;
    const toY = (x: number, y: number): number => (to.a * y - to.b * x) / det;
    const halfWidth =
      (Math.abs(toX(from.a, from.b)) * ownWidth + Math.abs(toX(from.c, from.d)) * ownHeight) / 2;
    const halfHeight =
      (Math.abs(toY(from.a, from.b)) * ownWidth + Math.abs(toY(from.c, from.d)) * ownHeight) / 2;
    const midX = (rect.left + rect.right) / 2;
    const midY = (rect.top + rect.bottom) / 2;
    const x = toX(midX, midY);
    const y = toY(midX, midY);
    return { left: x - halfWidth, right: x + halfWidth, top: y - halfHeight, bottom: y + halfHeight };
  };

  const borderBox = (el: Element, frame: Linear): Box | null =>
    project(el.getBoundingClientRect(), axesOf(el), frame);

  /** Painted pixels per CSS pixel, whether they come from zoom or transforms. */
  const scaleOf = (el: Element, box: Box): Record<Axis, number> => {
    const html = el instanceof view.HTMLElement ? el : null;
    return {
      x: html && html.offsetWidth > 0 ? (box.right - box.left) / html.offsetWidth : 1,
      y: html && html.offsetHeight > 0 ? (box.bottom - box.top) / html.offsetHeight : 1,
    };
  };

  /** Area in which `el` lets its content paint. An ellipsis starts at the content edge. */
  const clipArea = (
    el: Element,
    frame: Linear,
    ellipsis: boolean,
  ): { box: Box; scale: Record<Axis, number> } | null => {
    const box = borderBox(el, frame);
    if (!box) return null;
    const style = styleOf(el);
    const scale = scaleOf(el, box);
    const border = {
      left: px(style.borderLeftWidth),
      right: px(style.borderRightWidth),
      top: px(style.borderTopWidth),
      bottom: px(style.borderBottomWidth),
    };
    // Layout sizes are integers: a difference of one pixel is not a scrollbar.
    const bar = (size: number): number => (size > 1 ? size : 0);
    const html = el instanceof view.HTMLElement ? el : null;
    const barX = html ? bar(html.offsetWidth - html.clientWidth - border.left - border.right) : 0;
    const barY = html ? bar(html.offsetHeight - html.clientHeight - border.top - border.bottom) : 0;
    const rtl = style.direction === 'rtl';
    const margin = px(/[\d.]+px/.exec(style.getPropertyValue('overflow-clip-margin'))?.[0] ?? '');
    const marginX = style.overflowX === 'clip' ? margin : 0;
    const marginY = style.overflowY === 'clip' ? margin : 0;
    const padLeft = ellipsis ? px(style.paddingLeft) : 0;
    const padRight = ellipsis ? px(style.paddingRight) : 0;
    return {
      scale,
      box: {
        left: box.left + (border.left + (rtl ? barX : 0) + padLeft - marginX) * scale.x,
        right: box.right - (border.right + (rtl ? 0 : barX) + padRight - marginX) * scale.x,
        top: box.top + (border.top - marginY) * scale.y,
        bottom: box.bottom - (border.bottom + barY - marginY) * scale.y,
      },
    };
  };

  // ------------------------------------------------- clipping and scrolling

  const modeOf = (overflow: string): Mode => {
    if (/auto|scroll|overlay/.test(overflow)) return 'scroll';
    return /hidden|clip/.test(overflow) ? 'cut' : 'none';
  };

  // The overflow of <html>, or else of <body>, applies to the viewport instead.
  const rootStyle = styleOf(doc.documentElement);
  const viewportSource =
    rootStyle.overflowX !== 'visible' || rootStyle.overflowY !== 'visible' || !doc.body
      ? doc.documentElement
      : doc.body;
  const viewportMode = (axis: Axis): Mode => {
    const style = styleOf(viewportSource);
    return modeOf(axis === 'x' ? style.overflowX : style.overflowY) === 'cut' ? 'cut' : 'scroll';
  };

  const hasPaintContainment = (el: Element): boolean => {
    const style = styleOf(el);
    return (
      /paint|strict|content/.test(style.contain) || style.getPropertyValue('content-visibility') === 'auto'
    );
  };

  const modesOf = (el: Element): Record<Axis, Mode> => {
    if (el === doc.documentElement || el === viewportSource || isBoxless(el)) {
      return { x: 'none', y: 'none' };
    }
    const style = styleOf(el);
    const contained = hasPaintContainment(el);
    const x = modeOf(style.overflowX);
    const y = modeOf(style.overflowY);
    return {
      x: x === 'none' && contained ? 'cut' : x,
      y: y === 'none' && contained ? 'cut' : y,
    };
  };

  const flowOf = (el: Element): Flow => {
    if (isTopLayer(el)) return 'top-layer';
    const { position } = styleOf(el);
    return position === 'absolute' || position === 'fixed' ? position : 'flow';
  };

  /** Whether `el` is the containing block even of fixed descendants. */
  const trapsFixed = (el: Element): boolean => {
    if (isBoxless(el)) return false;
    const style = styleOf(el);
    return (
      [
        style.transform,
        style.translate,
        style.rotate,
        style.scale,
        style.perspective,
        style.filter,
        style.backdropFilter,
      ].some((value) => Boolean(value) && value !== 'none') ||
      /transform|translate|rotate|scale|perspective|filter/.test(style.willChange) ||
      /layout/.test(style.contain) ||
      hasPaintContainment(el)
    );
  };

  const contains = (el: Element, flow: Flow): boolean => {
    if (flow === 'flow') return true;
    if (flow === 'top-layer') return false;
    return trapsFixed(el) || (flow === 'absolute' && styleOf(el).position !== 'static');
  };

  /** Boxes that really clip something placed in `from`, innermost first. */
  const clipChain = (from: Element | null, initial: Flow): Step[] => {
    const steps: Step[] = [];
    let flow = initial;
    for (let el: Element | null = from; el; el = el.parentElement) {
      if (!contains(el, flow)) continue;
      const modes = modesOf(el);
      if (modes.x !== 'none' || modes.y !== 'none') steps.push({ el, ...modes });
      flow = flowOf(el);
    }
    const pinned = flow === 'fixed' || flow === 'top-layer';
    steps.push({
      el: null,
      x: pinned ? 'cut' : viewportMode('x'),
      y: pinned ? 'cut' : viewportMode('y'),
    });
    return steps;
  };

  const spansOf = (box: Box): Record<Axis, Span> => ({
    x: { lo: box.left, hi: box.left, length: box.right - box.left },
    y: { lo: box.top, hi: box.top, length: box.bottom - box.top },
  });

  /**
   * Fits a span between two edges at the best position scrolling allows. Reduces
   * the span to what stays visible and returns the length that is lost.
   */
  const squeeze = (span: Span, start: number, rawEnd: number): number => {
    const end = Math.max(start, rawEnd);
    const first = Math.min(start, end - span.length);
    const last = Math.max(start, end - span.length);
    if (span.hi < first) {
      span.lo = span.hi;
    } else if (span.lo > last) {
      span.hi = span.lo;
    } else {
      span.lo = Math.max(span.lo, first);
      span.hi = Math.min(span.hi, last);
    }
    const before = Math.max(0, start - span.lo);
    const after = Math.max(0, span.lo + span.length - end);
    const lost = Math.min(span.length, before + after);
    if (lost > 0) {
      span.lo += before;
      span.hi = span.lo;
      span.length -= lost;
    }
    return lost;
  };

  const scrollRange = (scroller: Element, axis: Axis): number =>
    Math.max(
      0,
      axis === 'x'
        ? scroller.scrollWidth - scroller.clientWidth
        : scroller.scrollHeight - scroller.clientHeight,
    );

  /** Widens the attainable positions by what the user can still scroll. */
  const allowScroll = (span: Span, scroller: Element, axis: Axis, scale: number): void => {
    const style = styleOf(scroller);
    const flex = /flex/.test(style.display) ? style.flexDirection : '';
    const reversed =
      axis === 'x' ? (style.direction === 'rtl') !== (flex === 'row-reverse') : flex === 'column-reverse';
    const range = scrollRange(scroller, axis);
    const offset = axis === 'x' ? scroller.scrollLeft : scroller.scrollTop;
    const min = reversed ? -range : 0;
    span.hi += Math.max(0, offset - min) * scale;
    span.lo -= Math.max(0, min + range - offset) * scale;
  };

  /**
   * Sends spans through one clipping box and returns the length lost on each
   * axis, or null when the box is a "screen reader only" or collapsed one.
   */
  const passThrough = (
    step: Step,
    spans: Record<Axis, Span>,
    frame: Linear,
    ellipsis: boolean,
  ): Record<Axis, number> | null => {
    const lost: Record<Axis, number> = { x: 0, y: 0 };
    const scroller = step.el ?? doc.scrollingElement;
    let area: { box: Box; scale: Record<Axis, number> } | null;
    if (step.el) {
      area = clipArea(step.el, frame, ellipsis);
    } else {
      const right = scroller?.clientWidth || view.innerWidth;
      const bottom = scroller?.clientHeight || view.innerHeight;
      const box = project({ left: 0, top: 0, right, bottom }, IDENTITY, frame);
      area = box && { box, scale: { x: 1, y: 1 } };
    }
    if (!area) return lost;

    // When the text is turned relative to the scrolling box, scrolling along one
    // axis moves it along both: grant the whole range rather than a false alarm.
    const aligned = sameDirections(step.el ? axesOf(step.el) : IDENTITY, frame);
    let slack = 0;
    if (!aligned && scroller) {
      for (const axis of AXES) {
        if (step[axis] === 'scroll') {
          slack += scrollRange(scroller, axis) * Math.max(area.scale.x, area.scale.y);
        }
      }
    }

    for (const axis of AXES) {
      if (step[axis] === 'none') continue;
      const span = spans[axis];
      const start = axis === 'x' ? area.box.left : area.box.top;
      const end = axis === 'x' ? area.box.right : area.box.bottom;
      if (step.el && step[axis] === 'cut' && end - start <= HIDDEN_BOX) return null;
      if (!aligned) {
        span.lo -= slack;
        span.hi += slack;
      } else if (step[axis] === 'scroll' && scroller) {
        allowScroll(span, scroller, axis, area.scale[axis]);
      }
      lost[axis] = squeeze(span, start, end);
    }
    return lost;
  };

  // -------------------------------------------------------------- visibility

  const concealed = new Map<Element, boolean>();
  /** Hidden on purpose, by the element itself or by one of its ancestors. */
  const isConcealed = (el: Element | null): boolean => {
    if (!el) return false;
    const known = concealed.get(el);
    if (known !== undefined) return known;
    const style = styleOf(el);
    let hidden = Number(style.opacity) <= 0.01;
    // Also covers closed <details> and content-visibility: hidden.
    if (!hidden && style.display !== 'contents') hidden = !el.checkVisibility();
    if (!hidden) hidden = /^inset\((50|100)%|^(circle|ellipse)\(0/.test(style.clipPath);
    if (!hidden && (style.position === 'absolute' || style.position === 'fixed')) {
      const legacy = /^rect\((.+)\)$/.exec(style.getPropertyValue('clip'));
      const [top = NaN, right = NaN, bottom = NaN, left = NaN] = (legacy?.[1] ?? '')
        .split(/[\s,]+/)
        .map((edge) => Number.parseFloat(edge));
      hidden = right - left <= HIDDEN_BOX || bottom - top <= HIDDEN_BOX;
    }
    const result = hidden || isConcealed(el.parentElement);
    concealed.set(el, result);
    return result;
  };

  /**
   * Targets whose geometry is still settling. Endless loops never settle and
   * colour-only effects move nothing, so neither may prevent a check.
   */
  const paintOnly =
    /^(offset|computedOffset|easing|composite|opacity|visibility|cursor|fill|stroke|filter|backdropFilter|outline.*|background.*|.*color|.*shadow)$/i;
  const movingTargets: Element[] = [];
  for (const animation of doc.getAnimations()) {
    const { effect } = animation;
    if (animation.playState !== 'running' || !(effect instanceof view.KeyframeEffect)) continue;
    if (!effect.target || effect.pseudoElement) continue;
    const { endTime } = effect.getComputedTiming();
    if (typeof endTime !== 'number' || !Number.isFinite(endTime)) continue;
    const moves = effect
      .getKeyframes()
      .some((frame) => Object.keys(frame).some((property) => !paintOnly.test(property)));
    if (moves) movingTargets.push(effect.target);
  }
  // A textless descendant, such as a cooldown bar, does not affect the label.
  const isMoving = (control: Element): boolean =>
    movingTargets.some(
      (target) =>
        target.contains(control) ||
        (control.contains(target) && collapse(target.textContent ?? '') !== ''),
    );

  /** Whether some of the control is on screen or can be scrolled into view. */
  const isReachable = (control: Element): boolean => {
    const frame = axesOf(control);
    const box = borderBox(control, frame);
    if (!box || box.right - box.left <= 0 || box.bottom - box.top <= 0) return true;
    const spans = spansOf(box);
    return clipChain(control.parentElement, flowOf(control)).every(
      (step) =>
        passThrough(step, spans, frame, false) !== null && spans.x.length > 1 && spans.y.length > 1,
    );
  };

  // ---------------------------------------------------------------- controls

  const controls = new Set<Element>();
  const ownerOf = (el: Element | null): Element | null => {
    for (let node = el; node; node = node.parentElement) {
      if (controls.has(node)) return node;
    }
    return null;
  };
  const hasPointer = (el: Element | null): boolean =>
    el !== null && el !== doc.body && el !== doc.documentElement && /pointer$/.test(styleOf(el).cursor);

  const isControl = (el: Element): boolean => {
    if (el.matches(CONTROLS)) return true;
    // From here on, only undeclared controls such as <span> with a script listener.
    if (el.matches(CONTAINERS) || ownerOf(el.parentElement)) return false;
    if (el.parentElement?.closest(CONTROLS)) return false;
    if (hasPointer(el) && !hasPointer(el.parentElement)) return true;
    // A focusable scroll area is a reading aid for the keyboard, not a control.
    const style = styleOf(el);
    return (
      Number(el.getAttribute('tabindex') ?? -1) >= 0 &&
      !el.hasAttribute('role') &&
      modeOf(`${style.overflowX} ${style.overflowY}`) !== 'scroll' &&
      !el.querySelector(CONTROLS)
    );
  };

  // Document order guarantees that ancestors are registered first.
  for (const el of [root, ...Array.from(root.querySelectorAll('*')).slice(0, MAX_ELEMENTS)]) {
    if (isControl(el)) controls.add(el);
  }

  // -------------------------------------------------------------------- text

  const pen = doc.createElement('canvas').getContext('2d');

  const measure = (host: Element, text: string): TextMetrics | null => {
    if (!pen) return null;
    const style = styleOf(host);
    let shown = text;
    if (style.textTransform === 'uppercase') shown = text.toUpperCase();
    else if (style.textTransform === 'lowercase') shown = text.toLowerCase();
    else if (style.textTransform === 'capitalize') {
      shown = text.replace(/(^|\s)\p{L}/gu, (letter) => letter.toUpperCase());
    }
    pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    return pen.measureText(shown);
  };

  /**
   * Reduces a line box to its ink. The browser's box covers the whole font height,
   * which often exceeds a tight button although no glyph is cut; accented
   * capitals (É, Ç) do need that room, hence the measurement of the actual text.
   */
  const toInk = (host: Element, text: string, box: Box): Box => {
    const style = styleOf(host);
    if (style.writingMode && style.writingMode !== 'horizontal-tb') return box;
    const metrics = measure(host, text);
    const height = box.bottom - box.top;
    let above = 0.1;
    let below = 0.1;
    if (metrics) {
      const total = metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent;
      if (total > 0) {
        above = Math.max(0, metrics.fontBoundingBoxAscent - metrics.actualBoundingBoxAscent) / total;
        below = Math.max(0, metrics.fontBoundingBoxDescent - metrics.actualBoundingBoxDescent) / total;
      }
    }
    // Letter spacing also follows the last letter, where it is only blank space.
    const hostBox = borderBox(host, axesOf(host));
    const spacing = Math.max(0, px(style.letterSpacing)) * (hostBox ? scaleOf(host, hostBox).x : 1);
    const rtl = style.direction === 'rtl';
    return {
      left: box.left + (rtl ? spacing : 0),
      right: box.right - (rtl ? 0 : spacing),
      top: box.top + above * height,
      bottom: box.bottom - below * height,
    };
  };

  /** The value of <input type="button"> has no text node: its line is estimated. */
  const inputFragments = (input: HTMLInputElement): Fragment[] => {
    const text = collapse(input.value);
    const style = styleOf(input);
    const box = borderBox(input, axesOf(input));
    const metrics = measure(input, text);
    if (!text || !box || !metrics || !/pre$|nowrap/.test(style.whiteSpace)) return [];
    if (style.visibility !== 'visible') return [];
    const scale = scaleOf(input, box);
    const spacing = px(style.letterSpacing) * Math.max(0, text.length - 1);
    const halfWidth = ((metrics.width + spacing) * scale.x) / 2;
    const halfHeight =
      ((metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent) * scale.y) / 2;
    const x = (box.left + box.right) / 2;
    const y = (box.top + box.bottom) / 2;
    return [
      {
        host: input,
        text,
        inFlow: true,
        box: { left: x - halfWidth, right: x + halfWidth, top: y - halfHeight, bottom: y + halfHeight },
      },
    ];
  };

  const isInFlow = (host: Element, control: Element): boolean => {
    for (let el: Element | null = host; el && el !== control; el = el.parentElement) {
      if (flowOf(el) !== 'flow') return false;
    }
    return true;
  };

  /** Painted lines of a control, leaving out nested controls and hidden text. */
  const fragmentsOf = (control: Element): { label: string; fragments: Fragment[] } => {
    if (control instanceof view.HTMLInputElement) {
      return { label: collapse(control.value), fragments: inputFragments(control) };
    }
    const fragments: Fragment[] = [];
    let label = '';
    const walker = doc.createTreeWalker(control, view.NodeFilter.SHOW_TEXT);
    const range = doc.createRange();
    let budget = MAX_TEXT_NODES;
    for (let node = walker.nextNode(); node && budget > 0; node = walker.nextNode()) {
      const host = node.parentElement;
      const data = node.nodeValue ?? '';
      if (!host || ownerOf(host) !== control) continue;
      if (!data.trim()) {
        label += ' ';
        continue;
      }
      if (styleOf(host).visibility !== 'visible' || isConcealed(host)) continue;
      budget -= 1;
      range.setStart(node, data.search(/\S/));
      range.setEnd(node, data.trimEnd().length);
      const text = collapse(data);
      const inFlow = isInFlow(host, control);
      const axes = axesOf(host);
      let painted = false;
      for (const rect of Array.from(range.getClientRects()).slice(0, MAX_LINES)) {
        const line = rect.width >= 0.5 && rect.height >= 0.5 ? project(rect, axes, axes) : null;
        if (!line) continue;
        painted = true;
        fragments.push({ host, text, inFlow, box: toInk(host, text, line) });
      }
      if (painted) label += data;
    }
    return { label: collapse(label), fragments };
  };

  // ------------------------------------------------------------------ verdict

  /** An ellipsis is only drawn by the block that directly holds the line. */
  const drawsEllipsis = (step: Step, host: Element): boolean => {
    if (!step.el || step.x === 'none') return false;
    let block: Element | null = host;
    while (block && isBoxless(block)) block = block.parentElement;
    const style = styleOf(step.el);
    return block === step.el && /ellipsis|"/.test(style.textOverflow) && !/flex|grid/.test(style.display);
  };

  const drawsLineClamp = (step: Step): boolean => {
    const lines = step.el ? styleOf(step.el).getPropertyValue('-webkit-line-clamp') : '';
    return lines !== '' && lines !== 'none';
  };

  /** The nearest title is the one shown on hover: it must carry the text. */
  const hasFullTitle = (host: Element, text: string): boolean =>
    comparable(host.closest('[title]')?.getAttribute('title') ?? '').includes(comparable(text));

  const describe = (step: Step, axis: Axis, ellipsis: boolean): string => {
    const suffix = ellipsis ? ', ellipsis without a title carrying the full text' : '';
    if (!step.el) {
      return step[axis] === 'scroll'
        ? 'outside the area the page can scroll to'
        : 'cut by the edge of the viewport';
    }
    const style = styleOf(step.el);
    const overflow = axis === 'x' ? style.overflowX : style.overflowY;
    const cause = overflow === 'visible' ? 'paint containment' : `overflow-${axis}: ${overflow}`;
    const verb = step[axis] === 'scroll' ? 'cannot be fully revealed by scrolling' : 'cut by';
    return `${verb} ${selectorOf(step.el)} (${cause})${suffix}`;
  };

  const issuesOf = (control: Element, fragments: Fragment[]): Issue[] => {
    const issues: Issue[] = [];
    let labelShown = false;
    for (const { host, text, box, inFlow } of fragments) {
      const frame = axesOf(host);
      const spans = spansOf(box);
      const steps = clipChain(host, 'flow');
      const isInside = (step: Step): boolean => step.el !== null && control.contains(step.el);
      const found: Issue[] = [];

      const own = styleOf(control).display === 'contents' ? null : borderBox(control, frame);
      if (own && own.right > own.left && own.bottom > own.top) {
        // Text placed wholly beside its control is a tooltip, a badge or an
        // image-replacement trick. A wrapped line below it is a real overflow.
        const besideX = box.right <= own.left || box.left >= own.right;
        const besideY = box.bottom <= own.top || box.top >= own.bottom;
        // In-flow text pushed out sideways by its siblings still loses its label
        // when another part of it is shown, so only clipping boxes may judge it.
        const clippedInside = steps.some((step) => isInside(step) && step.x !== 'none');
        if (besideX && !(inFlow && clippedInside)) continue;
        if (besideY && !inFlow) continue;

        if (inFlow && !isBoxless(control)) {
          for (const axis of AXES) {
            if (steps.some((step) => isInside(step) && step[axis] !== 'none')) continue;
            const start = axis === 'x' ? own.left : own.top;
            const end = axis === 'x' ? own.right : own.bottom;
            const amount = squeeze({ ...spans[axis] }, start, end);
            if (amount > TOLERANCE[axis]) {
              found.push({ axis, amount, text, reason: 'painted outside the box of its control' });
            }
          }
        }
      }

      let goneInside = false;
      let forReaders = false;
      for (const step of steps) {
        const ellipsis = drawsEllipsis(step, host);
        const lost = passThrough(step, spans, frame, ellipsis);
        if (!lost) {
          forReaders = true;
          break;
        }
        // A line that vanished along one axis has nothing left to lose on the other.
        const gone: Axis | null = spans.y.length <= 0.5 ? 'y' : spans.x.length <= 0.5 ? 'x' : null;
        for (const axis of AXES) {
          if (lost[axis] <= TOLERANCE[axis] || (gone !== null && gone !== axis)) continue;
          const shortened = axis === 'x' ? ellipsis : drawsLineClamp(step);
          if (shortened && hasFullTitle(host, text)) continue;
          found.push({ axis, amount: lost[axis], text, reason: describe(step, axis, shortened) });
        }
        if (gone !== null) {
          goneInside = isInside(step);
          break;
        }
      }
      if (forReaders) continue;
      if (!goneInside) labelShown = true;
      issues.push(...found);
    }
    // When the control itself hides its whole label, it is an icon-only button.
    return labelShown ? issues : [];
  };

  const findings: ClipFinding[] = [];
  for (const control of controls) {
    if (isConcealed(control) || isMoving(control)) continue;
    const { label, fragments } = fragmentsOf(control);
    if (fragments.length === 0 || !isReachable(control)) continue;
    const issues = issuesOf(control, fragments);
    for (const axis of AXES) {
      const worst = issues
        .filter((issue) => issue.axis === axis)
        .reduce<Issue | null>((max, issue) => (max && max.amount >= issue.amount ? max : issue), null);
      if (!worst) continue;
      const clippedBy = round(worst.amount);
      findings.push({
        selector: selectorOf(control),
        text: shorten(label),
        axis,
        clippedBy,
        evidence: `"${shorten(worst.text)}" loses ${clippedBy}px on ${axis}: ${worst.reason}`,
      });
    }
  }

  // Width errors first, then the largest losses.
  return findings.sort((one, other) => {
    if (one.axis !== other.axis) return one.axis === 'x' ? -1 : 1;
    return other.clippedBy - one.clippedBy;
  });
}
