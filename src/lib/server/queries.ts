import { and, asc, eq, gte, sql } from 'drizzle-orm';
import type { CheckPoint, CheckSummary, Site, SiteDetail, SiteSummary, UptimeWindows } from '../types';
import { WINDOWS, deriveIncidents, uptimePercent } from '../uptime';
import type { Db } from './db/client';
import { checks } from './db/schema';

type Numeric = number | string;
type Timestamp = Date | string;

interface CountRow extends Record<string, unknown> {
	site_id: string;
	day_up: Numeric;
	day_total: Numeric;
	week_up: Numeric;
	week_total: Numeric;
	month_up: Numeric;
	month_total: Numeric;
}

interface RecentRow extends Record<string, unknown> {
	site_id: string;
	checked_at: Timestamp;
	up: boolean;
	status: Numeric | null;
	response_ms: Numeric;
	error: string | null;
}

const toDate = (value: Timestamp): Date => (value instanceof Date ? value : new Date(value));
const toNumberOrNull = (value: Numeric | null): number | null => (value === null ? null : Number(value));

function since(now: Date, ms: number): string {
	return new Date(now.getTime() - ms).toISOString();
}

function idList(sites: Site[]) {
	return sql.join(
		sites.map((s) => sql`${s.id}`),
		sql`, `
	);
}

async function getUptimeCounts(db: Db, sites: Site[], now: Date): Promise<Map<string, UptimeWindows>> {
	const day = since(now, WINDOWS.day);
	const week = since(now, WINDOWS.week);
	const month = since(now, WINDOWS.month);
	const rows = await db.execute<CountRow>(sql`
		select site_id,
			count(*) filter (where up and checked_at >= ${day}::timestamptz) as day_up,
			count(*) filter (where checked_at >= ${day}::timestamptz) as day_total,
			count(*) filter (where up and checked_at >= ${week}::timestamptz) as week_up,
			count(*) filter (where checked_at >= ${week}::timestamptz) as week_total,
			count(*) filter (where up) as month_up,
			count(*) as month_total
		from ${checks}
		where site_id in (${idList(sites)}) and checked_at >= ${month}::timestamptz
		group by site_id
	`);
	const result = new Map<string, UptimeWindows>();
	for (const row of rows) {
		result.set(row.site_id, {
			day: uptimePercent(Number(row.day_up), Number(row.day_total)),
			week: uptimePercent(Number(row.week_up), Number(row.week_total)),
			month: uptimePercent(Number(row.month_up), Number(row.month_total))
		});
	}
	return result;
}

async function getRecentChecks(
	db: Db,
	sites: Site[],
	now: Date,
	recentCount: number
): Promise<Map<string, CheckSummary[]>> {
	const rows = await db.execute<RecentRow>(sql`
		select site_id, checked_at, up, status, response_ms, error
		from (
			select site_id, checked_at, up, status, response_ms, error,
				row_number() over (partition by site_id order by checked_at desc) as rn
			from ${checks}
			where site_id in (${idList(sites)}) and checked_at >= ${since(now, WINDOWS.month)}::timestamptz
		) ranked
		where rn <= ${recentCount}
		order by site_id, checked_at asc
	`);
	const result = new Map<string, CheckSummary[]>();
	for (const row of rows) {
		const list = result.get(row.site_id) ?? [];
		list.push({
			checkedAt: toDate(row.checked_at),
			up: row.up,
			status: toNumberOrNull(row.status),
			responseMs: Number(row.response_ms),
			error: row.error
		});
		result.set(row.site_id, list);
	}
	return result;
}

export async function getOverview(db: Db, sites: Site[], now: Date, recentCount = 60): Promise<SiteSummary[]> {
	if (sites.length === 0) return [];
	const [uptime, recent] = await Promise.all([
		getUptimeCounts(db, sites, now),
		getRecentChecks(db, sites, now, recentCount)
	]);
	return sites.map((site) => {
		const siteRecent = recent.get(site.id) ?? [];
		return {
			site,
			latest: siteRecent.at(-1) ?? null,
			uptime: uptime.get(site.id) ?? { day: null, week: null, month: null },
			recent: siteRecent
		};
	});
}

export async function getSiteDetail(db: Db, site: Site, now: Date, retentionDays: number): Promise<SiteDetail> {
	const from = new Date(now.getTime() - retentionDays * WINDOWS.day);
	const [[summary], rows] = await Promise.all([
		getOverview(db, [site], now),
		db
			.select({ checkedAt: checks.checkedAt, up: checks.up, status: checks.status, error: checks.error })
			.from(checks)
			.where(and(eq(checks.siteId, site.id), gte(checks.checkedAt, from)))
			.orderBy(asc(checks.checkedAt))
	]);
	const points: CheckPoint[] = rows.map((r) => ({ ...r, checkedAt: toDate(r.checkedAt) }));
	return { summary, incidents: deriveIncidents(points, now) };
}
