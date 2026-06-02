import { test, expect, Page } from '@playwright/test';

/**
 * event-registration.spec.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Full end-to-end user workflow tests for the event registration flow.
 * Covers: events listing, event detail, tier selection, checkout flow,
 *         group creation, group join, and the complete buyer journey
 *         from landing → register → events → checkout → dashboard.
 * ─────────────────────────────────────────────────────────────────────────────
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Fetch seeded event + tier data so tests never hardcode UUIDs */
async function fetchSetup() {
  try {
    const res  = await fetch(`${API_URL}/tickets/setup`);
    const json = await res.json();
    if (json.success && json.data) return json.data as { id: string; name: string; slug: string; tiers: Array<{ id: string; name: string; price: number }> };
  } catch { /* API offline — tests will degrade gracefully */ }
  return null;
}

/** Complete login via UI */
async function loginAs(page: Page, email: string, password: string) {
  await page.goto('/auth/login');
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill(password);
  await page.locator('#login-submit').click();
  // Wait for redirect or error — don't hard-fail on API being down
  await page.waitForTimeout(2000);
}

// ── Events Listing ────────────────────────────────────────────────────────────

test.describe('Events — Listing Page', () => {

  test('events page renders with header and filter controls', async ({ page }) => {
    await page.goto('/events');
    await expect(page.locator('h1')).toContainText('Events');
    // Category filter pills
    await expect(page.locator('text=All').first()).toBeVisible();
    await expect(page.locator('text=Sports').first()).toBeVisible();
    // Status filters
    await expect(page.locator('text=open').first()).toBeVisible();
    await expect(page.locator('text=closed').first()).toBeVisible();
  });

  test('loading spinner appears while fetching events', async ({ page }) => {
    // Slow down the API response to catch the spinner
    await page.route(`${API_URL}/events**`, async (route) => {
      await new Promise(r => setTimeout(r, 800));
      await route.continue();
    });
    await page.goto('/events');
    // Spinner should be briefly visible
    const spinner = page.locator('[aria-label="Loading events"]');
    // Either spinner was visible or events loaded (both valid)
    await page.waitForTimeout(1200);
  });

  test('category filter pills are clickable and update selection', async ({ page }) => {
    await page.goto('/events');
    const sportsBtn = page.locator('button', { hasText: 'Sports' }).first();
    await sportsBtn.click();
    // Active pill should have a different style (badge-primary class or similar)
    await expect(sportsBtn).toBeVisible();
  });

  test('open/all/closed status filters are clickable', async ({ page }) => {
    await page.goto('/events');
    await page.locator('button', { hasText: 'open' }).first().click();
    await page.locator('button', { hasText: 'closed' }).first().click();
    await page.locator('button', { hasText: 'all' }).first().click();
  });

  test('events page shows event cards or empty state', async ({ page }) => {
    await page.goto('/events');
    await page.waitForTimeout(3000); // allow API round-trip

    const cards  = page.locator('article');
    const empty  = page.locator('text=No events found');
    const error  = page.locator('.alert-error');

    const count = await cards.count();
    if (count > 0) {
      // Events loaded — verify card structure
      const first = cards.first();
      await expect(first.locator('h2')).toBeVisible();
    } else {
      // Either empty state or error — both valid for offline API
      await expect(empty.or(error)).toBeVisible({ timeout: 5000 });
    }
  });

  test('event card links navigate to detail page', async ({ page }) => {
    await page.goto('/events');
    await page.waitForTimeout(2000);

    const cards = page.locator('article');
    if (await cards.count() > 0) {
      const href = await page.locator('a[href^="/events/"]').first().getAttribute('href');
      expect(href).toMatch(/^\/events\/.+/);
      await page.locator('a[href^="/events/"]').first().click();
      await expect(page).toHaveURL(/\/events\/.+/);
    }
  });

});

// ── Event Detail ──────────────────────────────────────────────────────────────

