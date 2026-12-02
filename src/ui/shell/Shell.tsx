import { platform } from '@platform';
import { createEffect, createSignal, Match, onCleanup, onMount, Show, Switch } from 'solid-js';
import type { Channel } from '../../domain/playlist/channel';
import { CHILE } from '../../domain/playlist/suggested';
import type { KeyPress, Storage } from '../../platform/types';
import { Diagnostics, type ListaSummary, type OpeningTimes } from '../diagnostics/Diagnostics';
import { recordLaunch } from '../diagnostics/launches';
import { measureStartup } from '../diagnostics/startup';
import { watchFrames } from '../diagnostics/watchFrames';
import { loadPlaylist } from '../playlist/loadPlaylist';
import { InvalidPlaylistError, PlaylistTooLargeError } from '../../domain/playlist/limits';
import { type LoadFailure, LoadErrorScreen, LoadingScreen } from '../startup/StartupScreens';
import { toggleFavorite as toggleFavoriteKey } from '../../domain/favorites/favorites';
import { ALL_CHANNELS, readZapScope, type ZapScope } from '../../domain/playback/zapScope';
import { LAST_CHANNEL, readLastChannel, type LastChannel } from '../tv/lastChannel';
import type { FrameStats } from '../selector/ChannelSelector';
import { TvScreen, type FirstFrame } from '../tv/TvScreen';
import { createKeyBus } from './keyBus';

const ZAP_SAMPLES = 10;
/** The most a Lista load is metered for (ms): a hung download must not keep a frame loop running on the TV. */
const METER_CAP_MS = 10_000;
const FAVORITES = 'favorites';
// Kept under the old name: older versions saved just 'chile' or 'favorites' here, and readZapScope reads both.
const ZAP_SCOPE = 'activeList';
const noop = () => {};

/**
 * The app: loads the Lista de Chile, then Ver TV. Diagnóstico opens on top
 * with the blue key, to measure each version on the TV.
 */
