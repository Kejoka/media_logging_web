import type { SupabaseClient } from '@supabase/supabase-js';

export type MediumType = 'games' | 'movies' | 'shows' | 'books' | 'music';

type RewatchRow = {
	id: number;
	added?: string | null;
	untracked_rewatch_count?: number | null;
	igdbid?: number | null;
	tmdbid?: number | null;
	gbid?: string | null;
	mbid?: string | null;
	seasons?: string | null;
};

type RewatchOptions = {
	/** Explicitly replace the shared count for the changed title group. */
	manualOverrideCount?: number;
	/** Ignore this row's previous group count when it has just moved into a group. */
	ignoreOverrideRowId?: number;
};

const MAX_REWATCH_COUNT = 2_147_483_647;
const LOOKUP_FIELD: Record<Exclude<MediumType, 'shows'>, 'igdbid' | 'tmdbid' | 'gbid' | 'mbid'> = {
	games: 'igdbid',
	movies: 'tmdbid',
	books: 'gbid',
	music: 'mbid'
};
const SELECT_FIELDS: Record<MediumType, string> = {
	games: 'id, added, igdbid, untracked_rewatch_count',
	movies: 'id, added, tmdbid, untracked_rewatch_count',
	shows: 'id, added, tmdbid, seasons, untracked_rewatch_count',
	books: 'id, added, gbid, untracked_rewatch_count',
	music: 'id, added, mbid, untracked_rewatch_count'
};

function normalizeSeasonKey(seasons: unknown) {
	return String(seasons ?? '')
		.trim()
		.replace(/\s+/g, '')
		.toLowerCase();
}

function getRewatchGroupKey(medium: MediumType, row: RewatchRow) {
	if (medium === 'shows') {
		if (!row.tmdbid) {
			return null;
		}
		const seasonKey = normalizeSeasonKey(row.seasons);
		return seasonKey ? `${row.tmdbid}:${seasonKey}` : `${row.tmdbid}:unknown:${row.id}`;
	}

	const field = LOOKUP_FIELD[medium];
	const value = row[field];
	return value == null || value === '' ? null : String(value);
}

export function areSameRewatchGroup(
	medium: MediumType,
	left: Partial<RewatchRow>,
	right: Partial<RewatchRow>
) {
	const leftKey = getRewatchGroupKey(medium, left as RewatchRow);
	const rightKey = getRewatchGroupKey(medium, right as RewatchRow);
	if (leftKey === null || rightKey === null) {
		return leftKey === null && rightKey === null && left.id === right.id;
	}
	return leftKey === rightKey;
}

function normalizeOverrideCount(value: unknown) {
	const count = Number(value);
	if (!Number.isSafeInteger(count) || count < 0 || count > MAX_REWATCH_COUNT) {
		return 0;
	}
	return count;
}

function getGroupOverrideCount(groupRows: RewatchRow[], options: RewatchOptions = {}) {
	if (options.manualOverrideCount !== undefined) {
		return normalizeOverrideCount(options.manualOverrideCount);
	}

	const sourceRows =
		options.ignoreOverrideRowId === undefined
			? groupRows
			: groupRows.filter((row) => row.id !== options.ignoreOverrideRowId);
	if (sourceRows.length === 0) {
		return 0;
	}
	return Math.max(...sourceRows.map((row) => normalizeOverrideCount(row.untracked_rewatch_count)));
}

async function writeRewatchGroup(
	supabase: SupabaseClient,
	medium: MediumType,
	groupRows: RewatchRow[],
	manualOverrideCount: number
) {
	const sortedRows = [...groupRows].sort((a, b) => {
		const left = new Date(a.added ?? 0).getTime();
		const right = new Date(b.added ?? 0).getTime();
		if (left !== right) {
			return left - right;
		}
		return a.id - b.id;
	});
	const totalCount = sortedRows.length + manualOverrideCount;

	for (let index = 0; index < sortedRows.length; index += 1) {
		const { error } = await supabase
			.from(medium)
			.update({
				untracked_rewatch_count: manualOverrideCount,
				is_rewatch: index > 0 || manualOverrideCount > 0,
				rewatch_count: totalCount
			})
			.eq('id', sortedRows[index].id);
		if (error) {
			throw error;
		}
	}
}

export async function recalculateRewatchForMedium(
	supabase: SupabaseClient,
	medium: MediumType,
	userId: string,
	changedRow?: Partial<RewatchRow> | null,
	options: RewatchOptions = {}
) {
	let query = supabase.from(medium).select(SELECT_FIELDS[medium]);
	query = query.eq('user_id', userId).eq('backlogged', 0);

	const changedRowKey = changedRow
		? getRewatchGroupKey(medium, changedRow as RewatchRow)
		: undefined;
	if (changedRow && changedRowKey === null) {
		if (changedRow.id !== undefined) {
			const { data, error } = await supabase
				.from(medium)
				.select(SELECT_FIELDS[medium])
				.eq('id', changedRow.id)
				.eq('user_id', userId)
				.eq('backlogged', 0)
				.maybeSingle();
			if (error) throw error;
			if (data) {
				const row = data as unknown as RewatchRow;
				const manualOverrideCount = getGroupOverrideCount([row], options);
				await writeRewatchGroup(supabase, medium, [row], manualOverrideCount);
			}
		}
		return;
	}

	if (changedRow) {
		if (medium === 'shows') {
			query = query.eq('tmdbid', changedRow.tmdbid);
		} else {
			const field = LOOKUP_FIELD[medium];
			query = query.eq(field, changedRow[field]);
		}
	}

	const { data, error } = await query.order('added', { ascending: true }).order('id', {
		ascending: true
	});

	if (error) {
		throw error;
	}

	const groups = new Map<string, RewatchRow[]>();
	const ungroupedRows: RewatchRow[] = [];
	for (const row of (data ?? []) as unknown as RewatchRow[]) {
		const key = getRewatchGroupKey(medium, row);
		if (!key) {
			ungroupedRows.push(row);
			continue;
		}
		const rows = groups.get(key) ?? [];
		rows.push(row);
		groups.set(key, rows);
	}

	for (const [key, groupRows] of groups.entries()) {
		const isChangedGroup = changedRowKey !== undefined && changedRowKey === key;
		const groupOptions = isChangedGroup ? options : {};
		const manualOverrideCount = getGroupOverrideCount(groupRows, groupOptions);
		await writeRewatchGroup(supabase, medium, groupRows, manualOverrideCount);
	}
	for (const row of ungroupedRows) {
		const isChangedRow = changedRow?.id === row.id;
		const rowOptions = isChangedRow ? options : {};
		const manualOverrideCount = getGroupOverrideCount([row], rowOptions);
		await writeRewatchGroup(supabase, medium, [row], manualOverrideCount);
	}
}
