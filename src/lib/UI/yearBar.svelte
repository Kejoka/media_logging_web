<script lang="ts">
	import { tick } from 'svelte';
	export let years: any[];
	export let onSwitch: ((detail: { year: any }) => void) | undefined = undefined;
	let yearBar: HTMLDivElement;
	let activeYearButton: HTMLButtonElement;

	async function yearSwitch(year_index: number) {
		years.forEach((obj) => (obj.active = false));
		years[year_index].active = true;
		onSwitch?.({ year: years[year_index] });
		await tick();
		scrollToActive();
	}

	function scrollToActive() {
		if (yearBar && activeYearButton) {
			const offset =
				activeYearButton.offsetLeft - yearBar.offsetWidth / 2 + activeYearButton.offsetWidth / 2;
			yearBar.scrollTo({ left: offset, behavior: 'smooth' });
		}
	}

	$: if (years) {
		tick().then(() => {
			scrollToActive();
		});
	}
</script>

<div
	bind:this={yearBar}
	class="dock-sticky scrollbar-hide dock z-10 max-w-full overflow-x-auto overflow-y-hidden bg-base-200 shadow-[0_-4px_10px_rgba(0,0,0,0.3)]"
>
	{#each years as { year, active }, i}
		{#if active}
			<button
				class="dock-active min-w-20 pb-3 text-lg font-bold"
				on:click={() => yearSwitch(i)}
				bind:this={activeYearButton}
			>
				{year}
			</button>
		{:else}
			<button class="min-w-20 pb-3 text-sm" on:click={() => yearSwitch(i)}>
				{year}
			</button>
		{/if}
	{/each}
</div>

<style>
	:global(.dock.dock-sticky) {
		position: sticky;
		bottom: 0;
		left: 0;
		right: 0;
		z-index: 10;
		height: calc(4rem + var(--app-bottom));
		padding-bottom: calc(10px + var(--app-bottom));
	}

	:global(.ios-short-viewport .dock.dock-sticky) {
		height: 3rem;
		padding-block: 0;
	}

	:global(.ios-short-viewport .dock.dock-sticky > button) {
		margin-bottom: 0;
		padding-bottom: 6px;
	}
</style>
