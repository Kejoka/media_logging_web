const pageSize = 20;

const gameTypeLabels: Record<number, string> = {
	0: 'Original',
	1: 'DLC',
	2: 'Erweiterung',
	4: 'Eigenständige Erweiterung',
	8: 'Remake',
	9: 'Remaster',
	10: 'Erweiterte Version',
	11: 'Portierung',
	14: 'Update'
};

export function gameSearchDetails(game: {
	game_type?: number;
	platforms?: { abbreviation?: string; name?: string }[];
}) {
	const platforms = game.platforms
		?.map((platform) => platform.abbreviation || platform.name)
		.filter(Boolean);
	return {
		gameTypeLabel: game.game_type == null ? undefined : gameTypeLabels[game.game_type],
		platforms: [...new Set(platforms)].join(', ')
	};
}

export function gameSearchQuery(input: string, page: number) {
	// Include DLC (1) and updates (14), which can contain full expansions.
	return `search ${JSON.stringify(input)};
		fields name, game_type, cover.image_id, platforms.abbreviation, platforms.name, genres.name, first_release_date, total_rating;
		where game_type = (${Object.keys(gameTypeLabels).join(',')}) & version_parent = null & cover != null;
		limit ${pageSize}; offset ${(page - 1) * pageSize};`;
}

export function tmdbSearchUrl(type: 'movie' | 'tv', query: string, page: number, key: string) {
	const url = new URL(`https://api.themoviedb.org/3/search/${type}`);
	url.search = new URLSearchParams({
		query,
		include_adult: 'false',
		language: 'de-DE',
		page: String(page),
		api_key: key
	}).toString();
	return url;
}

export function bookSearchUrls(input: string, author: string, page: number, key: string) {
	const openLibrary = new URL('https://openlibrary.org/search.json');
	if (input) openLibrary.searchParams.set('q', input);
	if (author) openLibrary.searchParams.set('author', author);
	openLibrary.searchParams.set('page', String(page));
	openLibrary.searchParams.set('limit', String(pageSize));
	openLibrary.searchParams.set(
		'fields',
		[
			'key',
			'title',
			'subtitle',
			'author_name',
			'first_publish_year',
			'first_publish_date',
			'cover_i',
			'number_of_pages_median',
			'ratings_average',
			'subject'
		].join(',')
	);

	const google = new URL('https://www.googleapis.com/books/v1/volumes');
	google.search = new URLSearchParams({
		q: author ? `${input} inauthor:"${author.replaceAll('"', '')}"`.trim() : input,
		maxResults: String(pageSize),
		startIndex: String((page - 1) * pageSize),
		orderBy: 'relevance',
		projection: 'full',
		key
	}).toString();
	return { openLibrary, google };
}

export async function fetchSearchJson<T>(url: URL, headers?: HeadersInit): Promise<T> {
	const response = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
	if (!response.ok) throw new Error(`${url.hostname} returned ${response.status}`);
	return (await response.json()) as T;
}
