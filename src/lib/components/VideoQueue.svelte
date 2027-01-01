<script lang="ts">
	import { t, tm } from '$lib/i18n';
	import { onDestroy } from 'svelte';
	import { formatClock } from '$lib/cut-time';
	import type { Job } from '$lib/job';
	import type { VideoQuality, VideoResult, VideoSize, VideoUpload } from '$lib/video-formats';
	import Gauge from './Gauge.svelte';
	import SaveAsButton from './SaveAsButton.svelte';
	import WeightReadings from './WeightReadings.svelte';
	import { Button } from './ui/button/index.js';

	let { quality, size }: { quality: VideoQuality; size: VideoSize } = $props();

	type Status = 'waiting' | 'copying' | 'running' | 'done' | 'error' | 'cancelled';

	interface Item {
		id: number;
		file: File;
		status: Status;
		quality: VideoQuality;
		size: VideoSize;
		upload: VideoUpload | null;
		jobId: string | null;
		progress: number;
		result: VideoResult | null;
		error: string | null;
	}

	let items = $state<Item[]>([]);
	let nextId = 0;
	let busy = false;
	let gone = false;
	let copy: AbortController | null = null;

	const find = (id: number) => items.find((i) => i.id === id);

	export function add(files: File[]) {
		for (const file of files) {
			items.push({
				id: nextId++,
				file,
				status: 'waiting',
				quality,
				size,
				upload: null,
				jobId: null,
				progress: 0,
				result: null,
				error: null
			});
		}
		void drain();
	}

	// One at a time: each encode already uses every core.
	async function drain() {
		if (busy) return;
		busy = true;
		for (;;) {
			const item = gone ? undefined : items.find((i) => i.status === 'waiting');
			if (!item) break;
			try {
				await process(item);
			} catch (err) {
				if (item.status !== 'cancelled') {
					item.status = 'error';
					item.error = err instanceof Error ? err.message : 'no pude comprimir';
				}
			}
		}
		busy = false;
	}

	async function call<T>(url: string, init?: RequestInit): Promise<T> {
		const res = await fetch(url, { ...init, headers: { accept: 'application/json', ...init?.headers } });
		if (res.status === 413) throw new Error('el video pesa más de 2 GB, que es el máximo');
		if (!res.ok) {
			const body = (await res.json().catch(() => null)) as { message?: string } | null;
			throw new Error(body?.message ?? 'no pude comprimir');
		}
		return (await res.json()) as T;
	}

	async function process(item: Item) {
		if (!item.upload) {
			item.status = 'copying';
			copy = new AbortController();
			const upload = await call<VideoUpload>(`/compress/video?name=${encodeURIComponent(item.file.name)}`, {
				method: 'POST',
				headers: { 'content-type': 'application/octet-stream' },
				body: item.file,
				signal: copy.signal
			});
			if (gone || !find(item.id)) return discard(upload.uploadId);
			item.upload = upload;
		}
		item.status = 'running';
		const { jobId } = await call<{ jobId: string }>(`/compress/video/${item.upload.uploadId}`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ quality: item.quality, size: item.size })
		});
		item.jobId = jobId;
		if (gone || !find(item.id)) return discard(item.upload.uploadId);
		// Cancelled between asking for the job and knowing its id.
		if ((item.status as Status) === 'cancelled') {
			await fetch(`/compress/video/job/${jobId}`, { method: 'DELETE' });
			return;
		}

		const job = await follow(item, jobId);
		if (!find(item.id)) return;
		if (job.status === 'error') {
			if (job.message === 'cancelado') item.status = 'cancelled';
			else throw new Error(job.message ?? 'falló la compresión');
			return;
		}
		if (job.output_path) item.result = await call<VideoResult>(`/compress/video/job/${jobId}/result`);
		item.status = 'done';
	}

	function follow(item: Item, jobId: string): Promise<Job> {
		return new Promise((done, fail) => {
			const es = new EventSource(`/compress/video/job/${jobId}`);
			es.onmessage = (ev) => {
				const job = JSON.parse(ev.data) as Job;
				item.progress = job.progress;
				if (job.status === 'done' || job.status === 'error') {
					es.close();
					done(job);
				}
			};
			es.onerror = () => {
				if (es.readyState === EventSource.CLOSED) fail(new Error('se cortó la conexión con toolbox'));
			};
		});
	}

	function discard(uploadId: string) {
		void fetch(`/compress/video/${uploadId}`, { method: 'DELETE', keepalive: true }).catch(() => {});
	}

	function cancel(item: Item) {
		if (item.status === 'running' && item.jobId) {
			void fetch(`/compress/video/job/${item.jobId}`, { method: 'DELETE' });
			return;
		}
		const copying = item.status === 'copying';
		item.status = 'cancelled';
		if (copying) copy?.abort();
	}

	function redo(item: Item) {
		Object.assign(item, { quality, size, status: 'waiting', jobId: null, progress: 0, result: null, error: null });
		void drain();
	}

	function remove(item: Item) {
		items = items.filter((i) => i.id !== item.id);
		if (item.upload) discard(item.upload.uploadId);
	}

	// Results live only on this page, so leaving it stops the encode and frees the working copies.
	function leave() {
		if (gone) return;
		gone = true;
		copy?.abort();
		for (const item of items) if (item.upload) discard(item.upload.uploadId);
	}

	onDestroy(leave);
