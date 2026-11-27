<script lang="ts">
	import ToolHeader from '$lib/components/ToolHeader.svelte';
	import Reading from '$lib/components/Reading.svelte';
	import { takeHandoff } from '$lib/handoff';
	import { onMount } from 'svelte';
	import { toolBySlug } from '$lib/tools';
	import { countText, formatCount, formatReading } from '$lib/count';
	import { Label } from '$lib/components/ui/label/index.js';
	import { Textarea } from '$lib/components/ui/textarea/index.js';
	import { Button } from '$lib/components/ui/button/index.js';

	const tool = toolBySlug('count')!;

	let text = $state('');
	let inputEl = $state<HTMLInputElement | null>(null);
	let area = $state<HTMLTextAreaElement | null>(null);
	let selFrom = $state(0);
	let selTo = $state(0);

	const stats = $derived(countText(text));
	const selected = $derived(selFrom !== selTo ? text.slice(selFrom, selTo) : '');
	const selStats = $derived(selected ? countText(selected) : null);
	const shown = $derived(selStats ?? stats);
	let dragging = $state(false);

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

<ToolHeader {tool} />

<div class="grid gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
	<div
		class="space-y-2"
		role="group"
		aria-label="Texto a contar"
		ondragover={(e) => {
			e.preventDefault();
			dragging = true;
		}}
		ondragleave={() => (dragging = false)}
		ondrop={(e) => {
			e.preventDefault();
			dragging = false;
			const file = e.dataTransfer?.files[0];
			if (file) void loadFile(file);
		}}
	>
		<div class="flex h-8 items-center justify-between gap-2">
			<Label for="body">Texto</Label>
			<Button size="sm" variant="outline" onclick={() => inputEl?.click()}>Abrir un .txt o .md</Button>
			<input
				bind:this={inputEl}
				type="file"
				accept=".txt,.md,.markdown,.csv,text/plain,text/markdown"
				class="sr-only"
				tabindex="-1"
				onchange={(e) => {
					const file = e.currentTarget.files?.[0];
					if (file) void loadFile(file);
				}}
			/>
		</div>
		<Textarea
			id="body"
			bind:ref={area}
			bind:value={text}
			class={dragging ? 'border-signal bg-signal-wash min-h-[28rem] border-dashed text-base' : 'min-h-[28rem] text-base'}
			placeholder="Pegá o escribí el texto acá. También podés soltar un archivo."
			onselect={rememberSel}
			onkeyup={rememberSel}
			onclick={rememberSel}
		/>
	</div>
	<div aria-live="polite">
		<p class="text-ink-mute flex h-8 items-center text-sm">
			{selStats ? 'De lo que seleccionaste. Hacé click afuera para ver el total.' : 'De todo el texto'}
		</p>
		<dl class="mt-2">
			<Reading label="Palabras" value={formatCount(shown.words)} size="xl" />
		</dl>
		<dl class="border-rule mt-8 border-t">
			{#each rows as row (row.key)}
				<div class="border-rule flex items-baseline justify-between gap-4 border-b py-2">
					<dt class="text-ink">
						{row.label}
						{#if row.hint}
							<span class="text-ink-mute ml-1 text-xs">{row.hint}</span>
						{/if}
					</dt>
					<dd class="text-ink font-mono">{row.value(shown)}</dd>
				</div>
			{/each}
		</dl>
	</div>
</div>
