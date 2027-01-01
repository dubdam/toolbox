<script lang="ts">
	import { currentLang, t, tm } from '$lib/i18n';
	import { goto } from '$app/navigation';
	import { readCounter, type Offer } from '$lib/detect';
	import { handOff } from '$lib/handoff';
	import Reading from '$lib/components/Reading.svelte';
	import { fileFacts, linkFacts, textFacts, type Fact } from '$lib/sample';
	import { toolIcons } from '$lib/tool-icons';
	import { shortcutFor, toolGroups, tools } from '$lib/tools';
	import { cn } from '$lib/utils.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import UploadIcon from '@lucide/svelte/icons/upload';
	import XIcon from '@lucide/svelte/icons/x';

	let text = $state('');
	let html = $state<string | null>(null);
	let files = $state<File[]>([]);
	let dragging = $state(false);
	let area = $state<HTMLTextAreaElement | null>(null);
	let picker = $state<HTMLInputElement | null>(null);
	let fromPaste = false;

	const reading = $derived(
		files.length
			? readCounter({ kind: 'files', files })
			: readCounter({ kind: 'text', text, html: html ?? undefined })
	);

	const lines = $derived(
		text
			.split(/\r?\n/)
			.map((l) => l.trim())
			.filter(Boolean)
	);
	const allLinks = $derived(lines.length > 0 && lines.every((l) => /^https?:\/\//i.test(l) && URL.canParse(l)));
	let measured = $state<Fact[]>([]);
	const facts = $derived(
		files.length ? measured : !text.trim() ? [] : allLinks ? linkFacts(lines) : textFacts(text, currentLang())
	);
	const preview = $derived(
		files.length === 1 && files[0]!.type.startsWith('image/') ? URL.createObjectURL(files[0]!) : null
	);

	$effect(() => {
		area?.focus();
	});

	$effect(() => {
		const current = files;
		measured = [];
		if (!current.length) return;
		let stale = false;
		void fileFacts(current).then((next) => {
			if (!stale) measured = next;
		});
		return () => {
			stale = true;
		};
	});

	$effect(() => {
		const url = preview;
		return () => {
			if (url) URL.revokeObjectURL(url);
		};
	});

	function setFiles(list: FileList | File[] | null | undefined) {
		const next = Array.from(list ?? []);
		if (!next.length) return;
		files = next;
		text = '';
		html = null;
	}

	function clear() {
		files = [];
		text = '';
		html = null;
		area?.focus();
	}

	function take(dt: DataTransfer | null): boolean {
		if (!dt) return false;
		if (dt.files.length) {
			setFiles(dt.files);
			return true;
		}
		const rich = dt.getData('text/html');
		const plain = dt.getData('text/plain');
		if (!plain.trim() && !rich.trim()) return false;
		files = [];
		fromPaste = true;
		html = rich.trim() ? rich : null;
		text = plain;
		return true;
	}

	function onPaste(event: ClipboardEvent) {
		if (take(event.clipboardData)) event.preventDefault();
	}

	function onAreaPaste(event: ClipboardEvent) {
		const dt = event.clipboardData;
		if (!dt) return;
		if (dt.files.length) {
			event.preventDefault();
			setFiles(dt.files);
			return;
		}
		const rich = dt.getData('text/html');
		fromPaste = true;
		html = rich.trim() ? rich : null;
	}

	function onInput() {
		if (fromPaste) {
			fromPaste = false;
			return;
		}
		html = null;
	}

	function onDrop(event: DragEvent) {
		event.preventDefault();
		dragging = false;
		take(event.dataTransfer);
	}

	function go(offer: Offer) {
		handOff({
			tool: offer.tool,
			files: files.length ? files : undefined,
			text: files.length ? undefined : text,
			html: html ?? undefined,
			option: offer.option
		});
		void goto(`/${offer.tool}`);
	}

	function onAreaKey(event: KeyboardEvent) {
		const first = reading?.offers[0];
		if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && first) {
			event.preventDefault();
			go(first);
		}
	}

	function formatBytes(n: number): string {
		if (n < 1024) return `${n} B`;
		if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
		return `${(n / (1024 * 1024)).toFixed(1)} MB`;
	}
</script>

<svelte:window
	onpaste={(e) => {
		if (e.target !== area) onPaste(e);
	}}
	ondragover={(e) => {
		e.preventDefault();
		dragging = true;
	}}
	ondragleave={(e) => {
		if (!e.relatedTarget) dragging = false;
	}}
	ondrop={onDrop}
/>

<section aria-labelledby="counter-title">
	<h1 id="counter-title" class="mb-5 text-4xl">{t('¿Qué traés?')}</h1>

	<div
		class={cn(
			'border-input bg-card focus-within:border-ring focus-within:ring-ring/50 relative rounded-lg border transition-colors focus-within:ring-3',
			dragging && 'border-signal bg-signal-wash border-dashed'
		)}
	>
		{#if files.length}
			<div class="flex min-h-48 items-start gap-6 px-6 py-5">
				{#if preview}
					<img src={preview} alt="" class="border-rule max-h-48 max-w-72 rounded-sm border object-contain" />
				{/if}
				<ul class="min-w-0 flex-1 space-y-1">
					{#each files as f (f.name + f.size)}
						<li class="flex items-baseline justify-between gap-4">
							<span class="text-ink truncate font-mono text-lg">{f.name}</span>
							{#if files.length > 1}
								<span class="text-ink-mute shrink-0 font-mono text-sm">{formatBytes(f.size)}</span>
							{/if}
						</li>
					{/each}
				</ul>
			</div>
		{:else}
			<textarea
				bind:this={area}
				bind:value={text}
				oninput={onInput}
				onpaste={onAreaPaste}
				onkeydown={onAreaKey}
				rows="5"
				aria-label={t('Link, texto o archivo')}
				placeholder={t('Pegá un link o un texto, o soltá un archivo en cualquier parte')}
				class="text-ink placeholder:text-ink-mute block min-h-48 w-full resize-y rounded-lg bg-transparent px-6 py-5 text-xl outline-none"
			></textarea>
		{/if}
		{#if reading}
			<dl class="border-rule flex flex-wrap gap-x-12 gap-y-3 border-t px-6 py-4" aria-live="polite">
				<Reading label={t('muestra')} value={tm(reading.what)} size="lg" />
				{#each facts as fact (fact.label)}
					<Reading label={tm(fact.label)} value={tm(fact.value)} unit={fact.unit && tm(fact.unit)} size="lg" />
				{/each}
			</dl>
		{/if}
		<div class="border-rule flex items-center justify-between gap-3 border-t px-4 py-2">
			<Button variant="ghost" size="sm" onclick={() => picker?.click()}>
				<UploadIcon />
				{t('Elegir archivo')}
			</Button>
			<input
				bind:this={picker}
				type="file"
				multiple
				class="sr-only"
				tabindex="-1"
				onchange={(e) => setFiles(e.currentTarget.files)}
			/>
			{#if reading}
				<Button variant="ghost" size="sm" onclick={clear}>
					<XIcon />
					{t('Vaciar')}
				</Button>
			{/if}
		</div>
	</div>
</section>

{#if reading}
	<section aria-labelledby="offers-title" aria-live="polite" class="mt-8">
		<h2 id="offers-title" class="text-ink-mute mb-3 font-mono text-sm">{t('Qué podés hacer con esto')}</h2>
		<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
			{#each reading.offers as offer, i (offer.tool + (offer.option ?? ''))}
				{@const Icon = toolIcons[offer.tool]}
				<button
					type="button"
					onclick={() => go(offer)}
					class={cn(
						'flex items-center gap-3 rounded-md border px-5 py-4 text-left transition-colors',
						i === 0
							? 'bg-signal border-signal text-signal-ink hover:bg-signal/85'
							: 'bg-card border-input text-ink hover:border-ink'
					)}
				>
					<Icon class="size-5 shrink-0" aria-hidden="true" />
					<span class="min-w-0 flex-1">
						<span class="block text-lg font-semibold">{tm(offer.label)}</span>
						<span class={cn('block text-sm', i === 0 ? 'text-signal-ink' : 'text-ink-mute')}>
							{tm(offer.hint)}
						</span>
					</span>
					{#if i === 0 && !files.length}
						<kbd class="text-signal-ink hidden font-mono text-xs sm:inline">Ctrl+Enter</kbd>
					{/if}
				</button>
			{/each}
		</div>
	</section>
{:else}
	<nav aria-labelledby="index-title" class="mt-10">
		<h2 id="index-title" class="sr-only">{t('Herramientas')}</h2>
		<div class="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
			{#each toolGroups as group (group.id)}
				<div>
					<h3 class="text-ink-mute border-input border-b pb-2 font-mono text-sm">{tm(group.label)}</h3>
					<ul>
						{#each tools as tool, i (tool.slug)}
							{#if tool.group === group.id}
								{@const key = shortcutFor(i)}
								<li class="border-rule border-b">
									<a
										href={tool.href}
										class="hover:bg-wash -mx-2 flex items-baseline gap-3 rounded-sm px-2 py-3 no-underline"
									>
										<kbd class="text-ink-mute w-3 shrink-0 font-mono text-sm" title={t('Atajo de teclado')}
											>{key ?? ''}</kbd
										>
										<span class="min-w-0">
											<span class="text-ink block text-lg font-semibold">{tm(tool.name)}</span>
											<span class="text-ink-mute block text-sm">{tm(tool.blurb)}</span>
										</span>
									</a>
								</li>
							{/if}
						{/each}
					</ul>
				</div>
			{/each}
		</div>
	</nav>
{/if}
