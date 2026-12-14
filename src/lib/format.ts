import type { CheckSummary, SiteSummary } from './types';

export type SiteState = 'up' | 'down' | 'none';

export const STATE_LABEL: Record<SiteState, string> = { up: 'Up', down: 'Down', none: 'No data' };

export function siteState(latest: CheckSummary | null): SiteState {
	if (!latest) return 'none';
	return latest.up ? 'up' : 'down';
}

export interface Overall {
	state: SiteState;
	text: string;
	lastChecked: Date | null;
}

export function overallStatus(summaries: SiteSummary[]): Overall {
	const total = summaries.length;
	const down = summaries.filter((s) => siteState(s.latest) === 'down').length;
	const none = summaries.filter((s) => siteState(s.latest) === 'none').length;
	const lastChecked = summaries.reduce<Date | null>((max, s) => {
		const at = s.latest?.checkedAt;
		return at && (!max || at > max) ? at : max;
	}, null);

	if (total === 0 || none === total) return { state: 'none', text: 'No checks recorded yet', lastChecked };
	if (down > 0) {
		const text = down === total ? 'All sites down' : `${down} of ${total} ${total === 1 ? 'site' : 'sites'} down`;
		return { state: 'down', text, lastChecked };
	}
	if (none > 0)
		return { state: 'up', text: `${total - none} of ${total} sites up, ${none} not checked yet`, lastChecked };
	return { state: 'up', text: 'All sites up', lastChecked };
}

export function formatMs(ms: number): string {
	if (ms < 1000) return `${Math.round(ms)} ms`;
	return `${(ms / 1000).toFixed(ms < 10_000 ? 2 : 1)} s`;
}

/** What went wrong with a failed check, for display. */
export function checkProblem(check: CheckSummary): string {
	if (check.error) return check.error;
	if (check.status !== null) return `HTTP ${check.status}`;
	return 'No response';
}

export function checkTitle(check: CheckSummary, when: string): string {
	const parts = [check.up ? 'Up' : 'Down'];
	if (check.status !== null) parts.push(String(check.status));
	else if (!check.up) parts.push(checkProblem(check));
	parts.push(formatMs(check.responseMs), when);
	return parts.join(', ');
}

/** Deterministic, timezone-independent form used for server rendering before the browser localizes it. */
export function formatUtc(date: Date): string {
	return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

export function formatRelative(date: Date, now: Date): string {
	const seconds = Math.round((now.getTime() - date.getTime()) / 1000);
	if (seconds < 45) return 'just now';
	const minutes = Math.round(seconds / 60);
	if (minutes < 60) return `${minutes} min ago`;
	const hours = Math.round(minutes / 60);
	if (hours < 24) return `${hours} h ago`;
	const days = Math.round(hours / 24);
	return `${days} ${days === 1 ? 'day' : 'days'} ago`;
}
