<script lang="ts">
	import { formatRelative, formatUtc } from '$lib/format';

	let { date, relative = false }: { date: Date; relative?: boolean } = $props();

	const absolute = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

	let mounted = $state(false);
	let now = $state(new Date());

	$effect(() => {
		mounted = true;
		if (!relative) return;
		const timer = setInterval(() => (now = new Date()), 30_000);
		return () => clearInterval(timer);
	});

	const local = $derived(mounted ? absolute.format(date) : formatUtc(date));
	const text = $derived(relative && mounted ? formatRelative(date, now) : local);
</script>

<time datetime={date.toISOString()} title={relative ? local : undefined}>{text}</time>
