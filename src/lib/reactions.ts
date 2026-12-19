import { writable } from 'svelte/store';
import type { SupabaseClient } from '@supabase/supabase-js';

export type Reaction = { emoji: string; username: string | null; mine: boolean };
type Row = { entry_id: number; reactions: Reaction[] };

// One request for the visible list, shared by every card. Discard stale responses
// when navigating between profiles, years or media types.
export function createReactions(client: SupabaseClient) {
	const { subscribe, set } = writable<Record<number, Reaction[]>>({});
	let version = 0;
	let kind = '';
	let ids: number[] = [];
	async function refresh() {
		const request = ++version;
		if (!ids.length) return;
		const { data, error } = await client.rpc('review_reactions', { kind, entry_ids: ids });
		if (request !== version) return;
		if (error) {
			console.warn('Reaktionen konnten nicht geladen werden.', error.message);
			return;
		}
		set(Object.fromEntries((data as Row[]).map((row) => [row.entry_id, row.reactions])));
	}
	return {
		subscribe,
		load(type: string, entries: number[]) {
			if (kind !== type) set({});
			kind = type;
			ids = entries;
			void refresh();
		},
		async react(id: number, emoji: string | null) {
			const { error } = await client.rpc('set_review_reaction', { kind, entry_id: id, emoji });
			if (error) throw error;
			await refresh();
		}
	};
}
