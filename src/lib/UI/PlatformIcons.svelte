<script lang="ts">
	import { platformIcons } from '#lib/platformIcons.js';

	export let platforms: string | null | undefined;

	const limit = 6;
	$: icons = platformIcons(platforms);
</script>

{#if icons.length}
	<span class="flex max-w-full items-center gap-1.5 text-base-content/75" title={platforms}>
		<span class="sr-only">Plattformen: {platforms}</span>
		{#each icons.slice(0, limit) as icon}
			<svg aria-hidden="true" class="size-4 fill-current">
				<use href={`/game-platforms.svg#${icon}`} />
			</svg>
		{/each}
		{#if icons.length > limit}
			<span aria-hidden="true" class="text-xs font-medium">+{icons.length - limit}</span>
		{/if}
	</span>
{/if}
