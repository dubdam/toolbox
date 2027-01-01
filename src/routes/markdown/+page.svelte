<script lang="ts">
	import { t } from '$lib/i18n';
	import ToolHeader from '$lib/components/ToolHeader.svelte';
	import Dropzone from '$lib/components/Dropzone.svelte';
	import { takeHandoff } from '$lib/handoff';
	import { onMount } from 'svelte';
	import { toolBySlug } from '$lib/tools';
	import MdEditor from '$lib/components/MdEditor.svelte';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import * as Alert from '$lib/components/ui/alert/index.js';
	import SaveAsButton from '$lib/components/SaveAsButton.svelte';
	import { fixFlankingEmphasis, looksBrokenEmphasis, looksEscaped, unescapeMarkdown } from '$lib/md-unescape';
	import { cleanClipboard } from '$lib/clipboard';

	const tool = toolBySlug('markdown')!;

	let value = $state('');
	let filename = $state(t('nota.md'));
	let inputEl = $state<HTMLInputElement | null>(null);
	let editorKey = $state(0);
	const escaped = $derived(looksEscaped(value));
	const brokenEmphasis = $derived(looksBrokenEmphasis(value));

	function unescape() {
		value = unescapeMarkdown(value);
		editorKey += 1;
	}

	function fixEmphasis() {
		value = fixFlankingEmphasis(value);
		editorKey += 1;
	}

	function loadText(content: string, name = t('nota.md')) {
		filename = name;
		value = fixFlankingEmphasis(content);
		editorKey += 1;
	}

	async function loadFile(file: File) {
		loadText(await file.text(), file.name || t('nota.md'));
	}

	function isTypingTarget(el: EventTarget | null): boolean {
		if (!(el instanceof HTMLElement)) return false;
		if (el instanceof HTMLTextAreaElement) return true;
		if (el instanceof HTMLInputElement) {
			return el.type !== 'file' && el.type !== 'button' && el.type !== 'submit';
		}
		if (el.isContentEditable) return true;
		return Boolean(el.closest('.bytemd-editor, .CodeMirror, [contenteditable="true"]'));
	}

	function applyClipboard(dt: DataTransfer): boolean {
		const file = dt.files[0];
		if (file) {
			void loadFile(file);
			return true;
		}
		const text = dt.getData('text/plain');
		if (text.trim()) {
			loadText(text);
			return true;
		}
		const html = dt.getData('text/html');
		if (html.trim() && /<[a-z][\s\S]*>/i.test(html)) {
			loadText(cleanClipboard({ text: '', html }, 'markdown').output);
			return true;
		}
		return false;
	}

	function onPaste(event: ClipboardEvent) {
		if (isTypingTarget(event.target)) return;
		const dt = event.clipboardData;
		if (!dt) return;
		if (applyClipboard(dt)) event.preventDefault();
	}


	onMount(() => {
		const h = takeHandoff('markdown');
		if (h?.files?.[0]) void loadFile(h.files[0]);
		else if (h?.text?.trim()) loadText(h.text);
		else if (h?.html) loadText(cleanClipboard({ text: '', html: h.html }, 'markdown').output);
	});
</script>

<svelte:window onpaste={onPaste} />

<ToolHeader {tool} />

<div class="mb-4">
	<Dropzone
		id="mdfile"
		accept=".md,.markdown,.txt,text/markdown,text/plain"
		title={t('Soltá un .md o Ctrl+V')}
		hint={t('archivo, markdown o HTML. Después se ve y se edita abajo.')}
		compact
		bind:input={inputEl}
		onfiles={(files) => void loadFile(files[0]!)}
		ondata={(dt) => applyClipboard(dt)}
	/>
</div>

{#if escaped}
	<Alert.Root class="mb-4">
		<Alert.Title>{t('Parece markdown escapado')}</Alert.Title>
		<Alert.Description>
			{t('El archivo tiene')} <code>\##</code>, <code>\-</code> {t('o viñetas')} <code>•</code>{t('. Por eso la vista previa no formatea. Desescapá y se convierten en títulos y listas de verdad.')}
		</Alert.Description>
		<Button size="sm" class="mt-3" type="button" onclick={unescape}>{t('Desescapar')}</Button>
	</Alert.Root>
{/if}

{#if brokenEmphasis}
	<Alert.Root class="mb-4">
		<Alert.Title>{t('La negrita no toma')}</Alert.Title>
		<Alert.Description>
			{t('CommonMark no cierra')} <code>**13.**Precio</code> {t('(el')} <code>**</code> {t('queda entre un punto y una letra). Con un espacio (')}<code>**13.** Precio</code>{t(') sí se ve en negrita.')}
		</Alert.Description>
		<Button size="sm" class="mt-3" type="button" onclick={fixEmphasis}>{t('Corregir negritas')}</Button>
	</Alert.Root>
{/if}

{#key editorKey}
	<MdEditor bind:value />
{/key}

<div class="mt-4 flex flex-wrap items-end gap-2">
	<div class="w-48">
		<Input bind:value={filename} aria-label={t('nombre de archivo')} />
	</div>
	<SaveAsButton fields={{ name: filename, content: value }} />
</div>
