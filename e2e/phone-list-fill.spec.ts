import { expect, test, type Page } from '@playwright/test';
import { buildCatalog } from '../src/domain/playlist/countryCatalog';
import { chileChannels, expectListFills, failStreams, hideMostChileChannels, named, serveLista, serveLogos } from './support';

// Every virtualized list on a phone held upright must fill its view wherever it is scrolled. It once drew
// one or two rows after a scroll on Safari and left the rest empty, so this also runs on WebKit (project `iphone`).
const lastChannel = chileChannels().at(-1)!.name;
const lastCountry = buildCatalog({ addedUrls: [], language: 'es-AR' }).at(-1)!.name;

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const tuned = (page: Page) => page.getByRole('region', { name: 'Canal actual' }).getByRole('heading', { level: 1 });
const sheet = (page: Page) => page.getByRole('dialog');
const listButton = (page: Page) => page.getByRole('button', { name: /^Lista:/i });

test.beforeEach(async ({ page }) => {
  await serveLista(page);
  await serveLogos(page);
  await failStreams(page);
  await page.route('https://iptv-org.github.io/**', (route) => route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' } }));
  await page.goto('/');
  await expect(tuned(page)).toHaveText('24 horas');
});

test('the Channels list under the video fills its view from the first Channel to the last', async ({ page }) => {
  await expectListFills(page, page.getByRole('listbox', { name: 'Lista de canales' }), { mode: 'native', lastItem: named(lastChannel) });
});

test('the Listas sugeridas por país sheet fills its view from the first country to the last', async ({ page }) => {
  await listButton(page).tap();
  await sheet(page).getByRole('button', { name: 'Agregar lista' }).tap();
  await sheet(page).getByRole('button', { name: /Listas sugeridas por país/ }).tap();
  await expectListFills(page, sheet(page).getByRole('listbox', { name: 'Países' }), { mode: 'native', lastItem: named(lastCountry) });
});

test('the Canales ocultos sheet fills its view from the first hidden Channel to the last', async ({ page }) => {
  const hidden = await hideMostChileChannels(page);
  await expect(tuned(page)).toHaveText('24 horas');
  await listButton(page).tap();
  await sheet(page).getByRole('button', { name: 'Ajustes' }).tap();
  await sheet(page).getByRole('button', { name: /Canales ocultos/ }).tap();
  await expectListFills(page, sheet(page).getByRole('listbox', { name: 'Canales ocultos' }), { mode: 'native', lastItem: named(hidden.at(-1)!.name) });
});
