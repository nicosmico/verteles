/** The largest Lista the app downloads: bigger ones would stall a low-end TV and fill its storage. */
export const MAX_PLAYLIST_BYTES = 10 * 1024 * 1024;

/** The Lista is bigger than {@link MAX_PLAYLIST_BYTES} (or whatever cap was asked for). */
export class PlaylistTooLargeError extends Error {
  constructor(readonly maxBytes: number) {
    super(`Playlist is larger than ${maxBytes} bytes`);
    this.name = 'PlaylistTooLargeError';
  }
}

/** The downloaded text is not an M3U Lista: it has no entries at all. */
export class InvalidPlaylistError extends Error {
  constructor() {
    super('Not an M3U playlist');
    this.name = 'InvalidPlaylistError';
  }
}
