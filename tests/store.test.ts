import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { pruneOldChecks, saveResults } from '../src/lib/checker/store';
import { createDb } from '../src/lib/server/db/client';
import { checks } from '../src/lib/server/db/schema';
import type { CheckResult } from '../src/lib/types';

const url = process.env.DATABASE_URL;

describe.skipIf(!url)('checker store', () => {
	const { db, close } = createDb(url ?? '', { max: 1 });
	const siteId = `test-site-${Math.random().toString(36).slice(2, 10)}`;
	const day = 24 * 60 * 60 * 1000;
	// Far in the past so prune only ever reaches rows older than this, never real data.
	const now = new Date('2000-06-01T00:00:00Z');

	const result = (checkedAt: Date): CheckResult => ({
		siteId,
		checkedAt,
		status: 200,
		responseMs: 42,
		up: true,
		redirects: [{ status: 301, location: 'https://www.example.test/' }],
		finalUrl: 'https://www.example.test/',
		errorKind: null,
		error: null
	});

	afterAll(async () => {
		await db.delete(checks).where(eq(checks.siteId, siteId));
		await close();
	});

	it('saves results and prunes only rows older than the retention window', async () => {
		await saveResults(db, [
			result(new Date(now.getTime() - 100 * day)),
			result(new Date(now.getTime() - 91 * day)),
			result(new Date(now.getTime() - 10 * day))
		]);

		const pruned = await pruneOldChecks(db, now, 90);
		expect(pruned).toBe(2);

		const rows = await db.select().from(checks).where(eq(checks.siteId, siteId));
		expect(rows).toHaveLength(1);
		expect(rows[0].redirects).toEqual([{ status: 301, location: 'https://www.example.test/' }]);
	});
});
