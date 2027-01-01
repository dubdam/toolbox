<script lang="ts">
	import { t, tm } from '$lib/i18n';
	import ToolHeader from '$lib/components/ToolHeader.svelte';
	import { enhance } from '$app/forms';
	import { onMount, tick } from 'svelte';
	import { putFiles, takeHandoff } from '$lib/handoff';
	import Choice from '$lib/components/Choice.svelte';
	import Dropzone from '$lib/components/Dropzone.svelte';
	import { page } from '$app/state';
	import { toolBySlug } from '$lib/tools';
	import type { Job } from '$lib/job';
	import { TRANSCRIBE_MODELS, TRANSCRIBE_MODEL_LABELS, type TranscribeModel } from '$lib/transcribe-models';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import Gauge from '$lib/components/Gauge.svelte';
	import * as Alert from '$lib/components/ui/alert/index.js';
	import SaveAsButton from '$lib/components/SaveAsButton.svelte';
	import TranscriptJob from '$lib/components/TranscriptJob.svelte';
	import type { SubmitFunction } from '@sveltejs/kit';
	import type { ActionData, PageData } from './$types';

	const tool = toolBySlug('download')!;

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let mode = $state<'link' | 'file'>(page.url.searchParams.get('modo') === 'archivo' ? 'file' : 'link');
	let kind = $state<'video' | 'audio' | 'none'>('video');
	let url = $state('');
	let quality = $state('720');
	let model = $state<TranscribeModel>('gpt-transcribe');
	let alsoTranscript = $state(false);
	let source = $state<'subs' | 'openai'>('subs');
	let withTimes = $state(false);
	let inputEl = $state<HTMLInputElement | null>(null);
	let fileName = $state('');

	let job = $state<Job | null>(null);
	let jobId = $state<string | null>(null);
	let transcriptJobId = $state<string | null>(null);

	const ytdlp = $derived(data.binaries.find((b) => b.name === 'yt-dlp')?.path);
	const ffmpeg = $derived(data.binaries.find((b) => b.name === 'ffmpeg')?.path);
	const wantsTranscript = $derived(kind === 'none' || alsoTranscript);
	const done = $derived(job?.status === 'done' && Boolean(job.output_path));
	const busy = $derived(job?.status === 'running' || job?.status === 'queued');
	const submitLabel = $derived(
		kind === 'none' ? t('Transcribir') : alsoTranscript ? t('Bajar y transcribir') : t('Bajar')
	);

	$effect(() => {
		const id = jobId;
		if (!id || typeof EventSource === 'undefined') return;
		const es = new EventSource(`/download/events/${id}`);
		es.onmessage = (ev) => {
			job = JSON.parse(ev.data) as Job;
			if (job.status === 'done' || job.status === 'error') es.close();
		};
		return () => es.close();
	});

	const onStarted: SubmitFunction = () => {
		return async ({ result, update }) => {
			await update({ reset: false });
			if (result.type !== 'success') return;
			const ids = result.data as { jobId?: string | null; transcriptJobId?: string | null };
			job = null;
			jobId = ids.jobId ?? null;
			transcriptJobId = ids.transcriptJobId ?? null;
		};
	};

	onMount(async () => {
		const h = takeHandoff('download');
		if (!h) return;
		if (h.files?.[0]) {
			mode = 'file';
			await tick();
			if (inputEl) putFiles(inputEl, h.files.slice(0, 1));
			fileName = h.files[0].name;
		} else if (h.text) {
			mode = 'link';
			url = h.text.trim();
			if (h.option === 'video' || h.option === 'audio' || h.option === 'none') kind = h.option;
		}
	});
</script>

