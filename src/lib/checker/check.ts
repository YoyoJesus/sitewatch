import { MAX_REDIRECTS, TIMEOUT_MS } from '../sites.config';
import type { CheckResult, ErrorKind, Probe, RedirectHop, Site } from '../types';

export interface CheckOptions {
	fetch?: typeof fetch;
	timeoutMs?: number;
	maxRedirects?: number;
	now?: () => Date;
}

const USER_AGENT = 'sitewatch (+https://github.com/YoyoJesus/sitewatch)';
const MAX_MESSAGE_LENGTH = 300;

const DNS_CODES = new Set(['ENOTFOUND', 'EAI_AGAIN', 'EAI_FAIL', 'EAI_NONAME', 'ENODATA']);
const CONNECTION_CODES = new Set([
	'ECONNREFUSED',
	'ECONNRESET',
	'ECONNABORTED',
	'EPIPE',
	'EHOSTUNREACH',
	'ENETUNREACH',
	'EHOSTDOWN',
	'UND_ERR_SOCKET',
	'UND_ERR_CLOSED'
]);
const TIMEOUT_CODES = new Set([
	'ETIMEDOUT',
	'UND_ERR_CONNECT_TIMEOUT',
	'UND_ERR_HEADERS_TIMEOUT',
	'UND_ERR_BODY_TIMEOUT'
]);
const TLS_CODES = new Set(['EPROTO', 'CERT_HAS_EXPIRED', 'CERT_NOT_YET_VALID', 'HOSTNAME_MISMATCH']);
const TLS_CODE_PATTERN = /^(ERR_TLS_|ERR_SSL_)|CERT|SELF_SIGNED|UNABLE_TO_(VERIFY|GET)/;

interface ErrorLike {
	name?: unknown;
	message?: unknown;
	code?: unknown;
	cause?: unknown;
	errors?: unknown;
}

function errorChain(err: unknown, depth = 0): ErrorLike[] {
	if (depth > 5 || typeof err !== 'object' || err === null) return [];
	const e = err as ErrorLike;
	const nested = Array.isArray(e.errors) ? e.errors.flatMap((inner) => errorChain(inner, depth + 1)) : [];
	return [e, ...errorChain(e.cause, depth + 1), ...nested];
}

function truncate(message: string): string {
	return message.length > MAX_MESSAGE_LENGTH ? `${message.slice(0, MAX_MESSAGE_LENGTH - 3)}...` : message;
}

function kindForCode(code: string): ErrorKind | null {
	if (TIMEOUT_CODES.has(code)) return 'timeout';
	if (DNS_CODES.has(code)) return 'dns';
	if (CONNECTION_CODES.has(code)) return 'connection';
	if (TLS_CODES.has(code) || TLS_CODE_PATTERN.test(code)) return 'tls';
	return null;
}

const LABELS: Record<ErrorKind, string> = {
	timeout: 'Timeout',
	tls: 'TLS',
	dns: 'DNS',
	connection: 'Connection',
	too_many_redirects: 'Redirects',
	unexpected_redirect: 'Redirect',
	http: 'HTTP',
	probe: 'Probe',
	other: 'Error'
};

export function classifyFetchError(err: unknown): { kind: ErrorKind; message: string } {
	const chain = errorChain(err);
	if (chain.some((e) => e.name === 'TimeoutError' || e.name === 'AbortError')) {
		return { kind: 'timeout', message: 'Request timed out' };
	}
	for (const e of chain) {
		if (typeof e.code !== 'string') continue;
		const kind = kindForCode(e.code);
		if (!kind) continue;
		const detail = typeof e.message === 'string' && e.message ? e.message : e.code;
		const suffix = detail.includes(e.code) ? '' : ` (${e.code})`;
		return { kind, message: truncate(`${LABELS[kind]}: ${detail}${suffix}`) };
	}
	const deepest = [...chain].reverse().find((e) => typeof e.message === 'string' && e.message);
	const message = deepest ? String(deepest.message) : String(err);
	return { kind: 'other', message: truncate(message || 'Unknown error') };
}

function stripTrailingSlash(path: string): string {
	return path.endsWith('/') ? path.slice(0, -1) : path;
}

