<script lang="ts">
	import IconCheck from '~icons/lucide/circle-check';
	import IconDown from '~icons/lucide/circle-x';
	import IconNone from '~icons/lucide/circle-dashed';
	import { STATE_LABEL, type SiteState } from '$lib/format';

	let { state, label }: { state: SiteState; label?: string } = $props();

	const Icon = $derived(state === 'up' ? IconCheck : state === 'down' ? IconDown : IconNone);
	const color = $derived(state === 'up' ? 'text-up' : state === 'down' ? 'text-down' : 'text-none');
</script>

<span class="inline-flex items-center gap-[0.4em] {color}">
	<Icon class="size-[1em] shrink-0" aria-hidden="true" />
	<span>{label ?? STATE_LABEL[state]}</span>
</span>
