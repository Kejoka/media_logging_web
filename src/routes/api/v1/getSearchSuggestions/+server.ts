import {
	gameSearchQuery,
	gameSearchDetails,
	tmdbSearchUrl,
	bookSearchUrls,
	fetchSearchJson
} from '#lib/server/search.js';
import { musicSearchParams, musicPage, type MusicReleaseGroup } from '#lib/musicSearch.js';
import {
	PRIVATE_IGDB_CLIENT,
	PRIVATE_IGDB_SECRET,
	PRIVATE_IGDB_TOKEN,
	PRIVATE_TMDB_V3_KEY,
	PRIVATE_GOOGLE_BOOKS_KEY,
	PRIVATE_OPENLIBRARY_CONTACT_EMAIL,
	PRIVATE_MUSICBRAINZ_CONTACT
} from '$app/env/private';
import { PUBLIC_IGDB_SUPABASE } from '$app/env/public';
import type { mediaObject, MovieResult, TvResult } from '#lib/dbUtils.js';
import movieGenres from '#lib/movieGenres.js';
import tvGenres from '#lib/tvGenres.js';
import { delay, format_music_genres } from '#lib/utils.js';
import { MusicBrainzApi } from 'musicbrainz-api';

const RETRIES: number = 3;
const OPENLIBRARY_CONTACT_EMAIL = PRIVATE_OPENLIBRARY_CONTACT_EMAIL;
const MUSICBRAINZ_CONTACT =
	PRIVATE_MUSICBRAINZ_CONTACT || OPENLIBRARY_CONTACT_EMAIL || 'media-logging-web';
const musicBrainzApi = new MusicBrainzApi({
	appName: 'media-logging-web',
	appVersion: import.meta.env.VITE_APP_VERSION || '0.0.1',
	appContactInfo: MUSICBRAINZ_CONTACT
});

type OpenLibraryDoc = {
	key?: string;
	title?: string;
	subtitle?: string;
	author_name?: string[];
	first_publish_year?: number;
	first_publish_date?: string;
	cover_i?: number;
	number_of_pages_median?: number;
	ratings_average?: number;
	subject?: string[];
};

type OpenLibrarySearchResponse = {
	docs?: OpenLibraryDoc[];
};

type GoogleBookVolume = {
	id?: string;
	volumeInfo?: {
		title?: string;
		subtitle?: string;
		authors?: string[];
		publishedDate?: string;
		pageCount?: number;
		averageRating?: number;
		categories?: string[];
		imageLinks?: { thumbnail?: string; smallThumbnail?: string };
	};
};

type GoogleBooksResponse = {
	items?: GoogleBookVolume[];
};

const BOOK_GENRE_RULES: Array<[string, string[]]> = [
	['Science Fiction', ['science fiction', 'science fantasy', 'sci fi', 'scifi', 'dystopian']],
	['Fantasy', ['fantasy', 'magic', 'magical', 'litrpg', 'sword and sorcery']],
	['Thriller', ['thriller', 'suspense', 'spy stories', 'espionage']],
	['Krimi', ['detective', 'murder', 'crime', 'criminal', 'mystery fiction']],
	['Mystery', ['mystery', 'detective']],
	['Romantik', ['romance', 'love stories']],
	['Historischer Roman', ['historical fiction', 'history fiction']],
	['Biografie', ['biography', 'biographies']],
	['Autobiografie', ['autobiography', 'autobiographies', 'memoir']],
	['Psychologie', ['psychology', 'psychological']],
	['Selbsthilfe', ['self-help', 'self help']],
	['Wirtschaft', ['business', 'economics', 'finance', 'management']],
	['Wissenschaft', ['popular science', 'technology', 'mathematics', 'physics', 'biology']],
	['Geschichte', ['history', 'historical']],
	['Kinderbuch', ['juvenile fiction', 'children', 'children’s', "children's"]],
	['Jugendbuch', ['young adult', 'juvenile literature', 'teen']],
	['Manga/Comic', ['comic', 'comics', 'manga', 'graphic novel']],
	['Lyrik', ['poetry', 'poems']],
	['Sachbuch', ['nonfiction', 'non-fiction', 'non fiction']],
	['Belletristik', ['fiction', 'literature', 'novel']]
];

function getOpenLibraryHeaders() {
	const headers: Record<string, string> = {
		Accept: 'application/json',
		'User-Agent': OPENLIBRARY_CONTACT_EMAIL
			? `media-logging-web/1.0 (${OPENLIBRARY_CONTACT_EMAIL})`
			: 'media-logging-web/1.0'
	};

	if (OPENLIBRARY_CONTACT_EMAIL) {
		headers.From = OPENLIBRARY_CONTACT_EMAIL;
	}

	return headers;
}

