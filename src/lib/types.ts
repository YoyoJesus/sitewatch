export interface Site {
	/** Stable id used in the database and in URLs. Changing it orphans old history. */
	id: string;
	name: string;
	/** The URL the checker requests. */
	url: string;
	/**
	 * Where redirects are allowed to end. A check that redirects counts as up only if the final URL
	 * has this origin and starts with this path. Defaults to `url`.
	 */
	expect?: string;
	/** True when the production URL could not be confirmed from the repo. Listed in the README. */
	unsure?: boolean;
	/** Sites without a known URL stay in the config but are not checked or shown. */
	enabled?: boolean;
	note?: string;
	/** Extra requests that must also pass, for pages that load fine while the app behind them is broken. */
	probes?: Probe[];
}

/** One extra request made after the main page check passes. Redirects are not followed. */
export interface Probe {
	/** Path on the site's origin, such as `/login`. */
	path: string;
	method?: 'GET' | 'POST';
	/** Sent as a urlencoded form body. POST probes also send the site's origin as the Origin header. */
	form?: Record<string, string>;
	/** Status codes that mean the feature works. */
	expectStatus: number[];
	/** Text the response body must contain. */
	expectText?: string;
}

export type ErrorKind =
	'timeout' | 'tls' | 'dns' | 'connection' | 'too_many_redirects' | 'unexpected_redirect' | 'http' | 'probe' | 'other';

export interface RedirectHop {
	status: number;
	location: string;
}

/** One check as the checker produces it, before it is stored. */
export interface CheckResult {
	siteId: string;
	checkedAt: Date;
	/** Final HTTP status, or null when no response arrived (timeout, DNS, TLS, connection). */
	status: number | null;
	/** Milliseconds from the first request to the final response headers, or to the failure. */
	responseMs: number;
	up: boolean;
	redirects: RedirectHop[];
	finalUrl: string | null;
	errorKind: ErrorKind | null;
	error: string | null;
}

/** The minimal shape uptime math needs, ordered oldest first. */
export interface CheckPoint {
	checkedAt: Date;
	up: boolean;
	status: number | null;
	error: string | null;
}

export interface Incident {
	start: Date;
	/** Time of the first up check after the outage, or null while it is ongoing. */
	end: Date | null;
	durationMs: number;
	checks: number;
	/** The error (or HTTP status) of the first failing check. */
	error: string;
}

/** A check as the page shows it. */
export interface CheckSummary {
	checkedAt: Date;
	up: boolean;
	status: number | null;
	responseMs: number;
	error: string | null;
}

export interface UptimeWindows {
	/** Percent of checks that were up, 0-100, or null when the window has no checks. */
	day: number | null;
	week: number | null;
	month: number | null;
}

export interface SiteSummary {
	site: Site;
	latest: CheckSummary | null;
	uptime: UptimeWindows;
	/** The most recent checks, oldest first, for the history strip. */
	recent: CheckSummary[];
}

export interface SiteDetail {
	summary: SiteSummary;
	/** Outages within the retention window, newest first. */
	incidents: Incident[];
}
