<script lang="ts">
	import { t, tm } from '$lib/i18n';
	import ToolHeader from '$lib/components/ToolHeader.svelte';
	import Choice from '$lib/components/Choice.svelte';
	import Dropzone from '$lib/components/Dropzone.svelte';
	import { putFiles, takeHandoff } from '$lib/handoff';
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { toolBySlug } from '$lib/tools';
	import { formatClock, formatStamp, parseTime } from '$lib/cut-time';
	import type { Job } from '$lib/job';
	import type { CutKind, ProbeOk } from '$lib/cut';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import Gauge from '$lib/components/Gauge.svelte';
	import * as Alert from '$lib/components/ui/alert/index.js';
	import SaveAsButton from '$lib/components/SaveAsButton.svelte';
	import CrosshairIcon from '@lucide/svelte/icons/crosshair';
	import PlayIcon from '@lucide/svelte/icons/play';
	import type { ActionData } from './$types';

	const tool = toolBySlug('cut')!;

	let { data, form }: { data: { binaries: { name: string; path: string | null }[] }; form: ActionData } =
		$props();

	let upload = $state<ProbeOk | null>(null);
	let job = $state<Job | null>(null);
	let jobId = $state<string | null>(null);
	let startRaw = $state('');
	let endRaw = $state('');
	let kind = $state<CutKind>('copy');
	let probing = $state(false);
	let inputEl = $state<HTMLInputElement | null>(null);

	let player = $state<HTMLMediaElement | null>(null);
	let position = $state(0);
	let playerBroken = $state(false);
	let fragmentEnd = $state<number | null>(null);
	let ownSeek = false;

	const ffmpeg = $derived(data.binaries.find((b) => b.name === 'ffmpeg')?.path);
	const ffprobe = $derived(data.binaries.find((b) => b.name === 'ffprobe')?.path);
	const done = $derived(job?.status === 'done' && Boolean(job.output_path));
	const startSec = $derived(startRaw.trim() ? parseTime(startRaw) : 0);
	const endSec = $derived(endRaw.trim() ? parseTime(endRaw) : null);
	const rangeOk = $derived(
		startSec != null && (endSec == null ? !endRaw.trim() : endSec > startSec)
	);
	let resultIsVideo = $state(false);

	$effect(() => {
		const id = jobId;
		if (!id || typeof EventSource === 'undefined') return;
		const es = new EventSource(`/cut/events/${id}`);
		es.onmessage = (ev) => {
			job = JSON.parse(ev.data) as Job;
			if (job.status === 'done' || job.status === 'error') es.close();
		};
		return () => es.close();
	});

	function formatBytes(n: number): string {
		if (n < 1024) return `${n} B`;
		if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
		return `${(n / (1024 * 1024)).toFixed(2)} MB`;
	}

	function seek(to: number) {
		if (!player) return;
		ownSeek = true;
		player.currentTime = to;
		position = to;
	}

	function playFragment() {
		if (!player || !upload) return;
		fragmentEnd = endSec ?? upload.duration;
		seek(startSec ?? 0);
		void player.play();
	}

	function onTimeUpdate() {
		if (!player) return;
		position = player.currentTime;
		if (fragmentEnd != null && position >= fragmentEnd) {
			player.pause();
			fragmentEnd = null;
		}
	}

	function onSeeking() {
		if (ownSeek) {
			ownSeek = false;
			return;
		}
		fragmentEnd = null;
	}

	function resetPlayer() {
		player = null;
		position = 0;
		playerBroken = false;
		fragmentEnd = null;
		startRaw = '';
		endRaw = '';
	}


	onMount(() => {
		const h = takeHandoff('cut');
		if (h?.files && inputEl) {
			putFiles(inputEl, h.files);
			inputEl.form?.requestSubmit();
		}
	});
</script>

<ToolHeader {tool} />

