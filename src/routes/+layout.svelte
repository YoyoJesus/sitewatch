<script lang="ts">
	import '../app.css';
	import type { Snippet } from 'svelte';
	import favicon from '$lib/assets/favicon.svg';
	import { RETENTION_DAYS } from '$lib/sites.config';

	let { children }: { children: Snippet } = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<div class="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 sm:px-6">
	<header class="border-b border-edge py-6">
		<a href="/" class="text-lg font-semibold tracking-tight text-white no-underline hover:text-primary">Status</a>
		<p class="mt-1 text-sm text-muted">Uptime and incidents for the sites I run.</p>
	</header>

	<main class="flex-1 py-8">
		{@render children()}
	</main>

	<footer class="border-t border-edge py-6 text-sm text-muted">
		Checks run every 10 minutes. History is kept for {RETENTION_DAYS} days.
	</footer>
</div>
