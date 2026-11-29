import { createSignal, For, onCleanup, onMount, Show } from 'solid-js';
import type { Channel } from '../../domain/playlist/channel';
import { KeyCap } from '../keycap/KeyCap';
import { createFrameMeter } from '../list/frameMeter';
import { VirtualList } from '../list/VirtualList';
import { CloseIcon, LeftRightArrows, UpDownArrows } from '../tv/icons';
import { initial } from '../tv/initial';
import { FavoriteButton } from './FavoriteButton';
import styles from './ChannelSelector.module.css';
import type { InputMode } from '../input/inputMode';
import type { SelectorView } from './selectorModel';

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
  /** Favoritos, as Identidades de canal, to draw each ★. */
  favoriteKeys: string[];
  onPickGroup(index: number): void;
  onPickRow(index: number): void;
  onHoverRow(index: number): void;
  onScrollRows(rows: number): void;
  onToggleFavorite(key: string): void;
  onClose(): void;
}

interface Props {
  view: SelectorView;
  rowHeight: number;
  visibleRows: number;
  pointer?: PointerActions;
  /** How the Selector is being used now: the hint for an empty Favoritos follows it. */
  input?: InputMode;
  listName: string;
  /** Identidad de canal of the Channel on screen, marked "Viendo". */
  currentKey: string | null;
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
        <span>{props.listName}</span>
        <span class={styles.count}>{props.view.channels.length} canales</span>
        <Show when={props.pointer}>
          {(pointer) => (
            <button type="button" tabIndex={-1} class={styles.close} aria-label="Cerrar" title="Cerrar" onClick={pointer().onClose}>
              <CloseIcon />
            </button>
          )}
        </Show>
      </header>

      <div class={styles.columns}>
        <ul role="listbox" aria-label="Grupos" class={styles.groups}>
          <For each={props.view.groups}>
            {(group, index) => (
              <li
                role="option"
                aria-selected={props.view.column === 'groups' && index() === props.view.group}
                class={styles.group}
                classList={{ [styles.active as string]: index() === props.view.group }}
                onClick={() => props.pointer?.onPickGroup(index())}
              >
                {group.label}
              </li>
            )}
          </For>
          {/* Listas and Ajustes arrive in phase 3. */}
          <li class={styles.disabled} aria-disabled="true">
            Listas
          </li>
          <li class={styles.disabled} aria-disabled="true">
            Ajustes
          </li>
        </ul>

        <div class={styles.channels}>
          <Show when={props.view.channels.length === 0 && props.view.groups[props.view.group]?.kind === 'favorites'}>
            <p class={styles.empty}>{emptyFavoritos(props.input)}</p>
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
            renderRow={(channel) => (
              <Row channel={channel} watching={channel.key === props.currentKey} pointer={props.pointer} />
            )}
          />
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
          Ver
        </span>
        <span class={styles.hint}>
          <KeyCap>
            <LeftRightArrows />
          </KeyCap>
          Grupos
        </span>
        <span class={styles.hint}>
          <KeyCap>Back</KeyCap>
          Cerrar
        </span>
        {/* Holding OK marks a Favorito: only the remote does that (pointer and touch have the ★). */}
        <Show when={props.input === 'remote'}>
          <span class={styles.hint}>
            <KeyCap>Mantener OK</KeyCap>
            Favorito
          </span>
        </Show>
      </footer>
    </nav>
  );
}

function emptyFavoritos(input: InputMode | undefined): string {
  if (input === 'touch') return 'Toca ★ en un canal para agregarlo aquí.';
  if (input === 'pointer') return 'Haz clic en ★ en un canal para agregarlo aquí.';
  return 'Mantén OK sobre un canal para agregarlo aquí.';
}

function Row(props: { channel: Channel; watching: boolean; pointer?: PointerActions }) {
  const [logoFailed, setLogoFailed] = createSignal(false);
  return (
    <div class={styles.row}>
      <span class={styles.number}>{String(props.channel.number).padStart(3, '0')}</span>
      <span class={styles.logo} aria-hidden="true">
        <Show when={props.channel.logo && !logoFailed()} fallback={initial(props.channel.name)}>
          <img src={props.channel.logo as string} width={48} height={48} decoding="async" alt="" onError={() => setLogoFailed(true)} />
        </Show>
      </span>
      <span class={styles.name}>{props.channel.name}</span>
      <Show when={props.watching}>
        <span class={styles.watching}>Viendo</span>
      </Show>
      <Show when={props.pointer}>
        {(pointer) => (
          <FavoriteButton
            class={styles.star}
            favorite={pointer().favoriteKeys.includes(props.channel.key)}
            onToggle={() => pointer().onToggleFavorite(props.channel.key)}
          />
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
