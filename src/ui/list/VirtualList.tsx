import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, type JSX } from 'solid-js';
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
  /**
   * The browser scrolls the list (web: momentum on a phone, the wheel and the scroll bar on a
   * computer) instead of `first`. `first` and `focused` then only bring a row into view.
   */
  native?: boolean;
  /** Native lists: as tall as their container, instead of `visibleRows` rows. */
  fill?: boolean;
}

const OVERSCAN = 3;
/** A pointer that moves more than this (screen px) is dragging the list, not tapping a row. */
const DRAG_SLOP_PX = 10;
/** Wheel pixels per row: a notch (100 px) scrolls two rows. */
const WHEEL_PX_PER_ROW = 50;

/**
 * Keeps only the visible rows (plus a small margin) in the DOM, so a 2,000-row
 * list costs the same as a 20-row one. On the TV the list moves by `first`,
 * with `transform` and without reading layout on a key (ADR-0008); on the web
 * (`native`) the browser scrolls it and the visible rows follow its scroll.
 */
export function VirtualList<T>(props: Props<T>) {
  let viewport!: HTMLDivElement;
  const [scrolledFirst, setScrolledFirst] = createSignal(0);
  const first = () => (props.native ? scrolledFirst() : props.first);
  // A native list that fills its container shows as many rows as fit, whatever `visibleRows` guessed
  // (a taller phone, the keyboard closing): measure it, so no visible row is ever left empty.
  const [measuredRows, setMeasuredRows] = createSignal(0);
  onMount(() => {
    if (!props.native || !props.fill || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => setMeasuredRows(Math.ceil(viewport.clientHeight / props.rowHeight) + 1));
    observer.observe(viewport);
    onCleanup(() => observer.disconnect());
  });
  const shownRows = () => Math.max(props.visibleRows, measuredRows());
  const indices = createMemo(() => {
    const { from, to } = renderedRange({
      first: first(),
      visibleRows: shownRows(),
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

  // Native scrolling: the scroll position decides the rows; `first` and `focused` only bring a row into view.
  const onScroll = () => setScrolledFirst(Math.floor(viewport.scrollTop / props.rowHeight));
  const scrollToRow = (row: number) => {
    viewport.scrollTop = row * props.rowHeight;
    onScroll();
  };
  // Memos: react to a new row only, not to every update of whoever passes it.
  const requestedFirst = createMemo(() => props.first);
  const focusedRow = createMemo(() => props.focused);
  createEffect(on(requestedFirst, (row) => props.native && scrollToRow(row)));
  createEffect(
    on(
      focusedRow,
      (focused) => {
        if (!props.native || focused < 0) return;
        const top = scrolledFirst();
        if (focused < top) scrollToRow(focused);
        else if (focused >= top + props.visibleRows) scrollToRow(focused - props.visibleRows + 1);
      },
      { defer: true },
    ),
  );

  return (
    <div
      ref={viewport}
      role="listbox"
      aria-label={props.label}
      class={styles.viewport}
      classList={{ [styles.native as string]: !!props.native, [styles.fill as string]: !!props.native && !!props.fill }}
      style={props.native && props.fill ? undefined : { height: `${props.rowHeight * props.visibleRows}px` }}
      onPointerDown={props.native ? undefined : onPointerDown}
      onPointerMove={props.native ? undefined : onPointerMove}
      onPointerUp={props.native ? undefined : onPointerUp}
      onPointerCancel={props.native ? undefined : onPointerUp}
      onWheel={props.native ? undefined : onWheel}
      onScroll={props.native ? onScroll : undefined}
    >
      <div
        class={styles.rows}
        style={
          props.native
            ? { height: `${props.items.length * props.rowHeight}px` }
            : { transform: `translateY(${-props.first * props.rowHeight}px)` }
        }
      >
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
