<script lang="ts">
	import ToolHeader from '$lib/components/ToolHeader.svelte';
	import Dropzone from '$lib/components/Dropzone.svelte';
	import { takeHandoff } from '$lib/handoff';
	import { onMount } from 'svelte';
	import { toolBySlug } from '$lib/tools';
	import { countText, formatCount, formatReading } from '$lib/count';
	import { Label } from '$lib/components/ui/label/index.js';
	import { Textarea } from '$lib/components/ui/textarea/index.js';
	import * as Card from '$lib/components/ui/card/index.js';

	const tool = toolBySlug('count')!;

	let text = $state('');
	let inputEl = $state<HTMLInputElement | null>(null);
	let area = $state<HTMLTextAreaElement | null>(null);
	let selFrom = $state(0);
	let selTo = $state(0);

	const stats = $derived(countText(text));
	const selected = $derived(selFrom !== selTo ? text.slice(selFrom, selTo) : '');
	const selStats = $derived(selected ? countText(selected) : null);

	function rememberSel() {
		if (!area) return;
		selFrom = area.selectionStart;
		selTo = area.selectionEnd;
	}

	async function loadFile(file: File) {
		text = await file.text();
		selFrom = 0;
		selTo = 0;
	}

	const rows: Array<{ key: string; label: string; hint: string; value: (s: typeof stats) => string }> =
		[
			{ key: 'words', label: 'Palabras', hint: '', value: (s) => formatCount(s.words) },
			{
				key: 'paragraphs',
				label: 'Párrafos',
				hint: 'líneas con texto',
				value: (s) => formatCount(s.paragraphs)
			},
			{
				key: 'chars',
				label: 'Caracteres',
				hint: 'con espacios',
				value: (s) => formatCount(s.chars)
			},
			{
				key: 'charsNoWs',
				label: 'Sin espacios',
				hint: '',
				value: (s) => formatCount(s.charsNoWs)
			},
			{
				key: 'graphemes',
				label: 'Grafemas',
				hint: 'lo que ves, emojis = 1',
				value: (s) => formatCount(s.graphemes)
			},
			{
				key: 'sentences',
				label: 'Oraciones',
				hint: '',
				value: (s) => formatCount(s.sentences)
			},
			{ key: 'lines', label: 'Líneas', hint: '', value: (s) => formatCount(s.lines) },
			{
				key: 'bytes',
				label: 'Bytes UTF-8',
				hint: 'ñ = 2',
				value: (s) => formatCount(s.bytes)
			},
			{
				key: 'read',
				label: 'Lectura',
				hint: '~200 pal/min',
				value: (s) => formatReading(s.readingMinutes)
			}
		];

	onMount(() => {
		const h = takeHandoff('count');
		if (h?.text) text = h.text;
		if (h?.files?.[0]) void loadFile(h.files[0]);
	});
</script>

<svelte:head><title>{tool.name} — toolbox</title></svelte:head>

<ToolHeader {tool} />

<div class="mb-4">
	<Dropzone
		id="countfile"
		accept=".txt,.md,.markdown,.csv,text/plain,text/markdown"
		title="Soltá un .txt o .md"
		hint="o pegá / escribí abajo"
		compact
		bind:input={inputEl}
		onfiles={(files) => void loadFile(files[0]!)}
	/>
</div>

<div class="grid gap-6 md:grid-cols-2">
	<div class="space-y-2">
		<Label for="body">Texto</Label>
		<Textarea
			id="body"
			bind:ref={area}
			bind:value={text}
			rows={18}
			class="font-mono text-sm"
			placeholder="Ctrl+V"
			onselect={rememberSel}
			onkeyup={rememberSel}
			onclick={rememberSel}
		/>
	</div>
	<div class="space-y-3">
		{#if selStats}
			<p class="text-muted-foreground text-xs">Selección · {formatCount(selStats.words)} palabras</p>
		{/if}
		<div class="grid grid-cols-2 gap-3">
			{#each rows as row (row.key)}
				<Card.Root>
					<Card.Header class="pb-2">
						<Card.Description>{row.label}</Card.Description>
						<Card.Title class="font-mono text-2xl tabular-nums">
							{row.value(selStats ?? stats)}
						</Card.Title>
					</Card.Header>
					{#if row.hint}
						<Card.Content class="text-muted-foreground pt-0 text-xs">{row.hint}</Card.Content>
					{/if}
				</Card.Root>
			{/each}
		</div>
		{#if selStats}
			<p class="text-muted-foreground text-xs">Los números son de la selección. Click afuera para el total.</p>
		{/if}
	</div>
</div>
