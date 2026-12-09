import { platform } from '@platform';
import { batch, createEffect, createSignal, Match, onCleanup, onMount, Show, Switch, untrack } from 'solid-js';
import type { Channel } from '../../domain/playlist/channel';
import { activatePlaylist, activePlaylist, addPlaylist, initialLibrary, previousUrl, readLibrary, removePlaylist, setChannelCount, type Library, type SavedPlaylist } from '../../domain/playlist/library';
import { hiddenKey, hideChannel as hideKey, readHidden, unhideChannel as unhideKey } from '../../domain/playlist/hidden';
import { proposeName } from '../../domain/playlist/name';
import { parsePlaylistUrl } from '../../domain/playlist/playlistUrl';
import { downloadNewPlaylist } from '../playlist/downloadNewPlaylist';
import type { KeyPress, Storage } from '../../platform/types';
import { Diagnostics, type ListaSummary, type OpeningTimes } from '../diagnostics/Diagnostics';
import { recordLaunch } from '../diagnostics/launches';
import { measureStartup } from '../diagnostics/startup';
import { watchFrames } from '../diagnostics/watchFrames';
import { loadPlaylist } from '../playlist/loadPlaylist';
import { yieldThread } from '../playlist/yieldThread';
import { importPlaylistInChunks } from '../../domain/playlist/importPlaylist';
import { InvalidPlaylistError, PlaylistTooLargeError } from '../../domain/playlist/limits';
import { type LoadFailure, LoadErrorScreen, LoadingScreen } from '../startup/StartupScreens';
import { readFavorites, removeListFavorites, toggleFavorite as toggleFavoriteIn, updateCopies, type Favorite } from '../../domain/favorites/favorites';
import { CHILE } from '../../domain/playlist/suggested';
import { ALL_CHANNELS, readZapScope, type ZapScope } from '../../domain/playback/zapScope';
import { createSourceMemory, SOURCE_MEMORY } from '../../domain/playback/sourceMemory';
import { LAST_CHANNEL, readLastChannel, type LastChannel } from '../tv/lastChannel';
import type { FrameStats } from '../selector/ChannelSelector';
import type { ActivateOutcome, AddOutcome } from '../lists/failureMessages';
import type { RefreshReport, RemoveOutcome } from '../lists/listNotices';
import { refreshPlaylist } from '../playlist/refreshPlaylist';
import { TvScreen, type FirstFrame } from '../tv/TvScreen';
import { createKeyBus } from './keyBus';

const ZAP_SAMPLES = 10;
/** The most a Lista load is metered for (ms): a hung download must not keep a frame loop running on the TV. */
const METER_CAP_MS = 10_000;
const FAVORITES = 'favorites';
const PLAYLISTS = 'playlists';
const ACTIVE_PLAYLIST = 'activePlaylist';
// Kept under the old name: older versions saved just 'chile' or 'favorites' here, and readZapScope reads both.
const ZAP_SCOPE = 'activeList';
const noop = () => {};
/** Web only: a browser cannot read most streams (CORS), so the Sources Verteles Chile marks as readable go first. */
const CORS_FIRST = platform.name === 'web';
/** Web served over https only: the page cannot load `http:` streams (mixed content), so those Sources go last. */
const HTTP_LAST = platform.name === 'web' && typeof location !== 'undefined' && location.protocol === 'https:';

