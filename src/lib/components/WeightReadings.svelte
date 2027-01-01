<script lang="ts">
	import { t } from '$lib/i18n';
	import Gauge from './Gauge.svelte';
	import Reading from './Reading.svelte';
	import { splitBytes } from '$lib/format-bytes';

	let { before, after }: { before: number; after: number } = $props();

	const b = $derived(splitBytes(before));
	const a = $derived(splitBytes(after));
	const lighter = $derived(after < before);
</script>

<dl class="flex flex-wrap gap-x-12 gap-y-3">
	<Reading label={t('antes')} value={b.value} unit={b.unit} size="lg" />
	<Reading label={t('después')} value={a.value} unit={a.unit} size="lg" />
	{#if lighter}
		<Reading label={t('ahorro')} value="{Math.round((1 - after / before) * 100)}%" size="lg" />
	{/if}
</dl>
{#if lighter}
	<Gauge value={(after / before) * 100} label={t('Peso final respecto del original')} tone="ink" />
	<p class="text-ink-mute text-xs">{t('Cuánto pesa ahora respecto del original.')}</p>
{/if}
