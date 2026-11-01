<script lang="ts">
	import './layout.css';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { shortcutFor, tools } from '$lib/tools';
	import { cn } from '$lib/utils.js';

	let { data, children } = $props();

	const required = $derived(new Set(tools.flatMap((t) => t.binaries)));
	const missing = $derived(
		data.binaries.filter((b) => required.has(b.name) && !b.path).map((b) => b.name)
	);
	const current = $derived(tools.find((t) => t.href === page.url.pathname));

	function isTyping(el: EventTarget | null): boolean {
		if (!(el instanceof HTMLElement)) return false;
		if (el.isContentEditable || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
			return true;
		}
		if (el instanceof HTMLInputElement) return !['radio', 'checkbox', 'button', 'submit', 'file'].includes(el.type);
		return Boolean(el.closest('.bytemd, .CodeMirror'));
	}

	function onKey(event: KeyboardEvent) {
		if (event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return;
		if (event.key === '/') {
			event.preventDefault();
			void goto('/');
			return;
		}
		const index = tools.findIndex((_, i) => shortcutFor(i) === event.key);
		if (index >= 0) {
			event.preventDefault();
			void goto(tools[index]!.href);
		}
	}
</script>

<svelte:head>
	<title>{current ? `${current.name} — toolbox` : 'toolbox'}</title>
</svelte:head>

<svelte:window onkeydown={onKey} />

<div class="flex min-h-svh flex-col">
	<header class="border-rule border-b">
		<div class="mx-auto flex h-12 max-w-6xl items-stretch gap-6 px-4">
			<a href="/" class="text-ink flex items-center text-base font-semibold tracking-tight no-underline">
				toolbox
			</a>
			<nav aria-label="Tools" class="flex min-w-0 flex-1 items-stretch overflow-x-auto">
				{#each tools as tool, i (tool.slug)}
					{@const active = page.url.pathname === tool.href}
					{@const key = shortcutFor(i)}
					{#if i > 0 && tools[i - 1]!.group !== tool.group}
						<span class="bg-rule mx-2 my-3.5 w-px shrink-0" aria-hidden="true"></span>
					{/if}
					<a
						href={tool.href}
						aria-current={active ? 'page' : undefined}
						aria-keyshortcuts={key ?? undefined}
						title={key ? `${tool.name} · tecla ${key}` : tool.name}
						class={cn(
							'flex shrink-0 items-center border-b-2 px-2.5 text-sm whitespace-nowrap no-underline',
							active
								? 'border-ink text-ink font-medium'
								: 'text-ink-mute hover:text-ink border-transparent'
						)}
					>
						{tool.short}
					</a>
				{/each}
			</nav>
			{#if missing.length}
				<span class="text-destructive flex items-center font-mono text-xs" title="Instalalos y recargá">
					falta {missing.join(', ')}
				</span>
			{/if}
		</div>
	</header>
	<main class="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
		{@render children()}
	</main>
</div>
