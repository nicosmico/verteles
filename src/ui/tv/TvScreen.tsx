import { platform } from "@platform";
import {
  createEffect,
  createMemo,
  createSignal,
  lazy,
  untrack,
  onCleanup,
  onMount,
  Show,
} from "solid-js";
import {
  createTuner,
  type TunerClock,
  type TunerState,
} from "../../domain/playback/tuner";
import { zapIndex } from "../../domain/playback/zap";
import { channelRef, countListFavorites, isFavorite, resolveFavorites, type Favorite } from "../../domain/favorites/favorites";
import { ALL_CHANNELS, scopeChannels, type ZapScope } from "../../domain/playback/zapScope";
import type { Channel } from "../../domain/playlist/channel";
import { activePlaylist, MAX_PLAYLISTS, type Library } from "../../domain/playlist/library";
import { hiddenChannels, visibleChannels } from "../../domain/playlist/hidden";
import { createAddFormModel, type FormView } from "../lists/addFormModel";
import type { CatalogEntry } from "../../domain/playlist/countryCatalog";
import type { CatalogAction, CatalogView } from "../lists/catalogModel";
import { failureMessage, type ActivateOutcome, type AddOutcome } from "../lists/failureMessages";
import { createListsModel, type ListsAction, type ListsView } from "../lists/listsModel";
import { createSettingsModel, type SettingsAction, type SettingsView } from "../lists/settingsModel";
import type { RefreshAll } from "../lists/SettingsViews";
import { refreshNotice, removedNotice, type Notice, type RefreshReport, type RemoveOutcome } from "../lists/listNotices";
import type { RemoteKey } from "../../domain/remote/remoteKey";
import type { Storage, VideoPresentation } from "../../platform/types";
import { createControlsVisibility } from "../input/controlsVisibility";
import {
  initialInputMode,
  inputMode,
  type InputEvent,
} from "../input/inputMode";
import { createExitGuard } from "../shell/exitGuard";
import type { KeyBus } from "../shell/keyBus";
import {
  ChannelSelector,
  TOUCH_ROWS,
  TV_ROWS,
  type FrameStats,
  type PointerActions,
} from "../selector/ChannelSelector";
import { PhoneChannelList } from "../selector/PhoneChannelList";
import type { SheetRequest } from "../phone/PhoneSheets";
import {
  createSelectorModel,
  type ChannelOption,
  type SelectorAction,
  type SelectorView,
} from "../selector/selectorModel";
import { createLongPress } from "../input/longPress";
import { consumeHeld } from "../input/rowHold";
import { createNumberEntry } from "../remote/numberEntry";
import { ChannelBanner } from "./ChannelBanner";
import { NumberPanel } from "./NumberPanel";
import { createBannerVisibility } from "./bannerVisibility";
import { LAST_CHANNEL, type LastChannel } from "./lastChannel";
import { Controls, PortraitListBar } from "./Controls";
import { formatKey, formatLabel, formatOf, nextFormat, readFormats, withFormat, type FormatMap, type ImageFormat } from "../../domain/picture/imageFormat";
import { SoundPill } from "./SoundPill";
import { KeyCap } from "../keycap/KeyCap";
import { UpDownArrows } from "./icons";
import styles from "./TvScreen.module.css";

// Mis Listas and Agregar lista load when the Selector opens, not with the first screen.
const loadListsViews = () => import("../lists/ListsViews");
const MyPlaylists = lazy(() => loadListsViews().then((m) => ({ default: m.MyPlaylists })));
const Settings = lazy(() => loadListsViews().then((m) => ({ default: m.Settings })));
const AddPlaylist = lazy(() => loadListsViews().then((m) => ({ default: m.AddPlaylist })));
// Listas sugeridas por país (the country codes, their model and their panel) load when the viewer opens it.
const loadCatalog = () => import("../lists/catalog");
const Catalog = lazy(() => loadCatalog().then((m) => ({ default: m.Catalog })));
type CatalogModule = Awaited<ReturnType<typeof loadCatalog>>;
// The phone's bottom sheets (Listas, Opciones del canal) are for fingers: the Tizen build leaves them out, and the web
// build loads them on the first touch of what opens them.
const loadSheets = () => import("../phone/PhoneSheets");
const PhoneSheets = __POINTER_UI__ ? lazy(loadSheets) : () => null;

const SOURCE_TIMEOUT_MS = 8000;
const BANNER_MS = 4000;
const EXIT_WINDOW_MS = 2000;
const CONTROLS_IDLE_MS = 3000;
/** Holding OK this long marks a Favorito (mantener OK). */
const HOLD_MS = 800;
const NOTICE_MS = 2000;
/** A Número de canal is typed once this long passes after its last digit. */
const NUMBER_PAUSE_MS = 1500;
/** A touch that moves less than this (CSS px) is a tap; a longer drag over the video does nothing. */
const TAP_SLOP_PX = 12;

const clock: TunerClock = {
  now: () => performance.now(),
  setTimer: (run, ms) => {
    const timer = setTimeout(run, ms);
    return () => clearTimeout(timer);
  },
};

export interface FirstFrame {
  /** Tuning to first frame. */
  firstFrameMs: number;
  /** Navigation start to first frame. */
  sinceLaunchMs: number;
  /** Whether the viewer chose this Channel (Zapping), rather than the app on opening. */
  zapping: boolean;
}

interface Props {
  /** The Lista importada's Channels; null while it is still loading. */
  channels: Channel[] | null;
  /** Identidades de canal of the Canales ocultos of the Lista activa. */
  hidden: string[];
  /** Opciones del canal, Ocultar canal: hides a Channel of the Lista activa. */
  onHideChannel(channel: Channel): void;
  /** Ajustes, Canales ocultos: gives a Channel of the Lista activa back. */
  onShowChannel(channel: Channel): void;
  /** The Favoritos of every Lista, in marking order, each with its copy of the Channel. */
  favorites: Favorite[];
  /** Alcance del Zapping: what CH± and Anterior/Siguiente walk. */
  scope: ZapScope;
  /** Marks or unmarks a Channel of a Lista (the Lista's id and the Channel). */
  onToggleFavorite(listId: string, channel: Channel): void;
  onScope(scope: ZapScope): void;
  /** The saved Listas and which is active: Mis Listas shows them. */
  library: Library;
  /** The Lista whose Channels `channels` are: when it changes, Channel 1 of the new one is tuned. */
  listId: string;
  /** Mis Listas: makes a Lista the active one; resolves false when it could not be opened. */
  onActivateList(id: string): Promise<ActivateOutcome>;
  /** Everything closed while a Lista was opening: it must not switch afterwards. */
  onCancelActivate(): void;
  /** Agregar por URL / Explorar listas: downloads and saves a Lista, which becomes the active one. */
  onAddList(url: string, name: string, signal: AbortSignal): Promise<AddOutcome>;
  /** Mis Listas, Actualizar: downloads a saved Lista again. */
  onRefreshList(id: string): Promise<RefreshReport>;
  /** Mis Listas, Eliminar (confirmed): deletes a Lista with its copy and Favoritos. */
  onRemoveList(id: string): Promise<RemoveOutcome>;
  /** The last Channel watched: undefined while Storage is being read, null when there is none. */
  resume: LastChannel | null | undefined;
  /** Null when the platform cannot persist. */
  storage: Storage | null;
  keys: KeyBus;
  onFirstFrame?(frame: FirstFrame): void;
  /** Frame rate while the Selector de canales is open, for Diagnóstico. */
  onSelectorFrames?(stats: FrameStats): void;
}

