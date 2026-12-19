<script lang="ts">
	import { onDestroy, onMount, tick } from 'svelte';

	export let value: Date = new Date();
	export let min: Date = new Date(1888, 9, 14);
	export let max: Date = new Date();
	export let label = 'Datum';
	export let className = '';

	const ITEM_HEIGHT = 36;
	const SCROLL_SETTLE_DELAY = 140;
	const PIXEL_WHEEL_IDLE_DELAY = 100;
	type WheelColumn = 'day' | 'month' | 'year';

	let dayScroller: HTMLDivElement;
	let monthScroller: HTMLDivElement;
	let yearScroller: HTMLDivElement;

	let selectedYear = new Date().getFullYear();
	let selectedMonth = new Date().getMonth();
	let selectedDay = new Date().getDate();
	let yearScrollTimeout: ReturnType<typeof setTimeout> | null = null;
	let monthScrollTimeout: ReturnType<typeof setTimeout> | null = null;
	let dayScrollTimeout: ReturnType<typeof setTimeout> | null = null;
	let pixelWheelTimeouts: Record<WheelColumn, ReturnType<typeof setTimeout> | null> = {
		day: null,
		month: null,
		year: null
	};
	let pixelWheelActive: Record<WheelColumn, boolean> = {
		day: false,
		month: false,
		year: false
	};

	const monthNames = [
		'Januar',
		'Februar',
		'März',
		'April',
		'Mai',
		'Juni',
		'Juli',
		'August',
		'September',
		'Oktober',
		'November',
		'Dezember'
	];

	$: minDate = new Date(min.getFullYear(), min.getMonth(), min.getDate());
	$: maxDate = new Date(max.getFullYear(), max.getMonth(), max.getDate());
	$: if (maxDate < minDate) {
		maxDate = new Date(minDate);
	}

	$: years = Array.from(
		{ length: maxDate.getFullYear() - minDate.getFullYear() + 1 },
		(_, index) => minDate.getFullYear() + index
	);

	$: months = getMonthOptions(selectedYear);
	$: days = getDayOptions(selectedYear, selectedMonth);
	$: {
		const externalDate = clampDate(value);
		if (
			externalDate.getFullYear() !== selectedYear ||
			externalDate.getMonth() !== selectedMonth ||
			externalDate.getDate() !== selectedDay
		) {
			selectedYear = externalDate.getFullYear();
			selectedMonth = externalDate.getMonth();
			selectedDay = externalDate.getDate();
			void tick().then(syncAllScrollers);
		}
	}

	onMount(() => {
		const safe = clampDate(value);
		selectedYear = safe.getFullYear();
		selectedMonth = safe.getMonth();
		selectedDay = safe.getDate();
		void tick().then(syncAllScrollers);
	});

	onDestroy(() => {
		if (yearScrollTimeout) {
			clearTimeout(yearScrollTimeout);
		}
		if (monthScrollTimeout) {
			clearTimeout(monthScrollTimeout);
		}
		if (dayScrollTimeout) {
			clearTimeout(dayScrollTimeout);
		}
		for (const timeout of Object.values(pixelWheelTimeouts)) {
			if (timeout) {
				clearTimeout(timeout);
			}
		}
	});

	function clampDate(date: Date): Date {
		const normalized = new Date(date.getFullYear(), date.getMonth(), date.getDate());
		if (normalized < minDate) {
			return new Date(minDate);
		}
		if (normalized > maxDate) {
			return new Date(maxDate);
		}
		return normalized;
	}

	function getMonthOptions(year: number): number[] {
		let start = 0;
		let end = 11;
		if (year === minDate.getFullYear()) {
			start = minDate.getMonth();
		}
		if (year === maxDate.getFullYear()) {
			end = maxDate.getMonth();
		}
		return Array.from({ length: end - start + 1 }, (_, index) => start + index);
	}

	function getDayOptions(year: number, month: number): number[] {
		let start = 1;
		let end = new Date(year, month + 1, 0).getDate();
		if (year === minDate.getFullYear() && month === minDate.getMonth()) {
			start = minDate.getDate();
		}
		if (year === maxDate.getFullYear() && month === maxDate.getMonth()) {
			end = maxDate.getDate();
		}
		return Array.from({ length: end - start + 1 }, (_, index) => start + index);
	}

	function setToday() {
		const today = clampDate(new Date());
		selectedYear = today.getFullYear();
		selectedMonth = today.getMonth();
		selectedDay = today.getDate();
		void tick().then(syncAllScrollers);
		applyCurrentSelection();
	}

	function applyCurrentSelection() {
		value = clampDate(new Date(selectedYear, selectedMonth, selectedDay));
	}

	function syncAllScrollers() {
		syncScroller(yearScroller, years.indexOf(selectedYear));
		syncScroller(monthScroller, months.indexOf(selectedMonth));
		syncScroller(dayScroller, days.indexOf(selectedDay));
	}

	function syncScroller(scroller: HTMLDivElement | undefined, index: number) {
		if (!scroller || index < 0) {
			return;
		}
		scroller.scrollTop = index * ITEM_HEIGHT;
	}

	function settleScroller(
		scroller: HTMLDivElement | undefined,
		length: number,
		onSettled: (index: number) => void
	) {
		if (!scroller || length === 0) {
			return;
		}
		const rawIndex = Math.round(scroller.scrollTop / ITEM_HEIGHT);
		const clampedIndex = Math.max(0, Math.min(rawIndex, length - 1));
		scroller.scrollTop = clampedIndex * ITEM_HEIGHT;
		onSettled(clampedIndex);
	}

	function handleWheel(event: WheelEvent, column: WheelColumn) {
		if (event.deltaY === 0) {
			return;
		}

		// Keep the browser from applying a multi-row native scroll. A pixel-based
		// trackpad gesture can emit many events, so it advances once until idle.
		event.preventDefault();
		clearPendingScroll(column);
		const direction = event.deltaY > 0 ? 1 : -1;
		if (event.deltaMode === 0) {
			if (pixelWheelTimeouts[column]) {
				clearTimeout(pixelWheelTimeouts[column]!);
			}
			if (!pixelWheelActive[column]) {
				pixelWheelActive[column] = true;
				moveColumn(column, direction);
			}
			pixelWheelTimeouts[column] = setTimeout(() => {
				pixelWheelActive[column] = false;
				pixelWheelTimeouts[column] = null;
			}, PIXEL_WHEEL_IDLE_DELAY);
			return;
		}

		// Line and page mode events represent discrete wheel input. Use direction
		// only, so even a large Firefox delta advances by exactly one item.
		moveColumn(column, direction);
	}

	function clearPendingScroll(column: WheelColumn) {
		const timeout =
			column === 'year'
				? yearScrollTimeout
				: column === 'month'
					? monthScrollTimeout
					: dayScrollTimeout;
		if (timeout) {
			clearTimeout(timeout);
		}
		if (column === 'year') {
			yearScrollTimeout = null;
		} else if (column === 'month') {
			monthScrollTimeout = null;
		} else {
			dayScrollTimeout = null;
		}
	}

	function moveColumn(column: WheelColumn, direction: -1 | 1) {
		if (column === 'year') {
			const yearIndex = years.indexOf(selectedYear);
			const nextYear = years[Math.max(0, Math.min(yearIndex + direction, years.length - 1))];
			if (nextYear === undefined || nextYear === selectedYear) {
				return;
			}

			selectedYear = nextYear;
			const availableMonths = getMonthOptions(selectedYear);
			selectedMonth = clampToOptions(selectedMonth, availableMonths);
			selectedDay = clampToOptions(selectedDay, getDayOptions(selectedYear, selectedMonth));
		} else if (column === 'month') {
			const availableMonths = getMonthOptions(selectedYear);
			const monthIndex = availableMonths.indexOf(selectedMonth);
			const nextMonth =
				availableMonths[Math.max(0, Math.min(monthIndex + direction, availableMonths.length - 1))];
			if (nextMonth === undefined || nextMonth === selectedMonth) {
				return;
			}

			selectedMonth = nextMonth;
			selectedDay = clampToOptions(selectedDay, getDayOptions(selectedYear, selectedMonth));
		} else {
			const availableDays = getDayOptions(selectedYear, selectedMonth);
			const dayIndex = availableDays.indexOf(selectedDay);
			const nextDay =
				availableDays[Math.max(0, Math.min(dayIndex + direction, availableDays.length - 1))];
			if (nextDay === undefined || nextDay === selectedDay) {
				return;
			}
			selectedDay = nextDay;
		}

		applyCurrentSelection();
		void tick().then(syncAllScrollers);
	}

	function clampToOptions(value: number, options: number[]): number {
		if (options.length === 0) {
			return value;
		}
		return Math.max(options[0], Math.min(value, options[options.length - 1]));
	}

	function handleYearScroll() {
		if (yearScrollTimeout) {
			clearTimeout(yearScrollTimeout);
		}
		yearScrollTimeout = setTimeout(() => {
			settleScroller(yearScroller, years.length, (index) => {
				const next = years[index];
				if (next !== undefined) {
					selectedYear = next;
					selectedMonth = clampToOptions(selectedMonth, getMonthOptions(selectedYear));
					selectedDay = clampToOptions(selectedDay, getDayOptions(selectedYear, selectedMonth));
					void tick().then(syncAllScrollers);
					applyCurrentSelection();
				}
			});
		}, SCROLL_SETTLE_DELAY);
	}

	function handleMonthScroll() {
		if (monthScrollTimeout) {
			clearTimeout(monthScrollTimeout);
		}
		monthScrollTimeout = setTimeout(() => {
			settleScroller(monthScroller, months.length, (index) => {
				const next = months[index];
				if (next !== undefined) {
					selectedMonth = next;
					selectedDay = clampToOptions(selectedDay, getDayOptions(selectedYear, selectedMonth));
					void tick().then(syncAllScrollers);
					applyCurrentSelection();
				}
			});
		}, SCROLL_SETTLE_DELAY);
	}

	function handleDayScroll() {
		if (dayScrollTimeout) {
			clearTimeout(dayScrollTimeout);
		}
		dayScrollTimeout = setTimeout(() => {
			settleScroller(dayScroller, days.length, (index) => {
				const next = days[index];
				if (next !== undefined) {
					selectedDay = next;
					applyCurrentSelection();
				}
			});
		}, SCROLL_SETTLE_DELAY);
	}
