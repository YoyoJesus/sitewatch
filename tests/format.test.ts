import { describe, expect, it } from 'vitest';
import { checkTitle, formatMs, formatRelative, formatUtc, overallStatus, siteState } from '../src/lib/format';
import type { CheckSummary, SiteSummary } from '../src/lib/types';

const at = new Date('2026-01-01T12:00:00Z');

function check(up: boolean, extra: Partial<CheckSummary> = {}): CheckSummary {
	return { checkedAt: at, up, status: up ? 200 : 503, responseMs: 412, error: null, ...extra };
}

function summary(id: string, latest: CheckSummary | null): SiteSummary {
	return {
		site: { id, name: id, url: `https://${id}.example.test` },
		latest,
		uptime: { day: null, week: null, month: null },
		recent: latest ? [latest] : []
	};
}

describe('siteState', () => {
	it('maps the latest check to a state', () => {
		expect(siteState(null)).toBe('none');
		expect(siteState(check(true))).toBe('up');
		expect(siteState(check(false))).toBe('down');
	});
});

describe('overallStatus', () => {
	it('reports all up with the newest check time', () => {
		const later = new Date('2026-01-01T12:10:00Z');
		const result = overallStatus([summary('a', check(true)), summary('b', check(true, { checkedAt: later }))]);
		expect(result).toEqual({ state: 'up', text: 'All sites up', lastChecked: later });
	});

	it('counts down sites', () => {
		const result = overallStatus([summary('a', check(false)), summary('b', check(true)), summary('c', null)]);
		expect(result.state).toBe('down');
		expect(result.text).toBe('1 of 3 sites down');
	});

	it('handles no data at all', () => {
		expect(overallStatus([]).state).toBe('none');
		expect(overallStatus([summary('a', null)])).toEqual({
			state: 'none',
			text: 'No checks recorded yet',
			lastChecked: null
		});
	});
});

describe('formatting', () => {
	it('formats response times', () => {
		expect(formatMs(412.4)).toBe('412 ms');
		expect(formatMs(1234)).toBe('1.23 s');
		expect(formatMs(15000)).toBe('15.0 s');
	});

	it('formats relative times', () => {
		expect(formatRelative(at, new Date(at.getTime() + 10_000))).toBe('just now');
		expect(formatRelative(at, new Date(at.getTime() + 7 * 60_000))).toBe('7 min ago');
		expect(formatRelative(at, new Date(at.getTime() + 3 * 3600_000))).toBe('3 h ago');
		expect(formatRelative(at, new Date(at.getTime() + 26 * 3600_000))).toBe('1 day ago');
	});

	it('renders a deterministic UTC fallback', () => {
		expect(formatUtc(at)).toBe('2026-01-01 12:00 UTC');
	});

	it('describes a check for the strip title', () => {
		expect(checkTitle(check(true), 'T')).toBe('Up, 200, 412 ms, T');
		expect(checkTitle(check(false, { status: null, error: 'Timed out' }), 'T')).toBe('Down, Timed out, 412 ms, T');
	});
});
