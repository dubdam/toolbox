<script lang="ts">
	import { t, tm } from '$lib/i18n';
	import ToolHeader from '$lib/components/ToolHeader.svelte';
	import Dropzone from '$lib/components/Dropzone.svelte';
	import Choice from '$lib/components/Choice.svelte';
	import { putFiles, takeHandoff } from '$lib/handoff';
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { toolBySlug } from '$lib/tools';
	import { CONVERT_TARGETS, FORMAT_LABELS, type ConvertTarget, type ImageQuality } from '$lib/image-formats';
	import { isVideoFile, type VideoQuality, type VideoSize } from '$lib/video-formats';
	import VideoQueue from '$lib/components/VideoQueue.svelte';
	import WeightReadings from '$lib/components/WeightReadings.svelte';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import * as Alert from '$lib/components/ui/alert/index.js';
	import SaveAsButton from '$lib/components/SaveAsButton.svelte';
	import type { SubmitFunction } from '@sveltejs/kit';
	import type { ActionData } from './$types';

	const tool = toolBySlug('compress')!;

	let { data, form }: { data: { binaries: { name: string; path: string | null }[] }; form: ActionData } =
		$props();
	let pending = $state(false);
	let inputEl = $state<HTMLInputElement | null>(null);
	let format = $state<ConvertTarget>('keep');
	let maxWidth = $state('');
	let imageQuality = $state<ImageQuality>('balanced');
	let fileCount = $state(0);
	let mode = $state<'image' | 'video'>('image');
	let quality = $state<VideoQuality>('balanced');
	let size = $state<VideoSize>('original');
	let videos = $state<VideoQueue | null>(null);

	const missing = $derived(
		['ffmpeg', 'ffprobe'].filter((name) => !data.binaries.find((b) => b.name === name)?.path)
	);

	const converting = $derived(format !== 'keep' || maxWidth.trim() !== '');

	const onEnhance: SubmitFunction = () => {
		pending = true;
		return async ({ update }) => {
			await update({ reset: false });
			pending = false;
		};
	};

	function isTarget(v: string | undefined): v is ConvertTarget {
		return (CONVERT_TARGETS as readonly string[]).includes(v ?? '');
	}

	function receive(files: File[], el: HTMLInputElement) {
		const clips = files.filter(isVideoFile);
		const images = files.filter((f) => !isVideoFile(f));
		if (clips.length) {
			mode = 'video';
			videos?.add(clips);
		}
		if (images.length) {
			if (!clips.length) mode = 'image';
			putFiles(el, images);
			fileCount = images.length;
			el.form?.requestSubmit();
		} else {
			el.value = '';
			fileCount = 0;
		}
	}

	onMount(() => {
		const h = takeHandoff('compress');
		if (!h) return;
		if (isTarget(h.option)) format = h.option;
		if (h.files && inputEl) receive(h.files, inputEl);
	});
</script>

<ToolHeader {tool} />

<form
	method="POST"
	action="?/compress"
	enctype="multipart/form-data"
	use:enhance={onEnhance}
	class="max-w-3xl space-y-5"
