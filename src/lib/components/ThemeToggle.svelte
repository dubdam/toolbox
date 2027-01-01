<script lang="ts">
	import { t } from '$lib/i18n';
	import { onMount } from 'svelte';
	import MoonIcon from '@lucide/svelte/icons/moon';
	import SunIcon from '@lucide/svelte/icons/sun';

	let dark = $state(false);

	onMount(() => {
		dark = document.documentElement.classList.contains('dark');
	});

	function toggle() {
		dark = !dark;
		document.documentElement.classList.toggle('dark', dark);
		try {
			localStorage.setItem('theme', dark ? 'dark' : 'light');
		} catch {
			// modo privado: el tema dura lo que dura la pestaña
		}
	}
</script>

<button
	type="button"
	onclick={toggle}
	aria-pressed={dark}
	aria-label={t('Tema oscuro')}
	title={dark ? t('Pasar a claro') : t('Pasar a oscuro')}
	class="text-ink-mute hover:text-ink hover:bg-wash flex size-9 shrink-0 items-center justify-center self-center rounded-md"
>
	{#if dark}
		<SunIcon class="size-4" aria-hidden="true" />
	{:else}
		<MoonIcon class="size-4" aria-hidden="true" />
	{/if}
</button>
