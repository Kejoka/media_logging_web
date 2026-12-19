import { expect, test } from '@playwright/test';

test('iOS Home Screen keeps a compact header and fills the viewport', async ({ page }) => {
	const { BASE_URL = 'http://127.0.0.1:5173', TEST_USER, TEST_PW } = process.env;
	test.skip(!TEST_USER || !TEST_PW, 'Requires TEST_USER and TEST_PW');

	// Playwright has no native iOS status bar. Simulate both Home Screen inset behaviors.
	await page.setViewportSize({ width: 393, height: 852 });
	await page.addInitScript(() => {
		Object.defineProperty(navigator, 'standalone', { value: true });
		Object.defineProperty(window.screen, 'height', { value: 852 });
	});
	await page.route('**/api/v1/getReleaseNotice', (route) =>
		route.fulfill({ json: { show: false } })
	);
	await page.route('**/api/v1/getNotifications', (route) =>
		route.fulfill({ json: { unreadCount: 0, notifications: [] } })
	);
	await page.goto(BASE_URL, { waitUntil: 'networkidle' });
	await page.locator('#email').fill(TEST_USER!);
	await page.locator('#password').fill(TEST_PW!);
	await page.getByRole('button', { name: 'Anmelden' }).click();

	const header = page.locator('.app-shell > nav');
	await expect(header.getByText('Deine Medien')).toBeVisible();
	const dock = page.locator('.dock-sticky');
	await expect(dock).toBeVisible();

	// Keep the physical screen at 852px. Shrink the actual viewport, including
	// the fixed-position containing block, just as on the affected iPhone.
	const insets = await page.addStyleTag({
		content: ':root { --app-top: 59px; --app-bottom: 34px; }'
	});
	await expect(header).toHaveCSS('height', '107px');
	await expect(dock).toHaveCSS('height', '98px');
	const tabs = page.locator('main nav');
	const listTop = () => tabs.evaluate((node) => node.getBoundingClientRect().bottom);
	const originalTop = await listTop();
	await page.setViewportSize({ width: 393, height: 793 });
	await expect(dock).toHaveCSS('height', '48px');
	expect(await dock.evaluate((node) => node.getBoundingClientRect().bottom)).toBe(793);
	expect(await listTop()).toBe(originalTop);
	const firstIcon = await header.locator('svg').first().boundingBox();
	expect(firstIcon?.y).toBeGreaterThanOrEqual(95);
	const colors = await dock.evaluate((node) =>
		[node, document.body, document.documentElement].map(
			(el) => getComputedStyle(el).backgroundColor
		)
	);
	expect(new Set(colors).size).toBe(1);

	await header.getByRole('button', { name: 'Benachrichtigungen anzeigen' }).click();
	await expect(page.getByRole('heading', { name: 'Benachrichtigungen' })).toBeInViewport();
	await page.getByLabel('Close notifications').click({ position: { x: 5, y: 200 } });

	// The same viewport height can also mean the page starts below the clock.
	await page.setViewportSize({ width: 393, height: 852 });
	await expect(header).toHaveCSS('height', '107px');
	await expect(dock).toHaveCSS('height', '98px');
	await insets.evaluate((node) => {
		node.textContent = '';
	});
	await page.setViewportSize({ width: 393, height: 793 });
	await expect(header).toHaveCSS('height', '48px');
	await expect(dock).toHaveCSS('height', '64px');
	await page.setViewportSize({ width: 852, height: 393 });
	await expect(header).toHaveCSS('height', '48px');
});
