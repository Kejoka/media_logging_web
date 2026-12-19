import { expect, test } from '@playwright/test';

test('iOS Home Screen controls clear the status bar blur in portrait', async ({ page }) => {
	const { BASE_URL = 'http://127.0.0.1:5173', TEST_USER, TEST_PW } = process.env;
	test.skip(!TEST_USER || !TEST_PW, 'Requires TEST_USER and TEST_PW');

	// Playwright has no native iOS status bar. Simulate both Home Screen inset behaviors.
	await page.setViewportSize({ width: 393, height: 852 });
	await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
	await page.route('**/api/v1/getReleaseNotice', (route) =>
		route.fulfill({ json: { show: false } })
	);
	await page.goto(BASE_URL, { waitUntil: 'networkidle' });
	await page.locator('#email').fill(TEST_USER!);
	await page.locator('#password').fill(TEST_PW!);
	await page.getByRole('button', { name: 'Anmelden' }).click();

	const header = page.locator('.app-shell > nav');
	await expect(header.getByText('Deine Medien')).toBeVisible();
	for (const inset of [0, 59]) {
		await page.evaluate((px) => {
			document.documentElement.style.setProperty('--safe-top', px + 'px');
		}, inset);
		const firstControl = await header
			.locator('svg, p')
			.evaluateAll((nodes) => Math.min(...nodes.map((node) => node.getBoundingClientRect().top)));
		expect(firstControl).toBeGreaterThanOrEqual(inset + 44);
		await expect(page.locator('.ios-status-bar')).toHaveCSS('height', inset + 44 + 'px');
	}

	await page.setViewportSize({ width: 852, height: 393 });
	await expect(page.locator('.ios-status-bar')).toBeHidden();
});
