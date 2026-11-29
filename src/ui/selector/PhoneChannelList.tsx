import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show, untrack } from 'solid-js';
import type { Channel } from '../../domain/playlist/channel';
import { VirtualList } from '../list/VirtualList';
import { Star } from '../tv/icons';
import { initial } from '../tv/initial';
import { FavoriteButton } from './FavoriteButton';
import styles from './PhoneChannelList.module.css';
import { createSelectorModel, type ActiveList, type SelectorAction } from './selectorModel';

/** Row height on the 720 px portrait canvas: 96 canvas px are 52 CSS px on a 390 px wide phone. */
export const PHONE_ROW_HEIGHT = 96;
/** Rows assumed until the list is measured. */
const FIRST_ROWS = 7;

interface Props {
  /** The Lista importada's Channels. */
  channels: Channel[];
  /** The Favoritos, resolved and numbered. */
  favorites: Channel[];
  favoriteKeys: string[];
  activeList: ActiveList;
  /** Identidad de canal of the Channel on screen, marked "Viendo". */
  currentKey: string | null;
  onTune(action: Exclude<SelectorAction, 'close' | 'none'>): void;
  onToggleFavorite(key: string): void;
}

/**
 * A phone held upright (guia-visual.md): the Channels always under the video, with
 * Grupo chips that slide sideways and rows to tap. It is the Selector de canales
 * without the panel, so it runs on the same model: tapping a row from Favoritos
 * makes Favoritos the Lista activa, from anywhere else the Lista importada.
 * The list takes the rest of the screen, so how many rows fit is measured on resize.
 */
export function PhoneChannelList(props: Props) {
  let area!: HTMLDivElement;
  const [rows, setRows] = createSignal(0);
  const [version, setVersion] = createSignal(0);
  const model = createMemo(() =>
    createSelectorModel({
      channels: props.channels,
      favorites: untrack(() => props.favorites),
      activeList: untrack(() => props.activeList),
      currentKey: untrack(() => props.currentKey),
      visibleRows: untrack(rows) || FIRST_ROWS,
    }),
  );
  // The model is plain state: after changing it, the view is read again.
  const view = createMemo(() => {
    version();
    return model().view();
  });
  const change = (update: (current: ReturnType<typeof model>) => void) => {
    update(model());
    setVersion((n) => n + 1);
  };

  createEffect(on(() => props.favorites, (next) => change((m) => m.setFavorites(next)), { defer: true }));
  createEffect(on(() => props.currentKey, (key) => key && change((m) => m.reveal(key))));
  createEffect(on(rows, (count) => count > 0 && change((m) => m.setVisibleRows(count)), { defer: true }));

  // Only on resize, never on a key: the list is as tall as the screen leaves it.
  onMount(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setRows(Math.floor(entry.contentRect.height / PHONE_ROW_HEIGHT));
    });
    observer.observe(area);
    onCleanup(() => observer.disconnect());
  });

  const tune = (index: number) => {
    const action = model().tuneRow(index);
    if (action !== 'none' && action !== 'close') props.onTune(action);
  };

  return (
    <div class={styles.phone}>
      <div role="group" aria-label="Grupos de canales" class={styles.chips}>
        <For each={view().groups}>
          {(group, index) => (
            <button
              type="button"
              tabIndex={-1}
              class={styles.chip}
              aria-pressed={index() === view().group}
              onClick={() => change((m) => m.selectGroup(index()))}
            >
              <Show when={group.kind === 'favorites'}>
                <Star filled />
              </Show>
              {group.label}
            </button>
          )}
        </For>
      </div>

      <div ref={area} class={styles.area}>
        <Show when={view().channels.length === 0 && view().groups[view().group]?.kind === 'favorites'}>
          <p class={styles.empty}>Toca ★ en un canal para agregarlo aquí.</p>
        </Show>
        {/* One row more than fits, so the last one is cut by the screen's edge instead of leaving a gap. */}
        <Show when={rows() > 0}>
          <VirtualList
            label="Lista de canales"
            items={view().channels}
            first={view().first}
            focused={-1}
            rowHeight={PHONE_ROW_HEIGHT}
            visibleRows={rows() + 1}
            onRowTap={tune}
            onDragRows={(delta) => change((m) => m.scrollTo(view().first + delta))}
            onWheelRows={(delta) => change((m) => m.scrollTo(view().first + delta))}
            renderRow={(channel) => (
              <Row
                channel={channel}
                watching={channel.key === props.currentKey}
                favorite={props.favoriteKeys.includes(channel.key)}
                onToggleFavorite={() => props.onToggleFavorite(channel.key)}
              />
            )}
          />
        </Show>
      </div>
    </div>
  );
}

function Row(props: { channel: Channel; watching: boolean; favorite: boolean; onToggleFavorite(): void }) {
  const [logoFailed, setLogoFailed] = createSignal(false);
  return (
    <div class={styles.row} classList={{ [styles.watching as string]: props.watching }}>
      <span class={styles.number}>{String(props.channel.number).padStart(3, '0')}</span>
      <span class={styles.logo} aria-hidden="true">
        <Show when={props.channel.logo && !logoFailed()} fallback={initial(props.channel.name)}>
          <img src={props.channel.logo as string} width={52} height={52} decoding="async" alt="" onError={() => setLogoFailed(true)} />
        </Show>
      </span>
      <span class={styles.name}>{props.channel.name}</span>
      <Show when={props.watching}>
        <span class={styles.viewing}>Viendo</span>
      </Show>
      <FavoriteButton class={styles.star} favorite={props.favorite} onToggle={props.onToggleFavorite} />
    </div>
  );
}
