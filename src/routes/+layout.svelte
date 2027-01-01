<script lang="ts">
	import { t, tm } from '$lib/i18n';
	import './layout.css';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { shortcutFor, tools } from '$lib/tools';
	import { cn } from '$lib/utils.js';
	import LangToggle from '$lib/components/LangToggle.svelte';
	import ThemeToggle from '$lib/components/ThemeToggle.svelte';

	let { data, children } = $props();

	const required = $derived(new Set(tools.flatMap((t) => t.binaries)));
	const current = $derived(tools.find((t) => t.href === page.url.pathname));
	const engines = $derived(data.binaries.filter((b) => required.has(b.name)));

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
	<title>{current ? `${tm(current.name)} · toolbox` : 'toolbox'}</title>
</svelte:head>

<svelte:window onkeydown={onKey} />

<div class="flex min-h-svh flex-col">
	<header class="border-rule border-b">
		<div class="mx-auto flex h-14 max-w-7xl items-stretch gap-4 px-6">
			<a
				href="/"
				aria-keyshortcuts="/"
				title={t('Inicio · tecla /')}
				class="text-ink flex items-center text-base font-semibold tracking-tight no-underline"
			>
				toolbox
			</a>
			<nav aria-label={t('Herramientas')} class="flex min-w-0 flex-1 items-stretch overflow-x-auto [scrollbar-width:none]">
				{#each tools as tool, i (tool.slug)}
					{@const active = page.url.pathname === tool.href}
					{@const key = shortcutFor(i)}
					{#if i > 0 && tools[i - 1]!.group !== tool.group}
						<span class="bg-rule mx-1.5 my-4 w-px shrink-0" aria-hidden="true"></span>
					{/if}
					<a
						href={tool.href}
						aria-current={active ? 'page' : undefined}
						aria-keyshortcuts={key ?? undefined}
						title={key ? `${tm(tool.name)} · ${t('tecla')} ${key}` : tm(tool.name)}
						class={cn(
							'flex shrink-0 items-center gap-1.5 border-b-2 px-2 text-sm whitespace-nowrap no-underline',
							active
								? 'border-ink text-ink font-medium'
								: 'text-ink-mute hover:text-ink border-transparent'
						)}
					>
						{#if key}
							<kbd class="text-ink-mute font-mono text-xs font-normal" aria-hidden="true">{key}</kbd>
						{/if}
						{tm(tool.short)}
					</a>
				{/each}
			</nav>
			<LangToggle />
			<ThemeToggle />
		</div>
	</header>
	<main class="mx-auto w-full max-w-7xl flex-1 px-6 py-10">
		{@render children()}
	</main>
	<footer class="border-rule border-t">
		<div
			class="text-ink-mute mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-1 px-6 py-2 font-mono text-xs"
		>
			<span>{page.url.host}</span>
			<ul class="flex flex-wrap gap-x-6" aria-label={t('Programas que usa toolbox')}>
				{#each engines as engine (engine.name)}
					<li class={engine.path ? '' : 'text-destructive'}>
						{engine.name}
						{engine.path ? 'ok' : t('falta')}
					</li>
				{/each}
			</ul>
		</div>
	</footer>
</div>
