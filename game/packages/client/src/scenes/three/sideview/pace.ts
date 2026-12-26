/** @spec docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */

/** Longest piece of work in one go, in ms: the page keeps answering between two pieces. */
export const SLICE = 12;

/** Gives the page its turn: pointer, keys and the next picture come first. A timer would wait four times longer. */
const turn = () => new Promise<void>((go) => {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => { port1.close(); go(); };
  port2.postMessage(0);
});

/** Work cut in slices. Every answer is false once the player has left: the rest is then not done. */
export class Pace {
  private since = performance.now();
  constructor(private alive: () => boolean, private slice = SLICE) {}
  /** Lets go in any case. */
  rest() { return this.wait(turn()); }
  /** To be called between two pieces: it only lets go when the slice is used up. */
  async breathe() {
    if (performance.now() - this.since >= this.slice) { await turn(); this.since = performance.now(); }
    return this.alive();
  }
  /** Waits for something that others do, then starts a new slice. */
  async wait(what: Promise<unknown>) {
    await what;
    this.since = performance.now();
    return this.alive();
  }
  /** Asks again and again, without holding the page, whether the card has caught up. */
  async until(done: () => boolean) {
    while (this.alive() && !done()) await this.wait(new Promise((go) => setTimeout(go, 4)));
    return this.alive();
  }
  /** Runs a builder up to its next `mark`, or to its end. */
  async run<M, R>(steps: Iterator<M | void, R>): Promise<{ mark: M } | { made: R } | null> {
    for (;;) {
      const step = steps.next();
      if (!(await this.breathe())) return null;
      if (step.done) return { made: step.value };
      if (step.value !== undefined) return { mark: step.value as M };
    }
  }
}
/** The same builder in one go, for a change inside a room that is already open. */
export function whole<R>(steps: Iterator<unknown, R>): R {
  for (;;) { const step = steps.next(); if (step.done) return step.value; }
}
