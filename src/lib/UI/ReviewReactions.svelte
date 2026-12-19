<script lang="ts">
	import { getContext } from 'svelte';
	import type { Readable } from 'svelte/store';
	import { pushToast } from '../stores/toast';

	type Reaction = { emoji: string; username: string | null; mine: boolean };
	type ReactionStore = Readable<Record<number, Reaction[]>> & {
		react: (id: number, emoji: string | null) => Promise<void>;
	};

	let { id, owner }: { id: number; owner: boolean } = $props();
	const store = getContext<ReactionStore>('review-reactions');
	const palette =
		'👍 ❤️ 😂 😮 😢 👎 🔥 👏 😍 🤔 🙌 😭 💯 🫶 🤝 🥹 🫡 😎 🤩 🤯 🥳 🫠 😬 🙄 🤨 😅 😱 🤣 🥰 😤 😴 💀 🤡 👀 🧠 🫣 🤌 ✨ 💔 💜 💚 🩵 🌈 ⭐ 🏆 🍿 🎬 🎮 📚 🎧 🎵 🚀 🐐 🫂'.split(
			' '
		);
	const commonPalette = palette.slice(0, 9);
	let rows = $derived($store[id] ?? []);
	let mine = $derived(rows.find((row) => row.mine)?.emoji);
	let groups = $derived(
		[...new Set(rows.map((row) => row.emoji))]
			.map((emoji) => ({ emoji, people: rows.filter((row) => row.emoji === emoji) }))
			.sort((a, b) => b.people.length - a.people.length)
	);
	let root = $state<HTMLDivElement>();
	let dialog = $state<HTMLDialogElement>();
	let pickerOpen = $state(false);
	let moreOpen = $state(false);
	let saving = $state(false);
	let quickEmojis = $derived(
		mine && !commonPalette.includes(mine) ? [mine, ...commonPalette.slice(0, 8)] : commonPalette
	);

	function showPicker() {
		pickerOpen = true;
		moreOpen = false;
	}
	function togglePicker() {
		if (pickerOpen) {
			pickerOpen = false;
			moreOpen = false;
		} else {
			showPicker();
		}
	}
	function showPeople() {
		pickerOpen = false;
		dialog?.showModal();
	}
	function closeIfOutside(event: MouseEvent) {
		if (pickerOpen && !root?.contains(event.target as Node)) {
			pickerOpen = false;
			moreOpen = false;
		}
	}
	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			pickerOpen = false;
			moreOpen = false;
		}
	}
	async function select(emoji: string | null) {
		if (saving) return;
		saving = true;
		try {
			await store.react(id, emoji === mine ? null : emoji);
			pickerOpen = false;
			moreOpen = false;
		} catch (error) {
			console.error('Failed to save review reaction', error);
			pushToast(
				error instanceof Error && error.message === 'Review unavailable'
					? 'Diese Review kann aktuell keine Reaktion erhalten.'
					: 'Reaktion konnte nicht gespeichert werden.',
				'error'
			);
		} finally {
			saving = false;
		}
	}
</script>

<svelte:window onclick={closeIfOutside} onkeydown={handleKeydown} />

