<script lang="ts">
	import type { mediaObject } from '#lib/dbUtils.js';
	import PlatformIcons from './PlatformIcons.svelte';

	export let suggestion: mediaObject;
	export let onSelect: () => void;

	$: year = suggestion.release && new Date(suggestion.release).getUTCFullYear();
</script>

<button
	type="button"
	on:click={onSelect}
	class="flex w-full items-center gap-3 rounded-xl border border-base-content/8 bg-base-200/70 p-2.5 text-left transition-colors hover:border-[#86aee2]/40 hover:bg-base-300 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#86aee2] active:bg-base-300"
>
	<img
		loading="lazy"
		src={suggestion.image || '/placeholder.png'}
		alt=""
		class="h-[76px] w-14 shrink-0 rounded-md bg-base-300 object-cover shadow-sm"
		on:error={(event) => {
			if (
				event.currentTarget instanceof HTMLImageElement &&
				!event.currentTarget.src.endsWith('/placeholder.png')
			)
				event.currentTarget.src = '/placeholder.png';
		}}
	/>
	<span class="flex min-w-0 flex-1 flex-col items-start gap-1.5">
		<span
			class="line-clamp-2 text-[0.9375rem] leading-[1.2] font-semibold tracking-tight break-words"
		>
			{suggestion.title}
		</span>
		{#if year || suggestion.gameTypeLabel}
			<span class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-4">
				{#if year}<span class="text-base-content/75 tabular-nums">{year}</span>{/if}
				{#if suggestion.gameTypeLabel}
					<span
						class="rounded-md bg-[#86aee2]/10 px-1.5 py-0.5 text-[0.6875rem] font-semibold text-[#a6c8f4]"
					>
						{suggestion.gameTypeLabel}
					</span>
				{/if}
			</span>
		{/if}
		<PlatformIcons platforms={suggestion.platforms} />
	</span>
</button>
