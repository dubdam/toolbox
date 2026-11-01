<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { toolBySlug } from '$lib/tools';
	import type { Job } from '$lib/job';
	import { TRANSCRIBE_MODELS, TRANSCRIBE_MODEL_LABELS } from '$lib/transcribe-models';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import { Progress } from '$lib/components/ui/progress/index.js';
	import * as Alert from '$lib/components/ui/alert/index.js';
	import SaveAsButton from '$lib/components/SaveAsButton.svelte';
	import TranscriptJob from '$lib/components/TranscriptJob.svelte';
	import type { SubmitFunction } from '@sveltejs/kit';
	import type { ActionData, PageData } from './$types';

	const tool = toolBySlug('download')!;

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let mode = $state<'link' | 'file'>(page.url.searchParams.get('modo') === 'archivo' ? 'file' : 'link');
	let kind = $state<'video' | 'audio' | 'none'>('video');
	let alsoTranscript = $state(false);
	let source = $state<'subs' | 'openai'>('subs');
	let withTimes = $state(false);
	let dragging = $state(false);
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
		kind === 'none' ? 'Transcribir' : alsoTranscript ? 'Bajar y transcribir' : 'Bajar'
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

	function onDrop(event: DragEvent) {
		event.preventDefault();
		dragging = false;
		const file = event.dataTransfer?.files?.[0];
		if (!file || !inputEl) return;
		const dt = new DataTransfer();
		dt.items.add(file);
		inputEl.files = dt.files;
		fileName = file.name;
	}
</script>

<svelte:head><title>{tool.name} — toolbox</title></svelte:head>

