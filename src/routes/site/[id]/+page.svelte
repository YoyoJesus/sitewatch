<script lang="ts">
	import type { PageProps } from './$types';
	import IconBack from '~icons/lucide/arrow-left';
	import IconExternal from '~icons/lucide/external-link';
	import { RETENTION_DAYS } from '$lib/sites.config';
	import { checkProblem, formatMs, siteState } from '$lib/format';
	import { formatDuration } from '$lib/uptime';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import HistoryStrip from '$lib/components/HistoryStrip.svelte';
	import UptimeCells from '$lib/components/UptimeCells.svelte';
	import LocalTime from '$lib/components/LocalTime.svelte';
	import Unavailable from '$lib/components/Unavailable.svelte';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.site.name} | Status</title>
	{#if data.canonical}
		<link rel="canonical" href={data.canonical} />
		<meta property="og:url" content={data.canonical} />
	{/if}
	<meta property="og:title" content="{data.site.name} | Status" />
</svelte:head>

<a href="/" class="inline-flex items-center gap-1.5 text-sm text-muted hover:text-white">
	<IconBack class="size-4" aria-hidden="true" />
	All sites
</a>

{#if !data.ok}
	<div class="mt-6"><Unavailable /></div>
{:else}
	{@const summary = data.detail.summary}
	{@const latest = summary.latest}
	{@const state = siteState(latest)}

	<div class="mt-4 flex flex-col gap-1">
		<h1 class="text-2xl font-semibold tracking-tight break-words">{data.site.name}</h1>
		<a
			href={data.site.url}
			rel="noopener"
			class="inline-flex w-fit max-w-full items-center gap-1.5 text-sm break-all text-primary hover:underline"
		>
			{data.site.url}
			<IconExternal class="size-3.5 shrink-0" aria-hidden="true" />
		</a>
	</div>

	<section
		aria-label="Current status"
		class="mt-8 grid grid-cols-[minmax(0,1fr)] gap-6 border-y border-edge py-5 sm:grid-cols-[minmax(0,1fr)_auto]"
	>
		<div>
			<p class="text-lg font-medium"><StatusBadge {state} /></p>
			<p class="mt-1 text-sm text-muted">
				{#if latest}
					{#if !latest.up}{checkProblem(latest)}.{/if}
					Checked <LocalTime date={latest.checkedAt} relative />, {latest.up ? 'responded in' : 'failed after'}
					{formatMs(latest.responseMs)}.
				{:else}
					No checks recorded yet.
				{/if}
			</p>
		</div>
		<UptimeCells uptime={summary.uptime} />
		<div class="min-w-0 sm:col-span-2">
			<HistoryStrip checks={summary.recent} slots={Math.max(summary.recent.length, 60)} size="lg" />
			{#if summary.recent.length > 0}
				<p class="mt-1.5 flex justify-between text-xs text-muted">
					<span>Last {summary.recent.length} {summary.recent.length === 1 ? 'check' : 'checks'}</span>
					<span>Latest</span>
				</p>
			{/if}
		</div>
	</section>

	<section aria-labelledby="incidents" class="mt-10">
		<h2 id="incidents" class="text-lg font-semibold tracking-tight">Incidents</h2>
		{#if data.detail.incidents.length === 0}
			<p class="mt-3 text-muted">No incidents in the last {RETENTION_DAYS} days.</p>
		{:else}
			<ol class="mt-3 divide-y divide-edge border-t border-edge">
				{#each data.detail.incidents as incident (incident.start.getTime())}
					<li class="grid gap-1 py-4 sm:grid-cols-[12rem_11rem_minmax(0,1fr)] sm:gap-6">
						<div class="text-sm">
							<LocalTime date={incident.start} />
						</div>
						<div class="text-sm tabular-nums">
							{#if incident.end}
								Down for {formatDuration(incident.durationMs)}
							{:else}
								<span class="text-down">Ongoing</span>, {formatDuration(incident.durationMs)} so far
							{/if}
						</div>
						<div class="min-w-0 text-sm">
							<p class="break-words">{incident.error}</p>
							<p class="text-muted">
								{incident.checks}
								{incident.checks === 1 ? 'failed check' : 'failed checks'}
							</p>
						</div>
					</li>
				{/each}
			</ol>
		{/if}
	</section>
{/if}
