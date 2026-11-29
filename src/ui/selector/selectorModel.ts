import type { RemoteKey } from '../../domain/remote/remoteKey';
import type { Channel } from '../../domain/playlist/channel';
import { groupLabel } from '../../domain/playlist/groupLabel';
import { createFocusMap } from '../focus/focusMap';
import { scrollToShow } from '../list/window';

/** The Lista a Channel is tuned from, which becomes the Lista activa. */
export type ActiveList = 'chile' | 'favorites';

export type SelectorGroup =
  | { kind: 'favorites'; label: 'Favoritos' }
  | { kind: 'all'; label: 'Todos' }
  | { kind: 'group'; id: string; label: string };

export interface SelectorView {
  groups: SelectorGroup[];
  /** The Grupo whose Channels are listed. */
  group: number;
  column: 'groups' | 'channels';
  channels: Channel[];
  /** Focused row among `channels`. */
  focused: number;
  /** First visible row of the Channels column. */
  first: number;
}

/** What a key did: tune a Channel from a Lista, close the Selector, or only move focus. */
export type SelectorAction = { tune: Channel; list: ActiveList } | 'close' | 'none';

interface Options {
  /** The Lista importada's Channels. */
  channels: Channel[];
  /** The Favoritos, resolved and numbered (domain/favorites). */
  favorites: Channel[];
  activeList: ActiveList;
  currentKey: string | null;
  visibleRows: number;
}

/**
 * Selector de canales without the DOM: two columns (Grupos, Canales) over the
 * focus map (ADR-0008). Opens on the current Channel inside the Lista activa
 * (Favoritos or Todos); focusing a Grupo filters the Channels. Grupos never
 * change Zapping; only Favoritos is a Lista of its own.
 */
export function createSelectorModel(options: Options) {
  const { channels, currentKey } = options;
  let visibleRows = options.visibleRows;
  let favorites = options.favorites;
  const groups = groupsOf(channels);
  let group = options.activeList === 'favorites' ? 0 : 1;
  let listed: Channel[] = [];
  let first = 0;

  const focus = createFocusMap<'groups' | 'channels'>({
    start: 'channels',
    zones: { groups: { count: groups.length, right: 'channels' }, channels: { count: 0, left: 'groups' } },
  });

  const channelsOf = (index: number): Channel[] => {
    const selected = groups[index];
    if (!selected || selected.kind === 'all') return channels;
    if (selected.kind === 'favorites') return favorites;
    return channels.filter((channel) => channel.group === selected.id);
  };
  const currentIn = (list: Channel[]) => Math.max(list.findIndex((channel) => channel.key === currentKey), 0);
  const tuneRow = (index: number): SelectorAction => {
    const channel = listed[index];
    return channel ? { tune: channel, list: groups[group]?.kind === 'favorites' ? 'favorites' : 'chile' } : 'none';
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

  return {
    view(): SelectorView {
      return { groups, group, column: focus.current().zone, channels: listed, focused: focus.indexIn('channels'), first };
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
    selectGroup(index: number) {
      if (index < 0 || index >= groups.length) return;
      focus.focus('groups', index);
      showGroup(index);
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
    reveal(key: string) {
      const at = listed.findIndex((channel) => channel.key === key);
      if (at >= 0) first = scrollToShow({ focused: at, first, visibleRows });
    },

    press(key: RemoteKey): SelectorAction {
      if (key === 'Back') return 'close';
      const { zone, index } = focus.current();
      if (zone === 'groups') {
        if (key === 'Ok' || key === 'Right') focus.press('Right');
        else if ((key === 'Up' || key === 'Down') && focus.press(key)) showGroup(focus.current().index);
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
