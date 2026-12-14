import { error } from '@sveltejs/kit';
import { activeSites, RETENTION_DAYS } from '$lib/sites.config';
import { getDb } from '$lib/server/db';
import { getSiteDetail } from '$lib/server/queries';
import { canonicalUrl, publicSite } from '$lib/server/site-meta';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, setHeaders }) => {
	const config = activeSites.find((s) => s.id === params.id);
	if (!config) error(404, 'Site not found');
	const site = publicSite(config);

	const canonical = canonicalUrl(`/site/${encodeURIComponent(site.id)}`);
	try {
		const detail = await getSiteDetail(getDb(), config, new Date(), RETENTION_DAYS);
		setHeaders({ 'cache-control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' });
		return {
			ok: true as const,
			site,
			detail: { ...detail, summary: { ...detail.summary, site } },
			canonical
		};
	} catch (err) {
		console.error('Site detail query failed:', err instanceof Error ? err.message : 'unknown error');
		setHeaders({ 'cache-control': 'no-store' });
		return { ok: false as const, site, canonical };
	}
};
