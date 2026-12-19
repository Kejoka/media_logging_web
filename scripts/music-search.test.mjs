import test from 'node:test';
import assert from 'node:assert/strict';
import { musicPage, musicSearchParams } from '../src/lib/musicSearch.ts';

const album = { title: 'OK Computer', 'artist-credit': [{ name: 'Radiohead' }], count: 39 };

test('artist searches favor widely issued albums over namesakes and live recordings', () => {
	const unrelated = { title: 'Radiohead', count: 1 };
	const live = { ...album, title: 'Live', count: 50, 'secondary-types': ['Live'] };
	assert.equal(musicPage([unrelated, live, album], 'Radiohead', 1)[0], album);
});

test('both artist and title orders favor the exact match over a tribute', () => {
	const tribute = { title: 'Tribute to Radiohead: OK Computer', count: 80 };
	for (const query of ['Radiohead - OK Computer', 'OK Computer Radiohead']) {
		assert.equal(musicPage([tribute, album], query, 1)[0], album);
	}
});

test('query requires terms across either field and quotes operators', () => {
	assert.equal(musicSearchParams('  ', 1), null);
	const params = musicSearchParams('Björk AND "Debut"', 1);
	assert.ok(params);
	const { query } = params;
	assert.ok(query.includes('(artist:"Björk" OR releasegroup:"Björk") AND'));
	assert.ok(query.includes('artist:"AND"'));
	assert.ok(query.includes('releasegroup:"\\"Debut\\""'));
});

test('scrolling returns every result once across batch boundaries', () => {
	const groups = Array.from({ length: 127 }, (_, id) => ({ ...album, id: String(id) }));
	const results = [];
	for (let page = 1; page <= 8; page++) {
		const params = musicSearchParams('Radiohead', page);
		assert.ok(params);
		const { offset, limit } = params;
		results.push(...musicPage(groups.slice(offset, offset + limit), 'Radiohead', page));
	}
	assert.deepEqual(results, groups);
});
