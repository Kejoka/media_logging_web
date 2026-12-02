<script lang="ts">
	import type { mediaObject } from '#lib/dbUtils.ts';
	import Analytics from '#lib/Icons/analytics.svelte';
	import CalendarCheck from '#lib/Icons/calendar_check.svelte';
	import Category from '#lib/Icons/category.svelte';
	import Difference from '#lib/Icons/difference.svelte';
	import DoubleStar from '#lib/Icons/double_star.svelte';
	import Pages from '#lib/Icons/pages.svelte';
	import Person from '#lib/Icons/person.svelte';
	import Repeat from '#lib/Icons/repeat_stats.svelte';
	import ThumbDown from '#lib/Icons/thumb_down.svelte';
	import ThumbUp from '#lib/Icons/thumb_up.svelte';
	import Star from '#lib/Icons/star.svelte';
	import Sum from '#lib/Icons/sum.svelte';
	import Trophy from '#lib/Icons/trophy.svelte';
	export let media_data: mediaObject[];
	export let stat_type: string;
	export let stat_title: string;
	export let stat_desc: string;
	export let stat_lookup_field: 'igdbid' | 'tmdbid' | 'gbid' | 'mbid' | 'title' = 'title';
	let stat_value: string;
	let stat_exists: boolean = false;
	let unique = {};

	function getReplayKey(medium: mediaObject): string | null {
		if (stat_lookup_field === 'title') {
			return medium.title?.trim().length ? medium.title.trim().toLowerCase() : null;
		}

		const lookupValue = medium[stat_lookup_field];
		if (lookupValue === null || lookupValue === undefined || String(lookupValue).length === 0) {
			return medium.title?.trim().length ? medium.title.trim().toLowerCase() : null;
		}

		return String(lookupValue);
	}
	if (stat_type === 'added_in_release_year') {
		const filtered_media_data_length = media_data.filter(
			(medium) => medium.added?.substring(0, 4) === medium.release?.substring(0, 4)
		).length;
		stat_value = ((filtered_media_data_length / media_data.length) * 100).toFixed(1) + '%';
		stat_exists = true;
	} else if (stat_type === 'rating_below_average_percentage') {
		const comparable_media = media_data.filter(
			(medium) =>
				medium.rating && medium.rating != 0 && medium.averagerating && !isNaN(medium.averagerating)
		);
		if (comparable_media.length != 0) {
			const lower_count = comparable_media.filter(
				(medium) => medium.rating! * 2 < medium.averagerating!
			).length;
			stat_value = `${((lower_count / comparable_media.length) * 100).toFixed(1)}%`;
			stat_exists = true;
		}
	} else if (stat_type === 'rating_above_average_percentage') {
		const comparable_media = media_data.filter(
			(medium) =>
				medium.rating && medium.rating != 0 && medium.averagerating && !isNaN(medium.averagerating)
		);
		if (comparable_media.length != 0) {
			const higher_or_equal_count = comparable_media.filter(
				(medium) => medium.rating! * 2 >= medium.averagerating!
			).length;
			stat_value = `${((higher_or_equal_count / comparable_media.length) * 100).toFixed(1)}%`;
			stat_exists = true;
		}
	} else if (stat_type === 'average_rating_user') {
		stat_value =
			(
				media_data.reduce((x, y) => x + (y.rating ? y.rating * 2 : 0), 0) /
				media_data.filter((medium) => medium.rating && medium.rating != 0).length
			).toFixed(1) + ' / 10';
		if (
			!isNaN(
				media_data.reduce((x, y) => x + (y.rating ? y.rating * 2 : 0), 0) /
					media_data.filter((medium) => medium.rating && medium.rating != 0).length
			)
		) {
			stat_exists = true;
		}
	} else if (stat_type === 'average_rating_web') {
		stat_value =
			(
				media_data.reduce(
					(x, y) => x + (y.averagerating && !isNaN(y.averagerating) ? y.averagerating : 0),
					0
				) /
				media_data.filter(
					(medium) =>
						medium.averagerating && !isNaN(medium.averagerating) && medium.averagerating != 0
				).length
			).toFixed(1) + ' / 10';
		if (
			!isNaN(
				media_data.reduce(
					(x, y) => x + (y.averagerating && !isNaN(y.averagerating) ? y.averagerating : 0),
					0
				) /
					media_data.filter(
						(medium) =>
							medium.averagerating && !isNaN(medium.averagerating) && medium.averagerating != 0
					).length
			)
		) {
			stat_exists = true;
		}
	} else if (stat_type === 'trophy_rate') {
		stat_value =
			media_data.filter((medium) => medium.trophy && medium.trophy == 1).length +
			' (' +
			(
				(media_data.filter((medium) => medium.trophy && medium.trophy == 1).length /
					media_data.length) *
				100
			).toFixed(2) +
			'%)';
		stat_exists = true;
	} else if (stat_type === 'page_count') {
		stat_value = String(
			media_data.reduce((x, y) => x + (y.pagecount ? Number(y.pagecount) : 0), 0)
		);
		stat_exists = true;
	} else if (stat_type === 'author_count') {
		stat_value = String(
			media_data
				.flatMap((medium) => medium.author?.split(','))
				.map((author) => author?.trim())
				.filter((author, index, self) => index == self.indexOf(author)).length
		);
		stat_exists = true;
	} else if (stat_type === 'music_type_count') {
		const counts = new Map<string, number>();
		for (const medium of media_data) {
			const type =
				medium.music_type === 'ep' ? 'EP' : medium.music_type === 'single' ? 'Singles' : 'Alben';
			counts.set(type, (counts.get(type) || 0) + 1);
		}
		stat_value = [...counts.entries()]
			.sort(([, left], [, right]) => right - left)
			.map(([label, count]) => `${label}: ${count}`)
			.join(' · ');
		stat_exists = media_data.length > 0;
	} else if (stat_type === 'rating_difference') {
		const diff_list = media_data
			.map((medium) =>
				medium.rating && medium.rating != 0 && medium.averagerating && !isNaN(medium.averagerating)
					? medium.rating * 2 - medium.averagerating
					: NaN
			)
			.filter((diff) => !isNaN(diff));
		if (diff_list.length != 0) {
			stat_value = String(
				Math.abs(diff_list.reduce((x, y) => x + y) / diff_list.length).toFixed(2)
			);
			if (diff_list.reduce((x, y) => x + y) < 0) {
				stat_value += ' weniger';
			} else if (diff_list.reduce((x, y) => x + y) > 0) {
				stat_value += ' mehr';
			} else {
				stat_value = 'Kein Unterschied';
			}
			stat_exists = true;
		}
	} else if (stat_type === 'replayed_media') {
		const replay_counts = new Map<string, number>();
		for (const medium of media_data) {
			const replay_key = getReplayKey(medium);
			if (!replay_key) {
				continue;
			}
			replay_counts.set(replay_key, (replay_counts.get(replay_key) || 0) + 1);
		}
		stat_value = String([...replay_counts.values()].filter((count) => count > 1).length);
		stat_exists = true;
	} else if (stat_type === 'total_amount') {
		stat_value = String(media_data.length);
		stat_exists = true;
	}
