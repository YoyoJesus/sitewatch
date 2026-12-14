import { inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../src/lib/server/db/client';
import { checks, type NewCheckRow } from '../src/lib/server/db/schema';
import { getOverview, getSiteDetail } from '../src/lib/server/queries';
import type { Site } from '../src/lib/types';

const url = process.env.DATABASE_URL;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

describe.skipIf(!url)('queries', () => {
	const suffix = Math.random().toString(36).slice(2, 10);
	const siteA: Site = { id: `test-a-${suffix}`, name: 'Test A', url: 'https://a.example.test' };
	const siteB: Site = { id: `test-b-${suffix}`, name: 'Test B', url: 'https://b.example.test' };
	const siteEmpty: Site = { id: `test-empty-${suffix}`, name: 'Test Empty', url: 'https://c.example.test' };
	const now = new Date(Math.floor(Date.now() / 1000) * 1000);
	const ago = (ms: number) => new Date(now.getTime() - ms);
	let conn: ReturnType<typeof createDb>;

	function row(
		site: Site,
		msAgo: number,
		up: boolean,
		status: number | null,
		error: string | null = null
	): NewCheckRow {
		return { siteId: site.id, checkedAt: ago(msAgo), status, responseMs: 120, up, error };
	}

	beforeAll(async () => {
		conn = createDb(url ?? '', { max: 2 });
		await conn.db
			.insert(checks)
			.values([
				row(siteA, 1 * HOUR, true, 200),
				row(siteA, 2 * HOUR, false, null, 'timeout'),
				row(siteA, 3 * HOUR, true, 200),
				row(siteA, 4 * HOUR, true, 200),
				row(siteA, 2 * DAY, false, 500),
				row(siteA, 3 * DAY, true, 200),
				row(siteA, 10 * DAY, false, 503),
				row(siteA, 20 * DAY, false, 503),
				row(siteA, 40 * DAY, false, null, 'dns'),
				row(siteB, 1 * HOUR, true, 200),
				row(siteB, 2 * HOUR, true, 200),
				row(siteB, 3 * HOUR, true, 200)
			]);
	});

	afterAll(async () => {
		if (!conn) return;
		await conn.db.delete(checks).where(inArray(checks.siteId, [siteA.id, siteB.id, siteEmpty.id]));
		await conn.close();
	});

	it('computes uptime per window and keeps site order', async () => {
		const [b, a, empty] = await getOverview(conn.db, [siteB, siteA, siteEmpty], now, 3);
		expect(b.site.id).toBe(siteB.id);
		expect(b.uptime).toEqual({ day: 100, week: 100, month: 100 });
		expect(a.uptime.day).toBe(75);
		expect(a.uptime.week).toBeCloseTo((4 / 6) * 100);
		expect(a.uptime.month).toBe(50);
		expect(empty).toEqual({
			site: siteEmpty,
			latest: null,
			uptime: { day: null, week: null, month: null },
			recent: []
		});
	});

	it('returns the latest checks oldest first, limited to the count', async () => {
		const [a] = await getOverview(conn.db, [siteA], now, 3);
		expect(a.recent.map((c) => c.checkedAt)).toEqual([ago(3 * HOUR), ago(2 * HOUR), ago(1 * HOUR)]);
		expect(a.recent[1]).toEqual({
			checkedAt: ago(2 * HOUR),
			up: false,
			status: null,
			responseMs: 120,
			error: 'timeout'
		});
		expect(a.latest).toEqual(a.recent[2]);
		expect(a.latest?.checkedAt).toBeInstanceOf(Date);
	});

	it('derives incidents within the retention window, newest first', async () => {
		const detail = await getSiteDetail(conn.db, siteA, now, 90);
		expect(detail.summary.site.id).toBe(siteA.id);
		expect(detail.incidents).toEqual([
			{ start: ago(2 * HOUR), end: ago(1 * HOUR), durationMs: HOUR, checks: 1, error: 'timeout' },
			{ start: ago(2 * DAY), end: ago(4 * HOUR), durationMs: 2 * DAY - 4 * HOUR, checks: 1, error: 'HTTP 500' },
			{ start: ago(40 * DAY), end: ago(3 * DAY), durationMs: 37 * DAY, checks: 3, error: 'dns' }
		]);

		const shorter = await getSiteDetail(conn.db, siteA, now, 30);
		expect(shorter.incidents.at(-1)).toMatchObject({ start: ago(20 * DAY), checks: 2, error: 'HTTP 503' });
	});
});
