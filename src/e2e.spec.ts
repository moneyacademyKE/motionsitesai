import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { chromium, type Browser, type Page } from 'playwright';

describe('MotionSites AI Prompt Gallery E2E Integration Test', () => {
  let serverProcess: any;
  let browser: Browser;
  let page: Page;

  beforeAll(async () => {
    console.log('[E2E] Spawning Hono development server...');
    // Spawn server process on port 3000
    serverProcess = Bun.spawn(['bun', 'run', 'src/server.ts'], {
      stdout: 'pipe',
      stderr: 'pipe',
      env: {
        ...process.env,
        PORT: '3000',
      }
    });

    // Poll endpoint until Hono server is healthy
    const maxRetries = 30;
    let healthy = false;
    for (let i = 0; i < maxRetries; i++) {
      try {
        const res = await fetch('http://localhost:3000/api/catalog');
        if (res.status === 200) {
          healthy = true;
          break;
        }
      } catch (err) {
        // Ignored, server not ready yet
      }
      await new Promise((r) => setTimeout(r, 200));
    }

    if (!healthy) {
      serverProcess.kill();
      throw new Error('[E2E] Server failed to start on port 3000 within timeout.');
    }
    console.log('[E2E] Hono server is healthy. Launching Playwright browser...');

    // Launch headless Chromium browser
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    page = await context.newPage();
  });

  afterAll(async () => {
    console.log('[E2E] Cleaning up browser and server...');
    if (browser) {
      await browser.close();
    }
    if (serverProcess) {
      serverProcess.kill();
    }
  });

  it('should load visual prompt gallery home page', async () => {
    await page.goto('http://localhost:3000');
    
    // Wait for the prompt cards to be loaded and visible
    const firstCard = page.locator('.prompt-card').first();
    await firstCard.waitFor({ state: 'visible', timeout: 5000 });

    // Check main title
    const titleText = await page.textContent('h1');
    expect(titleText).toContain('MotionSites AI');

    // Check that cards are rendered
    const cardCount = await page.locator('.prompt-card').count();
    expect(cardCount).toBeGreaterThan(10);
    console.log(`[E2E] Rendered ${cardCount} prompt cards on homepage.`);
  });

  it('should search and filter items dynamically', async () => {
    // Type query into search bar
    const searchInput = page.locator('input[placeholder*="Search"]');
    await searchInput.fill('Visual Hero');
    await page.waitForTimeout(300);

    // Verify list is filtered
    const filteredCount = await page.locator('.prompt-card').count();
    expect(filteredCount).toBeLessThan(10);
    expect(filteredCount).toBeGreaterThanOrEqual(1);

    // Verify first result title contains searched term
    const cardTitle = await page.locator('.prompt-card .card-title').first().textContent();
    expect(cardTitle).toContain('Visual Hero');

    // Clear search
    await searchInput.fill('');
    await page.waitForTimeout(300);
  });

  it('should filter items by clicking category tabs', async () => {
    const originalCount = await page.locator('.prompt-card').count();

    // Click on exactly the 'Hero' tab (avoiding 'Hero Section' match)
    const heroTab = page.locator('.pill-btn').filter({ hasText: /^Hero$/ });
    if (await heroTab.count() > 0) {
      await heroTab.click();
      await page.waitForTimeout(300);

      const heroCount = await page.locator('.prompt-card').count();
      expect(heroCount).toBeLessThan(originalCount);
      console.log(`[E2E] Filtered to ${heroCount} Hero cards.`);

      // Reset filter
      const allTab = page.locator('.pill-btn').filter({ hasText: /^All$/ });
      await allTab.click();
      await page.waitForTimeout(300);
    }
  });

  it('should open side drawer when clicking a card and show prompt', async () => {
    // Click on the first card
    const firstCard = page.locator('.prompt-card').first();
    await firstCard.click();
    await page.waitForTimeout(500);

    // Check if drawer has class 'open'
    const drawer = page.locator('aside.drawer-panel');
    expect(await drawer.evaluate(el => el.classList.contains('open'))).toBe(true);

    // Check drawer content contains prompt block
    const promptText = await page.locator('pre').first().textContent();
    expect(promptText?.length).toBeGreaterThan(10);
    console.log('[E2E] Successfully opened drawer and verified prompt details.');

    // Click close button on drawer
    const closeBtn = page.locator('.close-btn').first();
    if (await closeBtn.count() > 0) {
      await closeBtn.click();
      await page.waitForTimeout(300);
      expect(await drawer.evaluate(el => el.classList.contains('open'))).toBe(false);
    }
  });
});
