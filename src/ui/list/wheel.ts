/** Wheel `deltaMode`s: pixels (0), lines (1) and pages (2). Firefox reports lines. */
const LINE_PX = 40;
const PAGE_PX = 400;

/**
 * Turns wheel events into whole rows to scroll. Small deltas (a trackpad) add
 * up until they reach a row; the leftover is dropped when the direction changes.
 */
export function createWheelScroller(pxPerRow: number) {
  let rest = 0;
  return {
    /** Rows to scroll for this event: positive moves down the list. */
    rows(event: { deltaY: number; deltaMode: number }): number {
      const px = event.deltaMode === 1 ? event.deltaY * LINE_PX : event.deltaMode === 2 ? event.deltaY * PAGE_PX : event.deltaY;
      if (Math.sign(px) !== Math.sign(rest)) rest = 0;
      rest += px;
      const rows = Math.trunc(rest / pxPerRow);
      rest -= rows * pxPerRow;
      // `|| 0`: never a negative zero.
      return rows || 0;
    },
  };
}
