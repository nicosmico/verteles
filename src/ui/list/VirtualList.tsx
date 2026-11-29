import { createMemo, For, type JSX } from 'solid-js';
import styles from './VirtualList.module.css';
import { createWheelScroller } from './wheel';
import { renderedRange } from './window';

interface Props<T> {
  label: string;
  items: readonly T[];
  /** First visible row. */
  first: number;
  focused: number;
  rowHeight: number;
  visibleRows: number;
  renderRow(item: T, index: number): JSX.Element;
  /** A click or tap on a row (not the end of a drag). */
  onRowTap?(index: number): void;
  /** The mouse moved onto a row. */
  onRowHover?(index: number): void;
  /** The wheel reports how many rows to scroll (positive: down the list). */
  onWheelRows?(rows: number): void;
  /** Pointer drags report how many rows to scroll (positive: down the list). */
  onDragRows?(rows: number): void;
}

const OVERSCAN = 3;
/** A pointer that moves more than this (screen px) is dragging the list, not tapping a row. */
const DRAG_SLOP_PX = 10;
/** Wheel pixels per row: a notch (100 px) scrolls two rows. */
const WHEEL_PX_PER_ROW = 50;

/**
 * Keeps only the visible rows (plus a small margin) in the DOM and moves them
 * with `transform`, so a 2,000-row list costs the same as a 20-row one.
 */
export function VirtualList<T>(props: Props<T>) {
  const indices = createMemo(() => {
    const { from, to } = renderedRange({
      first: props.first,
      visibleRows: props.visibleRows,
      overscan: OVERSCAN,
      count: props.items.length,
    });
    return Array.from({ length: to - from }, (_, i) => from + i);
  });

  const wheel = createWheelScroller(WHEEL_PX_PER_ROW);
  const onWheel = (event: WheelEvent) => {
    const rows = wheel.rows(event);
    if (rows !== 0) props.onWheelRows?.(rows);
  };

  let dragStart: { y: number; first: number } | null = null;
  let dragged = false;
  const onPointerDown = (event: PointerEvent) => {
    dragStart = { y: event.clientY, first: props.first };
    dragged = false;
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!dragStart) return;
    if (Math.abs(event.clientY - dragStart.y) > DRAG_SLOP_PX) dragged = true;
    if (!props.onDragRows) return;
    // Pointer deltas are in screen px; the stage may be scaled, so convert through the row's rendered height.
    const rowOnScreen = (event.currentTarget as HTMLElement).getBoundingClientRect().height / props.visibleRows;
    const rows = Math.round((dragStart.y - event.clientY) / rowOnScreen);
    props.onDragRows(dragStart.first + rows - props.first);
  };
  const onPointerUp = () => (dragStart = null);

  return (
    <div
      role="listbox"
      aria-label={props.label}
      class={styles.viewport}
      style={{ height: `${props.rowHeight * props.visibleRows}px` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
    >
      <div class={styles.rows} style={{ transform: `translateY(${-props.first * props.rowHeight}px)` }}>
        <For each={indices()}>
          {(index) => (
            <div
              role="option"
              aria-selected={index === props.focused}
              class={styles.row}
              style={{ height: `${props.rowHeight}px`, transform: `translateY(${index * props.rowHeight}px)` }}
              onClick={() => !dragged && props.onRowTap?.(index)}
              onPointerEnter={(event) => event.pointerType === 'mouse' && props.onRowHover?.(index)}
            >
              {props.renderRow(props.items[index] as T, index)}
            </div>
          )}
        </For>
      </div>
    </div>
  );
}