>
	<Choice
		name="mode"
		label={t('Ajustes para')}
		bind:value={mode}
		options={[
			{ value: 'image', label: t('Imágenes') },
			{ value: 'video', label: t('Video') }
		]}
	/>

	{#if mode === 'video'}
		<div class="flex flex-wrap items-end gap-x-8 gap-y-4">
			<div class="space-y-2">
				<span class="text-ink block text-sm font-medium">{t('Calidad')}</span>
				<Choice
					name="quality"
					label={t('Calidad')}
					bind:value={quality}
					options={[
						{ value: 'high', label: t('Alta') },
						{ value: 'balanced', label: t('Equilibrada') },
						{ value: 'light', label: t('Liviana') }
					]}
				/>
			</div>
			<div class="space-y-2">
				<span class="text-ink block text-sm font-medium">{t('Resolución máxima')}</span>
				<Choice
					name="size"
					label={t('Resolución máxima')}
					bind:value={size}
					options={[
						{ value: 'original', label: t('Original') },
						{ value: '1080', label: '1080p' },
						{ value: '720', label: '720p' },
						{ value: '480', label: '480p' }
					]}
				/>
			</div>
		</div>
		<p class="text-ink-mute text-sm">{t('Sale en MP4, que se abre en cualquier lado.')}</p>
		{#if missing.length}
			<Alert.Root variant="destructive">
				<Alert.Title>{t('Falta {names}', { names: missing.join(t(' y ')) })}</Alert.Title>
				<Alert.Description>{t('Hace falta para video. Instalalo y recargá. Las imágenes funcionan igual.')}</Alert.Description>
			</Alert.Root>
		{/if}
	{/if}

	<!-- Hidden, not removed: these fields travel with the images even while the video settings show. -->
	<div class={['flex flex-wrap items-end gap-x-8 gap-y-4', mode === 'video' && 'hidden']}>
		<div class="space-y-2">
			<span class="text-ink block text-sm font-medium">{t('Formato de salida')}</span>
			<Choice
				name="format"
				label={t('Formato de salida')}
				bind:value={format}
				options={[
					{ value: 'keep', label: t('El mismo') },
					{ value: 'webp', label: 'WebP' },
					{ value: 'avif', label: 'AVIF' },
					{ value: 'jpeg', label: 'JPG' },
					{ value: 'png', label: 'PNG' }
				]}
			/>
		</div>
		<div class="space-y-2">
			<span class="text-ink block text-sm font-medium">{t('Calidad')}</span>
			<Choice
				name="imageQuality"
				label={t('Calidad de imagen')}
				bind:value={imageQuality}
				options={[
					{ value: 'high', label: t('Alta') },
					{ value: 'balanced', label: t('Equilibrada') },
					{ value: 'light', label: t('Liviana') }
				]}
			/>
		</div>
		<div class="space-y-2">
			<Label for="maxWidth">{t('Ancho máximo')}</Label>
			<div class="flex items-center gap-2">
				<Input
					id="maxWidth"
					name="maxWidth"
					type="number"
					inputmode="numeric"
					min="16"
					max="10000"
					step="1"
					placeholder={t('original')}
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
		accept="image/*,video/*,.mkv,.png,.jpg,.jpeg,.webp,.gif,.avif,.tif,.tiff,.svg"
		multiple
		title={mode === 'image' && converting ? t('Soltá imágenes para convertir') : t('Soltá imágenes o videos')}
		hint={t('JPG, PNG, WebP, GIF, AVIF, TIFF, SVG; MP4, MOV, MKV, WebM, AVI. O hacé click para elegir. No sale de la máquina.')}
		bind:input={inputEl}
		onfiles={receive}
	/>

	<div class="flex flex-wrap items-center gap-3 text-sm">
		{#if pending}
			<p class="text-ink-mute">{converting ? t('Convirtiendo…') : t('Comprimiendo…')}</p>
		{:else if fileCount > 0 && form?.results?.length}
			<Button type="submit" size="sm" variant="outline">
				{fileCount === 1
					? t('Volver a procesar la misma imagen')
					: t('Volver a procesar las mismas {n}', { n: fileCount })}
			</Button>
			<span class="text-ink-mute">{t('Cambiá formato, calidad o ancho y repetí sin volver a soltar.')}</span>
		{/if}
	</div>
</form>

<VideoQueue bind:this={videos} {quality} {size} />

{#if form?.message}
	<Alert.Root variant="destructive" class="mt-6">
		<Alert.Title>{t('No pude')}</Alert.Title>
		<Alert.Description>{tm(form.message)}</Alert.Description>
	</Alert.Root>
{/if}

{#if form?.errors?.length}
	<Alert.Root variant="destructive" class="mt-6">
		<Alert.Title>{t('Algunas no pasaron')}</Alert.Title>
		<Alert.Description>{form.errors.map(tm).join(' · ')}</Alert.Description>
	</Alert.Root>
{/if}

{#if form?.results?.length}
	<ul class="border-rule mt-8 border-t">
		{#each form.results as item (item.outputName)}
			<li
				class="border-rule grid items-start gap-x-14 gap-y-4 border-b py-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
			>
				<div class="space-y-3">
					<div>
						<p class="text-ink font-mono text-base break-all">{item.outputName}</p>
						<p class="text-ink-mute text-sm">
							{item.width}×{item.height}
							{#if item.inputFormat !== item.format}
								· {FORMAT_LABELS[item.inputFormat]} → {FORMAT_LABELS[item.format]}
							{:else}
								· {FORMAT_LABELS[item.format]}
							{/if}
						</p>
					</div>
					<div class="flex flex-wrap items-center gap-2">
						<SaveAsButton fields={{ name: item.outputName }} />
					</div>
				</div>
				<div class="space-y-3">
					<WeightReadings before={item.originalBytes} after={item.outputBytes} />
					{#if item.keptOriginal}
						<p class="text-ink-mute text-sm">{t('No se pudo achicar más: te dejé el original.')}</p>
					{:else if item.outputBytes >= item.originalBytes}
						<p class="text-ink-mute text-sm">{t('En este formato pesa más que el original.')}</p>
					{/if}
				</div>
			</li>
		{/each}
	</ul>
{/if}
