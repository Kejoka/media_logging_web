export type MusicReleaseGroup = {
	id?: string;
	title?: string;
	count?: number;
	'first-release-date'?: string;
	'primary-type'?: string;
	'secondary-types'?: string[];
	'artist-credit'?: Array<{ name?: string }>;
	genres?: Array<{ name?: string }>;
	tags?: Array<{ name?: string }>;
	rating?: { value?: number | null };
};

const musicBatchSize = 100;
const pageSize = 20;

export function musicSearchParams(input: string, page: number) {
	// Quote each term so user punctuation and Lucene operators stay literal.
	const terms = input
		.trim()
		.split(/\s+/)
		.filter((term) => /[\p{L}\p{N}]/u.test(term));
	if (!terms.length) return null;
	const matches = terms.map((term) => {
		const literal = term.replace(/["\\]/g, '\\$&');
		return `(artist:"${literal}" OR releasegroup:"${literal}")`;
	});
	// Require every word, in either field. Boost official and widely issued releases
	// without excluding independent releases or unofficial recordings.
	return {
		query: `+primarytype:(album OR ep OR single) +(${matches.join(' AND ')}) status:official^2 releases:[5 TO *]^2`,
		limit: musicBatchSize,
		offset: Math.floor(((Math.max(page, 1) - 1) * pageSize) / musicBatchSize) * musicBatchSize
	};
}

function normalize(value: string) {
	return value
		.toLowerCase()
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.replace(/[^\p{L}\p{N}]+/gu, ' ')
		.trim();
}

function relevance(group: MusicReleaseGroup, query: string) {
	const title = normalize(group.title || '');
	const artist = normalize((group['artist-credit'] || []).map((credit) => credit.name).join(' '));
	const combined = query === `${artist} ${title}` || query === `${title} ${artist}`;
	const exact = title === query || artist === query;
	if (!combined && !exact) return 0;
	const variant = group['secondary-types']?.some((type) =>
		['Live', 'Compilation', 'Remix', 'Demo'].includes(type)
	);
	// Keep exact matches ahead of partial hits. Edition count breaks ties for
	// common titles and artist searches. Stable sorting preserves API order after that.
	return (combined ? 100 : 50) + Math.min(10, Math.log2(group.count || 1)) - (variant ? 3 : 0);
}

export function musicPage(groups: MusicReleaseGroup[], input: string, page: number) {
	const query = normalize(input);
	const start = ((Math.max(page, 1) - 1) * pageSize) % musicBatchSize;
	return groups
		.map((group) => ({ group, score: relevance(group, query) }))
		.sort((a, b) => b.score - a.score)
		.slice(start, start + pageSize)
		.map(({ group }) => group);
}
