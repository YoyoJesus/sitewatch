<script lang="ts">
	import type { UptimeWindows } from '$lib/types';
	import { formatUptime } from '$lib/uptime';

	let { uptime }: { uptime: UptimeWindows } = $props();

	const cells = $derived([
		{ label: '24h', value: uptime.day },
		{ label: '7d', value: uptime.week },
		{ label: '30d', value: uptime.month }
	]);
</script>

<dl class="grid grid-cols-[repeat(3,3.75rem)] gap-x-3 text-right tabular-nums">
	{#each cells as cell (cell.label)}
		<div class="flex flex-col-reverse">
			<dt class="text-xs text-muted">{cell.label}</dt>
			<dd class={cell.value === null ? 'text-sm text-muted' : 'text-sm'}>
				{cell.value === null ? '-' : formatUptime(cell.value)}
				{#if cell.value === null}<span class="sr-only">No data</span>{/if}
			</dd>
		</div>
	{/each}
</dl>
