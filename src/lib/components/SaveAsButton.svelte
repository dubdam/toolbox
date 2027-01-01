<script lang="ts">
	import { t, tm } from '$lib/i18n';
	import { enhance } from '$app/forms';
	import { Button } from '$lib/components/ui/button/index.js';
	import FolderIcon from '@lucide/svelte/icons/folder';
	import SaveIcon from '@lucide/svelte/icons/save';

	let {
		fields,
		action = '?/save',
		auto = false,
		label,
		variant = 'default',
		onsaved
	}: {
		fields: Record<string, string>;
		action?: string;
		auto?: boolean;
		label?: string;
		variant?: 'default' | 'outline';
		onsaved?: (path: string) => void;
	} = $props();

	let formEl = $state<HTMLFormElement | null>(null);
	let pending = $state(false);
	let savedTo = $state<string | null>(null);
	let saveError = $state<string | null>(null);
	let fired = false;

	async function reveal(path: string) {
		const res = await fetch('/saved/reveal', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ path })
		});
		if (!res.ok) saveError = 'no pude abrir el explorador';
	}

	$effect(() => {
		if (auto && formEl && !fired) {
			fired = true;
			formEl.requestSubmit();
		}
	});
</script>

<form
	bind:this={formEl}
	method="POST"
	{action}
	class="contents"
	use:enhance={() => {
		pending = true;
		saveError = null;
		return async ({ result }) => {
			pending = false;
			if (result.type === 'success') {
				const saved = result.data as { savedTo?: string | null; downloadUrl?: string } | undefined;
				if (saved?.downloadUrl) {
					const a = document.createElement('a');
					a.href = saved.downloadUrl;
					a.download = '';
					a.click();
				}
				const to = saved?.savedTo;
				if (to) {
					savedTo = to;
					onsaved?.(to);
				}
			} else if (result.type === 'failure') {
				saveError = (result.data as { saveError?: string } | undefined)?.saveError ?? 'no pude guardar';
			} else if (result.type === 'error') {
				saveError = 'no pude guardar';
			}
		};
	}}
>
	{#each Object.entries(fields) as [name, value] (name)}
		<input type="hidden" {name} {value} />
	{/each}
	<Button size="sm" {variant} type="submit" disabled={pending}>
		<SaveIcon />
		{pending ? t('Elegí dónde guardar…') : (label ?? t('Guardar como…'))}
	</Button>
</form>
{#if savedTo}
	<Button size="sm" variant="outline" type="button" onclick={() => reveal(savedTo!)}>
		<FolderIcon />
		{t('Mostrar en el explorador')}
	</Button>
	<p class="text-muted-foreground basis-full font-mono text-xs break-all">{t('guardado en {path}', { path: savedTo })}</p>
{/if}
{#if saveError}
	<p class="text-destructive basis-full text-sm" role="alert">{tm(saveError)}</p>
{/if}
