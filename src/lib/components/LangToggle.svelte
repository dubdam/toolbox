<script lang="ts">
	import { t } from '$lib/i18n';
	import { invalidateAll } from '$app/navigation';
	import { currentLang } from '$lib/i18n';

	const lang = $derived(currentLang());

	async function toggle() {
		const next = lang === 'es' ? 'en' : 'es';
		document.cookie = `lang=${next}; path=/; max-age=31536000; samesite=lax`;
		await invalidateAll();
		document.documentElement.lang = next;
	}
</script>

<button
	type="button"
	onclick={toggle}
	lang={lang === 'es' ? 'en' : 'es'}
	aria-label={lang === 'es' ? 'Switch to English' : 'Pasar a español'}
	title={lang === 'es' ? 'Switch to English' : 'Pasar a español'}
	class="hover:bg-wash flex h-9 shrink-0 items-center gap-1 self-center rounded-md px-2 font-mono text-xs"
>
	<span class={lang === 'es' ? 'text-ink font-medium' : 'text-ink-mute'}>ES</span>
	<span class="text-ink-mute" aria-hidden="true">/</span>
	<span class={lang === 'en' ? 'text-ink font-medium' : 'text-ink-mute'}>EN</span>
</button>
