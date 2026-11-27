<script lang="ts">
	import ToolHeader from '$lib/components/ToolHeader.svelte';
	import Choice from '$lib/components/Choice.svelte';
	import { takeHandoff } from '$lib/handoff';
	import { onMount } from 'svelte';
	import { toolBySlug } from '$lib/tools';
	import { cleanClipboard, type ClipMode } from '$lib/clipboard';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import { Textarea } from '$lib/components/ui/textarea/index.js';
	import CheckIcon from '@lucide/svelte/icons/check';
	import CopyIcon from '@lucide/svelte/icons/copy';

	const tool = toolBySlug('clipboard')!;

	let dirty = $state('');
	let lastHtml = $state<string | null>(null);
	let mode = $state<ClipMode>('markdown');
	let copied = $state(false);
	let fromPaste = false;

	const result = $derived(cleanClipboard({ text: dirty, html: lastHtml }, mode));

	const sourceLabel: Record<string, string> = {
		word: 'Word',
		gdocs: 'Google Docs',
		notion: 'Notion',
		html: 'HTML',
		text: 'texto'
	};

	function onPaste(event: ClipboardEvent) {
		const html = event.clipboardData?.getData('text/html') ?? '';
		const text = event.clipboardData?.getData('text/plain') ?? '';
		if (html.trim() && /<[a-z][\s\S]*>/i.test(html)) {
			event.preventDefault();
			fromPaste = true;
			lastHtml = html;
			dirty = text;
		} else {
			lastHtml = null;
		}
	}

	function onInput() {
		if (fromPaste) {
			fromPaste = false;
			return;
		}
		lastHtml = null;
	}

	async function copyClean() {
		if (!result.output) return;
		await navigator.clipboard.writeText(result.output);
		copied = true;
		setTimeout(() => {
			copied = false;
		}, 1500);
	}

	onMount(() => {
		const h = takeHandoff('clipboard');
		if (!h) return;
		dirty = h.text ?? '';
		lastHtml = h.html ?? null;
	});
</script>

<ToolHeader {tool} />

<div class="mb-4">
	<Choice
		name="mode"
		label="Formato de salida"
		bind:value={mode}
		options={[
			{ value: 'markdown', label: 'Markdown' },
			{ value: 'plain', label: 'Texto plano' }
		]}
	/>
</div>

<div class="grid gap-x-10 gap-y-6 md:grid-cols-2">
	<div class="space-y-2">
		<div class="flex h-8 items-center">
			<Label for="dirty">Lo que copiaste (Word, Notion, Docs, web…)</Label>
		</div>
		<Textarea
			id="dirty"
			bind:value={dirty}
			class="min-h-80 text-base"
			placeholder="Pegá acá con Ctrl+V"
			onpaste={onPaste}
			oninput={onInput}
		/>
	</div>
	<div class="space-y-2">
		<div class="flex h-8 items-center justify-between gap-2">
			<Label for="clean">Limpio</Label>
			<Button size="sm" variant="outline" disabled={!result.output} onclick={copyClean}>
				{#if copied}
					<CheckIcon />
					Copiado
				{:else}
					<CopyIcon />
					Copiar
				{/if}
			</Button>
		</div>
		<Textarea
			id="clean"
			value={result.output}
			readonly
			class="bg-background min-h-80 text-base"
			placeholder="Acá aparece el texto limpio, listo para copiar."
		/>
	</div>
</div>

{#if dirty || lastHtml}
	<div class="mt-6 flex flex-wrap gap-2">
		{#if result.hadHtml}
			<Badge variant="secondary">origen: {sourceLabel[result.source]}</Badge>
		{/if}
		{#if result.invisibleChars}
			<Badge variant="outline">{result.invisibleChars} invisibles</Badge>
		{/if}
		{#if result.urlsCleaned}
			<Badge variant="outline">{result.urlsCleaned} URL{result.urlsCleaned === 1 ? '' : 's'} limpias</Badge>
		{/if}
		{#if result.urlsUnwrapped}
			<Badge variant="outline">{result.urlsUnwrapped} redirector{result.urlsUnwrapped === 1 ? '' : 'es'} desarmado{result.urlsUnwrapped === 1 ? '' : 's'}</Badge>
		{/if}
		{#if !result.hadHtml && !result.invisibleChars && !result.urlsCleaned}
			<p class="text-muted-foreground text-sm">Nada que limpiar.</p>
		{/if}
	</div>
{/if}
