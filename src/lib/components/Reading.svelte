<script lang="ts">
	import { t } from '$lib/i18n';
	import { cn } from '$lib/utils.js';

	let {
		label,
		value,
		unit,
		hint,
		size = 'md'
	}: {
		label: string;
		value: string;
		unit?: string;
		hint?: string;
		size?: 'md' | 'lg' | 'xl';
	} = $props();
</script>

<div class="min-w-0">
	<dt class="text-ink-mute font-mono text-xs">{label}</dt>
	<dd
		class={cn(
			'text-ink font-mono break-words',
			size === 'xl' ? 'text-6xl leading-none font-medium' : size === 'lg' ? 'text-2xl' : 'text-base'
		)}
	>
		{value}{#if unit}<span class="text-ink-mute ml-1.5 font-sans text-sm font-normal">{unit}</span>{/if}
	</dd>
	{#if hint}
		<dd class="text-ink-mute text-xs">{hint}</dd>
	{/if}
</div>
