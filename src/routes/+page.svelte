<script lang="ts">
	import type { PageProps } from './$types';
	import { overallStatus } from '$lib/format';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import LocalTime from '$lib/components/LocalTime.svelte';
	import SiteRow from '$lib/components/SiteRow.svelte';
	import Unavailable from '$lib/components/Unavailable.svelte';

	let { data }: PageProps = $props();

	const overall = $derived(data.ok ? overallStatus(data.sites) : null);
</script>

<svelte:head>
	<title>Status</title>
	{#if data.canonical}
		<link rel="canonical" href={data.canonical} />
		<meta property="og:url" content={data.canonical} />
	{/if}
	<meta property="og:title" content="Status" />
	<meta name="description" content="Current status, uptime and incidents for the sites I run." />
</svelte:head>

{#if !data.ok || !overall}
	<Unavailable />
{:else}
	<section aria-labelledby="overall">
		<h1 id="overall" class="text-2xl font-semibold tracking-tight">
			<StatusBadge state={overall.state} label={overall.text} />
		</h1>
		{#if overall.lastChecked}
			<p class="mt-1 text-sm text-muted">Last checked <LocalTime date={overall.lastChecked} relative /></p>
		{/if}
	</section>

	{#if data.sites.length === 0}
		<p class="mt-8 text-muted">No sites are being watched.</p>
	{:else}
		<ul class="mt-8 divide-y divide-edge border-t border-edge">
			{#each data.sites as summary (summary.site.id)}
				<SiteRow {summary} slots={data.recentCount} />
			{/each}
		</ul>
	{/if}
{/if}
