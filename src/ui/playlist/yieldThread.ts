/**
 * Gives the thread back to the browser so pending keys and frames run before
 * the next chunk of parsing. A message is a task of its own without the timer
 * clamping that stretches chained `setTimeout(0)` calls; it falls back to a
 * timer where `MessageChannel` does not exist.
 */
export function yieldThread(): Promise<void> {
  if (typeof MessageChannel === 'undefined') return new Promise((resolve) => setTimeout(resolve, 0));
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      resolve();
    };
    channel.port2.postMessage(null);
  });
}
