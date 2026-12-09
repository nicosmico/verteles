import type { RemoteKey } from '../../domain/remote/remoteKey';
import type { Channel } from '../../domain/playlist/channel';
import { groupLabel } from '../../domain/playlist/groupLabel';
import { ALL_CHANNELS, type ZapScope } from '../../domain/playback/zapScope';
import { nextSourceIndex } from '../../domain/playback/tuner';
import { createFocusMap } from '../focus/focusMap';
import { scrollToShow } from '../list/window';


/** Grupos (from Todos down) visible at once: more than this scroll, so *Listas* and *Ajustes* never leave the panel. */
export const GROUP_ROWS = 11;
/** Height of a Grupo row (px on the 1920×1080 stage): the window scrolls by whole rows. */
export const GROUP_ROW_HEIGHT = 56;

export type SelectorGroup =
  | { kind: 'favorites'; label: 'Favoritos' }
  | { kind: 'all'; label: 'Todos' }
  | { kind: 'group'; id: string; label: string };

/** What Opciones del canal offers: mark or unmark the Favorito, hide the Channel, or (the Channel on screen) try its next Source. */
export type ChannelOption = 'favorite' | 'hide' | 'source';

/**
 * The Channel on screen (its key and the Lista it comes from) and the Source it plays now (`index` in
 * `channel.sources`), among the `count` it has. It changes while the model lives (zapping, a Source that fails),
 * so the model gets it with `setWatchedSource` and never from the Channel it was opened on.
 */
export interface WatchedSource {
  key: string;
  list: string;
  index: number;
  count: number;
}

/** What «Probar otra fuente (2 de 3)» says: `number` is the Source it would try, counting from 1. */
export interface NextSource {
  number: number;
  of: number;
}

/** What Opciones del canal offers a Channel: its options, and which Source «Probar otra fuente» would try (null when it is not offered). */
export interface ChannelChoices {
  items: ChannelOption[];
  nextSource: NextSource | null;
}

/**
 * What Opciones del canal offers for a Channel listed in this kind of Grupo: Favoritos mixes Listas and keeps only
 * its own option, so hiding is done from the Lista the Channel is in. Probar otra fuente goes last, for the Channel
 * on screen when it can try another Source.
 */
export const channelOptions = (kind: SelectorGroup['kind'] | undefined, canTrySource = false): ChannelOption[] => {
  const items: ChannelOption[] = kind === 'favorites' ? ['favorite'] : ['favorite', 'hide'];
  return canTrySource ? [...items, 'source'] : items;
};

/** What an option says in Opciones del canal (the TV panel and the phone's sheet share it). */
export const optionLabel = (option: ChannelOption, { favorite, nextSource }: { favorite: boolean; nextSource: NextSource | null }): string => {
  if (option === 'hide') return 'Ocultar canal';
  if (option === 'source') return nextSource ? `Probar otra fuente (${nextSource.number} de ${nextSource.of})` : 'Probar otra fuente';
  return favorite ? 'Quitar de Favoritos' : 'Agregar a Favoritos';
};

/** The small menu of the Channel with focus (TV: ▶ on its row). */
export interface ChannelMenu {
  channel: Channel;
  items: ChannelOption[];
  /** The Source «Probar otra fuente» would try; null when the menu does not offer it. */
  nextSource: NextSource | null;
  /** Index in `items` of the option with focus. */
  focused: number;
}

export interface SelectorView {
  groups: SelectorGroup[];
  /** The Grupo whose Channels are listed. */
  group: number;
  /** Focus is on *Listas*, the entry after the last Grupo (it lists no Channels). */
  listsFocused: boolean;
  /** Focus is on *Ajustes*, the last entry (it lists no Channels either). */
  settingsFocused: boolean;
  /** First visible row of Todos and the Grupos below it (Favoritos and Listas stay in place). */
  groupsFirst: number;
  column: 'groups' | 'channels';
  channels: Channel[];
  /** Focused row among `channels`. */
  focused: number;
  /** First visible row of the Channels column. */
  first: number;
  /** Opciones del canal, open on the focused Channel; null when closed. */
  menu: ChannelMenu | null;
}