function normalizeOpenLibraryWorkId(key: string | undefined) {
	if (!key) {
		return null;
	}

	const match = key.match(/OL\d+W/);
	return match?.[0] ?? null;
}

function toOpenLibraryRelease(doc: OpenLibraryDoc) {
	const publishedDate = doc.first_publish_date?.trim();
	if (publishedDate) {
		const parsed = new Date(publishedDate);
		if (!Number.isNaN(parsed.getTime())) {
			return parsed.toISOString();
		}
	}

	if (typeof doc.first_publish_year === 'number' && Number.isFinite(doc.first_publish_year)) {
		return new Date(Date.UTC(doc.first_publish_year, 0, 1)).toISOString();
	}

	return null;
}

function normalizeSubject(subject: string) {
	return subject
		.toLowerCase()
		.replace(/^(?:subject|genre|series|place|person|time):/i, '')
		.replace(/[_-]+/g, ' ')
		.trim();
}

function mapOpenLibrarySubjectsToGenres(subjects: string[] | undefined) {
	if (!subjects?.length) {
		return undefined;
	}

	const normalizedSubjects = subjects.map(normalizeSubject).filter(Boolean);
	const genres: string[] = [];

	for (const [genre, needles] of BOOK_GENRE_RULES) {
		if (normalizedSubjects.some((subject) => needles.some((needle) => subject.includes(needle)))) {
			genres.push(genre);
		}
	}

	return genres.length ? genres.slice(0, 4).join(', ') : undefined;
}

function mapOpenLibraryDocToMedia(doc: OpenLibraryDoc): mediaObject | null {
	const workId = normalizeOpenLibraryWorkId(doc.key);
	if (!workId || !doc.title) {
		return null;
	}

	return {
		gbid: workId,
		title: doc.title,
		subtitle: doc.subtitle,
		author: doc.author_name?.join(', '),
		release: toOpenLibraryRelease(doc) ?? undefined,
		image: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : undefined,
		pagecount: doc.number_of_pages_median,
		averagerating:
			typeof doc.ratings_average === 'number' ? Number(doc.ratings_average.toFixed(1)) : undefined,
		genres: mapOpenLibrarySubjectsToGenres(doc.subject)
	};
}

function toBookRelease(value?: string) {
	if (!value) return undefined;
	const match = value.match(/^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?/);
	if (!match) return undefined;
	const date = new Date(
		Date.UTC(Number(match[1]), Number(match[2] || 1) - 1, Number(match[3] || 1))
	);
	return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function mapGoogleBookToMedia(volume: GoogleBookVolume): mediaObject | null {
	const info = volume.volumeInfo;
	if (!volume.id || !info?.title) return null;
	return {
		gbid: volume.id,
		title: info.title,
		subtitle: info.subtitle,
		author: info.authors?.join(', '),
		release: toBookRelease(info.publishedDate),
		image: (info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail)?.replace(
			/^http:/,
			'https:'
		),
		pagecount: info.pageCount,
		averagerating: info.averageRating,
		genres: info.categories?.slice(0, 4).join(', ')
	};
}

function normalizeBookText(value?: string) {
	return (value || '')
		.toLocaleLowerCase('de-DE')
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^\p{L}\p{N}]+/gu, ' ')
		.trim();
}

function titleRelevance(title: string, query: string) {
	const normalizedTitle = normalizeBookText(title);
	const normalizedQuery = normalizeBookText(query);
	if (!normalizedTitle || !normalizedQuery) return 0;
	if (normalizedTitle === normalizedQuery) return 1;
	if (normalizedTitle.startsWith(normalizedQuery)) return 0.92;
	if (normalizedTitle.includes(normalizedQuery)) return 0.82;
	const queryTokens = normalizedQuery.split(' ');
	const titleTokens = new Set(normalizedTitle.split(' '));
	return (0.75 * queryTokens.filter((token) => titleTokens.has(token)).length) / queryTokens.length;
}

function mergeBookResults(results: mediaObject[], query: string) {
	const merged = new Map<string, mediaObject>();
	for (const result of results) {
		const key = `${normalizeBookText(result.title)}|${normalizeBookText(result.author)}`;
		const existing = merged.get(key);
		if (
			!existing ||
			Object.values(result).filter(Boolean).length > Object.values(existing).filter(Boolean).length
		) {
			const combined = { ...existing };
			for (const [field, value] of Object.entries(result)) {
				if (value !== undefined && value !== null && value !== '') {
					combined[field as keyof mediaObject] = value as never;
				}
			}
			merged.set(key, combined);
		}
	}
	return [...merged.values()].sort(
		(a, b) => titleRelevance(b.title || '', query) - titleRelevance(a.title || '', query)
	);
}

