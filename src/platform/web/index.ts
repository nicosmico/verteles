import { browserSystemInfo } from '../shared/browserSystemInfo';
import { fetchText } from '../shared/fetchText';
import { openBrowserStorage } from '../shared/indexedDbStorage';
import { isTypingTarget, keyWhileTyping, leavesToField } from '../shared/typing';
import type { PlatformAdapter } from '../types';
import { webRemoteKey } from './keys';
import { createWebPlayer } from './player';
import { registerServiceWorker } from './serviceWorker';

export const platform: PlatformAdapter = {
  name: 'web',
  pointerInput: true,
  systemInfo: () => browserSystemInfo('web'),
  listenKeys(onKey) {
    const deliver = (released: boolean) => (event: KeyboardEvent) => {
      const raw = event.key;
      const typing = isTypingTarget(event.target);
      const key = typing ? keyWhileTyping(webRemoteKey(event.key), raw) : webRemoteKey(event.key);
      // The remote's keys belong to the app, but what a field is typing stays the field's.
      if (key && !leavesToField(key, typing)) event.preventDefault();
      onKey({ key, raw, released, typing });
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
  // The worker is written by the build: `vite dev` has none.
  launched: () => {
    if (!import.meta.env.DEV) registerServiceWorker();
  },
  fetchText,
  createPlayer: createWebPlayer,
  openStorage: openBrowserStorage,
};
