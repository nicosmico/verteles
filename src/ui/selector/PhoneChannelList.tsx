import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show, untrack } from 'solid-js';
import type { Channel } from '../../domain/playlist/channel';
import { createChannelLogo } from '../list/channelLogo';
import { VirtualList } from '../list/VirtualList';
import { Star } from '../tv/icons';
import { initial } from '../tv/initial';
import { FavoriteButton } from './FavoriteButton';
import styles from './PhoneChannelList.module.css';
import { channelRef } from '../../domain/favorites/favorites';
import type { ZapScope } from '../../domain/playback/zapScope';
import { consumeHeld, createRowHold } from '../input/rowHold';
import { createSelectorModel, type ChannelChoices, type SelectorAction, type WatchedSource } from './selectorModel';

/** Row height on the 720 px portrait canvas: 100 canvas px are 54 CSS px on a 390 px wide phone and still 44 on a 320 px one. */
export const PHONE_ROW_HEIGHT = 100;
/** Rows assumed until the list is measured. */
const FIRST_ROWS = 7;
interface Props {
  /** The Lista importada's Channels. */
  channels: Channel[];
  /** The Favoritos, resolved and numbered. */
  favorites: Channel[];
  /** Whether a row's Channel is a Favorito, to draw its ★. */
  isFavorite(channel: Channel): boolean;
  scope: ZapScope;
  /** The id of the Lista activa: a Channel of it carries none of its own, a Favorito does. */
  listId: string;
  /** The Channel on screen and the Lista it comes from, marked "Viendo". */
  current: { key: string; listId: string } | null;
  onTune(action: Exclude<SelectorAction, 'close' | 'none'>): void;
  onToggleFavorite(channel: Channel): void;
  /** The Source the Channel on screen plays, for Probar otra fuente in its Opciones del canal. */
  watchedSource: WatchedSource | null;
  /** A long press on a row: its Opciones del canal, with what this Grupo (and the Channel being on screen) offers. */
  onOptions(channel: Channel, choices: ChannelChoices): void;
}

/**
 * A phone held upright (guia-visual.md): the Channels always under the video, with
 * Grupo chips that slide sideways and rows to tap. It is the Selector de canales
 * without the panel, so it runs on the same model: tapping a row makes the
 * Grupo it is listed in the Alcance del Zapping.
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
      scope: untrack(() => props.scope),
      currentKey: untrack(() => props.current?.key ?? null),
      listId: untrack(() => props.listId),
      currentList: untrack(() => props.current?.listId),
      watchedSource: untrack(() => props.watchedSource),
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
  createEffect(on(() => props.current, (now) => now && change((m) => m.reveal(now.key, now.listId))));
  createEffect(on(() => props.watchedSource, (now) => change((m) => m.setWatchedSource(now)), { defer: true }));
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
    // The tap that ends a long press must not also tune the row.
    if (consumeHeld()) return;
    const action = model().tuneRow(index);
    if (action !== 'none' && action !== 'close') props.onTune(action);
  };

  return (
    <div class={styles.phone}>
      <div role="group" aria-label="Grupos de canales" class={styles.chips}>
        <For each={view().groups}>
          {(group, index) => (
            <>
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
              {/* Favoritos is the viewer's, shared by every Lista: a divider sets the Lista's own Grupos apart. */}
              <Show when={index() === 0}>
                <span role="presentation" class={styles.divider} />
              </Show>
            </>
          )}
        </For>
      </div>

      <div ref={area} class={styles.area}>
        <Show when={view().channels.length === 0 && view().groups[view().group]?.kind === 'favorites'}>
          <p class={styles.empty}>Toca ★ en un canal para agregarlo aquí.</p>
        </Show>
        {/* The browser scrolls the list (momentum); one row more than fits keeps the edge filled. */}
        <Show when={rows() > 0}>
          <VirtualList
            label="Lista de canales"
            items={view().channels}
            first={view().first}
            focused={-1}
            rowHeight={PHONE_ROW_HEIGHT}
            visibleRows={rows() + 1}
            onRowTap={tune}
            native
            fill
            renderRow={(channel) => (
              <Row
                channel={channel}
                watching={!!props.current && channelRef(channel.listId ?? props.listId, channel.key) === channelRef(props.current.listId, props.current.key)}
                favorite={props.isFavorite(channel)}
                onToggleFavorite={() => props.onToggleFavorite(channel)}
                onOptions={() => props.onOptions(channel, model().choicesFor(channel))}
              />
            )}
          />
        </Show>
      </div>
    </div>
  );
}

function Row(props: { channel: Channel; watching: boolean; favorite: boolean; onToggleFavorite(): void; onOptions(): void }) {
  const logo = createChannelLogo(() => props.channel.logo);
  // Holding a finger on the row opens its options.
  const hold = createRowHold(() => props.onOptions());
  let pointer = '';
  return (
    <div
      class={styles.row}
      classList={{ [styles.watching as string]: props.watching }}
      onPointerDown={(event) => {
        pointer = event.pointerType;
        hold.onPointerDown(event);
      }}
      onPointerMove={hold.onPointerMove}
      onPointerUp={hold.onPointerUp}
      onPointerCancel={hold.onPointerCancel}
      // The system's own menu on a long press (Android) is ours (the hold opens Opciones del canal); a mouse's right click opens them too.
      onContextMenu={(event) => {
        event.preventDefault();
        if (pointer === 'mouse') props.onOptions();
      }}
    >
      <span class={styles.number}>{String(props.channel.number).padStart(3, '0')}</span>
      <span class={styles.logo} aria-hidden="true">
        <Show when={logo.src()} fallback={initial(props.channel.name)}>
          {(src) => <img src={src()} width={52} height={52} decoding="async" alt="" onError={logo.onError} />}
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
        <span class={styles.viewing}>Viendo</span>
      </Show>
      <FavoriteButton class={styles.star} favorite={props.favorite} onToggle={props.onToggleFavorite} />
    </div>
  );
}
