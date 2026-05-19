import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { chromium, type Browser, type Page } from 'playwright';

describe('MotionSites AI Prompt Gallery Live E2E Integration Test', () => {
  let browser: Browser;
  let page: Page;
  const liveUrl = 'https://motionsitesai-prompts.moneyacad.workers.dev';

  beforeAll(async () => {
    console.log(`[Live E2E] Launching Playwright browser pointing to ${liveUrl}...`);
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    page = await context.newPage();
  });

  afterAll(async () => {
    console.log('[Live E2E] Cleaning up browser...');
    if (browser) {
      await browser.close();
    }
  });

  it('should load visual prompt gallery home page from Cloudflare', async () => {
    await page.goto(liveUrl);
    
    // Wait for the prompt cards to be loaded and visible
    const firstCard = page.locator('.prompt-card').first();
    await firstCard.waitFor({ state: 'visible', timeout: 8000 });

    // Check main title
    const titleText = await page.textContent('h1');
    expect(titleText).toContain('MotionSites AI');

    // Check that cards are rendered
    const cardCount = await page.locator('.prompt-card').count();
    expect(cardCount).toBeGreaterThan(10);
    console.log(`[Live E2E] Rendered ${cardCount} prompt cards on Cloudflare live homepage.`);
  });

  it('should search and filter items dynamically on live site', async () => {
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

  it('should filter items by clicking category tabs on live site', async () => {
    const originalCount = await page.locator('.prompt-card').count();

    // Click on exactly the 'Hero' tab (avoiding 'Hero Section' match)
    const heroTab = page.locator('.pill-btn').filter({ hasText: /^Hero$/ });
    if (await heroTab.count() > 0) {
      await heroTab.click();
      await page.waitForTimeout(300);

      const heroCount = await page.locator('.prompt-card').count();
      expect(heroCount).toBeLessThan(originalCount);
      console.log(`[Live E2E] Filtered to ${heroCount} Hero cards on live site.`);

      // Reset filter
      const allTab = page.locator('.pill-btn').filter({ hasText: /^All$/ });
      await allTab.click();
      await page.waitForTimeout(300);
    }
  });

  it('should open side drawer when clicking a card and show prompt on live site', async () => {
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
    console.log('[Live E2E] Successfully opened drawer and verified prompt details on live site.');

    // Click close button on drawer
    const closeBtn = page.locator('.close-btn').first();
    if (await closeBtn.count() > 0) {
      await closeBtn.click();
      await page.waitForTimeout(300);
      expect(await drawer.evaluate(el => el.classList.contains('open'))).toBe(false);
    }
  });
});