/** What a key did: tune a Channel (its `scope` is where it was picked from), choose an option of a Channel, close the Selector, or only move focus. */
export type SelectorAction = { tune: Channel; scope: ZapScope } | { option: ChannelOption; channel: Channel } | 'close' | 'lists' | 'settings' | 'none';

interface Options {
  /** The Lista importada's Channels, without its Canales ocultos. */
  channels: Channel[];
  /** The Favoritos, resolved and numbered (domain/favorites). */
  favorites: Channel[];
  /** Alcance del Zapping: where the Selector opens. */
  scope: ZapScope;
  currentKey: string | null;
  /** The id of the Lista activa: a Channel of it carries no `listId` of its own (a Favorito does). */
  listId?: string;
  /** The Lista the Channel on screen comes from (a Favorito may be of another one); the Lista activa by default. */
  currentList?: string;
  /** The Source the Channel on screen plays, for Probar otra fuente; null while nothing plays or it has no other Source. */
  watchedSource?: WatchedSource | null;
  visibleRows: number;
}

/**
 * Selector de canales without the DOM: two columns (Grupos, Canales) over the
 * focus map (ADR-0008). Opens on the current Channel inside the Lista activa
 * inside the Grupo of the Alcance del Zapping (Todos when that Grupo is gone);
 * the Grupo a Channel is tuned from becomes the new scope.
 */
