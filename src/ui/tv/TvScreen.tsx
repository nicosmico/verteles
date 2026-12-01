import { platform } from "@platform";
import {
  createEffect,
  createMemo,
  createSignal,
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
import { resolveFavorites } from "../../domain/favorites/favorites";
import { ALL_CHANNELS, scopeChannels, type ZapScope } from "../../domain/playback/zapScope";
import type { Channel } from "../../domain/playlist/channel";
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
import {
  createSelectorModel,
  type SelectorAction,
  type SelectorView,
} from "../selector/selectorModel";
import { createLongPress } from "../input/longPress";
import { createNumberEntry } from "../remote/numberEntry";
import { ChannelBanner } from "./ChannelBanner";
import { NumberPanel } from "./NumberPanel";
import { createBannerVisibility } from "./bannerVisibility";
import { LAST_CHANNEL, type LastChannel } from "./lastChannel";
import { Controls, PortraitZap } from "./Controls";
import { SoundPill } from "./SoundPill";
import { KeyCap } from "../keycap/KeyCap";
import { UpDownArrows } from "./icons";
import styles from "./TvScreen.module.css";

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
  /** Favoritos as Identidades de canal, in marking order. */
  favoriteKeys: string[];
  /** The Lista Zapping walks: Chile, or the Favoritos. */
  /** Alcance del Zapping: what CH± and Anterior/Siguiente walk. */
  scope: ZapScope;
  onToggleFavorite(key: string): void;
  onScope(scope: ZapScope): void;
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
  const favorites = createMemo(() =>
    props.channels ? resolveFavorites(props.favoriteKeys, props.channels) : [],
  );
  const zapList = createMemo(() =>
    props.channels
      ? scopeChannels(props.scope, props.channels, props.favoriteKeys)
      : null,
  );
  // Position of the current Channel in the Lista activa, once both are known.
  let index = 0;
  let current: Channel | null = null;
  let tune: (channel: Channel) => void = () => {};
  // Set by the first Zapping, so a slow startup never overrides the viewer's choice.
  let tunedByViewer = false;

  const tuneChannel = (channel: Channel) => {
    current = channel;
    tune(channel);
    banner.show();
    // Saved whole, so the next launch can tune it before the Lista loads.
    void props.storage?.set(LAST_CHANNEL, channel).catch(() => {});
  };
  const tuneAt = (next: number) => {
    const channel = zapList()?.[next];
    if (!channel) return;
    index = next;
    tuneChannel(channel);
  };
  const zap = (step: 1 | -1) => {
    // Until the Lista arrives there is nowhere to zap to.
    const list = zapList();
    if (!list || list.length === 0) return;
    tunedByViewer = true;
    tuneAt(zapIndex({ count: list.length, from: index, step }));
  };

  onMount(() => {
    const player = platform.createPlayer(container);
    onCleanup(() => player.destroy());
    onCleanup(player.onSoundBlockedChange(setSoundBlocked));
    // Back from Home with playback released: tune again, so the Banner shows Conectando… until the video is live.
    const stopReturn = player.onReturn?.(() => current && tuner.tune(current));
    if (stopReturn) onCleanup(stopReturn);
    setPlayerMuted = (muted) => player.setMuted(muted);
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
      const channels = zapList();
      if (current || tunedByViewer) return;
      if (resume?.channel) return tuneChannel(resume.channel);
      if (resume === undefined || !channels) return;
      const last = resume
        ? channels.findIndex((channel) => channel.key === resume.key)
        : -1;
      tuneAt(last >= 0 ? last : 0);
    });
  });

  // When the Lista arrives (or is refreshed), Zapping continues from the Channel on screen.
  // If it is no longer in the Lista, it stays on screen and Zapping starts from its old Número.
  createEffect(() => {
    const channels = zapList();
    const on = current;
    if (!channels || !on) return;
    const found = channels.findIndex((channel) => channel.key === on.key);
    index =
      found >= 0
        ? found
        : Math.min(Math.max(on.number - 1, 0), channels.length - 1);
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
        platform.pointerInput && window.matchMedia("(pointer: coarse)").matches,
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
  if (platform.pointerInput) {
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
  const openSelector = () => {
    if (!props.channels) return;
    const size = mode() === "touch" ? TOUCH_ROWS : TV_ROWS;
    setRowSize(size);
    selector = createSelectorModel({
      channels: props.channels,
      favorites: favorites(),
      scope: props.scope,
      currentKey: current?.key ?? null,
      visibleRows: size.visibleRows,
    });
    setSelectorView(selector.view());
  };
  const closeSelector = () => {
    selector = null;
    setSelectorView(null);
  };
  /** The viewer chose a Channel from a list: the Grupo it was listed in becomes the Alcance del Zapping. */
  const tuneFromList = (action: Exclude<SelectorAction, "close" | "none">) => {
    tunedByViewer = true;
    props.onScope(action.scope);
    const at =
      zapList()?.findIndex((channel) => channel.key === action.tune.key) ?? -1;
    if (at >= 0) tuneAt(at);
  };
  const pressInSelector = (key: RemoteKey) => {
    const action = selector?.press(key);
    if (action === "close") return closeSelector();
    if (action && action !== "none") {
      closeSelector();
      return tuneFromList(action);
    }
    if (selector) setSelectorView(selector.view());
  };
  // Pointer and touch act on the Selector's model like a key does, then redraw it.
  const withSelector = (act: (model: NonNullable<typeof selector>) => void) => {
    if (!selector) return;
    act(selector);
    setSelectorView(selector.view());
  };
  const pointerActions: PointerActions | null = platform.pointerInput
    ? {
        get favoriteKeys() {
          return props.favoriteKeys;
        },
        onPickGroup: (index) =>
          withSelector((model) => model.selectGroup(index)),
        onPickRow(index) {
          const action = selector?.tuneRow(index);
          if (!action || action === "none" || action === "close") return;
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
        onToggleFavorite: (key) => toggleFavorite(key),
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
  const toggleFavorite = (key: string) => {
    setFavoriteNotice(
      props.favoriteKeys.includes(key)
        ? "Quitado de Favoritos"
        : "★ Agregado a Favoritos",
    );
    props.onToggleFavorite(key);
    clearTimeout(hideNotice);
    hideNotice = setTimeout(() => setFavoriteNotice(null), NOTICE_MS);
  };
  const toggleFavoriteHere = () => {
    const key = selector ? selector.focusedChannel()?.key : current?.key;
    if (key) toggleFavorite(key);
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
      // Numbers always mean the Lista's, and put Zapping back on the whole Lista.
      const whole = props.channels;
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
          ? pressInSelector("Ok")
          : state()?.status === "unavailable"
            ? retryChannel()
            : openSelector(),
    onLong: () => (numbers.pending() ? undefined : toggleFavoriteHere()),
  });

  onCleanup(
    props.keys.listen(({ key, released }) => {
      if (released) {
        if (key === "Ok") okPress.up();
        return;
      }
      noteInput("key");
      controls.hide();
      if (key === "Ok") return okPress.down();
      const digit = key?.startsWith("Digit") ? Number(key.slice(5)) : null;
      if (digit !== null && !selector) {
        clearTimeout(hideMissing);
        setMissingNumber(null);
        return numbers.digit(digit);
      }
      if (key && selector) return pressInSelector(key);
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
        <PortraitZap onPrevious={() => zap(-1)} onNext={() => zap(1)} />
        <Show when={props.channels}>
          {(channels) => (
            <PhoneChannelList
              channels={channels()}
              favorites={favorites()}
              favoriteKeys={props.favoriteKeys}
              scope={props.scope}
              currentKey={state()?.channel.key ?? null}
              onTune={tuneFromList}
              onToggleFavorite={toggleFavorite}
            />
          )}
        </Show>
      </Show>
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
      <Show when={selectorView()}>
        {(view) => (
          <ChannelSelector
            view={view()}
            listName="Lista de Chile"
            currentKey={state()?.channel.key ?? null}
            rowHeight={rowSize().rowHeight}
            visibleRows={rowSize().visibleRows}
            pointer={pointerActions ?? undefined}
            input={mode()}
            onFrameStats={(stats) => props.onSelectorFrames?.(stats)}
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
      <h2 class={styles.cardTitle}>Canal no disponible</h2>
      <p class={styles.cardText}>
        {tried()}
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
