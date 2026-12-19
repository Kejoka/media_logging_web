import { expect, test } from '@playwright/test';

test('iOS Home Screen keeps a compact header and fills the viewport', async ({ page }) => {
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
	// Reproduce a 59px status bar and the short 793px dynamic viewport from
	// the 393 × 852 Home Screen capture. The shell should fill the screen.
	await page.addStyleTag({ content: '.app-shell { height: 793px; }' });
	for (const inset of [0, 59]) {
		await page.evaluate((px) => {
			document.documentElement.style.setProperty('--app-top', px + 'px');
		}, inset);
		await expect(header).toHaveCSS('position', 'fixed');
		await expect(header).toHaveCSS('padding-top', inset + 'px');
		expect(await header.boundingBox()).toMatchObject({
			x: 0,
			y: 0,
			width: 393,
			height: inset + 48
		});
		expect(await page.locator('.app-shell > main').boundingBox()).toMatchObject({ y: inset + 48 });
		const dock = page.locator('.dock-sticky');
		await expect(dock).toBeVisible();
		expect(await dock.evaluate((node) => node.getBoundingClientRect().bottom)).toBe(852);
	}

	await page.evaluate(() => document.documentElement.style.removeProperty('--app-top'));
	await page.setViewportSize({ width: 852, height: 393 });
	await expect(header).toHaveCSS('height', '48px');
});
