<script lang="ts">
	import { goto } from '$app/navigation';
	import { readCounter, type Offer } from '$lib/detect';
	import { handOff } from '$lib/handoff';
	import { toolIcons } from '$lib/tool-icons';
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

	$effect(() => {
		area?.focus();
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

<section aria-labelledby="counter-title" class="mx-auto max-w-3xl">
	<h1 id="counter-title" class="mb-4">¿Qué traés?</h1>

	<div
		class={cn(
			'border-input relative rounded-lg border transition-colors focus-within:border-ink focus-within:ring-ink/10 focus-within:ring-4',
			dragging && 'border-signal bg-signal-wash border-dashed'
		)}
	>
		{#if files.length}
			<ul class="min-h-36 space-y-1 px-5 py-4">
				{#each files as f (f.name + f.size)}
					<li class="flex items-baseline justify-between gap-4">
						<span class="text-ink truncate font-mono text-base">{f.name}</span>
						<span class="text-ink-mute shrink-0 text-sm">{formatBytes(f.size)}</span>
					</li>
				{/each}
			</ul>
		{:else}
			<textarea
				bind:this={area}
				bind:value={text}
				oninput={onInput}
				onpaste={onAreaPaste}
				onkeydown={onAreaKey}
				rows="5"
				aria-label="Link, texto o archivo"
				placeholder="Pegá un link o un texto, o soltá un archivo en cualquier parte"
				class="text-ink placeholder:text-ink-mute/70 block min-h-36 w-full resize-y rounded-lg bg-transparent px-4 py-3 text-base outline-none"
			></textarea>
		{/if}
		<div class="border-rule flex items-center justify-between gap-3 border-t px-3 py-2">
			<Button variant="ghost" size="sm" onclick={() => picker?.click()}>
				<UploadIcon />
				Elegir archivo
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
					Vaciar
				</Button>
			{/if}
		</div>
	</div>

	{#if reading}
		<div class="mt-6" aria-live="polite">
			<p class="text-ink-mute mb-3 text-sm">{reading.what}</p>
			<div class="grid gap-2 sm:grid-cols-2">
				{#each reading.offers as offer, i (offer.tool + (offer.option ?? ''))}
					{@const Icon = toolIcons[offer.tool]}
					<button
						type="button"
						onclick={() => go(offer)}
						class={cn(
							'flex items-center gap-3 rounded-md border px-4 py-3 text-left transition-colors',
							i === 0
								? 'bg-ink border-ink text-primary-foreground hover:bg-ink/90'
								: 'bg-card border-input text-ink hover:border-ink'
						)}
					>
						<Icon class="size-5 shrink-0" aria-hidden="true" />
						<span class="min-w-0 flex-1">
							<span class="block font-semibold">{offer.label}</span>
							<span class={cn('block text-sm', i === 0 ? 'text-primary-foreground/75' : 'text-ink-mute')}>
								{offer.hint}
							</span>
						</span>
						{#if i === 0 && !files.length}
							<kbd class="text-primary-foreground/70 hidden font-mono text-xs sm:inline">Ctrl+Enter</kbd>
						{/if}
					</button>
				{/each}
			</div>
		</div>
	{/if}
</section>
