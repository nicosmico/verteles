import { For, onCleanup, onMount, Show } from 'solid-js';
import type { Channel } from '../../domain/playlist/channel';
import { formatLabel, type ImageFormat } from '../../domain/picture/imageFormat';
import { channelRef } from '../../domain/favorites/favorites';
import { KeyCap } from '../keycap/KeyCap';
import { consumeHeld, createRowHold } from '../input/rowHold';
import { createFrameMeter } from '../list/frameMeter';
import { createChannelLogo } from '../list/channelLogo';
import { VirtualList } from '../list/VirtualList';
import { CloseIcon, FormatIcon, HideIcon, LeftArrow, MoreIcon, RightArrow, Star, UpDownArrows } from '../tv/icons';
import { initial } from '../tv/initial';
import { FavoriteButton } from './FavoriteButton';
import styles from './ChannelSelector.module.css';
import type { InputMode } from '../input/inputMode';
import { GROUP_ROW_HEIGHT, type ChannelMenu, type ChannelOption, type SelectorView } from './selectorModel';

/** Rows of the Channels column: the TV's, and a finger's (44 CSS px on a phone on its side is about 130 canvas px). */
export const TV_ROWS = { rowHeight: 88, visibleRows: 9 };
export const TOUCH_ROWS = { rowHeight: 132, visibleRows: 6 };
const FRAME_WINDOW_MS = 10_000;

export interface FrameStats {
  fps: number;
  worstFrameMs: number;
}

/** What the pointer and touch can do; absent on a TV, which has only its remote. */
export interface PointerActions {
  /** Whether a row's Channel is a Favorito, to draw its ★. */
  isFavorite(channel: Channel): boolean;
  onPickGroup(index: number): void;
  onPickRow(index: number): void;
  onHoverRow(index: number): void;
  onScrollRows(rows: number): void;
  onToggleFavorite(channel: Channel): void;
  /** Opciones del canal on a row: its ⋯ button or a right click. */
  onOpenOptions(index: number): void;
  onCloseOptions(): void;
  /** The option at this position of the open menu. */
  onPickOption(index: number): void;
  onClose(): void;
}

interface Props {
  view: SelectorView;
  rowHeight: number;
  visibleRows: number;
  pointer?: PointerActions;
  /** Whether a Channel is a Favorito now: Opciones del canal says Agregar or Quitar. */
  isFavorite(channel: Channel): boolean;
  /** The Formato de imagen of a Channel: Opciones del canal shows it. */
  formatOf(channel: Channel): ImageFormat;
  /** How the Selector is being used now: the hint for an empty Favoritos follows it. */
  input?: InputMode;
  listName: string;
  /** The id of the Lista activa: a Channel of it carries none of its own, a Favorito does. */
  listId: string;
  /** `channelRef` of the Channel on screen, marked "Viendo". */
  current: string | null;
  /** Frame rate while the Selector is open, for Diagnóstico. */
  onFrameStats?(stats: FrameStats): void;
}

/**
 * Selector de canales on the TV (guia-visual.md): a panel over the left of the
 * video with Grupos and a virtualized list of Channels. It only draws the
 * view; keys go through the selector model.
 */
