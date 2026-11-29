import { createSignal, For, onCleanup, onMount, Show } from 'solid-js';
import type { Channel } from '../../domain/playlist/channel';
import { createFrameMeter } from '../list/frameMeter';
import { VirtualList } from '../list/VirtualList';
import { LeftRightArrows, UpDownArrows } from '../tv/icons';
import { initial } from '../tv/initial';
import styles from './ChannelSelector.module.css';
import type { SelectorView } from './selectorModel';

export const ROW_HEIGHT = 88;
export const VISIBLE_ROWS = 9;
const FRAME_WINDOW_MS = 10_000;

export interface FrameStats {
  fps: number;
  worstFrameMs: number;
}

interface Props {
  view: SelectorView;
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
    <nav aria-label="Selector de canales" class={styles.panel}>
      <header class={styles.header}>
        <span>{props.listName}</span>
        <span>{props.view.channels.length} canales</span>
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
            <p class={styles.empty}>Mantén OK sobre un canal para agregarlo aquí.</p>
          </Show>
          <VirtualList
            label="Canales"
            items={props.view.channels}
            first={props.view.first}
            focused={props.view.column === 'channels' ? props.view.focused : -1}
            rowHeight={ROW_HEIGHT}
            visibleRows={VISIBLE_ROWS}
            renderRow={(channel) => <Row channel={channel} watching={channel.key === props.currentKey} />}
          />
        </div>
      </div>

      <footer class={styles.footer}>
        <span class={styles.hint}>
          <UpDownArrows />
          Recorrer
        </span>
        <span>OK Ver</span>
        <span class={styles.hint}>
          <LeftRightArrows />
          Grupos
        </span>
        <span>Back Cerrar</span>
      </footer>
    </nav>
  );
}

function Row(props: { channel: Channel; watching: boolean }) {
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
