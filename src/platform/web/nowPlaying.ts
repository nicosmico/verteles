const ARTWORK = [
  { src: './icon-192.png', sizes: '192x192', type: 'image/png' },
  { src: './icon-512.png', sizes: '512x512', type: 'image/png' },
];

/** Shows the tuned Channel in the system's now-playing display (lock screen, Dynamic Island). Guarded: not every browser has it. */
export function setNowPlaying(channelName: string | undefined): void {
  if (!channelName || typeof MediaMetadata === 'undefined' || !navigator.mediaSession) return;
  try {
    // Artwork URLs are resolved against the page so the sub-path of a PR preview still works.
    const artwork = ARTWORK.map((image) => ({ ...image, src: new URL(image.src, document.baseURI).href }));
    navigator.mediaSession.metadata = new MediaMetadata({ title: channelName, artist: 'Verteles', artwork });
  } catch {
    // Cosmetic only: never let it break tuning.
  }
}
