export interface NumberEntryClock {
  /** Runs `run` after `ms`; returns a function that cancels it. */
  setTimer(run: () => void, ms: number): () => void;
}

const MAX_DIGITS = 3;

/**
 * Typing a Número de canal with the remote's 0–9 keys. The number is reported
 * 1.5 s after the last digit, at the third digit, or on confirm() (OK). A lone
 * 0, or any number with no Channel, is for the caller to reject: this only
 * reads the digits (leading zeros included: "07" is 7).
 */
export function createNumberEntry(options: {
  clock: NumberEntryClock;
  pauseMs: number;
  onNumber(number: number): void;
  /** The text typed so far, or null when nothing is pending. */
  onChange(text: string | null): void;
}) {
  const { clock, pauseMs, onNumber, onChange } = options;
  let text = '';
  let cancelPause = () => {};

  const finish = () => {
    cancelPause();
    const number = Number(text);
    text = '';
    onChange(null);
    onNumber(number);
  };

  return {
    digit(digit: number) {
      cancelPause();
      text += String(digit);
      onChange(text);
      if (text.length >= MAX_DIGITS) return finish();
      cancelPause = clock.setTimer(finish, pauseMs);
    },
    confirm() {
      if (text) finish();
    },
    cancel() {
      cancelPause();
      if (!text) return;
      text = '';
      onChange(null);
    },
    pending: () => text,
  };
}