export function isExpectedDestination(finalUrl: string, site: Site): boolean {
	let final: URL;
	let expected: URL;
	try {
		final = new URL(finalUrl);
		expected = new URL(site.expect ?? site.url);
	} catch {
		return false;
	}
	if (final.origin !== expected.origin) return false;
	const finalPath = stripTrailingSlash(final.pathname);
	const expectedPath = stripTrailingSlash(expected.pathname);
	return finalPath === expectedPath || finalPath.startsWith(`${expectedPath}/`);
}

async function discardBody(res: Response): Promise<void> {
	try {
		await res.body?.cancel();
	} catch {
		// The body is not needed, so a failure to cancel it does not matter.
	}
}

interface ProbeOutcome {
	url: string;
	status: number;
	/** Why the probe failed, or null when it passed. */
	failure: string | null;
}

async function runProbe(probe: Probe, site: Site, doFetch: typeof fetch, signal: AbortSignal): Promise<ProbeOutcome> {
	const url = new URL(probe.path, site.url);
	const method = probe.method ?? 'GET';
	const headers: Record<string, string> = { 'user-agent': USER_AGENT, accept: 'text/html,*/*' };
	if (method !== 'GET') headers.origin = url.origin;
	const res = await doFetch(url.toString(), {
		method,
		redirect: 'manual',
		signal,
		headers,
		body: probe.form ? new URLSearchParams(probe.form) : undefined
	});
	const label = `${method} ${url.pathname}`;
	const outcome = (failure: string | null): ProbeOutcome => ({ url: url.toString(), status: res.status, failure });
	if (!probe.expectStatus.includes(res.status)) {
		await discardBody(res);
		return outcome(`${label} returned HTTP ${res.status}, expected ${probe.expectStatus.join(' or ')}`);
	}
	if (probe.expectText === undefined) {
		await discardBody(res);
		return outcome(null);
	}
	const body = await res.text();
	return outcome(body.includes(probe.expectText) ? null : `${label} did not contain "${probe.expectText}"`);
}

export async function checkSite(site: Site, options: CheckOptions = {}): Promise<CheckResult> {
	const doFetch = options.fetch ?? fetch;
	const timeoutMs = options.timeoutMs ?? TIMEOUT_MS;
	const maxRedirects = options.maxRedirects ?? MAX_REDIRECTS;
	const checkedAt = options.now ? options.now() : new Date();
	const start = performance.now();
	const redirects: RedirectHop[] = [];
	const elapsed = () => Math.round(performance.now() - start);

	const result = (fields: Partial<CheckResult> & Pick<CheckResult, 'up'>): CheckResult => ({
		siteId: site.id,
		checkedAt,
		status: null,
		responseMs: elapsed(),
		redirects,
		finalUrl: null,
		errorKind: null,
		error: null,
		...fields
	});
	const down = (kind: ErrorKind, error: string, status: number | null, finalUrl: string | null) =>
		result({ up: false, errorKind: kind, error: truncate(error), status, finalUrl });

	let url = site.url;
	const signal = AbortSignal.timeout(timeoutMs);
	try {
		for (;;) {
			const res = await doFetch(url, {
				method: 'GET',
				redirect: 'manual',
				signal,
				headers: { 'user-agent': USER_AGENT, accept: 'text/html,*/*' }
			});
			const status = res.status;
			await discardBody(res);

			if (status >= 300 && status < 400) {
				const location = res.headers.get('location');
				if (!location) return down('http', `HTTP ${status} without a Location header`, status, url);
				const next = new URL(location, url).toString();
				redirects.push({ status, location: next });
				if (redirects.length > maxRedirects) {
					return down('too_many_redirects', `More than ${maxRedirects} redirects`, status, next);
				}
				url = next;
				continue;
			}

			if (status < 200 || status >= 300) return down('http', `HTTP ${status}`, status, url);
			if (redirects.length > 0 && !isExpectedDestination(url, site)) {
				return down('unexpected_redirect', `Redirected to ${url}`, status, url);
			}
			for (const probe of site.probes ?? []) {
				const outcome = await runProbe(probe, site, doFetch, signal);
				if (outcome.failure) return down('probe', outcome.failure, outcome.status, outcome.url);
			}
			return result({ up: true, status, finalUrl: url });
		}
	} catch (err) {
		if (signal.aborted) return down('timeout', `Timed out after ${timeoutMs} ms`, null, null);
		const { kind, message } = classifyFetchError(err);
		return down(kind, message, null, null);
	}
}

export function checkAll(sites: Site[], options: CheckOptions = {}): Promise<CheckResult[]> {
	return Promise.all(sites.map((site) => checkSite(site, options)));
}
