// Contracts every platform adapter implements (ADR-0005).
// The UI imports an adapter only through the `@platform` alias, resolved at build time.
import type { TunerPlayer } from '../domain/playback/tuner';
import type { ImageFormat } from '../domain/picture/imageFormat';
import type { RemoteKey } from '../domain/remote/remoteKey';

export type PlatformName = 'web' | 'tizen';

export interface SystemInfo {
  platform: PlatformName;
  userAgent: string;
  chromium: string | null;
  tizen: string | null;
  /** Device model and firmware, when the platform reports them (TVs). */
  model: string | null;
  firmware: string | null;
  viewport: { width: number; height: number; pixelRatio: number };
}

/** A key press as the app sees it: the RemoteKey (null when unknown) and what the platform reported. */
export interface KeyPress {
  key: RemoteKey | null;
  raw: string;
  /** True when the key is let go: telling a press from a held key (mantener OK) needs both. */
  released: boolean;
  /** The key came from a text field (the form's URL): only Up, Down, OK and Back are ever reported then; the rest is the field's. */
  typing: boolean;
}

/** Small key-value persistence for app state that must survive a restart. */
export interface Storage {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
}

/** What the viewer sees the video doing besides playing. */
export interface VideoPresentationState {
  fullscreen: boolean;
  pictureInPicture: boolean;
}

/**
 * Full screen and Ventana flotante of the video, on platforms where a pointer can ask for them (the web).
 * `features` is what this browser can actually do: the UI draws only those buttons.
 */
export interface VideoPresentation {
  features: { videoFullscreen: boolean; pictureInPicture: boolean };
  /** Puts only the video in full screen, or takes it out. */
  toggleFullscreen(): void;
  /** Floats the video in its own window over other apps, or brings it back. */
  togglePictureInPicture(): void;
  /** Reports when the video enters or leaves full screen or the floating window; returns a function that stops listening. */
  onChange(listener: (state: VideoPresentationState) => void): () => void;
  destroy(): void;
}

/** Plays one Source at a time inside a container element. */
export interface Player extends TunerPlayer {
  /**
   * Reports whether playback is silent because the browser blocked sound
   * (autoplay policy), as opposed to the viewer muting it. Returns a function
   * that stops listening.
   */
  onSoundBlockedChange(listener: (blocked: boolean) => void): () => void;
  /**
   * Mutes or unmutes at the viewer's request. Unmuting also lifts a browser
   * block, so call it from a user gesture; if the browser still refuses, the
   * sound stays blocked.
   */
  setMuted(muted: boolean): void;
  /** Formato de imagen: how the video fills the screen. Kept across loads; set it before tuning a Channel. */
  setFormat(format: ImageFormat): void;
  /**
   * Fires when the app comes back from the background (Home on a TV) having released playback:
   * tune the current Channel again. Absent where the browser resumes by itself. Returns a function that stops listening.
   */
  onReturn?(listener: () => void): () => void;
  /** Full screen and Ventana flotante. Absent where nothing can be asked for (a TV: the remote has no buttons). */
  presentation?: VideoPresentation;
  /** Stops playback and removes the player from the page. */
  destroy(): void;
}

export interface PlatformAdapter {
  name: PlatformName;
  /** Whether people may tap or click: on-screen buttons mirror the remote. A TV has only its remote. */
  pointerInput: boolean;
  systemInfo(): SystemInfo;
  /** Starts delivering key presses; returns a function that stops it. */
  listenKeys(onKey: (press: KeyPress) => void): () => void;
  /** Closes the app. A no-op where the platform cannot (a browser tab). */
  exit(): void;
  /** Creates the platform's video player inside `container`. */
  createPlayer(container: HTMLElement): Player;
  /** Opens the app's Storage. Rejects when the platform cannot persist (e.g. IndexedDB disabled). */
  openStorage(): Promise<Storage>;
  /**
   * Downloads a text resource such as an M3U Lista. Rejects with HttpError on a
   * non-2xx response, with an AbortError when `signal` aborts, and with
   * PlaylistTooLargeError as soon as the body passes `maxBytes`.
   */
  fetchText(url: string, options?: FetchTextOptions): Promise<string>;
}

export interface FetchTextOptions {
  signal?: AbortSignal;
  maxBytes?: number;
}
