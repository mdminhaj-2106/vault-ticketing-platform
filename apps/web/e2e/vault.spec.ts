import { test, expect } from '@playwright/test';

test.describe('Vault Fullstack Ticket Platform E2E Journeys', () => {

  test('User Journey 1: Secure Capacity Reservation & Checkout Checkout', async ({ page }) => {
    // Navigate to the checkout panel
    await page.goto('/checkout');

    // Assert visual layout and dark themed elements
    await expect(page.locator('h1')).toContainText('Ticket Reservation');
    await expect(page.locator('h4')).toContainText('Infinito Sports Fest 2026');

    // Verify default ticket quantity is 1
    const quantityInput = page.locator('input[type="number"]');
    await expect(quantityInput).toHaveValue('1');

    // Extract unit price dynamically from UI to prevent seed order mismatches
    const priceText = await page.locator('section p').innerText();
    const priceMatch = priceText.match(/\$(\d+(\.\d+)?)/);
    const unitPrice = priceMatch ? parseFloat(priceMatch[1]) : 499.00;
    const expectedTotal = unitPrice * 3;

    // Increase quantity to 3
    await quantityInput.fill('3');
    await expect(quantityInput).toHaveValue('3');

    // Trigger ticket booking
    const bookBtn = page.locator('button.btn-primary');
    await expect(bookBtn).toBeEnabled();
    await expect(bookBtn).toContainText(`Book Tickets • $${expectedTotal.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`);
    await bookBtn.click();

    // Verify booking initiated success sheet
    await expect(page.locator('h3')).toContainText('Booking Initiated!', { timeout: 15000 });
    await expect(page.locator('strong')).not.toBeEmpty();
  });

  test('User Journey 2: Real-time Live Gating Dashboard Monitoring', async ({ page }) => {
    // Navigate to the Live Arena dashboard
    await page.goto('/dashboard');

    // Verify dashboard metrics headers
    await expect(page.locator('h1')).toContainText('Arena Live Tracker');
    
    // Verify responsive cards and log widgets
    await expect(page.locator('text=Total Revenue')).toBeVisible();
    await expect(page.locator('text=Tickets Purchased')).toBeVisible();
    await expect(page.locator('text=Remaining Capacity')).toBeVisible();
    await expect(page.locator('text=Active Check-ins')).toBeVisible();
    await expect(page.locator('h3')).toContainText('Live Feed Log');
  });

  test('User Journey 3: Gateway Camera Scanner Layout', async ({ page }) => {
    // Navigate to mobile-optimized gateway scanner panel
    await page.goto('/scanner');

    // Assert network indicator banner and scanning component
    await expect(page.locator('text=Online Mode')).toBeVisible();
    await expect(page.locator('text=Outbox Queue:')).toBeVisible();
    await expect(page.locator('h3')).toContainText('Live Gating Scanner');
  });
});
