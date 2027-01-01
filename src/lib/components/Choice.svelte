<script lang="ts" generics="T extends string">
	import { t } from '$lib/i18n';
	import { cn } from '$lib/utils.js';

	type Option = { value: T; label: string; hint?: string; disabled?: boolean };

	let {
		name,
		options,
		value = $bindable(),
		label,
		stacked = false
	}: {
		name: string;
		options: Option[];
		value: T;
		label: string;
		stacked?: boolean;
	} = $props();
</script>

<div
	role="radiogroup"
	aria-label={label}
	class={cn(stacked ? 'grid gap-2 sm:grid-cols-2' : 'border-input bg-card inline-flex flex-wrap gap-1 rounded-lg border p-1')}
>
	{#each options as o (o.value)}
		<label
			class={cn(
				'has-[:focus-visible]:outline-ink cursor-pointer has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-40 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2',
				stacked
					? 'border-input bg-card has-[:checked]:border-ink has-[:checked]:ring-ink has-[:checked]:ring-1 rounded-md border px-4 py-3 not-has-[:checked]:hover:border-ink-mute'
					: 'has-[:checked]:bg-ink has-[:checked]:text-background rounded-md px-3.5 py-1.5 text-sm font-medium not-has-[:checked]:hover:bg-muted'
			)}
		>
			<input type="radio" class="sr-only" {name} value={o.value} bind:group={value} disabled={o.disabled} />
			{#if stacked}
				<span class="text-ink block text-sm font-semibold">{o.label}</span>
				{#if o.hint}
					<span class="text-ink-mute mt-0.5 block text-sm">{o.hint}</span>
				{/if}
			{:else}
				{o.label}
			{/if}
		</label>
	{/each}
</div>
