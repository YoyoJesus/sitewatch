import { env } from '$env/dynamic/public';
import type { Site } from '$lib/types';

/** Absolute URL for a path on the status page, or null when PUBLIC_SITE_URL is not configured. */
export function canonicalUrl(path: string): string | null {
	const origin = env.PUBLIC_SITE_URL?.trim();
	if (!origin) return null;
	try {
		return new URL(path, origin).href;
	} catch {
		return null;
	}
}

/** Only the fields the page shows. Config notes are for maintainers and stay on the server. */
export function publicSite(site: Site): Site {
	return { id: site.id, name: site.name, url: site.url };
}