export function Shell() {
  const systemInfo = platform.systemInfo();
  const [lastKey, setLastKey] = createSignal<KeyPress | null>(null);
  const [diagnostics, setDiagnostics] = createSignal(false);
  const [launches, setLaunches] = createSignal<number | null | undefined>(undefined);
  // undefined while opening; null when the platform cannot persist.
  const [storage, setStorage] = createSignal<Storage | null | undefined>(undefined);
  // The last Channel watched: read first, so Ver TV can tune it while the Lista still loads.
  const [resume, setResume] = createSignal<LastChannel | null | undefined>(undefined);
  // Favoritos (Identidades de canal, in marking order) and the Alcance del Zapping.
  const [favoriteKeys, setFavoriteKeys] = createSignal<string[]>([]);
  const [scope, setScope] = createSignal<ZapScope>(ALL_CHANNELS);
  void platform.openStorage().then(
    async (opened) => {
      setStorage(opened);
      void opened.get(LAST_CHANNEL).then(
        (stored) => setResume(readLastChannel(stored)),
        () => setResume(null),
      );
      void opened.get<unknown>(FAVORITES).then((stored) => {
        if (Array.isArray(stored)) setFavoriteKeys(stored.filter((key): key is string => typeof key === 'string'));
      }, noop);
      void opened.get<unknown>(ZAP_SCOPE).then((stored) => setScope(readZapScope(stored)), noop);
      setLaunches(await recordLaunch(opened).catch(() => null));
    },
    () => {
      setStorage(null);
      setResume(null);
      setLaunches(null);
    },
  );
  const toggleFavorite = (key: string) => {
    const next = toggleFavoriteKey(favoriteKeys(), key);
    setFavoriteKeys(next);
    void storage()?.set(FAVORITES, next).catch(noop);
  };
  const changeScope = (next: ZapScope) => {
    setScope(next);
    void storage()?.set(ZAP_SCOPE, next).catch(noop);
  };
  const [startupMs, setStartupMs] = createSignal<number | null>(null);
  onMount(() => void measureStartup().then(setStartupMs));

  // The Lista de Chile: the saved copy at once when there is one, refreshed in the background.
  const [lista, setLista] = createSignal<'loading' | 'failed' | ListaSummary>('loading');
  const [failure, setFailure] = createSignal<LoadFailure>('offline');
  const channels = (): Channel[] | null => {
    const current = lista();
    return typeof current === 'object' ? current.channels : null;
  };
  // Ver TV shows once the Lista is ready, or before it when the last Channel was saved whole.
  const watching = () => !!channels() || !!resume()?.channel;
  const load = () => {
    setLista('loading');
    // Diagnóstico shows how long parsing took and the worst frame while the Lista loaded. The meter
    // stops when parsing ends, and at a hard cap so a hung download never leaves it running on the TV.
    const frames = watchFrames();
    let worstFrameMs: number | null = null;
    let metering = true;
    const stopMeter = () => {
      if (!metering) return;
      metering = false;
      clearTimeout(cap);
      worstFrameMs = frames.stop();
    };
    const cap = setTimeout(stopMeter, METER_CAP_MS);
    let parseMs: number | null = null;
    let parses = 0;
    loadPlaylist({
      playlist: CHILE,
      storage: storage() ?? null,
      fetchText: platform.fetchText,
      onParsed: (ms) => {
        parseMs = ms;
        // A second parse is the background refresh's; with a saved copy it is the last one.
        if (++parses > 1) stopMeter();
      },
    }).then(
      (loaded) => {
        if (loaded.source === 'network') stopMeter();
        setLista({ channels: loaded.channels, origin: loaded.source, parseMs: loaded.parseMs, worstFrameMs });
        void loaded.refreshed.then((fresh) => {
          stopMeter();
          setLista(
            fresh
              ? { channels: fresh, origin: 'refreshed', parseMs, worstFrameMs }
              : { channels: loaded.channels, origin: loaded.source, parseMs: loaded.parseMs, worstFrameMs },
          );
        });
      },
      (error: unknown) => {
        stopMeter();
        setFailure(
          error instanceof PlaylistTooLargeError ? 'too-large' : error instanceof InvalidPlaylistError ? 'invalid' : 'offline',
        );
        setLista('failed');
      },
    );
  };
  // Storage first (undefined while opening): the saved copy decides how fast the app can start.
  let started = false;
  createEffect(() => {
    if (started || storage() === undefined) return;
    started = true;
    load();
  });

  // On a TV, AVPlay draws behind the page: Ver TV must leave the page transparent. On the web the
  // video is part of the page, and what is around it (a phone held upright) keeps the app's color.
  createEffect(() => (document.documentElement.dataset.screen = watching() && platform.name === 'tizen' ? 'tv' : 'startup'));

  const [opening, setOpening] = createSignal<OpeningTimes | null>(null);
  const [zapSamples, setZapSamples] = createSignal<number[]>([]);
  const [selectorFrames, setSelectorFrames] = createSignal<FrameStats | null>(null);
  const onFirstFrame = (frame: FirstFrame) => {
    if (frame.zapping) setZapSamples((all) => [...all, Math.round(frame.firstFrameMs)].slice(-ZAP_SAMPLES));
    else if (opening() === null) {
      setOpening({ totalMs: Math.round(frame.sinceLaunchMs), tuneStartMs: Math.round(frame.sinceLaunchMs - frame.firstFrameMs) });
    }
  };

  const keys = createKeyBus();
  onCleanup(
    platform.listenKeys((press) => {
      // Releases only matter to Ver TV, which tells OK from a held OK (Favoritos).
      if (press.released) return keys.emit(press);
      setLastKey(press);
      if (press.key === 'Blue') return setDiagnostics((open) => !open);
      if (press.key === 'Back' && diagnostics()) return setDiagnostics(false);
      keys.emit(press);
    }),
  );

  return (
    <Switch>
      <Match when={watching()}>
        <TvScreen channels={channels()} resume={resume()} storage={storage() ?? null} keys={keys} onFirstFrame={onFirstFrame} onSelectorFrames={setSelectorFrames}
          favoriteKeys={favoriteKeys()} scope={scope()} onToggleFavorite={toggleFavorite} onScope={changeScope} />
        <Show when={diagnostics()}>
          <Diagnostics
            info={systemInfo}
            lastKey={lastKey()}
            lista={typeof lista() === 'object' ? (lista() as ListaSummary) : null}
            launches={launches()}
            startupMs={startupMs()}
            opening={opening()}
            zapSamples={zapSamples()}
            selectorFrames={selectorFrames()}
          />
        </Show>
      </Match>
      <Match when={lista() === 'loading'}>
        <LoadingScreen />
      </Match>
      <Match when={lista() === 'failed'}>
        <LoadErrorScreen reason={failure()} onRetry={load} />
      </Match>
    </Switch>
  );
}
