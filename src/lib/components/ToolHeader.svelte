<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ToolDef } from '$lib/tools';

	let { tool, children }: { tool: ToolDef; children?: Snippet } = $props();
</script>

<div class="mb-8 space-y-2">
	<h1>{tool.name}</h1>
	<p class="text-ink-mute max-w-2xl">{tool.blurb}</p>
	{#if tool.needsNet || children}
		<p class="text-ink-mute flex flex-wrap gap-x-4 text-sm">
			{#if tool.needsNet}
				<span>El link lo baja esta máquina, no un sitio ajeno.</span>
			{/if}
			{@render children?.()}
		</p>
	{/if}
</div>
