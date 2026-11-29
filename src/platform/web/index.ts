import { browserSystemInfo } from '../shared/browserSystemInfo';
import { fetchText } from '../shared/fetchText';
import { openBrowserStorage } from '../shared/indexedDbStorage';
import type { PlatformAdapter } from '../types';
import { webRemoteKey } from './keys';
import { createWebPlayer } from './player';

export const platform: PlatformAdapter = {
  name: 'web',
  pointerInput: true,
  systemInfo: () => browserSystemInfo('web'),
  listenKeys(onKey) {
    const deliver = (released: boolean) => (event: KeyboardEvent) => {
      const key = webRemoteKey(event.key);
      // Keys the remote has belong to the app (F1–F4 would otherwise open browser UI).
      if (key) event.preventDefault();
      onKey({ key, raw: event.key, released });
    };
    const onKeyDown = deliver(false);
    const onKeyUp = deliver(true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  },
  // A page cannot close its own tab.
  exit: () => {},
  fetchText,
  createPlayer: createWebPlayer,
  openStorage: openBrowserStorage,
};
