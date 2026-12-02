import type { RemoteKey } from '../../domain/remote/remoteKey';
import type { Channel } from '../../domain/playlist/channel';
import { groupLabel } from '../../domain/playlist/groupLabel';
import { ALL_CHANNELS, type ZapScope } from '../../domain/playback/zapScope';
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

export interface SelectorView {
  groups: SelectorGroup[];
  /** The Grupo whose Channels are listed. */
  group: number;
  /** Focus is on *Listas*, the entry after the last Grupo (it lists no Channels). */
  listsFocused: boolean;
  /** First visible row of Todos and the Grupos below it (Favoritos and Listas stay in place). */
  groupsFirst: number;
  column: 'groups' | 'channels';
  channels: Channel[];
  /** Focused row among `channels`. */
  focused: number;
  /** First visible row of the Channels column. */
  first: number;
}

/** What a key did: tune a Channel (its `scope` is where it was picked from), close the Selector, or only move focus. */
export type SelectorAction = { tune: Channel; scope: ZapScope } | 'close' | 'lists' | 'none';

interface Options {
  /** The Lista importada's Channels. */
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
  visibleRows: number;
}

/**
 * Selector de canales without the DOM: two columns (Grupos, Canales) over the
 * focus map (ADR-0008). Opens on the current Channel inside the Lista activa
 * inside the Grupo of the Alcance del Zapping (Todos when that Grupo is gone);
 * the Grupo a Channel is tuned from becomes the new scope.
 */
export function createSelectorModel(options: Options) {
  const { channels, currentKey } = options;
  const activeListId = options.listId ?? '';
  const currentList = options.currentList ?? activeListId;
  // The same Channel in two Listas is two Favoritos: the Lista is part of which row is "the current one".
  const isCurrent = (channel: Channel, key: string | null, list: string) => channel.key === key && (channel.listId ?? activeListId) === list;
  let visibleRows = options.visibleRows;
  let favorites = options.favorites;
  const groups = groupsOf(channels);
  let group = openingGroup(options.scope, groups);
  let listed: Channel[] = [];
  let first = 0;
  let groupsFirst = 0;

  const focus = createFocusMap<'groups' | 'channels'>({
    start: 'channels',
    zones: { groups: { count: groups.length + 1, right: 'channels' }, channels: { count: 0, left: 'groups' } },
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
  /** *Listas* is the entry after the last Grupo. */
  const onLists = () => focus.current().zone === 'groups' && focus.current().index === groups.length;
  const keepGroupInView = () => {
    const at = focus.indexIn('groups');
    if (at >= 1 && at < groups.length) groupsFirst = scrollToShow({ focused: at - 1, first: groupsFirst, visibleRows: GROUP_ROWS });
    else if (at === groups.length) groupsFirst = Math.max(groups.length - 1 - GROUP_ROWS, 0);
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
      return { groups, group, listsFocused: onLists(), groupsFirst, column: focus.current().zone, channels: listed, focused: focus.indexIn('channels'), first };
    },

    /** The Channel with focus, if focus is on the Channels column. */
    focusedChannel(): Channel | null {
      return focus.current().zone === 'channels' ? (listed[focus.indexIn('channels')] ?? null) : null;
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
      if (index < 0 || index > groups.length) return 'none';
      focus.focus('groups', index);
      showGroup(index);
      keepGroupInView();
      return 'none';
    },

    /** Pointer: focus follows the hovered row, so only one row is ever amber. */
    focusRow(index: number) {
      focus.focus('channels', index);
    },

    /** Pointer and touch: tunes the row at `index` of the listed Channels. */
    tuneRow,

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
      const { zone, index } = focus.current();
      if (zone === 'groups') {
        if (index === groups.length) {
          if (key === 'Ok') return 'lists';
          // Moving up from Listas lists the last Grupo again; nothing is listed under Listas itself.
          if ((key === 'Up' || key === 'Down') && focus.press(key) && !onLists()) showGroup(focus.current().index);
          keepGroupInView();
          return 'none';
        }
        if (key === 'Ok' || key === 'Right') focus.press('Right');
        else if ((key === 'Up' || key === 'Down') && focus.press(key) && !onLists()) showGroup(focus.current().index);
        keepGroupInView();
        return 'none';
      }
      if (key === 'Ok') return tuneRow(index);
      if (key === 'Up' || key === 'Down') {
        focus.press(key);
        keepInView();
      } else if (key === 'Left') {
        focus.press('Left');
      }
      return 'none';
    },
  };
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
