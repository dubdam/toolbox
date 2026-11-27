<script lang="ts">
	import ToolHeader from '$lib/components/ToolHeader.svelte';
	import Dropzone from '$lib/components/Dropzone.svelte';
	import { putFiles, takeHandoff } from '$lib/handoff';
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { toolBySlug } from '$lib/tools';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import * as Alert from '$lib/components/ui/alert/index.js';
	import SaveAsButton from '$lib/components/SaveAsButton.svelte';
	import type { SubmitFunction } from '@sveltejs/kit';
	import type { ActionData } from './$types';

	const tool = toolBySlug('metadata')!;

	let { data, form }: { data: { binaries: { name: string; path: string | null }[] }; form: ActionData } =
		$props();

	let pending = $state(false);
	let inputEl = $state<HTMLInputElement | null>(null);

	const exiftool = $derived(data.binaries.find((b) => b.name === 'exiftool')?.path);
	const ffmpeg = $derived(data.binaries.find((b) => b.name === 'ffmpeg')?.path);
	const result = $derived(form?.result);
	const sensitive = $derived(result?.fields.filter((f) => f.sensitive) ?? []);
	const rest = $derived(result?.fields.filter((f) => !f.sensitive) ?? []);

	const onEnhance: SubmitFunction = () => {
		pending = true;
		return async ({ update }) => {
			await update();
			pending = false;
		};
	};

	function howLabel(how: string | null): string {
		if (how === 'exiftool') return 'sin tocar la imagen';
		if (how === 'sharp') return 'vuelve a guardar la foto';
		if (how === 'ffmpeg') return 'sin tocar el audio ni el video';
		return 'no disponible';
	}

	onMount(() => {
		const h = takeHandoff('metadata');
		if (h?.files && inputEl) {
			putFiles(inputEl, h.files);
			inputEl.form?.requestSubmit();
		}
	});
</script>

<ToolHeader {tool}>
	{#if !exiftool}
		<span>exiftool no está instalado: las fotos se limpian volviéndolas a guardar, en vez de sacarles solo los datos.</span>
	{/if}
</ToolHeader>

<form
	method="POST"
	action="?/inspect"
	enctype="multipart/form-data"
	use:enhance={onEnhance}
	class="max-w-3xl space-y-4"
>
	<Dropzone
		id="file"
		name="file"
		accept="image/jpeg,image/png,image/webp,video/*,audio/*"
		title="Soltá una foto, video o audio"
		hint="GPS, cámara, fechas. No sale de la máquina."
		bind:input={inputEl}
		onfiles={(_, el) => el.form?.requestSubmit()}
	/>
	{#if pending}
		<p class="text-muted-foreground text-sm">Leyendo…</p>
	{/if}
</form>

{#if form?.message}
	<Alert.Root variant="destructive" class="mt-6">
		<Alert.Title>No pude</Alert.Title>
		<Alert.Description>{form.message}</Alert.Description>
	</Alert.Root>
{/if}

{#if result}
	<div class="mt-8 max-w-4xl space-y-4">
		<div class="flex flex-wrap items-center gap-2">
			<p class="font-mono text-sm">{result.storedName}</p>
			{#if result.sensitiveCount}
				<Badge variant="destructive">{result.sensitiveCount} datos sensibles (ubicación o número de serie)</Badge>
			{:else}
				<Badge variant="secondary">sin ubicación ni número de serie a la vista</Badge>
			{/if}
			{#if form?.stripped}
				<Badge variant="secondary">metadatos sacados</Badge>
			{/if}
		</div>

		{#if result.stripHow}
			<form method="POST" action="?/strip" use:enhance={onEnhance}>
				<input type="hidden" name="name" value={result.storedName} />
				<Button type="submit" size="sm">Sacar metadatos ({howLabel(result.stripHow)})</Button>
			</form>
		{:else}
			<p class="text-muted-foreground text-sm">
				Para sacarle los metadatos a este tipo de archivo hace falta instalar exiftool.
			</p>
		{/if}

		{#if form?.stripped}
			{#key result.storedName}
				<div class="flex flex-wrap items-center gap-2">
					<SaveAsButton fields={{ name: result.storedName }} auto label="Guardar limpio como…" />
				</div>
			{/key}
		{/if}

		{#if !result.fields.length}
			<p class="text-muted-foreground text-sm">No encontré metadatos en este archivo.</p>
		{:else}
			<div class="overflow-x-auto rounded-lg border text-sm">
				<table class="w-full">
					<tbody>
						{#each [...sensitive, ...rest] as field (`${field.key}-${field.value.slice(0, 24)}`)}
							<tr class="border-b last:border-0 {field.sensitive ? 'bg-destructive/10' : ''}">
								<td class="text-muted-foreground w-1/3 px-3 py-2 align-top font-mono text-xs"
									>{field.key}</td
								>
								<td class="px-3 py-2 break-all font-mono text-xs">{field.value}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</div>
{/if}