/**
 * The app: loads the Lista activa (Chile at first), then Ver TV. Diagnóstico opens on top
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
  // Which Source worked for each Channel; it writes to Storage only when that changes.
  const sourceMemory = createSourceMemory({ save: (record) => void storage()?.set(SOURCE_MEMORY, record).catch(noop) });
  // Favoritos: one for every Lista, in marking order, each with its Lista and a copy of its Channel.
  const [favorites, setFavorites] = createSignal<Favorite[]>([]);
  const [favoritesRead, setFavoritesRead] = createSignal(false);
  // The Alcance del Zapping.
  const [scope, setScope] = createSignal<ZapScope>(ALL_CHANNELS);
  // The Listas the viewer saved and which one is active; without any, the Lista de Chile.
  const [library, setLibrary] = createSignal<Library>(initialLibrary());
  void platform.openStorage().then(
    async (opened) => {
      // The Sources that worked are read with it, so the Channel tuned on opening already tries the right one first.
      void Promise.all([opened.get(LAST_CHANNEL), opened.get(SOURCE_MEMORY).catch(() => undefined)]).then(
        ([stored, remembered]) => {
          sourceMemory.load(remembered);
          setResume(readLastChannel(stored));
        },
        () => setResume(null),
      );
      // The Lista activa decides what to load, so it is read before Storage is announced.
      const [playlists, active] = await Promise.all([opened.get<unknown>(PLAYLISTS), opened.get<unknown>(ACTIVE_PLAYLIST)]).catch(
        () => [undefined, undefined] as const,
      );
      setLibrary(readLibrary({ playlists, active }));
      setStorage(opened);
      // Phase 2 saved only keys, all of the Lista de Chile: they become Favoritos of Chile (readFavorites).
      void opened.get<unknown>(FAVORITES).then(
        async (stored) => {
          // Phase 2 Favoritos have no copy yet: with the Lista's saved copy on the device they get theirs now,
          // so they show at once; without it they wait for the Lista to load (the effect below).
          // The Lista de Chile may have moved to its new url: its id is the one the Favoritos hang from.
          const chileId = library().playlists.find((p) => p.url === CHILE.url)?.id ?? CHILE.url;
          const migrated = readFavorites(stored, chileId);
          const read = migrated.some((favorite) => !favorite.copy) ? await fillFromSaved(opened, migrated) : migrated;
          setFavorites(read);
          if (read !== migrated) void opened.set(FAVORITES, read).catch(noop);
          setFavoritesRead(true);
        },
        noop,
      );
      void opened.get<unknown>(ZAP_SCOPE).then((stored) => setScope(readZapScope(stored)), noop);
      setLaunches(await recordLaunch(opened).catch(() => null));
    },
    () => {
      setStorage(null);
      setResume(null);
      setLaunches(null);
    },
  );
  /** Completes the Favoritos with no copy from the saved copy of their Lista, when the device has it. */
  const fillFromSaved = async (opened: Storage, read: Favorite[]): Promise<Favorite[]> => {
    let filled = read;
    const pending = new Set(read.filter((favorite) => !favorite.copy).map((favorite) => favorite.listId));
    for (const listId of pending) {
      try {
        // A Lista that moved keeps its id; its copy is under its url, or still under the old one.
        const entry = library().playlists.find((p) => p.id === listId);
        const saved =
          (await opened.get<{ text?: unknown }>(`playlist:${entry?.url ?? listId}`)) ??
          (entry && previousUrl(entry) ? await opened.get<{ text?: unknown }>(`playlist:${previousUrl(entry)}`) : undefined);
        if (typeof saved?.text !== 'string') continue;
        const country = entry?.country ?? (listId === CHILE.url ? CHILE.country : undefined);
        const channels = await importPlaylistInChunks(saved.text, { country, corsFirst: CORS_FIRST, httpLast: HTTP_LAST, yieldThread });
        filled = updateCopies(filled, listId, channels);
      } catch {
        // A saved copy that cannot be read: those Favoritos wait for the Lista to load.
      }
    }
    return filled;
  };
  const saveFavorites = (next: Favorite[]) => {
    setFavorites(next);
    void storage()?.set(FAVORITES, next).catch(noop);
  };
  const toggleFavorite = (listId: string, channel: Channel) => saveFavorites(toggleFavoriteIn(favorites(), listId, channel));
  const changeScope = (next: ZapScope) => {
    setScope(next);
    void storage()?.set(ZAP_SCOPE, next).catch(noop);
  };
  const saveLibrary = (next: Library) => {
    setLibrary(next);
    void storage()?.set(PLAYLISTS, next.playlists).catch(noop);
    void storage()?.set(ACTIVE_PLAYLIST, next.activeId).catch(noop);
  };
  const [startupMs, setStartupMs] = createSignal<number | null>(null);
  onMount(() => void measureStartup().then(setStartupMs));

  // The Lista activa: the saved copy at once when there is one, refreshed in the background.
  const [lista, setLista] = createSignal<'loading' | 'failed' | ListaSummary>('loading');
  const [failure, setFailure] = createSignal<LoadFailure>('offline');
  // The Canales ocultos of the Lista activa (Identidades de canal), read with the Lista so it never shows one.
  const [hidden, setHidden] = createSignal<string[]>([]);
  const channels = (): Channel[] | null => {
    const current = lista();
    return typeof current === 'object' ? current.channels : null;
  };
  // Ver TV shows once the Lista is ready, or before it when the last Channel was saved whole.
  const watching = () => !!channels() || !!resume()?.channel;
  // Only the latest load may show its Lista: a switch or an add makes an older one (and its refresh) stale.
  let loadSeq = 0;
  // The load in flight (and its background refresh): replaced, cancelled or deleted, it must never save its copy.
  let loading: AbortController | null = null;
  const supersedeLoad = () => {
    loadSeq++;
    loading?.abort();
    loading = null;
  };
  /**
   * Loads a saved Lista. At startup (`initial`) it owns the screen (loading, or the error with Reintentar);
   * on a switch the Lista on screen stays until the new one is ready, and `false` says it failed.
   */
  const load = (playlist: SavedPlaylist, initial: boolean): Promise<ActivateOutcome> => {
    supersedeLoad();
    const seq = loadSeq;
    const controller = (loading = new AbortController());
    if (initial) setLista('loading');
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
    const summary = (found: Channel[], origin: ListaSummary['origin'], parse: number | null): ListaSummary => ({
      id: playlist.id,
      name: playlist.name,
      channels: found,
      origin,
      parseMs: parse,
      worstFrameMs,
    });
    return loadPlaylist({
      playlist: { ...playlist, previousUrl: previousUrl(playlist) },
      corsFirst: CORS_FIRST, httpLast: HTTP_LAST,
      storage: storage() ?? null,
      fetchText: platform.fetchText,
      signal: controller.signal,
      onParsed: (ms) => {
        parseMs = ms;
        // A second parse is the background refresh's; with a saved copy it is the last one.
        if (++parses > 1) stopMeter();
      },
    }).then(
      async (loaded) => {
        if (loaded.source === 'network') stopMeter();
        if (seq !== loadSeq) return 'superseded';
        const saved = await storage()
          ?.get<unknown>(hiddenKey(playlist.id))
          .then(readHidden, () => [] as string[]);
        if (seq !== loadSeq) return 'superseded';
        batch(() => {
          setHidden(saved ?? []);
          // A switch: the Lista becomes the active one and Zapping goes back to Todos.
          if (library().activeId !== playlist.id) {
            saveLibrary(activatePlaylist(library(), playlist.id));
            changeScope(ALL_CHANNELS);
          }
          saveLibrary(setChannelCount(library(), playlist.id, loaded.channels.length));
          setLista(summary(loaded.channels, loaded.source, loaded.parseMs));
        });
        void loaded.refreshed.then((fresh) => {
          stopMeter();
          if (seq !== loadSeq) return;
          if (fresh) saveLibrary(setChannelCount(library(), playlist.id, fresh.length));
          setLista(fresh ? summary(fresh, 'refreshed', parseMs) : summary(loaded.channels, loaded.source, loaded.parseMs));
        });
        return 'opened';
      },
      (error: unknown) => {
        stopMeter();
        if (seq !== loadSeq) return 'superseded';
        if (!initial) return 'failed';
        setFailure(
          error instanceof PlaylistTooLargeError ? 'too-large' : error instanceof InvalidPlaylistError ? 'invalid' : 'offline',
        );
        setLista('failed');
        return 'failed';
      },
    );
  };
  const retry = () => void load(activePlaylist(library()), true);
  /** Mis Listas: makes a saved Lista the active one. Resolves false when it could not be opened. */
  const activateList = (id: string): Promise<ActivateOutcome> => {
    const playlist = library().playlists.find((p) => p.id === id);
    return playlist ? load(playlist, false) : Promise.resolve('failed');
  };
  /** The viewer closed everything while a Lista was opening: that load must never touch the screen. */
  const cancelActivate = supersedeLoad;
  /** Agregar lista: downloads the URL and, if it is a Lista with Channels, saves it and makes it active. */
  const addList = async (typedUrl: string, typedName: string, signal: AbortSignal): Promise<AddOutcome> => {
    const checked = parsePlaylistUrl(typedUrl, library().playlists.flatMap((p) => [p.id, p.url]));
    if (!checked.ok) return checked;
    const downloaded = await downloadNewPlaylist({ url: checked.url, storage: storage() ?? null, fetchText: platform.fetchText, signal });
    if (!downloaded.ok) return downloaded;
    if (signal.aborted) return { ok: false, reason: 'cancelled' };
    const name = typedName.trim() || proposeName(checked.url) || checked.url;
    const added = addPlaylist(library(), { url: checked.url, name, channels: downloaded.channels.length });
    if (!added.ok) return added;
    supersedeLoad();
    batch(() => {
      saveLibrary(added.library);
      setHidden([]);
      changeScope(ALL_CHANNELS);
      setLista({ id: checked.url, name, channels: downloaded.channels, origin: 'network', parseMs: null, worstFrameMs: null });
    });
    return { ok: true };
  };
  /** Opciones del canal, Ocultar canal: the Channel leaves the Lista activa's views, and stays hidden across launches. */
  const hideChannel = (channel: Channel) => {
    const next = hideKey(hidden(), channel.key);
    setHidden(next);
    void storage()?.set(hiddenKey(activePlaylist(library()).id), next).catch(noop);
  };
  /** Ajustes, Canales ocultos: gives a Channel back; it reappears with its own Número de canal. */
  const showChannel = (channel: Channel) => {
    const next = unhideKey(hidden(), channel.key);
    setHidden(next);
    void storage()?.set(hiddenKey(activePlaylist(library()).id), next).catch(noop);
  };
  // Actualizar in flight, by Lista: deleting that Lista cancels it, so its copy is never saved again.
  const refreshing = new Map<string, AbortController>();
  const inFlight = new Map<string, Promise<RefreshReport>>();
  /** Mis Listas, Actualizar: downloads a saved Lista again; the Lista activa is replaced without moving the Channel on screen. */
  const refreshList = (id: string): Promise<RefreshReport> => {
    // One download per Lista at a time: asking again joins the one running, so deleting the Lista cancels all of it.
    const running = inFlight.get(id);
    if (running) return running;
    const job = runRefresh(id).finally(() => {
      if (inFlight.get(id) === job) inFlight.delete(id);
    });
    inFlight.set(id, job);
    return job;
  };
  const runRefresh = async (id: string): Promise<RefreshReport> => {
    const playlist = library().playlists.find((p) => p.id === id);
    if (!playlist) return { status: 'failed', reason: 'cancelled' };
    const controller = new AbortController();
    refreshing.set(id, controller);
    const result = await refreshPlaylist({ playlist: { ...playlist, previousUrl: previousUrl(playlist) }, corsFirst: CORS_FIRST, httpLast: HTTP_LAST, storage: storage() ?? null, fetchText: platform.fetchText, signal: controller.signal });
    if (refreshing.get(id) === controller) refreshing.delete(id);
    if (result.status !== 'updated') return result;
    batch(() => {
      saveLibrary(setChannelCount(library(), id, result.channels.length));
      const current = lista();
      if (typeof current === 'object' && current.id === id) setLista({ ...current, channels: result.channels, origin: 'refreshed' });
    });
    return { status: 'updated', channels: result.channels.length };
  };
  /**
   * Mis Listas, Eliminar (already confirmed): removes the Lista, its saved copy, its Canales ocultos and its
   * Favoritos. Deleting the Lista activa first opens the first of the others, so the screen never shows a
   * Lista that is gone; if that one cannot be opened, nothing is deleted.
   */
  const removeList = async (id: string): Promise<RemoveOutcome> => {
    const doomed = library().playlists.find((p) => p.id === id);
    const planned = removePlaylist(library(), id);
    if (!doomed || !planned.ok) return { ok: false, reason: planned.ok ? 'unknown' : planned.reason };
    if (planned.wasActive) {
      const next = planned.library.playlists.find((p) => p.id === planned.library.activeId);
      const outcome = next ? await load(next, false) : 'failed';
      if (outcome !== 'opened') return { ok: false, reason: outcome === 'superseded' ? 'superseded' : 'open-failed' };
    }
    refreshing.get(id)?.abort();
    refreshing.delete(id);
    inFlight.delete(id);
    // Read again: opening the next Lista made it the active one.
    const removed = removePlaylist(library(), id);
    if (!removed.ok) return { ok: false, reason: removed.reason };
    const dropped = removeListFavorites(favorites(), id);
    batch(() => {
      saveLibrary(removed.library);
      if (dropped.removed > 0) saveFavorites(dropped.favorites);
      // Favoritos as the Alcance del Zapping with none left would leave Zapping with nowhere to go.
      if (scope().list === 'favorites' && dropped.favorites.length === 0) changeScope(ALL_CHANNELS);
    });
    void storage()?.remove(`playlist:${doomed.url}`).catch(noop);
    // A Lista that moved may still hold its copy under the old url.
    const old = previousUrl(doomed);
    if (old !== undefined) void storage()?.remove(`playlist:${old}`).catch(noop);
    void storage()?.remove(`hidden:${id}`).catch(noop);
    return { ok: true, wasActive: planned.wasActive, favorites: dropped.removed, nowActive: activePlaylist(removed.library).name };
  };
  // A Channel of the Lista that is already a Favorito refreshes its copy (and completes one migrated from phase 2).
  createEffect(() => {
    const current = lista();
    if (!favoritesRead() || typeof current !== 'object') return;
    // Only the loaded Lista re-runs this: marking a star must not.
    const saved = untrack(favorites);
    const next = updateCopies(saved, current.id, current.channels);
    if (next !== saved) saveFavorites(next);
  });
  // Storage first (undefined while opening): the saved copy decides how fast the app can start.
  let started = false;
  createEffect(() => {
    if (started || storage() === undefined) return;
    started = true;
    void load(activePlaylist(library()), true);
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
        <TvScreen channels={channels()} hidden={hidden()} onHideChannel={hideChannel} onShowChannel={showChannel} resume={resume()} sourceMemory={sourceMemory} storage={storage() ?? null} keys={keys} onFirstFrame={onFirstFrame} onSelectorFrames={setSelectorFrames}
          favorites={favorites()} scope={scope()} onToggleFavorite={toggleFavorite} onScope={changeScope}
          library={library()} listId={typeof lista() === 'object' ? (lista() as ListaSummary).id : activePlaylist(library()).id}
          onActivateList={activateList} onCancelActivate={cancelActivate} onAddList={addList} onRefreshList={refreshList} onRemoveList={removeList} />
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
        <LoadErrorScreen reason={failure()} onRetry={retry} />
      </Match>
    </Switch>
  );
}
