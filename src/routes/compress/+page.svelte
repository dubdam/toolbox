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
	import * as Card from '$lib/components/ui/card/index.js';
	import SaveAsButton from '$lib/components/SaveAsButton.svelte';
	import type { SubmitFunction } from '@sveltejs/kit';
	import type { ActionData } from './$types';

	const tool = toolBySlug('compress')!;

	let { form }: { form: ActionData } = $props();
	let pending = $state(false);
	let inputEl = $state<HTMLInputElement | null>(null);

	const onEnhance: SubmitFunction = () => {
		pending = true;
		return async ({ update }) => {
			await update();
			pending = false;
		};
	};

	function formatBytes(n: number): string {
		if (n < 1024) return `${n} B`;
		if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
		return `${(n / (1024 * 1024)).toFixed(2)} MB`;
	}

	function savings(orig: number, out: number): string {
		if (orig <= 0 || out >= orig) return '0%';
		return `${Math.round((1 - out / orig) * 100)}%`;
	}


	onMount(() => {
		const h = takeHandoff('compress');
		if (h?.files && inputEl) {
			putFiles(inputEl, h.files);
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
	class="space-y-4"
>
	<Dropzone
		id="images"
		name="images"
		accept="image/png,image/jpeg,.png,.jpg,.jpeg"
		multiple
		title="Soltá PNG o JPG"
		hint="o hacé click para elegir. No sale de la máquina."
		bind:input={inputEl}
		onfiles={(_, el) => el.form?.requestSubmit()}
	/>
	{#if pending}
		<p class="text-muted-foreground text-sm">Comprimiendo…</p>
	{/if}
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
						{#if item.keptOriginal}
							· no mejoró, dejé el original
						{/if}
					</Card.Description>
				</Card.Header>
				<Card.Content class="flex flex-wrap gap-3 text-sm">
					<span>antes {formatBytes(item.originalBytes)}</span>
					<span>después {formatBytes(item.outputBytes)}</span>
					<Badge variant={item.keptOriginal ? 'outline' : 'secondary'}>
						-{savings(item.originalBytes, item.outputBytes)}
					</Badge>
				</Card.Content>
				<Card.Footer class="flex flex-wrap items-center gap-2">
					<SaveAsButton fields={{ name: item.outputName }} />
				</Card.Footer>
			</Card.Root>
		{/each}
	</div>
{/if}