</script>

<div class={`rounded-xl border border-base-content/10 bg-base-200/35 p-2 ${className}`}>
	<div class="mb-1 flex items-center justify-between px-1">
		<div class="flex min-w-0 flex-col">
			<p class="text-sm font-medium">{label}</p>
		</div>
		<button type="button" class="btn btn-square w-fit rounded-lg px-2 btn-xs" on:click={setToday}>
			Heute
		</button>
	</div>
	<div class="wheel-frame relative grid grid-cols-3 gap-1">
		<div
			class="wheel-col"
			bind:this={dayScroller}
			on:scroll={handleDayScroll}
			on:wheel|nonpassive={(event) => handleWheel(event, 'day')}
		>
			{#each days as day}
				<div class="wheel-item">{day}</div>
			{/each}
		</div>
		<div
			class="wheel-col"
			bind:this={monthScroller}
			on:scroll={handleMonthScroll}
			on:wheel|nonpassive={(event) => handleWheel(event, 'month')}
		>
			{#each months as month}
				<div class="wheel-item">{monthNames[month]}</div>
			{/each}
		</div>
		<div
			class="wheel-col"
			bind:this={yearScroller}
			on:scroll={handleYearScroll}
			on:wheel|nonpassive={(event) => handleWheel(event, 'year')}
		>
			{#each years as year}
				<div class="wheel-item">{year}</div>
			{/each}
		</div>
		<div class="wheel-focus" aria-hidden="true"></div>
	</div>
</div>

<style>
	.wheel-frame {
		position: relative;
		height: 132px;
		overflow: hidden;
	}

	/* Dimmt obere/untere Bereiche, Mitte bleibt klar */
	.wheel-frame::before {
		content: '';
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 1;
		background: linear-gradient(
			to bottom,
			color-mix(in oklab, var(--color-base-200) 85%, transparent) 0%,
			color-mix(in oklab, var(--color-base-200) 75%, transparent) 28%,
			transparent 44%,
			transparent 56%,
			color-mix(in oklab, var(--color-base-200) 75%, transparent) 72%,
			color-mix(in oklab, var(--color-base-200) 85%, transparent) 100%
		);
	}

	.wheel-col {
		height: 132px;
		overflow-y: auto;
		scroll-snap-type: y mandatory;
		padding: 48px 0;
		overscroll-behavior: contain;
		touch-action: pan-y;
		scroll-behavior: auto;
		-ms-overflow-style: none;
		scrollbar-width: none;

		/* zusätzliche weiche Opacity-Absenkung oben/unten */
		-webkit-mask-image: linear-gradient(
			to bottom,
			transparent 0%,
			rgba(0, 0, 0, 0.45) 20%,
			rgba(0, 0, 0, 1) 42%,
			rgba(0, 0, 0, 1) 58%,
			rgba(0, 0, 0, 0.45) 80%,
			transparent 100%
		);
		mask-image: linear-gradient(
			to bottom,
			transparent 0%,
			rgba(0, 0, 0, 0.45) 20%,
			rgba(0, 0, 0, 1) 42%,
			rgba(0, 0, 0, 1) 58%,
			rgba(0, 0, 0, 0.45) 80%,
			transparent 100%
		);
	}

	.wheel-col::-webkit-scrollbar {
		display: none;
	}

	.wheel-item {
		height: 36px;
		line-height: 36px;
		scroll-snap-align: center;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 500;
		transition:
			opacity 0.15s ease,
			transform 0.15s ease;
	}

	/* Fokusfenster stärker hervorheben */
	.wheel-focus {
		position: absolute;
		left: 0;
		right: 0;
		top: 50%;
		height: 36px;
		transform: translateY(-50%);
		z-index: 2;
		background: color-mix(in oklab, var(--color-base-100) 30%, transparent);
		box-shadow:
			0 0 0 1px color-mix(in oklab, var(--color-base-content) 10%, transparent) inset,
			0 2px 10px color-mix(in oklab, var(--color-base-content) 8%, transparent);
		pointer-events: none;
	}
</style>
