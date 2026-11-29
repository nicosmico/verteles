// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createVideoPresentation } from './videoPresentation';

// jsdom has neither full screen nor Picture-in-Picture: each test gives the elements what a browser would.
const make = () => {
  const container = document.createElement('div');
  const video = document.createElement('video');
  container.appendChild(video);
  document.body.appendChild(container);
  return { container, video };
};
const setDocument = (name: string, value: unknown) => Object.defineProperty(document, name, { value, configurable: true });

afterEach(() => {
  for (const name of ['fullscreenEnabled', 'fullscreenElement', 'pictureInPictureEnabled', 'pictureInPictureElement', 'exitFullscreen', 'exitPictureInPicture']) {
    delete (document as unknown as Record<string, unknown>)[name];
  }
  document.body.innerHTML = '';
  delete (screen as unknown as Record<string, unknown>).orientation;
});

describe('full screen of the video', () => {
  it('uses the Fullscreen API on the video container, not on the page', () => {
    const { container, video } = make();
    const onContainer = vi.fn(() => Promise.resolve());
    const onPage = vi.fn();
    Object.assign(document.documentElement, { requestFullscreen: onPage });
    Object.assign(container, { requestFullscreen: onContainer });

    const presentation = createVideoPresentation(container, video);
    presentation.toggleFullscreen();

    expect(presentation.features.videoFullscreen).toBe(true);
    expect(onContainer).toHaveBeenCalledOnce();
    expect(onPage).not.toHaveBeenCalled();
  });

  it('falls back to the <video> own full screen where the page has none (iPhone)', () => {
    const { container, video } = make();
    const enter = vi.fn();
    Object.assign(video, { webkitEnterFullscreen: enter });

    const presentation = createVideoPresentation(container, video);
    presentation.toggleFullscreen();

    expect(presentation.features.videoFullscreen).toBe(true);
    expect(enter).toHaveBeenCalledOnce();
  });

  it('is not offered when the browser has neither', () => {
    const { container, video } = make();

    expect(createVideoPresentation(container, video).features.videoFullscreen).toBe(false);
  });

  it('is not offered when the browser disables the Fullscreen API', () => {
    const { container, video } = make();
    Object.assign(container, { requestFullscreen: vi.fn() });
    setDocument('fullscreenEnabled', false);

    expect(createVideoPresentation(container, video).features.videoFullscreen).toBe(false);
  });

  it('exits when the container is already the full screen element, and reports changes', () => {
    const { container, video } = make();
    const exit = vi.fn(() => Promise.resolve());
    Object.assign(container, { requestFullscreen: vi.fn() });
    setDocument('exitFullscreen', exit);
    const presentation = createVideoPresentation(container, video);
    const seen: boolean[] = [];
    presentation.onChange((state) => seen.push(state.fullscreen));

    setDocument('fullscreenElement', container);
    document.dispatchEvent(new Event('fullscreenchange'));
    presentation.toggleFullscreen();

    expect(seen).toEqual([true]);
    expect(exit).toHaveBeenCalledOnce();
  });
});

