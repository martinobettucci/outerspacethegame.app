/** @spec docs/BACKLOG.md#O1-54 | docs/DAT.md §14.68 */
/**
 * Decides which answers of a repeated server reading may reach the screen.
 * A later read under way never cancels an earlier one, so a server slower than
 * the timer still shows its answers. Only an order, a new subject or a closed
 * screen drops the reads that left before it.
 */
export class ReadingOrder {
  private sent = 0;
  private shown = 0;
  private dropped = 0;

  begin(): number {
    return ++this.sent;
  }
  /** Drop every read that already left. */
  supersede(): void {
    this.dropped = this.sent;
  }
  isDropped(read: number): boolean {
    return read <= this.dropped;
  }
  /** True once, when this answer or error is newer than the one on screen. */
  settle(read: number): boolean {
    if (this.isDropped(read) || read <= this.shown) return false;
    this.shown = read;
    return true;
  }
}