{#snippet timesToggle()}
	<label class="flex items-start gap-2 text-sm">
		<input type="checkbox" name="times" bind:checked={withTimes} class="mt-1" />
		<span>
			{t('Incluir marcas de tiempo')}
			<span class="text-muted-foreground block text-xs">
				{t('Cada párrafo empieza con el minuto, por ejemplo [12:34]. Sirve para pegarlo en Recortar.')}
			</span>
		</span>
	</label>
{/snippet}

{#snippet modelPicker()}
	{#if withTimes}
		<p class="text-muted-foreground text-xs">
			{t('Con marcas de tiempo, OpenAI transcribe con Whisper: gpt-transcribe no da los tiempos.')}
		</p>
		<input type="hidden" name="model" value="whisper-1" />
	{:else}
		<div class="space-y-2">
			<p class="text-sm font-medium">{t('Modelo de OpenAI')}</p>
			<Choice
				name="model"
				label={t('Modelo de OpenAI')}
				bind:value={model}
				options={TRANSCRIBE_MODELS.map((m) => ({ value: m, label: tm(TRANSCRIBE_MODEL_LABELS[m]) }))}
			/>
		</div>
	{/if}
{/snippet}

<ToolHeader {tool}>
	{#if !data.hasOpenAI}
		<span>{t('Falta la clave de OpenAI: solo se pueden usar los subtítulos del video.')}</span>
	{/if}
</ToolHeader>

<div class="mb-8">
	<Choice
		name="mode"
		label={t('Desde dónde')}
		bind:value={mode}
		options={[
			{ value: 'link', label: t('Desde un link') },
			{ value: 'file', label: t('Desde un archivo') }
		]}
	/>
</div>

{#if mode === 'link'}
	{#if !ytdlp}
		<Alert.Root variant="destructive" class="mb-6">
			<Alert.Title>{t('Falta {names}', { names: 'yt-dlp' })}</Alert.Title>
			<Alert.Description>{t('Instalalo y recargá.')} ffmpeg: {ffmpeg ? 'ok' : t('también falta')}.</Alert.Description>
		</Alert.Root>
	{/if}

	<form method="POST" action="?/start" class="max-w-3xl space-y-5" use:enhance={onStarted}>
		<div class="space-y-2">
			<Label for="url" class="text-base">{t('Link de YouTube o X')}</Label>
			<Input
				id="url"
				name="url"
				type="url"
				required
				bind:value={url}
				placeholder={t('https://x.com/…/status/… o https://youtube.com/watch?v=…')}
				class="h-12 font-mono text-base"
			/>
		</div>

		<div class="space-y-2">
			<p class="text-sm font-medium">{t('Qué querés')}</p>
			<Choice
				name="kind"
				label={t('Qué querés')}
				bind:value={kind}
				options={[
					{ value: 'video', label: t('Video') },
					{ value: 'audio', label: t('Audio (mp3)'), disabled: !ffmpeg },
					{ value: 'none', label: t('Solo la transcripción') }
				]}
			/>
		</div>

		{#if kind === 'video'}
			<div class="space-y-2">
				<p class="text-sm font-medium">{t('Resolución máxima')}</p>
				<Choice
					name="quality"
					label={t('Resolución máxima')}
					bind:value={quality}
					options={[
						{ value: 'best', label: t('La mejor') },
						{ value: '1080', label: '1080p' },
						{ value: '720', label: '720p' },
						{ value: '480', label: '480p' },
						{ value: '360', label: '360p' }
					]}
				/>
				<p class="text-ink-mute text-sm">{t('Si no hay esa altura, baja la más cercana por debajo.')}</p>
			</div>
		{/if}

		{#if kind !== 'none'}
			<label class="flex items-center gap-2 text-sm">
				<input type="checkbox" name="transcript" bind:checked={alsoTranscript} />
				{t('Transcribir también')}
			</label>
		{/if}

		{#if wantsTranscript}
			<fieldset class="border-rule bg-card space-y-4 rounded-lg border p-5">
				<legend class="px-1 text-sm font-semibold">{t('Transcripción')}</legend>
				<Choice
					name="source"
					label={t('De dónde sale el texto')}
					stacked
					bind:value={source}
					options={[
						{ value: 'subs', label: t('Subtítulos del video, si tiene'), hint: t('Gratis y al instante. Si no hay, usa OpenAI.') },
						{
							value: 'openai',
							label: t('Siempre con OpenAI'),
							hint: t('Mejor puntuación y nombres propios. Tiene costo y el audio sale a OpenAI.'),
							disabled: !data.hasOpenAI
						}
					]}
				/>
				{@render timesToggle()}
				{#if data.hasOpenAI}
					{@render modelPicker()}
				{/if}
			</fieldset>
		{/if}

		<Button type="submit" size="lg" disabled={!ytdlp || busy}>{submitLabel}</Button>
	</form>

	{#if form && 'startError' in form && form.startError}
		<Alert.Root variant="destructive" class="mt-6">
			<Alert.Title>{t('No pude empezar')}</Alert.Title>
			<Alert.Description>{tm(form.startError)}</Alert.Description>
		</Alert.Root>
	{/if}
{:else}
	<form
		method="POST"
		action="?/transcribeFile"
		enctype="multipart/form-data"
		class="max-w-3xl space-y-4"
		use:enhance={onStarted}
	>
		<Dropzone
			id="file"
			name="file"
			required
			accept="audio/*,video/mp4,video/webm,video/quicktime"
			title={fileName || t('Soltá un audio o video')}
			hint={t('mp3, m4a, wav, mp4… Se transcribe con OpenAI (hasta unos 50 minutos de audio).')}
			bind:input={inputEl}
			onfiles={(files) => (fileName = files[0]?.name ?? '')}
		/>

		{@render timesToggle()}
		{@render modelPicker()}

		<Button type="submit" size="lg" disabled={!data.hasOpenAI}>{t('Transcribir')}</Button>
		{#if !data.hasOpenAI}
			<p class="text-muted-foreground text-sm">{t('Falta la clave de OpenAI (OPENAI_API_KEY en .env).')}</p>
		{/if}
	</form>

	{#if form && 'fileError' in form && form.fileError}
		<Alert.Root variant="destructive" class="mt-6">
			<Alert.Title>{t('No pude empezar')}</Alert.Title>
			<Alert.Description>{tm(form.fileError)}</Alert.Description>
		</Alert.Root>
	{/if}
{/if}

{#if jobId}
	<section class="mt-8 max-w-3xl space-y-3">
		<h2 class="text-sm font-medium">{t('Descarga')}</h2>
		<Gauge value={job?.progress ?? 0} label={t('Progreso de la descarga')} />
		<p class="text-muted-foreground font-mono text-sm">{job ? tm(job.message ?? job.status) : t('en cola')}</p>
		{#if job?.status === 'error'}
			<Alert.Root variant="destructive">
				<Alert.Title>{t('Falló la descarga')}</Alert.Title>
				<Alert.Description>{job.message && tm(job.message)}</Alert.Description>
			</Alert.Root>
		{/if}
		{#if done}
			{#key jobId}
				<div class="flex flex-wrap items-center gap-2">
					<SaveAsButton fields={{ jobId }} auto />
				</div>
			{/key}
		{/if}
	</section>
{/if}

{#if transcriptJobId}
	<div class="mt-8 max-w-3xl">
		{#key transcriptJobId}
			<TranscriptJob jobId={transcriptJobId} />
		{/key}
	</div>
{/if}