</script>

{#if stat_exists}
	{#key unique}
		<div class="mx-2 mb-2 rounded-lg bg-base-100">
			<div class="stats w-full">
				<div class="stat">
					<div class="stat-figure text-base">
						{#if stat_type === 'page_count'}
							<Pages></Pages>
						{:else if stat_type === 'author_count'}
							<Person></Person>
						{:else if stat_type === 'music_type_count'}
							<Category></Category>
						{:else if stat_type === 'added_in_release_year'}
							<CalendarCheck></CalendarCheck>
						{:else if stat_type === 'genre_ranking'}
							<Category></Category>
						{:else if stat_type === 'average_rating_user'}
							<Star></Star>
						{:else if stat_type === 'average_rating_web'}
							<DoubleStar></DoubleStar>
						{:else if stat_type === 'trophy_rate'}
							<Trophy styling={'inline-block h-8 w-8 stroke-current'}></Trophy>
						{:else if stat_type === 'rating_difference'}
							<Difference></Difference>
						{:else if stat_type === 'rating_below_average_percentage'}
							<ThumbDown></ThumbDown>
						{:else if stat_type === 'rating_above_average_percentage'}
							<ThumbUp></ThumbUp>
						{:else if stat_type === 'replayed_media'}
							<Repeat></Repeat>
						{:else if stat_type === 'total_amount'}
							<Sum></Sum>
						{:else}
							<Analytics></Analytics>
						{/if}
					</div>
					<div class="stat-title">{stat_title}</div>
					<div class="stat-value">{stat_value}</div>
					<div class="stat-desc max-w-full wrap-break-word whitespace-normal">{stat_desc}</div>
				</div>
			</div>
		</div>
	{/key}
{/if}
