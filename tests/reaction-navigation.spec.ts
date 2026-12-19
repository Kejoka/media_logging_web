import { expect, test } from '@playwright/test';

// Run against a local app with a test account that has a movie in this year's log.
test('reactions reopen the same review on the current profile', async ({ page }) => {
	const { BASE_URL = 'http://127.0.0.1:5173', TEST_USER, TEST_PW } = process.env;
	test.skip(!TEST_USER || !TEST_PW, 'Requires TEST_USER and TEST_PW');

	await page.setViewportSize({ width: 393, height: 852 });
	await page.route('**/api/v1/getReleaseNotice', (route) =>
		route.fulfill({ json: { show: false } })
	);
	await page.route('**/api/v1/dismissNotification', (route) => route.fulfill({ json: {} }));
	let movieId = '';
	await page.route('**/api/v1/getNotifications', (route) =>
		route.fulfill({
			json: {
				unreadCount: 0,
				notifications: (movieId ? ['Alex', 'Sam'] : []).map((username) => ({
					id: username,
					username,
					activity_type: 'reaction',
					media_type: 'movies',
					created_at: new Date().toISOString(),
					details: { media_id: movieId, mode: 0, emoji: '⭐' }
				}))
			}
		})
	);

	await page.goto(BASE_URL, { waitUntil: 'networkidle' });
	await page.locator('#email').fill(TEST_USER!);
	await page.locator('#password').fill(TEST_PW!);
	await page.getByRole('button', { name: 'Anmelden' }).click();
	const movie = page.locator('input[type="radio"][id$="_m"]').first();
	await expect(movie).toBeAttached();
	movieId = (await movie.getAttribute('id'))!.slice(0, -2);
	const profile = new URL(page.url()).pathname;

	for (const username of ['Alex', 'Sam']) {
		await page.getByRole('button', { name: 'Benachrichtigungen anzeigen' }).click();
		await page.getByRole('button', { name: new RegExp(username + '.*reagiert') }).click();
		await expect(page).toHaveURL(
			(url) => url.pathname === profile && url.searchParams.get('mediaId') === movieId
		);
		await expect(page.getByLabel('Close notifications')).toHaveCount(0);
		await expect(page.locator('.loading-xl')).toHaveCount(0);
		await expect(movie).toBeChecked();
		const card = movie.locator('..');
		await expect(card).toBeInViewport();
		await card.locator('.card-body').click();
		await expect(movie).not.toBeChecked();
	}
});
