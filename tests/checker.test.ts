import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkSite, classifyFetchError, isExpectedDestination } from '../src/lib/checker/check';
import type { Site } from '../src/lib/types';

type Route = { status: number; location?: string } | Error;

function fakeFetch(routes: Record<string, Route>): typeof fetch {
	return async (input) => {
		const url = String(input);
		const route = routes[url];
		if (!route) throw new Error(`No fake route for ${url}`);
		if (route instanceof Error) throw route;
		const headers: Record<string, string> = route.location ? { location: route.location } : {};
		return new Response(null, { status: route.status, headers });
	};
}

function undiciError(code: string, message: string): TypeError {
	const cause = Object.assign(new Error(message), { code });
	return new TypeError('fetch failed', { cause });
}

const site: Site = { id: 'example', name: 'Example', url: 'https://example.test' };

describe('checkSite', () => {
	it('is up on a 200 with no redirects', async () => {
		const r = await checkSite(site, { fetch: fakeFetch({ 'https://example.test': { status: 200 } }) });
		expect(r).toMatchObject({ up: true, status: 200, redirects: [], errorKind: null, error: null });
		expect(r.finalUrl).toBe('https://example.test');
	});

	it('is up when a redirect ends at the expected place and records the hop', async () => {
		const s: Site = { ...site, expect: 'https://www.example.test/' };
		const r = await checkSite(s, {
			fetch: fakeFetch({
				'https://example.test': { status: 301, location: 'https://www.example.test/' },
				'https://www.example.test/': { status: 200 }
			})
		});
		expect(r.up).toBe(true);
		expect(r.redirects).toEqual([{ status: 301, location: 'https://www.example.test/' }]);
		expect(r.finalUrl).toBe('https://www.example.test/');
	});

	it('is down when a redirect ends on another host', async () => {
		const r = await checkSite(site, {
			fetch: fakeFetch({
				'https://example.test': { status: 302, location: 'https://parked.test/' },
				'https://parked.test/': { status: 200 }
			})
		});
		expect(r).toMatchObject({ up: false, status: 200, errorKind: 'unexpected_redirect' });
		expect(r.error).toContain('https://parked.test/');
	});

	it('resolves a relative Location against the current URL', async () => {
		const r = await checkSite(site, {
			fetch: fakeFetch({
				'https://example.test': { status: 307, location: '/home?x=1' },
				'https://example.test/home?x=1': { status: 200 }
			})
		});
		expect(r.redirects).toEqual([{ status: 307, location: 'https://example.test/home?x=1' }]);
		expect(r.up).toBe(true);
	});

	it('is down after more than maxRedirects hops', async () => {
		const r = await checkSite(site, {
			maxRedirects: 3,
			fetch: fakeFetch({
				'https://example.test': { status: 301, location: 'https://example.test/a' },
				'https://example.test/a': { status: 301, location: '/b' },
				'https://example.test/b': { status: 301, location: '/a' }
			})
		});
		expect(r).toMatchObject({ up: false, errorKind: 'too_many_redirects' });
		expect(r.redirects).toHaveLength(4);
	});

	it('is down on a 3xx with no Location header', async () => {
		const r = await checkSite(site, { fetch: fakeFetch({ 'https://example.test': { status: 302 } }) });
		expect(r).toMatchObject({ up: false, status: 302, errorKind: 'http' });
	});

	it.each([500, 503, 404, 403])('is down on HTTP %i', async (status) => {
		const r = await checkSite(site, { fetch: fakeFetch({ 'https://example.test': { status } }) });
		expect(r).toMatchObject({ up: false, status, errorKind: 'http', error: `HTTP ${status}` });
	});

	it('is down with tls when the certificate has expired', async () => {
		const err = undiciError('CERT_HAS_EXPIRED', 'certificate has expired');
		const r = await checkSite(site, { fetch: fakeFetch({ 'https://example.test': err }) });
		expect(r).toMatchObject({ up: false, status: null, errorKind: 'tls' });
	});

	it('is down with dns when the host does not resolve', async () => {
		const err = undiciError('ENOTFOUND', 'getaddrinfo ENOTFOUND example.test');
		const r = await checkSite(site, { fetch: fakeFetch({ 'https://example.test': err }) });
		expect(r).toMatchObject({ up: false, status: null, errorKind: 'dns' });
	});

	it('uses the injected clock for checkedAt', async () => {
		const at = new Date('2026-01-01T00:00:00Z');
		const r = await checkSite(site, { now: () => at, fetch: fakeFetch({ 'https://example.test': { status: 200 } }) });
		expect(r.checkedAt).toBe(at);
	});
});

