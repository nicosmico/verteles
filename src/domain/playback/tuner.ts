import type { Channel } from '../playlist/channel';
import type { SourceMemory } from './sourceMemory';

/**
 * What a Player reports about the Source it is loading: `playing` (the first frame, and again when data
 * returns after a stall), `stalled` (playback waits for data) and `error` (the Source broke or ended).
 */
export type PlayerEvent = 'playing' | 'stalled' | 'error';

/**
 * Why a Source broke, when the Player knows: `blocked` is the browser refusing to load it (the stream server sends
 * no CORS headers, so it works on the TV app but never in a browser). Anything else is unknown (404, offline, timeout).
 */
export type SourceFailure = 'blocked';

/** The part of a platform Player the tuner drives. */
export interface TunerPlayer {
  /** Starts loading `url`; events about this load are reported to `onEvent`. `channelName` is for the system's now-playing display. */
  load(url: string, onEvent: (event: PlayerEvent, failure?: SourceFailure) => void, channelName?: string): void;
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
  /** On `unavailable`: every Source failed because the browser blocked it, so the Channel works only on the TV app. */
  blockedByBrowser?: boolean;
}

export interface TunerOptions {
  player: TunerPlayer;
  clock: TunerClock;
  /** How long a Source may take to show its first frame before trying the next one. */
  sourceTimeoutMs: number;
  /** How long playback must stall before the Banner says Cargando…, so a short blip never flashes. */
  stallDelayMs?: number;
  /** Remembers which Source worked for each Channel, so the next tune tries it first. */
  memory?: SourceMemory;
  /** The key of a Channel in `memory` (its Lista and Identidad de canal). Required with `memory`. */
  memoryRef?: (channel: Channel) => string;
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
export function createTuner({ player, clock, sourceTimeoutMs, stallDelayMs = 500, memory, memoryRef, onChange }: TunerOptions) {
  // Each tune() starts a new attempt; anything from an older attempt is ignored.
  let attempt = 0;
  let cancelPending = () => {};

  return {
    tune(channel: Channel) {
      const current = ++attempt;
      cancelPending();
      const startedAt = clock.now();
      // The Source that played last time goes first; the rest keep the Lista's order.
      const ref = memory && memoryRef ? memoryRef(channel) : null;
      const sources = memory && ref !== null ? memory.order(ref, channel.sources) : channel.sources;
      // When playback broke after playing, within the last RECOVERY_WINDOW_MS: a Source that plays and breaks over and
      // over ends as Canal no disponible instead of looping. A new tune (also Reintentar) starts with none.
      let recoveries: number[] = [];
      // How each Source of the current pass failed, by index; a Source that timed out has no entry.
      let blocked = new Set<number>();

      // `recovering`: playback broke after it was playing, so while the Sources are tried again the Banner says Sin señal.
      const tryFrom = (sourceIndex: number, recovering: boolean) => {
        const url = sources[sourceIndex];
        if (url === undefined) {
          player.stop();
          const blockedByBrowser = sources.length > 0 && blocked.size === sources.length;
          onChange({
            channel,
            status: 'unavailable',
            sourceIndex: sources.length - 1,
            firstFrameMs: null,
            blockedByBrowser,
          });
          return;
        }
        onChange({ channel, status: recovering ? 'lost' : 'connecting', sourceIndex, firstFrameMs: null });

        // connecting: waiting for the first frame; playing: past it; done: this load no longer counts.
        let phase: 'connecting' | 'playing' | 'done' = 'connecting';
        let cancelStall = () => {};
        const forget = () => {
          if (memory && ref !== null) memory.failed(ref, url);
        };
        const finish = () => {
          phase = 'done';
          cancelTimeout();
          cancelStall();
        };
        const cancelTimeout = clock.setTimer(() => {
          if (current !== attempt || phase !== 'connecting') return;
          finish();
          forget();
          tryFrom(sourceIndex + 1, recovering);
        }, sourceTimeoutMs);
        cancelPending = () => {
          cancelTimeout();
          cancelStall();
        };
        let buffering = false;
        player.load(url, (event, failure) => {
          if (current !== attempt || phase === 'done') return;
          if (phase === 'connecting') {
            if (event === 'stalled') return;
            cancelTimeout();
            if (event === 'error') {
              phase = 'done';
              if (failure === 'blocked') blocked.add(sourceIndex);
              forget();
              return tryFrom(sourceIndex + 1, recovering);
            }
            phase = 'playing';
            if (memory && ref !== null) memory.played(ref, channel.sources, url);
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
            blocked = new Set();
            if (recoveries.length >= MAX_RECOVERIES) return tryFrom(sources.length, true);
            recoveries.push(at);
            tryFrom(0, true);
          }
        }, channel.name);
      };

      tryFrom(0, false);
    },
  };
}
