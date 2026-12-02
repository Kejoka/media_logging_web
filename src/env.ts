import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	PRIVATE_IGDB_CLIENT: {},
	PRIVATE_IGDB_SECRET: {},
	PRIVATE_IGDB_TOKEN: { schema: (value) => value },
	PRIVATE_TMDB_V3_KEY: {},
	PRIVATE_GOOGLE_BOOKS_KEY: {},
	PRIVATE_OPENLIBRARY_CONTACT_EMAIL: { schema: (value) => value },
	PRIVATE_MUSICBRAINZ_CONTACT: { schema: (value) => value },
	PUBLIC_IGDB_SUPABASE: { public: true, schema: (value) => value },
	PUBLIC_SUPABASE_URL: { public: true },
	PUBLIC_SUPABASE_PUBLISHABLE_KEY: { public: true }
});
