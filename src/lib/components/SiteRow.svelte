<script lang="ts">
	import type { SiteSummary } from '$lib/types';
	import { checkProblem, formatMs, siteState } from '$lib/format';
	import StatusBadge from './StatusBadge.svelte';
	import HistoryStrip from './HistoryStrip.svelte';
	import UptimeCells from './UptimeCells.svelte';

	let { summary, slots }: { summary: SiteSummary; slots: number } = $props();

	const state = $derived(siteState(summary.latest));
</script>

<li
	class="grid grid-cols-[minmax(0,1fr)] gap-3 py-4 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_auto] sm:items-center sm:gap-6 md:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto]"
>
	<div class="flex min-w-0 items-baseline justify-between gap-3 sm:block">
		<a href="/site/{summary.site.id}" class="block truncate font-medium text-white hover:text-primary hover:underline">
			{summary.site.name}
		</a>
		<div class="mt-0.5 flex min-w-0 shrink-0 items-center gap-2 text-sm">
			<StatusBadge {state} />
			{#if state === 'down' && summary.latest}
				<span class="hidden truncate text-muted sm:inline" title={checkProblem(summary.latest)}>
					{checkProblem(summary.latest)}
				</span>
			{/if}
		</div>
	</div>

	<HistoryStrip checks={summary.recent} {slots} />

	<div class="flex items-start justify-between gap-6">
		<dl class="flex flex-col-reverse text-left tabular-nums sm:w-18 sm:text-right">
			<dt class="text-xs text-muted">Response</dt>
			<dd class="text-sm {summary.latest ? '' : 'text-muted'}">
				{summary.latest ? formatMs(summary.latest.responseMs) : '-'}
			</dd>
		</dl>
		<UptimeCells uptime={summary.uptime} />
	</div>
</li>
