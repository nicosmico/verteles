import { platform } from '@platform';
import { createEffect, createSignal, For, Match, onCleanup, onMount, Switch } from 'solid-js';
import type { RemoteKey } from '../../domain/remote/remoteKey';
import type { KeyPress } from '../../platform/types';
import { CHILE } from '../../domain/playlist/suggested';
import { Diagnostics } from '../diagnostics/Diagnostics';
import { probePlaylist, type PlaylistProbe } from '../diagnostics/probePlaylist';
import { loadPlaylist } from '../playlist/loadPlaylist';
import { LoadErrorScreen, LoadingScreen } from '../startup/StartupScreens';
import type { Channel } from '../../domain/playlist/channel';
import { ListScreen } from '../list/ListScreen';
import { Playback } from '../playback/Playback';
import type { Storage } from '../../platform/types';
import { createKeyBus } from './keyBus';
import { recordLaunch } from '../diagnostics/launches';
import { measureStartup } from '../diagnostics/startup';
import { createExitGuard } from './exitGuard';
import styles from './Shell.module.css';

type Screen = 'diagnostics' | 'playback' | 'list';

const SCREEN_KEYS: Partial<Record<RemoteKey, Screen>> = {
  Red: 'diagnostics',
  Green: 'playback',
  Yellow: 'list',
};

const LEGEND: Array<{ screen: Screen; label: string; color: 'red' | 'green' | 'yellow' }> = [
  { screen: 'diagnostics', label: 'Diagnóstico', color: 'red' },
  { screen: 'playback', label: 'Reproducción', color: 'green' },
  { screen: 'list', label: 'Lista 2000', color: 'yellow' },
];

const EXIT_WINDOW_MS = 2000;

/** The phase 0 spike: three test screens switched with the remote's color keys. */
export function Shell() {
  const [screen, setScreen] = createSignal<Screen>('diagnostics');
  const [lastKey, setLastKey] = createSignal<KeyPress | null>(null);
  const [exitPrompt, setExitPrompt] = createSignal(false);
  const [playlist, setPlaylist] = createSignal<PlaylistProbe>({ state: 'loading' });
  const systemInfo = platform.systemInfo();
  void probePlaylist(CHILE, platform.fetchText).then(setPlaylist);
  const [launches, setLaunches] = createSignal<number | null | undefined>(undefined);
  // undefined while opening; null when the platform cannot persist.
  const [storage, setStorage] = createSignal<Storage | null | undefined>(undefined);
  void platform.openStorage().then(
    async (opened) => {
      setStorage(opened);
      setLaunches(await recordLaunch(opened).catch(() => null));
    },
    () => {
      setStorage(null);
      setLaunches(null);
    },
  );
  const [startupMs, setStartupMs] = createSignal<number | null>(null);
  onMount(() => void measureStartup().then(setStartupMs));
  const keys = createKeyBus();

  // The Lista de Chile: the saved copy at once when there is one, refreshed in the background.
  const [catalog, setCatalog] = createSignal<'loading' | 'failed' | Channel[]>('loading');
  const channels = () => {
    const current = catalog();
    return Array.isArray(current) ? current : null;
  };
  const load = () => {
    setCatalog('loading');
    loadPlaylist({ playlist: CHILE, storage: storage() ?? null, fetchText: platform.fetchText }).then(
      (loaded) => {
        setCatalog(loaded.channels);
        void loaded.refreshed.then((fresh) => fresh && setCatalog(fresh));
      },
      () => setCatalog('failed'),
    );
  };
  // Storage first (undefined while opening): the saved copy decides how fast the app can start.
  let started = false;
  createEffect(() => {
    if (started || storage() === undefined) return;
    started = true;
    load();
  });

  // On a TV, AVPlay draws behind the page: Reproducción must leave the page transparent.
  createEffect(() => (document.documentElement.dataset.screen = screen()));

  const exitGuard = createExitGuard({ windowMs: EXIT_WINDOW_MS });
  let hidePrompt: ReturnType<typeof setTimeout> | undefined;

  const onKey = (press: KeyPress) => {
    setLastKey(press);
    keys.emit(press);
    const target = press.key && SCREEN_KEYS[press.key];
    if (target) setScreen(target);
    if (press.key === 'Back') onBack();
  };

  const onBack = () => {
    if (exitGuard.pressBack(performance.now()) === 'exit') return platform.exit();
    setExitPrompt(true);
    clearTimeout(hidePrompt);
    hidePrompt = setTimeout(() => setExitPrompt(false), EXIT_WINDOW_MS);
  };

  onCleanup(platform.listenKeys(onKey));
  onCleanup(() => clearTimeout(hidePrompt));

  return (
    <Switch>
      <Match when={catalog() === 'loading'}>
        <LoadingScreen />
      </Match>
      <Match when={catalog() === 'failed'}>
        <LoadErrorScreen onRetry={load} />
      </Match>
      <Match when={channels()}>
        <Switch>
          <Match when={screen() === 'diagnostics'}>
            <Diagnostics info={systemInfo} lastKey={lastKey()} playlist={playlist()} launches={launches()} startupMs={startupMs()} />
          </Match>
          <Match when={screen() === 'playback'}>
            <Playback channels={channels() ?? []} storage={storage() ?? null} keys={keys} />
          </Match>
          <Match when={screen() === 'list'}>
            <ListScreen channels={channels()} keys={keys} />
          </Match>
        </Switch>
        <nav class={styles.legend}>
          <For each={LEGEND}>
            {(item) => (
              // Tappable on phones; the remote reaches screens through the color keys instead.
              <button type="button" tabIndex={-1} class={styles[item.color]} onClick={() => setScreen(item.screen)}>
                {item.label}
              </button>
            )}
          </For>
        </nav>
        <div role="status" class={styles.toast} classList={{ [styles.visible as string]: exitPrompt() }}>
          {exitPrompt() ? 'Presiona Back otra vez para salir' : ''}
        </div>
      </Match>
    </Switch>
  );
}