describe('Ventana flotante', () => {
  it('uses Picture-in-Picture where the browser has it', () => {
    const { container, video } = make();
    const request = vi.fn(() => Promise.resolve({}));
    Object.assign(video, { requestPictureInPicture: request });
    setDocument('pictureInPictureEnabled', true);

    const presentation = createVideoPresentation(container, video);
    presentation.togglePictureInPicture();

    expect(presentation.features.pictureInPicture).toBe(true);
    expect(request).toHaveBeenCalledOnce();
  });

  it('is not offered when the API is missing or disabled', () => {
    const { container, video } = make();
    Object.assign(video, { requestPictureInPicture: vi.fn() });
    setDocument('pictureInPictureEnabled', false);

    expect(createVideoPresentation(container, video).features.pictureInPicture).toBe(false);
  });

  it('leaves the window when the video is already in it', () => {
    const { container, video } = make();
    const exit = vi.fn(() => Promise.resolve());
    Object.assign(video, { requestPictureInPicture: vi.fn() });
    setDocument('pictureInPictureEnabled', true);
    setDocument('pictureInPictureElement', video);
    setDocument('exitPictureInPicture', exit);

    createVideoPresentation(container, video).togglePictureInPicture();

    expect(exit).toHaveBeenCalledOnce();
  });

  it("uses Safari's presentation mode on an iPhone", () => {
    const { container, video } = make();
    const setMode = vi.fn();
    Object.assign(video, { webkitSupportsPresentationMode: (mode: string) => mode === 'picture-in-picture', webkitSetPresentationMode: setMode });

    const presentation = createVideoPresentation(container, video);
    presentation.togglePictureInPicture();

    expect(presentation.features.pictureInPicture).toBe(true);
    expect(setMode).toHaveBeenCalledWith('picture-in-picture');
  });

  it('lets the video float on its own when the viewer leaves the page', () => {
    const { container, video } = make();

    createVideoPresentation(container, video);

    expect(video.hasAttribute('autopictureinpicture')).toBe(true);
  });
});

describe('screen orientation in full screen (Android)', () => {
  const setup = (lock: () => Promise<void> = () => Promise.resolve()) => {
    const { container, video } = make();
    const requestFullscreen = vi.fn(() => Promise.resolve());
    Object.assign(container, { requestFullscreen });
    const orientation = { lock: vi.fn(lock), unlock: vi.fn() };
    Object.defineProperty(screen, 'orientation', { value: orientation, configurable: true });
    const presentation = createVideoPresentation(container, video);
    return { container, presentation, orientation };
  };
  const flush = () => new Promise((resolve) => setTimeout(resolve));
  const leave = () => {
    setDocument('fullscreenElement', null);
    document.dispatchEvent(new Event('fullscreenchange'));
  };

  it('locks the screen to landscape once full screen is entered, not before', async () => {
    let enter!: () => void;
    const { container, presentation, orientation } = setup();
    (container.requestFullscreen as ReturnType<typeof vi.fn>).mockImplementation(() => new Promise<void>((resolve) => (enter = resolve)));

    presentation.toggleFullscreen();
    await flush();
    expect(orientation.lock).not.toHaveBeenCalled();

    enter();
    await flush();
    expect(orientation.lock).toHaveBeenCalledWith('landscape');
  });

  it('unlocks the screen when full screen is left, whichever way', async () => {
    const { container, presentation, orientation } = setup();
    presentation.toggleFullscreen();
    await flush();
    setDocument('fullscreenElement', container);

    leave();

    expect(orientation.unlock).toHaveBeenCalledOnce();
  });

  it('does not unlock a screen it did not lock', () => {
    const { orientation } = setup();

    leave();

    expect(orientation.unlock).not.toHaveBeenCalled();
  });

  it('does nothing about the orientation where the browser has no such API', async () => {
    const { container, video } = make();
    Object.assign(container, { requestFullscreen: vi.fn(() => Promise.resolve()) });
    const presentation = createVideoPresentation(container, video);

    presentation.toggleFullscreen();
    await flush();
    expect(() => leave()).not.toThrow();
  });

  it('ignores a browser that refuses the lock, and does not unlock later', async () => {
    const { presentation, orientation } = setup(() => Promise.reject(new Error('NotSupportedError')));

    presentation.toggleFullscreen();
    await flush();
    leave();

    expect(orientation.lock).toHaveBeenCalledOnce();
    expect(orientation.unlock).not.toHaveBeenCalled();
  });

  it('ignores a lock or unlock that throws', async () => {
    const { presentation, orientation } = setup();
    orientation.lock.mockImplementation(() => { throw new Error('boom'); });
    orientation.unlock.mockImplementation(() => { throw new Error('boom'); });

    presentation.toggleFullscreen();
    await flush();
    expect(() => leave()).not.toThrow();
  });
});