describe('checkSite probes', () => {
	type Seen = { url: string; method: string; origin: string | null; body: string };

	function probeFetch(probe: { status: number; body?: string }, seen: Seen[] = []): typeof fetch {
		return async (input, init) => {
			const url = String(input);
			if (url === 'https://example.test') return new Response(null, { status: 200 });
			const headers = new Headers(init?.headers);
			seen.push({
				url,
				method: init?.method ?? 'GET',
				origin: headers.get('origin'),
				body: init?.body ? String(init.body) : ''
			});
			return new Response(probe.body ?? null, { status: probe.status });
		};
	}

	const withLoginProbe: Site = {
		...site,
		probes: [{ path: '/login', method: 'POST', form: { password: 'wrong' }, expectStatus: [400, 429] }]
	};

	it('is up when the probe returns an expected status, and posts the form with an Origin header', async () => {
		const seen: Seen[] = [];
		const r = await checkSite(withLoginProbe, { fetch: probeFetch({ status: 400 }, seen) });
		expect(r).toMatchObject({ up: true, status: 200, finalUrl: 'https://example.test' });
		expect(seen).toEqual([
			{ url: 'https://example.test/login', method: 'POST', origin: 'https://example.test', body: 'password=wrong' }
		]);
	});

	it('is down when the page loads but the probe gets a server error', async () => {
		const r = await checkSite(withLoginProbe, { fetch: probeFetch({ status: 500 }) });
		expect(r).toMatchObject({
			up: false,
			status: 500,
			errorKind: 'probe',
			finalUrl: 'https://example.test/login',
			error: 'POST /login returned HTTP 500, expected 400 or 429'
		});
	});

	it('is down when the probe body is missing the expected text', async () => {
		const s: Site = { ...site, probes: [{ path: '/', expectStatus: [200], expectText: 'Ready' }] };
		expect((await checkSite(s, { fetch: probeFetch({ status: 200, body: 'Ready' }) })).up).toBe(true);
		const r = await checkSite(s, { fetch: probeFetch({ status: 200, body: 'Something went wrong' }) });
		expect(r).toMatchObject({ up: false, errorKind: 'probe', error: 'GET / did not contain "Ready"' });
	});
});

describe('checkSite timeout against a local server', () => {
	let server: Server;
	let url: string;

	beforeAll(async () => {
		server = createServer(() => {});
		await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
		url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
	});

	afterAll(async () => {
		server.closeAllConnections();
		await new Promise<void>((resolve) => server.close(() => resolve()));
	});

	it('is down with timeout when the server never responds', async () => {
		const r = await checkSite({ ...site, url }, { timeoutMs: 200 });
		expect(r).toMatchObject({ up: false, status: null, errorKind: 'timeout' });
		expect(r.responseMs).toBeGreaterThanOrEqual(150);
	});
});

describe('isExpectedDestination', () => {
	const s: Site = { ...site, url: 'https://toolsmith.test', expect: 'https://www.toolsmith.test/' };

	it('matches the expected path and anything under it', () => {
		expect(isExpectedDestination('https://www.toolsmith.test/', s)).toBe(true);
		expect(isExpectedDestination('https://www.toolsmith.test/anything?q=1', s)).toBe(true);
		expect(isExpectedDestination('https://toolsmith.test/', s)).toBe(false);
	});

	it('ignores a trailing slash difference', () => {
		expect(isExpectedDestination('https://club.test/', { ...site, url: 'https://club.test' })).toBe(true);
		const withPath: Site = { ...site, expect: 'https://example.test/app/' };
		expect(isExpectedDestination('https://example.test/app', withPath)).toBe(true);
		expect(isExpectedDestination('https://example.test/application', withPath)).toBe(false);
	});

	it('rejects a different protocol or port', () => {
		expect(isExpectedDestination('http://example.test/', site)).toBe(false);
		expect(isExpectedDestination('https://example.test:8443/', site)).toBe(false);
	});
});

describe('classifyFetchError', () => {
	it('classifies TLS certificate errors', () => {
		expect(classifyFetchError(undiciError('CERT_HAS_EXPIRED', 'certificate has expired'))).toEqual({
			kind: 'tls',
			message: 'TLS: certificate has expired (CERT_HAS_EXPIRED)'
		});
		expect(classifyFetchError(undiciError('DEPTH_ZERO_SELF_SIGNED_CERT', 'self-signed certificate')).kind).toBe('tls');
		expect(classifyFetchError(undiciError('ERR_TLS_CERT_ALTNAME_INVALID', 'altname mismatch')).kind).toBe('tls');
	});

	it('classifies DNS failures', () => {
		expect(classifyFetchError(undiciError('ENOTFOUND', 'getaddrinfo ENOTFOUND a.test')).kind).toBe('dns');
		expect(classifyFetchError(undiciError('EAI_AGAIN', 'getaddrinfo EAI_AGAIN a.test')).kind).toBe('dns');
	});

	it('classifies connection failures, including nested AggregateErrors', () => {
		expect(classifyFetchError(undiciError('UND_ERR_SOCKET', 'other side closed')).kind).toBe('connection');
		const refused = Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:1'), { code: 'ECONNREFUSED' });
		const aggregate = new AggregateError([refused], 'connect failed');
		expect(classifyFetchError(new TypeError('fetch failed', { cause: aggregate })).kind).toBe('connection');
	});

	it('classifies timeout and abort DOMExceptions', () => {
		expect(classifyFetchError(new DOMException('timed out', 'TimeoutError')).kind).toBe('timeout');
		expect(classifyFetchError(new DOMException('aborted', 'AbortError')).kind).toBe('timeout');
	});

	it('falls back to other with a short message', () => {
		const r = classifyFetchError(new Error('x'.repeat(1000)));
		expect(r.kind).toBe('other');
		expect(r.message.length).toBeLessThanOrEqual(300);
	});
});
