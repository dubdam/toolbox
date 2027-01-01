<script lang="ts">
	import { t, tm } from '$lib/i18n';
	import ToolHeader from '$lib/components/ToolHeader.svelte';
	import Dropzone from '$lib/components/Dropzone.svelte';
	import { putFiles, takeHandoff } from '$lib/handoff';
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { toolBySlug } from '$lib/tools';
	import { HASH_ALGOS, type HashAlgo } from '$lib/hash-parse';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import { Textarea } from '$lib/components/ui/textarea/index.js';
	import * as Alert from '$lib/components/ui/alert/index.js';
	import * as Card from '$lib/components/ui/card/index.js';
	import CheckIcon from '@lucide/svelte/icons/check';
	import CopyIcon from '@lucide/svelte/icons/copy';
	import type { SubmitFunction } from '@sveltejs/kit';
	import type { ActionData } from './$types';

	const tool = toolBySlug('hash')!;
	const labels: Record<HashAlgo, string> = {
		md5: 'MD5',
		sha1: 'SHA-1',
		sha256: 'SHA-256',
		sha512: 'SHA-512',
		blake3: 'BLAKE3'
	};

	let { form }: { form: ActionData } = $props();
	let pending = $state(false);
	let inputEl = $state<HTMLInputElement | null>(null);
	let copied = $state<string | null>(null);
	let expected = $state('');
	let text = $state('');

	const results = $derived(form && 'results' in form ? form.results : undefined);
	const sameContent = $derived(
		results && results.length >= 2 && results.every((r) => r.sha256 === results[0]!.sha256)
	);
	const different = $derived(
		results && results.length >= 2 && results.some((r) => r.sha256 !== results[0]!.sha256)
	);

	const onEnhance: SubmitFunction = () => {
		pending = true;
		return async ({ update }) => {
			await update();
			pending = false;
		};
	};

	function formatBytes(n: number): string {
		if (n < 1024) return `${n} B`;
		if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
		return `${(n / (1024 * 1024)).toFixed(2)} MB`;
	}

	async function copy(value: string, key: string) {
		await navigator.clipboard.writeText(value);
		copied = key;
		setTimeout(() => {
			if (copied === key) copied = null;
		}, 1200);
	}

	onMount(() => {
		const h = takeHandoff('hash');
		if (h?.text) text = h.text;
		if (h?.files && inputEl) {
			putFiles(inputEl, h.files);
			inputEl.form?.requestSubmit();
		}
	});
</script>

<ToolHeader {tool} />

<form method="POST" action="?/hash" enctype="multipart/form-data" use:enhance={onEnhance} class="max-w-3xl space-y-4">
	<Dropzone
		id="files"
		name="files"
		multiple
		title={t('Soltá uno o más archivos')}
		hint={t('Dos archivos = comparar. No sale de la máquina.')}
		bind:input={inputEl}
		onfiles={(_, el) => el.form?.requestSubmit()}
	/>
	<div class="space-y-2">
		<Label for="text">{t('O pegá un texto')}</Label>
		<Textarea
			id="text"
			name="text"
			class="min-h-28 font-mono text-sm"
			placeholder={t('Se calcula sobre el texto tal cual lo pegás (UTF-8)')}
			bind:value={text}
		/>
		<p class="text-muted-foreground text-xs">
			{t('Cuentan los saltos de línea y los espacios. Si lo dejás vacío no se calcula nada.')}
		</p>
	</div>
	<div class="space-y-2">
		<Label for="expected">{t('Hash publicado (opcional)')}</Label>
		<Input
			id="expected"
			name="expected"
			class="font-mono"
			placeholder={t('sha256:… o el hex suelto')}
			bind:value={expected}
		/>
		<p class="text-muted-foreground text-xs">
			{t('Si lo llenás, soltá el archivo y se verifica. Acepta sha256sum, SHA256 (file) =, o hex.')}
		</p>
	</div>
	<Button type="submit" disabled={pending}>{t('Calcular hash')}</Button>
	{#if pending}
		<p class="text-muted-foreground text-sm">{t('Calculando…')}</p>
	{/if}
</form>

{#if form && 'message' in form && form.message}
	<Alert.Root variant="destructive" class="mt-6">
		<Alert.Title>{t('No pude')}</Alert.Title>
		<Alert.Description>{tm(form.message)}</Alert.Description>
	</Alert.Root>
{/if}

{#if sameContent}
	<Alert.Root class="mt-6">
		<Alert.Title>{t('Mismo contenido')}</Alert.Title>
		<Alert.Description>{t('Los {n} tienen el mismo SHA-256.', { n: results!.length })}</Alert.Description>
	</Alert.Root>
{/if}
{#if different}
	<Alert.Root variant="destructive" class="mt-6">
		<Alert.Title>{t('No coinciden')}</Alert.Title>
		<Alert.Description>{t('Hay al menos un SHA-256 distinto.')}</Alert.Description>
	</Alert.Root>
{/if}

{#if results?.length}
	<div class="mt-8 grid gap-4">
		{#each results as item (item.name + item.sha256)}
			<Card.Root>
				<Card.Header>
					<Card.Title class="font-mono text-base">{item.kind === 'text' ? t('texto') : item.name}</Card.Title>
					<Card.Description>
						{formatBytes(item.bytes)}{item.kind === 'text' ? ' · UTF-8' : ''}
					</Card.Description>
				</Card.Header>
				<Card.Content class="space-y-3">
					{#if item.match}
						{#if item.match.ok}
							<Badge variant="secondary">{t('coincide ({algo})', { algo: item.match.algo ?? '' })}</Badge>
						{:else}
							<Badge variant="destructive">{t('no coincide con el hash publicado')}</Badge>
						{/if}
					{/if}
					{#each HASH_ALGOS as algo (algo)}
						<div class="flex flex-wrap items-start gap-2">
							<span class="text-muted-foreground w-20 shrink-0 pt-1 text-xs">{labels[algo]}</span>
							<code class="min-w-0 flex-1 break-all font-mono text-xs">{item[algo]}</code>
							<Button
								size="sm"
								variant="ghost"
								aria-label={t('Copiar {what}', { what: labels[algo] })}
								onclick={() => copy(item[algo], `${item.name}-${algo}`)}
							>
								{#if copied === `${item.name}-${algo}`}
									<CheckIcon />
								{:else}
									<CopyIcon />
								{/if}
							</Button>
						</div>
					{/each}
				</Card.Content>
			</Card.Root>
		{/each}
	</div>
{/if}