export function ChannelSelector(props: Props) {
  measureFrames((stats) => props.onFrameStats?.(stats));

  return (
    <nav aria-label="Selector de canales" class={styles.panel} classList={{ [styles.interactive as string]: !!props.pointer }}>
      <header class={styles.header}>
        <Show when={props.view.groups[props.view.group]?.kind === 'favorites'} fallback={<span>Lista de {props.listName}</span>}>
          <span>Favoritos · todas las Listas</span>
        </Show>
        <span class={styles.count}>{props.view.channels.length} {props.view.channels.length === 1 ? "canal" : "canales"}</span>
        <Show when={props.pointer}>
          {(pointer) => (
            <button type="button" tabIndex={-1} class={styles.close} aria-label="Cerrar" title="Cerrar" onClick={pointer().onClose}>
              <CloseIcon />
            </button>
          )}
        </Show>
      </header>

      <div class={styles.columns}>
        <div role="listbox" aria-label="Grupos" class={styles.groups}>
          {/* Favoritos, Todos and the Grupos scroll on a finger's screen; Listas and Ajustes stay pinned below them. */}
          <div role="presentation" class={styles.groupsScroll}>
          {/* Favoritos is the viewer's, shared by every Lista: a divider and the Lista activa's name set the rest apart. */}
          <GroupRow view={props.view} index={0} pointer={props.pointer} />
          <div role="presentation" class={styles.divider} />
          <div role="presentation" class={styles.listTitle} data-testid="list-title">
            {props.listName}
          </div>
          {/* Todos and the Grupos: a window of fixed rows, so a Lista with many Grupos never pushes Listas out. */}
          <div role="presentation" class={styles.window}>
            <div
              role="presentation"
              class={styles.windowRows}
              style={props.input === 'touch' ? undefined : { transform: `translateY(${-props.view.groupsFirst * GROUP_ROW_HEIGHT}px)` }}
            >
              <For each={props.view.groups.slice(1)}>
                {(_, at) => <GroupRow view={props.view} index={at() + 1} pointer={props.pointer} />}
              </For>
            </div>
          </div>
          </div>
          <div role="presentation" class={styles.bottomDivider} />
          <div
            role="option"
            aria-selected={props.view.column === 'groups' && props.view.listsFocused}
            class={styles.group}
            onClick={() => props.pointer?.onPickGroup(props.view.groups.length)}
          >
            Listas
          </div>
          <div
            role="option"
            aria-selected={props.view.column === 'groups' && props.view.settingsFocused}
            class={styles.group}
            onClick={() => props.pointer?.onPickGroup(props.view.groups.length + 1)}
          >
            Ajustes
          </div>
        </div>

        <div class={styles.channels}>
          <Show when={props.view.channels.length === 0 && props.view.groups[props.view.group]?.kind === 'favorites'}>
            <p class={styles.empty}>{emptyFavoritos(props.input)}</p>
          </Show>
          <Show when={props.view.channels.length === 0 && props.view.groups[props.view.group]?.kind === 'all'}>
            <p class={styles.empty}>Todos los canales de esta lista están ocultos. Recupéralos en Ajustes.</p>
          </Show>
          <VirtualList
            label="Canales"
            items={props.view.channels}
            first={props.view.first}
            focused={props.view.column === 'channels' ? props.view.focused : -1}
            rowHeight={props.rowHeight}
            visibleRows={props.visibleRows}
            onRowTap={props.pointer?.onPickRow}
            onRowHover={props.pointer?.onHoverRow}
            onWheelRows={props.pointer?.onScrollRows}
            // With a pointer (the web) the browser scrolls the list; the TV moves it by focus.
            native={!!props.pointer}
            renderRow={(channel, index) => (
              <Row channel={channel} index={index} watching={channelRef(channel.listId ?? props.listId, channel.key) === props.current} pointer={props.pointer} />
            )}
          />
          <Show when={props.view.menu}>
            {(menu) => (
              <OptionsMenu
                menu={menu()}
                row={props.view.focused - props.view.first}
                rows={props.visibleRows}
                rowHeight={props.rowHeight}
                favorite={props.isFavorite(menu().channel)}
                format={props.formatOf(menu().channel)}
                pointer={props.pointer}
              />
            )}
          </Show>
        </div>
      </div>

      <footer class={styles.footer}>
        <span class={styles.hint}>
          <KeyCap>
            <UpDownArrows />
          </KeyCap>
          Recorrer
        </span>
        <span class={styles.hint}>
          <KeyCap>OK</KeyCap>
          {props.view.menu ? 'Elegir' : 'Ver'}
        </span>
        {/* The hidden shortcut (holding OK marks a Favorito) is not in the legend: ▶ is the way in. */}
        <Show
          when={props.view.menu}
          fallback={
            <>
              <span class={styles.hint}>
                <KeyCap>
                  <RightArrow />
                </KeyCap>
                Opciones
              </span>
              <span class={styles.hint}>
                <KeyCap>
                  <LeftArrow />
                </KeyCap>
                Grupos
              </span>
            </>
          }
        >
          <span class={styles.hint}>
            <KeyCap>
              <LeftArrow />
            </KeyCap>
            Cerrar
          </span>
        </Show>
        <span class={styles.hint}>
          <KeyCap>Back</KeyCap>
          Cerrar todo
        </span>
      </footer>
    </nav>
  );
}

/** One entry of the Grupos column: Favoritos (index 0), Todos, or a Grupo. */
function GroupRow(props: { view: SelectorView; index: number; pointer?: PointerActions }) {
  const group = () => props.view.groups[props.index];
  return (
    <div
      role="option"
      aria-selected={props.view.column === 'groups' && !props.view.listsFocused && !props.view.settingsFocused && props.index === props.view.group}
      class={styles.group}
      // The Grupo whose Channels are listed is marked only while focus is in the Channels column (where you came
      // from); on the Grupos column the focused entry is the only one that looks selected.
      data-active={props.view.column === 'channels' && props.index === props.view.group}
      classList={{ [styles.favorites as string]: props.index === 0 }}
      onClick={() => props.pointer?.onPickGroup(props.index)}
    >
      <Show when={props.index === 0}>
        <span class={styles.star2}>
          <Star filled />
        </span>
      </Show>
      {group()?.label}
    </div>
  );
}

function emptyFavoritos(input: InputMode | undefined): string {
  if (input === 'touch') return 'Toca ★ en un canal para agregarlo aquí.';
  if (input === 'pointer') return 'Haz clic en ★ en un canal para agregarlo aquí.';
  return 'Pulsa ▶ sobre un canal y elige Agregar a Favoritos.';
}

/**
 * Opciones del canal: a small menu beside the focused row, under it or (near the bottom) above it. Placed by
 * the row's position, never by measuring the DOM (ADR-0008).
 */
