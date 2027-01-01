<script lang="ts">
	import { t } from '$lib/i18n';
	import ToolHeader from '$lib/components/ToolHeader.svelte';
	import { takeHandoff } from '$lib/handoff';
	import { onMount } from 'svelte';
	import { toolBySlug } from '$lib/tools';
	import { cleanText, type CleanResult } from '$lib/urls';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import { Textarea } from '$lib/components/ui/textarea/index.js';
	import * as Alert from '$lib/components/ui/alert/index.js';
	import CheckIcon from '@lucide/svelte/icons/check';
	import CopyIcon from '@lucide/svelte/icons/copy';

	const tool = toolBySlug('urls')!;

	let dirty = $state('');
	let copied = $state(false);

	const results: CleanResult[] = $derived(cleanText(dirty));
	const cleanBlock = $derived(results.map((r) => r.output).join('\n'));
	const anyChange = $derived(results.some((r) => r.changed));
	const errors = $derived(results.filter((r) => r.error));
	const removed = $derived(results.flatMap((r) => r.removed));
	const unwrapped = $derived(results.filter((r) => r.unwrapped).length);

	async function copyClean() {
		if (!cleanBlock) return;
		await navigator.clipboard.writeText(cleanBlock);
		copied = true;
		setTimeout(() => {
			copied = false;
		}, 1500);
	}

	onMount(() => {
		const h = takeHandoff('urls');
		if (h?.text) dirty = h.text;
	});
</script>

<ToolHeader {tool} />

<div class="grid gap-x-10 gap-y-6 md:grid-cols-2">
	<div class="space-y-2">
		<div class="flex h-8 items-center">
			<Label for="dirty">{t('Uno o más links, uno por línea')}</Label>
		</div>
		<Textarea
			id="dirty"
			bind:value={dirty}
			class="min-h-44 font-mono text-sm"
			placeholder="https://x.com/…?s=20&t=…"
		/>
	</div>
	<div class="space-y-2">
		<div class="flex h-8 items-center justify-between gap-2">
			<Label for="clean">{t('Limpio')}</Label>
			<Button size="sm" variant="outline" disabled={!cleanBlock} onclick={copyClean}>
				{#if copied}
					<CheckIcon />
					{t('Copiado')}
				{:else}
					<CopyIcon />
					{t('Copiar')}
				{/if}
			</Button>
		</div>
		<Textarea
			id="clean"
			value={cleanBlock}
			readonly
			class="bg-background min-h-44 font-mono text-sm"
			placeholder={t('Acá aparece el link sin rastreo, listo para copiar.')}
		/>
	</div>
</div>

{#if results.length}
	<div class="mt-6 space-y-3">
		{#if !anyChange && errors.length === 0}
			<p class="text-muted-foreground text-sm">{t('Ya estaba limpio: no tenía rastreo.')}</p>
		{/if}
		{#if unwrapped}
			<p class="text-sm">{unwrapped === 1
					? t('Se desarmó 1 redirector (Google/Facebook/etc.), sin pedir nada a la red.')
					: t('Se desarmaron {n} redirectores (Google/Facebook/etc.), sin pedir nada a la red.', { n: unwrapped })}</p>
		{/if}
		{#if removed.length}
			<div class="flex flex-wrap items-center gap-2">
				<span class="text-ink-mute text-sm">{t('Se sacó:')}</span>
				{#each removed as param, i (`${param.name}-${i}`)}
					<Badge variant="outline" class="font-mono">{param.name}</Badge>
				{/each}
			</div>
		{/if}
		{#if errors.length}
			<Alert.Root variant="destructive">
				<Alert.Title>{errors.length === 1 ? t('No pude leer 1 línea') : t('No pude leer {n} líneas', { n: errors.length })}</Alert.Title>
				<Alert.Description>
					{errors.map((e) => e.input).join(' · ')}
				</Alert.Description>
			</Alert.Root>
		{/if}
	</div>

	<div class="mt-8 space-y-6">
		{#each results as r, i (`${i}-${r.input}`)}
			{#if !r.error && r.host}
				<div class="space-y-3 border-t pt-4">
					<p class="font-mono text-sm break-all">{r.host.unicode}</p>
					<div class="flex flex-wrap gap-2">
						{#if r.host.punycode}
							<Badge variant="outline">punycode {r.host.ascii}</Badge>
						{/if}
						{#if r.host.mixedScript}
							<Badge variant="destructive">{t('scripts mezclados')}</Badge>
						{/if}
						{#if r.amp}
							<Badge variant="secondary">{t('AMP → canónico')}</Badge>
						{/if}
						{#if r.mobile}
							<Badge variant="secondary">{t('móvil → canónico')}</Badge>
						{/if}
					</div>
					{#if r.params.length}
						<div class="overflow-x-auto">
							<table class="w-full text-left text-sm">
								<thead>
									<tr class="text-muted-foreground">
										<th class="py-1 pr-3 font-medium">{t('parámetro')}</th>
										<th class="py-1 pr-3 font-medium">{t('valor')}</th>
										<th class="py-1 font-medium"></th>
									</tr>
								</thead>
								<tbody>
									{#each r.params as p, pi (`${p.where}-${p.name}-${pi}`)}
										<tr class="border-t font-mono text-xs">
											<td class="py-1 pr-3 align-top">
												{p.name}
												{#if p.where === 'hash'}
													<span class="text-muted-foreground">#</span>
												{/if}
											</td>
											<td class="py-1 pr-3 align-top break-all">{p.value}</td>
											<td class="py-1 align-top">
												{#if p.tracking}
													<Badge variant="outline">{t('rastreo')}</Badge>
												{/if}
											</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					{/if}
				</div>
			{/if}
		{/each}
	</div>
{/if}
