import type { Component } from 'svelte';
import type { ToolSlug } from '$lib/tools';
import ClipboardPaste from '@lucide/svelte/icons/clipboard-paste';
import Download from '@lucide/svelte/icons/download';
import FileText from '@lucide/svelte/icons/file-text';
import Hash from '@lucide/svelte/icons/hash';
import Link2Off from '@lucide/svelte/icons/link-2-off';
import MapPinOff from '@lucide/svelte/icons/map-pin-off';
import QrCode from '@lucide/svelte/icons/qr-code';
import Scissors from '@lucide/svelte/icons/scissors';
import Shrink from '@lucide/svelte/icons/shrink';
import Sigma from '@lucide/svelte/icons/sigma';
import AudioLines from '@lucide/svelte/icons/audio-lines';

export const toolIcons: Record<ToolSlug, Component> = {
	download: Download,
	cut: Scissors,
	clipboard: ClipboardPaste,
	urls: Link2Off,
	markdown: FileText,
	count: Sigma,
	compress: Shrink,
	metadata: MapPinOff,
	hash: Hash,
	qr: QrCode,
	transcribe: AudioLines
};