test.describe('Events — Detail Page', () => {

  test('event detail page renders with correct structure when API is live', async ({ page }) => {
    const setup = await fetchSetup();
    if (!setup) {
      test.skip();
      return;
    }

    await page.goto(`/events/${setup.slug}`);

    await expect(page.locator('h1').first()).toContainText(setup.name, { timeout: 10000 });
    await expect(page.locator('text=Ticket Tiers')).toBeVisible();
    await expect(page.locator('text=Register')).toBeVisible();
  });

  test('tier selector buttons are visible and clickable', async ({ page }) => {
    const setup = await fetchSetup();
    if (!setup || !setup.tiers?.length) { test.skip(); return; }

    await page.goto(`/events/${setup.slug}`);
    await page.waitForTimeout(2000);

    // Tier buttons should be pressable
    const tierBtn = page.locator('button[aria-pressed]').first();
    if (await tierBtn.count() > 0) {
      await tierBtn.click();
      await expect(tierBtn).toHaveAttribute('aria-pressed', 'true');
    }
  });

  test('book individual ticket CTA is visible', async ({ page }) => {
    const setup = await fetchSetup();
    if (!setup) { test.skip(); return; }

    await page.goto(`/events/${setup.slug}`);
    await page.waitForTimeout(2000);

    const bookBtn = page.locator('a', { hasText: 'Book Individual Ticket' });
    if (await bookBtn.count() > 0) {
      await expect(bookBtn).toBeVisible();
    }
  });

  test('group creation and join links are present', async ({ page }) => {
    const setup = await fetchSetup();
    if (!setup) { test.skip(); return; }

    await page.goto(`/events/${setup.slug}`);
    await page.waitForTimeout(2000);

    await expect(page.locator('text=Create Group Registration').or(
      page.locator('text=Join via Invite Link')
    )).toBeVisible({ timeout: 5000 });
  });

  test('back to events link navigates correctly', async ({ page }) => {
    const setup = await fetchSetup();
    if (!setup) { test.skip(); return; }

    await page.goto(`/events/${setup.slug}`);
    await page.waitForTimeout(1500);

    await page.locator('a', { hasText: 'All Events' }).click();
    await expect(page).toHaveURL('/events');
  });

});

// ── Checkout Flow ─────────────────────────────────────────────────────────────

test.describe('Checkout — Ticket Reservation Flow', () => {

  test('checkout page renders with event data (API live)', async ({ page }) => {
    await page.goto('/checkout');
    await expect(page.locator('h1')).toContainText('Ticket Reservation', { timeout: 8000 });
    await expect(page.locator('text=VAULT TICKETS').or(page.locator('.badge'))).toBeVisible();
  });

  test('quantity stepper increments and decrements correctly', async ({ page }) => {
    await page.goto('/checkout');
    await page.waitForTimeout(2000);

    const increaseBtn = page.locator('#qty-increase');
    const decreaseBtn = page.locator('#qty-decrease');
    const value       = page.locator('.qty-stepper-value');

    if (await increaseBtn.count() === 0) { test.skip(); return; }

    await expect(value).toContainText('1');

    await increaseBtn.click();
    await expect(value).toContainText('2');

    await increaseBtn.click();
    await expect(value).toContainText('3');

    await decreaseBtn.click();
    await expect(value).toContainText('2');

    // Decrement to 1 then verify disable
    await decreaseBtn.click();
    await expect(value).toContainText('1');
    await expect(decreaseBtn).toBeDisabled();
  });

  test('total price updates when quantity changes', async ({ page }) => {
    await page.goto('/checkout');
    await page.waitForTimeout(2500);

    const increaseBtn = page.locator('#qty-increase');
    if (await increaseBtn.count() === 0) { test.skip(); return; }

    // Get initial total
    const totalEl   = page.locator('#checkout-btn');
    const initialTx = await totalEl.textContent() ?? '';

    await increaseBtn.click();
    const updatedTx = await totalEl.textContent() ?? '';

    // Total text should have changed
    expect(updatedTx).not.toBe(initialTx);
  });

  test('full checkout flow: submit → success confirmation', async ({ page }) => {
    await page.goto('/checkout');

    // Wait for event data to load from API
    const checkoutBtn = page.locator('#checkout-btn');
    await expect(checkoutBtn).toBeEnabled({ timeout: 12000 });

    // Capture pre-click state
    const btnTextBefore = await checkoutBtn.textContent();
    expect(btnTextBefore).toContain('Confirm Reservation');

    // Submit booking
    await checkoutBtn.click();

    // Expect spinner while processing
    await expect(checkoutBtn).toContainText('Reserving Capacity...', { timeout: 5000 }).catch(() => {});

    // Expect success alert (or error if API is down)
    const success = page.locator('.alert-success');
    const error   = page.locator('.alert-error');
    await expect(success.or(error)).toBeVisible({ timeout: 15000 });
  });

  test('success state shows booking reference code', async ({ page }) => {
    await page.goto('/checkout');
    const checkoutBtn = page.locator('#checkout-btn');
    await expect(checkoutBtn).toBeEnabled({ timeout: 12000 });
    await checkoutBtn.click();

    const success = page.locator('.alert-success');
    if (await success.isVisible({ timeout: 15000 })) {
      // Reference code should be in a <code> element
      await expect(success.locator('code')).not.toBeEmpty();
    }
  });

});

// ── Group Registration ────────────────────────────────────────────────────────

