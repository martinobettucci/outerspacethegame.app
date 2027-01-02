/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-63 | docs/DESIGN_SYSTEM_APP.md §14.5 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @verifies docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/**
 * A small document for tests that must keep a mounted screen while the bridge changes language.
 * The client tests run in Node. This covers only what React and our panels read: a tree, focus,
 * bubbling events and simple selectors. Layout and native dialogs belong to the browser tests.
 */
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { vi } from 'vitest';
import { LanguageScope } from '../i18n/session';
import type { Language } from '../i18n/terms';

type Handler = ((event: Signal) => void) | { handleEvent(event: Signal): void };
interface Signal {
  type: string;
  target: Station;
  bubbles: boolean;
  defaultPrevented: boolean;
  [field: string]: unknown;
}

class Station {
  static ELEMENT_NODE = 1;
  static TEXT_NODE = 3;
  parentNode: Station | null = null;
  childNodes: Station[] = [];
  handlers: { type: string; run: Handler; capture: boolean }[] = [];
  ownerDocument: Page | null = null;
  nodeValue: string | null = null;
  constructor(
    readonly nodeType: number,
    readonly nodeName: string,
  ) {}
  get parentElement(): Element | null {
    return this.parentNode instanceof Element ? this.parentNode : null;
  }
  get firstChild(): Station | null {
    return this.childNodes[0] ?? null;
  }
  get lastChild(): Station | null {
    return this.childNodes.at(-1) ?? null;
  }
  get nextSibling(): Station | null {
    const row = this.parentNode?.childNodes ?? [];
    return row[row.indexOf(this) + 1] ?? null;
  }
  get previousSibling(): Station | null {
    const row = this.parentNode?.childNodes ?? [];
    return row[row.indexOf(this) - 1] ?? null;
  }
  get isConnected(): boolean {
    return this.nodeType === 9 || !!this.parentNode?.isConnected;
  }
  get textContent(): string {
    return this.nodeType === 3 ? (this.nodeValue ?? '') : this.childNodes.map((n) => n.textContent).join('');
  }
  set textContent(text: string) {
    if (this.nodeType === 3) {
      this.nodeValue = text;
      return;
    }
    for (const child of this.childNodes) child.parentNode = null;
    this.childNodes = [];
    if (text) this.appendChild(this.ownerDocument!.createTextNode(text));
  }
  get data() {
    return this.nodeValue;
  }
  set data(text) {
    this.nodeValue = text;
  }
  appendChild<T extends Station>(node: T): T {
    return this.insertBefore(node, null);
  }
  insertBefore<T extends Station>(node: T, before: Station | null): T {
    node.parentNode?.removeChild(node);
    const at = before ? this.childNodes.indexOf(before) : this.childNodes.length;
    this.childNodes.splice(at, 0, node);
    node.parentNode = this;
    return node;
  }
  removeChild<T extends Station>(node: T): T {
    const page = this.ownerDocument;
    if (page && page.activeElement !== page.body && node.contains(page.activeElement)) page.activeElement = page.body;
    this.childNodes = this.childNodes.filter((n) => n !== node);
    node.parentNode = null;
    return node;
  }
  remove() {
    this.parentNode?.removeChild(this);
  }
  contains(node: Station | null): boolean {
    for (let at = node; at; at = at.parentNode) if (at === this) return true;
    return false;
  }
  getRootNode() {
    return this.ownerDocument;
  }
  addEventListener(type: string, run: Handler, options?: boolean | { capture?: boolean }) {
    this.handlers.push({ type, run, capture: typeof options === 'object' ? !!options.capture : !!options });
  }
  removeEventListener(type: string, run: Handler) {
    this.handlers = this.handlers.filter((h) => h.type !== type || h.run !== run);
  }
  /** Capture from the page to the target, then bubble back. */
  dispatchEvent(event: Signal): boolean {
    const path: Station[] = [];
    for (let at: Station | null = this; at; at = at.parentNode) path.push(at);
    let stopped = false;
    event.target = this;
    event.srcElement = this;
    event.preventDefault = () => (event.defaultPrevented = true);
    event.stopPropagation = () => (stopped = true);
    const visit = (at: Station, capture: boolean) => {
      for (const h of [...at.handlers])
        if (!stopped && h.type === event.type && h.capture === capture) {
          event.currentTarget = at;
          if (typeof h.run === 'function') h.run(event);
          else h.run.handleEvent(event);
        }
    };
    for (const at of [...path].reverse()) visit(at, true);
    for (const at of event.bubbles ? path : path.slice(0, 1)) visit(at, false);
    return !event.defaultPrevented;
  }
}

