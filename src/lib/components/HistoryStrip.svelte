<script lang="ts">
	import type { CheckSummary } from '$lib/types';
	import { checkTitle, formatUtc } from '$lib/format';

	let {
		checks,
		slots = checks.length,
		size = 'sm'
	}: { checks: CheckSummary[]; slots?: number; size?: 'sm' | 'lg' } = $props();

	const absolute = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

	let mounted = $state(false);
	$effect(() => {
		mounted = true;
	});

	const empty = $derived(Math.max(0, slots - checks.length));
	const down = $derived(checks.filter((c) => !c.up).length);
	const label = $derived(
		checks.length === 0
			? 'No checks yet'
			: `Last ${checks.length} ${checks.length === 1 ? 'check' : 'checks'}, oldest first: ${checks.length - down} up, ${down} down`
	);

	function title(check: CheckSummary): string {
		return checkTitle(check, mounted ? absolute.format(check.checkedAt) : formatUtc(check.checkedAt));
	}
</script>

<!-- Overflow clips the oldest bars on the left, so narrow screens show fewer, most recent checks. -->
<div
	role="img"
	aria-label={label}
	class="flex min-w-0 items-end justify-end overflow-hidden {size === 'lg' ? 'h-10 gap-0.5' : 'h-6 gap-0.5'}"
>
	{#each { length: empty }, i (i)}
		<span class="h-1/4 shrink-0 rounded-[1px] bg-edge {size === 'lg' ? 'max-w-4 min-w-[3px] flex-1' : 'w-1'}"></span>
	{/each}
	{#each checks as check (check.checkedAt.getTime())}
		<span
			title={title(check)}
			class="shrink-0 rounded-[1px] {size === 'lg' ? 'max-w-4 min-w-[3px] flex-1' : 'w-1'} {check.up
				? 'h-2/3 bg-up/80 hover:bg-up'
				: 'h-full bg-down hover:bg-down/80'}"
		></span>
	{/each}
</div>
