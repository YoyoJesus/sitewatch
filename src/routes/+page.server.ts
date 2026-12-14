import { activeSites } from '$lib/sites.config';
import { getDb } from '$lib/server/db';
import { getOverview } from '$lib/server/queries';
import { canonicalUrl, publicSite } from '$lib/server/site-meta';
import type { PageServerLoad } from './$types';

const RECENT_COUNT = 60;

export const load: PageServerLoad = async ({ setHeaders }) => {
	const canonical = canonicalUrl('/');
	try {
		const summaries = await getOverview(getDb(), activeSites, new Date(), RECENT_COUNT);
		const sites = summaries.map((s) => ({ ...s, site: publicSite(s.site) }));
		setHeaders({ 'cache-control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' });
		return { ok: true as const, sites, recentCount: RECENT_COUNT, canonical };
	} catch (err) {
		console.error('Overview query failed:', err instanceof Error ? err.message : 'unknown error');
		setHeaders({ 'cache-control': 'no-store' });
		return { ok: false as const, canonical };
	}
};