type Rule = (e: Element) => boolean;
/** One compound: tag, #id, .class, [attribute], [attribute="value"], :not(...), :disabled. */
function compound(source: string): Rule {
  const rules: Rule[] = [];
  let rest = source;
  while (rest) {
    const part =
      /^(?::not\((\[[^\]]*\]|[^)]*)\)|\[([\w-]+)(?:\^?=["']?([^"'\]]*)["']?)?\]|([.#])([\w-]+)|(:[\w-]+)|([\w*-]+))/.exec(rest);
    if (!part) throw new Error('Selector outside the test document: ' + source);
    rest = rest.slice(part[0].length);
    const [, not, attribute, value, kind, name, state, tag] = part;
    if (not) {
      const rule = compound(not);
      rules.push((e) => !rule(e));
    } else if (attribute)
      rules.push((e) => e.hasAttribute(attribute) && (value === undefined || e.getAttribute(attribute) === value));
    else if (kind === '.') rules.push((e) => e.className.split(/\s+/).includes(name!));
    else if (kind === '#') rules.push((e) => e.id === name);
    else if (state) rules.push((e) => (state === ':disabled' ? e.disabled : state === ':first-of-type'));
    else if (tag !== '*') rules.push((e) => e.localName === tag);
  }
  return (e) => rules.every((rule) => rule(e));
}
function matches(e: Element, selector: string): boolean {
  return selector.split(/,(?![^[]*\])/).some((option) => {
    const steps = option.trim().split(/\s*(?:>|\s)\s*/).map(compound);
    if (!steps.pop()!(e)) return false;
    let at = e.parentElement;
    for (const step of steps.reverse()) {
      while (at && !step(at)) at = at.parentElement;
      if (!at) return false;
      at = at.parentElement;
    }
    return true;
  });
}

class Element extends Station {
  attributes = new Map<string, string>();
  style: Record<string, unknown> = {
    setProperty(this: Record<string, unknown>, key: string, value: string) {
      this[key] = value;
    },
    removeProperty() {},
  };
  dataset: Record<string, string> = {};
  scrollTop = 0;
  scrollLeft = 0;
  clientWidth = 0;
  clientHeight = 0;
  options: Element[] = [];
  selected = false;
  defaultSelected = false;
  // React saves the caret of the focused text field around each update.
  selectionStart = 0;
  selectionEnd = 0;
  #value = '';
  #checked = false;
  constructor(
    readonly localName: string,
    readonly namespaceURI = 'http://www.w3.org/1999/xhtml',
  ) {
    super(1, localName.toUpperCase());
  }
  get tagName() {
    return this.nodeName;
  }
  get value() {
    return this.#value;
  }
  set value(text: string) {
    this.#value = String(text);
  }
  get checked() {
    return this.#checked;
  }
  set checked(on: boolean) {
    this.#checked = on;
  }
  get type() {
    // A browser reports a field without a type as text. React drops its change event otherwise.
    return this.getAttribute('type') ?? (this.localName === 'input' ? 'text' : '');
  }
  set type(kind: string) {
    this.setAttribute('type', kind);
  }
  get id() {
    return this.getAttribute('id') ?? '';
  }
  get className() {
    return this.getAttribute('class') ?? '';
  }
  get classList() {
    const names = () => this.className.split(/\s+/).filter(Boolean);
    return {
      contains: (n: string) => names().includes(n),
      add: (n: string) => this.setAttribute('class', [...new Set([...names(), n])].join(' ')),
      remove: (n: string) => this.setAttribute('class', names().filter((x) => x !== n).join(' ')),
    };
  }
  get disabled() {
    return this.hasAttribute('disabled');
  }
  /** As in a browser: the attribute holds the state, and a fold says that it moved. */
  get open() {
    return this.hasAttribute('open');
  }
  set open(on: boolean) {
    if (on) this.setAttribute('open', '');
    else this.removeAttribute('open');
  }
  get children() {
    return this.childNodes.filter((n): n is Element => n instanceof Element);
  }
  set innerHTML(_: string) {
    this.textContent = '';
  }
  setAttribute(name: string, value: string) {
    const moved = name === 'open' && !this.hasAttribute('open');
    this.attributes.set(name, String(value));
    if (moved) this.#moved();
  }
  setAttributeNS(_: string, name: string, value: string) {
    this.setAttribute(name, value);
  }
  removeAttribute(name: string) {
    const moved = name === 'open' && this.hasAttribute('open');
    this.attributes.delete(name);
    if (moved) this.#moved();
  }
  /** A fold tells its change in a later task, once however often it moved. */
  #telling = false;
  #moved() {
    if (this.localName !== 'details' || this.#telling) return;
    this.#telling = true;
    setTimeout(() => {
      this.#telling = false;
      act(() => {
        this.dispatchEvent({ type: 'toggle', target: this, bubbles: false, defaultPrevented: false });
      });
    }, 0);
  }
  getAttribute(name: string) {
    return this.attributes.get(name) ?? null;
  }
  hasAttribute(name: string) {
    return this.attributes.has(name);
  }
  matches(selector: string) {
    return matches(this, selector);
  }
  closest(selector: string): Element | null {
    for (let at: Element | null = this; at; at = at.parentElement) if (at.matches(selector)) return at;
    return null;
  }
  querySelectorAll(selector: string): Element[] {
    return this.children.flatMap((e) => [...(e.matches(selector) ? [e] : []), ...e.querySelectorAll(selector)]);
  }
  querySelector(selector: string) {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  focus() {
    if (this.isConnected && !this.disabled) this.ownerDocument!.activeElement = this;
  }
  blur() {
    if (this.ownerDocument!.activeElement === this) this.ownerDocument!.activeElement = this.ownerDocument!.body;
  }
  getClientRects() {
    return [{}];
  }
  getBoundingClientRect() {
    return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 };
  }
  getContext() {
    return null;
  }
  scrollTo() {}
  scrollIntoView() {}
  setPointerCapture() {}
  attachEvent() {}
  detachEvent() {}
  showModal() {
    this.open = true;
  }
  close() {
    this.open = false;
  }
}

class Page extends Station {
  documentElement: Element;
  body: Element;
  activeElement: Element;
  defaultView: unknown = null;
  hidden = false;
  visibilityState = 'visible';
  constructor() {
    super(9, '#document');
    this.ownerDocument = this;
    this.documentElement = this.appendChild(this.createElement('html'));
    this.body = this.documentElement.appendChild(this.createElement('body'));
    this.activeElement = this.body;
  }
  createElement(name: string) {
    return this.createElementNS(undefined, name);
  }
  createElementNS(space: string | undefined, name: string) {
    const element = new Element(name, space);
    element.ownerDocument = this;
    return element;
  }
  createTextNode(text: string) {
    const node = new Station(3, '#text');
    node.nodeValue = text;
    node.ownerDocument = this;
    return node;
  }
  createComment(text: string) {
    const node = new Station(8, '#comment');
    node.nodeValue = text;
    node.ownerDocument = this;
    return node;
  }
  getElementById(id: string) {
    const all = (e: Element): Element[] => [e, ...e.children.flatMap(all)];
    return all(this.documentElement).find((e) => e.id === id) ?? null;
  }
  querySelector(selector: string) {
    return this.documentElement.querySelector(selector);
  }
  querySelectorAll(selector: string) {
    return this.documentElement.querySelectorAll(selector);
  }
}

export interface Request {
  method: string;
  path: string;
  body: unknown;
}
type Reply = { status?: number; body: unknown };
/** The answer of the test service. `undefined` is an unexpected route and fails with 404. */
export type Service = (request: Request) => Reply | undefined;

export type Found = Element;
export interface LiveScreen {
  requests: Request[];
  /** Orders sent to the service. Readings are left out. */
  orders: () => Request[];
  find: (role: string, name?: string | RegExp) => Found;
  all: (selector: string) => Found[];
  press: (target: Found) => Promise<void>;
  type: (target: Found, value: string) => Promise<void>;
  submit: (form: Found) => Promise<void>;
  wait: (ms: number) => Promise<void>;
  focused: () => Found;
  /** Change the bridge language without touching the mounted screen. */
  speak: (lang: Language) => Promise<void>;
  close: () => Promise<void>;
}

const roles: Record<string, string> = {
  button: 'button',
  status: '[role="status"]',
  alert: '[role="alert"]',
  form: 'form',
};

/** Mount a screen with fake time and an answering service. */
export async function mountScreen(
  screen: ReactNode | ((lang: Language) => ReactNode),
  service: Service = () => undefined,
  lang: Language = 'en',
): Promise<LiveScreen> {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  const page = new Page();
  const requests: Request[] = [];
  const view = {
    document: page,
    Node: Station,
    Element,
    HTMLElement: Element,
    HTMLInputElement: Element,
    HTMLIFrameElement: class {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent: () => true,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    requestAnimationFrame: () => 0,
    cancelAnimationFrame() {},
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    ResizeObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
    IntersectionObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
    MutationObserver: class {
      observe() {}
      disconnect() {}
    },
    location: { href: 'http://localhost/', search: '', hash: '', pathname: '/' },
    innerWidth: 1280,
    innerHeight: 800,
    devicePixelRatio: 1,
    // Timers are read at the time of the call: the fake clock replaces them.
    setTimeout: (run: () => void, ms?: number) => setTimeout(run, ms),
    clearTimeout: (id: never) => clearTimeout(id),
    setInterval: (run: () => void, ms?: number) => setInterval(run, ms),
    clearInterval: (id: never) => clearInterval(id),
  };
  page.defaultView = view;
  const { setTimeout: _a, clearTimeout: _b, setInterval: _c, clearInterval: _d, ...globals } = view;
  for (const [name, value] of Object.entries({ ...globals, window: view })) vi.stubGlobal(name, value);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('fetch', async (url: string, init: { method?: string; body?: string } = {}) => {
    const request = {
      method: init.method ?? 'GET',
      path: url.replace(/^\/api/, ''),
      body: init.body ? JSON.parse(init.body) : undefined,
    };
    requests.push(request);
    const reply = service(request) ?? { status: 404, body: { error: 'not_found' } };
    const status = reply.status ?? 200;
    return { ok: status < 400, status, headers: new Map(), json: async () => reply.body };
  });

  const host = page.body.appendChild(page.createElement('div'));
  const root: Root = createRoot(host as never);
  let current = lang;
  const draw = () =>
    act(async () => {
      page.documentElement.setAttribute('lang', current);
      (page.documentElement as unknown as { lang: string }).lang = current;
      root.render(
        <LanguageScope lang={current}>{typeof screen === 'function' ? screen(current) : screen}</LanguageScope>,
      );
    });
  const settle = () =>
    act(async () => {
      for (let i = 0; i < 12; i++) await Promise.resolve();
      await vi.advanceTimersByTimeAsync(0);
    });
  const send = async (target: Element, type: string, fields: object = {}) => {
    await act(async () => {
      target.dispatchEvent({ type, target, bubbles: true, defaultPrevented: false, ...fields });
    });
    await settle();
  };
  await draw();
  await settle();
  return {
    requests,
    orders: () => requests.filter((r) => r.method !== 'GET'),
    all: (selector) => page.querySelectorAll(selector),
    find(role, name) {
      const label = (e: Element) => (e.getAttribute('aria-label') ?? e.textContent).replace(/\s+/g, ' ').trim();
      const options = page.querySelectorAll(roles[role] ?? role);
      const hit = options.find((e) =>
        name === undefined ? true : typeof name === 'string' ? label(e) === name : name.test(label(e)),
      );
      if (!hit) throw new Error(`No ${role} ${name ?? ''} in: ${options.map(label).join(' | ')}`);
      return hit;
    },
    async press(target) {
      if (target.disabled) throw new Error('This control is disabled: ' + target.textContent);
      target.focus();
      await send(target, 'click', { button: 0, detail: 1 });
      // The line of a fold opens and closes it.
      const fold = target.localName === 'summary' ? target.parentElement : null;
      if (fold?.localName === 'details') {
        fold.open = !fold.open;
        await settle();
      }
    },
    async type(target, value) {
      // React was loaded without a window, so it reads text fields on focus and key events.
      if (target.localName !== 'select') await send(target, 'focusin');
      // The setter of the class bypasses the value tracker of React, as typing in a browser does.
      Object.getOwnPropertyDescriptor(Element.prototype, 'value')!.set!.call(target, value);
      await send(target, target.localName === 'select' ? 'change' : 'keyup');
    },
    submit: (form) => send(form, 'submit'),
    async wait(ms) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
      });
    },
    focused: () => page.activeElement,
    async speak(next) {
      current = next;
      await draw();
      await settle();
    },
    async close() {
      await act(async () => root.unmount());
      vi.useRealTimers();
      vi.unstubAllGlobals();
    },
  };
}
