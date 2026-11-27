<script lang="ts">
	import ToolHeader from '$lib/components/ToolHeader.svelte';
	import Dropzone from '$lib/components/Dropzone.svelte';
	import Choice from '$lib/components/Choice.svelte';
	import { putFiles, takeHandoff } from '$lib/handoff';
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { toolBySlug } from '$lib/tools';
	import { CONVERT_TARGETS, FORMAT_LABELS, type ConvertTarget } from '$lib/image-formats';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import * as Alert from '$lib/components/ui/alert/index.js';
	import * as Card from '$lib/components/ui/card/index.js';
	import SaveAsButton from '$lib/components/SaveAsButton.svelte';
	import type { SubmitFunction } from '@sveltejs/kit';
	import type { ActionData } from './$types';

	const tool = toolBySlug('compress')!;

	let { form }: { form: ActionData } = $props();
	let pending = $state(false);
	let inputEl = $state<HTMLInputElement | null>(null);
	let format = $state<ConvertTarget>('keep');
	let maxWidth = $state('');
	let fileCount = $state(0);

	const converting = $derived(format !== 'keep' || maxWidth.trim() !== '');

	const onEnhance: SubmitFunction = () => {
		pending = true;
		return async ({ update }) => {
			await update({ reset: false });
			pending = false;
		};
	};

	function formatBytes(n: number): string {
		if (n < 1024) return `${n} B`;
		if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
		return `${(n / (1024 * 1024)).toFixed(2)} MB`;
	}

	function savings(orig: number, out: number): string {
		return `${Math.round((1 - out / orig) * 100)}%`;
	}

	function isTarget(v: string | undefined): v is ConvertTarget {
		return (CONVERT_TARGETS as readonly string[]).includes(v ?? '');
	}

	onMount(() => {
		const h = takeHandoff('compress');
		if (!h) return;
		if (isTarget(h.option)) format = h.option;
		if (h.files && inputEl) {
			putFiles(inputEl, h.files);
			fileCount = h.files.length;
			inputEl.form?.requestSubmit();
		}
	});
</script>

<svelte:head><title>{tool.name} — toolbox</title></svelte:head>

<ToolHeader {tool} />

<form
	method="POST"
	action="?/compress"
	enctype="multipart/form-data"
	use:enhance={onEnhance}
	class="space-y-5"
>
	<div class="flex flex-wrap items-end gap-x-8 gap-y-4">
		<div class="space-y-2">
			<span class="text-ink block text-sm font-medium">Formato de salida</span>
			<Choice
				name="format"
				label="Formato de salida"
				bind:value={format}
				options={[
					{ value: 'keep', label: 'El mismo' },
					{ value: 'webp', label: 'WebP' },
					{ value: 'avif', label: 'AVIF' },
					{ value: 'jpeg', label: 'JPG' },
					{ value: 'png', label: 'PNG' }
				]}
			/>
		</div>
		<div class="space-y-2">
			<Label for="maxWidth">Ancho máximo</Label>
			<div class="flex items-center gap-2">
				<Input
					id="maxWidth"
					name="maxWidth"
					type="number"
					inputmode="numeric"
					min="16"
					max="10000"
					step="1"
					placeholder="original"
					bind:value={maxWidth}
					class="w-36 font-mono"
				/>
				<span class="text-ink-mute text-sm">px</span>
			</div>
		</div>
	</div>

	<Dropzone
		id="images"
		name="images"
		accept="image/*,.png,.jpg,.jpeg,.webp,.gif,.avif,.tif,.tiff,.svg"
		multiple
		title={converting ? 'Soltá imágenes para convertir' : 'Soltá imágenes para comprimir'}
		hint="JPG, PNG, WebP, GIF, AVIF, TIFF o SVG. O hacé click para elegir. No sale de la máquina."
		bind:input={inputEl}
		onfiles={(files, el) => {
			fileCount = files.length;
			el.form?.requestSubmit();
		}}
	/>

	<div class="flex flex-wrap items-center gap-3 text-sm">
		{#if pending}
			<p class="text-ink-mute">{converting ? 'Convirtiendo…' : 'Comprimiendo…'}</p>
		{:else if fileCount > 0 && form?.results?.length}
			<Button type="submit" size="sm" variant="outline">
				Volver a procesar {fileCount === 1 ? 'la misma imagen' : `las mismas ${fileCount}`}
			</Button>
			<span class="text-ink-mute">Cambiá formato o ancho y repetí sin volver a soltar.</span>
		{/if}
	</div>
</form>

{#if form?.message}
	<Alert.Root variant="destructive" class="mt-6">
		<Alert.Title>No pude</Alert.Title>
		<Alert.Description>{form.message}</Alert.Description>
	</Alert.Root>
{/if}

{#if form?.errors?.length}
	<Alert.Root variant="destructive" class="mt-6">
		<Alert.Title>Algunas no pasaron</Alert.Title>
		<Alert.Description>{form.errors.join(' · ')}</Alert.Description>
	</Alert.Root>
{/if}

{#if form?.results?.length}
	<div class="mt-8 grid gap-4">
		{#each form.results as item (item.outputName)}
			<Card.Root>
				<Card.Header>
					<Card.Title class="font-mono text-base">{item.outputName}</Card.Title>
					<Card.Description>
						{item.width}×{item.height}
						{#if item.inputFormat !== item.format}
							· {FORMAT_LABELS[item.inputFormat]} → {FORMAT_LABELS[item.format]}
						{:else}
							· {FORMAT_LABELS[item.format]}
						{/if}
						{#if item.keptOriginal}
							· no mejoró, dejé el original
						{/if}
					</Card.Description>
				</Card.Header>
				<Card.Content class="flex flex-wrap gap-3 text-sm">
					<span>antes {formatBytes(item.originalBytes)}</span>
					<span>después {formatBytes(item.outputBytes)}</span>
					{#if item.outputBytes < item.originalBytes}
						<Badge variant="secondary">-{savings(item.originalBytes, item.outputBytes)}</Badge>
					{:else if !item.keptOriginal}
						<Badge variant="outline">pesa más que el original</Badge>
					{/if}
				</Card.Content>
				<Card.Footer class="flex flex-wrap items-center gap-2">
					<SaveAsButton fields={{ name: item.outputName }} />
				</Card.Footer>
			</Card.Root>
		{/each}
	</div>
{/if}
