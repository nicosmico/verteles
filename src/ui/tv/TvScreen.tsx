import { platform } from '@platform';
import { createSignal, onCleanup, onMount, Show } from 'solid-js';
import { createTuner, type TunerClock, type TunerState } from '../../domain/playback/tuner';
import { zapIndex } from '../../domain/playback/zap';
import type { Channel } from '../../domain/playlist/channel';
import type { Storage } from '../../platform/types';
import { createExitGuard } from '../shell/exitGuard';
import type { KeyBus } from '../shell/keyBus';
import { ChannelBanner } from './ChannelBanner';
import { createBannerVisibility } from './bannerVisibility';
import styles from './TvScreen.module.css';

const SOURCE_TIMEOUT_MS = 8000;
const BANNER_MS = 4000;
const EXIT_WINDOW_MS = 2000;
const LAST_CHANNEL = 'lastChannel';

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
  channels: Channel[];
  /** Null when the platform cannot persist. */
  storage: Storage | null;
  keys: KeyBus;
  onFirstFrame?(frame: FirstFrame): void;
}

/**
 * Ver TV: the Channel full screen, Zapping with CH± / ▲▼, and the Banner de
 * canal. Opens on the last Channel watched, or Channel 1.
 */
export function TvScreen(props: Props) {
  let container!: HTMLDivElement;
  const [state, setState] = createSignal<TunerState | null>(null);
  const [bannerVisible, setBannerVisible] = createSignal(true);
  const [exitPrompt, setExitPrompt] = createSignal(false);
  const banner = createBannerVisibility({ clock, durationMs: BANNER_MS, onChange: setBannerVisible });
  let index = 0;
  let tune: (channel: Channel) => void = () => {};
  // Set by the first Zapping, so a slow startup never overrides the viewer's choice.
  let tunedByViewer = false;

  const tuneAt = (next: number) => {
    const channel = props.channels[next];
    if (!channel) return;
    index = next;
    tune(channel);
    banner.show();
    void props.storage?.set(LAST_CHANNEL, channel.key).catch(() => {});
  };
  const zap = (step: 1 | -1) => {
    tunedByViewer = true;
    tuneAt(zapIndex({ count: props.channels.length, from: index, step }));
  };

  onMount(() => {
    const player = platform.createPlayer(container);
    onCleanup(() => player.destroy());
    const tuner = createTuner({
      player,
      clock,
      sourceTimeoutMs: SOURCE_TIMEOUT_MS,
      onChange(next) {
        setState(next);
        // While connecting or unavailable, the Banner is the only thing on screen worth reading.
        banner.hold(next.status !== 'playing');
        if (next.status === 'playing' && next.firstFrameMs !== null) {
          props.onFirstFrame?.({ firstFrameMs: next.firstFrameMs, sinceLaunchMs: clock.now(), zapping: tunedByViewer });
        }
      },
    });
    tune = (channel) => tuner.tune(channel);

    void (async () => {
      const lastKey = await props.storage?.get<string>(LAST_CHANNEL).catch(() => undefined);
      if (tunedByViewer) return;
      const last = props.channels.findIndex((channel) => channel.key === lastKey);
      tuneAt(last >= 0 ? last : 0);
    })();
  });

  const exitGuard = createExitGuard({ windowMs: EXIT_WINDOW_MS });
  let hidePrompt: ReturnType<typeof setTimeout> | undefined;
  const onBack = () => {
    if (exitGuard.pressBack(performance.now()) === 'exit') return platform.exit();
    setExitPrompt(true);
    clearTimeout(hidePrompt);
    hidePrompt = setTimeout(() => setExitPrompt(false), EXIT_WINDOW_MS);
  };
  onCleanup(() => clearTimeout(hidePrompt));

  onCleanup(
    props.keys.listen(({ key }) => {
      if (key === 'ChannelUp' || key === 'Up') zap(1);
      else if (key === 'ChannelDown' || key === 'Down') zap(-1);
      else if (key === 'Ok') banner.show();
      else if (key === 'Back') onBack();
    }),
  );

  return (
    <section class={styles.screen} data-testid="tv">
      <div ref={container} class={styles.video} />
      <Show when={state()}>
        {(current) => (
          <>
            <Show when={current().status === 'connecting'}>
              <div class={styles.dots} aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
            </Show>
            <Show when={current().status === 'unavailable'}>
              <UnavailableCard sources={current().channel.sources.length} />
            </Show>
            <ChannelBanner state={current()} visible={bannerVisible()} />
          </>
        )}
      </Show>
      {/* A TV has only its remote: it gets the key help; on the web, buttons until ticket 04's controls. */}
      <Show
        when={platform.pointerInput}
        fallback={
          <div
            class={styles.pill}
            classList={{ [styles.hidden as string]: !bannerVisible() || exitPrompt() }}
            data-testid="key-help"
          >
            <span class={styles.keyHint}>
              <UpDownArrows />
              Cambiar canal
            </span>
            <span class={styles.keyHint}>
              <kbd class={styles.key}>OK</kbd>
              Ver canal
            </span>
          </div>
        }
      >
        <div class={styles.zapButtons}>
          <button type="button" tabIndex={-1} aria-label="Canal anterior" onClick={() => zap(-1)}>
            <Arrow down />
            Anterior
          </button>
          <button type="button" tabIndex={-1} aria-label="Canal siguiente" onClick={() => zap(1)}>
            <Arrow />
            Siguiente
          </button>
        </div>
      </Show>
      <div role="status" class={styles.pill} classList={{ [styles.hidden as string]: !exitPrompt() }}>
        <Show when={exitPrompt()}>
          <kbd class={styles.key}>Back</kbd> <span>Presiona otra vez para salir</span>
        </Show>
      </div>
    </section>
  );
}

function UnavailableCard(props: { sources: number }) {
  const tried = () =>
    props.sources > 1 ? `Probamos sus ${props.sources} fuentes y ninguna respondió.` : 'Probamos su fuente y no respondió.';
  return (
    <div class={styles.card}>
      <svg width="96" height="96" viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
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
    </div>
  );
}

/** Drawn, not typed: the fonts carry no ▲ or ▼. */
function Arrow(props: { down?: boolean }) {
  return (
    <svg width="20" height="16" viewBox="0 0 20 16" aria-hidden="true" class={styles.arrow}>
      <path d={props.down ? 'M2 3h16L10 14z' : 'M2 13h16L10 2z'} fill="currentColor" />
    </svg>
  );
}

function UpDownArrows() {
  return (
    <svg width="18" height="28" viewBox="0 0 18 28" aria-hidden="true" class={styles.arrow}>
      <path d="M1 12h16L9 1z M1 16h16L9 27z" fill="currentColor" />
    </svg>
  );
}