/**
 * Ver TV: the Channel full screen, Zapping, and the Banner de canal. Opens on
 * the last Channel watched, or Channel 1. It adapts to how it is being used
 * (ADR-0012): remote and keyboard get key help, a mouse gets a bar of controls,
 * a finger taps the video for them.
 */
export function TvScreen(props: Props) {
  let container!: HTMLDivElement;
  const [state, setState] = createSignal<TunerState | null>(null);
  const [bannerVisible, setBannerVisible] = createSignal(true);
  const [exitPrompt, setExitPrompt] = createSignal(false);
  // Sound: blocked by the browser's autoplay policy (the pill asks for a tap), or muted by the viewer (the bar's button).
  const [soundBlocked, setSoundBlocked] = createSignal(false);
  const [viewerMuted, setViewerMuted] = createSignal(false);
  // Full screen and Ventana flotante of the video: what the player declares, and where the video is now.
  const [presentation, setPresentation] =
    createSignal<VideoPresentation | null>(null);
  const [fullscreenActive, setFullscreenActive] = createSignal(false);
  const [floating, setFloating] = createSignal(false);
  let setPlayerMuted: (muted: boolean) => void = () => {};
  const setMuted = (muted: boolean) => {
    setViewerMuted(muted);
    setPlayerMuted(muted);
  };
  const banner = createBannerVisibility({
    clock,
    durationMs: BANNER_MS,
    onChange: setBannerVisible,
  });
  // Zapping walks the Alcance del Zapping: the whole Lista, a Grupo (Lista numbers) or the Favoritos numbered from 1.
  // The Favoritos come from every Lista and play from their copy, so they work before the Lista loads.
  const listName = (id: string) =>
    props.library.playlists.find((p) => p.id === id)?.name ?? "";
  const favorites = createMemo(() => resolveFavorites(props.favorites, listName));
  // What the viewer sees of the Lista: without its Canales ocultos, whose Números de canal stay (gaps).
  const shown = createMemo(() => (props.channels ? visibleChannels(props.channels, props.hidden) : null));
  const zapList = createMemo(() =>
    props.scope.list === "favorites"
      ? favorites()
      : shown()
        ? scopeChannels(props.scope, shown() as Channel[], favorites())
        : null,
  );
  /** Which Lista a Channel is of: a Favorito says so, any other is of the Lista activa. */
  const listOf = (channel: Channel) => channel.listId ?? props.listId;
  const refOf = (channel: Channel) => channelRef(listOf(channel), channel.key);
  const isFavoriteChannel = (channel: Channel) =>
    isFavorite(props.favorites, listOf(channel), channel.key);
  // The Channel on screen and its Lista; it changes only when the Channel does, not with its state.
  const currentChannel = createMemo(
    () => {
      const on = state()?.channel;
      return on ? { key: on.key, listId: listOf(on) } : null;
    },
    null,
    { equals: (a, b) => a?.key === b?.key && a?.listId === b?.listId },
  );
  const currentRef = () => {
    const on = currentChannel();
    return on ? channelRef(on.listId, on.key) : null;
  };
  // Position of the current Channel in the Lista activa, once both are known.
  let index = 0;
  // True while the Channel on screen is not in the Zapping list: `index` is then where the next Channel would be.
  let detached = false;
  let current: Channel | null = null;
  let tune: (channel: Channel) => void = () => {};
  // Set by the first Zapping, so a slow startup never overrides the viewer's choice.
  let tunedByViewer = false;

  // Formato de imagen: saved per Lista (`format:<id>`, by Identidad de canal) and read once per Lista, when
  // one of its Channels is first tuned. It is applied before tuning, so the first frame already has it.
  const [formats, setFormats] = createSignal<Record<string, FormatMap>>({});
  let setPlayerFormat: (format: ImageFormat) => void = () => {};
  const formatOfChannel = (channel: Channel) => formatOf(formats()[listOf(channel)], channel.key);
  const loadFormats = async (listId: string) => {
    const storage = props.storage;
    // Storage still opening (or none): nothing is known yet, so nothing is remembered as "no formats".
    if (formats()[listId] || !storage) return;
    const saved = await storage.get<unknown>(formatKey(listId)).then(readFormats, () => ({}) as FormatMap);
    setFormats((all) => (all[listId] ? all : { ...all, [listId]: saved }));
  };
  const isOnScreen = (channel: Channel) => !!current && current.key === channel.key && listOf(current) === listOf(channel);
  const showFormat = (channel: Channel) => {
    if (!formats()[listOf(channel)]) {
      setPlayerFormat("original");
      void loadFormats(listOf(channel)).then(() => isOnScreen(channel) && setPlayerFormat(formatOfChannel(channel)));
    } else setPlayerFormat(formatOfChannel(channel));
  };
  /** Opciones del canal / green key: Original → Estirar → Zoom for a Channel; the one on screen changes at once. */
  const cycleFormat = (channel: Channel) =>
    void loadFormats(listOf(channel)).then(() => {
      const listId = listOf(channel);
      const next = nextFormat(formatOfChannel(channel));
      const map = withFormat(formats()[listId] ?? {}, channel.key, next);
      setFormats((all) => ({ ...all, [listId]: map }));
      void (Object.keys(map).length > 0 ? props.storage?.set(formatKey(listId), map) : props.storage?.remove(formatKey(listId)))?.catch(() => {});
      if (isOnScreen(channel)) setPlayerFormat(next);
      showNotice(`Formato: ${formatLabel(next)}`);
    });
  // Storage opened after the first Channel was tuned: its saved format arrives now.
  createEffect(() => {
    const channel = props.storage && current;
    if (channel) untrack(() => showFormat(channel));
  });

  const tuneChannel = (channel: Channel) => {
    current = channel;
    showFormat(channel);
    tune(channel);
    banner.show();
    // Saved whole, so the next launch can tune it before the Lista loads.
    void props.storage?.set(LAST_CHANNEL, channel).catch(() => {});
  };
  const tuneAt = (next: number) => {
    const channel = zapList()?.[next];
    if (!channel) return;
    index = next;
    detached = false;
    tuneChannel(channel);
  };
  const zap = (step: 1 | -1) => {
    // Until the Lista arrives there is nowhere to zap to.
    const list = zapList();
    if (!list || list.length === 0) return;
    tunedByViewer = true;
    if (!detached) return tuneAt(zapIndex({ count: list.length, from: index, step }));
    // Off the list, Zapping goes to where the Channel was (removed Favorito) or starts from the beginning.
    tuneAt(step === 1 ? (index >= list.length ? 0 : index) : (index - 1 + list.length) % list.length);
  };

  onMount(() => {
    const player = platform.createPlayer(container);
    onCleanup(() => player.destroy());
    onCleanup(player.onSoundBlockedChange(setSoundBlocked));
    // Back from Home with playback released: tune again, so the Banner shows Conectando… until the video is live.
    const stopReturn = player.onReturn?.(() => current && tuner.tune(current));
    if (stopReturn) onCleanup(stopReturn);
    setPlayerMuted = (muted) => player.setMuted(muted);
    setPlayerFormat = (format) => player.setFormat(format);
    if (player.presentation) {
      setPresentation(player.presentation);
      onCleanup(
        player.presentation.onChange((now) => {
          setFullscreenActive(now.fullscreen);
          setFloating(now.pictureInPicture);
        }),
      );
    }
    const tuner = createTuner({
      player,
      clock,
      sourceTimeoutMs: SOURCE_TIMEOUT_MS,
      onChange(next) {
        setState(next);
        // While connecting, buffering, signal lost or unavailable, the Banner is the only thing on screen worth reading.
        banner.hold(next.status !== "playing");
        if (next.status === "playing" && next.firstFrameMs !== null) {
          props.onFirstFrame?.({
            firstFrameMs: next.firstFrameMs,
            sinceLaunchMs: clock.now(),
            zapping: tunedByViewer,
          });
        }
      },
    });
    tune = (channel) => tuner.tune(channel);

    // Opening: the last Channel saved whole tunes at once, before the Lista; one saved by an older
    // version (just its key) waits for the Lista; with none, Channel 1.
    createEffect(() => {
      const { resume } = props;
      const whole = props.channels;
      if (current || tunedByViewer) return;
      if (resume?.channel) return tuneChannel(resume.channel);
      if (resume === undefined || !whole) return;
      const last = resume
        ? whole.findIndex((channel) => channel.key === resume.key)
        : -1;
      const first = last >= 0 ? whole[last] : shown()?.[0];
      if (!first) return;
      tuneChannel(first);
      untrack(locate);
    });
  });

  // When the Lista arrives (or is refreshed), Zapping continues from the Channel on screen.
  // If it is no longer in the Zapping list, it stays on screen: a removed Favorito keeps its place (the next
  // CH+ goes to the Channel that took it); a Channel from outside the scope starts from the beginning.
  let locatedIn: ZapScope | null = null;
  const locate = () => {
    const channels = zapList();
    const on = current;
    const scope = props.scope;
    if (!channels || !on) return;
    const found = channels.findIndex((channel) => refOf(channel) === refOf(on));
    const sameScope = locatedIn === scope && !detached;
    locatedIn = scope;
    detached = found < 0;
    index = found >= 0 ? found : sameScope ? Math.min(index, channels.length) : 0;
  };
  createEffect(locate);

  // Choosing or adding a Lista changes the Lista activa: its Channel 1 plays at once.
  let shownList = props.listId;
  createEffect(() => {
    const id = props.listId;
    const first = shown()?.[0];
    if (id === shownList) return;
    shownList = id;
    if (!first) return;
    tunedByViewer = true;
    index = 0;
    detached = false;
    tuneChannel(first);
  });

  const exitGuard = createExitGuard({ windowMs: EXIT_WINDOW_MS });
  let hidePrompt: ReturnType<typeof setTimeout> | undefined;
  const onBack = () => {
    if (exitGuard.pressBack(performance.now()) === "exit")
      return platform.exit();
    setExitPrompt(true);
    clearTimeout(hidePrompt);
    hidePrompt = setTimeout(() => setExitPrompt(false), EXIT_WINDOW_MS);
  };
  onCleanup(() => clearTimeout(hidePrompt));

  // How it is being used: decided by the last event (the pure rule is in input/inputMode.ts).
  const [mode, setMode] = createSignal(
    initialInputMode({
      platform: platform.name,
      coarsePointer:
        __POINTER_UI__ && platform.pointerInput && window.matchMedia("(pointer: coarse)").matches,
    }),
  );
  const [controlsVisible, setControlsVisible] = createSignal(false);
  const controls = createControlsVisibility({
    clock,
    idleMs: CONTROLS_IDLE_MS,
    onChange: (visible) => {
      setControlsVisible(visible);
      // In full screen only the video stays: the Banner comes and goes with the controls.
      if (fullscreenActive()) visible ? banner.show() : banner.hide();
    },
  });
  const noteInput = (event: InputEvent) =>
    setMode(inputMode(event, platform.name));
  onCleanup(() => controls.hide());

  // A TV's remote may also move a pointer (air-mouse): only where the platform takes pointer input do we listen.
  if (__POINTER_UI__ && platform.pointerInput) {
    let lastX = NaN;
    let lastY = NaN;
    const onPointerMove = (event: PointerEvent) => {
      // Touch has its own events. A repeated position is the browser re-running hover after a layout change.
      if (
        event.pointerType !== "mouse" ||
        (event.clientX === lastX && event.clientY === lastY)
      )
        return;
      lastX = event.clientX;
      lastY = event.clientY;
      noteInput("pointer-move");
      controls.show();
      // Movement keeps the controls up, so it keeps the Banner up too.
      if (fullscreenActive()) banner.show();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse") return;
      noteInput("touch");
      // Pressing a control button restarts the wait, as moving the mouse over the bar does.
      if (
        controls.isVisible() &&
        (event.target as Element).closest("[data-testid=controls]")
      ) {
        controls.show();
        if (fullscreenActive()) banner.show();
      }
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    onCleanup(() => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
    });
  }

  // Taps over the video (a drag does nothing). Only the coordinates of the touch are read, never layout.
  let touchStart: { id: number; x: number; y: number } | null = null;
  const onVideoDown = (event: PointerEvent) => {
    if (event.pointerType !== "mouse")
      touchStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };
  const onVideoUp = (event: PointerEvent) => {
    // The video beside an open Selector is outside it: a click there closes it.
    if (event.pointerType === "mouse")
      return event.button === 0 && selector ? closeSelector() : undefined;
    if (!touchStart || touchStart.id !== event.pointerId) return;
    const drag = {
      dx: event.clientX - touchStart.x,
      dy: event.clientY - touchStart.y,
    };
    touchStart = null;
    if (Math.abs(drag.dx) < TAP_SLOP_PX && Math.abs(drag.dy) < TAP_SLOP_PX) {
      if (selector) closeSelector();
      else controls.toggle();
    }
  };

  // Selector de canales: OK opens it on the current Channel; while open, it takes the keys.
  let selector: ReturnType<typeof createSelectorModel> | null = null;
  const [selectorView, setSelectorView] = createSignal<SelectorView | null>(
    null,
  );
  // A finger needs taller rows than the remote does; fixed while the Selector is open.
  const [rowSize, setRowSize] = createSignal(TV_ROWS);
  const buildSelector = () => {
    if (!props.channels) return;
    const size = rowSize();
    selector = createSelectorModel({
      channels: shown() ?? props.channels,
      favorites: favorites(),
      scope: props.scope,
      currentKey: current?.key ?? null,
      listId: props.listId,
      currentList: current ? listOf(current) : undefined,
      visibleRows: size.visibleRows,
    });
    setSelectorView(selector.view());
  };
  const openSelector = () => {
    if (!props.channels) return;
    void loadListsViews();
    setRowSize(mode() === "touch" ? TOUCH_ROWS : TV_ROWS);
    buildSelector();
  };
  const closeSelector = () => {
    selector = null;
    setSelectorView(null);
    adding?.abort();
    adding = null;
    // Back during the opening phase of a delete (the next Lista loading) cancels it: nothing is deleted.
    if (opening() || working()?.what === "remove") props.onCancelActivate();
    form = null;
    catalog = null;
    setCatalogAdding(null);
    listsModel = null;
    settingsModel = null;
    setPanel(null);
    setOpening(null);
    setWorking(null);
    setListsNotice(null);
  };
  // Back from anywhere closes everything; Channel changes rebuild the Selector on the new Lista.
  const reopenSelector = () => {
    closeSelector();
    openSelector();
  };

  // A phone held upright has no panel: Listas and Opciones del canal open as bottom sheets.
  const [sheet, setSheet] = createSignal<SheetRequest | null>(null);
  const openSheet = (request: SheetRequest) => {
    if (__POINTER_UI__) setSheet(request);
  };
  onMount(() => {
    // Once the first screen is up, the sheets are fetched, so the first tap on LISTA ▾ does not wait.
    if (!__POINTER_UI__) return;
    const timer = setTimeout(() => void loadSheets(), 3000);
    onCleanup(() => clearTimeout(timer));
  });

  // Mis Listas and Agregar lista take the whole panel (the Selector's model stays behind, for ◀).
  const [panel, setPanel] = createSignal<"lists" | "add" | "catalog" | "settings" | null>(null);
  let listsModel: ReturnType<typeof createListsModel> | null = null;
  let settingsModel: ReturnType<typeof createSettingsModel> | null = null;
  const [listsView, setListsView] = createSignal<ListsView | null>(null);
  const [opening, setOpening] = createSignal<string | null>(null);
  const [listsProblem, setListsProblem] = createSignal<string | null>(null);
  // A Lista being updated or deleted (its row says so), and what Mis Listas tells once that ends.
  const [working, setWorking] = createSignal<{ id: string; what: "refresh" | "remove" } | null>(null);
  const [listsNotice, setListsNotice] = createSignal<Notice | null>(null);
  let form: ReturnType<typeof createAddFormModel> | null = null;
  const [formView, setFormView] = createSignal<FormView | null>(null);
  let adding: AbortController | null = null;
  // Listas sugeridas por país: its model, the countries it lists, the one being downloaded and why one failed.
  let catalogModule: CatalogModule | null = null;
  let catalog: ReturnType<CatalogModule["createCatalogModel"]> | null = null;
  const [catalogEntries, setCatalogEntries] = createSignal<readonly CatalogEntry[]>([]);
  const [catalogView, setCatalogView] = createSignal<CatalogView | null>(null);
  const [catalogAdding, setCatalogAdding] = createSignal<string | null>(null);
  const [catalogMessage, setCatalogMessage] = createSignal<string | null>(null);
  const canAddList = () => props.library.playlists.length < MAX_PLAYLISTS;

  const openLists = (focusId?: string) => {
    clearNotice();
    listsModel = createListsModel({
      playlists: props.library.playlists,
      activeId: props.library.activeId,
      canAdd: canAddList(),
      focusId,
    });
    setListsProblem(null);
    setListsNotice(null);
    setListsView(listsModel.view());
    setPanel("lists");
  };
  const openAdd = () => {
    // On a computer OK in a field goes on to the next; on the TV it is left to the field (it opens the TV's keyboard).
    form = createAddFormModel({ enterAdvances: platform.name === "web" });
    setFormView(form.view());
    setPanel("add");
  };
  const refreshForm = () => form && setFormView(form.view());
  const activateList = (id: string) => {
    if (opening() || working()) return;
    // The Lista already active: nothing to switch, back to the Selector with the video as it was.
    if (id === props.library.activeId) return setPanel(null);
    setOpening(id);
    setListsProblem(null);
    void props.onActivateList(id).then((outcome) => {
      // Closed or replaced meanwhile: nothing to show.
      if (!selector || opening() !== id || outcome === "superseded") return;
      setOpening(null);
      if (outcome === "opened") reopenSelector();
      else setListsProblem("No se pudo abrir la lista");
    });
  };
  const refreshList = (id: string) => {
    const job = { id, what: "refresh" as const };
    setWorking(job);
    setListsNotice(null);
    void props.onRefreshList(id).then((result) => {
      // Closed meanwhile: the Lista was still updated, there is just nobody to tell.
      if (working() !== job) return;
      setWorking(null);
      // The Lista on screen changed: the effect on `shown` gives the Selector its new Channels, keeping the focus.
      const notice = refreshNotice(result);
      if (notice) setListsNotice(notice);
    });
  };
  const removeList = (id: string) => {
    const job = { id, what: "remove" as const };
    const name = props.library.playlists.find((p) => p.id === id)?.name ?? "";
    const at = props.library.playlists.findIndex((p) => p.id === id);
    // The Channel on screen is of this Lista (a Favorito of it, or one of the Lista activa).
    const playingDoomed = !!current && listOf(current) === id;
    setWorking(job);
    setListsNotice(null);
    void props.onRemoveList(id).then((outcome) => {
      if (working() !== job) return;
      setWorking(null);
      if (!outcome.ok) {
        if (outcome.reason === "superseded") return;
        setListsNotice({
          tone: "error",
          text:
            outcome.reason === "open-failed"
              ? "No se pudo abrir la lista que quedaría activa. No se eliminó nada."
              : "No se pudo eliminar la lista.",
        });
        return;
      }
      // The Lista activa's Channel 1 took over and was saved; otherwise the Channel on screen has no Lista to resume in.
      if (playingDoomed && !outcome.wasActive) void props.storage?.remove(LAST_CHANNEL).catch(() => {});
      // The Lista that took over (or the one that was next to the deleted one) gets the focus.
      const { playlists, activeId } = props.library;
      const near = playlists[Math.min(at, playlists.length - 1)]?.id;
      if (outcome.wasActive && selector) buildSelector();
      // The viewer went elsewhere meanwhile (Agregar lista, say): leave them there.
      if (panel() !== "lists") return;
      openLists(outcome.wasActive ? activeId : near);
      setListsNotice(removedNotice(name, outcome));
    });
  };
  const doListsAction = (action: ListsAction | undefined) => {
    if (action === "close") return closeSelector();
    if (action === "back") return setPanel(null);
    if (action === "explore") return void openCatalog();
    if (action === "url") return openAdd();
    if (typeof action === "object") {
      if ("activate" in action) return activateList(action.activate);
      if ("refresh" in action) refreshList(action.refresh);
      else removeList(action.remove);
    }
    if (listsModel) setListsView(listsModel.view());
  };
  // Ajustes: Canales ocultos (of the Lista activa), Actualizar listas ahora and Acerca de, over the whole panel.
  const [settingsView, setSettingsView] = createSignal<SettingsView | null>(null);
  const [refreshAll, setRefreshAll] = createSignal<RefreshAll>({ running: null, results: [] });
  const hiddenNow = () => (props.channels ? hiddenChannels(props.channels, props.hidden) : []);
  const openSettings = () => {
    clearNotice();
    settingsModel = createSettingsModel({ hidden: hiddenNow(), visibleRows: rowSize().visibleRows });
    // What the last Actualizar said is old news; one still running keeps showing its progress.
    if (!refreshAll().running) setRefreshAll({ running: null, results: [] });
    setSettingsView(settingsModel.view());
    setPanel("settings");
  };
  // Actualizar listas ahora: one Lista after another, so the TV never downloads two at once. The keys stay
  // free, and a failure leaves that Lista's copy as it was (refreshPlaylist).
  const refreshEverything = async () => {
    if (refreshAll().running) return;
    const lists = [...props.library.playlists];
    setRefreshAll({ running: { done: 0, total: lists.length }, results: [] });
    for (const [done, list] of lists.entries()) {
      const result = await props.onRefreshList(list.id);
      // A cancelled refresh has nothing to report.
      const notice = refreshNotice(result);
      setRefreshAll((state) => ({
        running: { done: done + 1, total: lists.length },
        results: notice ? [...state.results, { name: list.name, notice }] : state.results,
      }));
    }
    setRefreshAll((state) => ({ ...state, running: null }));
  };
  const doSettingsAction = (action: SettingsAction | undefined) => {
    if (action === "close") return closeSelector();
    if (action === "back") return setPanel(null);
    if (action === "refresh") void refreshEverything();
    else if (typeof action === "object") props.onShowChannel(action.unhide);
    if (settingsModel) setSettingsView(settingsModel.view());
  };
  // A Channel given back (or a Lista refreshed) while Ajustes is open: the view lists what is hidden now.
  createEffect(() => {
    const next = hiddenNow();
    if (!settingsModel) return;
    settingsModel.setHidden(next);
    setSettingsView(settingsModel.view());
  });
  const cancelAdd = () => {
    adding?.abort();
    adding = null;
    form = null;
    setPanel("lists");
  };
  const submitAdd = async () => {
    const current = form;
    if (!current) return;
    const { url, name } = current.view();
    current.start();
    refreshForm();
    const controller = new AbortController();
    adding = controller;
    const outcome = await props.onAddList(url, name, controller.signal);
    // Cancelled, or everything closed, meanwhile.
    if (adding !== controller) return;
    adding = null;
    if (outcome.ok) return reopenSelector();
    current.fail(failureMessage(outcome.reason));
    refreshForm();
  };
  let openingCatalog = false;
  const openCatalog = async () => {
    if (openingCatalog) return;
    openingCatalog = true;
    try {
      await openCatalogNow();
    } finally {
      openingCatalog = false;
    }
  };
  const openCatalogNow = async () => {
    const loaded = await loadCatalog();
    catalogModule = loaded;
    // Closed (or left) while the module was loading.
    if (panel() !== "lists") return;
    const entries = loaded.buildCatalog({
      addedUrls: props.library.playlists.map((p) => p.url),
      existingNames: props.library.playlists.map((p) => p.name),
      language: typeof navigator === "undefined" ? undefined : navigator.language,
    });
    catalog = loaded.createCatalogModel({ entries, visibleRows: rowSize().visibleRows });
    setCatalogEntries(entries);
    setCatalogView(catalog.view());
    setCatalogMessage(null);
    setCatalogAdding(null);
    setPanel("catalog");
  };
  // ◀ in the catalog: one step back to Mis Listas (a download in progress is cancelled).
  const leaveCatalog = () => {
    adding?.abort();
    adding = null;
    catalog = null;
    setCatalogAdding(null);
    setPanel("lists");
  };
  const addCountry = async (entry: CatalogEntry) => {
    if (adding) return;
    const controller = new AbortController();
    adding = controller;
    setCatalogMessage(null);
    setCatalogAdding(entry.code);
    const outcome = await props.onAddList(entry.url, entry.saveName, controller.signal);
    // Cancelled, or everything closed, meanwhile.
    if (adding !== controller) return;
    adding = null;
    setCatalogAdding(null);
    if (outcome.ok) return reopenSelector();
    setCatalogMessage(catalogModule?.catalogProblem(outcome.reason) ?? null);
  };
  const doCatalogAction = (action: CatalogAction | undefined) => {
    if (action === "close") return closeSelector();
    if (action === "back") return leaveCatalog();
    if (typeof action === "object") void addCountry(action.pick);
    if (catalog) setCatalogView(catalog.view());
  };
  const pressInCatalog = (key: RemoteKey) => {
    // A country downloading: only Back and ◀ do anything (both cancel it).
    if (catalogAdding() && key !== "Back" && key !== "Left") return;
    if (catalogMessage()) setCatalogMessage(null);
    doCatalogAction(catalog?.press(key));
  };
  const pressInAdd = (key: RemoteKey) => {
    const action = form?.press(key);
    if (action === "cancel") return cancelAdd();
    if (action === "submit") void submitAdd();
    refreshForm();
  };
  /** The viewer chose a Channel from a list: the Grupo it was listed in becomes the Alcance del Zapping. */
  const tuneFromList = (action: Extract<SelectorAction, { tune: Channel }>) => {
    tunedByViewer = true;
    props.onScope(action.scope);
    const at =
      zapList()?.findIndex((channel) => refOf(channel) === refOf(action.tune)) ?? -1;
    if (at >= 0) tuneAt(at);
  };
  const pressInSelector = (key: RemoteKey) => {
    const action = selector?.press(key);
    if (action === "close") return closeSelector();
    if (action === "lists") return openLists();
    if (action === "settings") return openSettings();
    if (typeof action === "object" && "option" in action) chooseOption(action);
    else if (typeof action === "object") {
      closeSelector();
      return tuneFromList(action);
    }
    if (selector) setSelectorView(selector.view());
  };
  const pressInPanel = (key: RemoteKey) => {
    if (panel() === "add") return pressInAdd(key);
    if (panel() === "catalog") return pressInCatalog(key);
    if (panel() === "settings") return doSettingsAction(settingsModel?.press(key, !!refreshAll().running));
    if (panel() === "lists") {
      // What the last Actualizar or Eliminar said goes away with the next key.
      if (listsNotice()) setListsNotice(null);
      return doListsAction(listsModel?.press(key, !!opening() || !!working()));
    }
    pressInSelector(key);
  };
  // Pointer and touch act on the Selector's model like a key does, then redraw it.
  const withSelector = (act: (model: NonNullable<typeof selector>) => void) => {
    if (!selector) return;
    act(selector);
    setSelectorView(selector.view());
  };
  const pointerActions: PointerActions | null = __POINTER_UI__ && platform.pointerInput
    ? {
        isFavorite: isFavoriteChannel,
        onPickGroup(index) {
          const picked = selector?.selectGroup(index);
          if (picked === "lists") return openLists();
          if (picked === "settings") return openSettings();
          if (selector) setSelectorView(selector.view());
        },
        onPickRow(index) {
          // The tap that ends a long press (Opciones del canal) is not a choice.
          if (consumeHeld()) return;
          const action = selector?.tuneRow(index);
          if (typeof action !== "object" || !("tune" in action)) return;
          closeSelector();
          tuneFromList(action);
        },
        onHoverRow(index) {
          const view = selector?.view();
          if (view && (view.column !== "channels" || view.focused !== index))
            withSelector((model) => model.focusRow(index));
        },
        onScrollRows: (rows) =>
          withSelector((model) => model.scrollTo(model.view().first + rows)),
        onToggleFavorite: (channel) => toggleFavorite(channel),
        onOpenOptions: (index) => withSelector((model) => model.openMenuAt(index)),
        onCloseOptions: () => withSelector((model) => model.closeMenu()),
        onPickOption(index) {
          const action = selector?.pickOption(index);
          if (typeof action === "object" && "option" in action) chooseOption(action);
          if (selector) setSelectorView(selector.view());
        },
        onClose: closeSelector,
      }
    : null;
  // A Favorito marked or unmarked while the Selector is open shows up in it at once.
  createEffect(() => {
    const next = favorites();
    if (!selector) return;
    selector.setFavorites(next);
    setSelectorView(selector.view());
  });

  // Mantener OK marks the focused (or watched) Channel as Favorito; a short OK opens the Selector or tunes.
  const [favoriteNotice, setFavoriteNotice] = createSignal<string | null>(null);
  let hideNotice: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(hideNotice));
  const clearNotice = () => {
    clearTimeout(hideNotice);
    setFavoriteNotice(null);
  };
  const showNotice = (text: string) => {
    setFavoriteNotice(text);
    clearTimeout(hideNotice);
    hideNotice = setTimeout(() => setFavoriteNotice(null), NOTICE_MS);
  };
  const toggleFavorite = (channel: Channel) => {
    // Its Lista was deleted while it was on screen: marking it would leave a Favorito with no Lista.
    if (!props.library.playlists.some((p) => p.id === listOf(channel))) return;
    showNotice(
      isFavoriteChannel(channel)
        ? "Quitado de Favoritos"
        : "★ Agregado a Favoritos",
    );
    props.onToggleFavorite(listOf(channel), channel);
  };
  // Opciones del canal: what the viewer chose for a Channel. Hiding does not cut the Channel on screen; the
  // next Zapping goes on from where it was (the Selector is rebuilt by the effect on `shown`).
  const chooseOption = ({ option, channel }: { option: ChannelOption; channel: Channel }) => {
    if (option === "favorite") return toggleFavorite(channel);
    if (option === "format") return cycleFormat(channel);
    props.onHideChannel(channel);
    showNotice("Canal oculto · Recupéralo en Ajustes");
  };
  // Hiding the last visible Channel of the Grupo being zapped would leave CH± with nothing: back to the whole Lista.
  createEffect(() => {
    const scope = props.scope;
    if (scope.list === "chile" && scope.group !== null && shown() && zapList()?.length === 0) props.onScope(ALL_CHANNELS);
  });
  // Hidden or given back while the Selector is open: it shows the Lista as it is now.
  createEffect(() => {
    const next = shown();
    if (!selector || !next) return;
    selector.setChannels(next);
    setSelectorView(selector.view());
  });
  const toggleFavoriteHere = () => {
    const channel = selector ? selector.focusedChannel() : current;
    if (channel) toggleFavorite(channel);
  };
  // Número de canal: the 0–9 keys jump to that Channel of the whole Lista.
  const [typedNumber, setTypedNumber] = createSignal<string | null>(null);
  const [missingNumber, setMissingNumber] = createSignal<number | null>(null);
  let hideMissing: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(hideMissing));
  const numbers = createNumberEntry({
    clock,
    pauseMs: NUMBER_PAUSE_MS,
    onChange: setTypedNumber,
    onNumber(number) {
      // Numbers always mean the Lista's, and put Zapping back on the whole Lista. A Canal oculto is not there:
      // its number says "No existe", like any other that has no Channel.
      const whole = shown();
      const at = whole?.findIndex((channel) => channel.number === number) ?? -1;
      if (at >= 0) {
        tunedByViewer = true;
        props.onScope(ALL_CHANNELS);
        return tuneAt(at);
      }
      if (!whole) return;
      setMissingNumber(number);
      clearTimeout(hideMissing);
      hideMissing = setTimeout(() => setMissingNumber(null), NOTICE_MS);
    },
  });
  onCleanup(() => numbers.cancel());
  // Reintentar: tunes the current Channel again, from its first Source.
  const retryChannel = () => {
    if (current) tuneChannel(current);
  };
  const okPress = createLongPress({
    clock,
    holdMs: HOLD_MS,
    // While a number is being typed, OK confirms it instead of opening the Selector.
    // On "Canal no disponible" the card's Reintentar is focused, so OK presses it.
    onShort: () =>
      numbers.pending()
        ? numbers.confirm()
        : selector
          ? pressInPanel("Ok")
          : state()?.status === "unavailable"
            ? retryChannel()
            : openSelector(),
    onLong: () => (numbers.pending() || panel() || selectorView()?.menu ? undefined : toggleFavoriteHere()),
  });

  onCleanup(
    props.keys.listen(({ key, released }) => {
      // A bottom sheet owns the keyboard: Esc closes it; everything else is for its fields.
      if (sheet()) {
        if (key === "Back" && !released) setSheet(null);
        return;
      }
      if (released) {
        // The form acts on OK when it is let go, so a held Enter never skips through its fields.
        if (key === "Ok") return panel() === "add" ? pressInAdd("Ok") : okPress.up();
        return;
      }
      noteInput("key");
      controls.hide();
      if (key === "Ok") return panel() === "add" ? undefined : okPress.down();
      const digit = key?.startsWith("Digit") ? Number(key.slice(5)) : null;
      if (digit !== null && !selector) {
        clearTimeout(hideMissing);
        setMissingNumber(null);
        return numbers.digit(digit);
      }
      if (key === "Green") return current ? cycleFormat(current) : undefined;
      if (key && selector) return pressInPanel(key);
      if (key === "ChannelUp" || key === "Up") zap(1);
      else if (key === "ChannelDown" || key === "Down") zap(-1);
      else if (key === "Back") onBack();
    }),
  );

  return (
    <section
      class={styles.screen}
      data-testid="tv"
      data-input={mode()}
      data-controls={controlsVisible() ? "shown" : "hidden"}
      data-selector={selectorView() ? "open" : undefined}
    >
      <div
        ref={container}
        class={styles.video}
        data-testid="video"
        onPointerDown={onVideoDown}
        onPointerUp={onVideoUp}
        onPointerCancel={() => (touchStart = null)}
      />
      <Show when={state()}>
        {(current) => (
          <>
            <Show when={["connecting", "buffering", "lost"].includes(current().status)}>
              <div class={styles.dots} aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
            </Show>
            <Show when={current().status === "unavailable"}>
              <UnavailableCard
                sources={current().channel.sources.length}
                blockedByBrowser={current().blockedByBrowser === true}
                onRetry={retryChannel}
                remote={mode() === "remote"}
              />
            </Show>
            <ChannelBanner
              state={current()}
              visible={bannerVisible()}
              favorites={props.scope.list === "favorites"}
            />
          </>
        )}
      </Show>
      {/* Remote and keyboard: no buttons, the key help. Pointer and touch: buttons, and no help for keys. */}
      {/* Dropped from the Tizen build altogether. */}
      {__POINTER_UI__ ? (
      <Show when={platform.pointerInput}>
        <Controls
          // The Selector covers part of the bar, and its own buttons take over.
          visible={controlsVisible() && !selectorView()}
          onPrevious={() => zap(-1)}
          onNext={() => zap(1)}
          onChannels={openSelector}
          presentation={presentation()}
          fullscreenActive={fullscreenActive()}
          floating={floating()}
          muted={soundBlocked() || viewerMuted()}
          onToggleSound={() => setMuted(!(soundBlocked() || viewerMuted()))}
        />
        <PortraitListBar
          listName={activePlaylist(props.library).name}
          onLists={() => openSheet({ kind: "lists" })}
          onPrevious={() => zap(-1)}
          onNext={() => zap(1)}
        />
        <Show when={props.channels}>
          {(channels) => (
            <PhoneChannelList
              channels={shown() ?? channels()}
              favorites={favorites()}
              isFavorite={isFavoriteChannel}
              scope={props.scope}
              listId={props.listId}
              current={currentChannel()}
              onTune={tuneFromList}
              onToggleFavorite={toggleFavorite}
              onOptions={(channel, options) => openSheet({ kind: "channel", channel, options })}
            />
          )}
        </Show>
      </Show>
      ) : null}
      <Show when={mode() === "remote"}>
        <div
          class={styles.pill}
          classList={{
            [styles.hidden as string]:
              !bannerVisible() ||
              exitPrompt() ||
              !!favoriteNotice() ||
              !!selectorView(),
          }}
          data-testid="key-help"
        >
          <span class={styles.keyHint}>
            <KeyCap>
              <UpDownArrows />
            </KeyCap>
            Cambiar canal
          </span>
          <span class={styles.keyHint}>
            <KeyCap>OK</KeyCap>
            {state()?.status === "unavailable" ? "Reintentar" : "Canales"}
          </span>
        </div>
      </Show>
      <Show when={panel() === null && selectorView()}>
        {(view) => (
          <ChannelSelector
            view={view()}
            listName={activePlaylist(props.library).name}
            listId={props.listId}
            current={currentRef()}
            isFavorite={isFavoriteChannel}
            formatOf={formatOfChannel}
            rowHeight={rowSize().rowHeight}
            visibleRows={rowSize().visibleRows}
            pointer={pointerActions ?? undefined}
            input={mode()}
            onFrameStats={(stats) => props.onSelectorFrames?.(stats)}
          />
        )}
      </Show>
      <Show when={panel() === "lists" && listsView()}>
        {(view) => (
          <MyPlaylists
            playlists={props.library.playlists}
            activeId={props.library.activeId}
            view={view()}
            canAdd={canAddList()}
            opening={opening()}
            problem={listsProblem()}
            working={working()}
            notice={listsNotice()}
            confirmFavorites={countListFavorites(props.favorites, view().confirm?.listId ?? "")}
            onPick={
              pointerActions
                ? (index) => doListsAction(listsModel?.pick(index))
                : undefined
            }
            onHover={
              pointerActions
                ? (index) => {
                    listsModel?.focusRow(index);
                    if (listsModel) setListsView(listsModel.view());
                  }
                : undefined
            }
            onOptions={
              pointerActions
                ? (index) => {
                    // A Lista that is opening, updating or being deleted keeps its options closed.
                    if (opening() || working()) return;
                    listsModel?.openOptions(index);
                    if (listsModel) setListsView(listsModel.view());
                  }
                : undefined
            }
            onCloseOptions={pointerActions ? () => doListsAction((listsModel?.closeOptions(), "none")) : undefined}
            onPickOption={pointerActions ? (index) => doListsAction(listsModel?.pickOption(index)) : undefined}
            onPickConfirm={pointerActions ? (answer) => doListsAction(listsModel?.pickConfirm(answer)) : undefined}
            onBack={pointerActions ? () => setPanel(null) : undefined}
            onClose={pointerActions ? closeSelector : undefined}
          />
        )}
      </Show>
      <Show when={panel() === "settings" && settingsView()}>
        {(view) => (
          <Settings
            view={view()}
            listName={activePlaylist(props.library).name}
            listCount={props.library.playlists.length}
            refresh={refreshAll()}
            version={__APP_VERSION__}
            platformLabel={platform.name === "tizen" ? "Tizen" : "Web"}
            rowHeight={rowSize().rowHeight}
            visibleRows={rowSize().visibleRows}
            onPickEntry={
              pointerActions
                ? (index) => doSettingsAction(settingsModel?.pickEntry(index, !!refreshAll().running))
                : undefined
            }
            onHoverEntry={
              pointerActions
                ? (index) => {
                    settingsModel?.focusRow(index);
                    if (settingsModel) setSettingsView(settingsModel.view());
                  }
                : undefined
            }
            onWheelHidden={
              pointerActions
                ? (rows) => {
                    settingsModel?.scrollBy(rows);
                    if (settingsModel) setSettingsView(settingsModel.view());
                  }
                : undefined
            }
            onBack={pointerActions ? () => doSettingsAction(settingsModel?.press("Left")) : undefined}
            onClose={pointerActions ? closeSelector : undefined}
            onPickHidden={pointerActions ? (index) => doSettingsAction(settingsModel?.pickHidden(index)) : undefined}
            onHoverHidden={
              pointerActions
                ? (index) => {
                    settingsModel?.focusRow(index);
                    if (settingsModel) setSettingsView(settingsModel.view());
                  }
                : undefined
            }
          />
        )}
      </Show>
      <Show when={panel() === "add" && formView()}>
        {(view) => (
          <AddPlaylist
            view={view()}
            tvKeyboard={platform.name === "tizen"}
            enterAdvances={platform.name === "web"}
            onUrl={(value) => {
              form?.setUrl(value);
              refreshForm();
            }}
            onName={(value) => {
              form?.setName(value);
              refreshForm();
            }}
            onFocusField={(field) => {
              form?.focusOn(field);
            }}
            onSubmit={() => {
              if (!form?.view().busy) void submitAdd();
            }}
            onCancel={cancelAdd}
          />
        )}
      </Show>
      <Show when={panel() === "catalog" && catalogView()}>
        {(view) => (
          <Catalog
            entries={catalogEntries()}
            view={view()}
            rowHeight={rowSize().rowHeight}
            visibleRows={rowSize().visibleRows}
            adding={catalogAdding()}
            problem={catalogMessage()}
            onPick={pointerActions ? (index) => doCatalogAction(catalog?.pick(index)) : undefined}
            onHover={
              pointerActions
                ? (index) => {
                    catalog?.focusRow(index);
                    if (catalog) setCatalogView(catalog.view());
                  }
                : undefined
            }
            onWheelRows={
              pointerActions
                ? (rows) => {
                    catalog?.scrollBy(rows);
                    if (catalog) setCatalogView(catalog.view());
                  }
                : undefined
            }
            onBack={pointerActions ? leaveCatalog : undefined}
            onClose={pointerActions ? closeSelector : undefined}
          />
        )}
      </Show>
      <Show when={__POINTER_UI__ && sheet()}>
        {(request) => (
          <PhoneSheets
            request={request()}
            library={props.library}
            favoritesOf={(id) => countListFavorites(props.favorites, id)}
            isFavorite={isFavoriteChannel}
            formatOf={formatOfChannel}
            hidden={hiddenNow()}
            refresh={refreshAll()}
            version={__APP_VERSION__}
            platformLabel={platform.name === "tizen" ? "Tizen" : "Web"}
            onClose={() => setSheet(null)}
            onActivate={props.onActivateList}
            onCancelActivate={props.onCancelActivate}
            onAdd={props.onAddList}
            onRefreshList={props.onRefreshList}
            onRemove={props.onRemoveList}
            onRefreshAll={() => void refreshEverything()}
            onShowChannel={props.onShowChannel}
            onChooseOption={(option, channel) => {
              // Formato de imagen cycles in place: the sheet stays open to show the new value.
              if (option !== "format") setSheet(null);
              chooseOption({ option, channel });
            }}
          />
        )}
      </Show>
      <div
        aria-live="polite"
        class={styles.pill}
        classList={{ [styles.hidden as string]: !favoriteNotice() }}
        data-testid="favorite-pill"
      >
        {favoriteNotice()}
      </div>
      <SoundPill blocked={soundBlocked()} onUnmute={() => setMuted(false)} />
      {/* After the Sound pill, which it covers: what is being typed matters more. */}
      <NumberPanel typing={typedNumber()} missing={missingNumber()} />
      <div
        role="status"
        class={styles.pill}
        classList={{ [styles.hidden as string]: !exitPrompt() }}
      >
        <Show when={exitPrompt()}>
          <KeyCap>Back</KeyCap>{" "}
          <span>Presiona otra vez para salir</span>
        </Show>
      </div>
    </section>
  );
}

