<script lang="ts">
	import { t } from '$lib/i18n';
	import { putFiles } from '$lib/handoff';
	import { cn } from '$lib/utils.js';
	import UploadIcon from '@lucide/svelte/icons/upload';

	let {
		id,
		name,
		accept,
		multiple = false,
		required = false,
		title,
		hint,
		compact = false,
		input = $bindable(null),
		onfiles,
		ondata
	}: {
		id: string;
		name?: string;
		accept?: string;
		multiple?: boolean;
		required?: boolean;
		title: string;
		hint?: string;
		compact?: boolean;
		input?: HTMLInputElement | null;
		onfiles?: (files: File[], input: HTMLInputElement) => void;
		ondata?: (data: DataTransfer) => void;
	} = $props();

	let dragging = $state(false);

	function onDrop(event: DragEvent) {
		event.preventDefault();
		dragging = false;
		const dt = event.dataTransfer;
		if (!dt) return;
		if (ondata) return ondata(dt);
		const files = Array.from(dt.files).slice(0, multiple ? undefined : 1);
		if (!files.length || !input) return;
		putFiles(input, files);
		onfiles?.(files, input);
	}
</script>

<label
	for={id}
	ondragover={(e) => {
		e.preventDefault();
		dragging = true;
	}}
	ondragleave={() => (dragging = false)}
	ondrop={onDrop}
	class={cn(
		'border-input bg-card hover:border-ink has-[:focus-visible]:outline-ink flex cursor-pointer items-center gap-4 rounded-lg border border-dashed transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2',
		compact ? 'px-5 py-4' : 'min-h-44 flex-col justify-center px-6 py-10 text-center',
		dragging && 'border-signal bg-signal-wash'
	)}
>
	<UploadIcon class={cn('text-ink-mute shrink-0', compact ? 'size-5' : 'size-8')} aria-hidden="true" />
	<span class="min-w-0">
		<span class={cn('text-ink block font-semibold', compact ? 'text-base' : 'text-lg')}>{title}</span>
		{#if hint}
			<span class="text-ink-mute mt-1 block text-sm">{hint}</span>
		{/if}
	</span>
	<input
		bind:this={input}
		{id}
		{name}
		{accept}
		{multiple}
		{required}
		type="file"
		class="sr-only"
		onchange={(e) => {
			const el = e.currentTarget;
			if (el.files?.length) onfiles?.(Array.from(el.files), el);
		}}
	/>
</label>