function toMusicReleaseDate(value?: string) {
	if (!value) return null;
	const match = value.match(/^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?/);
	if (!match) return null;
	const year = Number(match[1]);
	const month = Number(match[2] || 1);
	const day = Number(match[3] || 1);
	const date = new Date(Date.UTC(year, month - 1, day));
	return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function mapMusicReleaseGroupToMedia(group: MusicReleaseGroup): mediaObject | null {
	const musicType = group['primary-type']?.toLowerCase();
	if (!group.id || !group.title || !['album', 'ep', 'single'].includes(musicType || '')) {
		return null;
	}

	const genres = format_music_genres(
		(group.genres || group.tags || [])
			.map((entry) => entry.name?.trim())
			.filter((entry): entry is string => Boolean(entry))
			.slice(0, 5)
			.join(', ')
	);
	const rating = group.rating?.value;

	return {
		mbid: group.id,
		image: `https://coverartarchive.org/release-group/${encodeURIComponent(group.id)}/front-250`,
		title: group.title,
		artist: group['artist-credit']
			?.map((credit) => credit.name?.trim())
			.filter(Boolean)
			.join(', '),
		music_type: musicType,
		release: toMusicReleaseDate(group['first-release-date']) || undefined,
		genres,
		averagerating: typeof rating === 'number' ? Number((rating * 2).toFixed(1)) : undefined
	};
}

/** @type {import('./$types').RequestHandler} */
export async function POST({ request, locals: { supabase, safeGetSession } }) {
	const { session } = await safeGetSession();
	const request_body = (await request.json()) as {
		search_val: string;
		search_author?: string;
		last_search_page: number;
		current_medium: string;
	};
	const search_val = request_body.search_val?.trim() ?? '';
	const search_author = request_body.search_author?.trim() ?? '';
	const search_page = request_body.last_search_page;
	const current_medium = request_body.current_medium;
	if (!search_val && !(current_medium === 'books' && search_author)) return Response.json([]);
	if (!Number.isSafeInteger(search_page) || search_page < 1)
		return Response.json([], { status: 400 });
	let try_count = 0;
	while (try_count < RETRIES) {
		try {
			const search_results: mediaObject[] = [];
			switch (current_medium) {
				case 'games':
					// IGDB tokens can expire between requests. We keep one shared token in Supabase
					// and refresh it only when expired to avoid unnecessary auth requests.
					let igdb_token: string = '';
					if (PUBLIC_IGDB_SUPABASE == 'true') {
						const sync_timestamp = new Date();
						const igdb_token_store_record: {
							id: number;
							token: string;
							created: string;
							expires_in: number;
						} = (await supabase.from('igdb_store').select().single()).data;
						if (!igdb_token_store_record) {
							console.log('No igdb data stored yet, requesting new token..');
							const token_refresh_request = (await fetch(
								`https://id.twitch.tv/oauth2/token?client_id=${PRIVATE_IGDB_CLIENT}&client_secret=${PRIVATE_IGDB_SECRET}&grant_type=client_credentials`,
								{
									method: 'POST',
									headers: {
										Accept: 'application/json'
									}
								}
							).then(async (res) => await res.json())) as {
								access_token: string;
								expires_in: number;
								[token: string]: any;
							};
							try {
								const res = await supabase.from('igdb_store').insert({
									token: token_refresh_request.access_token,
									created: sync_timestamp.toISOString(),
									expires_in: token_refresh_request.expires_in
								});
								console.log('Added new token to supabase');
								igdb_token = token_refresh_request.access_token;
							} catch (error) {
								console.log(error);
							}
						} else {
							console.log('Stored idgb token found');
							const expire_date_check = new Date(igdb_token_store_record.created);
							expire_date_check.setSeconds(
								expire_date_check.getSeconds() + igdb_token_store_record.expires_in
							);
							// Refresh only when needed so all requests can keep using the same valid token.
							if (expire_date_check < sync_timestamp) {
								console.log('Token has already expired. Requesting new token...');
								const token_refresh_request = (await fetch(
									`https://id.twitch.tv/oauth2/token?client_id=${PRIVATE_IGDB_CLIENT}&client_secret=${PRIVATE_IGDB_SECRET}&grant_type=client_credentials`,
									{
										method: 'POST',
										headers: {
											Accept: 'application/json'
										}
									}
								).then(async (res) => await res.json())) as {
									access_token: string;
									expires_in: number;
									[token: string]: any;
								};
								try {
									const res = await supabase
										.from('igdb_store')
										.update({
											token: token_refresh_request.access_token,
											created: sync_timestamp.toISOString(),
											expires_in: token_refresh_request.expires_in
										})
										.eq('id', igdb_token_store_record.id);
									console.log('Supabase Token has been updated');
									igdb_token = token_refresh_request.access_token;
								} catch (error) {
									console.log(error);
								}
							} else {
								console.log('Supabase token has not expired yet. Using said token..');
								igdb_token = igdb_token_store_record.token;
							}
						}
					} else {
						if (!PRIVATE_IGDB_TOKEN) throw new Error('Missing IGDB token');
						igdb_token = PRIVATE_IGDB_TOKEN;
					}
					const res = await fetch('https://api.igdb.com/v4/games', {
						method: 'POST',
						headers: {
							'Client-ID': PRIVATE_IGDB_CLIENT,
							Authorization: `Bearer ${igdb_token}`,
							Accept: 'application/json'
						},
						body: gameSearchQuery(search_val, search_page)
					});
					if (!res.ok) throw new Error(`IGDB returned ${res.status}`);
					const igdb_search_response: any[] = await res.json();
					igdb_search_response.forEach((result) => {
						let release_date_iso_format;
						if (
							result.first_release_date &&
							!isNaN(new Date(result.first_release_date * 1000).getTime())
						) {
							release_date_iso_format = new Date(result.first_release_date * 1000).toISOString();
						} else {
							release_date_iso_format = null;
						}
						let genres: string[] = [];
						result.genres?.forEach((genre: { id: number; name: string }) => {
							genres.push(genre.name);
						});
						search_results.push({
							igdbid: result.id,
							title: result.name,
							image: `https://images.igdb.com/igdb/image/upload/t_cover_big/${result.cover.image_id}.jpg`,
							release: release_date_iso_format,
							genres: genres.join(', '),
							...gameSearchDetails(result),
							averagerating: result.total_rating
						} as mediaObject);
					});
					return new Response(JSON.stringify(search_results));
				case 'movies':
				case 'shows': {
					const movie = current_medium === 'movies';
					const url = tmdbSearchUrl(
						movie ? 'movie' : 'tv',
						search_val,
						search_page,
						PRIVATE_TMDB_V3_KEY
					);
					const { results } = await fetchSearchJson<{ results: (MovieResult | TvResult)[] }>(url);
					const genres = movie ? movieGenres.genres : tvGenres.genres;
					return Response.json(
						results.map((result) => {
							const film = result as MovieResult;
							const show = result as TvResult;
							const date = movie ? film.release_date : show.first_air_date;
							return {
								tmdbid: result.id,
								title: movie ? film.title || film.original_title : show.name || show.original_name,
								image: result.poster_path
									? `https://image.tmdb.org/t/p/w154/${result.poster_path.replace(/^\/+/, '')}`
									: undefined,
								release: date && !isNaN(Date.parse(date)) ? new Date(date).toISOString() : null,
								genres: (result.genre_ids || [])
									.map((id) => genres.find((genre) => genre.id === id)?.name)
									.filter(Boolean)
									.join(', '),
								averagerating: result.vote_average
							};
						})
					);
				}
				case 'books': {
					const { openLibrary, google } = bookSearchUrls(
						search_val,
						search_author,
						search_page,
						PRIVATE_GOOGLE_BOOKS_KEY
					);
					const [libraryResult, googleResult] = await Promise.allSettled([
						fetchSearchJson<OpenLibrarySearchResponse>(openLibrary, getOpenLibraryHeaders()).then(
							(data) => (data.docs ?? []).map(mapOpenLibraryDocToMedia)
						),
						fetchSearchJson<GoogleBooksResponse>(google).then((data) =>
							(data.items ?? []).map(mapGoogleBookToMedia)
						)
					]);
					if (libraryResult.status === 'rejected' && googleResult.status === 'rejected') {
						throw new Error('Both book providers unavailable');
					}
					const candidates = [libraryResult, googleResult]
						.flatMap((result) => (result.status === 'fulfilled' ? result.value : []))
						.filter((book): book is mediaObject => book !== null);
					// Both providers advance independently. Truncating the merged page loses books.
					return Response.json(mergeBookResults(candidates, search_val));
				}
				case 'music': {
					const params = musicSearchParams(search_val, search_page);
					if (!params) return Response.json([]);
					const response = await musicBrainzApi.search('release-group', {
						...params,
						inc: ['artist-credits', 'genres', 'ratings']
					});
					const groups = (response['release-groups'] || []) as MusicReleaseGroup[];
					const candidates = musicPage(groups, search_val, search_page)
						.map(mapMusicReleaseGroupToMedia)
						.filter((item): item is mediaObject => item !== null);
					return Response.json(candidates);
				}
				default:
					return Response.json([], { status: 400 });
			}
		} catch {
			try_count++;
			if (try_count < RETRIES) await delay(1000);
		}
	}
	return Response.json({ error: 'Search unavailable' }, { status: 502 });
}