{#snippet timesToggle()}
	<label class="flex items-start gap-2 text-sm">
		<input type="checkbox" name="times" bind:checked={withTimes} class="mt-1" />
		<span>
			Incluir marcas de tiempo
			<span class="text-muted-foreground block text-xs">
				Cada párrafo empieza con el minuto, por ejemplo [12:34]. Sirve para pegarlo en Recortar.
			</span>
		</span>
	</label>
{/snippet}

{#snippet modelPicker()}
	{#if withTimes}
		<p class="text-muted-foreground text-xs">
			Con marcas de tiempo, OpenAI transcribe con Whisper: gpt-transcribe no da los tiempos.
		</p>
		<input type="hidden" name="model" value="whisper-1" />
	{:else}
		<div class="space-y-2">
			<Label>Modelo de OpenAI</Label>
			<div class="flex flex-wrap gap-4 text-sm">
				{#each TRANSCRIBE_MODELS as m (m)}
					<label class="flex items-center gap-2">
						<input type="radio" name="model" value={m} checked={m === 'gpt-transcribe'} />
						{TRANSCRIBE_MODEL_LABELS[m]}
					</label>
				{/each}
			</div>
		</div>
	{/if}
{/snippet}

<div class="mb-6 space-y-1">
	<h1 class="text-2xl font-medium tracking-tight">{tool.name}</h1>
	<p class="text-muted-foreground text-sm">{tool.blurb}</p>
	<div class="flex flex-wrap gap-2 pt-2">
		<Badge variant="outline">el server sale a internet</Badge>
		<Badge variant="outline">al terminar elegís dónde guardar</Badge>
		{#if !data.hasOpenAI}
			<Badge variant="outline">sin OPENAI_API_KEY: solo subtítulos</Badge>
		{/if}
	</div>
</div>

<div class="mb-6 flex gap-2" role="tablist">
	<Button
		size="sm"
		role="tab"
		aria-selected={mode === 'link'}
		variant={mode === 'link' ? 'default' : 'outline'}
		onclick={() => (mode = 'link')}
	>
		Desde un link
	</Button>
	<Button
		size="sm"
		role="tab"
		aria-selected={mode === 'file'}
		variant={mode === 'file' ? 'default' : 'outline'}
		onclick={() => (mode = 'file')}
	>
		Desde un archivo
	</Button>
</div>

{#if mode === 'link'}
	{#if !ytdlp}
		<Alert.Root variant="destructive" class="mb-6">
			<Alert.Title>Falta yt-dlp</Alert.Title>
			<Alert.Description>Instalalo y recargá. ffmpeg: {ffmpeg ? 'ok' : 'también falta'}.</Alert.Description>
		</Alert.Root>
	{/if}

	<form method="POST" action="?/start" class="space-y-5" use:enhance={onStarted}>
		<div class="space-y-2">
			<Label for="url">URL de YouTube o X</Label>
			<Input
				id="url"
				name="url"
				type="url"
				required
				placeholder="https://x.com/…/status/… o https://youtube.com/watch?v=…"
				class="font-mono"
			/>
		</div>

		<fieldset class="space-y-2">
			<legend class="text-sm font-medium">Qué querés</legend>
			<div class="flex flex-wrap gap-4 text-sm">
				<label class="flex items-center gap-2">
					<input type="radio" name="kind" value="video" bind:group={kind} />
					Video
				</label>
				<label class="flex items-center gap-2">
					<input type="radio" name="kind" value="audio" bind:group={kind} disabled={!ffmpeg} />
					Audio (mp3)
				</label>
				<label class="flex items-center gap-2">
					<input type="radio" name="kind" value="none" bind:group={kind} />
					Solo la transcripción
				</label>
			</div>
		</fieldset>

		{#if kind === 'video'}
			<div class="space-y-2">
				<Label for="quality">Resolución máxima</Label>
				<select
					id="quality"
					name="quality"
					class="border-input bg-background h-8 rounded-lg border px-2 text-sm"
				>
					<option value="best">Mejor disponible</option>
					<option value="1080">1080p</option>
					<option value="720" selected>720p</option>
					<option value="480">480p</option>
					<option value="360">360p</option>
				</select>
				<p class="text-muted-foreground text-xs">
					Si no hay esa altura, yt-dlp baja la más cercana por debajo.
				</p>
			</div>
		{/if}

		{#if kind !== 'none'}
			<label class="flex items-center gap-2 text-sm">
				<input type="checkbox" name="transcript" bind:checked={alsoTranscript} />
				Transcribir también
			</label>
		{/if}

		{#if wantsTranscript}
			<fieldset class="border-input space-y-3 rounded-xl border p-4">
				<legend class="px-1 text-sm font-medium">Transcripción</legend>
				<div class="flex flex-col gap-2 text-sm">
					<label class="flex items-start gap-2">
						<input type="radio" name="source" value="subs" bind:group={source} class="mt-1" />
						<span>
							Subtítulos del video, si tiene
							<span class="text-muted-foreground block text-xs">
								Gratis y al instante. Si no hay, usa OpenAI.
							</span>
						</span>
					</label>
					<label class="flex items-start gap-2">
						<input
							type="radio"
							name="source"
							value="openai"
							bind:group={source}
							disabled={!data.hasOpenAI}
							class="mt-1"
						/>
						<span>
							Siempre con OpenAI
							<span class="text-muted-foreground block text-xs">
								Mejor puntuación y nombres propios. Tiene costo y el audio sale a OpenAI.
							</span>
						</span>
					</label>
				</div>
				{@render timesToggle()}
				{#if data.hasOpenAI}
					{@render modelPicker()}
				{/if}
			</fieldset>
		{/if}

		<Button type="submit" disabled={!ytdlp || busy}>{submitLabel}</Button>
	</form>

	{#if form && 'startError' in form && form.startError}
		<Alert.Root variant="destructive" class="mt-6">
			<Alert.Title>No pude empezar</Alert.Title>
			<Alert.Description>{form.startError}</Alert.Description>
		</Alert.Root>
	{/if}
{:else}
	<form
		method="POST"
		action="?/transcribeFile"
		enctype="multipart/form-data"
		class="space-y-4"
		use:enhance={onStarted}
	>
		<label
			for="file"
			ondragover={(e) => {
				e.preventDefault();
				dragging = true;
			}}
			ondragleave={() => (dragging = false)}
			ondrop={onDrop}
			class="border-input hover:bg-muted/40 flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-8 text-center {dragging
				? 'bg-muted'
				: ''}"
		>
			<p class="text-sm font-medium">{fileName || 'Soltá un audio o video'}</p>
			<p class="text-muted-foreground mt-1 text-sm">
				mp3, m4a, wav, mp4… Se transcribe con OpenAI (hasta unos 50 minutos de audio).
			</p>
			<input
				bind:this={inputEl}
				id="file"
				name="file"
				type="file"
				required
				accept="audio/*,video/mp4,video/webm,video/quicktime"
				class="sr-only"
				onchange={(e) => (fileName = e.currentTarget.files?.[0]?.name ?? '')}
			/>
		</label>

		{@render timesToggle()}
		{@render modelPicker()}

		<Button type="submit" disabled={!data.hasOpenAI}>Transcribir</Button>
		{#if !data.hasOpenAI}
			<p class="text-muted-foreground text-sm">Falta OPENAI_API_KEY en .env.</p>
		{/if}
	</form>

	{#if form && 'fileError' in form && form.fileError}
		<Alert.Root variant="destructive" class="mt-6">
			<Alert.Title>No pude empezar</Alert.Title>
			<Alert.Description>{form.fileError}</Alert.Description>
		</Alert.Root>
	{/if}
{/if}

{#if jobId}
	<section class="mt-8 space-y-3">
		<h2 class="text-sm font-medium">Descarga</h2>
		<Progress value={job?.progress ?? 0} />
		<p class="text-muted-foreground font-mono text-sm">{job?.message ?? job?.status ?? 'en cola'}</p>
		{#if job?.status === 'error'}
			<Alert.Root variant="destructive">
				<Alert.Title>Falló la descarga</Alert.Title>
				<Alert.Description>{job.message}</Alert.Description>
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
	<div class="mt-8">
		{#key transcriptJobId}
			<TranscriptJob jobId={transcriptJobId} />
		{/key}
	</div>
{/if}