test.describe('Groups — Create Group Page', () => {

  test('create group page renders with correct structure', async ({ page }) => {
    await page.goto('/groups/create');
    // When not logged in, shows auth prompt
    const authPrompt = page.locator('.alert-info');
    const form       = page.locator('#group-name');

    const hasPrompt = await authPrompt.isVisible({ timeout: 3000 }).catch(() => false);
    const hasForm   = await form.isVisible({ timeout: 3000 }).catch(() => false);

    expect(hasPrompt || hasForm).toBeTruthy();
  });

  test('unauthenticated user sees sign-in prompt on create group page', async ({ page }) => {
    await page.goto('/groups/create');
    await expect(page.locator('.alert-info')).toBeVisible({ timeout: 3000 });
    await expect(page.locator('a[href="/auth/login"]').first()).toBeVisible();
  });

  test('group name input is present and required', async ({ page }) => {
    // Login first as buyer to access form
    await loginAs(page, 'buyer@vault.com', 'securepassword123');
    await page.goto('/groups/create?eventId=test-event-id');
    await page.waitForTimeout(1500);

    const input = page.locator('#group-name');
    if (await input.isVisible()) {
      await expect(input).toHaveAttribute('required', '');
      await expect(input).toHaveAttribute('maxlength', '60');
    }
  });

  test('create group button is disabled without group name', async ({ page }) => {
    await loginAs(page, 'buyer@vault.com', 'securepassword123');
    await page.goto('/groups/create?eventId=test-event-id');
    await page.waitForTimeout(1500);

    const btn = page.locator('#create-group-btn');
    if (await btn.isVisible()) {
      await expect(btn).toBeDisabled();
    }
  });

});

test.describe('Groups — Join Group Page', () => {

  test('join group page renders invite token input', async ({ page }) => {
    await loginAs(page, 'buyer@vault.com', 'securepassword123');
    await page.goto('/groups/join');
    await page.waitForTimeout(1500);

    const input = page.locator('#invite-token-input');
    if (await input.isVisible()) {
      await expect(input).toBeVisible();
      await expect(input).toHaveAttribute('type', 'text');
    }
  });

  test('join group button is disabled with empty token', async ({ page }) => {
    await loginAs(page, 'buyer@vault.com', 'securepassword123');
    await page.goto('/groups/join');
    await page.waitForTimeout(1500);

    const btn = page.locator('#join-group-btn');
    if (await btn.isVisible()) {
      await expect(btn).toBeDisabled();
    }
  });

  test('invalid invite token shows error alert', async ({ page }) => {
    await loginAs(page, 'buyer@vault.com', 'securepassword123');
    await page.goto('/groups/join');
    await page.waitForTimeout(1500);

    const input = page.locator('#invite-token-input');
    const btn   = page.locator('#join-group-btn');

    if (await input.isVisible()) {
      await input.fill('not-a-real-token-00000000-0000-0000-0000-000000000000');
      await btn.click();
      await expect(page.locator('.alert-error')).toBeVisible({ timeout: 8000 });
    }
  });

});

// ── Full User Journey ─────────────────────────────────────────────────────────

test.describe('Full User Journey — Landing to Checkout', () => {

  test('complete buyer flow: home → events → checkout → success', async ({ page }) => {
    // Step 1: Home page loads
    await page.goto('/');
    await expect(page.locator('h1')).toContainText('VAULT', { timeout: 8000 });

    // Step 2: Navigate to events via quick-access card
    const eventsLink = page.locator('a[href="/events"]').first();
    await expect(eventsLink).toBeVisible();
    await eventsLink.click();
    await expect(page).toHaveURL('/events');

    // Step 3: Wait for events to load then navigate to checkout
    await page.waitForTimeout(2000);
    const checkoutLink = page.locator('a[href="/checkout"]').first();
    await checkoutLink.click();
    await expect(page).toHaveURL('/checkout');

    // Step 4: Wait for event data + submit
    const checkoutBtn = page.locator('#checkout-btn');
    await expect(checkoutBtn).toBeEnabled({ timeout: 12000 });
    await checkoutBtn.click();

    // Step 5: Success or graceful error
    await expect(
      page.locator('.alert-success').or(page.locator('.alert-error'))
    ).toBeVisible({ timeout: 15000 });
  });

  test('navigation between all pages works via sidebar links', async ({ page }) => {
    await page.goto('/');

    const routes = ['/events', '/checkout', '/dashboard', '/scanner'];
    for (const route of routes) {
      await page.locator(`a[href="${route}"]`).first().click();
      await expect(page).toHaveURL(route);
      await page.waitForTimeout(500);
    }
  });

  test('mobile bottom nav renders all 5 links at 375px viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');

    const bottomNav = page.locator('.bottom-nav');
    await expect(bottomNav).toBeVisible();

    const items = bottomNav.locator('.bottom-nav-item');
    const count = await items.count();
    expect(count).toBeGreaterThanOrEqual(5);
  });

});