function UnavailableCard(props: {
  sources: number;
  /** Every Source was refused by the browser (no CORS): the Channel plays on the TV app, not here. */
  blockedByBrowser: boolean;
  onRetry(): void;
  /** Remote and keyboard: the button shows focused and OK presses it; it is not a tap target. */
  remote: boolean;
}) {
  const tried = () =>
    props.sources > 1
      ? `Probamos sus ${props.sources} fuentes y ninguna respondió.`
      : "Probamos su fuente y no respondió.";
  return (
    <div class={styles.card} data-testid="unavailable-card">
      <svg
        width="96"
        height="96"
        viewBox="0 0 24 24"
        fill="none"
        stroke-width="1.6"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <rect x="3" y="5" width="18" height="12" rx="3" />
        <path d="M8 21h8" />
        <path d="M4 4l16 16" />
      </svg>
      <h2 class={styles.cardTitle}>
        {props.blockedByBrowser ? "Este canal no se puede ver en el navegador" : "Canal no disponible"}
      </h2>
      <p class={styles.cardText}>
        {props.blockedByBrowser ? "Probablemente funciona en la app del televisor." : tried()}
        <br />
        Prueba con otro canal.
      </p>
      <Show
        when={props.remote}
        fallback={
          <button type="button" class={styles.retry} onClick={() => props.onRetry()}>
            Reintentar
          </button>
        }
      >
        <div class={styles.retry} classList={{ [styles.retryFocused as string]: true }}>
          <KeyCap>OK</KeyCap>
          Reintentar
        </div>
      </Show>
    </div>
  );
}
