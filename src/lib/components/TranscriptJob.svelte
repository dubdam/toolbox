<script lang="ts">
	import type { Job } from '$lib/job';
	import { Progress } from '$lib/components/ui/progress/index.js';
	import { Textarea } from '$lib/components/ui/textarea/index.js';
	import * as Alert from '$lib/components/ui/alert/index.js';
	import SaveAsButton from '$lib/components/SaveAsButton.svelte';

	let { jobId }: { jobId: string } = $props();

	let job = $state<Job | null>(null);
	let transcript = $state('');
	const done = $derived(job?.status === 'done' && Boolean(job.output_path));

	$effect(() => {
		const id = jobId;
		if (typeof EventSource === 'undefined') return;
		const es = new EventSource(`/transcribe/events/${id}`);
		es.onmessage = (ev) => {
			job = JSON.parse(ev.data) as Job;
			if (job.status === 'done' || job.status === 'error') es.close();
		};
		return () => es.close();
	});

	$effect(() => {
		if (!done) return;
		void fetch(`/transcribe/file/${jobId}`)
			.then((r) => (r.ok ? r.text() : ''))
			.then((t) => {
				transcript = t;
			});
	});
</script>

<section class="space-y-3">
	<h2 class="text-sm font-medium">Transcripción</h2>
	{#if job}
		<Progress value={job.progress} />
		<p class="text-muted-foreground font-mono text-sm">{job.message ?? job.status}</p>
		{#if job.status === 'error'}
			<Alert.Root variant="destructive">
				<Alert.Title>Falló la transcripción</Alert.Title>
				<Alert.Description>{job.message}</Alert.Description>
			</Alert.Root>
		{/if}
		{#if done}
			<Textarea value={transcript} rows={12} readonly class="font-mono text-sm" />
			<div class="flex flex-wrap items-center gap-2">
				<SaveAsButton fields={{ jobId }} action="?/saveTranscript" auto label="Guardar .txt como…" />
			</div>
		{/if}
	{:else}
		<Progress value={0} />
	{/if}
</section>
