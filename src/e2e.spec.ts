import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'bun:test';
import { chromium, type Browser, type Page } from 'playwright';
import catalog from '../public/catalog.json';
import { app } from './server';

describe('compiled prompt gallery', () => {
  let server: ReturnType<typeof Bun.serve>;
  let browser: Browser;
  let page: Page;
  let origin: string;
  const apiCatalog = '**/api/catalog*';
  const staticCatalog = '**/catalog.json*';

  beforeAll(async () => {
    server = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: app.fetch });
    origin = server.url.origin;
    browser = await chromium.launch();
  });

  beforeEach(async () => {
    page = await browser.newPage({ baseURL: origin });
    // External stylesheets can block DOMContentLoaded; exercise the local app with fallback fonts.
    await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, route => route.abort());
    page.setDefaultTimeout(3000);
  });

  afterEach(async () => {
    await page?.close();
  });

  afterAll(async () => {
    await browser?.close();
    await server?.stop(true);
  });

  async function openGallery() {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.locator('.prompt-card').first().waitFor();
  }

  it('loads the full catalog', async () => {
    await openGallery();
    expect(await page.locator('h1').textContent()).toContain('MotionSites AI');
    expect(await page.locator('.prompt-card').count()).toBe(catalog.length);
  });

  it('links to free designs at the source without counting them as local prompts', async () => {
    await openGallery();
    const source = page.getByRole('complementary', { name: 'Free prompts on MotionSites' });
    const links = [
      ['Honey Lab', 'https://motionsites.ai/design/honey-lab'],
      ['Casebook', 'https://motionsites.ai/design/casebook'],
      ['Browse all designs', 'https://motionsites.ai/'],
    ];
    for (const [name, href] of links) {
      const link = source.getByRole('link', { name, exact: true });
      await link.waitFor();
      expect(await link.getAttribute('href')).toBe(href);
    }
    expect(await page.locator('.prompt-card').count()).toBe(catalog.length);
  });

  it('searches the catalog and reports no matches', async () => {
    await openGallery();
    const search = page.getByPlaceholder(/Search/);
    const cards = page.locator('.prompt-card');
    await search.fill('Visual Hero');
    await cards.filter({ hasText: 'Visual Hero' }).first().waitFor();
    expect(await cards.count()).toBeGreaterThan(0);
    expect(await cards.count()).toBeLessThan(catalog.length);

    await search.fill('no catalog entry should match q1x8y9');
    await page.getByText('No prompts found').waitFor();
    expect(await cards.count()).toBe(0);
  });

  it('filters the cards by category', async () => {
    await openGallery();
    const category = catalog[0].category;
    await page.getByRole('button', { name: category, exact: true }).click();
    expect(await page.locator('.prompt-card').count()).toBe(catalog.filter(item => item.category === category).length);
  });

  it('opens and closes the prompt drawer', async () => {
    await openGallery();
    await page.locator('.prompt-card').first().click();
    const drawer = page.locator('.drawer-panel.open');
    await drawer.waitFor();
    expect(await drawer.locator('pre').textContent()).toContain(catalog[0].prompt);
    await drawer.locator('.close-btn').click();
    await drawer.waitFor({ state: 'detached' });
  });

  it('uses the static catalog if the API request fails at the network layer', async () => {
    await page.route(apiCatalog, route => route.abort());
    await openGallery();
    expect(await page.locator('.prompt-card').count()).toBe(catalog.length);
  });

  it('uses the static catalog if the API returns the wrong shape', async () => {
    await page.route(apiCatalog, route => route.fulfill({ json: [{ title: 'Incomplete card' }] }));
    await openGallery();
    expect(await page.locator('.prompt-card').count()).toBe(catalog.length);
  });

  it('shows a catalog failure rather than a search miss and can retry', async () => {
    let unavailable = true;
    await page.route(apiCatalog, route => unavailable ? route.fulfill({ status: 503 }) : route.continue());
    await page.route(staticCatalog, route => route.fulfill({ status: 503 }));
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const retry = page.getByRole('button', { name: 'Retry' });
    await retry.waitFor();
    expect(await page.getByText('No prompts found').count()).toBe(0);
    expect(await page.getByRole('link', { name: 'Browse all designs' }).isVisible()).toBe(true);
    unavailable = false;
    await retry.click();
    await page.locator('.prompt-card').first().waitFor();
    expect(await page.locator('.prompt-card').count()).toBe(catalog.length);
  });
});
