import type { RemoteKey } from '../../domain/remote/remoteKey';
import type { Channel } from '../../domain/playlist/channel';
import { groupLabel } from '../../domain/playlist/groupLabel';
import { createFocusMap } from '../focus/focusMap';
import { scrollToShow } from '../list/window';

export interface SelectorGroup {
  /** The Grupo as the Lista declares it; null for Todos. */
  id: string | null;
  label: string;
}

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

/** What a key did: tune a Channel, close the Selector, or only move focus. */
export type SelectorAction = { tune: Channel } | 'close' | 'none';

/**
 * Selector de canales without the DOM: two columns (Grupos, Canales) over the
 * focus map (ADR-0008). Opens on the current Channel inside Todos; focusing a
 * Grupo filters the Channels. Grupos never change Zapping, only this list.
 */
export function createSelectorModel(options: { channels: Channel[]; currentKey: string | null; visibleRows: number }) {
  const { channels, currentKey, visibleRows } = options;
  const groups = groupsOf(channels);
  let group = 0;
  let listed = channels;
  let first = 0;

  const focus = createFocusMap<'groups' | 'channels'>({
    start: 'channels',
    zones: { groups: { count: groups.length, right: 'channels' }, channels: { count: listed.length, left: 'groups' } },
  });

  const keepInView = () => {
    first = scrollToShow({ focused: focus.current().index, first, visibleRows });
  };
  const currentIn = (list: Channel[]) => Math.max(list.findIndex((channel) => channel.key === currentKey), 0);

  const showGroup = (next: number) => {
    group = next;
    const id = groups[next]?.id ?? null;
    listed = id === null ? channels : channels.filter((channel) => channel.group === id);
    focus.setCount('channels', listed.length);
    const index = currentIn(listed);
    focus.remember('channels', index);
    first = scrollToShow({ focused: index, first: 0, visibleRows });
  };

  focus.focus('channels', currentIn(listed));
  keepInView();

  return {
    view(): SelectorView {
      const { zone } = focus.current();
      return { groups, group, column: zone, channels: listed, focused: focus.indexIn('channels'), first };
    },

    press(key: RemoteKey): SelectorAction {
      if (key === 'Back') return 'close';
      const { zone, index } = focus.current();
      if (zone === 'groups') {
        if (key === 'Ok' || key === 'Right') focus.press('Right');
        else if ((key === 'Up' || key === 'Down') && focus.press(key)) showGroup(focus.current().index);
        return 'none';
      }
      if (key === 'Ok') {
        const channel = listed[index];
        return channel ? { tune: channel } : 'none';
      }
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

/** Todos, then each Grupo in the order the Lista first mentions it. */
function groupsOf(channels: Channel[]): SelectorGroup[] {
  const seen = new Set<string>();
  const groups: SelectorGroup[] = [{ id: null, label: 'Todos' }];
  for (const { group } of channels) {
    const label = groupLabel(group);
    if (group === null || label === null || seen.has(group)) continue;
    seen.add(group);
    groups.push({ id: group, label });
  }
  return groups;
}