{#if !ffmpeg || !ffprobe}
	<Alert.Root variant="destructive" class="mb-6">
		<Alert.Title>{t('Falta {names}', { names: [!ffmpeg && 'ffmpeg', !ffprobe && 'ffprobe'].filter(Boolean).join(t(' y ')) })}</Alert.Title>
		<Alert.Description>{t('Instalalo y recargá. Las otras herramientas no dependen de esto.')}</Alert.Description>
	</Alert.Root>
{/if}

<form
	method="POST"
	action="?/probe"
	enctype="multipart/form-data"
	class="max-w-3xl space-y-4"
	use:enhance={() => {
		probing = true;
		return async ({ result, update }) => {
			await update();
			probing = false;
			if (result.type === 'success') {
				const next = (result.data as { upload?: ProbeOk } | undefined)?.upload;
				if (next) {
					upload = next;
					job = null;
					jobId = null;
					resetPlayer();
				}
			}
		};
	}}
>
	<Dropzone
		id="file"
		name="file"
		required
		accept="audio/*,video/*"
		title={t('Soltá un audio o video')}
		hint={t('mp4, mkv, webm, mp3, wav… No sale de la máquina.')}
		bind:input={inputEl}
		onfiles={(_, el) => el.form?.requestSubmit()}
	/>
	{#if probing}
		<p class="text-muted-foreground text-sm">{t('Leyendo duración…')}</p>
	{/if}
</form>

{#if form && 'probeError' in form && form.probeError}
	<Alert.Root variant="destructive" class="mt-6">
		<Alert.Title>{t('No pude leer el archivo')}</Alert.Title>
		<Alert.Description>{tm(form.probeError)}</Alert.Description>
	</Alert.Root>
{/if}

{#if upload}
	<div class="mt-6 space-y-1 text-sm">
		<p class="font-mono">{upload.name}</p>
		<p class="text-muted-foreground">
			{formatClock(upload.duration)} · {formatBytes(upload.size)}
			{#if upload.hasVideo && upload.width && upload.height}
				· {upload.width}×{upload.height}
			{/if}
			{#if upload.hasAudio && !upload.hasVideo}
				· audio
			{/if}
		</p>
	</div>

	<div class="mt-4 max-w-3xl space-y-3">
		{#key upload.uploadId}
			{#if upload.hasVideo}
				<!-- svelte-ignore a11y_media_has_caption -->
				<video
					bind:this={player}
					src="/cut/preview/{upload.uploadId}"
					controls
					preload="metadata"
					class="bg-muted max-h-96 w-full rounded-lg"
					ontimeupdate={onTimeUpdate}
					onseeking={onSeeking}
					onerror={() => (playerBroken = true)}
				></video>
			{:else}
				<audio
					bind:this={player}
					src="/cut/preview/{upload.uploadId}"
					controls
					preload="metadata"
					class="w-full"
					ontimeupdate={onTimeUpdate}
					onseeking={onSeeking}
					onerror={() => (playerBroken = true)}
				></audio>
			{/if}
		{/key}

		{#if playerBroken}
			<Alert.Root>
				<Alert.Title>{t('El navegador no sabe reproducir este formato')}</Alert.Title>
				<Alert.Description>
					{t('Pasa con {format} (mkv, avi…). El recorte igual funciona: escribí los tiempos a mano.', {
						format: upload.format || t('algunos contenedores')
					})}
				</Alert.Description>
			</Alert.Root>
		{:else}
			<div class="flex flex-wrap items-center gap-2">
				<Button size="sm" variant="outline" type="button" onclick={() => (startRaw = formatStamp(position))}>
					{t('Marcar inicio')}
				</Button>
				<Button size="sm" variant="outline" type="button" onclick={() => (endRaw = formatStamp(position))}>
					{t('Marcar fin')}
				</Button>
				<span class="text-muted-foreground font-mono text-xs">{formatStamp(position)}</span>
			</div>
		{/if}
	</div>

	<form
		method="POST"
		action="?/start"
		class="mt-6 max-w-3xl space-y-4"
		use:enhance={() => {
			return async ({ result, update }) => {
				await update();
				if (result.type === 'success') {
					const id = (result.data as { jobId?: string } | undefined)?.jobId;
					if (id) {
						jobId = id;
						job = null;
						resultIsVideo = Boolean(upload?.hasVideo) && kind !== 'mp3';
					}
				}
			};
		}}
	>
		<input type="hidden" name="uploadId" value={upload.uploadId} />
		<div class="grid gap-4 sm:grid-cols-2">
			<div class="flex items-end gap-2">
				<div class="flex-1 space-y-2">
					<Label for="start">{t('Inicio')}</Label>
					<Input
						id="start"
						name="start"
						bind:value={startRaw}
						class="font-mono"
						placeholder="00:13:42"
					/>
				</div>
				<Button
					size="icon-sm"
					variant="outline"
					type="button"
					title={t('Ir a este punto en el reproductor')}
					disabled={playerBroken || startSec == null}
					onclick={() => seek(startSec ?? 0)}
				>
					<CrosshairIcon />
				</Button>
			</div>
			<div class="flex items-end gap-2">
				<div class="flex-1 space-y-2">
					<Label for="end">{t('Fin (vacío = hasta el final)')}</Label>
					<Input id="end" name="end" bind:value={endRaw} class="font-mono" placeholder="00:17:08" />
				</div>
				<Button
					size="icon-sm"
					variant="outline"
					type="button"
					title={t('Ir a este punto en el reproductor')}
					disabled={playerBroken || endSec == null}
					onclick={() => seek(endSec ?? 0)}
				>
					<CrosshairIcon />
				</Button>
			</div>
		</div>
		{#if startSec == null}
			<p class="text-destructive text-sm">{t('Inicio inválido.')}</p>
		{:else if endRaw.trim() && endSec == null}
			<p class="text-destructive text-sm">{t('Fin inválido.')}</p>
		{:else if endSec != null && startSec != null && endSec <= startSec}
			<p class="text-destructive text-sm">{t('El fin tiene que ser después del inicio.')}</p>
		{:else}
			<p class="text-muted-foreground text-xs">
				{t('Fragmento:')} {formatClock(startSec ?? 0)} → {formatClock(endSec ?? upload.duration)}
				({formatClock((endSec ?? upload.duration) - (startSec ?? 0))})
			</p>
		{/if}
		{#if !playerBroken}
			<Button size="sm" variant="secondary" type="button" disabled={!rangeOk} onclick={playFragment}>
				<PlayIcon />
				{t('Reproducir solo el fragmento')}
			</Button>
		{/if}
		<Choice
			name="kind"
			label={t('Formato de salida')}
			bind:value={kind}
			options={[
				{ value: 'copy', label: t('Mismo formato (sin perder calidad)') },
				{ value: 'mp3', label: t('Audio MP3'), disabled: !upload.hasAudio }
			]}
		/>
		<Button
			type="submit"
			disabled={!ffmpeg || job?.status === 'running' || job?.status === 'queued' || startSec == null}
		>
			{t('Recortar')}
		</Button>
	</form>
{/if}

{#if form && 'startError' in form && form.startError}
	<Alert.Root variant="destructive" class="mt-6">
		<Alert.Title>{t('No pude empezar')}</Alert.Title>
		<Alert.Description>{tm(form.startError)}</Alert.Description>
	</Alert.Root>
{/if}

{#if job}
	<div class="mt-8 max-w-3xl space-y-3">
		<Gauge value={job.progress} />
		<p class="text-muted-foreground font-mono text-sm">{tm(job.message ?? job.status)}</p>
		{#if job.status === 'error'}
			<Alert.Root variant="destructive">
				<Alert.Title>{t('Falló')}</Alert.Title>
				<Alert.Description>{job.message && tm(job.message)}</Alert.Description>
			</Alert.Root>
		{/if}
		{#if done && jobId}
			{#key jobId}
				{#if resultIsVideo}
					<!-- svelte-ignore a11y_media_has_caption -->
					<video
						src="/cut/file/{jobId}?inline=1"
						controls
						preload="metadata"
						class="bg-muted max-h-96 w-full rounded-lg"
					></video>
				{:else}
					<audio src="/cut/file/{jobId}?inline=1" controls preload="metadata" class="w-full"></audio>
				{/if}
				<div class="flex flex-wrap items-center gap-2">
					<SaveAsButton
						fields={{ jobId, uploadId: upload?.uploadId ?? '' }}
						auto
						onsaved={() => (upload = null)}
					/>
				</div>
			{/key}
		{/if}
	</div>
{/if}
