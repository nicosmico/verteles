import { fetchText } from '../shared/fetchText';
import { openBrowserStorage } from '../shared/indexedDbStorage';
import type { PlatformAdapter } from '../types';
import { KEYS_TO_REGISTER, tizenRemoteKey } from './keys';
import { createTizenPlayer } from './player';
import type { SamsungGlobals } from './samsung';
import { read, tizenSystemInfo } from './systemInfo';

const samsung = () => window as SamsungGlobals;

export const platform: PlatformAdapter = {
  name: 'tizen',
  pointerInput: false,
  systemInfo: tizenSystemInfo,
  listenKeys(onKey) {
    // Without registering, the TV keeps CH±, media, color and number keys for itself.
    for (const keyName of KEYS_TO_REGISTER) read(() => samsung().tizen?.tvinputdevice?.registerKey?.(keyName));

    const deliver = (released: boolean) => (event: KeyboardEvent) => {
      const key = tizenRemoteKey(event.keyCode);
      if (key) event.preventDefault();
      onKey({ key, raw: String(event.keyCode), released });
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
  exit: () => read(() => samsung().tizen?.application?.getCurrentApplication?.().exit()),
  fetchText,
  createPlayer: createTizenPlayer,
  openStorage: openBrowserStorage,
};
