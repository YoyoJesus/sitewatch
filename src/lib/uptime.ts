import type { CheckPoint, Incident } from './types';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export const WINDOWS = { day: DAY, week: 7 * DAY, month: 30 * DAY } as const;

export type WindowName = keyof typeof WINDOWS;

export function uptimePercent(up: number, total: number): number | null {
	if (total <= 0) return null;
	return (up / total) * 100;
}

function incidentError(point: CheckPoint): string {
	if (point.error) return point.error;
	if (point.status !== null) return `HTTP ${point.status}`;
	return 'Down';
}

export function deriveIncidents(points: CheckPoint[], now: Date): Incident[] {
	const sorted = [...points].sort((a, b) => a.checkedAt.getTime() - b.checkedAt.getTime());
	const incidents: Incident[] = [];
	let first: CheckPoint | null = null;
	let count = 0;

	const close = (end: Date | null) => {
		if (!first) return;
		const start = first.checkedAt;
		incidents.push({
			start,
			end,
			durationMs: (end ?? now).getTime() - start.getTime(),
			checks: count,
			error: incidentError(first)
		});
		first = null;
		count = 0;
	};

	for (const point of sorted) {
		if (point.up) {
			close(point.checkedAt);
		} else {
			first ??= point;
			count++;
		}
	}
	close(null);

	return incidents.reverse();
}

export function formatUptime(pct: number | null): string {
	if (pct === null || Number.isNaN(pct)) return 'No data';
	if (pct >= 100) return '100%';
	const floored = Math.min(Math.floor(pct * 100 + 1e-9) / 100, 99.99);
	return `${floored.toFixed(2).replace(/\.?0+$/, '')}%`;
}

export function formatDuration(ms: number): string {
	const totalSeconds = Math.max(0, Math.floor(ms / 1000));
	if (totalSeconds < 60) return `${totalSeconds}s`;
	const totalMinutes = Math.floor(totalSeconds / 60);
	if (totalMinutes < 60) return `${totalMinutes}m`;
	const totalHours = Math.floor(totalMinutes / 60);
	if (totalHours < 24) {
		const minutes = totalMinutes % 60;
		return minutes ? `${totalHours}h ${minutes}m` : `${totalHours}h`;
	}
	const days = Math.floor(totalHours / 24);
	const hours = totalHours % 24;
	return hours ? `${days}d ${hours}h` : `${days}d`;
}
