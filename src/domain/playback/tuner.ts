import type { Channel } from '../playlist/channel';

/**
 * What a Player reports about the Source it is loading: `playing` (the first frame, and again when data
 * returns after a stall), `stalled` (playback waits for data) and `error` (the Source broke or ended).
 */
export type PlayerEvent = 'playing' | 'stalled' | 'error';

/** The part of a platform Player the tuner drives. */
export interface TunerPlayer {
  /** Starts loading `url`; events about this load are reported to `onEvent`. `channelName` is for the system's now-playing display. */
  load(url: string, onEvent: (event: PlayerEvent) => void, channelName?: string): void;
  stop(): void;
}

export interface TunerClock {
  now(): number;
  /** Runs `run` after `ms`; returns a function that cancels it. */
  setTimer(run: () => void, ms: number): () => void;
}

export interface TunerState {
  channel: Channel;
  /** `buffering` is Cargando… (playing, waiting for data); `lost` is Sin señal (it broke mid-stream, trying the Sources again). */
  status: 'connecting' | 'playing' | 'buffering' | 'lost' | 'unavailable';
  /** Index of the Source being tried or playing. */
  sourceIndex: number;
  /** Time from tuning to the first frame, once playing; null after a recovery (not a first frame). */
  firstFrameMs: number | null;
}

export interface TunerOptions {
  player: TunerPlayer;
  clock: TunerClock;
  /** How long a Source may take to show its first frame before trying the next one. */
  sourceTimeoutMs: number;
  /** How long playback must stall before the Banner says Cargando…, so a short blip never flashes. */
  stallDelayMs?: number;
  onChange(state: TunerState): void;
}

/** A Channel may break after playing this many times within the window; one more ends as Canal no disponible. */
const MAX_RECOVERIES = 3;
const RECOVERY_WINDOW_MS = 60_000;

/**
 * Tunes a Channel by trying its Sources in order until one plays (ADR-0009).
 * A Source that errors or shows no frame within `sourceTimeoutMs` is skipped;
 * when none plays, the Channel is "Canal no disponible".
 */
export function createTuner({ player, clock, sourceTimeoutMs, stallDelayMs = 500, onChange }: TunerOptions) {
  // Each tune() starts a new attempt; anything from an older attempt is ignored.
  let attempt = 0;
  let cancelPending = () => {};

  return {
    tune(channel: Channel) {
      const current = ++attempt;
      cancelPending();
      const startedAt = clock.now();
      // When playback broke after playing, within the last RECOVERY_WINDOW_MS: a Source that plays and breaks over and
      // over ends as Canal no disponible instead of looping. A new tune (also Reintentar) starts with none.
      let recoveries: number[] = [];

      // `recovering`: playback broke after it was playing, so while the Sources are tried again the Banner says Sin señal.
      const tryFrom = (sourceIndex: number, recovering: boolean) => {
        const url = channel.sources[sourceIndex];
        if (url === undefined) {
          player.stop();
          onChange({ channel, status: 'unavailable', sourceIndex: channel.sources.length - 1, firstFrameMs: null });
          return;
        }
        onChange({ channel, status: recovering ? 'lost' : 'connecting', sourceIndex, firstFrameMs: null });

        // connecting: waiting for the first frame; playing: past it; done: this load no longer counts.
        let phase: 'connecting' | 'playing' | 'done' = 'connecting';
        let cancelStall = () => {};
        const finish = () => {
          phase = 'done';
          cancelTimeout();
          cancelStall();
        };
        const cancelTimeout = clock.setTimer(() => {
          if (current !== attempt || phase !== 'connecting') return;
          finish();
          tryFrom(sourceIndex + 1, recovering);
        }, sourceTimeoutMs);
        cancelPending = () => {
          cancelTimeout();
          cancelStall();
        };
        let buffering = false;
        player.load(url, (event) => {
          if (current !== attempt || phase === 'done') return;
          if (phase === 'connecting') {
            if (event === 'stalled') return;
            cancelTimeout();
            if (event === 'error') {
              phase = 'done';
              return tryFrom(sourceIndex + 1, recovering);
            }
            phase = 'playing';
            onChange({ channel, status: 'playing', sourceIndex, firstFrameMs: recovering ? null : clock.now() - startedAt });
            return;
          }
          if (event === 'stalled') {
            if (buffering) return;
            cancelStall();
            cancelStall = clock.setTimer(() => {
              if (current !== attempt || phase !== 'playing') return;
              buffering = true;
              onChange({ channel, status: 'buffering', sourceIndex, firstFrameMs: null });
            }, stallDelayMs);
          } else if (event === 'playing') {
            cancelStall();
            if (!buffering) return;
            buffering = false;
            onChange({ channel, status: 'playing', sourceIndex, firstFrameMs: null });
          } else {
            finish();
            const at = clock.now();
            recoveries = recoveries.filter((time) => at - time < RECOVERY_WINDOW_MS);
            if (recoveries.length >= MAX_RECOVERIES) return tryFrom(channel.sources.length, true);
            recoveries.push(at);
            tryFrom(0, true);
          }
        }, channel.name);
      };

      tryFrom(0, false);
    },
  };
}
