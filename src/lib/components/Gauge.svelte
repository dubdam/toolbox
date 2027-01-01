<script lang="ts">
	import { t } from '$lib/i18n';
	let {
		value = 0,
		label,
		tone = 'signal'
	}: { value?: number | null; label?: string; tone?: 'signal' | 'ink' } = $props();

	const pct = $derived(Math.min(100, Math.max(0, Math.round(value ?? 0))));
</script>

<div class="flex items-end gap-3">
	<div
		role="progressbar"
		aria-label={label ?? t('Progreso')}
		aria-valuemin={0}
		aria-valuemax={100}
		aria-valuenow={pct}
		class="min-w-0 flex-1"
	>
		<div class="bg-wash h-2 overflow-hidden rounded-xs">
			<div
				class={[tone === 'ink' ? 'bg-ink' : 'bg-signal', 'h-full transition-[width] duration-300']}
				style="width: {pct}%"
			></div>
		</div>
		<div class="gauge-ticks mt-1 h-2" aria-hidden="true"></div>
	</div>
	<span class="text-ink w-12 shrink-0 text-right font-mono text-sm">{pct}%</span>
</div>

<style>
	/* Regla graduada: una marca cada 10%, más alta en 0, 50 y 100. */
	.gauge-ticks {
		background-image:
			linear-gradient(var(--ink-mute), var(--ink-mute)), linear-gradient(var(--ink-mute), var(--ink-mute)),
			linear-gradient(var(--ink-mute), var(--ink-mute)),
			repeating-linear-gradient(to right, var(--input) 0 1px, transparent 1px 10%);
		background-size:
			1px 100%,
			1px 100%,
			1px 100%,
			100% 50%;
		background-position:
			0 0,
			50% 0,
			100% 0,
			0 0;
		background-repeat: no-repeat;
	}
</style>