{#if !owner || rows.length}
	<div
		bind:this={root}
		class="relative mt-3 flex w-full flex-wrap items-center justify-center gap-2"
	>
		{#if !owner && !mine}
			<button
				type="button"
				class="grid h-9 w-9 place-items-center rounded-full text-primary transition hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
				aria-label="Reaktion hinzufügen"
				title="Reaktion hinzufügen"
				onclick={togglePicker}
			>
				<svg
					width="19"
					height="19"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="1.7"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<path d="M14 3.2a9 9 0 1 0 6.8 7.8M8 14q4 5 8 0M9 10h.1M15 10h.1M19 2v6m-3-3h6" />
				</svg>
			</button>
		{/if}

		{#each groups as group (group.emoji)}
			<div
				class="inline-flex items-center rounded-full border font-medium tabular-nums transition-colors focus-within:ring-2 focus-within:ring-primary/40 focus-within:ring-offset-1 focus-within:ring-offset-base-100 {mine ===
				group.emoji
					? 'border-primary/40 bg-primary/10 text-primary hover:bg-primary/15 hover:border-primary/60'
					: 'border-base-content/10 bg-base-content/5 text-base-content/75 hover:bg-base-content/10 hover:border-base-content/20'}"
			>
				<button
					type="button"
					class="rounded-l-full px-2 py-1 text-base transition"
					aria-label={owner
						? group.emoji + ' Reaktionen anzeigen'
						: mine === group.emoji
							? group.emoji + ' ausgewählt. Reaktion ändern oder entfernen'
							: group.emoji + ' als Reaktion auswählen'}
					onclick={() => {
						if (owner) showPeople();
						else if (mine === group.emoji) togglePicker();
						else void select(group.emoji);
					}}
				>
					{group.emoji}
				</button>
				<button
					type="button"
					class="rounded-r-full border-l border-current/15 px-2 py-1 text-sm leading-none transition"
					aria-label={group.people.length + ' Reaktionen anzeigen'}
					title="Wer hat reagiert?"
					onclick={showPeople}
				>
					{group.people.length}
				</button>
			</div>
		{/each}

		{#if pickerOpen}
			<div
				class="absolute bottom-full left-1/2 z-30 mb-2 w-[min(92vw,24rem)] -translate-x-1/2 rounded-2xl border border-base-content/10 bg-base-100 p-1.5 shadow-xl"
				role="group"
				aria-label="Reaktion auswählen"
			>
				<div class="flex items-center justify-between">
					{#each quickEmojis as emoji (emoji)}
						<button
							type="button"
							aria-pressed={mine === emoji}
							disabled={saving}
							class="grid h-7 w-7 shrink-0 place-items-center rounded-full text-xl transition hover:bg-base-content/10 active:scale-90 aria-pressed:bg-primary/15 aria-pressed:ring-1 aria-pressed:ring-primary sm:h-8 sm:w-8"
							aria-label={mine === emoji
								? emoji + ' ausgewählt, zum Entfernen tippen'
								: emoji + ' auswählen'}
							onclick={() => void select(emoji)}
						>
							{emoji}
						</button>
					{/each}
					<button
						type="button"
						class="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-base-content/10 text-primary transition hover:border-primary/40 hover:bg-primary/10 active:scale-95 sm:h-8 sm:w-8"
						aria-label={moreOpen ? 'Emoji-Auswahl schließen' : 'Mehr Emojis auswählen'}
						title={moreOpen ? 'Schließen' : 'Mehr Emojis'}
						onclick={() => (moreOpen = !moreOpen)}
					>
						<svg
							width="15"
							height="15"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
							aria-hidden="true"
						>
							{#if moreOpen}
								<path d="m6 6 12 12M18 6 6 18" />
							{:else}
								<path d="M12 5v14M5 12h14" />
							{/if}
						</svg>
					</button>
				</div>
				{#if moreOpen}
					<div class="mt-2 border-t border-base-content/10 pt-2">
						<div class="emoji-grid grid max-h-40 grid-cols-8 gap-0.5 overflow-y-auto">
							{#each palette as emoji (emoji)}
								<button
									type="button"
									aria-pressed={mine === emoji}
									disabled={saving}
									class="grid aspect-square w-full place-items-center rounded-full text-xl transition hover:bg-base-content/10 active:scale-90 aria-pressed:bg-primary/15 aria-pressed:ring-1 aria-pressed:ring-primary"
									aria-label={emoji}
									onclick={() => void select(emoji)}
								>
									{emoji}
								</button>
							{/each}
						</div>
					</div>
				{/if}
			</div>
		{/if}
	</div>

	<dialog
		bind:this={dialog}
		class="modal modal-bottom sm:modal-middle"
		aria-label="Review-Reaktionen"
	>
		<div class="modal-box max-w-sm border border-white/10 bg-base-100 p-4 shadow-xl">
			<div class="mb-3 flex items-center justify-between">
				<h3 class="font-semibold">Reaktionen · {rows.length}</h3>
				<button
					type="button"
					class="btn btn-circle btn-ghost btn-sm"
					aria-label="Schließen"
					onclick={() => dialog?.close()}
				>
					×
				</button>
			</div>
			{#each groups as group}
				<div class="flex items-start gap-3 border-t border-base-content/10 py-3">
					<span class="text-xl">{group.emoji}</span>
					<div class="min-w-0 flex-1 space-y-1">
						{#each group.people as person}
							<p class="flex min-w-0 items-center gap-1">
								<span class="min-w-0 flex-1 truncate" title={person.username || 'Unbekannt'}>
									{person.username || 'Unbekannt'}
								</span>
								{#if person.mine}<span class="shrink-0">(du)</span>{/if}
							</p>
						{/each}
					</div>
					<span class="text-sm text-base-content/60">{group.people.length}</span>
				</div>
			{/each}
		</div>
		<form method="dialog" class="modal-backdrop"><button>Schließen</button></form>
	</dialog>
{/if}

<style>
	.emoji-grid {
		scrollbar-width: thin;
		scrollbar-color: color-mix(in srgb, var(--color-base-content) 35%, transparent) transparent;
	}

	.emoji-grid::-webkit-scrollbar {
		width: 4px;
	}

	.emoji-grid::-webkit-scrollbar-track {
		background: transparent;
	}

	.emoji-grid::-webkit-scrollbar-thumb {
		border-radius: 9999px;
		background-color: color-mix(in srgb, var(--color-base-content) 35%, transparent);
	}

	.emoji-grid::-webkit-scrollbar-thumb:hover {
		background-color: color-mix(in srgb, var(--color-base-content) 55%, transparent);
	}
</style>
