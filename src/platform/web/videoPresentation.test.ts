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
