import { checkAll } from '../src/lib/checker/check';
import { pruneOldChecks, saveResults } from '../src/lib/checker/store';
import { createDb } from '../src/lib/server/db/client';
import { activeSites, RETENTION_DAYS } from '../src/lib/sites.config';
import type { CheckResult } from '../src/lib/types';

const dryRun = process.argv.includes('--dry-run');
const url = process.env.DATABASE_URL;
if (!dryRun && !url) {
	console.error('DATABASE_URL is not set. Set it, or pass --dry-run to check without saving.');
	process.exit(1);
}

function formatLine(r: CheckResult): string {
	const parts = [
		r.siteId.padEnd(24),
		r.up ? 'UP  ' : 'DOWN',
		String(r.status ?? '-').padStart(3),
		`${r.responseMs} ms`
	];
	if (r.error) parts.push(r.error);
	return parts.join('  ');
}

const results = await checkAll(activeSites);
for (const r of results) console.log(formatLine(r));

if (dryRun || !url) {
	console.log('Dry run: nothing saved or pruned');
} else {
	const { db, close } = createDb(url, { max: 1 });
	try {
		await saveResults(db, results);
		const pruned = await pruneOldChecks(db, new Date(), RETENTION_DAYS);
		console.log(`Saved ${results.length} checks, pruned ${pruned} older than ${RETENTION_DAYS} days`);
	} catch (err) {
		console.error('Database work failed:', err);
		process.exitCode = 1;
	} finally {
		await close();
	}
}
