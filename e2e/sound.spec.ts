import { expect, test, type Page } from '@playwright/test';
import { playStreams, serveLista, serveLogos } from './support';

// Sound on the web: browsers block autoplay with sound until a gesture (docs/tickets/fase-1/05-sonido-en-la-web.md).
// Hidden means faded out and empty: an element at opacity 0 still counts as visible to Playwright.
const pill = (page: Page) => page.getByTestId('sound-pill');
const banner = (page: Page) => page.getByRole('region', { name: 'Canal actual' });
const videoMuted = (page: Page) => page.locator('video').evaluate((el: HTMLVideoElement) => el.muted);

// Chromium itself lets the video play with sound; the blocked tests below simulate the refusal.
test.use({ launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] } });

/**
 * Chromium's own policy flag is not reliable here: Playwright's pages sometimes
 * start with sticky user activation (`navigator.userActivation.hasBeenActive`)
 * before any gesture, so the same page is blocked in some runs and not in others.
 * This applies the rule deterministically: play() with sound is refused with
 * NotAllowedError until the page has seen a real pointer or key gesture.
 */
const blockAutoplayWithSound = (page: Page) =>
  page.addInitScript(() => {
    let gesture = false;
    for (const type of ['pointerdown', 'keydown']) {
      window.addEventListener(type, (event) => (gesture ||= event.isTrusted), true);
    }
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (!this.muted && !gesture) return Promise.reject(new DOMException('play() needs a user gesture', 'NotAllowedError'));
      return play.call(this);
    };
  });

/** Clicks the middle of the pill with the mouse: the click itself hides the pill, which Playwright's own click cannot follow. */
async function clickPill(page: Page) {
  const box = (await pill(page).boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await playStreams(page);
});

test.describe('with autoplay blocked', () => {
  test.beforeEach(({ page }) => blockAutoplayWithSound(page));

  test('the video plays muted and the pill appears; a click on it turns the sound on and hides it', async ({ page }) => {
    await page.goto('/');
    await expect(banner(page)).toContainText('En vivo');
    await expect(pill(page)).toContainText('Toca para activar el sonido');
    await expect(pill(page)).toHaveCSS('opacity', '1');
    expect(await videoMuted(page)).toBe(true);

    await clickPill(page);

    await expect(pill(page)).toHaveCSS('opacity', '0');
    await expect(pill(page)).toHaveText('');
    expect(await videoMuted(page)).toBe(false);
  });

  test('a click anywhere on the page also turns the sound on', async ({ page }) => {
    await page.goto('/');
    await expect(pill(page)).toHaveCSS('opacity', '1');

    await page.mouse.click(300, 600);

    await expect(pill(page)).toHaveCSS('opacity', '0');
    expect(await videoMuted(page)).toBe(false);
  });

  test('any key turns the sound on', async ({ page }) => {
    await page.goto('/');
    await expect(pill(page)).toHaveCSS('opacity', '1');

    await page.keyboard.press('a');

    await expect(pill(page)).toHaveCSS('opacity', '0');
    expect(await videoMuted(page)).toBe(false);
  });
});

test.describe('with sound allowed', () => {
  test('the pill never appears and the video is not muted', async ({ page }) => {
    await page.goto('/');
    await expect(banner(page)).toContainText('En vivo');

    await expect(pill(page)).toHaveCSS('opacity', '0');
    await expect(pill(page)).toHaveText('');
    expect(await videoMuted(page)).toBe(false);
  });

  test("the pointer bar's sound button mutes and unmutes without the pill", async ({ page }) => {
    await page.goto('/');
    await expect(banner(page)).toContainText('En vivo');
    await page.mouse.move(900, 500);
    await page.mouse.move(960, 540);

    await page.getByRole('button', { name: 'Silenciar' }).click();
    expect(await videoMuted(page)).toBe(true);
    await expect(pill(page)).toHaveText('');

    await page.getByRole('button', { name: 'Activar sonido' }).click();
    expect(await videoMuted(page)).toBe(false);
  });
});

test('with autoplay blocked, the bar shows the sound as off and its button turns it on', async ({ page }) => {
  await blockAutoplayWithSound(page);
  await page.goto('/');
  await expect(pill(page)).toHaveCSS('opacity', '1');
  // Moving the mouse is not a gesture: the sound stays blocked and the bar offers to turn it on.
  await page.mouse.move(900, 500);
  await page.mouse.move(960, 540);

  await page.getByRole('button', { name: 'Activar sonido' }).click();

  await expect(pill(page)).toHaveCSS('opacity', '0');
  expect(await videoMuted(page)).toBe(false);
  await expect(page.getByRole('button', { name: 'Silenciar' })).toBeAttached();
});