function OptionsMenu(props: { menu: ChannelMenu; row: number; rows: number; rowHeight: number; favorite: boolean; format: ImageFormat; pointer?: PointerActions }) {
  const below = () => props.row < props.rows - 3;
  const labels = (option: ChannelOption) =>
    option === 'hide' ? 'Ocultar canal' : option === 'format' ? `Formato de imagen: ${formatLabel(props.format)}` : props.favorite ? 'Quitar de Favoritos' : 'Agregar a Favoritos';
  // With a pointer the browser scrolls the list, so a row's place is not known without measuring: the menu
  // opens in the middle of the column, over a backdrop that a click on closes.
  return (
    <div class={styles.menuArea} classList={{ [styles.menuModal as string]: !!props.pointer }} style={props.pointer ? undefined : { height: `${props.rows * props.rowHeight}px` }}>
      <Show when={__POINTER_UI__ && props.pointer}>{(pointer) => <div class={styles.menuBackdrop} data-testid="menu-backdrop" onClick={() => !consumeHeld() && pointer().onCloseOptions()} />}</Show>
      <div
        role="menu"
        aria-label="Opciones del canal"
        class={styles.menu}
        style={props.pointer ? undefined : below() ? { top: `${props.row * props.rowHeight + 14}px` } : { bottom: `${(props.rows - props.row - 1) * props.rowHeight + 14}px` }}
      >
        <div class={styles.menuTitle}>
          {String(props.menu.channel.number).padStart(3, '0')} · {props.menu.channel.name}
        </div>
        <For each={props.menu.items}>
          {(option, at) => (
            <div role="menuitem" class={styles.menuItem} aria-current={at() === props.menu.focused} onClick={() => props.pointer?.onPickOption(at())}>
              {option === 'hide' ? <HideIcon /> : option === 'format' ? <FormatIcon /> : <Star filled={props.favorite} />}
              {labels(option)}
            </div>
          )}
        </For>
      </div>
    </div>
  );
}

function Row(props: { channel: Channel; index: number; watching: boolean; pointer?: PointerActions }) {
  const logo = createChannelLogo(() => props.channel.logo);
  // A finger that stays on the row opens its options (touch); the mouse has ⋯ and the right click. Not on a TV.
  const hold = __POINTER_UI__ && props.pointer ? createRowHold(() => props.pointer?.onOpenOptions(props.index)) : null;
  return (
    <div
      class={styles.row}
      onPointerDown={hold?.onPointerDown}
      onPointerMove={hold?.onPointerMove}
      onPointerUp={hold?.onPointerUp}
      onPointerCancel={hold?.onPointerCancel}
      onContextMenu={(event) => {
        // A right click (or the system's own long press) is the same as ⋯.
        if (!props.pointer) return;
        event.preventDefault();
        props.pointer.onOpenOptions(props.index);
      }}
    >
      <span class={styles.number}>{String(props.channel.number).padStart(3, '0')}</span>
      <span class={styles.logo} aria-hidden="true">
        <Show when={logo.src()} fallback={initial(props.channel.name)}>
          {(src) => <img src={src()} width={48} height={48} decoding="async" alt="" onError={logo.onError} />}
        </Show>
      </span>
      <span class={styles.text}>
        <span class={styles.name}>{props.channel.name}</span>
        {/* Only a Favorito knows its Lista: Favoritos mixes Listas, so each row says whose it is. */}
        <Show when={props.channel.listName}>
          <span class={styles.list} data-testid="row-list">
            {props.channel.listName}
          </span>
        </Show>
      </span>
      <Show when={props.watching}>
        <span class={styles.watching}>Viendo</span>
      </Show>
      <Show when={props.pointer}>
        {(pointer) => (
          <FavoriteButton
            class={styles.star}
            favorite={pointer().isFavorite(props.channel)}
            onToggle={() => pointer().onToggleFavorite(props.channel)}
          />
        )}
      </Show>
      <Show when={props.pointer}>
        {(pointer) => (
          <button
            type="button"
            tabIndex={-1}
            class={styles.more}
            aria-label="Opciones del canal"
            title="Opciones del canal"
            aria-haspopup="menu"
            onClick={(event) => {
              event.stopPropagation();
              pointer().onOpenOptions(props.index);
            }}
          >
            <MoreIcon />
          </button>
        )}
      </Show>
    </div>
  );
}

/** Feeds a frame meter on every animation frame while mounted; reports twice a second. */
function measureFrames(report: (stats: FrameStats) => void) {
  const meter = createFrameMeter({ windowMs: FRAME_WINDOW_MS });
  let frame = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  onMount(() => {
    frame = requestAnimationFrame(function tick(now) {
      meter.tick(now);
      frame = requestAnimationFrame(tick);
    });
    timer = setInterval(() => {
      const stats = meter.stats();
      if (stats) report(stats);
    }, 500);
  });
  onCleanup(() => {
    cancelAnimationFrame(frame);
    clearInterval(timer);
  });
}