export function createSelectorModel(options: Options) {
  const { currentKey } = options;
  let channels = options.channels;
  const activeListId = options.listId ?? '';
  const currentList = options.currentList ?? activeListId;
  // The same Channel in two Listas is two Favoritos: the Lista is part of which row is "the current one".
  const isCurrent = (channel: Channel, key: string | null, list: string) => channel.key === key && (channel.listId ?? activeListId) === list;
  let visibleRows = options.visibleRows;
  let favorites = options.favorites;
  let groups = groupsOf(channels);
  let group = openingGroup(options.scope, groups);
  let listed: Channel[] = [];
  let first = 0;
  let groupsFirst = 0;
  let menu: ChannelMenu | null = null;
  let watchedSource = options.watchedSource ?? null;

  const focus = createFocusMap<'groups' | 'channels'>({
    start: 'channels',
    zones: { groups: { count: groups.length + 2, right: 'channels' }, channels: { count: 0, left: 'groups' } },
  });

  const channelsOf = (index: number): Channel[] => {
    const selected = groups[index];
    if (!selected || selected.kind === 'all') return channels;
    if (selected.kind === 'favorites') return favorites;
    return channels.filter((channel) => channel.group === selected.id);
  };
  const currentIn = (list: Channel[]) => Math.max(list.findIndex((channel) => isCurrent(channel, currentKey, currentList)), 0);
  const tuneRow = (index: number): SelectorAction => {
    const channel = listed[index];
    return channel ? { tune: channel, scope: scopeOf(groups[group]) } : 'none';
  };
  /** Opciones del canal of a Channel listed in the current Grupo: Probar otra fuente only for the one on screen. */
  const choicesOf = (channel: Channel): ChannelChoices => {
    const watched = watchedSource;
    const nextSource =
      watched && watched.count >= 2 && isCurrent(channel, watched.key, watched.list)
        ? { number: nextSourceIndex(watched.index, watched.count) + 1, of: watched.count }
        : null;
    return { items: channelOptions(groups[group]?.kind, nextSource !== null), nextSource };
  };
  const menuOf = (channel: Channel): ChannelMenu => ({ channel, ...choicesOf(channel), focused: 0 });
  /** *Listas* is the entry after the last Grupo. */
  const onLists = () => focus.current().zone === 'groups' && focus.current().index === groups.length;
  /** *Ajustes* is the entry after *Listas*. */
  const onSettings = () => focus.current().zone === 'groups' && focus.current().index === groups.length + 1;
  const onEntry = () => onLists() || onSettings();
  const keepGroupInView = () => {
    const at = focus.indexIn('groups');
    if (at >= 1 && at < groups.length) groupsFirst = scrollToShow({ focused: at - 1, first: groupsFirst, visibleRows: GROUP_ROWS });
    else if (at >= groups.length) groupsFirst = Math.max(groups.length - 1 - GROUP_ROWS, 0);
    else groupsFirst = 0;
  };
  const lastFirst = () => Math.max(listed.length - visibleRows, 0);
  const keepInView = () => {
    first = scrollToShow({ focused: focus.indexIn('channels'), first, visibleRows });
  };

  /** Lists a Grupo's Channels, with focus on the current Channel if it is there. */
  const showGroup = (next: number, focusIndex?: number) => {
    group = next;
    listed = channelsOf(next);
    focus.setCount('channels', listed.length);
    focus.remember('channels', focusIndex ?? currentIn(listed));
    first = 0;
    keepInView();
  };

  focus.remember('groups', group);
  showGroup(group);
  keepGroupInView();

  return {
    view(): SelectorView {
      return { groups, group, listsFocused: onLists(), settingsFocused: onSettings(), groupsFirst, column: focus.current().zone, channels: listed, focused: focus.indexIn('channels'), first, menu };
    },

    /** The Channel with focus, if focus is on the Channels column. */
    focusedChannel(): Channel | null {
      return focus.current().zone === 'channels' ? (listed[focus.indexIn('channels')] ?? null) : null;
    },

    /**
     * The Lista's Channels changed (one was hidden or given back) while the Selector is open. The Grupo stays
     * (Todos when it has no Channel left) and so does the focused row, which now holds the next Channel.
     */
    setChannels(next: Channel[]) {
      const shown = groups[group];
      const row = focus.indexIn('channels');
      const scrolled = first;
      channels = next;
      groups = groupsOf(next);
      const same = groups.findIndex((g) => shown && g.kind === shown.kind && (g.kind !== 'group' || (shown.kind === 'group' && g.id === shown.id)));
      group = same >= 0 ? same : groups.findIndex((g) => g.kind === 'all');
      menu = null;
      focus.setCount('groups', groups.length + 2);
      focus.remember('groups', group);
      showGroup(group, row);
      first = Math.min(scrolled, lastFirst());
      keepInView();
      keepGroupInView();
    },

    /** Updates the Favoritos (one was marked or unmarked) while the Selector is open. */
    setFavorites(next: Channel[]) {
      favorites = next;
      if (groups[group]?.kind !== 'favorites') return;
      // The list keeps its scroll: the Channel marked or unmarked is not necessarily the one on top.
      const scrolled = first;
      showGroup(group, focus.indexIn('channels'));
      first = Math.min(scrolled, lastFirst());
    },

    /** Pointer and touch: lists a Grupo's Channels, with focus on that Grupo. */
    selectGroup(index: number): SelectorAction {
      if (index === groups.length) return 'lists';
      if (index === groups.length + 1) return 'settings';
      if (index < 0 || index > groups.length) return 'none';
      menu = null;
      focus.focus('groups', index);
      showGroup(index);
      keepGroupInView();
      return 'none';
    },

    /** Pointer: focus follows the hovered row, so only one row is ever amber. */
    focusRow(index: number) {
      menu = null;
      focus.focus('channels', index);
    },

    /** Pointer and touch: tunes the row at `index` of the listed Channels. */
    tuneRow,

    /** Pointer and touch: opens Opciones del canal on the row at `index`, with focus on it. */
    openMenuAt(index: number) {
      const channel = listed[index];
      if (!channel) return;
      focus.focus('channels', index);
      menu = menuOf(channel);
    },

    /** The Channel on screen plays another Source (or none): the next Opciones del canal say so. */
    setWatchedSource(next: WatchedSource | null) {
      watchedSource = next;
    },

    /** What Opciones del canal offers `channel` of the listed Grupo, for the phone's sheet (which has no menu of its own here). */
    choicesFor: choicesOf,

    /** Pointer and touch: closes Opciones del canal, leaving the Selector as it is. */
    closeMenu() {
      menu = null;
    },

    /** Pointer and touch: the option at `index` of the open menu was chosen. */
    pickOption(index: number): SelectorAction {
      const option = menu?.items[index];
      if (!menu || !option) return 'none';
      const { channel } = menu;
      menu = null;
      return { option, channel };
    },

    /** Wheel and drag: makes `row` the first visible one, within the list. */
    scrollTo(row: number) {
      first = Math.min(Math.max(row, 0), lastFirst());
    },

    /** The window shows more or fewer rows (a phone's list takes what the screen leaves). */
    setVisibleRows(rows: number) {
      visibleRows = rows;
      first = Math.min(first, lastFirst());
    },

    /** Scrolls, if needed, to show a Channel of the listed Grupo (the one being watched changed). */
    reveal(key: string, list: string = currentList) {
      const at = listed.findIndex((channel) => isCurrent(channel, key, list));
      if (at >= 0) first = scrollToShow({ focused: at, first, visibleRows });
    },

    press(key: RemoteKey): SelectorAction {
      if (key === 'Back') return 'close';
      if (menu) return pressInMenu(key);
      const { zone, index } = focus.current();
      if (zone === 'groups') {
        if (index >= groups.length) {
          if (key === 'Ok') return onLists() ? 'lists' : 'settings';
          // Moving up from Listas lists the last Grupo again; nothing is listed under Listas or Ajustes themselves.
          if ((key === 'Up' || key === 'Down') && focus.press(key) && !onEntry()) showGroup(focus.current().index);
          keepGroupInView();
          return 'none';
        }
        if (key === 'Ok' || key === 'Right') focus.press('Right');
        else if ((key === 'Up' || key === 'Down') && focus.press(key) && !onEntry()) showGroup(focus.current().index);
        keepGroupInView();
        return 'none';
      }
      if (key === 'Ok') return tuneRow(index);
      if (key === 'Up' || key === 'Down') {
        focus.press(key);
        keepInView();
      } else if (key === 'Left') {
        focus.press('Left');
      } else if (key === 'Right') {
        const channel = listed[index];
        if (channel) menu = menuOf(channel);
      }
      return 'none';
    },
  };

  /** Opciones del canal: ▲▼ move, OK chooses, ◀ closes the menu (Back, handled before, closes everything). */
  function pressInMenu(key: RemoteKey): SelectorAction {
    if (!menu) return 'none';
    if (key === 'Left') menu = null;
    else if (key === 'Up' || key === 'Down') menu = { ...menu, focused: Math.min(Math.max(menu.focused + (key === 'Down' ? 1 : -1), 0), menu.items.length - 1) };
    else if (key === 'Ok') {
      const option = menu.items[menu.focused];
      const { channel } = menu;
      menu = null;
      if (option) return { option, channel };
    }
    return 'none';
  }
}