</script>

<svelte:window onpagehide={leave} />

{#if items.length}
	<ul class="border-rule mt-8 border-t" aria-label={t('Videos')}>
		{#each items as item (item.id)}
			{@const active = item.status === 'waiting' || item.status === 'copying' || item.status === 'running'}
			{@const dims = item.result ?? item.upload}
			<li
				class="border-rule grid items-start gap-x-14 gap-y-4 border-b py-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
			>
				<div class="space-y-3">
					<div>
						<p class="text-ink font-mono text-base break-all">{item.result?.outputName ?? item.file.name}</p>
						{#if item.upload && dims}
							<p class="text-ink-mute text-sm">
								{formatClock(item.upload.duration)} · {dims.width}×{dims.height}{item.result ? ' · MP4' : ''}
							</p>
						{/if}
					</div>
					<div class="flex flex-wrap items-center gap-2">
						{#if active}
							<Button size="sm" variant="outline" onclick={() => cancel(item)}>{t('Cancelar')}</Button>
						{:else}
							{#if item.result && item.jobId}
								{#key item.jobId}
									<SaveAsButton action="?/saveVideo" fields={{ jobId: item.jobId }} />
								{/key}
							{/if}
							<Button size="sm" variant="outline" onclick={() => redo(item)}>{t('Volver a comprimir')}</Button>
							<Button size="sm" variant="ghost" onclick={() => remove(item)}>{t('Quitar')}</Button>
						{/if}
					</div>
				</div>
				<div class="space-y-3">
					{#if item.status === 'waiting'}
						<p class="text-ink-mute text-sm">{t('En espera.')}</p>
					{:else if item.status === 'copying'}
						<p class="text-ink-mute text-sm">{t('Leyendo el video…')}</p>
					{:else if item.status === 'running'}
						<Gauge value={item.progress} label={t('Progreso de {name}', { name: item.file.name })} />
						<p class="text-ink-mute text-sm">{t('Comprimiendo… Dejá esta página abierta.')}</p>
					{:else if item.status === 'cancelled'}
						<p class="text-ink-mute text-sm">{t('Cancelado.')}</p>
					{:else if item.status === 'error'}
						<p class="text-destructive text-sm break-words" role="alert">{t('No pude:')} {item.error && tm(item.error)}</p>
					{:else if item.result}
						<WeightReadings before={item.file.size} after={item.result.outputBytes} />
					{:else}
						<p class="text-ink-mute text-sm">
							{t('Con estos ajustes no baja de peso: quedate con el original, o probá más liviano o más chico.')}
						</p>
					{/if}
				</div>
			</li>
		{/each}
	</ul>
{/if}
