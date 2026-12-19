import { recalculateRewatchForMedium } from '#lib/server/rewatch.ts';

/** @type {import('./$types').RequestHandler} */
export async function POST({ request, locals: { supabase, safeGetSession } }) {
	const req_body = (await request.json()) as {
		current_medium: string;
		medium_id: string;
		sync_timestamp: string;
	};
	const current_medium = req_body['current_medium'];
	const medium_id = req_body['medium_id'];
	const sync_timestamp = req_body['sync_timestamp'];
	const { session } = await safeGetSession();
	try {
		let error = await supabase.from('profiles').upsert({
			id: session?.user.id,
			updated_at: sync_timestamp
		});
		// Fetch medium information before deletion for activity logging and rewatch status recalculation
		const medium_to_delete = await supabase
			.from(current_medium)
			.select('*')
			.eq('id', medium_id)
			.single();
		// Perform the deletion
		error = await supabase.from(current_medium).delete().eq('id', medium_id);

		if (medium_to_delete.data && session?.user.id) {
			await recalculateRewatchForMedium(
				supabase,
				current_medium as 'games' | 'movies' | 'shows' | 'books' | 'music',
				session.user.id,
				medium_to_delete.data
			);
		}

		// Log activity for notifications
		if (!error.error) {
			await supabase
				.from('user_activities')
				.delete()
				.eq('user_id', session?.user.id)
				.neq('activity_type', 'reaction')
				.eq('details->>media_id', medium_id);
		}

		// Return both the deletion error and the updated entries for client-side sync
		return new Response(JSON.stringify(error));
	} catch (error) {
		console.log(`Error on Endpoint deleteMedium: \n ${error}`);
		return new Response(String(error));
	}
}