/** Favoritos, Todos, then each Grupo in the order the Lista first mentions it. */
function groupsOf(channels: Channel[]): SelectorGroup[] {
  const seen = new Set<string>();
  const groups: SelectorGroup[] = [
    { kind: 'favorites', label: 'Favoritos' },
    { kind: 'all', label: 'Todos' },
  ];
  for (const { group } of channels) {
    const label = groupLabel(group);
    if (group === null || label === null || seen.has(group)) continue;
    seen.add(group);
    groups.push({ kind: 'group', id: group, label });
  }
  return groups;
}

/** The index of the Grupo the Selector opens on: the scope's, or Todos when it is not there. */
function openingGroup(scope: ZapScope, groups: SelectorGroup[]): number {
  const wanted = scope.list === 'favorites' ? 'favorites' : (scope.group ?? 'all');
  const at = groups.findIndex((g) => (g.kind === 'group' ? g.id === wanted : g.kind === wanted));
  return at >= 0 ? at : groups.findIndex((g) => g.kind === 'all');
}

/** The Alcance del Zapping of a Channel tuned from this Grupo. */
function scopeOf(selected: SelectorGroup | undefined): ZapScope {
  if (selected?.kind === 'favorites') return { list: 'favorites' };
  if (selected?.kind === 'group') return { list: 'chile', group: selected.id };
  return ALL_CHANNELS;
}
