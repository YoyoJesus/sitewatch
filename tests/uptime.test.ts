import { describe, expect, it } from 'vitest';
import type { CheckPoint } from '../src/lib/types';
import { deriveIncidents, formatDuration, formatUptime, uptimePercent } from '../src/lib/uptime';

const base = new Date('2026-01-01T00:00:00Z').getTime();
const MIN = 60_000;

function point(minute: number, up: boolean, status: number | null = up ? 200 : 503, error: string | null = null) {
	return { checkedAt: new Date(base + minute * MIN), up, status, error } satisfies CheckPoint;
}

describe('uptimePercent', () => {
	it('returns null when there are no checks', () => {
		expect(uptimePercent(0, 0)).toBeNull();
	});

	it('returns 100 when every check is up', () => {
		expect(uptimePercent(10, 10)).toBe(100);
	});

	it('returns the up share for partial uptime', () => {
		expect(uptimePercent(3, 4)).toBe(75);
	});
});

describe('deriveIncidents', () => {
	const now = new Date(base + 100 * MIN);

	it('returns nothing when no check is down', () => {
		expect(deriveIncidents([point(0, true), point(5, true)], now)).toEqual([]);
	});

	it('reports a resolved incident', () => {
		const incidents = deriveIncidents(
			[point(0, true), point(5, false, null, 'timeout'), point(10, false), point(15, true)],
			now
		);
		expect(incidents).toEqual([
			{
				start: new Date(base + 5 * MIN),
				end: new Date(base + 15 * MIN),
				durationMs: 10 * MIN,
				checks: 2,
				error: 'timeout'
			}
		]);
	});

	it('reports an ongoing incident with no end', () => {
		const [incident] = deriveIncidents([point(0, true), point(90, false), point(95, false)], now);
		expect(incident.end).toBeNull();
		expect(incident.durationMs).toBe(10 * MIN);
		expect(incident.checks).toBe(2);
	});

	it('returns separate incidents newest first', () => {
		const incidents = deriveIncidents(
			[point(0, false), point(5, true), point(10, false), point(15, false), point(20, true)],
			now
		);
		expect(incidents.map((i) => i.start)).toEqual([new Date(base + 10 * MIN), new Date(base)]);
	});

	it('falls back to the HTTP status, then to Down', () => {
		expect(deriveIncidents([point(0, false, 502)], now)[0].error).toBe('HTTP 502');
		expect(deriveIncidents([point(0, false, null)], now)[0].error).toBe('Down');
	});

	it('sorts unsorted input', () => {
		const incidents = deriveIncidents([point(20, true), point(10, false), point(0, true), point(15, false)], now);
		expect(incidents).toHaveLength(1);
		expect(incidents[0].start).toEqual(new Date(base + 10 * MIN));
		expect(incidents[0].end).toEqual(new Date(base + 20 * MIN));
		expect(incidents[0].checks).toBe(2);
	});
});

describe('formatUptime', () => {
	it('formats whole and partial values', () => {
		expect(formatUptime(100)).toBe('100%');
		expect(formatUptime(99.95)).toBe('99.95%');
		expect(formatUptime(98.2)).toBe('98.2%');
		expect(formatUptime(0)).toBe('0%');
	});

	it('never rounds a value below 100 up to 100%', () => {
		expect(formatUptime(99.999)).toBe('99.99%');
		expect(formatUptime(99.99999999999)).toBe('99.99%');
	});

	it('shows a placeholder for missing data', () => {
		expect(formatUptime(null)).toBe('No data');
	});
});

describe('formatDuration', () => {
	it('formats compact durations', () => {
		expect(formatDuration(45_000)).toBe('45s');
		expect(formatDuration(12 * MIN)).toBe('12m');
		expect(formatDuration(185 * MIN)).toBe('3h 5m');
		expect(formatDuration(52 * 60 * MIN)).toBe('2d 4h');
		expect(formatDuration(-5)).toBe('0s');
	});
});
