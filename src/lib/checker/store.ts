import { lt } from 'drizzle-orm';
import type { Db } from '../server/db/client';
import { checks } from '../server/db/schema';
import type { CheckResult } from '../types';

export async function saveResults(db: Db, results: CheckResult[]): Promise<void> {
	if (results.length === 0) return;
	await db.insert(checks).values(
		results.map((r) => ({
			siteId: r.siteId,
			checkedAt: r.checkedAt,
			status: r.status,
			responseMs: r.responseMs,
			up: r.up,
			redirects: r.redirects,
			finalUrl: r.finalUrl,
			errorKind: r.errorKind,
			error: r.error
		}))
	);
}

export async function pruneOldChecks(db: Db, now: Date, retentionDays: number): Promise<number> {
	const cutoff = new Date(now.getTime() - retentionDays * 24 * 60 * 60 * 1000);
	const deleted = await db.delete(checks).where(lt(checks.checkedAt, cutoff));
	return deleted.count;
}
